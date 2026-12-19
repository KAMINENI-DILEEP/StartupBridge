package com.startupbridge.service;

import com.startupbridge.entity.*;
import com.startupbridge.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

/**
 * Central privacy policy for professional profiles.
 *
 * <p>Visibility is always resolved from the authenticated viewer and the
 * target account. A missing preference row is treated as VISIBLE with contact
 * details hidden, which keeps existing accounts backward compatible.</p>
 */
@Service
public class PrivacyService {

    private final UserPreferenceRepository preferences;
    private final ConversationRepository conversations;
    private final InvestmentRequestRepository requests;

    public PrivacyService(UserPreferenceRepository preferences,
                          ConversationRepository conversations,
                          InvestmentRequestRepository requests) {
        this.preferences = preferences;
        this.conversations = conversations;
        this.requests = requests;
    }

    public UserPreference preferenceFor(User user) {
        if (user == null) return defaultPreference(null);
        return preferences.findByUser(user).orElseGet(() -> defaultPreference(user));
    }

    @Transactional
    public UserPreference getOrCreate(User user) {
        if (user == null) throw new IllegalArgumentException("Account is required.");
        return preferences.findByUser(user).orElseGet(() -> {
            UserPreference p = defaultPreference(user);
            return preferences.save(p);
        });
    }

    public UserPreference save(UserPreference preference) {
        preference.setUpdatedAt(Instant.now());
        return preferences.save(preference);
    }

    private UserPreference defaultPreference(User user) {
        UserPreference p = new UserPreference();
        p.setUser(user);
        return p;
    }

    public boolean isSelf(User viewer, User target) {
        return viewer != null && target != null && viewer.getId() != null
                && viewer.getId().equals(target.getId());
    }

    public boolean isAdmin(User viewer) {
        return viewer != null && viewer.getRole() == Role.ADMIN;
    }

    /**
     * Role eligibility for a professional profile. Investors may view founders
     * and founders may view investors; admins can view both. Unrelated roles
     * are never eligible through discovery.
     */
    public boolean isEligibleViewer(User viewer, User target) {
        if (viewer == null || target == null) return false;
        if (isSelf(viewer, target) || isAdmin(viewer)) return true;
        if (target.getRole() == Role.INVESTOR) return viewer.getRole() == Role.ENTREPRENEUR;
        if (target.getRole() == Role.ENTREPRENEUR) return viewer.getRole() == Role.INVESTOR;
        return false;
    }

    public boolean hasRelationship(User viewer, User target) {
        if (viewer == null || target == null || viewer.getId() == null || target.getId() == null) return false;
        if (isSelf(viewer, target)) return true;
        Long a = viewer.getId();
        Long b = target.getId();
        return conversations.existsBetween(a, b)
                || requests.existsBetween(a, b);
    }

    public boolean canViewProfile(User viewer, User target) {
        if (target == null) return false;
        if (viewer == null) return false;
        if (isSelf(viewer, target) || isAdmin(viewer)) return true;
        if (!"ACTIVE".equalsIgnoreCase(Objects.toString(target.getAccountStatus(), "ACTIVE"))) return false;
        if (!isEligibleViewer(viewer, target)) return false;

        UserPreference preference = preferenceFor(target);
        return switch (preference.getProfileVisibility()) {
            case VISIBLE -> true;
            case CONNECTIONS -> hasRelationship(viewer, target);
            case HIDDEN -> false;
        };
    }

    /** Discovery uses the same rule; kept as a named method for readability. */
    public boolean isDiscoverable(User viewer, User target) {
        return canViewProfile(viewer, target);
    }

    public boolean canSeeContact(User viewer, User target, UserPreference preference) {
        if (viewer == null || target == null) return false;
        if (isSelf(viewer, target) || isAdmin(viewer)) return true;
        if (!preference.isShowContact()) return false;
        return canViewProfile(viewer, target);
    }

    /**
     * Safe founder/peer summary used in startup cards, chat details and search.
     * It never exposes email, mobile, password or security fields unless the
     * owner/admin explicitly qualifies.
     */
    public Map<String, Object> publicUserSummary(User target, User viewer) {
        Map<String, Object> m = new LinkedHashMap<>();
        if (target == null) return m;
        UserPreference p = preferenceFor(target);
        boolean selfOrAdmin = isSelf(viewer, target) || isAdmin(viewer);
        boolean contact = canSeeContact(viewer, target, p);

        m.put("id", target.getId());
        m.put("name", Objects.toString(target.getName(), ""));
        m.put("role", target.getRole() == null ? "" : target.getRole().name());
        m.put("photoUrl", Objects.toString(target.getPhotoUrl(), ""));
        m.put("verificationStatus", target.getVerificationStatus() != null ? target.getVerificationStatus() : "UNVERIFIED");
        m.put("profileCompletion", target.getProfileCompletion() == null ? 0 : target.getProfileCompletion());

        if (selfOrAdmin || p.isShowBio()) m.put("bio", Objects.toString(target.getBio(), ""));
        if (selfOrAdmin || p.isShowOrganization()) {
            m.put("organization", Objects.toString(target.getOrganization(), ""));
            m.put("designation", Objects.toString(target.getDesignation(), ""));
        }
        if (selfOrAdmin || p.isShowLinks()) {
            m.put("website", Objects.toString(target.getWebsite(), ""));
            m.put("linkedin", Objects.toString(target.getLinkedin(), ""));
        }
        if (selfOrAdmin || p.isShowIndustry()) {
            m.put("industryPreferences", Objects.toString(target.getIndustryPreferences(), ""));
        }
        if (selfOrAdmin || p.isShowExperience()) {
            m.put("yearsExperience", target.getYearsExperience());
            m.put("startupsInvestedCount", target.getStartupsInvestedCount());
            m.put("successfulExitsCount", target.getSuccessfulExitsCount());
        }
        if (selfOrAdmin || p.isShowInvestorPreferences()) {
            m.put("investorType", Objects.toString(target.getInvestorType(), ""));
            m.put("stagePreferences", Objects.toString(target.getStagePreferences(), ""));
            m.put("locationPreferences", Objects.toString(target.getLocationPreferences(), ""));
            m.put("preferredGeography", Objects.toString(target.getPreferredGeography(), ""));
            m.put("investmentMin", target.getInvestmentMin());
            m.put("investmentMax", target.getInvestmentMax());
        }
        if (contact) {
            m.put("email", Objects.toString(target.getEmail(), ""));
            m.put("mobileNumber", selfOrAdmin ? Objects.toString(target.getMobileNumber(), "") : maskMobile(target.getMobileNumber()));
        }
        return m;
    }

    /** Compact investor card that respects the same field-level switches. */
    public Map<String, Object> investorCard(User target, User viewer) {
        UserPreference p = preferenceFor(target);
        boolean selfOrAdmin = isSelf(viewer, target) || isAdmin(viewer);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", target.getId());
        m.put("name", Objects.toString(target.getName(), "Investor"));
        m.put("role", target.getRole() == null ? "INVESTOR" : target.getRole().name());
        m.put("photoUrl", Objects.toString(target.getPhotoUrl(), ""));
        m.put("verificationStatus", target.getVerificationStatus() != null ? target.getVerificationStatus() : "UNVERIFIED");
        m.put("isVerified", "VERIFIED".equalsIgnoreCase(target.getVerificationStatus()));
        m.put("profileCompletion", target.getProfileCompletion() == null ? 0 : target.getProfileCompletion());
        m.put("missingDetails", selfOrAdmin ? Objects.toString(target.getMissingDetails(), "") : "");

        if (selfOrAdmin || p.isShowOrganization()) {
            m.put("designation", Objects.toString(target.getDesignation(), ""));
            m.put("organization", Objects.toString(target.getOrganization(), ""));
        }
        if (selfOrAdmin || p.isShowIndustry()) {
            m.put("industries", Objects.toString(target.getIndustryPreferences(), ""));
        }
        if (selfOrAdmin || p.isShowInvestorPreferences()) {
            m.put("investorType", Objects.toString(target.getInvestorType(), "Investor"));
            m.put("location", Objects.toString(target.getLocationPreferences(),
                    Objects.toString(target.getPreferredGeography(), "")));
            m.put("stages", Objects.toString(target.getStagePreferences(), ""));
            m.put("investmentMin", target.getInvestmentMin());
            m.put("investmentMax", target.getInvestmentMax());
            m.put("ticketRange", target.getInvestmentMin() != null && target.getInvestmentMax() != null
                    ? formatRange(target.getInvestmentMin(), target.getInvestmentMax()) : "Flexible");
        }
        if (selfOrAdmin || p.isShowBio()) {
            m.put("oneLiner", Objects.toString(target.getOneLiner(), ""));
            m.put("bio", Objects.toString(target.getBio(), ""));
        }
        if (selfOrAdmin || p.isShowExperience()) {
            m.put("yearsExperience", target.getYearsExperience());
            m.put("startupsInvested", target.getStartupsInvestedCount());
            m.put("successfulExits", target.getSuccessfulExitsCount());
        }
        return m;
    }

    /** Removes field groups that the target has hidden from this viewer. */
    public Map<String, Object> redactInvestorProfile(Map<String, Object> profile, User target, User viewer) {
        if (profile == null) return null;
        if (isSelf(viewer, target) || isAdmin(viewer)) return profile;
        UserPreference p = preferenceFor(target);
        if (!p.isShowContact()) profile.remove("email");
        profile.remove("missingDetails");
        if (!p.isShowBio()) {
            profile.remove("bio");
            profile.remove("oneLiner");
            profile.remove("quote");
        }
        if (!p.isShowOrganization()) {
            profile.remove("designation");
            profile.remove("organization");
        }
        if (!p.isShowIndustry()) {
            profile.remove("sectors");
            profile.remove("businessModels");
            profile.remove("whatIOffer");
            profile.remove("portfolio");
        }
        if (!p.isShowExperience()) {
            profile.remove("startupsInvested");
            profile.remove("successfulExits");
            profile.remove("yearsExperience");
            profile.remove("portfolio");
        }
        if (!p.isShowInvestorPreferences()) {
            profile.remove("investorType");
            profile.remove("stages");
            profile.remove("investmentMin");
            profile.remove("investmentMax");
            profile.remove("investmentRange");
            profile.remove("geography");
            profile.remove("acceptingPitches");
            profile.remove("matchScore");
            profile.remove("matchCriteria");
        }
        return profile;
    }

    public static String maskMobile(String value) {
        if (value == null || value.isBlank()) return "";
        String digits=value.replaceAll("[^0-9]", "");
        if(digits.length()==12 && digits.startsWith("91"))digits=digits.substring(2);
        if(digits.length()!=10)return "**********";
        return digits.substring(0,1)+"******"+digits.substring(7);
    }

    public Set<Long> connectedUserIds(User viewer) {
        if (viewer == null || viewer.getId() == null) return Set.of();
        Set<Long> ids = new LinkedHashSet<>();
        for (Conversation c : conversations.findByInvestorSafe(viewer)) addPeer(ids, c.getInvestor(), c.getFounder(), viewer);
        for (Conversation c : conversations.findByFounderSafe(viewer)) addPeer(ids, c.getInvestor(), c.getFounder(), viewer);
        for (InvestmentRequest r : requests.findByInvestorSafe(viewer)) addPeer(ids, r.getInvestor(), r.getStartup() == null ? null : r.getStartup().getFounder(), viewer);
        for (InvestmentRequest r : requests.findByStartupFounderSafe(viewer)) addPeer(ids, r.getInvestor(), r.getStartup() == null ? null : r.getStartup().getFounder(), viewer);
        return ids;
    }

    private void addPeer(Set<Long> ids, User a, User b, User viewer) {
        if (a != null && a.getId() != null && !a.getId().equals(viewer.getId())) ids.add(a.getId());
        if (b != null && b.getId() != null && !b.getId().equals(viewer.getId())) ids.add(b.getId());
    }

    private String formatRange(Long min, Long max) {
        return formatAmount(min) + " – " + formatAmount(max);
    }

    private String formatAmount(Long value) {
        if (value == null) return "₹0";
        if (value >= 10_000_000L) {
            double cr = value / 10_000_000.0;
            return cr == (long) cr ? String.format("₹%d Cr", (long) cr) : String.format("₹%.1f Cr", cr);
        }
        if (value >= 100_000L) {
            double lakh = value / 100_000.0;
            return lakh == (long) lakh ? String.format("₹%d L", (long) lakh) : String.format("₹%.1f L", lakh);
        }
        return "₹" + value;
    }
}

