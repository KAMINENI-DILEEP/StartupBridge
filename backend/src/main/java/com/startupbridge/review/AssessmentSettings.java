package com.startupbridge.review;
import java.util.*;
import org.springframework.stereotype.Component;
import org.springframework.jdbc.core.JdbcTemplate;
import static com.startupbridge.review.Evolution.*;
@Component
class AssessmentSettings {
 final JdbcTemplate db;
 static final List<String> KEYS=List.of("daily","cooldown","window","official","overall","originality","problem","technical","customer","business","parallel","rpm","rpd","queue","retries","retryDelay","timeout","demoEnabled","officialEnabled");
 static final int[] DEFAULTS={5,180,24,3,80,15,15,15,15,15,5,12,450,100,3,30,120,1,1};
 static final int[] MAX={100,86400,168,100,100,20,20,20,20,20,5,12,450,100,3,300,180,1,1};
 AssessmentSettings(JdbcTemplate db){this.db=db;}
 static Map<String,Integer> defaults(){var m=new LinkedHashMap<String,Integer>();for(int i=0;i<KEYS.size();i++)m.put(KEYS.get(i),DEFAULTS[i]);return m;}
 Map<String,Integer> get(){var m=defaults();for(var r:db.queryForList("select setting_key,setting_value from sb_assessment_setting"))if(m.containsKey(r.get("setting_key")))m.put(r.get("setting_key").toString(),((Number)r.get("setting_value")).intValue());return m;}
 int n(String k){return get().get(k);}
 void save(Map<String,Integer> values,long admin){var old=get();for(var e:values.entrySet()){int i=KEYS.indexOf(e.getKey());check(i>=0&&e.getValue()!=null&&e.getValue()>=((i>=17||i==1||i==14)?0:1)&&e.getValue()<=MAX[i],"Invalid setting: "+e.getKey());}for(var e:values.entrySet()){if(Objects.equals(old.get(e.getKey()),e.getValue()))continue;db.update("insert into sb_assessment_setting(setting_key,setting_value) values(?,?) on duplicate key update setting_value=values(setting_value)",e.getKey(),e.getValue());db.update("insert into sb_assessment_setting_audit(admin_id,setting_key,old_value,new_value) values(?,?,?,?)",admin,e.getKey(),old.get(e.getKey()),e.getValue());}}
 boolean qualifies(Map<String,Object> r){return qualifies(r,get());}
 static boolean qualifies(Map<String,Object> r,Map<String,Integer> s){return ValidationRelevance.passed(r)&&scoreQualifies(r,s);}
 static boolean scoreQualifies(Map<String,Object> r,Map<String,Integer> s){if(!(r.get("total") instanceof Number n)||n.intValue()<s.get("overall")||Boolean.TRUE.equals(r.get("flagged"))||!(r.get("parts") instanceof List<?> parts)||parts.size()!=5)return false;for(int i=0;i<5;i++){if(!(parts.get(i) instanceof Map<?,?> p)||!(p.get("score") instanceof Number score)||score.intValue()<s.get(KEYS.get(5+i))||Set.of("synthetic","invented","missing").contains(String.valueOf(p.get("evidenceType"))))return false;}return true;}
 Map<String,Object> demoStatus(long uid){
  var s=get();
  long used=db.queryForObject("select count(*) from sb_practice where author=? and created>timestampadd(hour,?,current_timestamp)",Long.class,uid,-s.get("window"));
  long cooldown=db.queryForObject("select coalesce(greatest(0,timestampdiff(second,current_timestamp,timestampadd(second,?,max(created)))),0) from sb_practice where author=?",Long.class,s.get("cooldown"),uid);
  long reset=db.queryForObject("select coalesce(greatest(0,timestampdiff(second,current_timestamp,timestampadd(hour,?,min(created)))),0) from sb_practice where author=? and created>timestampadd(hour,?,current_timestamp)",Long.class,s.get("window"),uid,-s.get("window"));
  return Map.of("used",used,"remaining",Math.max(0,s.get("daily")-used),"limit",s.get("daily"),"cooldownSeconds",cooldown,"resetSeconds",reset,"enabled",s.get("demoEnabled")==1);
 }
 void checkDemo(long uid){var s=get();check(s.get("demoEnabled")==1,"Demo assessments are paused.");long count=db.queryForObject("select count(*) from sb_practice where author=? and created>timestampadd(hour,?,current_timestamp)",Long.class,uid,-s.get("window"));check(count<s.get("daily"),"Daily demo limit reached.");check(db.queryForObject("select count(*) from sb_practice where author=? and created>timestampadd(second,?,current_timestamp)",Long.class,uid,-s.get("cooldown"))==0,"Demo cooldown active. Try again after the configured interval.");}
}
