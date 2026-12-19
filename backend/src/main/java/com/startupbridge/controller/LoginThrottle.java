package com.startupbridge.controller;
import java.util.*;
/** Local-process failed-login throttle. No email or password is logged. */
final class LoginThrottle {
    private static final long WINDOW=15*60_000L;
    private record Count(long start,int failures) {}
    private static final Map<String,Count> counts=new HashMap<>();
    private static String key(String ip,String id){return "id:"+PasswordRecoveryController.digest(ip+"|"+Objects.toString(id,"").strip().toLowerCase(Locale.ROOT));}
    private static String ipKey(String ip){return "ip:"+Objects.toString(ip,"");}
    private static int failures(String key,long now){Count c=counts.get(key);return c==null||now-c.start()>=WINDOW?0:c.failures();}
    static synchronized boolean blocked(String ip,String id){long now=System.currentTimeMillis();counts.entrySet().removeIf(e->now-e.getValue().start()>=WINDOW);return failures(key(ip,id),now)>=10||failures(ipKey(ip),now)>=60||counts.size()>=10000;}
    private static void add(String key,long now){Count c=counts.get(key);counts.put(key,new Count(c==null||now-c.start()>=WINDOW?now:c.start(),failures(key,now)+1));}
    static synchronized void fail(String ip,String id){if(counts.size()>=10000)return;long now=System.currentTimeMillis();add(key(ip,id),now);add(ipKey(ip),now);}
    static synchronized void success(String ip,String id){counts.remove(key(ip,id));}
}
