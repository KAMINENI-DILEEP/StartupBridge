package com.startupbridge.review;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;

class ReadinessV5ContractTest {
    private Map<String,Object> response(String authorship){
        var parts=new ArrayList<Map<String,Object>>();
        for(String cat:ReadinessScoring.CATEGORIES){
            var marks=new ArrayList<Map<String,Object>>();for(int j=0;j<4;j++)marks.add(new LinkedHashMap<>(Map.of("points",4,"basis","research","why","Documented work; additional evidence needed.","considered","Fixture record 1","missing","Two additional records","target","partially met","action","Collect two additional records")));
            parts.add(new LinkedHashMap<>(Map.of("name",cat,"evidenceType","research","concern",false,"authorship",authorship,"indicators","Fixture indicator, not proof","consistency","No material discrepancy","tools",List.of("Spreadsheet"),"milestones",List.of("Two records"),"marks",marks)));
        }
        return new LinkedHashMap<>(Map.of("parts",parts,"flagged",false,"overallAuthorship",authorship,"total",999));
    }
    @Test void authorshipDoesNotAffectScoreOrEligibility()throws Exception{
        for(String a:ReadinessDetails.AUTHORSHIP){var result=ReadinessDetails.evaluate(Evolution.encode(response(a)),false,ReadinessV5Fixtures.EVIDENCE,ReadinessScoring.Mode.DEMO);assertEquals(80,result.get("total"));assertEquals(false,result.get("flagged"));}
    }
    @Test @SuppressWarnings("unchecked") void studentContractReconcilesMarksAndKeepsEvidenceRestrictions()throws Exception{
        var payload=response("inconclusive");var parts=(List<Map<String,Object>>)payload.get("parts");
        for(var part:parts){var marks=(List<Map<String,Object>>)part.get("marks");for(int j=0;j<4;j++){var mark=marks.get(j);mark.put("rating","mostly");mark.put("gapKind","required");mark.put("target",j==3?"partially met":"not applicable");}}
        var first=(List<Map<String,Object>>)parts.get(0).get("marks");first.get(0).put("rating","full");first.get(0).put("gapKind","none");first.get(3).put("target","met");first.get(3).put("gapKind","optional");
        var synthetic=parts.get(1);synthetic.put("evidenceType","synthetic");
        for(var mark:(List<Map<String,Object>>)synthetic.get("marks")){mark.put("rating","full");mark.put("gapKind","none");mark.put("basis","synthetic");mark.put("target","met");}
        var result=ReadinessDetails.evaluate(Evolution.encode(payload),false,ReadinessV5Fixtures.EVIDENCE,ReadinessScoring.Mode.DEMO,true);
        assertEquals(18,ReadinessV5Fixtures.part(result,0).get("score"));assertEquals(10,ReadinessV5Fixtures.part(result,1).get("score"));assertEquals(true,result.get("flagged"));
        var reports=(List<Map<String,Object>>)ReadinessV5Fixtures.part(result,0).get("marks");assertEquals("met",reports.get(3).get("target"));assertEquals("None",reports.get(3).get("missing"));assertEquals(5,reports.get(0).get("points"));
        first.get(0).remove("rating");assertThrows(Exception.class,()->ReadinessDetails.evaluate(Evolution.encode(payload),false,ReadinessV5Fixtures.EVIDENCE,ReadinessScoring.Mode.DEMO,true));
    }
    @Test void malformedFeedbackFailsClosed(){
        var bad=response("inconclusive");bad.remove("overallAuthorship");assertThrows(Exception.class,()->ReadinessDetails.evaluate(Evolution.encode(bad),false,ReadinessV5Fixtures.EVIDENCE,ReadinessScoring.Mode.DEMO));
        assertThrows(Exception.class,()->ReadinessDetails.evaluate("{}",false,ReadinessV5Fixtures.EVIDENCE,ReadinessScoring.Mode.ACTUAL));
        assertThrows(Exception.class,()->ReadinessDetails.evaluate(Evolution.encode(response("100% AI")),false,ReadinessV5Fixtures.EVIDENCE,ReadinessScoring.Mode.DEMO));
    }
    @Test void scannedPdfHasVisualPages()throws Exception{
        byte[] bytes;try(var doc=new PDDocument();var out=new ByteArrayOutputStream()){
            var page=new PDPage(PDRectangle.A4);doc.addPage(page);var image=new BufferedImage(100,100,BufferedImage.TYPE_INT_RGB);
            try(var stream=new PDPageContentStream(doc,page)){stream.drawImage(LosslessFactory.createFromImage(doc,image),30,30,100,100);}doc.save(out);bytes=out.toByteArray();
        }
        var parsed=AssessmentPdf.read(bytes,true);assertEquals(1,parsed.pages());assertEquals(1,parsed.images().size());assertTrue(parsed.images().getFirst().startsWith("data:image/jpeg;base64,"));assertTrue(parsed.text().contains("Image-only PDF"));
        assertThrows(Exception.class,()->AssessmentPdf.read("not pdf".getBytes(),true));
    }
}
