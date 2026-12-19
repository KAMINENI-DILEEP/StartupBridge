package com.startupbridge.messaging;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.startupbridge.entity.MessagingEvent;
import com.startupbridge.repository.MessagingEventRepository;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Real-time event delivery for messaging.
 *
 * <p>Every event is written to a durable outbox table and pushed to local SSE
 * subscribers. Each backend instance polls the outbox for events produced by
 * other instances, so a sender and recipient connected to different instances
 * still receive each other's messages. The SSE transport itself remains
 * dependency-free and works with the existing Spring Web stack.</p>
 */
@Component
@org.springframework.context.annotation.Lazy(false)
public class MessagingEvents {

    private static final Logger log = LoggerFactory.getLogger(MessagingEvents.class);
    private static final long SSE_TIMEOUT_MS = 600_000L;
    private static final int OUTBOX_BATCH = 200;

    private final MessagingEventRepository outbox;
    private final ObjectMapper mapper;
    private final String instanceId = UUID.randomUUID().toString();
    private final ConcurrentHashMap<Long, CopyOnWriteArrayList<SseEmitter>> emitters = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<Long, Instant> online = new ConcurrentHashMap<>();

    private volatile long lastSeenEventId = 0L;
    private volatile boolean initialized = false;

    public MessagingEvents(MessagingEventRepository outbox, ObjectMapper mapper) {
        this.outbox = outbox;
        this.mapper = mapper;
    }

    @PostConstruct
    void start() {
        log.info("Messaging outbox instance {} ready", instanceId);
    }

    /**
     * Registers a new SSE subscriber. The optional callback runs only when the
     * last local connection for the user disconnects, which is used to publish
     * an accurate offline presence event.
     */
    public SseEmitter subscribe(Long userId) {
        return subscribe(userId, null);
    }

    public SseEmitter subscribe(Long userId, Runnable onLastDetach) {
        SseEmitter emitter = new SseEmitter(SSE_TIMEOUT_MS);
        CopyOnWriteArrayList<SseEmitter> list = emitters.computeIfAbsent(userId, key -> new CopyOnWriteArrayList<>());
        list.add(emitter);
        markOnline(userId);
        emitter.onCompletion(() -> detach(userId, emitter, onLastDetach));
        emitter.onTimeout(() -> detach(userId, emitter, onLastDetach));
        emitter.onError(error -> detach(userId, emitter, onLastDetach));
        try {
            emitter.send(SseEmitter.event().comment("connected"));
        } catch (Exception e) {
            detach(userId, emitter, onLastDetach);
        }
        return emitter;
    }

    private void detach(Long userId, SseEmitter emitter, Runnable onLastDetach) {
        CopyOnWriteArrayList<SseEmitter> list = emitters.get(userId);
        if (list != null) {
            list.remove(emitter);
        }
        if (list == null || list.isEmpty()) {
            markOffline(userId);
            if (onLastDetach != null) {
                try {
                    onLastDetach.run();
                } catch (Exception e) {
                    log.warn("Messaging presence callback failed for user {}: {}", userId, e.getMessage());
                }
            }
        }
    }

    public boolean isOnline(Long userId) {
        return userId != null && online.containsKey(userId);
    }

    public long onlineCount() {
        return online.size();
    }

    public Map<Long, Instant> snapshot() {
        return new LinkedHashMap<>(online);
    }

    public void markOnline(Long userId) {
        if (userId != null) {
            online.put(userId, Instant.now());
        }
    }

    public void markOffline(Long userId) {
        if (userId != null) {
            online.remove(userId);
        }
    }

    /**
     * Persists an event and delivers it locally. If called inside a transaction,
     * local delivery is deferred until the transaction commits so clients never
     * observe a message that was rolled back.
     */
    public void publish(Long userId, String type, Map<String, Object> data) {
        if (userId == null || type == null || type.isBlank()) {
            return;
        }

        final String envelopeJson;
        try {
            Map<String, Object> envelope = new LinkedHashMap<>();
            envelope.put("type", type);
            envelope.put("data", data == null ? Map.of() : data);
            envelopeJson = mapper.writeValueAsString(envelope);
        } catch (Exception e) {
            log.warn("MessagingEvents: failed to serialize event {}: {}", type, e.getMessage());
            return;
        }

        MessagingEvent row = new MessagingEvent();
        row.setUserId(userId);
        row.setEventType(type);
        row.setPayload(envelopeJson);
        row.setOrigin(instanceId);

        final Long eventId;
        try {
            eventId = outbox.save(row).getId();
        } catch (Exception e) {
            log.warn("MessagingEvents: could not persist event {} for user {}: {}", type, userId, e.getMessage());
            return;
        }

        Runnable dispatch = () -> dispatchLocal(userId, type, envelopeJson, eventId);
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    dispatch.run();
                }
            });
        } else {
            dispatch.run();
        }
    }

    private void dispatchLocal(Long userId, String type, String payload, Long eventId) {
        CopyOnWriteArrayList<SseEmitter> list = emitters.get(userId);
        if (list == null || list.isEmpty()) {
            return;
        }
        for (SseEmitter emitter : list) {
            try {
                SseEmitter.SseEventBuilder event = SseEmitter.event()
                        .name(type)
                        .data(payload);
                if (eventId != null && eventId > 0) {
                    event.id(String.valueOf(eventId));
                }
                emitter.send(event);
            } catch (Exception e) {
                list.remove(emitter);
            }
        }
    }

    /**
     * Polls rows produced by other instances. The origin instance already
     * delivered its events locally, so it only needs to consume rows from
     * elsewhere. A new instance starts at the current maximum id; missed
     * history is recovered through the authoritative REST message history.
     */
    @Scheduled(fixedDelayString = "${startupbridge.messaging.outbox-poll-ms:500}")
    public void pollOutbox() {
        try {
            if (!initialized) {
                lastSeenEventId = outbox.maxId();
                initialized = true;
                return;
            }

            List<MessagingEvent> rows = outbox.findTop200ByIdGreaterThanOrderByIdAsc(lastSeenEventId);
            for (MessagingEvent row : rows) {
                lastSeenEventId = row.getId();
                if (instanceId.equals(row.getOrigin())) {
                    continue;
                }
                dispatchLocal(row.getUserId(), row.getEventType(), row.getPayload(), row.getId());
            }
            if (rows.size() >= OUTBOX_BATCH) {
                pollOutbox();
            }
        } catch (Exception e) {
            log.warn("Messaging outbox poll failed: {}", e.getMessage());
        }
    }

    @Transactional
    @Scheduled(fixedDelay = 600_000L)
    public void pruneOutbox() {
        try {
            int removed = outbox.deleteOlderThan(Instant.now().minus(Duration.ofHours(24)));
            if (removed > 0) {
                log.info("Pruned {} old messaging events", removed);
            }
        } catch (Exception e) {
            log.warn("Messaging outbox cleanup failed: {}", e.getMessage());
        }
    }

    @Scheduled(fixedDelay = 25_000L)
    public void heartbeat() {
        for (Map.Entry<Long, CopyOnWriteArrayList<SseEmitter>> entry : emitters.entrySet()) {
            for (SseEmitter emitter : entry.getValue()) {
                try {
                    emitter.send(SseEmitter.event().comment("ping"));
                } catch (Exception e) {
                    entry.getValue().remove(emitter);
                }
            }
        }
    }
}
