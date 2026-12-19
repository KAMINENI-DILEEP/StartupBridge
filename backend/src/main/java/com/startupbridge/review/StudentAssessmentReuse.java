package com.startupbridge.review;

import java.util.LinkedHashMap;
import java.util.Map;

/** Converts an authenticated, content-matched student practice result into an official record. */
final class StudentAssessmentReuse {
    private StudentAssessmentReuse() {}
    static Map<String,Object> officialCopy(Map<String,Object> saved,long practiceId) {
        if(practiceId<=0 || !Boolean.TRUE.equals(saved.get("demo")) ||
            !(saved.get("total") instanceof Number n) ||
            !ReadinessScoring.qualifies(n.intValue(),Boolean.TRUE.equals(saved.get("flagged")),0))
            throw new IllegalArgumentException("A qualifying saved demo is required.");
        var official=new LinkedHashMap<String,Object>(saved);
        official.put("demo",false);
        official.put("mode","actual");
        official.remove("eligibleForApproval");
        official.put("level",ReadinessScoring.level(ReadinessScoring.Mode.ACTUAL,n.intValue(),80,false));
        official.put("sourcePracticeId",practiceId);
        return official;
    }
}
