package com.startupbridge.review;

import com.startupbridge.entity.*;
import com.startupbridge.repository.*;
import com.startupbridge.service.NotificationService;
import org.springframework.stereotype.Service;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.annotation.Transactional;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import java.nio.file.*;
import java.time.Instant;
import java.util.*;
import static com.startupbridge.review.Evolution.*;

@Service
@org.springframework.context.annotation.Lazy(false)
public class ReviewService {
    private final JdbcTemplate db;
    private final StartupRepository startups;
    private final UserRepository users;
    private final DocumentRepository docs;
    private final NotificationService notices;
    private final AuditLogRepository audit;
    private final OriginalityEngine engine;
    private final TransactionTemplate tx;
    private final WatchService watch;
    private volatile boolean ready;

    public ReviewService(JdbcTemplate db,StartupRepository startups, UserRepository users, DocumentRepository docs,
            NotificationService notices,AuditLogRepository audit, OriginalityEngine engine, TransactionTemplate tx, WatchService watch){
        this.db=db; this.startups=startups;this.users=users;this.docs=docs;this.notices=notices;
        this.audit=audit;this.engine=engine;this.tx=tx;this.watch=watch;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void loadExisting(){
        for(Long startupId:db.queryForList("select s.id from startups s where s.status<>'DRAFT' and not exists (select 1 from sb_reviews r where r.sid=s.id)", Long.class)){
            tx.executeWithoutResult(t->{
                Startup s=lock(startupId);
                if("DRAFT".equals(s.getStatus()))return;
                if(lastId(s.getId())==0) save(s,s.getStatus().equals("PENDING")?"QUEUED":s.getStatus().equals("PAUSED")?"APPROVED":s.getStatus());
            });
        }
        ready=true;
    }
    public Startup lock(long sid){
        return startups.findByIdWithFounderForUpdate(sid).orElseThrow(()->new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND,"Startup not found"));
    }
    long lastId(long sid){
        return db.queryForObject("select coalesce(max(id),0) from sb_reviews where sid=?",Long.class,sid);
    }
    Map<String,Object> record(long rid){
        var rows=db.queryForList("select id,sid,revision,snapshot,phase,score,analysis,reason,appeal,appeal_state,attachment is not null as hasFile,created from sb_reviews where id=?",rid);
        check(!rows.isEmpty(),"Submission unavailable");return rows.getFirst();
    }
    private Map<String,Object> previous(long sid,long rid){
        var rows=db.queryForList("select snapshot,score,reason from sb_reviews where sid=? and id<? order by id desc limit 1",sid,rid);
        return rows.isEmpty()?Map.of():rows.getFirst();
    }
    private void save(Startup s,String phase){
        var fields=snapshot(s);
        var files=new ArrayList<String>();var body=new StringBuilder();
        for(Document doc:docs.findByStartupSafe(s)){
            files.add(doc.getFileName());
            try{
                Path dir=Path.of("uploads",s.getId().toString()).toAbsolutePath().normalize();
                Path path=Path.of(doc.getFileUrl().substring(1)).toAbsolutePath().normalize();
                if(!path.startsWith(dir)||body.length()>=12000)throw new IllegalArgumentException();
                try(PDDocument pdf=PDDocument.load(path.toFile())){
                    var stripper=new PDFTextStripper();stripper.setEndPage(30);
                    String text=stripper.getText(pdf).trim();
                    if(text.isBlank()||pdf.getNumberOfPages()>30||text.length()+body.length()>12000)fields.put("PDF warning",true);
                    body.append(clip(text,12000-body.length())).append(" ");
                }
            }catch(Exception e){fields.put("PDF warning",true);}
        }
        if(!files.isEmpty()){fields.put("Documents",files);fields.put("PDF text",body.toString());}
        Integer next=db.queryForObject("select coalesce(max(revision),0)+1 from sb_reviews where sid=?",Integer.class,s.getId());
        db.update("insert into sb_reviews(sid,revision,snapshot,phase) values(?,?,?,?)",s.getId(),next,encode(fields),phase);
    }
    public void editable(Startup s) {
        check(!Set.of("PENDING","PAUSED").contains(s.getStatus()),"Changes are locked during review or while paused.");
        check(db.queryForObject("select count(*) from sb_reviews where sid=? and appeal_state='OPEN'",Integer.class,s.getId())==0,
            "Wait for the appeal decision before editing.");
    }
    public void submit(Startup s){
        editable(s);
        check("DRAFT".equals(s.getStatus()),"Edit and save a draft before submitting another version.");
        check(!clip(s.getName(),180).isBlank()&&!clip(s.getSolution(),250).isBlank()&&!clip(s.getProblem(),250).isBlank(),
            "Complete the startup name, problem and solution.");
        save(s,"QUEUED");s.setStatus("PENDING");s.setUpdatedAt(Instant.now());startups.save(s);
    }
    @Scheduled(fixedDelay=5000,initialDelay=6000)
    public void analyzeNext(){
        if(!ready)return;
        var ids=db.queryForList("select id from sb_reviews where phase='QUEUED' or (phase='RUNNING' and touched<now()-interval 10 minute) order by id limit 1",Long.class);
        if(ids.isEmpty())return;
        long rid=ids.getFirst();
        if(db.update("update sb_reviews set phase='RUNNING',touched=now() where id=? and (phase='QUEUED' or (phase='RUNNING' and touched<now()-interval 10 minute))",rid)==0)return;
        var row=record(rid);long sid=((Number)row.get("sid")).longValue();var prev=previous(sid,rid);
        Map<String,Object> result;
        try{result=engine.analyze(sid,decode(row.get("snapshot")),decode(prev.get("snapshot")),clip(prev.get("reason"),1400));}
        catch(Exception e){result=Map.of("verdict","REVIEW","warnings",List.of("Analysis interrupted. Review or retry."));}
        var report=new LinkedHashMap<>(result);
        tx.executeWithoutResult(t->{
            Startup s=lock(sid);
            if(lastId(sid)!=rid||!"PENDING".equals(s.getStatus())||!"RUNNING".equals(record(rid).get("phase")))return;
            String verdict=report.get("verdict").toString();
            if(verdict.equals("APPROVED")&&(!Campus.ready(db,s)||report.get("warnings") instanceof List<?> issues&&!issues.isEmpty())){
                List<Object> warnings=new ArrayList<>();
                if(report.get("warnings") instanceof List<?> issues)warnings.addAll(issues);
                if(!Campus.ready(db,s))warnings.add("Complete validation for the latest draft. A score of 90 with cleared evidence is required.");
                report.put("warnings",warnings);verdict="REVIEW";report.put("verdict",verdict);
            }
            db.update("update sb_reviews set phase='REVIEW',analysis=?,score=?,touched=now() where id=?",encode(report),report.get("score"),rid);
            if(verdict.equals("REVIEW")){
                alert("Originality review needed for "+s.getName(),sid);
                log(s,null,"Manual review requested for version "+row.get("revision"));
            }else{
                String reason=verdict.equals("APPROVED")?"Approved after originality review.":
                    (verdict.equals("REJECTED")?"Your submission exceeded the 75% similarity limit. ":"")+"Similarity "+report.get("score")+"%. "+publicSummary(report)+" "+clip(report.get("guidance"),1300);
                decide(s,rid,verdict,reason,null);
            }
        });
    }
    static String publicSummary(Map<String,Object> report){
        if(report.get("sources") instanceof List<?> src)for(Object item:src){
            var ref=(Map<?,?>)item;
            if("Internal".equals(ref.get("kind"))&&Objects.equals(ref.get("score"),report.get("score")))
                return "The closest match was another private submission. Clarify your distinct implementation.";
        }
        return clip(report.get("summary"),500);
    }
    void alert(String text,long sid){
        users.findByRole(Role.ADMIN).forEach(u->notices.notify(u,clip(text,230),"startup","originality",sid));
    }
    void log(Startup s,User actor,String action){
        var l=new AuditLog();l.setEntityId(s.getId());l.setEntityType("STARTUP");l.setUser(actor);
        l.setAction(clip((actor==null?"System · ":"")+action,145));audit.save(l);
    }
    public String rejectionDraft(User admin,long id){
        allow(admin.getRole()==Role.ADMIN);
        var r=record(id);
        var report=decode(r.get("analysis"));
        sanitize(report);
        return engine.explainRejection(decode(r.get("snapshot")),report,clip(r.get("appeal"),2000));
    }
    @Transactional
    public void manual(User admin,long rid,String expected,String verdict,String reason){
        allow(admin.getRole()==Role.ADMIN);
        long sid=((Number)record(rid).get("sid")).longValue();
        Startup s=lock(sid);
        var r=record(rid);
        check(!expected.isBlank()&&!verdict.isBlank(),"Refresh the review and select a decision.");
        check(lastId(sid)==rid&&expected.equals(r.get("phase"))&&!"DRAFT".equals(s.getStatus())&&!"PAUSED".equals(s.getStatus()),"This version changed. Refresh the queue.");
        check(!Set.of("QUEUED","RUNNING").contains(expected),"Wait for the analysis to complete.");
        if("RETRY".equals(verdict)){
            check("REVIEW".equals(expected),"Only pending reviews can be retried.");
            db.update("update sb_reviews set phase='QUEUED',analysis=null,score=null,touched=now() where id=?",rid);
            log(s,admin,"Analysis restarted");return;
        }
        check(!expected.equals(verdict)||"OPEN".equals(r.get("appeal_state")),"This decision is already recorded.");
        decide(s,rid,verdict,reason,admin);
    }
    void decide(Startup s,long rid,String verdict,String reason,User actor){
        check(Set.of("APPROVED","REJECTED","MODIFY").contains(verdict),"Invalid decision.");
        if(!"APPROVED".equals(verdict))check(reason.trim().length()>=8,"Explain this decision to the founder.");
        else {check(Campus.ready(db,s),"Validate this version first. Clear it in Validation Review if appropriate.");reason="Approved. Your startup is now visible to investors.";}
        String who=actor==null?"Automatic":"Admin #"+actor.getId();
        var row=record(rid);
        db.update("update sb_reviews set phase=?,reason=?,appeal_state=case when appeal_state='OPEN' then 'RESOLVED' else appeal_state end,touched=now() where id=?",verdict,reason,rid);
        db.update("update sb_decisions set delivery='SUPERSEDED' where rid=? and delivery='QUEUED'",rid);
        db.update("insert into sb_decisions(rid,verdict,actor,reason,report,delivery) values(?,?,?,?,?,'QUEUED')",rid,verdict,who,reason,Objects.toString(row.get("analysis"),"{}"));
        s.setStatus(verdict);s.setUpdatedAt(Instant.now());startups.saveAndFlush(s);
        log(s,actor,verdict+" · version "+row.get("revision")+" · startup #"+s.getId());
        notices.notify(s.getFounder(),clip(s.getName(),100)+" — "+(verdict.equals("MODIFY")?"Changes requested":verdict.toLowerCase())+". Open My startup for details.","startup","mystartup",s.getId());
        if(verdict.equals("APPROVED"))watch.approved(s,rid);
    }
    public void archivePause(Startup s,String status) {
        check(("APPROVED".equals(s.getStatus())&&status.equals("PAUSED"))||("PAUSED".equals(s.getStatus())&&status.equals("APPROVED")),
            "Use Originality review for submission decisions.");
    }
    @Transactional
    public void appeal(User u,long rid,String text,byte[] file){
        var r=record(rid);Startup s=lock(((Number)r.get("sid")).longValue());
        allow(s.getFounder().getId().equals(u.getId()));
        check(lastId(s.getId())==rid&&s.getStatus().equals("REJECTED")&&text.length()>=12,"Explain the appeal for the latest rejected version.");
        check(db.update("update sb_reviews set appeal=?,attachment=?,appeal_state='OPEN' where id=? and appeal_state is null and phase='REJECTED'",text,file,rid)==1,"An appeal already exists.");
        alert("New appeal for "+s.getName(),s.getId());log(s,u,"Appeal filed for version "+r.get("revision"));
    }
    Map<String,Object> detail(long rid,User u){
        var r=record(rid); long sid=((Number)r.get("sid")).longValue();
        Startup s=startups.findByIdWithFounder(sid).orElseThrow();
        boolean admin=u.getRole()==Role.ADMIN;allow(admin||s.getFounder().getId().equals(u.getId()));
        var result=new LinkedHashMap<String,Object>(r);
        var snap=decode(r.get("snapshot"));var prev=previous(sid,rid);var old=decode(prev.get("snapshot"));
        result.put("changed",old.isEmpty()?List.of():changes(old,snap));result.put("previousScore",prev.get("score"));
        snap.remove("PDF text");old.remove("PDF text");result.put("snapshot",snap);result.put("before",old);
        var report=decode(r.get("analysis"));
        if(!admin)sanitize(report);
        result.put("analysis",report);
        result.put("current",lastId(sid)==rid&&!"DRAFT".equals(s.getStatus())&&!"PAUSED".equals(s.getStatus()));
        result.put("history",db.queryForList("select id,verdict,reason,actor,delivery,created from sb_decisions where rid=? order by id desc",rid));
        return result;
    }
    static void sanitize(Map<String,Object> report){
        if(report.isEmpty())return;
        report.put("summary",publicSummary(report));
        if(report.get("sources") instanceof List<?> list)report.put("sources",list.stream().map(x->(Map<?,?>)x)
                .filter(x->!"Internal".equals(x.get("kind"))).toList());
    }
}
