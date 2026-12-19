package com.startupbridge.review;
import java.util.*;
/** Pure Java: independently testable checklist arithmetic and PDF source mapping. */
final class ValidationChecklist {
    static int count(List<Boolean> checks,boolean cumulative){
        if(checks.size()!=5||checks.stream().anyMatch(Objects::isNull))throw new IllegalArgumentException("Five boolean facts required");
        int total=0;boolean gap=false;for(boolean fact:checks){if(fact){if(cumulative&&gap)throw new IllegalArgumentException("Non-cumulative target checklist");total++;}else gap=true;}return total;
    }
    static String normalized(String s){return s.strip().replaceAll("\\s+"," ").toLowerCase(Locale.ROOT);}
    static boolean quoteMatches(String quote,String text){String q=normalized(quote);return q.length()>=16&&q.length()<=700&&normalized(text).contains(q);}
    static String map(String manual,String pdf,String quote,int page,boolean visual,int pages){
        if(!quote.isBlank()&&!quoteMatches(quote,pdf))throw new IllegalArgumentException("PDF quote not found");
        if(page<0||page>pages||page>0&&!visual)throw new IllegalArgumentException("Invalid visual source");
        return quote.isBlank()&&page==0?manual:manual+"\nPDF evidence: "+quote+(page>0?" [visual page "+page+"]":"");
    }
}
