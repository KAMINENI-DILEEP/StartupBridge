package com.startupbridge.controller;

import com.startupbridge.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;

/** Independent recovery: verify code, then exchange a short-lived single-use token for a password reset. */
@RestController
@RequestMapping("/api/auth/recovery")
public class PasswordRecoveryController {
    private final JdbcTemplate db;
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JavaMailSender mail;
    private final SecureRandom random = new SecureRandom();
    @Value("${startupbridge.mail.enabled:true}") private boolean enabled;
    @Value("${startupbridge.mail.from:}") private String from;
    public PasswordRecoveryController(JdbcTemplate db, UserRepository users, PasswordEncoder encoder, JavaMailSender mail) {
        this.db=db; this.users=users; this.encoder=encoder; this.mail=mail;
    }
    record Recovery(String email, String code, String password, String confirmPassword, String resetToken) {}
    public static String digest(String input) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(input.getBytes(StandardCharsets.UTF_8))); }
        catch (java.security.NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
    private static String email(Recovery request) {
        String value=Objects.toString(request.email(),"").strip().toLowerCase(Locale.ROOT);
        if(value.length()>180 || !value.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) throw new IllegalArgumentException("Enter your registered email address.");
        return value;
    }
    static long now(){ return Instant.now().getEpochSecond(); }
    static long number(Map<String,Object> r,String key){return ((Number)r.get(key)).longValue();}
    static List<Long> recent(Map<String,Object> r,long now){
        return new ArrayList<>(List.of(number(r,"sent1"),number(r,"sent2"),number(r,"sent3")).stream().filter(t->t>now-86400).sorted().toList());
    }
    static Map<String,Object> status(Map<String,Object> r,long now,String message,boolean ok){
        var recent=recent(r,now); int count=recent.size();
        long next=count==0?now:count==3?recent.getFirst()+86400:recent.getLast()+(count==1?60:180);
        long expiry=number(r,"expires_at"); String hash=Objects.toString(r.get("code_hash"),"");
        int remaining=hash.isBlank()||hash.startsWith("reset:")||expiry<=now?0:Math.max(0,3-(int)number(r,"attempts"));
        return Map.of("ok",ok,"message",message,"remainingRequests",3-count,"retryAfter",Math.max(0,next-now),"remainingAttempts",remaining,"expiresIn",remaining==0?0:Math.max(0,expiry-now));
    }
    static Map<String,Object> empty(){return Map.of("ok",true,"message","","remainingRequests",3,"retryAfter",0,"remainingAttempts",0,"expiresIn",0);}
    private Map<String,Object> lock(String key){
        db.update("insert into sb_password_recovery(email_key) values(?) on duplicate key update email_key=email_key",key);
        return db.queryForMap("select * from sb_password_recovery where email_key=? for update",key);
    }
    @Transactional @PostMapping("/status") public Map<String,Object> state(@RequestBody Recovery request){
        String key=digest(email(request)); var rows=db.queryForList("select * from sb_password_recovery where email_key=?",key);
        return rows.isEmpty()?empty():status(rows.getFirst(),now(),"",true);
    }
    @Transactional @PostMapping("/request") public Map<String,Object> request(@RequestBody Recovery request){
        String email=email(request), key=digest(email); long now=now(); var row=lock(key);
        if(((Number)status(row,now,"",true).get("retryAfter")).longValue()>0) return status(row,now,"Please wait before requesting another code.",false);
        if(!enabled||from.isBlank())return status(row,now,"Email service is unavailable. Please contact Support.",false);
        var times=recent(row,now); times.add(now); while(times.size()<3)times.add(0L);
        String code=String.format(Locale.ROOT,"%06d",random.nextInt(1_000_000));
        var account=users.findByEmailIgnoreCase(email).filter(u->"ACTIVE".equalsIgnoreCase(u.getAccountStatus()));
        String credential=account.map(u->digest(u.getPasswordHash())).orElse(null);
        // Count attempted sends even on transport failure to avoid mail-server abuse.
        db.update("update sb_password_recovery set sent1=?,sent2=?,sent3=?,code_hash=null,credential_hash=null,expires_at=0,attempts=0 where email_key=?",times.get(0),times.get(1),times.get(2),key);
        if(account.isPresent()){
            try {
                SimpleMailMessage message=new SimpleMailMessage(); message.setFrom(from); message.setTo(account.get().getEmail());
                message.setSubject("StartupBridge password recovery"); message.setText("Your verification code is "+code+". It expires in five minutes. Do not share this code. If you did not request a reset, ignore this email."); mail.send(message);
            } catch (RuntimeException e){
                org.slf4j.LoggerFactory.getLogger(getClass()).warn("Password recovery mail transport failed: {}",e.getClass().getSimpleName());
                return status(lock(key),now(),"Email could not be sent. Try again when available or contact Support.",false);
            }
        }
        // Dummy challenge for unknown accounts prevents the ordinary request response exposing existence.
        db.update("update sb_password_recovery set code_hash=?,credential_hash=?,expires_at=? where email_key=?",encoder.encode(code),credential,now()+300,key);
        return status(lock(key),now(),"If your account is eligible, the verification email has been submitted. Check your inbox or spam.",true);
    }
    private boolean codeValid(Map<String,Object> row,long now){String hash=Objects.toString(row.get("code_hash"),"");return !hash.isBlank()&&!hash.startsWith("reset:")&&number(row,"expires_at")>now&&number(row,"attempts")<3;}
    private boolean accountMatches(Map<String,Object> row,List<Map<String,Object>> accounts){return accounts.size()==1&&"ACTIVE".equalsIgnoreCase(Objects.toString(accounts.getFirst().get("account_status")))&&Objects.equals(row.get("credential_hash"),digest(Objects.toString(accounts.getFirst().get("password_hash"))));}
    private List<Map<String,Object>> accountRows(String email){return db.queryForList("select id,password_hash,account_status from users where lower(email)=? for update",email);}
    private void clear(String key){db.update("update sb_password_recovery set code_hash=null,credential_hash=null,expires_at=0 where email_key=?",key);}
    @Transactional @PostMapping("/verify") public Map<String,Object> verify(@RequestBody Recovery request){
        String email=email(request),key=digest(email);long now=now();var row=lock(key);
        if(!codeValid(row,now))return status(row,now,"Code expired or attempts exhausted. Request a new code when available.",false);
        String code=Objects.toString(request.code(),"");
        if(!code.matches("[0-9]{6}")||!encoder.matches(code,row.get("code_hash").toString())||!accountMatches(row,accountRows(email))){
            db.update("update sb_password_recovery set attempts=attempts+1 where email_key=?",key);
            return status(lock(key),now,"Incorrect verification code.",false);
        }
        byte[] secret=new byte[32];random.nextBytes(secret);String token=HexFormat.of().formatHex(secret);
        db.update("update sb_password_recovery set code_hash=?,expires_at=?,attempts=0 where email_key=?","reset:"+digest(token),now+300,key);
        return Map.of("ok",true,"message","Email verified.","resetToken",token,"resetExpiresIn",300);
    }
    @Transactional @PostMapping("/reset") public Map<String,Object> reset(@RequestBody Recovery request){
        String email=email(request),key=digest(email);long now=now();var row=lock(key);
        String password=Objects.toString(request.password(),""),token=Objects.toString(request.resetToken(),"");
        if(password.length()<8 || password.getBytes(StandardCharsets.UTF_8).length>72 || password.isBlank() || !password.equals(request.confirmPassword()))
            return Map.of("ok",false,"message","Enter matching passwords of at least 8 characters (maximum 72 UTF-8 bytes).");
        if(!token.matches("[0-9a-f]{64}")||number(row,"expires_at")<=now||!Objects.equals(row.get("code_hash"),"reset:"+digest(token)))
            return Map.of("ok",false,"message","Reset authorization expired or invalid. Verify your email again.","restart",true);
        var accounts=accountRows(email);
        if(!accountMatches(row,accounts)){clear(key);return Map.of("ok",false,"message","Reset authorization is no longer valid.","restart",true);}
        db.update("update users set password_hash=? where id=?",encoder.encode(password),accounts.getFirst().get("id"));
        clear(key);
        return Map.of("ok",true,"message","Password reset successfully. Sign in with your new password.");
    }
}
