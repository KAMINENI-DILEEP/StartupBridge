package com.startupbridge.review;

import com.startupbridge.ai.GeminiService;
import com.startupbridge.entity.Startup;
import java.util.*;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.jdbc.core.*;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import jakarta.mail.internet.MimeMessage;
import static com.startupbridge.review.OriginalityEngine.*;

/** Offline tests use a mock source catalogue, model and mailbox. No network. */
public class ReviewChecks {
    static void check(boolean b){ if(!b)throw new AssertionError(); }
    public static void main(String[] args)throws Exception{
        check(Titles.key(" CAMPUS-Share ").equals(Titles.key("Campus Share")));
        var image=new java.awt.image.BufferedImage(600,400,java.awt.image.BufferedImage.TYPE_INT_RGB);
        var buffer=new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(image,"png",buffer);
        var mapper=new com.fasterxml.jackson.databind.ObjectMapper();
        check(CardAnalysis.crop(buffer.toByteArray(),mapper.readTree("[100,100,500,300]")).startsWith("data:image/jpeg;base64,"));
        check(CardAnalysis.crop(buffer.toByteArray(),mapper.readTree("[0,0,1000,1000]"))==null);
        for(int score:new int[]{45,79,80,100})for(String decision:List.of("SCORED","CLEARED","REVIEW","MODIFY")){
            var stub=new JdbcTemplate(){
                public List<Map<String,Object>> queryForList(String sql,Object... args){
                    if(sql.contains("campus_idea"))return List.of(Map.of("id",1,"title","A","sector","B","details","C","skills","D"));
                    // No declined or expired approval exists in this legacy-assessment fixture.
                    if(sql.contains("created<=coalesce"))return List.of();
                    return List.of(Map.of("brief",Evolution.encode(List.of("A","B","C","D")),"total",score,"decision",decision,"id",2));
                }
            };
            check(new Campus(stub,null,null,null,null).eligibility(1,false).get("eligible").equals(score>=80&&Set.of("SCORED","CLEARED").contains(decision)));
        }
        for(int n=-1;n<=101;n++){
            String expected=n<0||n>100?"REVIEW":n<31?"APPROVED":n<51?"REVIEW":n<76?"MODIFY":"REJECTED";
            check(expected.equals(route(n)));
        }
        campus();
        var t=tokens("electric vehicle solar charger");
        check(cosine(t,t)==100 && cosine(t,tokens("water and food"))==0);
        Startup s=new Startup();s.setName("Example");s.setProblem("cash reconciliation");s.setSolution("instant payments");
        var a=Evolution.snapshot(s);check(a.equals(Evolution.decode(Evolution.encode(a))));
        s.setSolution("updated payments");check(Evolution.changes(a,Evolution.snapshot(s)).equals(List.of("Solution")));
        var report=new LinkedHashMap<String,Object>();
        report.put("score",86);report.put("summary","Private text");
        report.put("sources",List.of(Map.of("kind","Internal","score",86,"title","Secret case"),Map.of("kind","Web","score",51,"title","Reference")));
        ReviewService.sanitize(report);
        check(!Evolution.encode(report).contains("Secret case"));
        report.put("guidance","Give concrete examples. ".repeat(240));
        byte[] pdf=ReportDelivery.pdf("Sample",2,"REJECTED","Please explain differences",report);
        try(var doc=PDDocument.load(pdf)){
            var text=new PDFTextStripper().getText(doc);
            check(doc.getNumberOfPages()>1&&text.contains("86%")&&text.contains("Reference")&&!text.contains("Private text"));
        }
        compare();
        for(String v:List.of("APPROVED","MODIFY","REJECTED"))mail(v);
        System.out.println("Review checks passed");
    }
    static void compare(){
        class Model extends GeminiService {
            Model(){super(null);}
            int score;
            boolean complete=true;
            public boolean isAvailable(){return true;}
            public String ask(String system,String input,long limit){
                if(!complete)return "{}";
                return Evolution.encode(Map.of("confident",true,"guidance","Feedback","differences","Difference",
                    "matches",List.of(Map.of("index",0,"score",score,"reason","Product overlap"),
                    Map.of("index",1,"score",0,"reason","Research overlap"))));
            }
        }
        var model=new Model();
        var db=new JdbcTemplate(){public void query(String q,RowCallbackHandler handler,Object... args){}};
        var engine=new OriginalityEngine(db,model,"","offline"){
            List<Map<String,Object>> market(String q){return List.of(Map.of("kind","Web","title","Website"));}
            List<Map<String,Object>> papers(String q){return List.of(Map.of("kind","Paper","title","Paper"));}
        };
        Map<String,Object> input=Map.of("Solution","Solar charging stations route power across rural medical centres using shared lithium batteries and live load monitoring");
        for(int score:new int[]{0,10,25,30,31,50,51,75,76,100}){
            model.score=score;
            var result=engine.analyze(1,input,Map.of(),"");
            check(result.get("verdict").equals(route(score))&&result.get("score").equals(score));
        }
        model.score=10;
        var warned=engine.analyze(1,Map.of("PDF warning",true),Map.of(),"");
        check(warned.get("verdict").equals("REVIEW") && !((List<?>)warned.get("warnings")).isEmpty());
        model.complete=false;
        check(engine.analyze(1,input,Map.of(),"").get("verdict").equals("REVIEW"));
    }
    static void campus()throws Exception{
        var evidence=Collections.nCopies(5,"Results");
        var coached=new ArrayList<Map<String,Object>>();
        for(String label:Campus.RUBRIC){
            var data=new LinkedHashMap<String,Object>();data.put("name",label);data.put("evidenceType","observed");
            data.put("score",1); // An inconsistent AI aggregate is ignored, never persisted.
            data.put("marks",List.of(5,4,4,4).stream().map(n->Map.of("points",n)).toList());
            coached.add(data);
        }
        String reply=Evolution.encode(Map.of("parts",coached,"flagged",false,"total",1));
        var r=Campus.evaluate(reply,false,evidence);
        check(r.get("summary").toString().contains("17/20"));
        check(r.get("total").equals(85)&&r.get("level").equals("Threshold reached")&&r.get("flagged").equals(false));
        check(Campus.evaluate(reply,true,evidence).get("flagged").equals(true));
        var missing=Campus.evaluate(reply,false,List.of("a","b","c","d",""));
        check(missing.get("total").equals(68)&&Boolean.TRUE.equals(missing.get("flagged")));
        try{Campus.evaluate(reply.replace("\"points\":4","\"points\":6"),false,evidence);throw new AssertionError();}catch(IllegalArgumentException ok){}
        check(fallback("crop yield predictor",List.of(Map.of("title","crop yield predictor")))==100);
        check(Campus.plainStep("1. 1. Run the test").equals("Run the test"));
        check(Campus.plainStep("Step 2: Export logs").equals("Export logs"));
        check(Campus.plainStep("50 students").equals("50 students"));
        for(boolean investor:List.of(true,false)){
            var pdf=Campus.pdf(Map.of("id",1,"created","now","decision","SCORED","challenge","Private challenge","outcome",Evolution.encode(r)),investor);
            try(var doc=PDDocument.load(pdf)){
                var content=new PDFTextStripper().getText(doc);
                check(content.contains("Private challenge")!=investor);
                check(content.contains("85/100")&&content.contains("Evidence quality")!=investor);
            }
        }
        coached.getFirst().put("evidenceType","synthetic");
        var actual=Campus.evaluate(Evolution.encode(Map.of("parts",coached,"flagged",false)),false,evidence);
        check(actual.get("total").equals(77)&&Boolean.TRUE.equals(actual.get("flagged")));
        var demo=Campus.evaluate(Evolution.encode(Map.of("parts",coached,"flagged",false)),false,evidence,ReadinessScoring.Mode.DEMO);
        check(demo.get("total").equals(77)&&Boolean.TRUE.equals(demo.get("demo"))&&Boolean.TRUE.equals(demo.get("flagged")));
        try(var doc=PDDocument.load(Campus.pdf(Map.of("id",1,"created","today","decision","DEMO ONLY","outcome",Evolution.encode(demo)),false))){
            String body=new PDFTextStripper().getText(doc);
            check(body.contains("DEMO")&&body.contains("Not for approval")&&body.contains("77/100"));
        }
        coached.getFirst().remove("evidenceType");
        try{Campus.evaluate(Evolution.encode(Map.of("parts",coached,"flagged",false)),false,evidence);throw new AssertionError();}
        catch(IllegalArgumentException expected){}
        var startup=new Startup();startup.setName("A");
        String brief=Campus.brief(startup);
        var db=new JdbcTemplate(){
            public List<Map<String,Object>> queryForList(String sql,Object...args){
                return List.of(Map.of("brief",brief,"decision","SCORED","total",90));
            }
        };
        check(Campus.ready(db,startup));startup.setName("Changed");check(!Campus.ready(db,startup));
        demoIsolation();
    }
    static void demoIsolation()throws Exception{
        var writes=new ArrayList<String>();
        var parts=new ArrayList<Map<String,Object>>();for(String category:Campus.RUBRIC)parts.add(Map.of("name",category,"marks",List.of(5,5,5,5),"reasons",List.of("Relevant","Clear","Synthetic","Synthetic"),"next","Collect actual results","concern",true,"evidenceType","synthetic"));
        var payload=Map.of("parts",parts);
        var db=new JdbcTemplate(){
            @Override public int update(String sql,Object...args){writes.add(sql);return 1;}
            @Override public <T> T queryForObject(String sql,Class<T> type){return type.cast(1L);}
            @Override public <T> List<T> queryForList(String sql,Class<T> type,Object...args){return List.of();}
            @Override public List<Map<String,Object>> queryForList(String sql,Object...args){
                if(sql.contains("from campus_idea"))return List.of(Map.of("id",1,"title","Demo","sector","EdTech","details","Test","skills","Java"));
                if(sql.contains("from campus_test")||sql.contains("from sb_practice"))return List.of();
                throw new AssertionError("Unexpected query: "+sql);
            }
        };
        var campus=new Campus(db,null,null,null,null){
            @Override com.startupbridge.entity.User me(java.security.Principal p){
                var u=new com.startupbridge.entity.User(){@Override public Long getId(){return 7L;}};u.setName("Demo student");return u;
            }
            @Override String project(com.startupbridge.entity.User u,long id,boolean writing){return "Demo project";}
            @Override boolean has(String sql,Object...args){return sql.contains("campus_plan");}
            @Override String ask(String instruction,String data){check(instruction.contains("BOTH DEMO AND OFFICIAL VALIDATION"));return Evolution.encode(payload);}
        };
        campus.validationAi=new ValidationAi(Validation54ContractTest.routes(),(route,prompt,data,images,timeout,visual)->Evolution.encode(payload));
        campus.tx=new org.springframework.transaction.support.TransactionTemplate(){@Override public void executeWithoutResult(java.util.function.Consumer<org.springframework.transaction.TransactionStatus> action){action.accept(null);}};
        var body=new HashMap<String,String>();body.put("mode","demo");body.put("plan","Saved plan");
        for(String category:Campus.RUBRIC)body.put(category,"Disclosed synthetic practice data satisfying the saved target.");
        var result=(Map<?,?>)campus.evaluateProject(()->"demo",-1,body);
        check(result.get("total").equals(50));
        check(writes.stream().anyMatch(q->q.contains("insert into sb_practice("))&&writes.stream().anyMatch(q->q.contains("insert into sb_practice_snapshot"))&&writes.stream().noneMatch(q->q.contains("insert into campus_test")));
        check(Boolean.FALSE.equals(campus.eligibility(7,false).get("eligible")));
        var startup=new Startup();startup.setName("Demo");check(!Campus.ready(db,startup));
    }
    static void mail(String decision)throws Exception{
        var db=new JdbcTemplate(){
            boolean sent;
            public int update(String q){return 1;}
            public int update(String q,Object...args){if(Arrays.asList(args).contains("SENT"))sent=true;return 1;}
            public List<Map<String,Object>> queryForList(String sql){
                return List.of(Map.of("id",1,"name","Sam","email","owner@example.org","snapshot","{\"Name\":\"Pilot\"}",
                    "revision",1,"verdict",decision,"reason","Review requested","report","{}"));
            }
        };
        var mail=new JavaMailSenderImpl(){
            MimeMessage captured;
            public void send(MimeMessage message){captured=message;}
        };
        var delivery=new ReportDelivery(db,mail,"admin@example.org",true);
        delivery.start();delivery.send();
        check(db.sent && mail.captured.getAllRecipients()[0].toString().equals("owner@example.org"));
        mail.captured.saveChanges();
        var bytes=new java.io.ByteArrayOutputStream();mail.captured.writeTo(bytes);
        check(bytes.toString().contains("Originality-report.pdf")!=decision.equals("APPROVED"));
        check(mail.captured.getSubject().contains("Congratulations")==decision.equals("APPROVED"));
    }
}
