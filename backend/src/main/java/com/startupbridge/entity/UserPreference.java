package com.startupbridge.entity;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Per-user privacy and in-app notification preferences. Rows are created lazily
 * with safe defaults, so existing accounts continue to behave as before.
 */
@Entity
@Table(name = "user_preferences", uniqueConstraints = {
        @UniqueConstraint(name = "uq_user_preference_user", columnNames = "user_id")
})
public class UserPreference {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "profile_visibility", length = 20, nullable = false)
    private ProfileVisibility profileVisibility = ProfileVisibility.VISIBLE;

    @Column(name = "show_bio", nullable = false)
    private boolean showBio = true;

    @Column(name = "show_organization", nullable = false)
    private boolean showOrganization = true;

    @Column(name = "show_links", nullable = false)
    private boolean showLinks = true;

    @Column(name = "show_industry", nullable = false)
    private boolean showIndustry = true;

    @Column(name = "show_experience", nullable = false)
    private boolean showExperience = true;

    @Column(name = "show_investor_preferences", nullable = false)
    private boolean showInvestorPreferences = true;

    @Column(name = "show_contact", nullable = false)
    private boolean showContact = false;

    @Column(name = "notify_messages", nullable = false)
    private boolean notifyMessages = true;

    @Column(name = "notify_investment_requests", nullable = false)
    private boolean notifyInvestmentRequests = true;

    @Column(name = "notify_startup_updates", nullable = false)
    private boolean notifyStartupUpdates = true;

    @Column(name = "notify_meetings", nullable = false)
    private boolean notifyMeetings = true;

    @Column(name = "notify_support", nullable = false)
    private boolean notifySupport = true;

    @Column(name = "notify_general", nullable = false)
    private boolean notifyGeneral = true;

    @Column(name = "notify_security", nullable = false)
    private boolean notifySecurity = true;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public ProfileVisibility getProfileVisibility() { return profileVisibility == null ? ProfileVisibility.VISIBLE : profileVisibility; }
    public void setProfileVisibility(ProfileVisibility profileVisibility) { this.profileVisibility = profileVisibility; }
    public boolean isShowBio() { return showBio; }
    public void setShowBio(boolean showBio) { this.showBio = showBio; }
    public boolean isShowOrganization() { return showOrganization; }
    public void setShowOrganization(boolean showOrganization) { this.showOrganization = showOrganization; }
    public boolean isShowLinks() { return showLinks; }
    public void setShowLinks(boolean showLinks) { this.showLinks = showLinks; }
    public boolean isShowIndustry() { return showIndustry; }
    public void setShowIndustry(boolean showIndustry) { this.showIndustry = showIndustry; }
    public boolean isShowExperience() { return showExperience; }
    public void setShowExperience(boolean showExperience) { this.showExperience = showExperience; }
    public boolean isShowInvestorPreferences() { return showInvestorPreferences; }
    public void setShowInvestorPreferences(boolean showInvestorPreferences) { this.showInvestorPreferences = showInvestorPreferences; }
    public boolean isShowContact() { return showContact; }
    public void setShowContact(boolean showContact) { this.showContact = showContact; }
    public boolean isNotifyMessages() { return notifyMessages; }
    public void setNotifyMessages(boolean notifyMessages) { this.notifyMessages = notifyMessages; }
    public boolean isNotifyInvestmentRequests() { return notifyInvestmentRequests; }
    public void setNotifyInvestmentRequests(boolean notifyInvestmentRequests) { this.notifyInvestmentRequests = notifyInvestmentRequests; }
    public boolean isNotifyStartupUpdates() { return notifyStartupUpdates; }
    public void setNotifyStartupUpdates(boolean notifyStartupUpdates) { this.notifyStartupUpdates = notifyStartupUpdates; }
    public boolean isNotifySupport() { return notifySupport; }
    public void setNotifySupport(boolean notifySupport) { this.notifySupport = notifySupport; }
    public boolean isNotifyGeneral() { return notifyGeneral; }
    public void setNotifyGeneral(boolean notifyGeneral) { this.notifyGeneral = notifyGeneral; }
    public boolean isNotifySecurity() { return notifySecurity; }
    public void setNotifySecurity(boolean notifySecurity) { this.notifySecurity = notifySecurity; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    public boolean allows(NotificationCategory category) {
        if (category == null) return notifyGeneral;
        return switch (category) {
            case MESSAGES -> notifyMessages;
            case INVESTMENT_REQUESTS -> notifyInvestmentRequests;
            case STARTUP_UPDATES -> notifyStartupUpdates;
            case SUPPORT -> notifySupport;
            case SECURITY -> true;
            case GENERAL -> notifyGeneral;
        };
    }
}
