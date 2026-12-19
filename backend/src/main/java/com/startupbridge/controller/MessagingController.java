package com.startupbridge.controller;

import com.startupbridge.entity.*;
import com.startupbridge.messaging.MessagingEvents;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.annotation.Transactional;
import com.startupbridge.repository.*;
import com.startupbridge.service.NotificationService;
import com.startupbridge.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Modern messaging service: real-time (SSE) conversation listing, pagination,
 * read receipts, reactions, replies, edit/forward, pin/save, mute/archive/pin
 * conversations, block, report + admin moderation, and secure attachment delivery.
 */
@RestController
@RequestMapping("/api")
public class MessagingController {

    private static final Logger log = LoggerFactory.getLogger(MessagingController.class);

    private static final Set<String> ALLOWED_EXTS = Set.of(
            ".jpg", ".jpeg", ".png", ".gif", ".webp", ".pdf", ".doc", ".docx",
            ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".csv", ".zip",
            ".mp4", ".webm", ".mov", ".mkv", ".avi", ".mp3", ".wav", ".m4a", ".ogg");
    private static final long MAX_FILE_BYTES = 10L * 1024 * 1024;
    private static final int MAX_LIMIT = 100;
    /**
     * Root folder for message attachments. It deliberately lives OUTSIDE the
     * publicly served {@code uploads/} folder so that attachments can only be
     * retrieved through the authorization-checked
     * {@code /api/files/messages/**} endpoint.
     */
    private static final String ATTACHMENT_ROOT = "message-attachments";
    /** Legacy location of message attachments (kept readable for old messages). */
    private static final String LEGACY_ATTACHMENT_ROOT = "uploads/messages";

    private final UserService users;
    private final UserRepository userRepo;
    private final ConversationRepository conversations;
    private final MessageRepository messages;
    private final InvestmentRequestRepository requests;
    private final ConversationDeletionRepository conversationDeletions;
    private final RoomPreferenceRepository prefs;
    private final MessageReactionRepository reactions;
    private final PinnedMessageRepository pins;
    private final SavedMessageRepository saved;
    private final BlockRepository blocks;
    private final ReportMessageRepository reports;
    private final NotificationService notificationService;
    private final MessageAttachmentRepository attachments;
    private final MessagingEvents events;

    public MessagingController(UserService users, UserRepository userRepo, ConversationRepository conversations,
            MessageRepository messages, InvestmentRequestRepository requests,
            ConversationDeletionRepository conversationDeletions,
            RoomPreferenceRepository prefs, MessageReactionRepository reactions,
            PinnedMessageRepository pins, SavedMessageRepository saved, BlockRepository blocks,
            ReportMessageRepository reports,
            NotificationService notificationService,
            MessageAttachmentRepository attachments, MessagingEvents events) {
        this.users = users;
        this.userRepo = userRepo;
        this.conversations = conversations;
        this.messages = messages;
        this.requests = requests;
        this.conversationDeletions = conversationDeletions;
        this.prefs = prefs;
        this.reactions = reactions;
        this.pins = pins;
        this.saved = saved;
        this.blocks = blocks;
        this.reports = reports;
        this.notificationService = notificationService;
        this.attachments = attachments;
        this.events = events;
    }

    // ------------------------------------------------------------------ auth

    private User me(HttpServletRequest r) {
        if (r.getUserPrincipal() == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        return users.byPrincipal(r.getUserPrincipal().getName());
    }

    private boolean canRoom(Conversation x, User u) {
        if (x == null || x.getInvestor() == null || x.getInvestor().getId() == null) return false;
        User founder = founderOf(x);
        return x.getInvestor().getId().equals(u.getId())
                || (founder != null && founder.getId() != null && founder.getId().equals(u.getId()));
    }

    private Conversation roomOr(HttpServletRequest r, Long id) {
        Conversation room = conversations.findByIdSafe(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Conversation not found"));
        if (!canRoom(room, me(r))) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed");
        return room;
    }

    private User founderOf(Conversation room) {
        if (room.getFounder() != null && room.getFounder().getId() != null) return room.getFounder();
        if (room.getStartup() != null && room.getStartup().getFounder() != null
                && room.getStartup().getFounder().getId() != null) return room.getStartup().getFounder();
        return null;
    }

    private List<User> peers(Conversation room, User self) {
        List<User> out = new ArrayList<>();
        if (room.getInvestor() != null && room.getInvestor().getId() != null && !room.getInvestor().getId().equals(self.getId())) out.add(room.getInvestor());
        User founder = founderOf(room);
        if (founder != null && founder.getId() != null && !founder.getId().equals(self.getId())) out.add(founder);
        return out;
    }

    private User otherOf(Conversation room, User self) {
        List<User> p = peers(room, self);
        return p.isEmpty() ? null : p.get(0);
    }

    /**
     * A delivered message makes the conversation visible again for both
     * participants. Deletion only removes the caller's copy from their list,
     * so the sender's and recipient's per-user hide markers are cleared when a
     * message is actually stored.
     */
    private void restoreConversationForParticipants(Conversation room, User sender) {
        conversationDeletions.deleteByRoomAndUser(room, sender);
        for (User peer : peers(room, sender)) {
            conversationDeletions.deleteByRoomAndUser(room, peer);
        }
    }

    /** Display label: the startup name when this conversation is tied to a deal, else the peer's name. */
    private String roomLabel(Conversation room) {
        if (room.getStartup() != null && room.getStartup().getName() != null && !room.getStartup().getName().isBlank()) return room.getStartup().getName();
        if (room.getFounder() != null && room.getFounder().getName() != null) return room.getFounder().getName();
        if (room.getInvestor() != null && room.getInvestor().getName() != null) return room.getInvestor().getName();
        return "Conversation";
    }

    private boolean hiddenForUser(Message x, User u) {
        if (x.isDeletedForEveryone()) return false;
        boolean mine = x.getSender().getId().equals(u.getId());
        return mine ? x.isDeletedForSender() : x.isDeletedForRecipient();
    }

    private RoomPreference prefOf(Conversation room, User u) {
        return prefs.findByRoomAndUser(room, u).orElse(null);
    }

    private Map<String, Object> prefDto(RoomPreference p) {
        return Map.of("muted", p != null && p.isMuted(), "archived", p != null && p.isArchived(), "pinned", p != null && p.isPinned());
    }

    // --------------------------------------------------------- real-time bus

    @GetMapping(value = "/messaging/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter events(HttpServletRequest r) {
        User u = me(r);
        SseEmitter emitter = events.subscribe(u.getId(), () -> {
            User latest = userRepo.findById(u.getId()).orElse(null);
            if (latest != null) {
                latest.setLastSeen(Instant.now());
                userRepo.save(latest);
                publishPresenceToPeers(latest, false);
            }
        });
        return emitter;
    }

    private void publishPresenceToPeers(User u, boolean online) {
        List<Conversation> myRooms = u.getRole() == Role.INVESTOR ? conversations.findByInvestorSafe(u) : conversations.findByFounderSafe(u);
        Map<String, Object> data = Map.of("userId", u.getId(), "userName", u.getName(), "online", online, "lastSeen", String.valueOf(u.getLastSeen() == null ? Instant.now() : u.getLastSeen()));
        Set<Long> seen = new HashSet<>();
        for (Conversation room : myRooms) {
            for (User p : peers(room, u)) {
                if (seen.add(p.getId())) events.publish(p.getId(), "presence", data);
            }
        }
    }

    @PostMapping("/messaging/presence")
    public Map<String, Object> presence(HttpServletRequest r) {
        User u = me(r);
        u.setLastSeen(Instant.now());
        userRepo.save(u);
        events.markOnline(u.getId());
        publishPresenceToPeers(u, true);
        return Map.of("success", true);
    }

    @GetMapping("/messaging/status/{userId}")
    public Map<String, Object> status(@PathVariable Long userId, HttpServletRequest r) {
        me(r);
        User target = userRepo.findById(userId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        return Map.of("online", events.isOnline(target.getId()), "lastSeen", target.getLastSeen() == null ? "" : String.valueOf(target.getLastSeen()));
    }

    /** Opens (or returns the existing) conversation between the current user and the given founder/investor. */
    @PostMapping("/messaging/conversations")
    @org.springframework.transaction.annotation.Transactional
    public Map<String, Object> openRoom(@RequestBody Map<String, Object> p, HttpServletRequest r) {
        User u = me(r);
        if (u.getRole() == Role.ADMIN) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admins don't use direct messaging");
        Long targetId;
        try {
            targetId = Long.valueOf(String.valueOf(p.get("userId")).trim());
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A valid userId is required");
        }
        if (targetId.equals(u.getId())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You can't open a conversation with yourself");
        User other = userRepo.findById(targetId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (other.getRole() == Role.ADMIN) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Admins don't use direct messaging");
        boolean investorSide = u.getRole() == Role.INVESTOR && other.getRole() == Role.ENTREPRENEUR;
        boolean founderSide = u.getRole() == Role.ENTREPRENEUR && other.getRole() == Role.INVESTOR;
        if (!investorSide && !founderSide) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Direct messaging is available between founders and investors only");
        }
        User investor = u.getRole() == Role.INVESTOR ? u : other;
        User founder = u.getRole() == Role.INVESTOR ? other : u;

        if (!requests.existsAcceptedBetween(investor, founder)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Messaging unlocks after the founder accepts your investment request");
        }

        Conversation room = conversations.findFirstByInvestorAndFounderOrderByCreatedAtDesc(investor, founder).orElse(null);
        if (room == null) {
            // The unique pair index is the final concurrency guard. A native
            // upsert avoids a duplicate-key failure when both participants
            // press Message at the same time.
            conversations.ensurePair(investor.getId(), founder.getId());
            room = conversations.findPairForUpdate(investor.getId(), founder.getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                            "Could not open the conversation. Please try again."));
        }
        // Deleting a conversation is a per-user hide, not a permanent block.
        // Opening it again (the profile "Message" action) restores it for the
        // caller while leaving the other participant's state untouched.
        conversationDeletions.deleteByRoomAndUser(room, u);
        Set<Long> iBlock = blocks.findByBlocker(u).stream().map(b -> b.getBlocked().getId()).collect(Collectors.toSet());
        Set<Long> blockedMe = blocks.findByBlocked(u).stream().map(b -> b.getBlocker().getId()).collect(Collectors.toSet());
        RoomPreference p2 = prefs.findByRoomAndUser(room, u).orElse(null);
        Message last = messages.findLatestByRoomSafe(room, PageRequest.of(0, 1)).stream().findFirst().orElse(null);
        return roomDto(room, u, last, p2, 0L, iBlock, blockedMe);
    }

    // ------------------------------------------------------- conversation list

    @GetMapping("/messaging/conversations")
    public List<?> conversations(HttpServletRequest r) {
        User u = me(r);
        List<Conversation> rs = u.getRole() == Role.INVESTOR ? conversations.findByInvestorSafe(u) : conversations.findByFounderSafe(u);
        rs = rs.stream().filter(x -> !conversationDeletions.existsByRoomAndUser(x, u)).toList();
        if (rs.isEmpty()) return List.of();

        List<Long> roomIds = rs.stream().map(Conversation::getId).toList();

        Map<Long, Long> latestIdByRoom = new HashMap<>();
        messages.latestByRoomsForUser(roomIds, u.getId()).forEach(row -> latestIdByRoom.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue()));

        Map<Long, Message> latestByRoom = new HashMap<>();
        if (!latestIdByRoom.isEmpty()) {
            messages.findByIdsSafe(latestIdByRoom.values()).forEach(m -> latestByRoom.put(m.getRoom().getId(), m));
        }

        Map<Long, Long> unreadByRoom = new HashMap<>();
        messages.unreadByRooms(roomIds, u.getId()).forEach(row -> unreadByRoom.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue()));

        Map<Long, RoomPreference> prefByRoom = new HashMap<>();
        for (RoomPreference p : prefs.findByUserAndRoom_In(u, rs)) prefByRoom.put(p.getRoom().getId(), p);

        Set<Long> iBlock = blocks.findByBlocker(u).stream().map(b -> b.getBlocked().getId()).collect(Collectors.toSet());
        Set<Long> blockedMe = blocks.findByBlocked(u).stream().map(b -> b.getBlocker().getId()).collect(Collectors.toSet());

        List<Map<String, Object>> out = new ArrayList<>();
        for (Conversation room : rs) {
            Message last = latestByRoom.get(room.getId());
            RoomPreference p = prefByRoom.get(room.getId());
            out.add(roomDto(room, u, last, p, unreadByRoom.getOrDefault(room.getId(), 0L), iBlock, blockedMe));
        }
        out.sort((a, b) -> {
            boolean pa = Boolean.TRUE.equals(a.get("pinned"));
            boolean pb = Boolean.TRUE.equals(b.get("pinned"));
            if (pa != pb) return pa ? -1 : 1;
            Instant ta = (Instant) a.get("lastMsgTime");
            Instant tb = (Instant) b.get("lastMsgTime");
            if (ta != null && tb != null) return tb.compareTo(ta);
            if (ta != null) return -1;
            if (tb != null) return 1;
            return ((Long) a.get("id")).compareTo((Long) b.get("id"));
        });
        return out;
    }

    /**
     * Returns members the current user is authorized to message: users with an
     * accepted investment request between them. Used by the New Chat (+) popup.
     */
    @GetMapping("/messaging/eligible-members")
    public List<?> eligibleMembers(HttpServletRequest r) {
        User u = me(r);
        List<InvestmentRequest> xs = u.getRole() == Role.INVESTOR
                ? requests.findByInvestorSafe(u)
                : requests.findByStartupFounderSafe(u);
        Set<Long> seen = new HashSet<>();
        List<Map<String, Object>> out = new ArrayList<>();
        for (InvestmentRequest x : xs) {
            if (!"ACCEPTED".equalsIgnoreCase(x.getStatus())) continue;
            User other = u.getRole() == Role.INVESTOR ? x.getStartup().getFounder() : x.getInvestor();
            if (other == null || other.getId().equals(u.getId())) continue;
            if (!seen.add(other.getId())) continue;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", other.getId());
            m.put("name", other.getName());
            m.put("role", other.getRole().name());
            m.put("email", other.getEmail());
            m.put("photoUrl", other.getPhotoUrl());
            m.put("designation", other.getDesignation());
            m.put("organization", other.getOrganization());
            m.put("startup", x.getStartup() == null ? "" : x.getStartup().getName());
            m.put("startupId", x.getStartup() == null ? null : x.getStartup().getId());
            m.put("requestId", x.getId());
            out.add(m);
        }
        out.sort((a, b) -> ((String) a.get("name")).compareToIgnoreCase((String) b.get("name")));
        return out;
    }

    private Map<String, Object> roomDto(Conversation room, User u, Message last, RoomPreference p, Long unread, Set<Long> iBlock, Set<Long> blockedMe) {
        User other = otherOf(room, u);
        User f = founderOf(room);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", room.getId());
        m.put("startup", room.getStartup() == null ? "" : room.getStartup().getName());
        m.put("startupId", room.getStartup() == null ? null : room.getStartup().getId());
        m.put("investor", room.getInvestor() == null ? "" : room.getInvestor().getName());
        m.put("investorId", room.getInvestor() == null ? null : room.getInvestor().getId());
        m.put("founder", f == null ? "" : f.getName());
        m.put("founderId", f == null ? null : f.getId());
        m.put("status", room.getStatus());
        m.put("otherUserId", other == null ? null : other.getId());
        m.put("name", other == null ? roomLabel(room) : other.getName());
        m.put("avatar", other == null ? (room.getStartup() == null ? (f == null ? "?" : f.getName()) : room.getStartup().getName()) : other.getName());
        m.put("photoUrl", other == null ? null : other.getPhotoUrl());
        m.put("online", other != null && events.isOnline(other.getId()));
        m.put("lastSeen", other == null ? null : String.valueOf(other.getLastSeen() == null ? "" : other.getLastSeen()));
        m.put("lastMsg", last == null ? "" : previewText(last));
        m.put("lastMsgTime", last == null ? null : last.getCreatedAt());
        m.put("lastMsgMine", last != null && last.getSender().getId().equals(u.getId()));
        m.put("unread", unread == null ? 0L : unread);
        m.put("muted", p != null && p.isMuted());
        m.put("archived", p != null && p.isArchived());
        m.put("pinned", p != null && p.isPinned());
        m.put("readReceiptsDisabled", p != null && p.isReadReceiptsDisabled());
        m.put("blockedByMe", other != null && iBlock != null && iBlock.contains(other.getId()));
        m.put("blockedMe", other != null && blockedMe != null && blockedMe.contains(other.getId()));
        return m;
    }

    private String previewText(Message x) {
        if (x.isDeletedForEveryone()) return "Message deleted";
        if (x.getType() != null && "CARD".equals(x.getType())) return "Shared a card";
        if (x.getType() != null && "FORWARD".equals(x.getType())) return "Forwarded";
        if (x.getAttachmentName() != null && !x.getAttachmentName().isBlank()) return x.getAttachmentName();
        return x.getMessage() == null ? "" : x.getMessage();
    }

    // ------------------------------------------------------- message DTO

    private static final class MsgLookups {
        Map<Long, List<MessageReaction>> reactByMsg = new HashMap<>();
        Set<Long> myPins = new HashSet<>();
        Set<Long> mySaves = new HashSet<>();
        Map<Long, Message> byId = new HashMap<>();
    }

    private MsgLookups lookups(Collection<Long> ids, User viewer) {
        MsgLookups l = new MsgLookups();
        if (ids.isEmpty()) return l;
        for (MessageReaction rr : reactions.findByMessage_IdIn(ids)) l.reactByMsg.computeIfAbsent(rr.getMessage().getId(), k -> new ArrayList<>()).add(rr);
        for (PinnedMessage p : pins.findByUserAndMessage_IdIn(viewer, ids)) l.myPins.add(p.getMessage().getId());
        for (SavedMessage s : saved.findByUserAndMessage_IdIn(viewer, ids)) l.mySaves.add(s.getMessage().getId());
        for (Message m : messages.findByIdsSafe(ids)) l.byId.put(m.getId(), m);
        return l;
    }

    private Map<String, Object> msgDto(Message x, User viewer, MsgLookups l) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", x.getId());
        m.put("sender", x.getSender().getName());
        m.put("senderId", x.getSender().getId());
        m.put("message", x.isDeletedForEveryone() ? "Message deleted" : Objects.toString(x.getMessage(), ""));
        m.put("deletedForEveryone", x.isDeletedForEveryone());
        m.put("createdAt", x.getCreatedAt());
        m.put("readAt", x.getReadAt());
        m.put("mine", x.getSender().getId().equals(viewer.getId()));
        m.put("delivered", x.isDelivered());
        m.put("seen", x.isSeen());
        m.put("edited", x.isEdited());
        m.put("type", x.getType() == null ? "TEXT" : x.getType());
        m.put("replyTo", x.getReplyTo());
        Message replied = l.byId.get(x.getReplyTo());
        m.put("replyPreview", replied == null ? null : (replied.isDeletedForEveryone() ? "Message deleted" : (replied.getMessage() == null ? "" : replied.getMessage().substring(0, Math.min(replied.getMessage().length(), 140)))));
        m.put("attachmentName", Objects.toString(x.getAttachmentName(), ""));
        m.put("attachmentUrl", secureUrl(x.getAttachmentUrl()));
        m.put("attachmentType", Objects.toString(x.getAttachmentType(), ""));
        m.put("attachmentSize", x.getAttachmentSize() == null ? 0L : x.getAttachmentSize());
        m.put("clientMessageId", Objects.toString(x.getClientMessageId(), ""));
        m.put("payload", Objects.toString(x.getPayload(), ""));
        List<Map<String, Object>> reacts = new ArrayList<>();
        for (Map.Entry<String, Set<Long>> e : groupReactions(l.reactByMsg.getOrDefault(x.getId(), List.of()), viewer.getId()).entrySet()) {
            reacts.add(Map.of("emoji", e.getKey(), "count", e.getValue().size(), "mine", e.getValue().contains(viewer.getId())));
        }
        m.put("reactions", reacts);
        m.put("pinned", l.myPins.contains(x.getId()));
        m.put("saved", l.mySaves.contains(x.getId()));
        return m;
    }

    private Map<String, Set<Long>> groupReactions(List<MessageReaction> list, Long viewUserId) {
        Map<String, Set<Long>> out = new LinkedHashMap<>();
        for (MessageReaction rr : list) {
            String e = rr.getEmoji() == null ? "" : rr.getEmoji();
            out.computeIfAbsent(e, k -> new LinkedHashSet<>()).add(rr.getUser().getId());
        }
        return out;
    }

    /** Rewrites legacy open /uploads/messages/... URLs to the authenticated stream endpoint. */
    private String secureUrl(String url) {
        if (url == null || url.isBlank()) return "";
        if (url.startsWith("/uploads/messages/")) return "/api/files/messages/" + url.substring("/uploads/messages/".length());
        return url;
    }

    // ------------------------------------------------------- message history

    @GetMapping("/messaging/conversations/{id}/messages")
    public Map<String, Object> messages(@PathVariable Long id,
            @RequestParam(required = false) Long beforeId,
            @RequestParam(defaultValue = "30") int limit,
            HttpServletRequest r) {
        User u = me(r);
        Conversation room = roomOr(r, id);
        if (conversationDeletions.existsByRoomAndUser(room, u)) return Map.of("messages", List.of(), "hasMore", false, "unread", 0L);

        RoomPreference myPref = prefs.findByRoomAndUser(room, u).orElse(null);
        boolean receiptsDisabled = myPref != null && myPref.isReadReceiptsDisabled();

        int lim = Math.min(MAX_LIMIT, Math.max(1, limit));
        List<Message> window;
        boolean hasMore;
        if (beforeId == null) {
            List<Message> tmp = messages.findLatestByRoomSafe(room, PageRequest.of(0, lim + 1));
            hasMore = tmp.size() > lim;
            window = hasMore ? tmp.subList(0, lim) : tmp;
        } else {
            List<Message> tmp = messages.findBeforeSafe(room, beforeId, PageRequest.of(0, lim + 1));
            hasMore = tmp.size() > lim;
            window = hasMore ? tmp.subList(0, lim) : tmp;
        }

        List<Message> visible = window.stream().filter(x -> !hiddenForUser(x, u)).collect(Collectors.toList());

        boolean changed = false;
        List<Message> toSave = new ArrayList<>();
        if (!receiptsDisabled) {
            for (Message x : window) {
                if (!x.getSender().getId().equals(u.getId()) && !x.isDelivered()) {
                    x.setDelivered(true);
                    toSave.add(x);
                    changed = true;
                }
            }
        }
        if (changed) messages.saveAll(toSave);
        for (Message x : toSave) {
            events.publish(x.getSender().getId(), "message-update",
                    Map.of("roomId", id, "message", msgDto(x, x.getSender(), singleLookups(x, x.getSender()))));
        }

        Collections.reverse(visible);
        MsgLookups l = lookups(visible.stream().map(Message::getId).toList(), u);
        List<Map<String, Object>> out = visible.stream().map(x -> msgDto(x, u, l)).collect(Collectors.toList());

        Map<Long, Long> unreadByRoom = new HashMap<>();
        messages.unreadByRooms(List.of(id), u.getId()).forEach(row -> unreadByRoom.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue()));

        return Map.of("messages", out, "hasMore", hasMore, "unread", unreadByRoom.getOrDefault(id, 0L));
    }

    private MsgLookups singleLookups(Message x, User viewer) {
        MsgLookups l = new MsgLookups();
        for (MessageReaction rr : reactions.findByMessage(x)) l.reactByMsg.computeIfAbsent(rr.getMessage().getId(), k -> new ArrayList<>()).add(rr);
        if (pins.existsByUserAndMessage(viewer, x)) l.myPins.add(x.getId());
        if (saved.existsByUserAndMessage(viewer, x)) l.mySaves.add(x.getId());
        l.byId.put(x.getId(), x);
        return l;
    }

    @PostMapping("/messaging/conversations/{id}/read")
    public Map<String, Object> read(@PathVariable Long id, HttpServletRequest r) {
        User u = me(r);
        Conversation room = roomOr(r, id);
        RoomPreference myPref = prefs.findByRoomAndUser(room, u).orElse(null);
        if (myPref != null && myPref.isReadReceiptsDisabled()) {
            return Map.of("success", true, "updated", 0);
        }
        Instant now = Instant.now();
        List<Message> xs = messages.findUnseenIncomingByRoom(room, u.getId());
        boolean changed = false;
        List<Message> toSave = new ArrayList<>();
        for (Message x : xs) {
            if (!x.getSender().getId().equals(u.getId()) && !x.isSeen()) {
                x.setSeen(true);
                x.setDelivered(true);
                x.setReadAt(now);
                toSave.add(x);
                changed = true;
            }
        }
        if (changed) messages.saveAll(toSave);
        for (Message x : toSave) {
            events.publish(x.getSender().getId(), "message-update",
                    Map.of("roomId", id, "message", msgDto(x, x.getSender(), singleLookups(x, x.getSender()))));
        }
        return Map.of("success", true, "updated", toSave.size());
    }

    @GetMapping("/messaging/conversations/{id}/search")
    public Map<String, Object> searchInRoom(@PathVariable Long id, @RequestParam String q, HttpServletRequest r) {
        User u = me(r);
        Conversation room = roomOr(r, id);
        String query = Objects.toString(q, "").trim();
        if (query.isBlank()) {
            return Map.of("results", List.of());
        }
        List<Message> hits = messages.searchInRoom(room, "%" + query.toLowerCase(Locale.ROOT) + "%", PageRequest.of(0, 50));
        hits = hits.stream().filter(x -> !hiddenForUser(x, u)).collect(Collectors.toList());
        MsgLookups lookups = lookups(hits.stream().map(Message::getId).toList(), u);
        List<Map<String, Object>> results = new ArrayList<>();
        for (Message x : hits) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("roomId", room.getId());
            item.put("roomName", roomLabel(room));
            item.put("message", msgDto(x, u, lookups));
            results.add(item);
        }
        return Map.of("results", results);
    }

    @GetMapping("/messaging/conversations/{id}/attachments")
    public Map<String, Object> roomAttachments(@PathVariable Long id, HttpServletRequest r) {
        User u = me(r);
        Conversation room = roomOr(r, id);
        List<Message> rows = messages.findAttachmentsByRoom(room, PageRequest.of(0, 100));
        rows = rows.stream().filter(x -> !hiddenForUser(x, u)).collect(Collectors.toList());
        MsgLookups lookups = lookups(rows.stream().map(Message::getId).toList(), u);
        List<Map<String, Object>> items = new ArrayList<>();
        for (Message x : rows) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("message", msgDto(x, u, lookups));
            items.add(item);
        }
        return Map.of("attachments", items);
    }

    @GetMapping("/messaging/conversations/{id}/details")
    public Map<String, Object> conversationDetails(@PathVariable Long id, HttpServletRequest r) {
        User u = me(r);
        Conversation room = roomOr(r, id);
        Message last = messages.findLatestByRoomSafe(room, PageRequest.of(0, 1)).stream().findFirst().orElse(null);
        RoomPreference pref = prefOf(room, u);
        Set<Long> iBlock = blocks.findByBlocker(u).stream().map(b -> b.getBlocked().getId()).collect(Collectors.toSet());
        Set<Long> blockedMe = blocks.findByBlocked(u).stream().map(b -> b.getBlocker().getId()).collect(Collectors.toSet());
        List<Message> attachmentRows = messages.findAttachmentsByRoom(room, PageRequest.of(0, 30));
        attachmentRows = attachmentRows.stream().filter(x -> !hiddenForUser(x, u)).collect(Collectors.toList());
        MsgLookups lookups = lookups(attachmentRows.stream().map(Message::getId).toList(), u);

        Map<String, Object> out = new LinkedHashMap<>(roomDto(room, u, last, pref, 0L, iBlock, blockedMe));
        User other = otherOf(room, u);
        out.put("otherUser", other == null ? null : Map.of(
                "id", other.getId(),
                "name", other.getName(),
                "role", other.getRole(),
                "photoUrl", Objects.toString(other.getPhotoUrl(), ""),
                "title", Objects.toString(other.getDesignation(), ""),
                "company", Objects.toString(other.getOrganization(), ""),
                "online", events.isOnline(other.getId()),
                "lastSeen", other.getLastSeen() == null ? "" : String.valueOf(other.getLastSeen())));
        out.put("attachments", attachmentRows.stream().map(x -> msgDto(x, u, lookups)).collect(Collectors.toList()));
        out.put("sharedCount", attachmentRows.size());
        return out;
    }

    @DeleteMapping("/messaging/conversations/{id}")
    @Transactional
    public Map<String, Object> deleteConversation(@PathVariable Long id, HttpServletRequest r) {
        User u = me(r);
        Conversation room = roomOr(r, id);
        conversationDeletions.ensureHidden(room.getId(), u.getId());
        return Map.of("success", true, "deleted", true);
    }

    @PostMapping("/messaging/conversations/{id}/typing")
    public Map<String, Object> typing(@PathVariable Long id, @RequestBody(required = false) Map<String, Object> p, HttpServletRequest r) {
        User u = me(r);
        Conversation room = roomOr(r, id);
        boolean typing = p != null && Boolean.TRUE.equals(p.get("typing"));
        for (User peer : peers(room, u)) {
            events.publish(peer.getId(), "typing", Map.of("roomId", id, "userId", u.getId(), "userName", u.getName(), "typing", typing));
        }
        return Map.of("success", true);
    }

    // ------------------------------------------------------- send / attach

    @Transactional
    @PostMapping(value = "/messaging/conversations/{id}/messages", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> sendMultipart(@PathVariable Long id,
            @RequestParam(defaultValue = "") String message,
            @RequestParam(required = false) String replyTo,
            @RequestParam(required = false) String clientMessageId,
            @RequestParam(defaultValue = "TEXT") String type,
            @RequestParam(required = false) String payload,
            @RequestPart(value = "file", required = false) MultipartFile file,
            HttpServletRequest r) {
        return doSend(id, message, replyTo, clientMessageId, type, payload, file, r);
    }

    @Transactional
    @PostMapping(value = "/messaging/conversations/{id}/messages", consumes = MediaType.APPLICATION_JSON_VALUE)
    public Map<String, Object> sendJson(@PathVariable Long id, @RequestBody Map<String, String> p, HttpServletRequest r) {
        return doSend(id, Objects.toString(p.get("message"), ""), p.get("replyTo"), p.get("clientMessageId"),
                Objects.toString(p.get("type"), "TEXT"), p.get("payload"), null, r);
    }

    private Map<String, Object> doSend(Long id, String message, String replyTo, String clientMessageId,
            String type, String payload, MultipartFile file, HttpServletRequest r) {
        User u = me(r);
        Conversation room = roomOr(r, id);

        String text = Objects.toString(message, "").trim();
        if (text.isBlank() && (file == null || file.isEmpty())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Write a message or choose a file");
        }

        // Idempotency: a retried send with the same clientMessageId returns the stored message.
        if (clientMessageId != null && !clientMessageId.isBlank()) {
            Optional<Message> dup = messages.findFirstByRoomAndClientMessageIdOrderByIdAsc(room, clientMessageId.trim());
            if (dup.isPresent() && !dup.get().getSender().getId().equals(u.getId())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "That message id belongs to another sender");
            }
            if (dup.isPresent()) {
                restoreConversationForParticipants(room, u);
                Map<String, Object> response = new LinkedHashMap<>();
                response.put("success", true);
                response.put("duplicate", true);
                response.put("id", dup.get().getId());
                response.put("clientMessageId", dup.get().getClientMessageId());
                response.put("message", msgDto(dup.get(), u, singleLookups(dup.get(), u)));
                return response;
            }
        }

        User other = otherOf(room, u);
        if (other != null && (blocks.existsByBlockerAndBlocked(u, other) || blocks.existsByBlockerAndBlocked(other, u))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can't send messages while a block is active in this conversation.");
        }

        if (text.length() > 3000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message is too long (max 3000 characters)");

        Message x = new Message();
        x.setRoom(room);
        x.setSender(u);
        x.setMessage(text);
        x.setType(type == null || type.isBlank() ? "TEXT" : type.substring(0, Math.min(type.length(), 20)).toUpperCase(Locale.ROOT));
        if (replyTo != null && !replyTo.isBlank()) {
            try {
                x.setReplyTo(Long.valueOf(replyTo.trim()));
            } catch (Exception ignored) {}
        }
        if (clientMessageId != null && !clientMessageId.isBlank()) x.setClientMessageId(clientMessageId.trim().substring(0, Math.min(clientMessageId.trim().length(), 80)));
        if (payload != null && !payload.isBlank()) x.setPayload(payload.length() > 20000 ? payload.substring(0, 20000) : payload);

        byte[] fileBytes = null;
        String storedName = null;
        String originalName = null;
        String attachmentType = null;
        if (file != null && !file.isEmpty()) {
            if (file.getSize() > MAX_FILE_BYTES) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message files must be 10 MB or smaller");
            }
            originalName = Objects.toString(file.getOriginalFilename(), "attachment");
            String lower = originalName.toLowerCase(Locale.ROOT);
            String ext = lower.contains(".") ? lower.substring(lower.lastIndexOf('.')) : "";
            if (!ALLOWED_EXTS.contains(ext)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File type not allowed");
            }
            verifyFileSignature(file, lower);
            try {
                fileBytes = file.getBytes();
            } catch (IOException e) {
                log.warn("Could not read attachment for room {}: {}", room.getId(), e.getMessage());
                throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not read the file. Please try again.");
            }
            String safe = originalName.replaceAll("[^A-Za-z0-9._-]", "_");
            storedName = System.currentTimeMillis() + "_" + (safe.length() > 120 ? safe.substring(Math.max(0, safe.length() - 120)) : safe);
            attachmentType = Objects.toString(file.getContentType(), "").isBlank() ? guessMedia(lower) : file.getContentType();
            x.setAttachmentName(originalName);
            x.setAttachmentUrl("/api/files/messages/" + room.getId() + "/" + storedName);
            x.setAttachmentType(attachmentType);
            x.setAttachmentSize(file.getSize());
        }

        Message saved = messages.save(x);

        if (fileBytes != null) {
            MessageAttachment attachment = new MessageAttachment();
            attachment.setMessage(saved);
            attachment.setRoom(room);
            attachment.setFileName(storedName);
            attachment.setOriginalName(originalName);
            attachment.setContentType(attachmentType == null ? "application/octet-stream" : attachmentType);
            attachment.setFileSize((long) fileBytes.length);
            attachment.setData(fileBytes);
            attachments.save(attachment);
        }

        restoreConversationForParticipants(room, u);
        Map<String, Object> payloadOut = msgDto(saved, u, MsgLookupsFully(saved, u));
        for (User peer : peers(room, u)) {
            Map<String, Object> data = new LinkedHashMap<>();
            data.put("roomId", room.getId());
            data.put("roomName", roomLabel(room));
            data.put("message", msgDto(saved, peer, MsgLookupsFully(saved, peer)));
            events.publish(peer.getId(), "message-new", data);

            RoomPreference p = prefOf(room, peer);
            if (p == null || !p.isMuted()) {
                notifyUser(peer, "New message from " + u.getName() + " in the " + roomLabel(room) + " conversation", "message-new", room.getId());
            }
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("success", true);
        response.put("duplicate", false);
        response.put("id", saved.getId());
        response.put("clientMessageId", saved.getClientMessageId());
        response.put("message", payloadOut);
        return response;
    }

    private MsgLookups MsgLookupsFully(Message x, User viewer) {
        MsgLookups l = new MsgLookups();
        for (MessageReaction rr : reactions.findByMessage(x)) l.reactByMsg.computeIfAbsent(rr.getMessage().getId(), k -> new ArrayList<>()).add(rr);
        if (pins.existsByUserAndMessage(viewer, x)) l.myPins.add(x.getId());
        if (saved.existsByUserAndMessage(viewer, x)) l.mySaves.add(x.getId());
        l.byId.put(x.getId(), x);
        return l;
    }

    private void notifyUser(User u, String text, String refType, Long refId) {
        notificationService.notify(u, text, refType, "messages", refId);
    }

    /**
     * Verifies that an uploaded file really is the type its extension claims.
     *
     * <p>The file name and the browser supplied MIME type are not trusted on
     * their own: the leading bytes are inspected so that a renamed executable
     * cannot be stored and served as an image or a PDF.</p>
     */
    private void verifyFileSignature(MultipartFile file, String lowerName) {
        byte[] header = new byte[8];

        try (java.io.InputStream in = file.getInputStream()) {
            int read = in.readNBytes(header, 0, header.length);

            if (read < 4) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The selected file is empty or unreadable.");
            }

            boolean isImage = lowerName.endsWith(".jpg")
                    || lowerName.endsWith(".jpeg")
                    || lowerName.endsWith(".png")
                    || lowerName.endsWith(".gif")
                    || lowerName.endsWith(".webp");

            if (isImage && !looksLikeImage(header, lowerName)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That file is not a valid image.");
            }

            if (lowerName.endsWith(".pdf") && !looksLikePdf(header)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That file is not a valid PDF.");
            }
        } catch (ResponseStatusException re) {
            throw re;
        } catch (Exception e) {
            log.warn("Could not read uploaded file for signature validation: {}", e.getMessage());
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The selected file could not be read.");
        }
    }

    private boolean looksLikeImage(byte[] header, String lowerName) {
        if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) {
            return (header[0] & 0xFF) == 0xFF && (header[1] & 0xFF) == 0xD8;
        }

        if (lowerName.endsWith(".png")) {
            return (header[0] & 0xFF) == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47;
        }

        if (lowerName.endsWith(".gif")) {
            return header[0] == 'G' && header[1] == 'I' && header[2] == 'F' && header[3] == '8';
        }

        if (lowerName.endsWith(".webp")) {
            return header[0] == 'R' && header[1] == 'I' && header[2] == 'F' && header[3] == 'F';
        }

        return false;
    }

    private boolean looksLikePdf(byte[] header) {
        return header[0] == '%' && header[1] == 'P' && header[2] == 'D' && header[3] == 'F';
    }

    private String guessMedia(String fileName) {
        String l = fileName.toLowerCase(Locale.ROOT);
        if (l.endsWith(".jpg") || l.endsWith(".jpeg")) return "image/jpeg";
        if (l.endsWith(".png")) return "image/png";
        if (l.endsWith(".gif")) return "image/gif";
        if (l.endsWith(".webp")) return "image/webp";
        if (l.endsWith(".mp4")) return "video/mp4";
        if (l.endsWith(".webm")) return "video/webm";
        if (l.endsWith(".mov")) return "video/quicktime";
        if (l.endsWith(".mp3")) return "audio/mpeg";
        if (l.endsWith(".wav")) return "audio/wav";
        if (l.endsWith(".pdf")) return "application/pdf";
        return "application/octet-stream";
    }

    // ------------------------------------------------------- message actions

    @PostMapping("/messaging/conversations/{id}/messages/{messageId}/reactions")
    public Map<String, Object> toggleReaction(@PathVariable Long id, @PathVariable Long messageId,
            @RequestBody Map<String, String> p, HttpServletRequest r) {
        User u = me(r);
        Conversation room = roomOr(r, id);
        Message x = messageOf(room, messageId);
        String emoji = Objects.toString(p.get("emoji"), "").trim();
        if (emoji.isBlank() || emoji.length() > 16) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid reaction");
        Optional<MessageReaction> existing = reactions.findByMessageAndUserAndEmoji(x, u, emoji);
        if (existing.isPresent()) {
            reactions.delete(existing.get());
        } else {
            MessageReaction rr = new MessageReaction();
            rr.setMessage(x);
            rr.setUser(u);
            rr.setEmoji(emoji);
            reactions.save(rr);
        }
        publishMessageUpdate(room, x, u);
        List<Map<String, Object>> reacts = groupReactions(reactions.findByMessage(x), u.getId()).entrySet().stream()
                .map(e -> Map.<String, Object>of("emoji", e.getKey(), "count", e.getValue().size(), "mine", e.getValue().contains(u.getId())))
                .collect(Collectors.toList());
        return Map.of("success", true, "reacting", existing.isEmpty(), "reactions", reacts);
    }

    private Message messageOf(Conversation room, Long messageId) {
        Message x = messages.findByIdSafe(messageId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Message not found"));
        if (!x.getRoom().getId().equals(room.getId())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message does not belong to this conversation");
        return x;
    }

    private void publishMessageUpdate(Conversation room, Message x, User viewer) {
        Set<Long> metas = new HashSet<>();
        metas.add(x.getRoom().getInvestor().getId());
        User f2 = founderOf(x.getRoom());
        if (f2 != null && f2.getId() != null) metas.add(f2.getId());
        for (Long uid : metas) {
            Optional<User> target = userRepo.findById(uid);
            if (target.isEmpty() || target.get().getId().equals(viewer.getId())) continue;
            events.publish(uid, "message-update", Map.of("roomId", room.getId(), "message", msgDto(x, target.get(), singleLookups(x, target.get()))));
        }
        events.publish(viewer.getId(), "message-update", Map.of("roomId", room.getId(), "message", msgDto(x, viewer, singleLookups(x, viewer))));
    }

    @PatchMapping("/messaging/conversations/{id}/messages/{messageId}")
    public Map<String, Object> edit(@PathVariable Long id, @PathVariable Long messageId,
            @RequestBody Map<String, String> p, HttpServletRequest r) {
        User u = me(r);
        Conversation room = roomOr(r, id);
        Message x = messageOf(room, messageId);
        if (!x.getSender().getId().equals(u.getId())) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the sender can edit this message");
        if (x.isDeletedForEveryone()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Deleted messages can't be edited");
        String text = Objects.toString(p.get("message"), "").trim();
        if (text.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message cannot be empty");
        if (text.length() > 3000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message is too long (max 3000 characters)");
        x.setMessage(text);
        x.setEdited(true);
        messages.save(x);
        publishMessageUpdate(room, x, u);
        return Map.of("success", true, "message", msgDto(x, u, singleLookups(x, u)));
    }

    @DeleteMapping("/messaging/conversations/{id}/messages/{messageId}")
    @Transactional
    public Map<String, Object> deleteMessage(@PathVariable Long id, @PathVariable Long messageId,
            @RequestParam(defaultValue = "me") String scope, HttpServletRequest r) {
        User u = me(r);
        Conversation room = roomOr(r, id);
        Message x = messageOf(room, messageId);
        String normalized = Objects.toString(scope, "me").trim().toUpperCase(Locale.ROOT);
        boolean everyone = "EVERYONE".equals(normalized) || "ALL".equals(normalized);

        if (everyone) {
            if (!x.getSender().getId().equals(u.getId()) && u.getRole() != Role.ADMIN) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the sender can delete this message for everyone");
            }
            x.setDeletedForEveryone(true);
            x.setMessage("Message deleted");
            x.setAttachmentName(null);
            x.setAttachmentUrl(null);
            x.setAttachmentType(null);
            x.setAttachmentSize(null);
            messages.save(x);
            attachments.deleteByMessage_Id(x.getId());
            publishDeleteToParticipants(room, x.getId(), "EVERYONE", null);
            return Map.of("success", true, "scope", "EVERYONE", "deletedForEveryone", true);
        }

        boolean mine = x.getSender().getId().equals(u.getId());
        if (mine) {
            x.setDeletedForSender(true);
        } else {
            x.setDeletedForRecipient(true);
        }
        messages.save(x);
        publishDeleteToParticipants(room, x.getId(), "ME", u.getId());
        return Map.of("success", true, "scope", "ME", "deletedForEveryone", false);
    }

    private void publishDeleteToParticipants(Conversation room, Long messageId, String scope, Long onlyUserId) {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("roomId", room.getId());
        data.put("messageId", messageId);
        data.put("scope", scope);
        data.put("deletedForEveryone", "EVERYONE".equals(scope));

        Set<Long> recipients = new HashSet<>();
        if (onlyUserId != null) {
            recipients.add(onlyUserId);
        } else {
            if (room.getInvestor() != null && room.getInvestor().getId() != null) {
                recipients.add(room.getInvestor().getId());
            }
            User founder = founderOf(room);
            if (founder != null && founder.getId() != null) {
                recipients.add(founder.getId());
            }
        }
        for (Long recipient : recipients) {
            events.publish(recipient, "message-delete", data);
        }
    }

    @PostMapping("/messaging/messages/{messageId}/forward")
    public Map<String, Object> forward(@PathVariable Long messageId, @RequestBody Map<String, String> p, HttpServletRequest r) {
        User u = me(r);
        Long targetRoomId;
        try {
            targetRoomId = Long.valueOf(Objects.toString(p.get("roomId"), ""));
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A target roomId is required");
        }
        Message orig = messages.findByIdSafe(messageId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Message not found"));
        if (!canRoom(orig.getRoom(), u)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed");
        Conversation target = roomOr(r, targetRoomId);

        Message x = new Message();
        x.setRoom(target);
        x.setSender(u);
        x.setType("FORWARD");
        x.setMessage(orig.isDeletedForEveryone() ? "Message deleted" : (orig.getMessage() == null ? "" : orig.getMessage().substring(0, Math.min(orig.getMessage().length(), 3000))));
        String meta = "{\"fromRoomId\":" + orig.getRoom().getId() + ",\"fromSender\":\"" + escJson(orig.getSender().getName()) + "\",\"originalId\":" + orig.getId() + "}";
        x.setPayload(meta);
        Message saved = messages.save(x);
        restoreConversationForParticipants(target, u);
        for (User peer : peers(target, u)) {
            Map<String, Object> data = new LinkedHashMap<>();
            data.put("roomId", target.getId());
            data.put("roomName", roomLabel(target));
            data.put("message", msgDto(saved, peer, MsgLookupsFully(saved, peer)));
            events.publish(peer.getId(), "message-new", data);
            RoomPreference pref = prefOf(target, peer);
            if (pref == null || !pref.isMuted()) notifyUser(peer, "New message from " + u.getName() + " in the " + roomLabel(target) + " conversation", "message-new", target.getId());
        }
        return Map.of("success", true, "id", saved.getId(), "message", msgDto(saved, u, MsgLookupsFully(saved, u)));
    }

    private String escJson(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", " ").replace("\r", " ");
    }

    @PostMapping("/messaging/conversations/{id}/messages/{messageId}/pin")
    public Map<String, Object> pin(@PathVariable Long id, @PathVariable Long messageId, HttpServletRequest r) {
        User u = me(r);
        Conversation room = roomOr(r, id);
        Message x = messageOf(room, messageId);
        Optional<PinnedMessage> existing = pins.findByUserAndMessage(u, x);
        if (existing.isPresent()) { pins.delete(existing.get()); return Map.of("success", true, "pinned", false); }
        PinnedMessage pk = new PinnedMessage();
        pk.setUser(u);
        pk.setMessage(x);
        pins.save(pk);
        return Map.of("success", true, "pinned", true);
    }

    @PostMapping("/messaging/conversations/{id}/messages/{messageId}/save")
    public Map<String, Object> save(@PathVariable Long id, @PathVariable Long messageId, HttpServletRequest r) {
        User u = me(r);
        Conversation room = roomOr(r, id);
        Message x = messageOf(room, messageId);
        Optional<SavedMessage> existing = saved.findByUserAndMessage(u, x);
        if (existing.isPresent()) { saved.delete(existing.get()); return Map.of("success", true, "saved", false); }
        SavedMessage sm = new SavedMessage();
        sm.setUser(u);
        sm.setMessage(x);
        saved.save(sm);
        return Map.of("success", true, "saved", true);
    }

    @GetMapping("/messaging/saved")
    public List<?> saved(HttpServletRequest r) {
        User u = me(r);
        List<SavedMessage> rows = saved.findTop200ByUserOrderByCreatedAtDesc(u);
        if (rows.isEmpty()) return List.of();
        List<Message> msgs = rows.stream().map(SavedMessage::getMessage).toList();
        MsgLookups l = lookups(msgs.stream().map(Message::getId).toList(), u);
        List<Map<String, Object>> out = new ArrayList<>();
        for (SavedMessage sm : rows) {
            Message x = sm.getMessage();
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("roomId", x.getRoom().getId());
            m.put("roomName", roomLabel(x.getRoom()));
            m.put("message", msgDto(x, u, l));
            out.add(m);
        }
        Collections.reverse(out);
        return out;
    }

    // ------------------------------------------------------- room preferences

    @PatchMapping("/messaging/conversations/{id}/prefs")
    public Map<String, Object> prefs(@PathVariable Long id, @RequestBody Map<String, Object> p, HttpServletRequest r) {
        User u = me(r);
        Conversation room = roomOr(r, id);
        RoomPreference pref = prefOf(room, u);
        if (pref == null) {
            pref = new RoomPreference();
            pref.setRoom(room);
            pref.setUser(u);
        }
        if (p.containsKey("muted")) pref.setMuted(Boolean.TRUE.equals(p.get("muted")));
        if (p.containsKey("archived")) pref.setArchived(Boolean.TRUE.equals(p.get("archived")));
        if (p.containsKey("pinned")) pref.setPinned(Boolean.TRUE.equals(p.get("pinned")));
        prefs.save(pref);
        return Map.of("success", true, "prefs", prefDto(pref));
    }

    // ------------------------------------------------------- search

    @GetMapping("/messaging/search")
    public Map<String, Object> search(@RequestParam String q, HttpServletRequest r) {
        User u = me(r);
        String query = Objects.toString(q, "").trim();
        if (query.isBlank()) return Map.of("results", List.of());
        List<Conversation> rs = u.getRole() == Role.INVESTOR ? conversations.findByInvestorSafe(u) : conversations.findByFounderSafe(u);
        rs = rs.stream().filter(x -> !conversationDeletions.existsByRoomAndUser(x, u)).collect(Collectors.toList());
        if (rs.isEmpty()) return Map.of("results", List.of());
        List<Message> hits = messages.searchInRooms(rs, "%" + query.toLowerCase(Locale.ROOT) + "%", PageRequest.of(0, 50));
        hits = hits.stream().filter(x -> !hiddenForUser(x, u)).collect(Collectors.toList());
        MsgLookups l = lookups(hits.stream().map(Message::getId).toList(), u);
        List<Map<String, Object>> results = new ArrayList<>();
        for (Message x : hits) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("roomId", x.getRoom().getId());
            m.put("roomName", roomLabel(x.getRoom()));
            m.put("message", msgDto(x, u, l));
            results.add(m);
        }
        return Map.of("results", results);
    }

    // ------------------------------------------------------- block / report

    @PostMapping("/messaging/users/{userId}/block")
    public Map<String, Object> block(@PathVariable Long userId, HttpServletRequest r) {
        User u = me(r);
        if (u.getId().equals(userId)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You can't block yourself");
        User target = userRepo.findById(userId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (!blocks.existsByBlockerAndBlocked(u, target)) {
            Block b = new Block();
            b.setBlocker(u);
            b.setBlocked(target);
            blocks.save(b);
        }
        return Map.of("success", true, "blocked", true);
    }

    @Transactional
    @DeleteMapping("/messaging/users/{userId}/block")
    public Map<String, Object> unblock(@PathVariable Long userId, HttpServletRequest r) {
        User u = me(r);
        User target = userRepo.findById(userId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        blocks.deleteByBlockerAndBlocked(u, target);
        return Map.of("success", true, "blocked", false);
    }

    @PostMapping("/messaging/conversations/{id}/messages/{messageId}/report")
    public Map<String, Object> report(@PathVariable Long id, @PathVariable Long messageId,
            @RequestBody(required = false) Map<String, String> p, HttpServletRequest r) {
        User u = me(r);
        Conversation room = roomOr(r, id);
        Message x = messageOf(room, messageId);
        String reason = Objects.toString(p == null ? "" : p.get("reason"), "").trim();
        if (reason.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A reason is required");
        if (x.getSender().getId().equals(u.getId())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You can't report your own message");
        if (reports.existsByMessageAndReporter(x, u)) return Map.of("success", true, "alreadyReported", true);
        ReportMessage rep = new ReportMessage();
        rep.setMessage(x);
        rep.setReporter(u);
        rep.setReason(reason);
        rep.setStatus("OPEN");
        reports.save(rep);
        for (User admin : userRepo.findByRole(Role.ADMIN)) {
            notificationService.notify(admin, "A message was reported by " + u.getName() + ": " + trimTo(reason, 80),
                    "support", "reports", rep.getId());
        }
        return Map.of("success", true, "alreadyReported", false);
    }

    private String trimTo(String s, int max) {
        if (s == null) return "";
        String t = s.replaceAll("\\s+", " ").trim();
        return t.length() <= max ? t : t.substring(0, Math.max(1, max - 3)) + "...";
    }

    @GetMapping("/messaging/reports")
    public List<?> reportsAdmin(HttpServletRequest r) {
        User u = me(r);
        if (u.getRole() != Role.ADMIN) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        return reports.findTop100ByStatusOrderByCreatedAtDesc("OPEN").stream().map(rep -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rep.getId());
            m.put("reason", rep.getReason());
            m.put("status", rep.getStatus());
            m.put("createdAt", rep.getCreatedAt());
            m.put("messageId", rep.getMessage().getId());
            m.put("roomId", rep.getMessage().getRoom().getId());
            m.put("roomName", roomLabel(rep.getMessage().getRoom()));
            m.put("reporter", rep.getReporter().getName());
            m.put("messageText", rep.getMessage().isDeletedForEveryone() ? "Message deleted" : trimTo(rep.getMessage().getMessage(), 200));
            m.put("messageSender", rep.getMessage().getSender().getName());
            return m;
        }).collect(Collectors.toList());
    }

    @PostMapping("/messaging/reports/{reportId}/resolve")
    public Map<String, Object> resolveReport(@PathVariable Long reportId, @RequestParam String status, HttpServletRequest r) {
        User u = me(r);
        if (u.getRole() != Role.ADMIN) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        ReportMessage rep = reports.findById(reportId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found"));
        String st = status.equalsIgnoreCase("DISMISSED") ? "DISMISSED" : "RESOLVED";
        rep.setStatus(st);
        reports.save(rep);
        return Map.of("success", true, "status", st);
    }

    @Transactional
    @PostMapping("/messaging/reports/{reportId}/delete-message")
    public Map<String, Object> deleteReportedMessage(@PathVariable Long reportId, HttpServletRequest r) {
        User u = me(r);
        if (u.getRole() != Role.ADMIN) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        ReportMessage rep = reports.findById(reportId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found"));
        Message x = rep.getMessage();
        x.setDeletedForEveryone(true);
        x.setMessage("Message deleted");
        x.setAttachmentName(null);
        x.setAttachmentUrl(null);
        x.setAttachmentType(null);
        x.setAttachmentSize(null);
        messages.save(x);
        attachments.deleteByMessage_Id(x.getId());
        reports.deleteByMessage(x);
        publishDeleteToParticipants(x.getRoom(), x.getId(), "EVERYONE", null);
        return Map.of("success", true);
    }

    // ------------------------------------------------------- secure attachment

    /**
     * Streams a message attachment.
     *
     * <p>Access is restricted to members of the conversation the file belongs to:
     * the room is resolved from the authenticated user first, so a file from an
     * unrelated conversation can never be downloaded.</p>
     */
    @GetMapping("/files/messages/{roomId}/{fileName}")
    public ResponseEntity<Resource> file(@PathVariable Long roomId, @PathVariable String fileName, HttpServletRequest r) {
        roomOr(r, roomId);
        String name = URLDecoder.decode(fileName, StandardCharsets.UTF_8);
        if (name == null || !name.matches("^[A-Za-z0-9._-]+$")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid file name");
        }

        Optional<MessageAttachment> stored = attachments.findForDownload(roomId, name);
        if (stored.isPresent()) {
            MessageAttachment attachment = stored.get();
            String media = Objects.toString(attachment.getContentType(), guessMedia(name));
            MediaType contentType;
            try {
                contentType = MediaType.parseMediaType(media);
            } catch (Exception e) {
                contentType = MediaType.APPLICATION_OCTET_STREAM;
            }
            String downloadName = Objects.toString(attachment.getOriginalName(), name);
            return ResponseEntity.ok()
                    .contentType(contentType)
                    .header(HttpHeaders.CONTENT_DISPOSITION,
                            ContentDisposition.inline().filename(downloadName, StandardCharsets.UTF_8).build().toString())
                    .header("X-Content-Type-Options", "nosniff")
                    .header(HttpHeaders.CACHE_CONTROL, "private, max-age=300")
                    .body(new ByteArrayResource(attachment.getData()));
        }

        Path target = resolveAttachment(roomId, name);
        if (target == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "File not found");
        }
        Resource resource = new FileSystemResource(target);
        String media = guessMedia(name);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(media))
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + name.replace("\"", "") + "\"")
                .header("X-Content-Type-Options", "nosniff")
                .body(resource);
    }

    /**
     * Locates a stored attachment, checking the current storage root first and
     * then the legacy folder so that messages sent before the storage change
     * keep working.
     */
    private Path resolveAttachment(Long roomId, String name) {
        Path current = resolveInside(Paths.get(ATTACHMENT_ROOT, String.valueOf(roomId)), name);
        if (current != null) {
            return current;
        }
        return resolveInside(Paths.get(LEGACY_ATTACHMENT_ROOT, String.valueOf(roomId)), name);
    }

    /**
     * Resolves a file name inside a room folder and rejects any path that
     * escapes it (path traversal protection).
     */
    private Path resolveInside(Path root, String name) {
        Path normalizedRoot = root.normalize();
        Path target = normalizedRoot.resolve(name).normalize();
        if (!target.startsWith(normalizedRoot)) {
            return null;
        }
        if (!Files.exists(target) || !Files.isRegularFile(target)) {
            return null;
        }
        return target;
    }
}