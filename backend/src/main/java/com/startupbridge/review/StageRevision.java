package com.startupbridge.review;
import java.util.*;
/** Local matching for cosmetic updates; semantic judgement is separate from marks. */
final class StageRevision {
    static String canonical(String s){
        // Preserve numeric signs and decimal separators: these can change evidence materially.
        var matcher=java.util.regex.Pattern.compile("[+-]?[0-9]+(?:[.,][0-9]+)*|[\\p{L}\\p{N}]+").matcher(ScoringEvidence.normalize(s).toLowerCase(Locale.ROOT));
        var tokens=new ArrayList<String>();while(matcher.find())tokens.add(matcher.group());return String.join(" ",tokens);
    }
    static boolean same(String a,String b){
        if(canonical(a).equals(canonical(b)))return true;
        var x=ScoringEvidence.normalize(a).lines().map(StageRevision::canonical).filter(t->!t.isBlank()).sorted().toList();
        var y=ScoringEvidence.normalize(b).lines().map(StageRevision::canonical).filter(t->!t.isBlank()).sorted().toList();
        return x.size()>1&&x.equals(y);
    }
    static int similarity(String a,String b){
        var x=new HashMap<String,Integer>();var y=new HashMap<String,Integer>();
        for(String s:canonical(a).split(" "))if(!s.isBlank())x.merge(s,1,Integer::sum);
        for(String s:canonical(b).split(" "))if(!s.isBlank())y.merge(s,1,Integer::sum);
        int n=x.values().stream().mapToInt(Integer::intValue).sum()+y.values().stream().mapToInt(Integer::intValue).sum();
        int shared=x.entrySet().stream().mapToInt(e->Math.min(e.getValue(),y.getOrDefault(e.getKey(),0))).sum();
        return n==0?100:(int)Math.round(200.0*shared/n);
    }
    static boolean locked(Map<?,?> p){return p.get("score") instanceof Number n&&n.intValue()>18&&"DIRECT".equals(p.get("relevance"))&&!Set.of("synthetic","invented","missing").contains(Objects.toString(p.get("evidenceType"),"missing"));}
    static boolean sameSubmission(List<String> a,List<String> b){if(a.size()!=5||b.size()!=5)return false;for(int i=0;i<5;i++)if(!same(a.get(i),b.get(i)))return false;return true;}
    static List<Integer> all(){return List.of(0,1,2,3,4);}
}
