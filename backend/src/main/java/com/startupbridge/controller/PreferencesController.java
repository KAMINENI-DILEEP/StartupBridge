package com.startupbridge.controller;

import com.startupbridge.entity.ProfileVisibility;
import com.startupbridge.entity.User;
import com.startupbridge.entity.UserPreference;
import com.startupbridge.service.PrivacyService;
import com.startupbridge.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;

/**
 * Authenticated preferences API. The account is always resolved from the
 * Spring Security principal; no endpoint accepts a user id from the browser.
 */
@RestController
@RequestMapping("/api/preferences")
public class PreferencesController {

    private final UserService users;
    private final PrivacyService privacy;

    public PreferencesController(UserService users, PrivacyService privacy) {
        this.users = users;
        this.privacy = privacy;
    }

    record VisibilityRequest(String profileVisibility, String visibility) {}
    record PrivacyPrefs(Boolean showBio, Boolean showOrganization, Boolean showLinks,
                        Boolean showIndustry, Boolean showExperience,
                        Boolean showInvestorPreferences, Boolean showContact) {}
    record NotificationPrefs(Boolean messages, Boolean investmentRequests, Boolean startupUpdates,
                             Boolean support, Boolean general) {}

    private User me(HttpServletRequest request) {
        if (request.getUserPrincipal() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        return users.byPrincipal(request.getUserPrincipal().getName());
    }

    @GetMapping
    public Map<String, Object> get(HttpServletRequest request) {
        User user = me(request);
        return dto(user, privacy.getOrCreate(user));
    }

    @Transactional
    @PutMapping("/profile-visibility")
    public Map<String, Object> updateVisibility(@RequestBody(required = false) VisibilityRequest body,
                                                HttpServletRequest request) {
        User user = me(request);
        if (body == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a profile visibility option.");
        String raw = body.profileVisibility() != null ? body.profileVisibility() : body.visibility();
        if (raw == null || raw.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a profile visibility option.");
        }
        ProfileVisibility visibility;
        try {
            visibility = ProfileVisibility.from(raw);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
        }

        UserPreference pref = privacy.getOrCreate(user);
        pref.setProfileVisibility(visibility);
        privacy.save(pref);
        return dto(user, pref);
    }

    @Transactional
    @PutMapping("/privacy")
    public Map<String, Object> updatePrivacy(@RequestBody(required = false) PrivacyPrefs body,
                                             HttpServletRequest request) {
        User user = me(request);
        if (body == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Privacy preferences are required.");
        if (body.showBio() == null && body.showOrganization() == null && body.showLinks() == null
                && body.showIndustry() == null && body.showExperience() == null
                && body.showInvestorPreferences() == null && body.showContact() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose at least one privacy field.");
        }

        UserPreference pref = privacy.getOrCreate(user);
        if (body.showBio() != null) pref.setShowBio(body.showBio());
        if (body.showOrganization() != null) pref.setShowOrganization(body.showOrganization());
        if (body.showLinks() != null) pref.setShowLinks(body.showLinks());
        if (body.showIndustry() != null) pref.setShowIndustry(body.showIndustry());
        if (body.showExperience() != null) pref.setShowExperience(body.showExperience());
        if (body.showInvestorPreferences() != null) pref.setShowInvestorPreferences(body.showInvestorPreferences());
        if (body.showContact() != null) pref.setShowContact(body.showContact());
        privacy.save(pref);
        return dto(user, pref);
    }

    @Transactional
    @PutMapping("/notifications")
    public Map<String, Object> updateNotifications(@RequestBody(required = false) NotificationPrefs body,
                                                   HttpServletRequest request) {
        User user = me(request);
        if (body == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Notification preferences are required.");
        if (body.messages() == null && body.investmentRequests() == null && body.startupUpdates() == null
                && body.support() == null && body.general() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose at least one notification category.");
        }

        UserPreference pref = privacy.getOrCreate(user);
        if (body.messages() != null) pref.setNotifyMessages(body.messages());
        if (body.investmentRequests() != null) pref.setNotifyInvestmentRequests(body.investmentRequests());
        if (body.startupUpdates() != null) pref.setNotifyStartupUpdates(body.startupUpdates());
        if (body.support() != null) pref.setNotifySupport(body.support());
        if (body.general() != null) pref.setNotifyGeneral(body.general());
        pref.setNotifySecurity(true);
        privacy.save(pref);
        return dto(user, pref);
    }

    private Map<String, Object> dto(User user, UserPreference p) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("profileVisibility", p.getProfileVisibility().name());

        Map<String, Object> privacyFields = new LinkedHashMap<>();
        privacyFields.put("bio", p.isShowBio());
        privacyFields.put("organization", p.isShowOrganization());
        privacyFields.put("links", p.isShowLinks());
        privacyFields.put("industry", p.isShowIndustry());
        privacyFields.put("experience", p.isShowExperience());
        privacyFields.put("investorPreferences", p.isShowInvestorPreferences());
        privacyFields.put("contact", p.isShowContact());
        out.put("privacy", privacyFields);

        Map<String, Object> notificationFields = new LinkedHashMap<>();
        notificationFields.put("messages", p.isNotifyMessages());
        notificationFields.put("investmentRequests", p.isNotifyInvestmentRequests());
        notificationFields.put("startupUpdates", p.isNotifyStartupUpdates());
        notificationFields.put("support", p.isNotifySupport());
        notificationFields.put("general", p.isNotifyGeneral());
        notificationFields.put("security", true);
        out.put("notifications", notificationFields);

        Map<String, Object> account = new LinkedHashMap<>();
        account.put("email", Objects.toString(user.getEmail(), ""));
        account.put("role", user.getRole() == null ? "" : user.getRole().name());
        account.put("emailVerified", Objects.toString(user.getEmailVerified(), "NO"));
        account.put("accountStatus", Objects.toString(user.getAccountStatus(), "ACTIVE"));
        account.put("verificationStatus", Objects.toString(user.getVerificationStatus(), ""));
        account.put("profileCompletion", user.getProfileCompletion() == null ? 0 : user.getProfileCompletion());
        account.put("createdAt", user.getCreatedAt());
        out.put("account", account);
        return out;
    }
}
