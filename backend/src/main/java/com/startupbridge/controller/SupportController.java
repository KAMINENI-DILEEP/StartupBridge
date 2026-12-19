package com.startupbridge.controller;

import com.startupbridge.entity.SupportMessage;
import com.startupbridge.entity.SupportTicket;
import com.startupbridge.entity.User;
import com.startupbridge.repository.SupportTicketRepository;
import com.startupbridge.service.SupportTicketService;
import com.startupbridge.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/support")
public class SupportController {

    private final SupportTicketService support;

    private final SupportTicketRepository tickets;

    private final UserService users;

    public SupportController(SupportTicketService support, SupportTicketRepository tickets, UserService users) {
        this.support = support;
        this.tickets = tickets;
        this.users = users;
    }

    private User me(HttpServletRequest req) {
        if (req.getUserPrincipal() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        return users.byPrincipal(req.getUserPrincipal().getName());
    }

    @PostMapping("/public")
    public ResponseEntity<?> createPublic(@RequestBody Map<String, String> body) {
        try {
            SupportTicket t = support.createPublicTicket(
                body.getOrDefault("name", ""),
                body.getOrDefault("email", ""),
                body.getOrDefault("mobile", ""),
                body.getOrDefault("subject", ""),
                body.getOrDefault("category", "Other"),
                body.getOrDefault("message", "")
            );
            return ResponseEntity.ok(Map.of(
                "ticketNumber", t.getTicketNumber(),
                "subject", t.getSubject(),
                "status", t.getStatus(),
                "message", "Your support request has been submitted."
            ));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/tickets")
    public ResponseEntity<?> createUserTicket(@RequestBody Map<String, String> body, HttpServletRequest req) {
        try {
            User u = me(req);
            SupportTicket t = support.createUserTicket(
                u,
                body.getOrDefault("subject", ""),
                body.getOrDefault("category", "Other"),
                body.getOrDefault("message", ""),
                body.getOrDefault("source", "")
            );
            return ResponseEntity.ok(ticketDetail(t));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @GetMapping("/my")
    public List<?> myTickets(HttpServletRequest req) {
        User u = me(req);
        return tickets.findByUserOrderByUpdatedAtDesc(u).stream().map(this::ticketSummary).toList();
    }

    @GetMapping("/{ticketNumber}")
    public ResponseEntity<?> myTicketDetail(@PathVariable String ticketNumber, HttpServletRequest req) {
        User u = me(req);
        SupportTicket t = tickets.findByTicketNumber(ticketNumber).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Support ticket not found"));
        if (t.getUser() == null || !t.getUser().getId().equals(u.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed");
        }
        return ResponseEntity.ok(ticketDetail(t));
    }

    @PostMapping("/{ticketNumber}/reply")
    public ResponseEntity<?> userReply(@PathVariable String ticketNumber, @RequestBody Map<String, String> body, HttpServletRequest req) {
        try {
            User u = me(req);
            SupportTicket t = tickets.findByTicketNumber(ticketNumber).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Support ticket not found"));
            if (t.getUser() == null || !t.getUser().getId().equals(u.getId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed");
            }
            support.addUserReply(t, u, body.getOrDefault("message", ""));
            return ResponseEntity.ok(ticketDetail(t));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    private Map<String, Object> ticketSummary(SupportTicket t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("ticketNumber", t.getTicketNumber());
        m.put("subject", t.getSubject());
        m.put("category", t.getCategory());
        m.put("status", t.getStatus());
        m.put("source", t.getSource());
        m.put("createdAt", String.valueOf(t.getCreatedAt()));
        m.put("updatedAt", String.valueOf(t.getUpdatedAt()));
        m.put("userRead", t.isUserRead());
        return m;
    }

    private Map<String, Object> ticketDetail(SupportTicket t) {
        Map<String, Object> m = ticketSummary(t);
        String name = t.getUser() != null ? t.getUser().getName() : t.getVisitorName();
        String email = t.getUser() != null ? t.getUser().getEmail() : t.getVisitorEmail();
        String role = t.getUser() != null ? t.getUser().getRole().name() : "VISITOR";
        m.put("name", name == null ? "" : name);
        m.put("email", email == null ? "" : email);
        m.put("role", role);
        m.put("resolvedAt", t.getResolvedAt() == null ? null : String.valueOf(t.getResolvedAt()));
        List<Map<String, Object>> conv = support.conversation(t).stream().map(this::messageDto).toList();
        m.put("messages", conv);
        return m;
    }

    private Map<String, Object> messageDto(SupportMessage s) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId());
        m.put("senderType", s.getSenderType());
        m.put("senderName", s.getSenderName() == null ? "" : s.getSenderName());
        m.put("message", s.getMessage());
        m.put("createdAt", String.valueOf(s.getCreatedAt()));
        return m;
    }
}
