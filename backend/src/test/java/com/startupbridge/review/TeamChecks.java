package com.startupbridge.review;

import com.startupbridge.entity.*;
import com.startupbridge.service.UserService;
import java.security.Principal;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;
import org.springframework.web.server.ResponseStatusException;

/** Exercise the controller against an isolated database with real roster and authorization queries. */
public class TeamChecks {
    static Principal as(int n){return ()->"s"+n;}
    static Map<String,String> invite(int n){
        return Map.of("action","invite","email","S"+n+"@example.test","roll","cs-0"+n);
    }
    static void denied(Runnable action){
        try{action.run();throw new AssertionError("Unexpected permission");}
        catch(ResponseStatusException e){if(!e.getStatusCode().is4xxClientError())throw e;}
    }
    public static void main(String[] args)throws Exception {
        var ds=new SingleConnectionDataSource("jdbc:h2:mem:teams;MODE=MySQL;DATABASE_TO_LOWER=TRUE","sa","",true);
        try{run(new JdbcTemplate(ds));}finally{ds.destroy();}
    }
    @SuppressWarnings("unchecked")
    static List<Map<String,Object>> ideas(Campus c,int uid){
        var payload=(Map<String,Object>)c.ideas(as(uid));
        return (List<Map<String,Object>>)payload.get("items");
    }
    static void run(JdbcTemplate db)throws Exception{
        db.execute("create table users(id bigint primary key, photo_url varchar(100), name varchar(60),email varchar(100),role varchar(20),account_status varchar(20))");
        String schema=new org.springframework.core.io.ClassPathResource("evolution.sql").getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        for(String statement:schema.split(";")){
            if(List.of("student_identity","campus_profile","campus_idea","campus_team").stream()
                .anyMatch(t->statement.contains("CREATE TABLE IF NOT EXISTS "+t)))db.execute(statement);
        }
        db.execute("create table campus_chat(idea bigint,author bigint,recipient bigint,body varchar(255),id bigint,created timestamp,filename varchar(120))");
        db.execute("create table sb_campus_message(message_id bigint primary key,deleted boolean,edited timestamp,reply_id bigint)");
        db.execute("create table sb_campus_message_user(message_id bigint,uid bigint,hidden boolean,starred boolean,reaction varchar(20))");
        db.execute("create table sb_campus_receipt(message_id bigint,uid bigint,delivered_at timestamp,read_at timestamp)");
        db.execute("create table startups(id bigint, founder_id bigint,name varchar(180))");
        db.execute("create table sb_title_lock(id int primary key)");
        db.execute("insert into sb_title_lock values(1)");
        var students=new HashMap<String,User>();
        for(int n=1;n<=9;n++){
            User u=IdentityCheck.user(n,Role.STUDENT);
            students.put("s"+n,u);
            db.update("insert into users(id,name,email,role,account_status) values(?,?,?,'STUDENT','ACTIVE')",n,"Name "+n,"s"+n+"@example.test");
            db.update("insert into campus_profile(uid,college,department,academic) values(?,?,?,?)",n,"College "+n,"CS","2027");
            db.update("insert into student_identity(uid,institution,roll_no,department,grad_year,outcome,reason) values(?,?,?,'CS',2027,?,'')",
                n,n==9?"B":"A","CS0"+n,n==8?"RETRY":"APPROVED");
        }
        var service=new UserService(null,null){public User byPrincipal(String key){return students.get(key);}};
        var recipients=new ArrayList<Long>();
        var c=new Campus(db,service,null,null,null){void teamNotice(long id,String message){recipients.add(id);}};
        var idea=Map.of("title","Share","sector","Energy","details","Clean energy","skills","Java","visibility","INVITE");
        var accept=Map.of("action","accept");
        var owner=as(1);
        denied(()->c.save(as(8),idea));
        c.save(owner,idea);
        denied(()->c.save(owner,idea));
        denied(()->c.team(as(2),1,Map.of("action","join")));
        denied(()->c.team(as(2),1,accept));
        denied(()->c.team(owner,1,invite(1)));
        denied(()->c.team(owner,1,invite(8)));
        denied(()->c.team(owner,1,Map.of("action","invite","email","s2@example.test","roll","CS03")));
        denied(()->c.team(as(2),1,invite(3)));
        assert ideas(c,2).isEmpty();
        c.team(owner,1,invite(2));
        assert recipients.equals(List.of(2L));
        assert "INVITED".equals(ideas(c,2).getFirst().get("kind"));
        assert !ideas(c,2).getFirst().containsKey("team");
        denied(()->c.chat(as(2),1,0));
        denied(()->c.team(owner,1,invite(2)));
        denied(()->c.team(owner,1,accept));
        c.team(as(2),1,Map.of("action","remove","uid","2"));
        assert ideas(c,2).isEmpty();
        for(int n=2;n<=5;n++)c.team(owner,1,invite(n));
        denied(()->c.team(owner,1,invite(6)));
        for(int n=2;n<=5;n++)c.team(as(n),1,accept);
        assert ((List<?>)ideas(c,2).getFirst().get("team")).size()==5;
        assert !Evolution.encode(ideas(c,2)).contains("CS05");
        assert Evolution.encode(c.profileView(as(2))).contains("CS05");
        assert !Evolution.encode(c.profileView(as(6))).contains("CS05");
        assert !Evolution.encode(ideas(c,2)).contains("@example");
        c.chat(as(2),1,0);
        denied(()->c.team(owner,1,invite(6)));
        denied(()->c.save(as(2),idea));
        var second=new HashMap<>(idea);second.put("title","Energy Two");c.save(as(2),second);
        second.put("title","Energy Six");c.save(as(6),second);
        second.put("title","Energy Seven");c.save(as(7),second);
        c.team(as(6),3,invite(2));
        c.team(as(7),4,invite(2));
        c.team(as(2),3,accept);
        denied(()->c.team(as(2),4,accept));
        denied(()->c.team(as(2),1,Map.of("action","remove","uid","3")));
        c.team(owner,1,Map.of("action","remove","uid","2"));
        denied(()->c.chat(as(2),1,0));
        c.team(as(2),4,accept);
        assert ideas(c,2).size()==3;
        c.team(owner,1,invite(6));
        c.team(owner,1,Map.of("action","remove","uid","6"));
        denied(()->c.team(as(6),1,accept));
        var edit=new HashMap<>(idea);edit.put("id","1");edit.put("visibility","COLLEGE");
        c.save(owner,edit);
        denied(()->c.team(owner,1,invite(9)));
        c.profile(owner,Map.of("skills","SQL","interests","Web"));
        denied(()->c.profile(owner,Map.of("skills","Java","interests","Art","college","Other")));
        assert db.queryForObject("select college from campus_profile where uid=1",String.class).equals("College 1");
        System.out.println("Team and profile checks passed");
    }
}
