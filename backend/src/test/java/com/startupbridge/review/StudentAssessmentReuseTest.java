package com.startupbridge.review;

import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class StudentAssessmentReuseTest {
    @Test void preservesScoresAndEvidence() {
        var parts=List.of(Map.of("name","Originality","score",20),Map.of("name","Problem validation","score",10));
        var demo=Map.<String,Object>of("demo",true,"mode","demo","total",80,"flagged",false,
            "parts",parts,"eligibleForApproval",false,"evaluationFingerprint","abc");
        var official=StudentAssessmentReuse.officialCopy(demo,21);
        assertEquals(80,official.get("total"));
        assertEquals(parts,official.get("parts"));
        assertEquals("abc",official.get("evaluationFingerprint"));
        assertEquals(21L,official.get("sourcePracticeId"));
        assertEquals(false,official.get("demo"));
        assertEquals("actual",official.get("mode"));
        assertFalse(official.containsKey("eligibleForApproval"));
        assertEquals(true,demo.get("demo"));
    }
    @Test void rejectsUnqualifiedSnapshots() {
        assertThrows(IllegalArgumentException.class,()->StudentAssessmentReuse.officialCopy(Map.of("demo",true,"total",79,"flagged",false),1));
        assertThrows(IllegalArgumentException.class,()->StudentAssessmentReuse.officialCopy(Map.of("demo",true,"total",90,"flagged",true),1));
        assertThrows(IllegalArgumentException.class,()->StudentAssessmentReuse.officialCopy(Map.of("demo",false,"total",90,"flagged",false),1));
    }
}
