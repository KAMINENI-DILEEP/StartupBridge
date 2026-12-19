package com.startupbridge.review;
import java.util.*;

/** Development-only mock assessment driver. No HTTP route, database, or actual account writes. */
public final class ReadinessV5Fixtures {
    static final List<String> EVIDENCE=List.of("fixture survey","fixture interviews","fixture test logs","fixture usability","fixture pricing sources and financial model");
    static void check(boolean ok,String msg){if(!ok)throw new AssertionError(msg);}
    static List<ReadinessScoring.Input> marks(int score){
        if(score<0||score>100)throw new IllegalArgumentException("0..100 required");
        var rows=new ArrayList<ReadinessScoring.Input>();int slot=0;
        for(String cat:ReadinessScoring.CATEGORIES){var values=new ArrayList<Integer>();for(int j=0;j<4;j++){int points=score/20+(slot++<score%20?1:0);values.add(points);}rows.add(new ReadinessScoring.Input(cat,"observed",values));}return rows;
    }
    static Map<String,Object> mock(int n,boolean flag){return ReadinessScoring.score(ReadinessScoring.Mode.DEMO,marks(n),EVIDENCE,flag,false);}
    static Map<?,?> part(Map<String,Object> r,int i){return (Map<?,?>)((List<?>)r.get("parts")).get(i);}
    static void score(List<ReadinessScoring.Input> x,int expected,boolean flagged){for(var m:ReadinessScoring.Mode.values()){var r=ReadinessScoring.score(m,x,EVIDENCE,false,false);check(r.get("total").equals(expected),"expected "+expected+" actual "+r.get("total"));check(r.get("flagged").equals(flagged),"flag policy");}}
    public static void main(String[] args){
        if(args.length>0){int n=Integer.parseInt(args[0]);boolean flag=args.length>1&&Boolean.parseBoolean(args[1]);var r=mock(n,flag);System.out.println("TEST ONLY: "+r.get("total")+"/100; flagged="+r.get("flagged")+"; eligible="+ReadinessScoring.qualifies(n,Boolean.TRUE.equals(r.get("flagged")),0));return;}
        for(int n=0;n<=100;n++)check(mock(n,false).get("total").equals(n),"total "+n);
        for(int n:new int[]{0,25,50,79,80,85,95,100}){check(mock(n,true).get("flagged").equals(true),"mock flag");check(ReadinessScoring.qualifies(n,false,0)==(n>=80),"threshold");check(ReadinessScoring.qualifies(n,Boolean.TRUE.equals(mock(n,false).get("flagged")),0)==(n>=80),"mock qualification");check(!ReadinessScoring.qualifies(n,true,0),"flags block");check(!ReadinessScoring.qualifies(n,false,3),"attempt limit");}
        var financial=marks(100);financial.set(4,new ReadinessScoring.Input(ReadinessScoring.CATEGORIES.get(4),"financial model",List.of(5,5,5,5)));score(financial,100,false);
        financial.set(4,new ReadinessScoring.Input(ReadinessScoring.CATEGORIES.get(4),"projection",List.of(5,5,5,5)));score(financial,90,true);
        var mixed=marks(100);mixed.set(4,new ReadinessScoring.Input(ReadinessScoring.CATEGORIES.get(4),"mixed",List.of(5,4,3,5),List.of("research","financial model","partial research","projection"),true));score(mixed,92,true);
        var partial=marks(100);partial.set(0,new ReadinessScoring.Input(ReadinessScoring.CATEGORIES.get(0),"partial research",List.of(5,3,4,2)));score(partial,94,false);
        var tech=marks(100);tech.set(2,new ReadinessScoring.Input(ReadinessScoring.CATEGORIES.get(2),"executed simulation",List.of(5,4,5,3)));score(tech,97,false);
        tech.set(3,new ReadinessScoring.Input(ReadinessScoring.CATEGORIES.get(3),"executed simulation",List.of(5,5,5,5)));score(tech,87,true);
        try{var invalid=marks(100);invalid.set(0,new ReadinessScoring.Input(ReadinessScoring.CATEGORIES.get(0),"mixed",List.of(5,5,5,5)));score(invalid,100,false);throw new AssertionError("ambiguous mixed evidence accepted");}catch(IllegalArgumentException expected){}
        check(ReadinessScoring.currentVersion(4)&&ReadinessScoring.currentVersion(5)&&!ReadinessScoring.currentVersion(3),"legacy transfer");
        System.out.println("PASS V5: all 101 totals, eight configurable mock scenarios, financial model, unsupported projection, mixed and partial evidence, technical simulation, qualification/attempt limits, legacy transfer.");
    }
}
