package com.startupbridge.review;

import java.util.*;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class AssessmentHistoryTest {
    @Test void originalSnapshotsAndPrivatePdf() throws Exception {
        var answers=List.of("Original A\nSecond line", "Original B", "Original C", "Original D", "Original E");
        String evidence=Evolution.encode(answers);
        assertEquals(answers, Campus.savedAnswers(evidence));
        assertTrue(Campus.savedAnswers(null).isEmpty());
        assertTrue(Campus.savedAnswers("[1,2,3,4,5]").isEmpty());
        assertTrue(Campus.savedAnswers("[\"one\"]").isEmpty());
        var parts=new ArrayList<Map<String,Object>>();
        for(String name:ReadinessScoring.CATEGORIES)
            parts.add(Map.of("name",name,"score",20,"reason","Complete","next","Maintain"));
        var row=new LinkedHashMap<String,Object>();
        row.put("id",1);row.put("project",-1);row.put("created","today");
        row.put("decision","SCORED");row.put("challenge","Original objectives");
        row.put("evidence",evidence);
        row.put("outcome",Evolution.encode(Map.of("total",100,"level","Complete","parts",parts)));
        try(var doc=PDDocument.load(Campus.pdf(row,false))){
            var text=new PDFTextStripper().getText(doc);
            assertTrue(text.contains("Original submitted answers"));
            for(String answer:List.of("Original A","Second line","Original B","Original C","Original D","Original E"))
                assertTrue(text.contains(answer));
        }
        try(var doc=PDDocument.load(Campus.pdf(row,true))){
            assertFalse(new PDFTextStripper().getText(doc).contains("Original A"));
        }
    }
}
