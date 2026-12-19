package com.startupbridge.review;

import com.startupbridge.entity.*;
import com.startupbridge.service.SupportTicketService;
import com.startupbridge.repository.SupportTicketRepository;
import java.security.Principal;
import java.util.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.*;
import org.springframework.web.bind.annotation.*;
import static com.startupbridge.review.Evolution.*;

@RestController
@RequestMapping("/api/campus/deletion")
public class Departures {
    private final Campus c;
    private final com.startupbridge.repository.AuditLogRepository auditRepo;
    @org.springframework.beans.factory.annotation.Autowired private org.springframework.jdbc.core.JdbcTemplate db;
    @org.springframework.beans.factory.annotation.Autowired private com.startupbridge.repository.UserRepository accounts;
    @org.springframework.beans.factory.annotation.Autowired private com.startupbridge.service.NotificationService notices;
    @org.springframework.beans.factory.annotation.Autowired private com.startupbridge.service.UserService userService;
    private final PasswordEncoder passwords;
    private final SupportTicketService support;
    private final SupportTicketRepository tickets;
    public Departures(Campus c,PasswordEncoder passwords,SupportTicketService support,SupportTicketRepository tickets,com.startupbridge.repository.AuditLogRepository auditRepo){
        this.c=c;this.passwords=passwords;this.support=support;this.tickets=tickets;this.auditRepo=auditRepo;
    }
    private User me(Principal p){
        allow(p!=null);var u=userService.byPrincipal(p.getName());
        allow("ACTIVE".equalsIgnoreCase(u.getAccountStatus()));return u;
    }
    private boolean has(String sql,Object... args){return !db.queryForList(sql,args).isEmpty();}
    private Map<String,Object> one(String sql,Object... args){
        var rows=db.queryForList(sql,args);check(!rows.isEmpty(),"Record unavailable.");return rows.getFirst();
    }
    @GetMapping("/student/{uid}")
    public List<Map<String,Object>> pendingForStudent(Principal p,@PathVariable("uid") long uid){
        allow(me(p).getRole()==Role.ADMIN);
        return db.queryForList("select ticket from sb_departure where uid=? and state='PENDING' order by created desc,ticket desc limit 1",uid);
    }
    @GetMapping public Object status(Principal p){
        var u=me(p);allow(u.getRole()==Role.STUDENT);
        return db.queryForList("select ticket,state,decision from sb_departure where uid=? order by created desc,ticket desc limit 1",u.getId());
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    @PostMapping public Object request(Principal p,@RequestBody Map<String,String>b){
        var u=me(p);allow(u.getRole()==Role.STUDENT);
        check(passwords.matches(Objects.toString(b.get("password"),""),u.getPasswordHash()),"Check your password.");
        one("select id from users where id=? and role='STUDENT' and account_status='ACTIVE' for update",u.getId());
        check(!has("select uid from sb_departure where uid=? and state='PENDING'",u.getId()),"A request is already pending.");
        check(!has("select uid from campus_upgrade_request where uid=? and status='PENDING'",u.getId()),"Finish the upgrade review first.");
        String reason=Campus.field(b,"reason",800);
        var t=support.createUserTicket(u,"Student account deletion","Account & Login",reason,"STUDENT_PORTAL");
        tickets.flush();
        db.update("insert into sb_departure(ticket,uid,reason,state) values(?,?,?,'PENDING')",t.getTicketNumber(),u.getId(),reason);
        notices.notify(u,"Deletion requested. Track "+t.getTicketNumber()+" in Help & support.","general","support",null);
        return Map.of("ticket",t.getTicketNumber());
    }
    private Map<String,Object> dependencies(long id){
        return one("""
          select (select count(*) from campus_idea where owner_id=?) ideas,
          (select count(*) from campus_team where uid=? and kind='MEMBER') memberships,
          (select count(*) from campus_team t join campus_idea i on i.id=t.idea where i.owner_id=? and t.kind='MEMBER') teammates
        """,id,id,id);
    }
    @PostMapping("/{number}/summary") Object summary(Principal p,@PathVariable String number){
        allow(me(p).getRole()==Role.ADMIN);
        var r=one("select uid,reason from sb_departure where ticket=? and state='PENDING'",number);
        var counts=dependencies(Campus.num(r.get("uid")));
        String note=c.ask("Summarize the student's reason, project counts and dependencies in three sentences. Do not decide the request.",encode(List.of(r.get("reason"),counts)));
        return Map.of("note",note,"counts",counts);
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    @PostMapping("/{number}") public Object decide(Principal p,@PathVariable String number,@RequestBody Map<String,String>b){
        var actor=me(p);
        var row=one("select * from sb_departure where ticket=? and state='PENDING' for update",number);
        long uid=Campus.num(row.get("uid"));
        String state=Objects.toString(b.get("state"),"");
        boolean withdraw="WITHDRAWN".equals(state);
        allow(withdraw?actor.getId()==uid:actor.getRole()==Role.ADMIN&&Set.of("APPROVED","REJECTED").contains(state));
        String why=withdraw?"Withdrawn by student":Campus.field(b,"reason",800);
        one("select id from users where id=? and role='STUDENT' for update",uid);
        var student=accounts.findById(uid).orElseThrow();
        if("APPROVED".equals(state))check(!has("select uid from campus_upgrade_request where uid=? and status='PENDING'",uid),"Resolve the upgrade request first.");
        var t=tickets.findByTicketNumber(number).orElseThrow();
        if("APPROVED".equals(state)) {
            removeStudent(student,actor,why);
        } else {
            if(withdraw)support.addUserReply(t,actor,why);
            else support.addAdminReply(t,actor,state+" - "+why);
            support.changeStatus(t,"CLOSED",withdraw?null:actor);
            notices.notify(student,"Deletion "+state+" - "+why,"general","support",null);
        }
        db.update("update sb_departure set state=?,decision=? where ticket=?",state,why,number);
        return Map.of("state",state);
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    @PostMapping("/student/{uid}/direct") public Object direct(Principal p,@PathVariable("uid") long uid,@RequestBody Map<String,String> body){
        var actor=me(p);allow(actor.getRole()==Role.ADMIN);
        check("DELETE".equals(body.get("confirmation")),"Confirm deletion first.");
        String reason=Campus.field(body,"reason",800);
        one("select id from users where id=? and role='STUDENT' for update",uid);
        var student=accounts.findById(uid).orElseThrow();
        // Previously deactivated legacy student records may also be permanently removed.
        removeStudent(student,actor,reason);
        db.update("update sb_departure set state='APPROVED',decision=? where uid=? and state='PENDING'",reason,uid);
        return Map.of("state","APPROVED");
    }
    private void removeStudent(User student, User actor,String reason){
        long uid=student.getId();
        // Same transactional cleanup as other roles, with student ownership/upgrade guards in the service.
        var log=new AuditLog();log.setUser(actor);log.setEntityType("USER");log.setEntityId(uid);
        log.setAction("Student account deleted: "+reason.substring(0,Math.min(110,reason.length())));
        auditRepo.saveAndFlush(log);
        userService.delete(student);
    }
}
