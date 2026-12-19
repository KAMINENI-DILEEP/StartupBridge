package com.startupbridge.review;

import java.util.Set;

/** Deterministic student rubric reconciliation. No automatic qualification or score floor.
 * Gemini still judges semantic fit, required gaps and evidence; the server enforces their contract. */
final class StudentRubric {
    static final Set<String> RATINGS=Set.of("absent","minimal","limited","adequate","mostly","full");
    static final Set<String> GAPS=Set.of("none","required","optional");
    private StudentRubric(){}
    static int rating(String value){return switch(value){case "absent"->0;case "minimal"->1;case "limited"->2;case "adequate"->3;case "mostly"->4;case "full"->5;default->throw new IllegalArgumentException("Invalid rubric rating");};}
    static int points(int criterion,String rating,String gap,String target){
        if(!GAPS.contains(gap))throw new IllegalArgumentException("Invalid gap classification");
        int n=rating(rating);
        // Relevance: the fit rating alone; evidence availability does not cap it.
        if(criterion==0)return n;
        // Only a satisfied criterion can receive full credit; optional enhancements are not required gaps.
        if(criterion==3){
            if("unverified".equals(target)||"not met".equals(target))return 0;
            if("not applicable".equals(target))throw new IllegalArgumentException("Assigned target must be assessed");
            if("met".equals(target)&&!"required".equals(gap)&&n>=4)return 5;
            if("met".equals(target)&&n<4)return n;
            if("partially met".equals(target)||"required".equals(gap))return Math.min(4,n);
        }
        if("required".equals(gap))return Math.min(4,n);
        // A complete rating is not reduced for optional suggestions; do not promote incomplete work.
        return "optional".equals(gap)&&n==4?5:n;
    }
    static String targetStatus(int points,String reported,boolean restricted){
        if(restricted)return "unverified";
        if(points==5)return "met";
        if(points==0)return "unverified".equals(reported)?"unverified":"not met";
        return "partially met";
    }
}
