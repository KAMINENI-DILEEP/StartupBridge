package com.startupbridge.controller;

import com.startupbridge.entity.AuditLog;
import com.startupbridge.entity.Role;
import com.startupbridge.entity.Startup;
import com.startupbridge.entity.User;
import com.startupbridge.repository.AuditLogRepository;
import com.startupbridge.repository.StartupRepository;
import com.startupbridge.service.NotificationService;
import com.startupbridge.service.StartupDeletionService;
import com.startupbridge.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Admin-only startup management API. The legacy {@code GET /api/admin/startups}
 * array endpoint is kept for the approval cards; this controller adds a
 * paginated, searchable listing and the protected deletion operation.
 */
@RestController
@RequestMapping("/api/admin/startups")
public class AdminStartupManagementController {

    private static final Set<String> STARTUP_STATUSES =
            Set.of("DRAFT", "PENDING", "APPROVED", "REJECTED", "MODIFY", "PAUSED");
    private static final Set<String> VERIFICATION_STATUSES =
            Set.of("PENDING", "INCOMPLETE", "REVIEWING", "VERIFIED", "REJECTED");
    private static final List<String> COUNT_ORDER =
            List.of("DRAFT", "PENDING", "APPROVED", "REJECTED", "MODIFY", "PAUSED");

    private final UserService users;
    private final StartupRepository startups;
    private final AuditLogRepository audit;
    private final StartupDeletionService deletion;
    private final NotificationService notifications;

    public AdminStartupManagementController(UserService users,
                                            StartupRepository startups,
                                            AuditLogRepository audit,
                                            StartupDeletionService deletion,
                                            NotificationService notifications) {
        this.users = users;
        this.startups = startups;
        this.audit = audit;
        this.deletion = deletion;
        this.notifications = notifications;
    }

    @GetMapping("/page")
    @Transactional(readOnly = true)
    public Map<String, Object> page(
            @RequestParam(required = false) String q,
            @RequestParam(required = false, defaultValue = "ALL") String status,
            @RequestParam(required = false, defaultValue = "ALL") String verification,
            @RequestParam(required = false, defaultValue = "0") int page,
            @RequestParam(required = false, defaultValue = "20") int size,
            HttpServletRequest request) {
        admin(request);

        String query = q == null ? "" : q.trim();
        if (query.length() > 120) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Search query is too long.");
        }
        String statusFilter = normalizeFilter(status, STARTUP_STATUSES, "startup status");
        String verificationFilter = normalizeFilter(verification, VERIFICATION_STATUSES, "verification status");
        int pageNumber = Math.max(0, page);
        int pageSize = Math.min(100, Math.max(1, size));

        Page<Startup> result = startups.findAdminPage(
                query,
                statusFilter,
                verificationFilter,
                "%" + query.toLowerCase(Locale.ROOT) + "%",
                PageRequest.of(pageNumber, pageSize));

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("items", result.getContent().stream().map(this::item).toList());
        response.put("total", result.getTotalElements());
        response.put("page", result.getNumber());
        response.put("size", result.getSize());
        response.put("totalPages", result.getTotalPages());
        response.put("counts", counts());
        return response;
    }

    @DeleteMapping("/{id}")
    @Transactional
    public Map<String, Object> delete(
            @PathVariable Long id,
            @RequestParam(required = false) String expectedStatus,
            HttpServletRequest request) {
        User admin = admin(request);
        Startup startup = startups.findByIdWithFounderForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Startup not found"));

        if (expectedStatus != null && !expectedStatus.isBlank()
                && !expectedStatus.trim().equalsIgnoreCase(startup.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This startup changed since the page loaded. Refresh and try again.");
        }

        String name = startup.getName();
        User founder = startup.getFounder();

        // Audit rows do not have a foreign key to startups, so the history is
        // retained after the startup itself is removed.
        AuditLog entry = new AuditLog();
        entry.setUser(admin);
        entry.setAction("Deleted startup: " + name + " (#" + id + ")");
        entry.setEntityType("STARTUP");
        entry.setEntityId(id);
        audit.save(entry);

        if (founder != null) {
            notifications.notify(founder,
                    "An administrator removed your startup " + name + ".",
                    "startups", null, null);
        }

        deletion.deleteStartup(startup);
        return Map.of("success", true, "id", id, "deleted", true);
    }

    private User admin(HttpServletRequest request) {
        if (request.getUserPrincipal() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Admin authentication required");
        }
        User user = users.byPrincipal(request.getUserPrincipal().getName());
        if (user == null || user.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Access denied: Administrator privileges required");
        }
        return user;
    }

    private String normalizeFilter(String value, Set<String> allowed, String label) {
        String normalized = value == null ? "ALL" : value.trim().toUpperCase(Locale.ROOT);
        if (normalized.isBlank()) {
            normalized = "ALL";
        }
        if (!"ALL".equals(normalized) && !allowed.contains(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid " + label);
        }
        return normalized;
    }

    private Map<String, Long> counts() {
        Map<String, Long> counts = new LinkedHashMap<>();
        long all = 0L;
        for (String status : COUNT_ORDER) {
            counts.put(status, 0L);
        }
        for (Object[] row : startups.countByStatusGroup()) {
            String status = String.valueOf(row[0]);
            long count = ((Number) row[1]).longValue();
            all += count;
            counts.put(status, count);
        }
        Map<String, Long> ordered = new LinkedHashMap<>();
        ordered.put("ALL", all);
        ordered.putAll(counts);
        return ordered;
    }

    private Map<String, Object> item(Startup startup) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", startup.getId());
        item.put("startupCode", startup.getStartupCode());
        item.put("name", startup.getName());
        item.put("logoUrl", startup.getLogoUrl());
        item.put("industry", startup.getIndustry());
        item.put("category", startup.getCategory());
        item.put("status", startup.getStatus());
        item.put("verificationStatus", startup.getVerificationStatus());
        item.put("createdAt", startup.getCreatedAt());
        User founder = startup.getFounder();
        item.put("founderId", founder == null ? null : founder.getId());
        item.put("founderName", founder == null ? "Unknown founder" : founder.getName());
        return item;
    }
}
