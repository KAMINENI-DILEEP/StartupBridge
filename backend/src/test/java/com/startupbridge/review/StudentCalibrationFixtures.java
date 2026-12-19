package com.startupbridge.review;
import java.util.*;

/** Test-only rubric anchors. These do not provide real AI scores or approval credit. */
public final class StudentCalibrationFixtures {
    static void require(boolean ok,String message){if(!ok)throw new AssertionError(message);}
    public static void main(String[] args){
        var topics=List.of("peer laboratory equipment requests","limited equipment access","equipment booking","student researchers","rental commission");
        String plan=StudentValidationPlan.render(topics);
        require(StudentValidationPlan.simplified(plan),"Plan version");
        require(plan.lines().count()==6,"Five bounded experiments");
        for(String topic:topics)require(plan.contains(topic),"Project-specific topic");
        for(String target:List.of("Compare two existing solutions","at least three potential users","three functional tests","one improvement","No actual sales required"))require(plan.contains(target),"Missing bounded target: "+target);
        require(!StudentValidationPlan.simplified("Legacy experiment"),"Legacy plan detection");
        for(var bad:List.of(List.of("only one topic"),List.of("a\nb","problem","prototype","users","revenue"),List.of("x".repeat(101),"problem","prototype","users","revenue"))){try{StudentValidationPlan.render(bad);throw new AssertionError("Invalid topics accepted");}catch(IllegalArgumentException expected){}}
        for(int n:new int[]{25,50,70,79,80,85,90,95,100}){
            var fixture=ReadinessV5Fixtures.marks(n);
            for(var mode:ReadinessScoring.Mode.values()){
                var result=ReadinessScoring.score(mode,fixture,ReadinessV5Fixtures.EVIDENCE,false,false);
                require(result.get("total").equals(n),"Calibration total "+n);
                require(ReadinessScoring.qualifies(n,Boolean.TRUE.equals(result.get("flagged")),0)==(n>=80),"Qualification boundary "+n);
                require(!ReadinessScoring.qualifies(n,true,0),"Flagged result cannot qualify");
                require(!ReadinessScoring.qualifies(n,false,3),"Attempt limit");
            }
        }
        var partial=ReadinessV5Fixtures.marks(100);
        partial.set(0,new ReadinessScoring.Input("Originality","partial research",List.of(5,2,4,3)));
        var result=ReadinessScoring.score(ReadinessScoring.Mode.DEMO,partial,ReadinessV5Fixtures.EVIDENCE,false,false);
        require(ReadinessV5Fixtures.part(result,0).get("score").equals(14),"Relevant answer retains relevance marks despite partial evidence");
        var hypothetical=ReadinessV5Fixtures.marks(100);
        hypothetical.set(2,new ReadinessScoring.Input("Technical feasibility","synthetic",List.of(5,5,5,5)));
        result=ReadinessScoring.score(ReadinessScoring.Mode.DEMO,hypothetical,ReadinessV5Fixtures.EVIDENCE,false,false);
        require(ReadinessV5Fixtures.part(result,2).get("score").equals(10)&&Boolean.TRUE.equals(result.get("flagged")),"Synthetic data cannot earn evidence or target marks");
        System.out.println("PASS student plan targets, topic validation, 25–100 rubric anchors, independent partial marks, synthetic restrictions, flags and attempt limits (test fixtures only).");
    }
}
