package com.startupbridge.review;

import com.startupbridge.entity.*;
import com.startupbridge.service.UserService;
import java.util.*;
import java.security.Principal;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.apache.pdfbox.pdmodel.PDDocument;
import static com.startupbridge.review.Evolution.*;

@RestController
@RequestMapping("/api/evolution")
public class ReviewApi {
    final JdbcTemplate db;
    final UserService users;
    final ReviewService reviews;
    final WatchService watch;
    public ReviewApi(JdbcTemplate db, UserService users,ReviewService reviews,WatchService watch){
        this.db=db;this.users=users;this.reviews=reviews;this.watch=watch;
    }
    User me(Principal p){allow(p!=null);return users.byPrincipal(p.getName());}
    User admin(Principal p){User u=me(p);allow(u.getRole()==Role.ADMIN);return u;}
    @GetMapping("/reviews")
    public List<Map<String,Object>> list(Principal p){
        User u=me(p);boolean admin=u.getRole()==Role.ADMIN;allow(admin||u.getRole()==Role.ENTREPRENEUR);
        return db.queryForList("""
            select r.id,r.sid,r.revision,r.phase,r.score,case when json_valid(r.analysis) then json_unquote(json_extract(r.analysis,'$.limited')) end as limited,r.appeal_state,r.created,s.name,s.status,
            (select delivery from sb_decisions where rid=r.id order by id desc limit 1) as delivery
            from sb_reviews r join startups s on s.id=r.sid where (?=1 or s.founder_id=?)
            order by (r.appeal_state='OPEN') is true desc,(r.phase='REVIEW') desc,r.id desc
            """,admin?1:0,u.getId());
    }
    @GetMapping("/reviews/{id}")
    public Map<String,Object> get(Principal p,@PathVariable long id){return reviews.detail(id,me(p));}

    @PostMapping("/reviews/{id}/rejection-draft")
    public Map<String,String> rejectionDraft(Principal p,@PathVariable long id){
        return Map.of("reason",reviews.rejectionDraft(admin(p),id));
    }
    @PostMapping("/reviews/{id}/decision")
    public void decide(Principal p,@PathVariable long id,@RequestBody Map<String,String> b){
        reviews.manual(admin(p),id,clip(b.get("expected"),25),clip(b.get("verdict"),25),clip(b.get("reason"),2400));
    }
    @PostMapping("/reviews/{id}/appeal")
    public void appeal(Principal p,@PathVariable long id,@RequestParam String explanation,
                 @RequestPart(required=false)MultipartFile file)throws Exception{
        byte[] b=null;
        if(file!=null&&!file.isEmpty()){
            check(file.getSize()<=5*1024*1024,"PDF must be 5 MB or smaller.");
            b=file.getBytes();
            try(var pdf=PDDocument.load(b)){check(pdf.getNumberOfPages()>0,"Empty file.");}
            catch(Exception e){check(false,"Upload a readable PDF.");}
        }
        reviews.appeal(me(p),id,clip(explanation,2500),b);
    }
    static ResponseEntity<byte[]> pdf(String name,byte[] bytes){
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF).cacheControl(CacheControl.noStore())
            .header("Content-Disposition","attachment; filename="+name+".pdf").body(bytes);
    }
    @GetMapping("/reviews/{id}/attachment")
    public ResponseEntity<byte[]> file(Principal p,@PathVariable long id){
        admin(p);byte[] bytes=db.queryForObject("select attachment from sb_reviews where id=?",byte[].class,id);
        check(bytes!=null,"No attachment.");return pdf("Appeal-"+id,bytes);
    }
    @GetMapping("/reviews/{id}/report")
    public ResponseEntity<byte[]> report(Principal p,@PathVariable long id)throws Exception{
        var r=reviews.detail(id,me(p));
        return pdf("Originality-"+id,ReportDelivery.pdf(r.get("snapshot") instanceof Map<?,?> m?String.valueOf(m.get("Name")):"Startup",
            r.get("revision"),r.get("phase"),r.get("reason"),decode(encode(r.get("analysis")))));
    }
    @PostMapping("/mail/{id}/retry")
    public void retry(Principal p,@PathVariable long id){
        admin(p);
        check(db.update("""
            update sb_decisions d join sb_reviews r on r.id=d.rid join startups s on s.id=r.sid
            left join sb_decisions later on later.rid=d.rid and later.id>d.id
            left join sb_reviews newer on newer.sid=r.sid and newer.revision>r.revision
            set d.delivery='QUEUED',d.touched=now()
            where d.id=? and later.id is null and newer.id is null and s.status=d.verdict
            and d.delivery in ('FAILED','DISABLED','UNKNOWN')
            """,id)==1,"This email is already queued or no longer current.");
    }
    @GetMapping("/engagement/{id}")
    public Map<String,Object> engagement(Principal p,@PathVariable long id){return watch.engagement(id,me(p));}
    @GetMapping("/watch")
    public List<Map<String,Object>> watches(Principal p){return watch.watched(me(p));}
    record Rule(Long threshold,boolean alerts){}
    @PutMapping("/watch/{id}")
    public void saveWatch(Principal p,@PathVariable long id,@RequestBody Rule b){
        watch.configure(me(p),id,b.threshold(),b.alerts());
    }
}
