package com.startupbridge.controller;
import com.startupbridge.entity.User;
import com.startupbridge.service.UserService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.security.Principal;
import java.security.SecureRandom;
import java.util.*;
import static com.startupbridge.controller.PasswordRecoveryController.*;

/** Optional ownership proof, bound to the authenticated account and current email. */
@RestController
@RequestMapping("/api/auth/email-verification")
public class AccountEmailVerificationController {
    private final JdbcTemplate db;private final UserService users;private final PasswordEncoder encoder;private final JavaMailSender mail;
    private final SecureRandom random=new SecureRandom();
    @Value("${startupbridge.mail.enabled:true}") private boolean enabled;
    @Value("${startupbridge.mail.from:}") private String from;
    public AccountEmailVerificationController(JdbcTemplate db,UserService users,PasswordEncoder encoder,JavaMailSender mail){this.db=db;this.users=users;this.encoder=encoder;this.mail=mail;}
    private User account(Principal principal){if(principal==null)throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Sign in first.");User u=users.byPrincipal(principal.getName());if(!"ACTIVE".equalsIgnoreCase(u.getAccountStatus()))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Account unavailable.");return u;}
    private Map<String,Object> lock(long uid){db.update("insert into sb_account_email_code(uid) values(?) on duplicate key update uid=uid",uid);return db.queryForMap("select * from sb_account_email_code where uid=? for update",uid);}
    private String emailKey(User u){return digest(u.getEmail().strip().toLowerCase(Locale.ROOT));}
    @Transactional @PostMapping("/request") public Map<String,Object> request(Principal p){
        User u=account(p);long id=u.getId(),time=now();var row=lock(id);
        if("YES".equalsIgnoreCase(u.getEmailVerified()))return Map.of("ok",true,"verified",true,"message","Email already verified.");
        if(((Number)status(row,time,"",true).get("retryAfter")).longValue()>0)return status(row,time,"Please wait before requesting another code.",false);
        if(!enabled||from.isBlank())return status(row,time,"Email service is unavailable. Contact Support.",false);
        var times=recent(row,time);times.add(time);while(times.size()<3)times.add(0L);
        db.update("update sb_account_email_code set sent1=?,sent2=?,sent3=?,code_hash=null,expires_at=0,attempts=0 where uid=?",times.get(0),times.get(1),times.get(2),id);
        String code=String.format(Locale.ROOT,"%06d",random.nextInt(1_000_000));
        try{SimpleMailMessage message=new SimpleMailMessage();message.setFrom(from);message.setTo(u.getEmail());message.setSubject("StartupBridge email verification");message.setText("Your email ownership verification code is "+code+". It expires in five minutes. Do not share it.");mail.send(message);}
        catch(RuntimeException e){org.slf4j.LoggerFactory.getLogger(getClass()).warn("Account email verification transport failed: {}",e.getClass().getSimpleName());return status(lock(id),now(),"Email could not be sent. Try again when available.",false);}
        db.update("update sb_account_email_code set email_key=?,code_hash=?,expires_at=? where uid=?",emailKey(u),encoder.encode(code),now()+300,id);
        return status(lock(id),now(),"Verification email submitted. Check your inbox or spam.",true);
    }
    @Transactional @PostMapping("/verify") public Map<String,Object> verify(Principal p,@RequestBody Map<String,String> body){
        User u=account(p);long id=u.getId(),time=now();var row=lock(id);
        if("YES".equalsIgnoreCase(u.getEmailVerified()))return Map.of("ok",true,"verified",true,"message","Email already verified.");
        if(row.get("code_hash")==null||number(row,"expires_at")<=time||number(row,"attempts")>=3||!Objects.equals(row.get("email_key"),emailKey(u)))return status(row,time,"Code expired or attempts exhausted.",false);
        if(!Objects.equals(row.get("new_email"),Objects.toString(body.get("email"),"").strip().toLowerCase(Locale.ROOT)))return status(row,time,"Request a code for the new email address.",false);
        String code=Objects.toString(body.get("code"),"");
        if(!code.matches("[0-9]{6}")||!encoder.matches(code,row.get("code_hash").toString())){db.update("update sb_account_email_code set attempts=attempts+1 where uid=?",id);return status(lock(id),time,"Incorrect verification code.",false);}
        if(db.update("update users set email_verified='YES' where id=? and lower(email)=? and account_status='ACTIVE'",id,u.getEmail().strip().toLowerCase(Locale.ROOT))!=1)throw new ResponseStatusException(HttpStatus.CONFLICT,"Account changed. Request a new code.");
        db.update("update sb_account_email_code set code_hash=null,expires_at=0 where uid=?",id);
        return Map.of("ok",true,"verified",true,"message","Email verified.");
    }
    private void recentLogin(jakarta.servlet.http.HttpServletRequest req){
        Object at=req.getSession(false)==null?null:req.getSession(false).getAttribute("sbAuthenticatedAt");
        long age=at instanceof Long t?System.currentTimeMillis()-t:Long.MAX_VALUE;
        if(age<0||age>900000L)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Sign out and sign in again before updating your contact details.");
    }
    private Map<String,Object> changeLock(long uid){db.update("insert into sb_contact_email_change(uid) values(?) on duplicate key update uid=uid",uid);return db.queryForMap("select * from sb_contact_email_change where uid=? for update",uid);}
    private boolean available(String email){return db.queryForObject("select count(*) from users where lower(email)=?",Integer.class,email)==0;}
    @Transactional @PostMapping("/change/request") public Map<String,Object> changeRequest(Principal p,jakarta.servlet.http.HttpServletRequest req,@RequestBody Map<String,String> body){
        User u=account(p);recentLogin(req);long id=u.getId(),time=now();var row=changeLock(id);
        String email=Objects.toString(body.get("email"),"").strip().toLowerCase(Locale.ROOT);
        if(email.length()>180||!email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")||!available(email))return status(row,time,"Enter a new, unused email address.",false);
        if(((Number)status(row,time,"",true).get("retryAfter")).longValue()>0)return status(row,time,"Please wait before requesting another code.",false);
        if(!enabled||from.isBlank())return status(row,time,"Email service is unavailable. Contact Support.",false);
        var times=recent(row,time);times.add(time);while(times.size()<3)times.add(0L);
        db.update("update sb_contact_email_change set sent1=?,sent2=?,sent3=?,code_hash=null,expires_at=0,attempts=0,new_email=?,old_key=? where uid=?",times.get(0),times.get(1),times.get(2),email,emailKey(u),id);
        String code=String.format(Locale.ROOT,"%06d",random.nextInt(1_000_000));
        try{send(email,"StartupBridge email change","Your email change code is "+code+". It expires in five minutes. Do not share it.");}
        catch(RuntimeException e){return status(changeLock(id),now(),"Email could not be sent. Try again when available.",false);}
        db.update("update sb_contact_email_change set code_hash=?,expires_at=? where uid=?",encoder.encode(code),now()+300,id);
        return status(changeLock(id),now(),"Code sent to the new email address.",true);
    }
    private void send(String target,String subject,String text){SimpleMailMessage m=new SimpleMailMessage();m.setFrom(from);m.setTo(target);m.setSubject(subject);m.setText(text);mail.send(m);}
    @Transactional @PostMapping("/change/verify") public Map<String,Object> changeVerify(Principal p,jakarta.servlet.http.HttpServletRequest req,@RequestBody Map<String,String> body){
        User u=account(p);recentLogin(req);long id=u.getId(),time=now();var row=changeLock(id);
        if(row.get("code_hash")==null||number(row,"expires_at")<=time||number(row,"attempts")>=3||!Objects.equals(row.get("old_key"),emailKey(u)))return status(row,time,"Code expired or attempts exhausted.",false);
        if(!Objects.equals(row.get("new_email"),Objects.toString(body.get("email"),"").strip().toLowerCase(Locale.ROOT)))return status(row,time,"Request a code for the new email address.",false);
        String code=Objects.toString(body.get("code"),"");
        if(!code.matches("[0-9]{6}")||!encoder.matches(code,row.get("code_hash").toString())){db.update("update sb_contact_email_change set attempts=attempts+1 where uid=?",id);return status(changeLock(id),time,"Incorrect verification code.",false);}
        String email=Objects.toString(row.get("new_email"),"");if(!available(email))return status(row,time,"Email is no longer available.",false);
        try{if(db.update("update users set email=?,email_verified='YES' where id=? and lower(email)=? and account_status='ACTIVE'",email,id,u.getEmail().toLowerCase(Locale.ROOT))!=1)throw new ResponseStatusException(HttpStatus.CONFLICT,"Account changed. Sign in again.");}
        catch(org.springframework.dao.DuplicateKeyException e){throw new ResponseStatusException(HttpStatus.CONFLICT,"Email is already registered.");}
        db.update("update sb_contact_email_change set code_hash=null,expires_at=0,new_email=null where uid=?",id);
        db.update("delete from sb_account_email_code where uid=?",id);
        boolean notified=true;try{send(u.getEmail(),"StartupBridge security notice","Your registered email address was changed. Contact support if you did not authorize this.");}catch(RuntimeException e){notified=false;}
        if(req.getSession(false)!=null)req.getSession(false).invalidate();
        return Map.of("ok",true,"verified",true,"email",email,"oldEmailNotified",notified,"message","Email updated. Sign in using your new address.");
    }
    @Transactional @PostMapping("/change/mobile") public Map<String,Object> mobile(Principal p,jakarta.servlet.http.HttpServletRequest req,@RequestBody Map<String,String> body){
        User u=account(p);recentLogin(req);String mobile=Objects.toString(body.get("mobile"),"").strip();
        if(!mobile.matches("[6-9][0-9]{9}"))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Enter a valid 10-digit Indian mobile number.");
        if(mobile.equals(u.getMobileNumber()))return Map.of("ok",true,"mobileNumber",mobile);
        if(db.queryForObject("select count(*) from users where mobile_number in (?,?) and id<>?",Integer.class,mobile,"+91"+mobile,u.getId())>0)throw new ResponseStatusException(HttpStatus.CONFLICT,"Mobile number already registered.");
        try{db.update("update users set mobile_number=? where id=? and account_status='ACTIVE'",mobile,u.getId());}catch(org.springframework.dao.DuplicateKeyException e){throw new ResponseStatusException(HttpStatus.CONFLICT,"Mobile number already registered.");}
        return Map.of("ok",true,"mobileNumber",mobile);
    }
}
