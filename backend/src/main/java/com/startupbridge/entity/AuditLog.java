package com.startupbridge.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * Audit trail entry for administrator actions.
 *
 * <p>Entries are never deleted. The Admin dashboard can archive the most
 * recent entries so the "Recent Audit Actions" panel starts fresh, while the
 * complete history remains available in the Audit Log view.</p>
 */
@Entity
@Table(name = "audit_logs")
public class AuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    private User user;

    @Column(length = 150)
    private String action;

    @Column(length = 80)
    private String entityType;

    private Long entityId;

    /**
     * True when the entry has been cleared from the Admin dashboard's
     * "Recent Audit Actions" panel. Archived entries stay in the database and
     * in the full Audit Log view.
     */
    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean archived = false;

    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean cleared = false;

    public boolean isCleared() { return cleared; }

    private Instant createdAt = Instant.now();

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User v) {
        user = v;
    }

    public String getAction() {
        return action;
    }

    public void setAction(String v) {
        action = v;
    }

    public String getEntityType() {
        return entityType;
    }

    public void setEntityType(String v) {
        entityType = v;
    }

    public Long getEntityId() {
        return entityId;
    }

    public void setEntityId(Long v) {
        entityId = v;
    }

    public boolean isArchived() {
        return archived;
    }

    public void setArchived(boolean v) {
        archived = v;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant v) {
        createdAt = v;
    }
}
