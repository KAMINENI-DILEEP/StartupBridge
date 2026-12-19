package com.startupbridge.service;

import com.startupbridge.entity.*;
import com.startupbridge.repository.UserRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class UserService {
    private final UserRepository repo;
    private final PasswordEncoder enc;

    @PersistenceContext
    private EntityManager em;

    public UserService(UserRepository r, PasswordEncoder e) {
        this.repo = r;
        this.enc = e;
    }

    public User register(String name, String mobileNumber, String email, String password, Role role) {
        if (name == null || name.isBlank() || email == null || email.isBlank() || password == null || password.length() < 8)
            throw new IllegalArgumentException("Name, email and password of at least 8 characters are required.");
        String mobile = normalizeMobileNumber(mobileNumber);
        if (mobile == null)
            throw new IllegalArgumentException(validateMobileNumber(mobileNumber));
        if (repo.findByEmailIgnoreCase(email).isPresent())
            throw new IllegalArgumentException("An account with this email already exists.");
        if (repo.existsByMobileNumber(mobile))
            throw new IllegalArgumentException("Mobile number is already registered. Please sign in with it.");
        if (role == Role.ADMIN)
            throw new IllegalArgumentException("Admin registration is disabled.");
        User u = new User();
        u.setName(name.trim());
        u.setMobileNumber(mobile);
        u.setEmail(email.trim().toLowerCase());
        u.setPasswordHash(enc.encode(password));
        u.setRole(role == null ? Role.ENTREPRENEUR : role);
        return repo.save(u);
    }

    /**
     * Validates an Indian mobile number. Returns a human-readable problem
     * description, or null when the number is valid.
     * Rules: exactly 10 digits; reject letters, symbols, short/long numbers;
     * reject numbers starting with 0-5 (valid starters: 6, 7, 8, 9).
     */
    public static String validateMobileNumber(String mobileNumber) {
        if (mobileNumber == null || mobileNumber.trim().isEmpty())
            return "Mobile number is required.";
        String m = mobileNumber.trim();
        if (!m.chars().allMatch(Character::isDigit))
            return "Mobile number can only contain digits.";
        if (m.length() < 10)
            return "Mobile number must be exactly 10 digits.";
        if (m.length() > 10)
            return "Mobile number must be exactly 10 digits.";
        if (m.charAt(0) < '6' || m.charAt(0) > '9')
            return "Indian mobile numbers start with 6, 7, 8 or 9.";
        return null;
    }

    /** Returns a normalized (trimmed) mobile number, or null if invalid. */
    public static String normalizeMobileNumber(String mobileNumber) {
        if (mobileNumber == null || mobileNumber.trim().isEmpty()) return null;
        String m = mobileNumber.trim();
        return m.matches("^[6-9][0-9]{9}$") ? m : null;
    }

    public boolean mobileNumberAvailable(String mobileNumber) {
        String m = normalizeMobileNumber(mobileNumber);
        if (m == null) return false;
        return !repo.existsByMobileNumber(m);
    }

    public User byEmail(String email) {
        return repo.findByEmailIgnoreCase(email).orElseThrow(() -> new IllegalArgumentException("Account not found."));
    }

    /**
     * Resolve a login identifier to a User. Accepts either an email address or a
     * 10-digit mobile number — the '@' character unambiguously indicates an email
     * address. Login distinguishes an unregistered identifier from an incorrect password.
     */
    public User portalLogin(String input, com.startupbridge.entity.Role role) {
        String id=input.strip();
        if(id.contains("@")) return repo.findByEmailIgnoreCase(id).orElse(null);
        if(role==com.startupbridge.entity.Role.STUDENT){
            var ids=em.createNativeQuery("select uid from student_identity where upper(trim(roll_no))=upper(:roll) and outcome='APPROVED' limit 2")
                .setParameter("roll",id.replaceAll("[\\s.-]","")).getResultList();
            return ids.size()==1?repo.findById(((Number)ids.get(0)).longValue()).orElse(null):null;
        }
        String number=id.replaceAll("[ ()-]","").replaceFirst("^[+]?91(?=[0-9]{10}$)","");
        if(!number.matches("[0-9]{10}"))return null;
        return repo.findByMobileNumber(number).or(()->repo.findByMobileNumber("+91"+number)).orElse(null);
    }

    public User byLogin(String identifier) {
        if (identifier == null || identifier.isBlank()) throw new IllegalArgumentException("Account not found.");
        String id = identifier.trim();
        if (id.indexOf('@') >= 0) {
            return repo.findByEmailIgnoreCase(id).orElseThrow(() -> new IllegalArgumentException("Account not found."));
        }
        return repo.findByMobileNumber(id).orElseThrow(() -> new IllegalArgumentException("Account not found."));
    }

    /** Resolve the authenticated principal to a User. Prefers email, falls back to mobile for legacy sessions. */
    public User byPrincipal(String principal) {
        if (principal == null || principal.isBlank()) throw new IllegalArgumentException("Account not found.");
        return repo.findByEmailIgnoreCase(principal).orElseGet(() -> repo.findByMobileNumber(principal).orElseThrow(() -> new IllegalArgumentException("Account not found.")));
    }

    public User save(User u) {
        if (u != null && u.getRole() == Role.INVESTOR) {
            if (u.getVerificationStatus() == null || u.getVerificationStatus().isBlank()) {
                u.setVerificationStatus("UNVERIFIED");
            }
            recalculateInvestorProfileCompletion(u);
        }
        return repo.save(u);
    }

    public void recalculateInvestorProfileCompletion(User u) {
        if (u == null || u.getRole() != Role.INVESTOR) return;

        java.util.List<String> missing = new java.util.ArrayList<>();

        // 1. Full Name
        if (u.getName() == null || u.getName().trim().isEmpty()) missing.add("Full Name");

        // 2. Profile Photo
        if (u.getPhotoUrl() == null || u.getPhotoUrl().trim().isEmpty()) missing.add("Profile Photo");

        // 3. Investor Type
        if (u.getInvestorType() == null || u.getInvestorType().trim().isEmpty()) missing.add("Investor Type");

        // 4. Designation
        if (u.getDesignation() == null || u.getDesignation().trim().isEmpty()) missing.add("Designation");

        // 5. Organization / Firm Name
        if (u.getOrganization() == null || u.getOrganization().trim().isEmpty()) missing.add("Organization / Firm Name");

        // 6. Location
        boolean hasLocation = (u.getLocationPreferences() != null && !u.getLocationPreferences().trim().isEmpty()) ||
                              (u.getPreferredGeography() != null && !u.getPreferredGeography().trim().isEmpty());
        if (!hasLocation) missing.add("Location");

        // 7. Professional Bio
        if (u.getBio() == null || u.getBio().trim().isEmpty()) missing.add("Professional Bio");

        // 8. Investment Stage
        if (u.getStagePreferences() == null || u.getStagePreferences().trim().isEmpty()) missing.add("Investment Stage");

        // 9. Investment Range
        boolean hasRange = u.getInvestmentMin() != null && u.getInvestmentMax() != null &&
                           u.getInvestmentMin() > 0 && u.getInvestmentMax() >= u.getInvestmentMin();
        if (!hasRange) missing.add("Investment Range");

        // 10. Preferred Sectors
        if (u.getIndustryPreferences() == null || u.getIndustryPreferences().trim().isEmpty()) missing.add("Preferred Sectors");

        // 11. Preferred Geography
        if (u.getPreferredGeography() == null || u.getPreferredGeography().trim().isEmpty()) missing.add("Preferred Geography");

        // 12. Business Models
        if (u.getBusinessModels() == null || u.getBusinessModels().trim().isEmpty()) missing.add("Business Models");

        // 13. What I Offer
        boolean hasOffer = (u.getWhatIOffer() != null && !u.getWhatIOffer().trim().isEmpty()) ||
                           (u.getInvestmentStrategy() != null && !u.getInvestmentStrategy().trim().isEmpty());
        if (!hasOffer) missing.add("What I Offer");

        // 14. Contact Email verification
        if (!"YES".equalsIgnoreCase(u.getEmailVerified())) missing.add("Email Verification");

        int totalChecks = 14;
        int passed = totalChecks - missing.size();
        int percent = Math.round((passed * 100.0f) / totalChecks);
        u.setProfileCompletion(percent);

        u.setMissingDetails(missing.isEmpty() ? "" : String.join(", ", missing));
    }

    public List<User> findByRole(Role role) {
        return repo.findByRole(role);
    }

    private static final org.slf4j.Logger deletionLog = org.slf4j.LoggerFactory.getLogger(UserService.class);

    /** Every mutation is part of the caller's transaction. Never suppress SQL failures. */
    private int deleteStep(String stage, String sql, Long uid) {
        try {
            return em.createNativeQuery(sql).setParameter("uid", uid).executeUpdate();
        } catch (RuntimeException ex) {
            String ref = java.util.UUID.randomUUID().toString().substring(0,8);
            deletionLog.error("Account deletion failed: reference={} user={} step={}", ref, uid, stage, ex);
            throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.CONFLICT,
                "Deletion rolled back at "+stage+". Server reference: "+ref+". No account data was committed.", ex);
        }
    }
    private boolean installedTable(String name) {
        return ((Number)em.createNativeQuery("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name=:name")
            .setParameter("name",name).getSingleResult()).longValue()>0;
    }

    private boolean installedColumn(String table,String column) {
        return ((Number)em.createNativeQuery("SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=:table AND column_name=:column")
            .setParameter("table",table).setParameter("column",column).getSingleResult()).longValue()>0;
    }
    /** Explicitly recognized retired matching tables may still reference users or startups. */
    private void removeLegacyMatches(Long uid,String startups) {
        if(installedTable("precomputed_matches")) {
            var conditions=new java.util.ArrayList<String>();
            for(String column:java.util.List.of("investor_id","founder_id","user_id"))
                if(installedColumn("precomputed_matches",column))conditions.add(column+"=:uid");
            if(installedColumn("precomputed_matches","startup_id"))conditions.add("startup_id IN ("+startups+")");
            if(!conditions.isEmpty())deleteStep("legacy matching records","DELETE FROM precomputed_matches WHERE "+String.join(" OR ",conditions),uid);
        }
        if(installedColumn("startup_analysis_reports","startup_id")) {
            if(installedColumn("similar_companies","report_id"))deleteStep("legacy similarity companies","DELETE FROM similar_companies WHERE report_id IN (SELECT id FROM startup_analysis_reports WHERE startup_id IN ("+startups+"))",uid);
            deleteStep("legacy analysis reports","DELETE FROM startup_analysis_reports WHERE startup_id IN ("+startups+")",uid);
        }
    }

    private void removeLegacyMeetings(Long uid,String startups) {
        if(!installedTable("meetings"))return;
        var conditions=new java.util.ArrayList<String>();
        for(String column:java.util.List.of("investor_id","founder_id","user_id","entrepreneur_id"))
            if(installedColumn("meetings",column))conditions.add(column+"=:uid");
        if(installedColumn("meetings","startup_id"))conditions.add("startup_id IN ("+startups+")");
        if(!conditions.isEmpty())deleteStep("legacy meetings","DELETE FROM meetings WHERE "+String.join(" OR ",conditions),uid);
    }

    @Transactional
    public void delete(User u) {
        if (u == null || u.getId() == null) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND,"Account not found.");
        Long uid = u.getId();
        // Lock the account while checking its role and removing dependent records.
        var locked = em.createNativeQuery("SELECT role FROM users WHERE id=:uid FOR UPDATE").setParameter("uid",uid).getResultList();
        if (locked.isEmpty()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND,"Account already deleted.");
        if ("ADMIN".equals(String.valueOf(locked.getFirst()))) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN,"Administrator accounts cannot be deleted.");
        // No destructive cascade across another user's active project.
        if (u.getRole()==Role.STUDENT) {
            em.createNativeQuery("SELECT id FROM campus_idea WHERE owner_id=:uid FOR UPDATE").setParameter("uid",uid).getResultList();
            Number teammates=(Number)em.createNativeQuery("SELECT COUNT(*) FROM campus_team t JOIN campus_idea i ON i.id=t.idea WHERE i.owner_id=:uid AND t.kind='MEMBER' AND t.uid<>:uid").setParameter("uid",uid).getSingleResult();
            if(teammates.longValue()>0)throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,"Resolve ownership of the student's active teams before deleting this account.");
            Number upgrades=(Number)em.createNativeQuery("SELECT COUNT(*) FROM campus_upgrade_request WHERE uid=:uid AND status='PENDING'").setParameter("uid",uid).getSingleResult();
            if(upgrades.longValue()>0)throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,"Resolve the pending entrepreneur upgrade request first.");
        }
        String ideas="SELECT id FROM campus_idea WHERE owner_id=:uid";
        String startups="SELECT id FROM startups WHERE founder_id=:uid";
        String projects="project IN (SELECT -id FROM campus_idea WHERE owner_id=:uid) OR project IN ("+startups+")";
        String tests="SELECT id FROM campus_test WHERE author=:uid OR "+projects;
        String campusMessages="SELECT id FROM campus_chat WHERE author=:uid OR recipient=:uid OR idea IN ("+ideas+")";
        String requests="SELECT id FROM investment_requests WHERE investor_id=:uid OR startup_id IN ("+startups+")";
        String rooms="SELECT id FROM conversations WHERE investor_id=:uid OR founder_id=:uid OR startup_id IN ("+startups+") OR request_id IN ("+requests+")";
        String messages="SELECT id FROM messages WHERE sender_id=:uid OR room_id IN ("+rooms+")";
        // Retain audit and closed support history; detach account references before deleting users.
        deleteStep("audit history", "UPDATE audit_logs SET user_id=NULL WHERE user_id=:uid",uid);
        deleteStep("support resolver", "UPDATE support_tickets SET resolved_by=NULL WHERE resolved_by=:uid",uid);
        deleteStep("support messages", "UPDATE support_messages SET sender_user_id=NULL,sender_name='Deleted account',sender_email=NULL WHERE sender_user_id=:uid",uid);
        deleteStep("close support tickets", "UPDATE support_tickets SET user_id=NULL,visitor_name='Deleted account',visitor_email=NULL,visitor_mobile=NULL,account_deleted=true,status='CLOSED',admin_read=true,user_read=true,updated_at=CURRENT_TIMESTAMP,resolved_at=CURRENT_TIMESTAMP WHERE user_id=:uid",uid);
        // Student metadata has no foreign keys in some older schemas; remove it before its parent rows.
        deleteStep("campus message receipts", "DELETE FROM sb_campus_receipt WHERE uid=:uid OR message_id IN ("+campusMessages+")",uid);
        deleteStep("campus message preferences", "DELETE FROM sb_campus_message_user WHERE uid=:uid OR message_id IN ("+campusMessages+")",uid);
        deleteStep("campus reply links", "UPDATE sb_campus_message SET reply_id=NULL WHERE reply_id IN ("+campusMessages+")",uid);
        deleteStep("campus message metadata", "DELETE FROM sb_campus_message WHERE message_id IN ("+campusMessages+")",uid);
        deleteStep("campus messages", "DELETE FROM campus_chat WHERE author=:uid OR recipient=:uid OR idea IN ("+ideas+")",uid);
        deleteStep("attempt extension requests", "DELETE FROM sb_attempt_extension WHERE uid=:uid",uid);
        deleteStep("validation attempt counters", "DELETE FROM sb_official_attempt WHERE author=:uid OR test_id IN ("+tests+")",uid);
        deleteStep("validation versions", "DELETE FROM sb_validation_version WHERE test_id IN ("+tests+")",uid);
        deleteStep("validation evidence", "DELETE FROM sb_evidence WHERE test_id IN ("+tests+")",uid);
        deleteStep("validation deliveries", "DELETE FROM campus_mail WHERE uid=:uid OR test_id IN ("+tests+")",uid);
        deleteStep("validation logs", "DELETE FROM campus_log WHERE actor=:uid OR test_id IN ("+tests+")",uid);
        deleteStep("validation reports", "DELETE FROM campus_test WHERE author=:uid OR "+projects,uid);
        deleteStep("demo evidence", "DELETE FROM sb_practice_snapshot WHERE practice_id IN (SELECT id FROM sb_practice WHERE author=:uid OR "+projects+")",uid);
        deleteStep("demo reports", "DELETE FROM sb_practice WHERE author=:uid OR "+projects,uid);
        deleteStep("campus plans", "DELETE FROM campus_plan WHERE "+projects,uid);
        deleteStep("campus teams", "DELETE FROM campus_team WHERE uid=:uid OR idea IN ("+ideas+")",uid);
        deleteStep("campus ideas", "DELETE FROM campus_idea WHERE owner_id=:uid",uid);
        deleteStep("campus profile", "DELETE FROM campus_profile WHERE uid=:uid",uid);
        deleteStep("college identity", "DELETE FROM student_identity WHERE uid=:uid",uid);
        deleteStep("verified portrait", "DELETE FROM sb_portrait WHERE uid=:uid",uid);
        deleteStep("upgrade requests", "DELETE FROM campus_upgrade_request WHERE uid=:uid",uid);
        // sb_departure is deliberately retained as the support decision history; the controller finalizes it.
        if(installedTable("email_verifications")&&installedColumn("email_verifications","user_id"))deleteStep("legacy email verification", "DELETE FROM email_verifications WHERE user_id=:uid",uid);
        if(installedTable("sb_account_email_code"))deleteStep("account email codes", "DELETE FROM sb_account_email_code WHERE uid=:uid",uid);
        deleteStep("password recovery", "DELETE FROM sb_password_recovery WHERE email_key IN (SELECT SHA2(LOWER(TRIM(email)),256) FROM users WHERE id=:uid)",uid);
        deleteStep("AI chat history", "DELETE FROM ai_chat_messages WHERE user_id=:uid",uid);
        deleteStep("notifications", "DELETE FROM notifications WHERE user_id=:uid",uid);
        deleteStep("saved searches", "DELETE FROM saved_searches WHERE user_id=:uid",uid);
        deleteStep("reports", "DELETE FROM reports WHERE reporter_id=:uid",uid);
        deleteStep("user blocks", "DELETE FROM user_blocks WHERE blocker_id=:uid OR blocked_id=:uid",uid);
        deleteStep("message events", "DELETE FROM messaging_events WHERE user_id=:uid",uid);
        deleteStep("follows", "DELETE FROM follows WHERE user_id=:uid OR investor_id=:uid OR startup_id IN ("+startups+")",uid);
        deleteStep("startup views", "DELETE FROM sb_views WHERE viewer=:uid OR sid IN ("+startups+")",uid);
        deleteStep("startup watchlist", "DELETE FROM sb_watch WHERE viewer=:uid OR sid IN ("+startups+")",uid);
        // Include request-linked rooms even on databases with stale or null startup/founder columns.
        deleteStep("message attachments", "DELETE FROM message_attachments WHERE room_id IN ("+rooms+") OR message_id IN ("+messages+")",uid);
        for(String table:java.util.List.of("message_reactions","pinned_messages","saved_messages"))
            deleteStep(table,"DELETE FROM "+table+" WHERE user_id=:uid OR message_id IN ("+messages+")",uid);
        deleteStep("message reports", "DELETE FROM message_reports WHERE reporter_id=:uid OR message_id IN ("+messages+")",uid);
        deleteStep("messages", "DELETE FROM messages WHERE sender_id=:uid OR room_id IN ("+rooms+")",uid);
        for(String table:java.util.List.of("conversation_deletions","room_preferences"))
            deleteStep(table,"DELETE FROM "+table+" WHERE user_id=:uid OR room_id IN ("+rooms+")",uid);
        removeLegacyMeetings(uid,startups);
        deleteStep("conversations", "DELETE FROM conversations WHERE investor_id=:uid OR founder_id=:uid OR startup_id IN ("+startups+") OR request_id IN ("+requests+")",uid);
        deleteStep("investment terms", "DELETE FROM sb_terms WHERE author=:uid OR request_id IN ("+requests+")",uid);
        deleteStep("investment requests", "DELETE FROM investment_requests WHERE investor_id=:uid OR startup_id IN ("+startups+")",uid);
        deleteStep("documents", "DELETE FROM documents WHERE uploader_id=:uid OR startup_id IN ("+startups+")",uid);
        for(String table:java.util.List.of("team_members","milestones","startup_updates"))
            deleteStep(table,"DELETE FROM "+table+" WHERE startup_id IN ("+startups+")",uid);
        removeLegacyMatches(uid,startups);
        deleteStep("originality decisions", "DELETE FROM sb_decisions WHERE rid IN (SELECT id FROM sb_reviews WHERE sid IN ("+startups+"))",uid);
        deleteStep("originality reports", "DELETE FROM sb_reviews WHERE sid IN ("+startups+")",uid);
        deleteStep("owned startups", "DELETE FROM startups WHERE founder_id=:uid",uid);
        deleteStep("account preferences", "DELETE FROM user_preferences WHERE user_id=:uid",uid);
        // Foreign keys remain enabled. A previously unknown legacy relationship will fail here,
        // report the real SQL exception in the server log, and roll back all preceding operations.
        int removed=deleteStep("user record", "DELETE FROM users WHERE id=:uid",uid);
        if(removed!=1)throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,"Account removal did not affect exactly one user. Transaction rolled back.");
        deletionLog.info("Account deletion statements completed for user {} role {}",uid,u.getRole());
    }
}
