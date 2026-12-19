package com.startupbridge.review;

import com.startupbridge.entity.*;
import com.startupbridge.repository.*;
import com.startupbridge.service.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import static com.startupbridge.review.Evolution.*;

@Service
public class WatchService {
    final JdbcTemplate db;
    final FollowRepository follows;
    final InvestmentRequestRepository requests;
    final StartupRepository startups;
    final PrivacyService privacy;
    final NotificationService notices;

    public WatchService(JdbcTemplate db, FollowRepository follows, InvestmentRequestRepository requests,
            StartupRepository startups, PrivacyService privacy, NotificationService notices){
        this.db=db;this.follows=follows;this.requests=requests;this.startups=startups;this.privacy=privacy;this.notices=notices;
    }
    public boolean hidden(Startup s,User u){
        return s.isStealth() && u.getRole()!=Role.ADMIN&&!s.getFounder().getId().equals(u.getId())&&
                requests.findByInvestorAndStartup(u,s).filter(r->"ACCEPTED".equals(r.getStatus())).isEmpty();
    }
    public Map<String,Object> protect(Startup s,User u,Map<String,Object> m){
        m.put("stealth",s.isStealth());
        if(hidden(s,u)){
            m.keySet().retainAll(Set.of("stealth","id","industry","fundingStage","status","fundingRequired","equityOffered"));
            m.put("name","Private startup #"+s.getId());m.put("masked",true);
            m.put("problem","Details are available after your request is accepted.");
        }
        return m;
    }
    public void visit(Startup s,User u){
        if(u.getRole()==Role.INVESTOR) db.update("insert into sb_views(sid,viewer) values(?,?) on duplicate key update hits=hits+1",s.getId(),u.getId());
    }
    @Transactional
    public boolean toggle(long sid, User u){
        allow(u.getRole()==Role.INVESTOR);
        Startup s=startups.findByIdWithFounderForUpdate(sid).orElseThrow();
        boolean remove=follows.existsByUserAndStartup(u,s);
        if(remove){
            follows.deleteByUserAndStartup(u,s);
            db.update("delete from sb_watch where sid=? and viewer=?",sid,u.getId());
        }else{
            allow("APPROVED".equals(s.getStatus())&&privacy.canViewProfile(u,s.getFounder()));
            var f=new Follow();f.setStartup(s);f.setUser(u);follows.save(f);
            db.update("insert ignore into sb_watch(sid,viewer) values(?,?)",sid,u.getId());
        }
        return !remove;
    }
    @Transactional
    public void configure(User u,long sid,Long amount,boolean alerts){
        allow(u.getRole()==Role.INVESTOR);
        var s=startups.findByIdWithFounderForUpdate(sid).orElseThrow();
        allow(follows.existsByUserAndStartup(u,s)&&privacy.canViewProfile(u,s.getFounder())&&s.getStatus().equals("APPROVED"));
        check(amount==null||amount>0&&!hidden(s,u),"Revenue conditions require a visible startup and positive amount.");
        boolean met=amount!=null&&s.getCurrentRevenue()!=null&&s.getCurrentRevenue()>=amount;
        db.update("update sb_watch set threshold=?,reached=?,change_alerts=? where sid=? and viewer=?",amount,met,alerts,sid,u.getId());
    }
    List<Map<String,Object>> watched(User u){
        allow(u.getRole()==Role.INVESTOR);
        var rows=db.queryForList("select sid,threshold,reached,change_alerts from sb_watch where viewer=? order by sid desc",u.getId());
        var result=new ArrayList<Map<String,Object>>();
        for(var row:rows){
            var s=startups.findByIdWithFounder(((Number)row.get("sid")).longValue()).orElseThrow();
            if(!s.getStatus().equals("APPROVED")||!privacy.canViewProfile(u,s.getFounder()))continue;
            boolean mask=hidden(s,u);
            row.put("name",mask?"Private startup #"+s.getId():s.getName());row.put("masked",mask);
            if(mask){row.remove("threshold");row.remove("reached");}
            row.put("stage",s.getFundingStage());row.put("sector",s.getIndustry());result.add(row);
        }
        return result;
    }
    void approved(Startup s,long rid){
        var old=db.queryForList("select snapshot from sb_reviews where sid=? and id<? and exists(select 1 from sb_decisions d where d.rid=sb_reviews.id and verdict='APPROVED') order by id desc limit 1",String.class,s.getId(),rid);
        var fields=new ArrayList<>(changes(old.isEmpty()?Map.of():decode(old.getFirst()),snapshot(s)));
        fields.removeIf(x->x.startsWith("PDF"));
        for(var f:follows.findByStartup(s)){
            User u=f.getUser();
            if(!privacy.canViewProfile(u,s.getFounder()))continue;
            var rules=db.queryForList("select threshold,change_alerts,reached from sb_watch where viewer=? and sid=?",u.getId(),s.getId());
            if(rules.isEmpty())continue;
            var rule=rules.getFirst();
            boolean mask=hidden(s,u);
            String name=mask?"Private startup #"+s.getId():clip(s.getName(),85);
            if(!fields.isEmpty()&&yes(rule.get("change_alerts")))notices.notify(u,name+" updated"+(mask?".": " — "+clip(String.join(", ",fields),110)),"startup","watchlist",s.getId());
            if(!mask&&rule.get("threshold") instanceof Number target){
                boolean met=s.getCurrentRevenue()!=null&&s.getCurrentRevenue()>=target.longValue();
                if(met&&!yes(rule.get("reached")))notices.notify(u,name+" reached your revenue target of INR "+target,"startup","watchlist",s.getId());
                db.update("update sb_watch set reached=? where sid=? and viewer=?",met,s.getId(),u.getId());
            }
        }
    }
    static boolean yes(Object v){return Boolean.TRUE.equals(v)||"1".equals(String.valueOf(v));}
    Map<String,Object> engagement(long sid,User u){
        var s=startups.findByIdWithFounder(sid).orElseThrow();
        allow(u.getId().equals(s.getFounder().getId()));
        var metrics=db.queryForMap("select count(*) as visitors,coalesce(sum(hits),0) as views,(select count(*) from follows where startup_id=?) as saves,(select count(*) from investment_requests where startup_id=?) as requests,(select count(*) from investment_requests where startup_id=? and status='ACCEPTED') as accepted from sb_views where sid=?",sid,sid,sid,sid);
        return metrics;
    }
}
