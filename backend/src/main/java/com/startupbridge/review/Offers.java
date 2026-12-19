package com.startupbridge.review;

import com.startupbridge.entity.*;
import com.startupbridge.repository.*;
import com.startupbridge.service.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.*;
import static com.startupbridge.review.Evolution.*;

@RestController
@RequestMapping("/api/offers")
public class Offers {
    final InvestmentRequestRepository repo;
    final JdbcTemplate db;
    final UserService users;
    final NotificationService notices;
    public Offers(InvestmentRequestRepository repo,JdbcTemplate db,UserService users,NotificationService notices){
        this.repo=repo;this.db=db;this.users=users;this.notices=notices;
    }
    public List<Map<String,Object>> terms(long id){
        return db.queryForList("select id,author,amount,equity,message,created from sb_terms where request_id=? order by id",id);
    }
    public void add(InvestmentRequest r,User author){
        if(author.getRole()==Role.INVESTOR)db.update("insert into campus_mail(uid,body) values(?,?)",r.getStartup().getFounder().getId(),"An investor sent an investment request for "+r.getStartup().getName()+". Open Requests to respond.");
        db.update("insert into sb_terms(request_id,author,amount,equity,message) values(?,?,?,?,?)",r.getId(),author.getId(),
            Objects.requireNonNullElse(r.getInvestmentAmount(),0L),Objects.requireNonNullElse(r.getEquityRequested(),0.0),r.getMessage());
    }
    public InvestmentRequest responding(long id,User u,long version){
        var r=repo.lockOffer(id).orElseThrow();
        allow(r.getInvestor().getId().equals(u.getId())||r.getStartup().getFounder().getId().equals(u.getId()));
        check("PENDING".equals(r.getStatus())&&"APPROVED".equals(r.getStartup().getStatus()),"Only pending requests for approved startups can change.");
        var items=terms(id);
        if(items.isEmpty()) {
            check(version==0,"Reload this offer.");allow(!r.getInvestor().getId().equals(u.getId()));add(r,r.getInvestor());
        }else{
            var last=items.getLast();
            check(version==((Number)last.get("id")).longValue(),"Terms changed. Reload the offer before responding.");
            check(((Number)last.get("author")).longValue()!=u.getId(),"Wait for the other party to respond.");
        }
        return r;
    }
    record Proposal(long version,long amount,double equity,String message){}
    @Transactional
    @PostMapping("/{id}/counter")
    public void counter(Principal principal,@PathVariable long id,@RequestBody Proposal b){
        User u=users.byPrincipal(principal.getName());
        var r=responding(id,u,b.version());
        check(b.amount()>0&&b.equity()>0&&b.equity()<=100&&Math.round(b.equity()*10000)>0,"Enter a positive amount and equity up to 100%.");
        r.setInvestmentAmount(b.amount());r.setEquityRequested(Math.round(b.equity()*10000)/10000.0);r.setMessage(clip(b.message(),1900));add(r,u);
        User to=r.getInvestor().getId().equals(u.getId())?r.getStartup().getFounder():r.getInvestor();
        notices.notify(to,"New counteroffer on request #"+id+". Review the updated terms.","investment-request","requests",id);
    }
}
