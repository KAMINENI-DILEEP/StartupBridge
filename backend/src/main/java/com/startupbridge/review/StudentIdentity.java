package com.startupbridge.review;

import com.startupbridge.entity.*;
import com.startupbridge.repository.*;
import com.startupbridge.service.*;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.security.Principal;
import java.util.*;
import java.time.Year;
import static com.startupbridge.review.Evolution.*;

@RestController
@RequestMapping("/api/campus/identity")
@org.springframework.context.annotation.Lazy(false)
public class StudentIdentity {
    record College(String code,String name,String place,String district){}
    final Map<String,College> colleges=new LinkedHashMap<>();
    final JdbcTemplate db;
    final UserService users;
    final SupportTicketService support;
    final SupportTicketRepository tickets;
    final CardAnalysis ai;
    final TransactionTemplate tx;
    @org.springframework.beans.factory.annotation.Autowired AuditLogRepository audit;
    @org.springframework.beans.factory.annotation.Autowired UserRepository accounts;
    StudentIdentity(JdbcTemplate db,UserService users,SupportTicketService support,SupportTicketRepository tickets,
                    CardAnalysis ai,TransactionTemplate tx)throws Exception{
        this.db=db;this.users=users;this.support=support;this.tickets=tickets;this.ai=ai;this.tx=tx;
        try(var in=new ClassPathResource("ap-colleges.tsv").getInputStream()){
            for(String line:new String(in.readAllBytes(),java.nio.charset.StandardCharsets.UTF_8).lines().toList()){
                var a=line.split("\t"); colleges.put(a[0],new College(a[0],a[1],a[2],a[3]));
            }
        }
    }
    User require(Principal p,Role role){
        var u=users.byPrincipal(p.getName());
        allow(u.getRole()==role&&"ACTIVE".equalsIgnoreCase(u.getAccountStatus()));return u;
    }
    static final String FIELDS="uid,institution,roll_no,department,grad_year,outcome,reason,ticket";
    Map<String,Object> current(long uid){
        return db.queryForList("select "+FIELDS+" from student_identity where uid=?",uid).stream().findFirst()
            .orElse(Map.of("outcome","NEW"));
    }
    @org.springframework.scheduling.annotation.Scheduled(fixedDelay=3600000,initialDelay=60000)
    public void expireUnappealed(){
        db.update("delete from sb_portrait where uid in (select uid from student_identity where outcome in ('REJECTED','RETRY') and updated_at < ?)",java.sql.Timestamp.from(java.time.Instant.now().minus(java.time.Duration.ofDays(7))));
        db.update("delete from student_identity where outcome in ('REJECTED','RETRY') and updated_at < ?",java.sql.Timestamp.from(java.time.Instant.now().minus(java.time.Duration.ofDays(7))));
    }
    @GetMapping("/status") Object status(Principal p){
        var row=current(require(p,Role.STUDENT).getId());
        return Map.of("record",row,"colleges",colleges.values());
    }
    void lock(long uid){
        db.queryForObject("select id from users where id=? for update",Long.class,uid);
    }
    boolean duplicate(String key,long uid){
        return db.queryForObject("select count(*) from student_identity where verified_key=? and uid<>?",Integer.class,key,uid)>0;
    }
    void profile(long uid,String code,String department,int year){
        db.update("insert into campus_profile(uid,college,department,academic,skills,interests) values(?,?,?,?,'','') on duplicate key update college=values(college),department=values(department),academic=values(academic)",
            uid,colleges.get(code).name(),Departments.normalize(department),String.valueOf(year));
    }
    @PostMapping("/submit") Object submit(Principal p,@RequestParam String code,@RequestParam String roll,
        @RequestParam String department,@RequestParam int year,@RequestParam boolean consent,
        @RequestParam MultipartFile front,@RequestParam(required=false) MultipartFile back){
        User u=require(p,Role.STUDENT);long uid=u.getId();
        var c=colleges.get(code);
        String number=CardAnalysis.normalize(roll);
        int now=Year.now().getValue();
        check(consent && c!=null && number.matches("[A-Z0-9]{3,48}") && !department.isBlank() && department.length()<=200 &&
              year>=now && year<=now+8,"Check college, roll number, department, graduation year and consent.");
        check(Set.of("NEW","REJECTED","RETRY").contains(current(uid).get("outcome")),"Refresh verification status.");
        byte[] a=CardAnalysis.pixels(front),b=back==null||back.isEmpty()?null:CardAnalysis.pixels(back);
        check(b==null||!Arrays.equals(a,b),"Choose different images for front and back.");
        String result=ai.inspect(a,b,u.getName(),c.name()+", "+c.place(),Departments.normalize(department),number,year);
        String photo=ai.portrait.get();ai.portrait.remove();
        String key=code+":"+number;
        tx.executeWithoutResult(s->{
            lock(uid);
            check(Set.of("NEW","REJECTED","RETRY").contains(current(uid).get("outcome")),"Refresh verification status.");
            String reason=duplicate(key,uid)?"This college and roll number are already registered. Contact support.":result;
            if("".equals(reason)&&Departments.ambiguous(department))reason="Department abbreviation requires administrator review.";
            boolean ok="".equals(reason);
            db.update("delete from student_identity where uid=?",uid);
            db.update("insert into student_identity(uid,institution,roll_no,department,grad_year,outcome,reason,verified_key,front_image,back_image) values(?,?,?,?,?,?,?,?,?,?)",
                uid,code,number,Departments.normalize(department),year,ok?"APPROVED":reason==null?"RETRY":"REJECTED",
                reason==null?"AI verification unavailable.":reason,ok?key:null,a,b);
            db.update("delete from sb_portrait where uid=?",uid);
            if(ok){profile(uid,code,Departments.normalize(department),year);u.setPhotoUrl(photo);users.save(u);}
            else if(photo!=null)db.update("insert into sb_portrait values(?,?)",uid,photo);
        });
        return current(uid);
    }
    @ExceptionHandler(org.springframework.dao.DuplicateKeyException.class)
    ResponseEntity<Map<String,String>> alreadyRegistered(){
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message","This college and roll number are already verified. Contact support."));
    }
    // Reprocess only the student's own approved ID, after explicit consent.
    @PostMapping("/recover-portrait") Object recoverPortrait(Principal p,@RequestBody Map<String,Boolean> body){
        User u=require(p,Role.STUDENT);long uid=u.getId();
        check(Boolean.TRUE.equals(body.get("consent")),"Consent is required to reprocess the stored ID.");
        check(u.getPhotoUrl()==null||u.getPhotoUrl().isBlank(),"A verified portrait already exists.");
        var row=current(uid);check("APPROVED".equals(row.get("outcome")),"Verified ID required.");
        var c=colleges.get(Objects.toString(row.get("institution"),""));check(c!=null,"College record unavailable.");
        byte[] front=db.queryForObject("select front_image from student_identity where uid=?",byte[].class,uid);
        byte[] back=db.queryForObject("select back_image from student_identity where uid=?",byte[].class,uid);
        check(front!=null,"Original ID is unavailable. Contact Support.");
        String result=ai.inspect(front,back,u.getName(),c.name()+", "+c.place(),Objects.toString(row.get("department")),Objects.toString(row.get("roll_no")),Integer.parseInt(row.get("grad_year").toString()));
        String photo=ai.portrait.get();ai.portrait.remove();
        check(photo!=null,"A safe portrait crop could not be recovered. Contact Support for administrator-assisted recovery.");
        tx.executeWithoutResult(status->{
            lock(uid);
            check("APPROVED".equals(current(uid).get("outcome")),"Verified ID is no longer available.");
            check(db.update("update users set photo_url=? where id=? and role='STUDENT' and account_status='ACTIVE' and (photo_url is null or photo_url='')",photo,uid)==1,"Portrait already exists or account unavailable.");
        });
        return Map.of("photoUrl",photo);
    }
    private byte[] portraitSource(long uid){
        check("APPROVED".equals(current(uid).get("outcome")),"Verified student ID required.");
        byte[] front=db.queryForObject("select front_image from student_identity where uid=?",byte[].class,uid);
        check(front!=null,"Original verified ID is missing. Request secure ID resubmission.");return front;
    }
    @PostMapping("/admin/{uid}/portrait-preview") Object portraitPreview(Principal p,@PathVariable("uid") long uid,@RequestBody Map<String,Object> body){
        require(p,Role.ADMIN);byte[] front=portraitSource(uid);String photo;
        if("auto".equals(body.get("mode"))){
            var u=accounts.findById(uid).orElseThrow();var row=current(uid);var college=colleges.get(Objects.toString(row.get("institution"),""));
            check(college!=null,"College record unavailable.");
            byte[] back=db.queryForObject("select back_image from student_identity where uid=?",byte[].class,uid);
            try{ai.inspect(front,back,u.getName(),college.name()+", "+college.place(),Objects.toString(row.get("department")),Objects.toString(row.get("roll_no")),Integer.parseInt(row.get("grad_year").toString()));photo=ai.portrait.get();}finally{ai.portrait.remove();}
        }else{photo=CardAnalysis.crop(front,Evolution.JSON.valueToTree(body.get("box")));}
        check(photo!=null,"No safe portrait crop found. Select only the photograph, not the full ID.");
        // Store the preview on the server; applying it never trusts client-supplied image data.
        tx.executeWithoutResult(st->{lock(uid);check("APPROVED".equals(current(uid).get("outcome")),"ID no longer approved.");db.update("insert into sb_portrait(uid,photo) values(?,?) on duplicate key update photo=values(photo)",uid,photo);});
        return Map.of("photoUrl",photo,"previewToken",portraitToken(photo));
    }
    private String portraitToken(String photo){return java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(java.util.HexFormat.of().parseHex(org.springframework.util.DigestUtils.md5DigestAsHex(photo.getBytes(java.nio.charset.StandardCharsets.UTF_8))));}
    @Transactional @PostMapping("/admin/{uid}/portrait-apply") Object portraitApply(Principal p,@PathVariable("uid") long uid,@RequestBody Map<String,String> body){
        User admin=require(p,Role.ADMIN);lock(uid);portraitSource(uid);
        var rows=db.queryForList("select photo from sb_portrait where uid=?",uid);
        check(!rows.isEmpty(),"Preview a portrait before applying it.");String photo=Objects.toString(rows.getFirst().get("photo"),"");
        check(photo.startsWith("data:image/jpeg;base64,"),"Invalid portrait preview.");
        check(portraitToken(photo).equals(body.get("previewToken")),"Portrait preview changed. Prepare a fresh preview.");
        check(db.update("update users set photo_url=? where id=? and role='STUDENT' and account_status='ACTIVE'",photo,uid)==1,"Student account unavailable.");
        db.update("delete from sb_portrait where uid=?",uid);
        AuditLog log=new AuditLog();log.setUser(admin);log.setAction("Verified ID portrait recovered");log.setEntityType("USER");log.setEntityId(uid);audit.save(log);
        return Map.of("photoUrl",photo);
    }
    @PostMapping("/appeal") @Transactional Object appeal(Principal p,@RequestBody(required=false) Map<String,String> body){
        var u=require(p,Role.STUDENT);lock(u.getId());var row=current(u.getId());
        check(row.get("ticket")==null&&Set.of("REJECTED","RETRY").contains(row.get("outcome")),"Upload a new ID before requesting another review.");
        String message=body==null?"":Evolution.clip(body.get("message"),1000);
        var t=support.createUserTicket(u,"Student ID appeal","Other",row.get("reason")+(message.isBlank()?"":"\n"+message),"STUDENT_PORTAL");
        db.update("update student_identity set outcome='APPEALED',ticket=? where uid=?",t.getTicketNumber(),u.getId());
        return current(u.getId());
    }
    Map<String,Object> appealed(Principal p,String number){
        require(p,Role.ADMIN);
        var rows=db.queryForList("select "+FIELDS+" from student_identity where ticket=? and outcome='APPEALED'",number);
        check(!rows.isEmpty(),"No active appeal.");return rows.getFirst();
    }
    @GetMapping("/review/{number}") Object review(Principal p,@PathVariable String number){
        var row=appealed(p,number);row.put("college",colleges.get(row.get("institution")));
        row.put("frontImageAvailable",imageExists(number,"front"));
        row.put("backImageAvailable",imageExists(number,"back"));return row;
    }
    private boolean imageExists(String ticket,String side){
        Integer count=db.queryForObject("select count(*) from student_identity where ticket=? and "+side+"_image is not null",Integer.class,ticket);
        return count!=null&&count>0;
    }
    @GetMapping("/review/{number}/{side}") ResponseEntity<byte[]> image(Principal p,@PathVariable String number,@PathVariable String side){
        appealed(p,number);allow(Set.of("front","back").contains(side));
        byte[] image=db.queryForObject("select "+side+"_image from student_identity where ticket=? and outcome='APPEALED'",byte[].class,number);
        check(image!=null,"This ID has no back image.");
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.IMAGE_JPEG)
            .body(image);
    }
    @GetMapping("/admin/{uid}/{side}") ResponseEntity<byte[]> approvedStudentImage(Principal p,@PathVariable long uid,@PathVariable String side){
        require(p,Role.ADMIN);allow(Set.of("front","back").contains(side));
        var row=current(uid);check("APPROVED".equals(row.get("outcome")),"Verified student ID is unavailable.");
        byte[] image=db.queryForObject("select "+side+"_image from student_identity where uid=? and outcome='APPROVED'",byte[].class,uid);
        check(image!=null,"This ID side was not uploaded.");
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.IMAGE_JPEG).body(image);
    }
    @Transactional @PostMapping("/review/{number}") void decide(Principal p,@PathVariable String number,@RequestBody Map<String,String> body){
        var admin=require(p,Role.ADMIN);
        long uid=Campus.num(appealed(p,number).get("uid"));lock(uid);
        var r=appealed(p,number);var t=tickets.findByTicketNumber(number).orElseThrow();
        String code=r.get("institution").toString(),key=code+":"+r.get("roll_no");
        boolean ok="APPROVED".equals(body.get("decision"));
        check(ok||"REJECTED".equals(body.get("decision")),"Choose a decision.");
        String reason=ok?"Your student ID was approved.":Campus.field(body,"reason",350);
        check(!ok||!duplicate(key,uid),"Resolve the duplicate account before approval.");
        check(db.update("update student_identity set outcome=?,reason=?,verified_key=?,front_image=case when ?='APPROVED' then front_image else null end,back_image=case when ?='APPROVED' then back_image else null end where ticket=? and outcome='APPEALED'",
            body.get("decision"),reason,ok?key:null,body.get("decision"),body.get("decision"),number)==1,"Already decided.");
        if(ok){
            String department=Departments.normalize(body.getOrDefault("department",r.get("department").toString()));
            check(!department.isBlank()&&department.length()<=200&&!Departments.ambiguous(department),"Enter the confirmed full department name.");
            db.update("update student_identity set department=? where ticket=?",department,number);
            profile(uid,code,department,((Number)r.get("grad_year")).intValue());
            var images=db.queryForList("select photo from sb_portrait where uid=?",uid);
            if(!images.isEmpty())db.update("update users set photo_url=? where id=?",images.getFirst().get("photo"),uid);
        }
        db.update("delete from sb_portrait where uid=?",uid);
        support.addAdminReply(t,admin,reason);support.changeStatus(t,"RESOLVED",admin);
    }
}
