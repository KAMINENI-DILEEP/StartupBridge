package com.startupbridge.review;
import java.util.*;
public class ValidationChecklistFixtures {
    static void check(boolean yes){if(!yes)throw new AssertionError("Fixture failed");}
    static void fails(Runnable action){try{action.run();throw new AssertionError("Should reject");}catch(IllegalArgumentException expected){}}
    public static void main(String[] args){
        for(int i=0;i<=5;i++){var facts=new ArrayList<Boolean>();for(int j=0;j<5;j++)facts.add(j<i);check(ValidationChecklist.count(facts,true)==i);check(ValidationChecklist.count(facts,false)==i);}
        fails(()->ValidationChecklist.count(List.of(true,false,true,false,false),true));
        fails(()->ValidationChecklist.count(List.of(true,false),false));
        String pdf="Actual prototype simulation:\nFive tests passed with recorded output. Financial model calculates break even.";
        String quote="Five tests passed with recorded output.";
        check(!ValidationChecklist.map("",pdf,quote,0,false,4).isBlank());
        check(ValidationChecklist.map("",pdf,"",0,false,4).isBlank());
        check(ValidationChecklist.map("Manual answer",pdf,quote,0,false,4).contains("Manual answer"));
        check(!ValidationChecklist.map("",pdf,"",2,true,4).isBlank());
        fails(()->ValidationChecklist.map("",pdf,"Fabricated interview quote.",0,false,4));
        fails(()->ValidationChecklist.map("",pdf,"",2,false,4));
        fails(()->ValidationChecklist.map("",pdf,"",5,true,4));
        var evidence=new ArrayList<String>(Collections.nCopies(5,""));evidence.set(2,ValidationChecklist.map("",pdf,quote,0,false,4));
        var inputs=new ArrayList<ReadinessScoring.Input>();for(int i=0;i<5;i++)inputs.add(new ReadinessScoring.Input(ReadinessScoring.CATEGORIES.get(i),i==2?"executed simulation":"missing",i==2?List.of(5,4,4,4):List.of(0,0,0,0)));
        var result=ReadinessScoring.score(ReadinessScoring.Mode.DEMO,inputs,evidence,false,false);check(result.get("total").equals(17));
        System.out.println("PASS checklist arithmetic, exact PDF text mapping, visual page bounds, missing category, invalid evidence, PDF-only score 17 (not zero)");
    }
}
