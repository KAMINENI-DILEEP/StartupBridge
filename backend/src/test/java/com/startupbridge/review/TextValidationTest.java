package com.startupbridge.review;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class TextValidationTest {
    static String fixture(int total,String evidenceType){var rows=new ArrayList<Map<String,Object>>();int remaining=total;for(String name:ReadinessScoring.CATEGORIES){var marks=new ArrayList<Integer>();for(int j=0;j<4;j++){int n=Math.min(5,remaining);remaining-=n;marks.add(n);}rows.add(Map.of("name",name,"marks",marks,"reasons",List.of("Relevance","Understanding","Results","Objective"),"next","Improve","concern",false,"evidenceType",evidenceType));}return Evolution.encode(Map.of("parts",rows));}
    @Test void exactScoresAndLimits()throws Exception{var answers=Collections.nCopies(5,"Actual test fixture answers");for(int i=0;i<=100;i++){var out=TextValidation.evaluate(fixture(i,"research"),false,answers,ReadinessScoring.Mode.DEMO,true);assertEquals(i,out.get("total"));assertEquals(i>=80,ReadinessScoring.qualifies(i,Boolean.TRUE.equals(out.get("flagged")),0));}assertEquals(50,TextValidation.evaluate(fixture(100,"synthetic"),false,answers,ReadinessScoring.Mode.DEMO,true).get("total"));assertEquals(100,TextValidation.evaluate(fixture(100,"mixed"),false,answers,ReadinessScoring.Mode.DEMO,true).get("total"));assertThrows(Exception.class,()->TextValidation.evaluate("{}",false,answers,ReadinessScoring.Mode.DEMO,true));assertThrows(Exception.class,()->TextValidation.evaluate(fixture(100,"research"),false,Collections.nCopies(5,""),ReadinessScoring.Mode.DEMO,true));}
}
