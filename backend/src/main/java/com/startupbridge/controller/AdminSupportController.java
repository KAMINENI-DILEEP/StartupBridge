package com.startupbridge.controller;

import com.startupbridge.entity.Role;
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
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/admin/support")
public class AdminSupportController {
    @org.springframework.beans.factory.annotation.Autowired private org.springframework.jdbc.core.JdbcTemplate identityDb;
    private void requireDecision(String number){
        if(identityDb.queryForObject("select count(*) from sb_departure where ticket=? and state='PENDING'",Integer.class,number)>0)
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Decide the deletion request first.");
        if(identityDb.queryForObject("select count(*) from student_identity where ticket=? and outcome='APPEALED'",Integer.class,number)>0)
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Approve or reject the student ID first.");
    }

    private final SupportTicketService support;

    private final SupportTicketRepository tickets;

    private final UserService users;

    public AdminSupportController(SupportTicketService support, SupportTicketRepository tickets, UserService users) {
        this.support = support;
        this.tickets = tickets;
        this.users = users;
    }

    private User admin(HttpServletRequest req) {
        if (req.getUserPrincipal() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Admin authentication required");
        }
        User u = users.byPrincipal(req.getUserPrincipal().getName());
        if (u.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: Administrator privileges required");
        }
        return u;
    }

    @GetMapping("/messages")
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public List<?> list(
        HttpServletRequest req,
        @RequestParam(required = false) String q,
        @RequestParam(required = false, defaultValue = "ALL") String status,
        @RequestParam(required = false, defaultValue = "ALL") String category,
        @RequestParam(required = false, defaultValue = "ALL") String source,
        @RequestParam(required = false, defaultValue = "ALL") String role,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "100") int size
    ) {
        admin(req);
        String statusF = norm(status);
        String categoryF = norm(category);
        String sourceF = norm(source);
        String roleF = norm(role);
        String query = q == null ? "" : q.trim().toLowerCase(java.util.Locale.ROOT);
        List<SupportTicket> all = tickets.findAllWithUserOrderByUpdatedAtDesc();
        java.util.List<SupportTicket> rows = new java.util.ArrayList<>();
        for (SupportTicket t : all) {
            if (!matchStatus(t, statusF)) {
                continue;
            }
            if (!matchText(t.getCategory(), categoryF)) {
                continue;
            }
            if (!matchText(t.getSource(), sourceF)) {
                continue;
            }
            if (!filterByRole(t, roleF)) {
                continue;
            }
            if (!matchQuery(t, query)) {
                continue;
            }
            rows.add(t);
        }
        int from = Math.max(0, page) * Math.min(200, Math.max(10, size));
        if (from >= rows.size()) {
            return java.util.List.of();
        }
        int to = Math.min(rows.size(), from + Math.min(200, Math.max(10, size)));
        return rows.subList(from, to).stream()
            .map(this::ticketSummary)
            .toList();
    }

    @GetMapping("/summary")
    public Map<String, Object> summary(HttpServletRequest req) {
        admin(req);
        long open = 0;
        long newCount = 0;
        long inProgress = 0;
        long waiting = 0;
        long resolved = 0;
        long closed = 0;
        long total = 0;
        for (Object[] row : tickets.countGroupedByStatus()) {
            String status = row[0] == null ? "" : String.valueOf(row[0]).toUpperCase(java.util.Locale.ROOT);
            long n = row[1] instanceof Number num ? num.longValue() : 0;
            total += n;
            switch (status) {
                case "NEW" -> { newCount = n; open += n; }
                case "OPEN" -> open += n;
                case "IN_PROGRESS" -> inProgress = n;
                case "WAITING_FOR_USER" -> waiting = n;
                case "RESOLVED" -> resolved = n;
                case "CLOSED" -> closed = n;
                default -> { }
            }
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("open", open);
        m.put("newCount", newCount);
        m.put("inProgress", inProgress);
        m.put("waiting", waiting);
        m.put("resolved", resolved);
        m.put("closed", closed);
        m.put("unread", tickets.countByAdminReadFalse());
        m.put("total", total);
        return m;
    }

    @GetMapping("/messages/{ticketNumber}")
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public ResponseEntity<?> detail(@PathVariable String ticketNumber, HttpServletRequest req) {
        admin(req);
        SupportTicket t = tickets.findByTicketNumber(ticketNumber).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Support ticket not found"));
        support.markAdminRead(t);
        return ResponseEntity.ok(ticketDetail(t));
    }

    @PostMapping("/messages/{ticketNumber}/reply")
    public ResponseEntity<?> reply(@PathVariable String ticketNumber, @RequestBody Map<String, String> body, HttpServletRequest req) {
        try {
            User a = admin(req);
            SupportTicket t = tickets.findByTicketNumber(ticketNumber).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Support ticket not found"));
            support.addAdminReply(t, a, body.getOrDefault("message", ""));
            return ResponseEntity.ok(ticketDetail(t));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @PatchMapping("/messages/{ticketNumber}/status")
    public ResponseEntity<?> changeStatus(@PathVariable String ticketNumber, @RequestBody Map<String, String> body, HttpServletRequest req) {
        try {
            User a = admin(req);
            SupportTicket t = tickets.findByTicketNumber(ticketNumber).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Support ticket not found"));
            if(java.util.Set.of("RESOLVED","CLOSED").contains(body.getOrDefault("status","").trim().toUpperCase(java.util.Locale.ROOT)))requireDecision(ticketNumber);
            support.changeStatus(t, body.getOrDefault("status", ""), a);
            return ResponseEntity.ok(ticketDetail(t));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @PatchMapping("/messages/{ticketNumber}/read")
    public ResponseEntity<?> markRead(@PathVariable String ticketNumber, HttpServletRequest req) {
        admin(req);
        SupportTicket t = tickets.findByTicketNumber(ticketNumber).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Support ticket not found"));
        support.markAdminRead(t);
        return ResponseEntity.ok(ticketDetail(t));
    }

    @DeleteMapping("/messages/{ticketNumber}")
    public ResponseEntity<?> deleteTicket(@PathVariable String ticketNumber, HttpServletRequest req) {
        admin(req);
        SupportTicket t = tickets.findByTicketNumber(ticketNumber).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Support ticket not found"));
        requireDecision(ticketNumber);
        support.deleteTicket(t);
        return ResponseEntity.ok(Map.of("success", true, "ticketNumber", ticketNumber));
    }

    private boolean filterByRole(SupportTicket t, String roleFilter) {
        if (roleFilter == null || roleFilter.isBlank() || roleFilter.equals("ALL")) {
            return true;
        }
        if (roleFilter.equals("VISITOR")) {
            return t.getUser() == null;
        }
        if (t.getUser() == null || t.getUser().getRole() == null) {
            return false;
        }
        return t.getUser().getRole().name().equalsIgnoreCase(roleFilter);
    }

    private String norm(String v) {
        if (v == null || v.isBlank()) {
            return "ALL";
        }
        return v.trim().toUpperCase(java.util.Locale.ROOT);
    }

    private boolean matchStatus(SupportTicket t, String statusF) {
        if (statusF == null || statusF.equals("ALL") || statusF.isBlank()) {
            return true;
        }
        String s = t.getStatus() == null ? "" : t.getStatus().trim().toUpperCase(java.util.Locale.ROOT);
        return s.equals(statusF);
    }

    private boolean matchText(String value, String filter) {
        if (filter == null || filter.equals("ALL") || filter.isBlank()) {
            return true;
        }
        String v = value == null ? "" : value.trim();
        return v.equalsIgnoreCase(filter) || v.toUpperCase(java.util.Locale.ROOT).equals(filter);
    }

    private boolean matchQuery(SupportTicket t, String query) {
        if (query == null || query.isBlank()) {
            return true;
        }
        String ticket = safe(t.getTicketNumber()).toLowerCase(java.util.Locale.ROOT);
        String subject = safe(t.getSubject()).toLowerCase(java.util.Locale.ROOT);
        String visitorName = safe(t.getVisitorName()).toLowerCase(java.util.Locale.ROOT);
        String visitorEmail = safe(t.getVisitorEmail()).toLowerCase(java.util.Locale.ROOT);
        String userName = "";
        String userEmail = "";
        try {
            if (t.getUser() != null) {
                userName = safe(t.getUser().getName()).toLowerCase(java.util.Locale.ROOT);
                userEmail = safe(t.getUser().getEmail()).toLowerCase(java.util.Locale.ROOT);
            }
        } catch (Exception ignored) {
        }
        return ticket.contains(query) || subject.contains(query) || visitorName.contains(query) || visitorEmail.contains(query) || userName.contains(query) || userEmail.contains(query);
    }

    private String safe(String v) {
        return v == null ? "" : v;
    }

    private Map<String, Object> ticketSummary(SupportTicket t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("ticketNumber", t.getTicketNumber());
        m.put("accountDeleted",t.isAccountDeleted());
        String name = t.getUser() != null ? t.getUser().getName() : t.getVisitorName();
        String email = t.getUser() != null ? t.getUser().getEmail() : t.getVisitorEmail();
        String role = t.getUser() != null ? t.getUser().getRole().name() : "VISITOR";
        m.put("name", name == null ? "" : name);
        m.put("email", email == null ? "" : email);
        m.put("role", role);
        m.put("userId", t.getUser()==null?null:t.getUser().getId());
        m.put("subject", t.getSubject());
        m.put("category", t.getCategory());
        m.put("status", t.getStatus());
        m.put("source", t.getSource());
        m.put("adminRead", t.isAdminRead());
        m.put("createdAt", String.valueOf(t.getCreatedAt()));
        m.put("updatedAt", String.valueOf(t.getUpdatedAt()));
        return m;
    }

    private Map<String, Object> ticketDetail(SupportTicket t) {
        Map<String, Object> m = ticketSummary(t);
        m.put("activeAppeal",identityDb.queryForObject("select count(*) from student_identity where ticket=? and outcome='APPEALED'",Integer.class,t.getTicketNumber())>0);
        m.put("deletion",identityDb.queryForList("select state,reason,decision,uid from sb_departure where ticket=?",t.getTicketNumber()).stream().findFirst().orElse(null));
        m.put("resolvedAt", t.getResolvedAt() == null ? null : String.valueOf(t.getResolvedAt()));
        m.put("resolvedBy", t.getResolvedBy() == null ? null : t.getResolvedBy().getEmail());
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
