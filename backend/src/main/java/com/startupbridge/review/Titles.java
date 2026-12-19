package com.startupbridge.review;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import static com.startupbridge.review.Evolution.*;
public class Titles {
 public static String key(String s){
  return java.text.Normalizer.normalize(s,java.text.Normalizer.Form.NFKC).toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]","");
 }
 public static String status(JdbcTemplate db,String name,long project,long uid,boolean lock){
  String key=key(name);check(!key.isBlank(),"Enter a title containing letters or numbers.");
  if(lock)db.queryForObject("select id from sb_title_lock where id=1 for update",Integer.class);
  boolean similar=false;
  for(var row:db.queryForList("select id,founder_id title_owner,name from startups union all select -id,owner_id,title from campus_idea where sid is null")){
   if(Campus.num(row.get("id"))==project&&Campus.num(row.get("title_owner"))==uid)continue;
   String k=key(row.get("name").toString());
   if(k.equals(key)){check(!lock,"This name already exists. Choose another name.");return "taken";}
   if(Math.min(k.length(),key.length())>=4&&(k.contains(key)||key.contains(k)))similar=true;
  }
  return similar?"similar":"available";
 }
}
