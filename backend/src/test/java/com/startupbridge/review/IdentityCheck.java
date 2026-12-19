package com.startupbridge.review;
import com.startupbridge.entity.*;
import com.startupbridge.service.*;
import com.startupbridge.repository.*;
import java.util.*;
import java.security.Principal;
import java.lang.reflect.Proxy;
import org.springframework.jdbc.core.*;
import org.springframework.jdbc.datasource.*;
import org.springframework.transaction.support.*;
import org.springframework.web.multipart.MultipartFile;
import java.io.*;
import java.awt.image.BufferedImage;
import javax.imageio.ImageIO;

public class IdentityCheck{
 static User user(long id,Role role)throws Exception{
    User u=new User();var f=User.class.getDeclaredField("id");f.setAccessible(true);f.set(u,id);
    u.setRole(role);u.setName("Test Student");u.setAccountStatus("ACTIVE");return u;
 }
 static MultipartFile file(int color)throws Exception{
    var x=new BufferedImage(100,100,BufferedImage.TYPE_INT_RGB);
    var g=x.createGraphics();g.setColor(new java.awt.Color(color));g.fillRect(0,0,100,100);g.dispose();
    var bytes=new ByteArrayOutputStream();ImageIO.write(x,"png",bytes);
    return (MultipartFile)Proxy.newProxyInstance(IdentityCheck.class.getClassLoader(),new Class[]{MultipartFile.class},
      (o,m,a)->switch(m.getName()){case "getInputStream"-> new ByteArrayInputStream(bytes.toByteArray());case "isEmpty"->false;default->(long)bytes.size();});
 }
 public static void main(String[] args)throws Exception{
  var ds=new DriverManagerDataSource("jdbc:h2:mem:ids;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa","");
  run(new JdbcTemplate(ds),new TransactionTemplate(new DataSourceTransactionManager(ds)));
 }
 static void run(JdbcTemplate db,TransactionTemplate transaction)throws Exception{
  db.execute("create table users(id bigint primary key)");db.execute("insert into users values(1),(2),(3)");
  for(String s:new org.springframework.core.io.ClassPathResource("evolution.sql").getContentAsString(java.nio.charset.StandardCharsets.UTF_8).split(";"))
    if(s.contains("CREATE TABLE IF NOT EXISTS student_identity")||s.contains("CREATE TABLE IF NOT EXISTS campus_profile("))db.execute(s);
  db.execute("create table sb_portrait(uid bigint primary key,photo text)");
  var people=Map.of("a",user(1,Role.STUDENT),"b",user(2,Role.STUDENT),"admin",user(3,Role.ADMIN));
  var users=new UserService(null,null){public User save(User u){return u;} public User byPrincipal(String name){return people.get(name);}};
  var ai=new CardAnalysis(){String result=null;String inspect(byte[] a,byte[] b,String n,String c,String d,String r,int y){return result;}};
  var t=new SupportTicket();t.setTicketNumber("TEST");
  var tickets=(SupportTicketRepository)Proxy.newProxyInstance(IdentityCheck.class.getClassLoader(),new Class[]{SupportTicketRepository.class},(o,m,a)->Optional.of(t));
  var support=new SupportTicketService(null,null,null){
    public SupportTicket createUserTicket(User u,String a,String b,String c,String d){return t;}
    public SupportMessage addAdminReply(SupportTicket t,User u,String m){return null;}
    public SupportTicket changeStatus(SupportTicket t,String s,User u){return t;}
  };
  var service=new StudentIdentity(db,users,support,tickets,ai,transaction);
  var front=file(0);var back=file(0xffffff);Principal a=()->"a",b=()->"b",admin=()->"admin";
  var gate=new com.startupbridge.config.StudentGate(users,db);
  var session=(jakarta.servlet.http.HttpSession)Proxy.newProxyInstance(IdentityCheck.class.getClassLoader(),new Class[]{jakarta.servlet.http.HttpSession.class},(o,m,x)->users.byPrincipal("a").getId());
  var request=(jakarta.servlet.http.HttpServletRequest)Proxy.newProxyInstance(IdentityCheck.class.getClassLoader(),new Class[]{jakarta.servlet.http.HttpServletRequest.class},(o,m,x)->m.getName().equals("getUserPrincipal")?a:m.getName().equals("getSession")?session:"GET");
  var response=(jakarta.servlet.http.HttpServletResponse)Proxy.newProxyInstance(IdentityCheck.class.getClassLoader(),new Class[]{jakarta.servlet.http.HttpServletResponse.class},(o,m,x)->m.getName().equals("getWriter")?new PrintWriter(new StringWriter()):null);
  assert !gate.preHandle(request,response,null);
  var card=Evolution.JSON.createObjectNode().put("name","Test Student").put("roll","23-cs-01");
  for(String k:"readable distinctSidesSameCard studentID photoPresent noTamperingDetected currentlyValid collegeMatch departmentMatch graduationYearMatch".split(" "))card.put(k,true);
  assert CardAnalysis.evaluate(card,"Test Student","23CS01").isEmpty();
  card.remove("distinctSidesSameCard");
  assert CardAnalysis.evaluate(card,"Test Student","23CS01",false).isEmpty();
  assert CardAnalysis.evaluate(card,"Test Student","23CS01")==null;
  card.put("distinctSidesSameCard",true);
  assert !CardAnalysis.evaluate(card,"Test Student","23CS02").isEmpty();
  assert CardAnalysis.evaluate(card.put("currentlyValid",false),"Test Student","23CS01").contains("validity");
  card.remove("studentID");assert CardAnalysis.evaluate(card,"Test Student","23CS01")==null;
  assert CardAnalysis.sameName("K. Dileep","Kamineni Dileep");
  assert CardAnalysis.sameName("Dileep K","Kamineni Dileep");
  assert !CardAnalysis.sameName("K D","Kamineni Dileep");
  assert !CardAnalysis.sameName("K Dileep","Ravi Dileep");
  assert !CardAnalysis.sameName("Kumar Dileep","Kamineni Dileep");
  assert !CardAnalysis.sameName("K Dileep","Kamineni Dilip");
  assert !CardAnalysis.sameName("Dileep","Kamineni Dileep");
  var input=Evolution.JSON.valueToTree(Map.of("content",Map.of("parts",List.of(
      Map.of("thought",true,"text","skip"),Map.of("text","```json\n{\"name\":\"K Dileep\"}\n```")))));
  assert ai.answer(input).get("name").asText().equals("K Dileep");
  int year=java.time.Year.now().getValue()+1;
  service.submit(a,"SDTN","23CS01","CSE",year,true,front,back);
  assert service.current(1).get("outcome").equals("RETRY");
  ai.result="";service.submit(a,"SDTN","23CS01","CSE",year,true,front,back);
  assert service.current(1).get("outcome").equals("APPROVED");
  assert gate.preHandle(request,response,null);
  service.submit(b,"SDTN","23-cs-01","CSE",year,true,front,back);
  assert service.current(2).get("outcome").equals("REJECTED");
  service.appeal(b,null);
  assert service.current(2).get("outcome").equals("APPEALED");
  try{service.image(a,"TEST","front");throw new AssertionError();}catch(org.springframework.web.server.ResponseStatusException expected){}
  assert service.image(admin,"TEST","front").getBody().length>0;
  try{service.decide(admin,"TEST",Map.of("decision","APPROVED"));throw new AssertionError();}catch(org.springframework.web.server.ResponseStatusException expected){}
  service.decide(admin,"TEST",Map.of("decision","REJECTED","reason","Duplicate"));
  assert db.queryForObject("select count(*) from student_identity where uid=2 and front_image is not null",Integer.class)==0;
  try{service.appeal(b,null);throw new AssertionError();}catch(org.springframework.web.server.ResponseStatusException expected){}
  assert service.approvedStudentImage(admin,1,"front").getBody().length>0;
  try{service.approvedStudentImage(b,1,"front");throw new AssertionError();}catch(org.springframework.web.server.ResponseStatusException expected){}
  service.submit(b,"ABRK","23CS01","CSE",year,true,front,null);
  assert service.current(2).get("outcome").equals("APPROVED");
  System.out.println("Identity checks passed");
 }
}
