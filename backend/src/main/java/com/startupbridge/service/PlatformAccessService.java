package com.startupbridge.service;
import com.startupbridge.entity.*;
import com.startupbridge.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.Map;
@Service
public class PlatformAccessService {
 private final PlatformSettingsRepository settings;
 private final AuditLogRepository audit;
 public PlatformAccessService(PlatformSettingsRepository settings, AuditLogRepository audit){this.settings=settings;this.audit=audit;}
 public PlatformSettings current(){return settings.findById(1L).orElseGet(PlatformSettings::new);}
 public boolean loginAllowed(Role role){return role==Role.ADMIN || current().loginAllowed(role);}
 public boolean registrationAllowed(Role role){return current().registrationAllowed(role);}
 public Map<String,Object> status(){return status(current());}
 private Map<String,Object> status(PlatformSettings s){return Map.of("darkMode",s.darkMode,"login",Map.of("STUDENT",s.studentLogin,"ENTREPRENEUR",s.entrepreneurLogin,"INVESTOR",s.investorLogin),"registration",Map.of("STUDENT",s.studentRegistration,"ENTREPRENEUR",s.entrepreneurRegistration,"INVESTOR",s.investorRegistration));}
 public record Permissions(Boolean student, Boolean entrepreneur, Boolean investor){}
 public record Update(Boolean darkMode, Permissions login, Permissions registration){}
 private static boolean required(Boolean b){if(b==null)throw new IllegalArgumentException("All platform settings are required.");return b;}
 @Transactional public Map<String,Object> update(Update input,User admin){
  if(input==null||input.login()==null||input.registration()==null)throw new IllegalArgumentException("All platform settings are required.");
  PlatformSettings s=current(); Map<String,Object> before=status(s);String previous=summary(s);
  s.darkMode=required(input.darkMode()); s.studentLogin=required(input.login().student());s.entrepreneurLogin=required(input.login().entrepreneur());s.investorLogin=required(input.login().investor());s.studentRegistration=required(input.registration().student());s.entrepreneurRegistration=required(input.registration().entrepreneur());s.investorRegistration=required(input.registration().investor());
  settings.save(s);Map<String,Object> after=status(s);
  if(!before.equals(after)){AuditLog log=new AuditLog();log.setUser(admin);log.setAction("Settings: "+previous+" -> "+summary(s));log.setEntityType("PLATFORM_SETTINGS");log.setEntityId(1L);audit.save(log);}
  return after;
 }
 public java.util.List<Map<String,Object>> history(int page){return audit.findByEntityTypeOrderByCreatedAtDescIdDesc("PLATFORM_SETTINGS",org.springframework.data.domain.PageRequest.of(Math.max(0,page),20)).stream().map(x->Map.<String,Object>of("action",java.util.Objects.toString(x.getAction(),""),"administrator",x.getUser()==null?"Admin":java.util.Objects.toString(x.getUser().getName(),"Admin"),"created",x.getCreatedAt()==null?"":x.getCreatedAt().toString())).toList();}
 private static String summary(PlatformSettings s){return "dark="+s.darkMode+"; login="+roles(s.studentLogin,s.entrepreneurLogin,s.investorLogin)+"; registration="+roles(s.studentRegistration,s.entrepreneurRegistration,s.investorRegistration);}
 private static String roles(boolean student,boolean entrepreneur,boolean investor){return (student?"S":"-")+(entrepreneur?"E":"-")+(investor?"I":"-");}
 @Transactional public int clearAudit(User admin){int count=audit.archiveActiveLog();AuditLog entry=new AuditLog();entry.setUser(admin);entry.setAction("Cleared audit log ("+count+" entries archived)");entry.setEntityType("AUDIT_LOG");audit.save(entry);return count;}
}
