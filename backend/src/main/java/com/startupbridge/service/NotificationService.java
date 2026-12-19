package com.startupbridge.service;

import com.startupbridge.entity.Notification;
import com.startupbridge.entity.NotificationCategory;
import com.startupbridge.entity.User;
import com.startupbridge.entity.UserPreference;
import com.startupbridge.messaging.MessagingEvents;
import com.startupbridge.repository.NotificationRepository;
import com.startupbridge.repository.UserPreferenceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;

/**
 * Creates in-app notifications only when the recipient's saved preferences
 * allow the category. Security notices are always delivered.
 */
@Service
public class NotificationService {

    private final NotificationRepository notifications;
    private final UserPreferenceRepository preferences;
    private final MessagingEvents events;

    public NotificationService(NotificationRepository notifications,
                               UserPreferenceRepository preferences,
                               MessagingEvents events) {
        this.notifications = notifications;
        this.preferences = preferences;
        this.events = events;
    }

    @Transactional
    public Notification notify(User recipient, String text, String kind, String targetType, Long targetId) {
        if (recipient == null || text == null || text.isBlank()) return null;
        NotificationCategory category = categoryFor(kind);
        if (!allows(recipient, category)) return null;

        Notification n = new Notification();
        n.setUser(recipient);
        n.setText(text);
        n.setTargetType(targetType);
        n.setTargetId(targetId);
        n.setCategory(category);
        Notification saved = notifications.save(n);

        try {
            Map<String, Object> data = new LinkedHashMap<>();
            data.put("id", saved.getId());
            data.put("text", text);
            data.put("read", false);
            data.put("kind", kind == null ? "general" : kind);
            data.put("category", category.name());
            if (targetType != null) data.put("targetType", targetType);
            if (targetId != null) data.put("targetId", targetId);
            data.put("createdAt", String.valueOf(saved.getCreatedAt()));
            if (events != null) events.publish(recipient.getId(), "notification", data);
        } catch (Exception ignored) {
            // Real-time delivery is best effort; the persisted row is authoritative.
        }
        return saved;
    }

    public boolean allows(User recipient, NotificationCategory category) {
        if (recipient == null) return false;
        if (category == NotificationCategory.SECURITY) return true;
        UserPreference preference = preferences.findByUser(recipient).orElse(null);
        return preference == null || preference.allows(category);
    }

    public NotificationCategory categoryFor(String kind) {
        String k = Objects.toString(kind, "").trim().toLowerCase();
        if (k.contains("message")) return NotificationCategory.MESSAGES;
        if (k.contains("investment") || k.contains("request")) return NotificationCategory.INVESTMENT_REQUESTS;
        if (k.contains("startup") || k.contains("approval") || k.contains("verification"))
            return NotificationCategory.STARTUP_UPDATES;
        if (k.contains("support") || k.contains("ticket")) return NotificationCategory.SUPPORT;
        if (k.contains("security") || k.contains("password") || k.contains("login"))
            return NotificationCategory.SECURITY;
        return NotificationCategory.GENERAL;
    }
}
