package com.startupbridge.controller;

import com.startupbridge.entity.*;
import com.startupbridge.service.NotificationService;
import com.startupbridge.service.UserService;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.web.context.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final UserService users;
    private final PasswordEncoder enc;
    private final NotificationService notifications;
    @org.springframework.beans.factory.annotation.Autowired private com.startupbridge.service.PlatformAccessService platformAccess;
    private final SecurityContextRepository repo = new HttpSessionSecurityContextRepository();

    public AuthController(UserService u, PasswordEncoder e, NotificationService notifications) {
        this.users = u;
        this.enc = e;
        this.notifications = notifications;
    }

    record Register(
            @NotBlank(message = "Full name is required.") String name,
            @NotBlank(message = "Mobile number is required.") @Size(min = 10, max = 10, message = "Mobile number must be exactly 10 digits.") @Pattern(regexp = "^[6-9][0-9]{9}$", message = "Mobile number must be a valid 10-digit Indian number starting with 6, 7, 8 or 9.") String mobileNumber,
            @NotBlank(message = "Email address is required.") @Email(message = "Please enter a valid email address.") String email,
            @NotBlank(message = "Password is required.") @Size(min = 8, message = "Password must be at least 8 characters.") String password,
            Role role) {}
    record Login(
            @NotBlank(message = "Please enter your email address.") String identifier,
            @NotBlank(message = "Password is required.") String password,
            Role role) {}
    record Profile(String name,String bio,String photoUrl,String organization,String website,String linkedin,String investorType,String industryPreferences,String stagePreferences,String locationPreferences,String riskPreference,String investmentStrategy,Long investmentMin,Long investmentMax,String investmentInterests,String designation,String oneLiner,String preferredGeography,String businessModels,String whatIOffer,String portfolioSummary,Integer startupsInvestedCount,Integer successfulExitsCount,Integer yearsExperience,String investorQuote,String acceptingPitches) {}
    record PasswordChange(String newPassword, String confirmPassword) {}

    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody Register r, HttpServletRequest req, HttpServletResponse res) {
        try {
            if (r.role() == null || r.role() == Role.ADMIN) throw new IllegalArgumentException("Choose Student, Entrepreneur or Investor.");
            if (!platformAccess.registrationAllowed(r.role())) return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Account creation is temporarily unavailable for this role."));
            User u = users.register(r.name(), r.mobileNumber(), r.email(), r.password(), r.role());
            u.setEmailVerified("NO");
            users.save(u);
            if (!platformAccess.loginAllowed(u.getRole())) return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("registered",true,"authenticated",false,"message","Account created. Sign-in for your role is temporarily unavailable."));
            auth(u, req, res);
            return ResponseEntity.status(HttpStatus.CREATED).body(dto(u));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", Objects.toString(e.getMessage(), "Invalid registration details.")));
        } catch (DataIntegrityViolationException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "Mobile number or email already registered. Please sign in instead."));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of(
                    "error", Objects.toString(e.getMessage(), "Registration could not be completed.")
            ));
        }
    }

    /**
     * Public mobile number availability check during registration.
     * Returns only whether the mobile number is available — never any account data.
     */
    @GetMapping("/check-mobile")
    public ResponseEntity<?> checkMobile(@RequestParam(value = "mobile", required = false) String mobile) {
        String problem = UserService.validateMobileNumber(mobile);
        if (problem != null) {
            return ResponseEntity.ok(Map.of("available", false, "valid", false, "message", problem, "mobileNumber", mobile == null ? "" : mobile.trim()));
        }
        boolean available = users.mobileNumberAvailable(mobile);
        return ResponseEntity.ok(Map.of(
                "available", available,
                "valid", true,
                "message", available ? "Mobile number available" : "Mobile number is already registered",
                "mobileNumber", mobile.trim()
        ));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody Login l, HttpServletRequest req, HttpServletResponse res) {
        try {
            if (LoginThrottle.blocked(req.getRemoteAddr(),l.identifier()))
                return ResponseEntity.status(429).body(Map.of("error","Too many failed sign-in attempts. Try again later."));
            User u = users.portalLogin(l.identifier(),l.role());
            if(u==null || l.role()==null || u.getRole()!=l.role()) {
                LoginThrottle.fail(req.getRemoteAddr(),l.identifier());
                return ResponseEntity.status(401).body(Map.of("error","Invalid credentials."));
            }
            if(!enc.matches(l.password(),u.getPasswordHash())) {
                LoginThrottle.fail(req.getRemoteAddr(),l.identifier());
                return ResponseEntity.status(401).body(Map.of("error","Incorrect password. Please try again."));
            }
            String status = u.getAccountStatus() == null ? "ACTIVE" : u.getAccountStatus();
            if (!"ACTIVE".equalsIgnoreCase(status))
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "This account is unavailable. Please contact support."));
            if (!platformAccess.loginAllowed(u.getRole())) return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Sign-in is temporarily unavailable for this role."));
            LoginThrottle.success(req.getRemoteAddr(),l.identifier());
            auth(u, req, res);
            return ResponseEntity.ok(dto(u));
        } catch (Exception e) {
            org.slf4j.LoggerFactory.getLogger(AuthController.class).error("Sign-in failed",e);
            return ResponseEntity.status(503).body(Map.of("error","Sign-in temporarily unavailable. Please retry."));
        }
    }

    @GetMapping("/me")
    public Map<String, Object> me(HttpServletRequest req) {
        if (req.getUserPrincipal() == null) {
            return Map.of("authenticated", false);
        }

        try {
            return dto(users.byPrincipal(req.getUserPrincipal().getName()));
        } catch (IllegalArgumentException staleSession) {
            return Map.of("authenticated", false);
        }
    }

    /**
     * Updates the authenticated user's own profile.
     *
     * <p>The account is always resolved from the security context, never from a
     * user id in the request body, so a manipulated payload can never target
     * another account. Administrator accounts only accept identity/contact
     * fields; investor-specific fields are ignored for every other role.</p>
     */
    @PutMapping("/profile")
    public Map<String, Object> profile(@RequestBody Profile p, HttpServletRequest req) {
        if (req.getUserPrincipal() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }

        User u = users.byPrincipal(req.getUserPrincipal().getName());
        boolean isAdmin = u.getRole() == Role.ADMIN;

        if (p.name() != null && u.getRole()!=Role.STUDENT) {
            u.setName(p.name());
        }
        if (p.bio() != null) {
            u.setBio(p.bio());
        }
        if (p.photoUrl() != null && u.getRole()!=Role.STUDENT) {
            u.setPhotoUrl(p.photoUrl());
        }
        if (p.organization() != null) {
            u.setOrganization(p.organization());
        }
        if (p.website() != null) {
            u.setWebsite(p.website());
        }
        if (p.linkedin() != null) {
            u.setLinkedin(p.linkedin());
        }
        if (p.designation() != null) {
            u.setDesignation(p.designation());
        }
        if (p.locationPreferences() != null) {
            u.setLocationPreferences(p.locationPreferences());
        }

        if (!isAdmin && u.getRole() == Role.INVESTOR) {
            if (p.investorType() != null) {
                u.setInvestorType(p.investorType());
            }
            if (p.industryPreferences() != null) {
                u.setIndustryPreferences(p.industryPreferences());
            }
            if (p.stagePreferences() != null) {
                u.setStagePreferences(p.stagePreferences());
            }
            if (p.riskPreference() != null) {
                u.setRiskPreference(p.riskPreference());
            }
            if (p.investmentStrategy() != null) {
                u.setInvestmentStrategy(p.investmentStrategy());
            }
            if (p.investmentMin() != null) {
                u.setInvestmentMin(p.investmentMin());
            }
            if (p.investmentMax() != null) {
                u.setInvestmentMax(p.investmentMax());
            }
            if (p.investmentInterests() != null) {
                u.setInvestmentInterests(p.investmentInterests());
            }
            if (p.oneLiner() != null) {
                u.setOneLiner(p.oneLiner());
            }
            if (p.preferredGeography() != null) {
                u.setPreferredGeography(p.preferredGeography());
            }
            if (p.businessModels() != null) {
                u.setBusinessModels(p.businessModels());
            }
            if (p.whatIOffer() != null) {
                u.setWhatIOffer(p.whatIOffer());
            }
            if (p.portfolioSummary() != null) {
                u.setPortfolioSummary(p.portfolioSummary());
            }
            if (p.startupsInvestedCount() != null) {
                u.setStartupsInvestedCount(p.startupsInvestedCount());
            }
            if (p.successfulExitsCount() != null) {
                u.setSuccessfulExitsCount(p.successfulExitsCount());
            }
            if (p.yearsExperience() != null) {
                u.setYearsExperience(p.yearsExperience());
            }
            if (p.investorQuote() != null) {
                u.setInvestorQuote(p.investorQuote());
            }
            if (p.acceptingPitches() != null) {
                u.setAcceptingPitches(p.acceptingPitches());
            }
        }

        return dto(users.save(u));
    }

    @DeleteMapping("/account")
    public ResponseEntity<?> deleteAccount(@RequestBody(required = false) Map<String, String> body, HttpServletRequest req, HttpServletResponse res) {
        if (req.getUserPrincipal() == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Please log in first."));
        User u = users.byPrincipal(req.getUserPrincipal().getName());
        if (u.getRole() == Role.ADMIN)
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Administrator accounts cannot be deleted."));
        String confirmPassword = body == null ? "" : body.getOrDefault("password", "");
        if (confirmPassword.isBlank())
            return ResponseEntity.badRequest().body(Map.of("error", "Enter your current password to confirm account deletion."));
        if (!enc.matches(confirmPassword, u.getPasswordHash()))
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Incorrect password. Account deletion cancelled."));
        try {
            if(u.getRole()==Role.STUDENT)return ResponseEntity.status(403).body(Map.of("error","Student deletion requires administrator approval."));
            users.delete(u);
            try {
                HttpSession session = req.getSession(false);
                if (session != null) session.invalidate();
                SecurityContextHolder.clearContext();
            } catch (Exception ignored) {}
            return ResponseEntity.ok(Map.of("success", true, "message", "Account permanently deleted from database."));
        } catch (Exception e) {
            if(e instanceof org.springframework.web.server.ResponseStatusException status) throw status;
            org.slf4j.LoggerFactory.getLogger(AuthController.class).error("Self-service account deletion failed for user {}",u.getId(),e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("error", "Account deletion failed. See the backend log. No deletion was confirmed."));
        }
    }

    /**
     * Changes the password of the authenticated account.
     *
     * <p>The account comes from the security context, so no user id supplied by
     * the browser can be used to target somebody else. A recent authenticated session is required; the new password is stored
     * with the existing BCrypt encoder. The session id is rotated after the
     * change to avoid session fixation.</p>
     */
    @PostMapping("/change-password")
    public ResponseEntity<?> password(@RequestBody(required = false) PasswordChange p, HttpServletRequest req) {
        if (req.getUserPrincipal() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Please log in first."));
        }
        if (p == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Enter a new password."));
        }

        User u = users.byPrincipal(req.getUserPrincipal().getName());
        // No current-password field: require a recent sign-in, not merely an old session.
        Object signedIn = req.getSession(false)==null?null:req.getSession(false).getAttribute("sbAuthenticatedAt");
        long age = signedIn instanceof Long t ? System.currentTimeMillis()-t : Long.MAX_VALUE;
        if(age<0 || age>15*60_000L) return ResponseEntity.status(HttpStatus.FORBIDDEN)
            .body(Map.of("error","For your security, sign out and sign in again before changing your password."));
        String newPassword = p.newPassword() == null ? "" : p.newPassword();

        if (newPassword.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Enter a new password."));
        }
        if (newPassword.length() < 8) {
            return ResponseEntity.badRequest().body(Map.of("error", "New password must be at least 8 characters."));
        }

        if (newPassword.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72) {
            return ResponseEntity.badRequest().body(Map.of("error", "New password is too long (maximum 72 UTF-8 bytes)."));
        }
        if (!newPassword.equals(p.confirmPassword())) return ResponseEntity.badRequest().body(Map.of("error","New passwords do not match."));
        u.setPasswordHash(enc.encode(newPassword));
        users.save(u);
        req.getSession().setAttribute("sbCredential",PasswordRecoveryController.digest(u.getPasswordHash()));
        notifications.notify(u, "Your StartupBridge password was changed.", "security", null, null);
        try {
            req.changeSessionId();
        } catch (Exception ignored) {
        }

        return ResponseEntity.ok(Map.of("success", true, "message", "Password changed successfully."));
    }

    private void auth(User u,HttpServletRequest req,HttpServletResponse res){
        req.getSession(true).setAttribute("sbAuthenticatedAt",System.currentTimeMillis()); req.getSession().setAttribute("sbUid",u.getId()); req.getSession().setAttribute("sbCredential",PasswordRecoveryController.digest(u.getPasswordHash())); try{req.changeSessionId();}catch(Exception ignored){}
        String principal = (u.getEmail() != null && !u.getEmail().isBlank()) ? u.getEmail().toLowerCase(Locale.ROOT) : String.valueOf(u.getId());
        var a=new UsernamePasswordAuthenticationToken(principal,null,List.of(()->"ROLE_"+u.getRole().name()));
        var c=SecurityContextHolder.createEmptyContext(); c.setAuthentication(a); SecurityContextHolder.setContext(c); repo.saveContext(c,req,res);
    }

    private Map<String,Object> dto(User u){
        Map<String,Object> m=new LinkedHashMap<>(); m.put("authenticated",true); m.put("id",u.getId()); m.put("mobileNumber",u.getMobileNumber()); m.put("name",u.getName()); m.put("email",u.getEmail()); m.put("role",u.getRole().name());
        m.put("emailVerified",u.getEmailVerified()); m.put("bio",u.getBio()); m.put("photoUrl",u.getPhotoUrl()); m.put("organization",u.getOrganization()); m.put("website",u.getWebsite()); m.put("linkedin",u.getLinkedin());
        m.put("investorType",u.getInvestorType()); m.put("industryPreferences",u.getIndustryPreferences()); m.put("stagePreferences",u.getStagePreferences()); m.put("locationPreferences",u.getLocationPreferences()); m.put("riskPreference",u.getRiskPreference());
        m.put("investmentStrategy",u.getInvestmentStrategy()); m.put("investmentMin",u.getInvestmentMin()); m.put("investmentMax",u.getInvestmentMax()); m.put("investmentInterests",u.getInvestmentInterests());
        m.put("designation",u.getDesignation()); m.put("oneLiner",u.getOneLiner()); m.put("preferredGeography",u.getPreferredGeography());
        m.put("businessModels",u.getBusinessModels()); m.put("whatIOffer",u.getWhatIOffer()); m.put("portfolioSummary",u.getPortfolioSummary());
        m.put("startupsInvestedCount",u.getStartupsInvestedCount()); m.put("successfulExitsCount",u.getSuccessfulExitsCount()); m.put("yearsExperience",u.getYearsExperience());
        m.put("investorQuote",u.getInvestorQuote()); m.put("acceptingPitches",u.getAcceptingPitches());
        m.put("verificationStatus",u.getVerificationStatus()); m.put("verificationDate",u.getVerificationDate());
        m.put("accountStatus",u.getAccountStatus() != null ? u.getAccountStatus() : "ACTIVE");
        m.put("createdAt",u.getCreatedAt());
        m.put("profileCompletion",u.getProfileCompletion()); m.put("missingDetails",u.getMissingDetails());
        return m;
    }
}
