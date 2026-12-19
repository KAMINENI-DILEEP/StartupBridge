package com.startupbridge.review;
import java.util.*;
/** Test only: no HTTP, database or Gemini calls. */
public class IndependentRubricFixtures {
    static void expect(boolean b,String msg){if(!b)throw new AssertionError(msg);}
    public static void main(String[] args){
        expect(StudentRubric.points(0,"full","none","not applicable")==5,"independent relevance");
        expect(StudentRubric.points(0,"adequate","required","not applicable")==3,"technical mismatch");
        expect(StudentRubric.points(3,"mostly","optional","met")==5,"met target and optional gap");
        expect(StudentRubric.points(3,"full","required","met")==4,"required gap limits full mark");
        expect(StudentRubric.points(3,"full","none","unverified")==0,"unverified target");
        expect(StudentRubric.points(3,"full","none","partially met")==4,"partial target");
        expect(StudentRubric.points(1,"mostly","required","not applicable")==4,"evidence partial");
        expect(StudentRubric.targetStatus(5,"partially met",false).equals("met"),"report normalization");
        expect(StudentRubric.targetStatus(4,"met",false).equals("partially met"),"contradictory target");
        expect(StudentRubric.targetStatus(0,"met",true).equals("unverified"),"unsupported target");
        for(var mode:ReadinessScoring.Mode.values()){
            var rows=ReadinessV5Fixtures.marks(100);rows.set(1,new ReadinessScoring.Input("Problem validation","synthetic",List.of(5,5,3,5)));
            var r=ReadinessScoring.score(mode,rows,ReadinessV5Fixtures.EVIDENCE,false,false);
            expect(ReadinessV5Fixtures.part(r,1).get("score").equals(8),"fit preserved; synthetic evidence/target blocked");
            expect(Boolean.TRUE.equals(r.get("flagged")),"synthetic flagged");
            expect(!ReadinessScoring.qualifies((int)r.get("total"),true,0),"flag blocks official");
            for(int i:new int[]{79,80,90,95,100}){var fixture=ReadinessV5Fixtures.marks(i);var result=ReadinessScoring.score(mode,fixture,ReadinessV5Fixtures.EVIDENCE,false,false);expect(result.get("total").equals(i),"exact total "+i);expect(ReadinessScoring.qualifies(i,false,0)==(i>=80),"threshold");}
        }
        System.out.println("PASS independent fit, target reconciliation, unsupported evidence, 79/80/90/95/100 and official gating in both modes");
    }
}
