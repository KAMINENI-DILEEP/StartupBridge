package com.startupbridge.review;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import org.springframework.web.server.ResponseStatusException;
class Validation54ContractTest {
    private static final String QUOTE="Five tests passed with recorded output.";
    static Map<String,Object> fixture(int score,boolean pdfOnly){
        var parts=new ArrayList<Map<String,Object>>();int remaining=score;
        for(int i=0;i<5;i++){
            var marks=new ArrayList<Map<String,Object>>();for(int j=0;j<4;j++){
                int n=Math.min(5,remaining);remaining-=n;var checks=new ArrayList<Boolean>();for(int k=0;k<5;k++)checks.add(k<n);
                marks.add(new LinkedHashMap<>(Map.of("checks",checks,"basis","research","why","Fixture explanation","considered","Fixture records","missing",n==5?"None":"Remaining requirement","target",j!=3?"not applicable":n==5?"met":n==0?"not met":"partially met","action",n==5?"Maintain":"Complete assigned requirement")));
            }
            var part=new LinkedHashMap<String,Object>();part.put("name",ReadinessScoring.CATEGORIES.get(i));part.put("evidenceType","research");part.put("concern",false);part.put("authorship","inconclusive");part.put("indicators","Uncertain");part.put("consistency","Fixture");part.put("tools",List.of("Fixture"));part.put("milestones",List.of("Fixture"));part.put("marks",marks);part.put("pdfQuote",pdfOnly?QUOTE:"");part.put("pdfPage",0);parts.add(part);
        }
        return new LinkedHashMap<>(Map.of("flagged",false,"overallAuthorship","inconclusive","parts",parts));
    }
    @Test void pdfOnlyUsesMappedEvidence()throws Exception{
        var input=new ArrayList<>(Collections.nCopies(5,""));input.add(QUOTE);
        assertEquals(100,ValidationContract.evaluate(Evolution.encode(fixture(100,true)),false,input,ReadinessScoring.Mode.DEMO,true,false,1).get("total"));
        assertThrows(Exception.class,()->ValidationContract.evaluate(Evolution.encode(fixture(100,false)),false,input,ReadinessScoring.Mode.DEMO,true,false,1));
        input.set(5,"Different PDF content.");assertThrows(Exception.class,()->ValidationContract.evaluate(Evolution.encode(fixture(100,true)),false,input,ReadinessScoring.Mode.DEMO,true,false,1));
    }
    @Test void allTotalsFromChecklist()throws Exception{
        var input=Collections.nCopies(5,"Documented fixture evidence.");for(int n=0;n<=100;n++)assertEquals(n,ValidationContract.evaluate(Evolution.encode(fixture(n,false)),false,input,ReadinessScoring.Mode.DEMO,true,false,0).get("total"));
        assertThrows(Exception.class,()->ValidationContract.evaluate("{}",false,input,ReadinessScoring.Mode.DEMO,true,false,0));
    }
    static List<ValidationAi.Route> routes(){return List.of(new ValidationAi.Route("Gemini","gemini-fixture-primary","test","https://example.invalid",4,false),new ValidationAi.Route("Gemini","gemini-fixture-secondary","test","https://example.invalid",4,false),new ValidationAi.Route("Gemini","gemini-fixture-reserve","test","https://example.invalid",4,false));}
    @Test void geminiFallbackAndCooldown(){
        var calls=new ArrayList<String>();var ai=new ValidationAi(routes(),(r,p,d,images,t,v)->{calls.add(r.model());assertTrue(images.isEmpty());assertFalse(v);if(r.model().endsWith("primary"))throw new ValidationAi.ProviderFailure(503,0);return "valid";});
        var result=ai.evaluate("prompt","data",List.of(),false,false,(raw,v)->Map.of("total",85));
        assertEquals(List.of("gemini-fixture-primary","gemini-fixture-secondary"),calls);assertEquals("Gemini",result.provider());assertEquals(85,result.score().get("total"));
        calls.clear();ai.evaluate("prompt","data",List.of(),false,false,(raw,v)->Map.of("total",85));assertEquals(List.of("gemini-fixture-secondary"),calls);
    }
    @Test void invalidResponseNeverSaved(){
        var ai=new ValidationAi(routes(),(r,p,d,images,t,v)->"malformed");
        assertThrows(ResponseStatusException.class,()->ai.evaluate("p","d",List.of(),false,false,(raw,v)->{throw new IllegalArgumentException("invalid");}));
    }
    @Test void pureChecklistFixtures(){ValidationChecklistFixtures.main(new String[0]);}
}
