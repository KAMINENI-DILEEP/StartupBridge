package com.startupbridge.review;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.startupbridge.entity.*;
import java.util.*;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.*;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Configuration
public class Evolution {
    @Bean
    ApplicationRunner evolutionSchema(JdbcTemplate db, org.springframework.transaction.PlatformTransactionManager manager) {
        return args -> {
            if (!"startupbridge_evolution".equalsIgnoreCase(db.queryForObject("select database()",String.class)))
                throw new IllegalStateException("Expected startupbridge_evolution");
            new ResourceDatabasePopulator(new ClassPathResource("evolution.sql")).execute(db.getDataSource());
            new org.springframework.transaction.support.TransactionTemplate(manager).executeWithoutResult(tx -> {
                if(db.update("insert ignore into sb_schema_marker(name) values('email-ownership-v1')")==1)
                    db.update("update users set email_verified='NO'");
            });
            ensureIdeaColumn(db,"problem_statement","TEXT");ensureIdeaColumn(db,"proposed_solution","TEXT");ensureIdeaColumn(db,"target_audience","VARCHAR(500)");ensureIdeaColumn(db,"expected_team_size","INT DEFAULT 5");ensureIdeaColumn(db,"expected_outcome","VARCHAR(500)");
            if(db.queryForObject("select character_maximum_length from information_schema.columns where table_schema=database() and table_name='campus_profile' and column_name='department'",Integer.class)<200)db.execute("alter table campus_profile modify department varchar(200)");
            if(db.queryForObject("select character_maximum_length from information_schema.columns where table_schema=database() and table_name='student_identity' and column_name='department'",Integer.class)<200)db.execute("alter table student_identity modify department varchar(200) not null");
            for(String table:java.util.List.of("campus_profile","student_identity")){
                for(String old:db.queryForList("select distinct department from "+table+" where department is not null",String.class)){
                    String full=Departments.normalize(old);
                    if(!full.equals(old))db.update("update "+table+" set department=? where department=?",full,old);
                }
            }
            ensureCampusColumn(db,"linkedin");
            ensureCampusColumn(db,"github");
            var existing=db.queryForList("select distinct concat(table_name,'.',index_name) from information_schema.statistics where table_schema=database() and table_name like 'campus_%'",String.class);
            if(!existing.contains("campus_test.idx_author_id")) db.execute("create index idx_author_id on campus_test(author,id)");
            if(!existing.contains("campus_idea.idx_owner_sid")) db.execute("create index idx_owner_sid on campus_idea(owner_id,sid)");
            if(!existing.contains("campus_team.idx_member_kind")) db.execute("create index idx_member_kind on campus_team(uid,kind,idea)");
            db.update("insert ignore into sb_watch(sid,viewer) select startup_id,user_id from follows where startup_id is not null");
        };
    }
    private static void ensureIdeaColumn(JdbcTemplate db,String name,String definition){if(db.queryForObject("select count(*) from information_schema.columns where table_schema=database() and table_name='campus_idea' and column_name=?",Integer.class,name)==0)db.execute("alter table campus_idea add column "+name+" "+definition);}
    private static void ensureCampusColumn(JdbcTemplate db,String name){
        Integer count=db.queryForObject("select count(*) from information_schema.columns where table_schema=database() and table_name='campus_profile' and column_name=?",Integer.class,name);
        if(count!=null&&count==0)db.execute("alter table campus_profile add column "+name+" VARCHAR(300)");
    }
    static final ObjectMapper JSON = new ObjectMapper().findAndRegisterModules();
    static String encode(Object x) {
        try { return JSON.writeValueAsString(x); } catch(Exception e){ throw new IllegalArgumentException("Invalid report data",e); }
    }
    static Map<String,Object> decode(Object x) {
        if (x==null) return new LinkedHashMap<>();
        try { return JSON.readValue(x.toString(),new TypeReference<LinkedHashMap<String,Object>>(){}); }
        catch(Exception e){throw new IllegalArgumentException("Invalid record",e);}
    }
    static String clip(Object x,int len){
        String v=Objects.toString(x,"").strip();
        return v.substring(0,Math.min(v.length(),len));
    }
    static void check(boolean ok,String message){
        if(!ok) throw new ResponseStatusException(HttpStatus.CONFLICT,message);
    }
    public static void allow(boolean ok){
        if(!ok) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Access denied");
    }
    static Map<String,Object> snapshot(Startup s) {
        Map<String,Object> m = new LinkedHashMap<>();
        m.put("Name",s.getName()); m.put("Sector",s.getIndustry()); m.put("Stage",s.getFundingStage());
        m.put("Problem",s.getProblem()); m.put("Solution",s.getSolution()); m.put("Product",s.getProductDetails());
        m.put("Business model",s.getBusinessModel()); m.put("Customers",s.getTargetCustomers());
        m.put("Advantage",s.getCompetitiveAdvantage()); m.put("Technology",s.getTechnology());
        m.put("Competitors",s.getCompetitors()); m.put("Location",s.getLocation());
        m.put("Revenue model",s.getRevenueModel()); m.put("Revenue",s.getCurrentRevenue());
        m.put("Funding",s.getFundingRequired());m.put("Equity",s.getEquityOffered());
        m.put("Valuation",s.getValuation());m.put("Traction",s.getTractionMetrics());
        m.put("Expenses",s.getMonthlyExpenses());m.put("Burn rate",s.getBurnRate());
        m.put("Runway",s.getRunwayMonths());m.put("Minimum investment",s.getMinimumInvestment());
        m.put("Website",s.getWebsite());m.put("Private",s.isStealth());
        m.put("Market size",s.getMarketSize());m.put("Founded",s.getFoundedYear());
        m.put("Previous funding",s.getPreviousFunding());m.put("Customer statistics",s.getCustomerStatistics());
        m.values().removeIf(Objects::isNull);
        return m;
    }
    static List<String> changes(Map<String,Object> a,Map<String,Object> b){
        Set<String> fields=new LinkedHashSet<>(a.keySet());fields.addAll(b.keySet());
        return fields.stream().filter(k->!Objects.toString(a.get(k),"").equals(Objects.toString(b.get(k),""))).toList();
    }
}
