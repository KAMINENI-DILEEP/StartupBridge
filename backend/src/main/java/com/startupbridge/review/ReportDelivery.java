package com.startupbridge.review;

import java.io.*;
import java.util.*;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import java.awt.Color;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.*;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.stereotype.Service;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import static com.startupbridge.review.Evolution.*;

@Service
@org.springframework.context.annotation.Lazy(false)
public class ReportDelivery {
    private final JdbcTemplate db;
    private final JavaMailSender mail;
    private final String from;
    private final boolean enabled;
    private volatile boolean ready;
    public ReportDelivery(JdbcTemplate db,JavaMailSender mail,@Value("${startupbridge.mail.from:}") String from,
                           @Value("${startupbridge.mail.enabled:false}") boolean enabled) {
        this.db=db;this.mail=mail;this.from=from;this.enabled=enabled;
    }
    @EventListener(ApplicationReadyEvent.class) public void start(){ready=true;}
    @Scheduled(fixedDelay=2000,initialDelay=3000)
    public void send(){
        if(!ready)return;
        db.update("""
            update sb_decisions d join sb_reviews r on r.id=d.rid join startups s on s.id=r.sid
            left join sb_reviews newer on newer.sid=r.sid and newer.revision>r.revision
            set d.delivery='SUPERSEDED' where d.delivery='QUEUED' and (newer.id is not null or s.status<>d.verdict)
            """);
        db.update("update sb_decisions set delivery='UNKNOWN' where delivery='SENDING' and touched<now()-interval 10 minute");
        var rows=db.queryForList("""
            select d.*,r.revision,r.snapshot,u.email,u.name from sb_decisions d join sb_reviews r on r.id=d.rid
            join startups s on s.id=r.sid join users u on u.id=s.founder_id where d.delivery='QUEUED' order by d.id limit 4
            """);
        for(var row:rows){
            Object id=row.get("id");
            if(db.update("update sb_decisions set delivery='SENDING',touched=now() where id=? and delivery='QUEUED'",id)!=1) continue;
            String outcome="DISABLED";
            if(enabled&&!from.isBlank())try{
                var msg=mail.createMimeMessage();
                var h=new MimeMessageHelper(msg,true,"UTF-8");
                String title=clip(decode(row.get("snapshot")).get("Name"),180);
                String verdict=row.get("verdict").toString();
                h.setFrom(from);h.setTo(row.get("email").toString());
                String greeting="Hello "+row.get("name")+",\n\n";
                if("APPROVED".equals(verdict)){
                    h.setSubject("Congratulations! Your startup was approved");
                    message(h,greeting+"Congratulations! "+title+" has been accepted on StartupBridge and is now visible to investors.\n\nStartupBridge");
                }else{
                    boolean change="MODIFY".equals(verdict);
                    h.setSubject(change?"StartupBridge | Changes requested":"StartupBridge | Submission rejected");
                    message(h,greeting+title+(change?" needs changes before approval.":" was rejected.")+"\n\n"+row.get("reason")+
                        (change?"\n\nPlease edit and resubmit from My startup.":"\n\nYou can appeal this decision or edit and resubmit from My startup.")+"\n\nStartupBridge");
                    var report=decode(row.get("report"));ReviewService.sanitize(report);
                    h.addAttachment("Originality-report.pdf",new ByteArrayResource(pdf(title,row.get("revision"),verdict,row.get("reason"),report)));
                }
                mail.send(msg);outcome="SENT";
            }catch(Exception e){
                outcome="FAILED";
                org.slf4j.LoggerFactory.getLogger(ReportDelivery.class).warn(
                    "Decision email {} failed ({}). Check SMTP credentials and verified sender, then retry in Originality review.",
                    id,e.getClass().getSimpleName());
            }
            db.update("update sb_decisions set delivery=?,touched=now() where id=?",outcome,id);
        }
    }
    static byte[] pdf(String title,Object version,Object status,Object reason,Map<String,Object> r)throws IOException{
        var lines=new ArrayList<String>();
        lines.add(title+"   /   Version "+version+"   /   "+status);
        lines.add((Boolean.TRUE.equals(r.get("limited"))?"Limited text estimate: ":"Estimated similarity: ")+(r.get("score")==null?"Inconclusive":r.get("score")+"%"));
        lines.add("Similarity measures overlap with the reviewed sources. It does not establish copying.");
        lines.add("Decision notes: "+Objects.toString(reason,"Awaiting decision"));
        for(String label:List.of("summary","differences","changes","guidance","warnings","compared"))
            if(r.get(label)!=null&&!List.of().equals(r.get(label))&&!r.get(label).toString().isBlank())
                lines.add(label.toUpperCase(Locale.ROOT)+": "+r.get(label));
        lines.add("REFERENCE MATERIAL");
        if(r.get("sources") instanceof List<?> list)for(Object item:list){
            var ref=(Map<?,?>)item;
            lines.add(ref.get("kind")+" / "+ref.get("title")+(ref.get("score")==null?"":" / "+ref.get("score")+"%"));
            if(ref.get("reason")!=null)lines.add(ref.get("reason").toString());
            if(ref.get("url")!=null)lines.add(ref.get("url").toString());
        }
        return document(lines,"Originality report");
    }
    @Scheduled(fixedDelay=5000,initialDelay=5000)
    public void campusDelivery(){
        if(!ready)return;
        for(var row:db.queryForList("select m.*,u.email from campus_mail m join users u on u.id=m.uid where m.delivery='QUEUED' order by m.id limit 8")){
            Object id=row.get("id");
            if(db.update("update campus_mail set delivery='SENDING' where id=? and delivery='QUEUED'",id)!=1)continue;
            String status="DISABLED";
            if(enabled&&!from.isBlank())try{
                var msg=mail.createMimeMessage();var h=new MimeMessageHelper(msg,true,"UTF-8");
                h.setFrom(from);h.setTo(row.get("email").toString());h.setSubject("StartupBridge | Project update");message(h,row.get("body").toString());
                if(row.get("test_id")!=null)h.addAttachment("Readiness.pdf",new ByteArrayResource(Campus.pdf(db.queryForMap("select * from campus_test where id=?",row.get("test_id")),false)));
                mail.send(msg);status="SENT";
            }catch(Exception e){status="FAILED";}
            db.update("update campus_mail set delivery=? where id=?",status,id);
        }
    }
    public static void message(MimeMessageHelper h,String body)throws jakarta.mail.MessagingException{
        String safe=org.springframework.web.util.HtmlUtils.htmlEscape(body).replace("\n","<br>");
        h.setText(body,"<div style='padding:30px;background:#F6F3EB;color:#333A42;font:16px/1.6 Arial,sans-serif'><div style='max-width:600px;margin:auto;background:#FFFFFF;border:1px solid #DCE8E2;border-radius:16px;padding:28px'><strong style='color:#9F772A'>StartupBridge</strong><h2 style='color:#091510'>"+org.springframework.web.util.HtmlUtils.htmlEscape(h.getMimeMessage().getSubject())+"</h2><p>"+safe+"</p></div></div>");
    }
    private record Line(String text,boolean emphasis,int spacing){}
    private static final Color INK=new Color(41,45,50),RED=new Color(159,119,42),MUTED=new Color(51,58,66);
    private static void text(org.apache.pdfbox.pdmodel.font.PDFont regular,org.apache.pdfbox.pdmodel.font.PDFont heavy,PDPageContentStream stream,String value,float x,float y,int size,boolean bold,Color color)throws IOException{
        stream.beginText();
        stream.setNonStrokingColor(color);
        stream.setFont(bold?heavy:regular,size);
        stream.newLineAtOffset(x,y);stream.showText(value);stream.endText();
    }
    private static String printable(String value){
        return value.replace("₹","INR ").replace('–','-').replace('—','-').replace('’','\'')
            .replace('‘','\'').replace('“','"').replace('”','"').replace("…","...")
            .replaceAll("\\s+"," ").replaceAll("[^ -~\\u00c0-\\u00ff]","?").trim();
    }
    static byte[] document(List<String> lines,String heading)throws IOException{
        try(var doc=new PDDocument();var bytes=new ByteArrayOutputStream()){
        var dir=new java.io.File(System.getenv().getOrDefault("SB_FONT_DIR","C:/Windows/Fonts"));
        var normal=new java.io.File(dir,"times.ttf");var strong=new java.io.File(dir,"timesbd.ttf");
        boolean embed=normal.isFile()&&strong.isFile();
        org.apache.pdfbox.pdmodel.font.PDFont regular=embed?org.apache.pdfbox.pdmodel.font.PDType0Font.load(doc,normal):PDType1Font.TIMES_ROMAN;
        org.apache.pdfbox.pdmodel.font.PDFont heavy=embed?org.apache.pdfbox.pdmodel.font.PDType0Font.load(doc,strong):PDType1Font.TIMES_BOLD;
        var pages=new ArrayList<List<Line>>();
        List<Line> page=new ArrayList<>();pages.add(page);
        int remaining=640;
        for(int j=0;j<lines.size();j++){
            String s=printable(lines.get(j));
            boolean emphasis=j<2||s.endsWith("/20")||s.equals("REFERENCE MATERIAL")||s.equals("Improvement roadmap")||s.equals("AI assessment")||s.equals("Administrator decision");
            var font=emphasis?heavy:regular;
            boolean first=true;
            while(!s.isEmpty()){
                int end=Math.min(s.length(),110);
                while(end>1&&font.getStringWidth(s.substring(0,end))*(emphasis?13f:12f)>451000)end--;
                if(end<s.length()&&s.lastIndexOf(' ',end)>end/2)end=s.lastIndexOf(' ',end);
                int space=first?26:18;
                if(remaining<space+(first&&emphasis?35:0)){
                    page=new ArrayList<>();pages.add(page);remaining=640;
                }
                page.add(new Line(s.substring(0,end),emphasis,space));
                remaining-=space;first=false;s=s.substring(end).stripLeading();
            }
        }
        {
            doc.getDocumentInformation().setTitle("StartupBridge | "+heading);
            org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject mark=null;
            try(var logo=ReportDelivery.class.getResourceAsStream("/brand.png")){
                if(logo!=null)mark=org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject.createFromByteArray(doc,logo.readAllBytes(),"brand");
            }
            for(int i=0;i<pages.size();i++){
                var sheet=new PDPage(PDRectangle.A4);doc.addPage(sheet);
                try(var stream=new PDPageContentStream(doc,sheet)){
                    if(heading.startsWith("DEMO"))text(regular,heavy,stream,"DEMO",153,381,84,true,new Color(243,239,226));
                    stream.setNonStrokingColor(RED);stream.addRect(0,835,596,7);stream.fill();
                    if(mark!=null){stream.saveGraphicsState();stream.addRect(72,774,30,28);stream.clip();stream.drawImage(mark,57.92f,763.22f,60,40);stream.restoreGraphicsState();}
                    text(regular,heavy,stream,"STARTUPBRIDGE",104,784,11,true,RED);
                    text(regular,heavy,stream,heading,72,748,23,true,INK);
                    stream.setStrokingColor(new Color(220,232,226));
                    stream.moveTo(48,728);stream.lineTo(547,728);stream.stroke();
                    float y=723;
                    for(Line line:pages.get(i)){
                        y-=line.spacing();
                        text(regular,heavy,stream,line.text(),72,y,line.emphasis()?13:12,line.emphasis(),line.emphasis()?INK:MUTED);
                    }
                    stream.moveTo(72,61);stream.lineTo(523,61);stream.stroke();
                    text(regular,heavy,stream,"StartupBridge  /  "+heading,72,41,9,true,MUTED);
                    text(regular,heavy,stream,"Page "+(i+1)+" of "+pages.size(),451,41,9,false,MUTED);
                }
            }
            doc.save(bytes);return bytes.toByteArray();}
        }
    }
}
