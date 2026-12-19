package com.startupbridge.ai;

import com.startupbridge.entity.User;
import com.startupbridge.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/ai")
public class AIController {

    private static final Logger log = LoggerFactory.getLogger(AIController.class);
    // Simple per-client limiter: max 12 requests per 60s.
    private static final int MAX_REQUESTS = 12;
    private static final long WINDOW_MS = 60_000L;
    private final Map<String, Deque<Long>> rateBuckets = new ConcurrentHashMap<>();

    private final AIService ai;
    private final UserService users;

    public AIController(AIService ai, UserService users) {
        this.ai = ai;
        this.users = users;
    }

    private void enforceRateLimit(String clientKey) {
        long now = System.currentTimeMillis();
        Deque<Long> timestamps = rateBuckets.computeIfAbsent(clientKey, k -> new ArrayDeque<>());
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && (now - timestamps.peekFirst()) > WINDOW_MS) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= MAX_REQUESTS) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many messages. Please slow down and try again in a moment.");
            }
            timestamps.addLast(now);
        }
    }

    private String clientKey(HttpServletRequest r) {
        if (r.getUserPrincipal() != null) return "u:" + r.getUserPrincipal().getName();
        String ip = r.getRemoteAddr();
        return "ip:" + (ip == null ? "unknown" : ip);
    }

    private User resolveUserOrGuest(HttpServletRequest r) {
        if (r.getUserPrincipal() != null) {
            try {
                User u=users.byPrincipal(r.getUserPrincipal().getName());
                if(!"ACTIVE".equalsIgnoreCase(u.getAccountStatus()))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Inactive account");
                return u;
            } catch (ResponseStatusException e){throw e;}catch(Exception e){throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Session unavailable");}
        }
        return null;
    }

    @PostMapping("/chat")
    public Map<String, Object> chat(@RequestBody Map<String, Object> p, HttpServletRequest r) {
        enforceRateLimit(clientKey(r));
        User u = resolveUserOrGuest(r);
        String cid = Objects.toString(p.get("conversationId"), "").trim();

        if (cid.isBlank() || cid.length() > 60) {
            cid = UUID.randomUUID().toString();
        }
        String msg = Objects.toString(p.get("message"), Objects.toString(p.get("prompt"), "")).trim();
        if (msg.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message cannot be empty.");
        }

        Long startupId = null;
        try {
            if (p.get("startupId") != null && !String.valueOf(p.get("startupId")).isBlank()) {
                startupId = Long.valueOf(String.valueOf(p.get("startupId")));
            }
        } catch (Exception ignored) {}

        log.info("Chat request received: conversationId={} messageLength={}", cid, msg.length());

        AIService.ChatAgentResponse resp = ai.chatAgent(u, cid, msg, startupId);

        log.info("Chat response ready: conversationId={} replyLength={}",
            cid,
            resp.reply() == null ? 0 : resp.reply().length()
        );

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("success", true);
        out.put("conversationId", cid);
        out.put("reply", resp.reply());
        return out;
    }

    @GetMapping("/history")
    public Map<String, Object> history(@RequestParam(required = false) String conversationId, HttpServletRequest r) {
        User u = resolveUserOrGuest(r);
        String cid = conversationId == null ? "" : conversationId.trim();
        // Missing/unknown/deleted conversations are normal (e.g. after Clear
        // Chat): the user-scoped query below yields an empty list, never 500.
        // Ownership is enforced by filtering on the authenticated user — a
        // foreign conversationId simply returns no messages (never 403/500).
        try {
            return Map.of("messages", ai.history(u, cid));
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            log.error("AI history failed for conversationId={}: {}", cid, e.getMessage(), e);
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not load chat history.");
        }
    }

    @DeleteMapping("/history")
    public ResponseEntity<Void> clear(@RequestParam String conversationId, HttpServletRequest r) {
        User u = resolveUserOrGuest(r);
        ai.clear(u, conversationId);
        return ResponseEntity.noContent().build();
    }

}
