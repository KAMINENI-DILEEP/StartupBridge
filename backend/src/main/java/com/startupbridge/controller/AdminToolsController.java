package com.startupbridge.controller;
import com.startupbridge.entity.*; import com.startupbridge.repository.*; import com.startupbridge.service.UserService; import jakarta.servlet.http.HttpServletRequest; import org.springframework.http.HttpStatus; import org.springframework.transaction.annotation.Transactional; import org.springframework.web.bind.annotation.*; import org.springframework.web.server.ResponseStatusException; import java.time.*; import java.util.*;
@RestController @RequestMapping("/api/admin") public class AdminToolsController {
final UserService users; final StartupRepository startups; final UserRepository userRepo; final InvestmentRequestRepository requests; final ConversationRepository conversations; final ReportRepository reports; final AuditLogRepository audit;
public AdminToolsController(UserService u,StartupRepository s,UserRepository ur,InvestmentRequestRepository ir,ConversationRepository c,ReportRepository rp,AuditLogRepository al){users=u;startups=s;userRepo=ur;requests=ir;conversations=c;reports=rp;audit=al;}
User admin(HttpServletRequest r){if(r.getUserPrincipal()==null)throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Admin authentication required");User u=users.byPrincipal(r.getUserPrincipal().getName());if(u==null||u.getRole()!=Role.ADMIN)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Admin only");return u;}
@Transactional
    @PostMapping("/verification/startups/{id}")
    public Map<String,Object> verifyStartup(@PathVariable Long id,@RequestBody Map<String,Object> p,HttpServletRequest r){
        User admin=admin(r);
        Startup s=startups.findByIdWithFounderForUpdate(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Startup not found"));
        String status=String.valueOf(p.getOrDefault("verificationStatus","")).trim().toUpperCase(Locale.ROOT);
        if(!Set.of("PENDING","INCOMPLETE","REVIEWING","VERIFIED","REJECTED").contains(status))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid verification status");
        String expectedStatus=String.valueOf(p.getOrDefault("expectedStatus","")).trim().toUpperCase(Locale.ROOT);
        if(!expectedStatus.isBlank()&&!expectedStatus.equals(s.getStatus()))
            throw new ResponseStatusException(HttpStatus.CONFLICT,"This startup changed since the page loaded. Refresh and try again.");
        String expectedVerification=String.valueOf(p.getOrDefault("expectedVerificationStatus","")).trim().toUpperCase(Locale.ROOT);
        String currentVerification=Objects.toString(s.getVerificationStatus(),"").toUpperCase(Locale.ROOT);
        if(!expectedVerification.isBlank()&&!expectedVerification.equals(currentVerification))
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Startup verification changed since the page loaded. Refresh and try again.");
        if("VERIFIED".equals(status)&&!"APPROVED".equals(s.getStatus()))
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Approve the startup before marking it verified.");
        String previous=currentVerification;
        if(status.equals(previous))
            return Map.of("success",true,"verificationStatus",status,"status",s.getStatus(),"unchanged",true);
        s.setVerificationStatus(status);
        startups.save(s);
        AuditLog log=new AuditLog();
        log.setUser(admin);
        log.setAction("Startup verification "+s.getName()+" changed from "+(previous.isBlank()?"INCOMPLETE":previous)+" to "+status);
        log.setEntityType("STARTUP");
        log.setEntityId(s.getId());
        audit.save(log);
        return Map.of("success",true,"verificationStatus",status,"status",s.getStatus());
    }
@PostMapping("/verification/users/{id}") public Map<String,Object> verifyUser(@PathVariable Long id,@RequestBody Map<String,Object> p,HttpServletRequest r){User admin=admin(r);User u=userRepo.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"User not found"));if(u.getRole()!=Role.INVESTOR)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Investor accounts only");String status=String.valueOf(p.get("verificationStatus")==null?"":p.get("verificationStatus")).trim().toUpperCase();if(!Set.of("VERIFIED","UNVERIFIED").contains(status))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Supported investor verification values: VERIFIED, UNVERIFIED.");u.setVerificationStatus(status);if("VERIFIED".equals(status)){u.setIdentityVerified("YES");u.setVerificationDate(Instant.now());}else{u.setIdentityVerified("NO");u.setVerificationDate(null);}users.recalculateInvestorProfileCompletion(u);userRepo.save(u);AuditLog log=new AuditLog();log.setUser(admin);log.setAction("Investor verification " + ("VERIFIED".equals(status) ? "granted: " : "revoked: ") + u.getEmail());log.setEntityType("USER");log.setEntityId(u.getId());audit.save(log);return Map.of("success",true,"verificationStatus",status,"isVerified","VERIFIED".equals(status),"profileCompletion",u.getProfileCompletion());}
}
