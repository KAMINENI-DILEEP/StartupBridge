package com.startupbridge.review;
import java.util.*;

/** Standalone deterministic tests of scored evidence, not live AI outputs. */
public final class ReadinessScoringFixtures {
    private static final List<String> EVIDENCE=List.of(
        "Fixture: documented comparison table, five alternatives and measured feature gaps.",
        "Fixture: survey records, 50 respondents, 40 interested, 80%.",
        "Executed technical simulation: 100 tests, 100 passed; saved test inputs and output logs.",
        "Fixture: observed customer sessions and documented feedback.",
        "Fixture: traceable cost and pricing research."
    );
    private static final List<String> TYPES=List.of("synthetic","synthetic","executed simulation","synthetic","projection");
    private static void check(boolean condition,String message){if(!condition)throw new AssertionError(message);}
    private static List<ReadinessScoring.Input> inputs(int[][] values){
        var rows=new ArrayList<ReadinessScoring.Input>();
        for(int i=0;i<5;i++)rows.add(new ReadinessScoring.Input(ReadinessScoring.CATEGORIES.get(i),"observed",Arrays.stream(values[i]).boxed().toList()));
        return rows;
    }
    private static int[][] equal(int[] values){int[][] result=new int[5][];for(int i=0;i<5;i++)result[i]=values.clone();return result;}
    private static Map<String,Object> demo(int[][] values){return ReadinessScoring.score(ReadinessScoring.Mode.DEMO,inputs(values),EVIDENCE,false,false);}
    private static void validate(Map<String,Object> result,int expected){
        check(result.get("total").equals(expected),"Expected total "+expected+", got "+result.get("total"));
        int sum=0;
        var rows=(List<?>)result.get("parts");check(rows.size()==5,"five categories");
        for(var item:rows){var part=(Map<?,?>)item;int score=(Integer)part.get("score");int marks=0,deductions=0;
            var details=(List<?>)part.get("marks");check(details.size()==4,"four criteria");
            for(var m:details){var mark=(Map<?,?>)m;int n=(Integer)mark.get("points");check(n>=0&&n<=5,"valid mark");marks+=n;deductions+=(Integer)mark.get("deduction");}
            check(marks==score&&deductions==20-score,"consistent arithmetic");
            check(part.get("reason").toString().contains(score+"/20; "+deductions+" points deducted"),"consistent assessment text");
            check((((List<?>)part.get("steps")).isEmpty())==(score==20),"guidance reflects actual deductions");sum+=score;
        }
        check(sum==expected,"category totals equal final score");
    }
    public static void main(String[] args){
        // Relevance remains high for relevant but incomplete/weak demo evidence.
        int[][] cases={{2,1,1,1},{4,2,2,2},{5,3,3,3},{5,4,3,4},{5,4,4,5},{5,5,5,5}};
        int[] expected={25,50,70,80,90,100};
        for(int i=0;i<expected.length;i++){
            var result=demo(equal(cases[i]));validate(result,expected[i]);validate(ReadinessScoring.score(ReadinessScoring.Mode.ACTUAL,inputs(equal(cases[i])),EVIDENCE,false,false),expected[i]);
            check(Boolean.TRUE.equals(result.get("demo"))&&Boolean.FALSE.equals(result.get("eligibleForApproval")),"demo never eligible");
            check(Boolean.FALSE.equals(result.get("flagged")),"complete authentic fixture has no flag");
            check(result.get("summary").toString().contains("Not for approval"),"disclaimer");
            System.out.println("PASS demo "+expected[i]+"/100");
        }
        validate(demo(equal(new int[]{0,0,0,0})),0);
        // All 101 totals are representable; choose marks in criterion order so relevance is awarded first.
        for(int total=0;total<=100;total++){
            int[][] v=new int[5][4];int left=total;
            for(int i=0;i<5;i++)for(int j=0;j<4;j++){v[i][j]=Math.min(5,left);left-=v[i][j];}
            validate(demo(v),total);
        }
        var strict=inputs(equal(new int[]{5,5,5,5}));for(int i=0;i<5;i++)strict.set(i,new ReadinessScoring.Input(ReadinessScoring.CATEGORIES.get(i),TYPES.get(i),List.of(5,5,5,5)));
        var actual=ReadinessScoring.score(ReadinessScoring.Mode.ACTUAL,strict,EVIDENCE,false,false);
        var sameDemo=ReadinessScoring.score(ReadinessScoring.Mode.DEMO,strict,EVIDENCE,false,false);validate(sameDemo,60);check(sameDemo.get("parts").equals(actual.get("parts"))&&sameDemo.get("flagged").equals(actual.get("flagged")),"identical strict scoring");
        validate(actual,60);check(Boolean.TRUE.equals(actual.get("flagged")),"actual synthetic and projected evidence requires review");
        for(int i:new int[]{0,1,3,4}){
            var part=(Map<?,?>)((List<?>)actual.get("parts")).get(i);
            var marks=(List<?>)part.get("marks");
            check(((Map<?,?>)marks.get(0)).get("points").equals(5),"authenticity must not reduce relevance");
            check(((Map<?,?>)marks.get(1)).get("points").equals(0)&&((Map<?,?>)marks.get(3)).get("points").equals(0),"strict actual evidence and target marks");
        }
        var missing=new ArrayList<>(EVIDENCE);missing.set(1,"");
        validate(ReadinessScoring.score(ReadinessScoring.Mode.DEMO,inputs(equal(new int[]{5,5,5,5})),missing,false,false),80);
        var invalid=inputs(equal(new int[]{5,5,5,5}));invalid.set(0,new ReadinessScoring.Input(ReadinessScoring.CATEGORIES.getFirst(),"invented",List.of(5,5,5,5)));
        validate(ReadinessScoring.score(ReadinessScoring.Mode.DEMO,invalid,EVIDENCE,false,false),90);
        check(Boolean.TRUE.equals(ReadinessScoring.score(ReadinessScoring.Mode.DEMO,invalid,EVIDENCE,false,false).get("flagged")),"undisclosed fabrication flagged");
        try{demo(equal(new int[]{6,5,5,5}));throw new AssertionError("invalid mark accepted");}catch(IllegalArgumentException expectedFailure){}
        try{ReadinessScoring.Mode.parse("unknown");throw new AssertionError("invalid mode accepted");}catch(IllegalArgumentException expectedFailure){}
        check(ReadinessScoring.Mode.parse("official")==ReadinessScoring.Mode.ACTUAL,"legacy client compatible");
        System.out.println("PASS all 0–100 totals, strict Actual policy, relevance independence, missing and invented evidence, invalid inputs");
    }
}
