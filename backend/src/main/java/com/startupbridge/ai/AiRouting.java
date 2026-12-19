package com.startupbridge.ai;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;
import java.net.URI;
import org.springframework.stereotype.Component;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;

/** Server-side environment inventory; only provider identifiers persist. Never serialize Route. */
@Component
public class AiRouting {
    public record Route(String provider,String key,String base,String model,long timeout){@Override public String toString(){return provider+" (configured)";}}
    public record Selection(String primary,String fallback){}
    private record Tested(Selection selection,long expires){}
    private final Environment env;private final JdbcTemplate db;
    private final Map<String,Tested> tests=new ConcurrentHashMap<>();
    private final Map<String,long[]> metrics=new ConcurrentHashMap<>();
    public AiRouting(Environment env,JdbcTemplate db){this.env=env;this.db=db;}
    private String get(String k,String fallback){return env.getProperty(k,fallback);}
    static String provider(String p){if(p==null||!Set.of("Gemini","OpenAI","Ollama","Disabled").contains(p))throw new IllegalArgumentException("Invalid provider");return p;}
    private String prefer(String k,String fallback){String v=get(k,"");return v.isBlank()?fallback:v;}
    public Route route(String service,String name){
        boolean validation="validation".equals(service);String prefix=validation?"VALIDATION_":"GENERAL_";long timeout=validation?120000:Long.parseLong(get("ai.timeout-ms","30000"));
        return switch(provider(name)){
            case "Gemini" -> {
                String key=prefer(prefix+"GEMINI_API_KEY",get("ai.api-key",""));
                String model=prefer(prefix+"GEMINI_MODEL",get("ai.model",""));
                String base=get("ai.base-url","https://generativelanguage.googleapis.com/v1beta/openai").replaceAll("/+$","");
                yield key.isBlank()||model.isBlank()||!base.equals("https://generativelanguage.googleapis.com/v1beta/openai")?null:new Route(name,key,base,model,timeout);
            }
            case "OpenAI" -> {
                String key=prefer(prefix+"OPENAI_API_KEY",get("OPENAI_API_KEY",""));String model=prefer(prefix+"OPENAI_MODEL",get("OPENAI_MODEL","gpt-5.4-mini"));
                yield key.isBlank()||model.isBlank()?null:new Route(name,key,"https://api.openai.com/v1",model,timeout);
            }
            case "Ollama" -> {
                String model=prefer(prefix+"OLLAMA_MODEL",get("OLLAMA_MODEL","gpt-oss:20b"));
                String url=prefer(prefix+"OLLAMA_URL",get("OLLAMA_URL","http://127.0.0.1:11434/api/chat"));
                try{URI u=URI.create(url);String host=u.getHost();if(!"http".equals(u.getScheme())||host==null||!Set.of("localhost","127.0.0.1","[::1]","::1").contains(host.toLowerCase(Locale.ROOT))||!"/api/chat".equals(u.getPath())||u.getRawUserInfo()!=null||u.getRawQuery()!=null||u.getRawFragment()!=null||model.isBlank())yield null;yield new Route(name,"ollama","http://"+u.getRawAuthority()+"/v1",model,Math.max(timeout,120000));}catch(Exception ex){yield null;}
            }
            default -> null;
        };
    }
    public Selection saved(String service){
        var rows=db.queryForList("select primary_provider,fallback_provider from sb_ai_routing where service_name=?",service);
        return rows.isEmpty()?null:new Selection(rows.getFirst().get("primary_provider").toString(),rows.getFirst().get("fallback_provider").toString());
    }
    public Selection current(String service){
        Selection s=saved(service);if(s!=null)return s;
        String p="general".equals(service)?"Gemini":get("validation.ai-provider","openai");
        p=switch(p.toLowerCase(Locale.ROOT)){case "gemini"->"Gemini";case "ollama"->"Ollama";default->"OpenAI";};
        return new Selection(p,"Disabled");
    }
    public List<Route> routes(String service,Selection selection){
        var list=new ArrayList<Route>();for(String p:List.of(selection.primary(),selection.fallback()))if(!p.equals("Disabled")){Route r=route(service,p);if(r!=null)list.add(r);}return List.copyOf(list);
    }
    public List<Route> selected(String service){return routes(service,current(service));}
    public Selection selection(String primary,String fallback){
        provider(primary);provider(fallback);if(primary.equals("Disabled")||primary.equals(fallback))throw new IllegalArgumentException("Select distinct primary and fallback providers.");return new Selection(primary,fallback);
    }
    public Map<String,Object> view(String service){
        var s=current(service);var providers=new ArrayList<Map<String,Object>>();
        for(String p:List.of("Gemini","OpenAI","Ollama")){long[] m=metrics.getOrDefault(service+":"+p,new long[3]);providers.add(Map.of("provider",p,"configured",route(service,p)!=null,"success",m[0],"failed",m[1],"lastMillis",m[2]));}
        return Map.of("primary",s.primary(),"fallback",s.fallback(),"providers",providers);
    }
    public void count(String service,String provider,boolean success,long millis){metrics.compute(service+":"+provider,(k,v)->{long[] n=v==null?new long[3]:v.clone();n[success?0:1]++;n[2]=millis;return n;});}
    public List<Map<String,Object>> test(long admin,String service,Selection s,Function<Route,String> probe){
        String key=admin+":"+service;tests.remove(key);var results=new ArrayList<Map<String,Object>>();boolean ok=true;
        for(String p:List.of(s.primary(),s.fallback())){if(p.equals("Disabled"))continue;Route r=route(service,p);long start=System.currentTimeMillis();String error=r==null?"Provider is not configured in the environment.":probe.apply(r);boolean passed=error==null;ok&=passed;results.add(Map.of("provider",p,"ok",passed,"message",passed?"Connection and required capability tests passed":error,"millis",System.currentTimeMillis()-start));}
        if(ok)tests.put(key,new Tested(s,System.currentTimeMillis()+300000));return results;
    }
    public void save(long admin,String service,Selection s){
        String key=admin+":"+service;Tested t=tests.remove(key);
        if(t==null||!t.selection().equals(s)||t.expires()<System.currentTimeMillis())throw new IllegalArgumentException("Test all selected providers successfully before saving (test expires after five minutes).");
        db.update("insert into sb_ai_routing(service_name,primary_provider,fallback_provider,admin_id) values(?,?,?,?) on duplicate key update primary_provider=values(primary_provider),fallback_provider=values(fallback_provider),admin_id=values(admin_id)",service,s.primary(),s.fallback(),admin);
    }
}
