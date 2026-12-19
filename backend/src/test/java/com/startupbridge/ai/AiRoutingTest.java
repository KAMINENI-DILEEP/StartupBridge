package com.startupbridge.ai;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.jdbc.core.JdbcTemplate;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
class AiRoutingTest {
 @Test void gatesSaveByAdminScopeExactSelectionAndPassedProbe(){
  var persisted=new HashMap<String,AiRouting.Selection>();
  var db=new JdbcTemplate(){
   @Override public List<Map<String,Object>> queryForList(String sql,Object... args){var s=persisted.get(String.valueOf(args[0]));return s==null?List.of():List.of(Map.of("primary_provider",s.primary(),"fallback_provider",s.fallback()));}
   @Override public int update(String sql,Object... args){persisted.put(String.valueOf(args[0]),new AiRouting.Selection(String.valueOf(args[1]),String.valueOf(args[2])));return 1;}
  };
  var env=new MockEnvironment().withProperty("ai.api-key","secret").withProperty("ai.model","fixture").withProperty("OLLAMA_MODEL","fixture");
  var service=new AiRouting(env,db);var choice=service.selection("Gemini","Ollama");
  assertThrows(IllegalArgumentException.class,()->service.save(1,"validation",choice));
  service.test(1,"validation",choice,r->"failed");assertThrows(IllegalArgumentException.class,()->service.save(1,"validation",choice));
  service.test(1,"validation",choice,r->null);assertThrows(IllegalArgumentException.class,()->service.save(2,"validation",choice));
  assertThrows(IllegalArgumentException.class,()->service.save(1,"general",choice));
  service.save(1,"validation",choice);assertEquals(choice,service.saved("validation"));assertNull(service.saved("general"));
  assertFalse(service.view("validation").toString().contains("secret"));
  assertThrows(IllegalArgumentException.class,()->service.save(1,"validation",choice));
 }
}
