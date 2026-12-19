package com.startupbridge.review;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class StageRevisionTest{
 @Test void cosmeticsAndReorderedLines(){
  assertTrue(StageRevision.same("Waste collection.\nTested pickup.","Tested pickup.\nWASTE collection!"));
  assertTrue(StageRevision.same("Compared ScrapUncle and Recykal.","Compared ScrapUncle and Recykal.\nSources for verification are scrapuncle.com and recykal.com. Their current feature availability needs independent verification."));
  assertFalse(StageRevision.same("Profit was 10","Profit was -10"));
  assertFalse(StageRevision.same("Interviewed 2 users","Interviewed 3 users"));
  assertTrue(StageRevision.similarity("Tested collection workflow with two users","Tested collection workflow with three users")>=60);
 }
 @Test void locksOnlyValidAbove18(){
  assertTrue(StageRevision.locked(Map.of("score",19,"relevance","DIRECT","evidenceType","research")));
  assertFalse(StageRevision.locked(Map.of("score",18,"relevance","DIRECT","evidenceType","research")));
  assertFalse(StageRevision.locked(Map.of("score",20,"relevance","GENERIC","evidenceType","research")));
  assertFalse(StageRevision.locked(Map.of("score",19,"relevance","DIRECT","evidenceType","invented")));
 }
 @Test void partialMergeRetainsIndependentScores(){
  var names=ReadinessScoring.CATEGORIES;var oldRows=new ArrayList<Map<String,Object>>();var ads=new ArrayList<Map<String,Object>>();
  for(int i=0;i<5;i++){oldRows.add(Map.of("name",names.get(i),"score",i==1?12:19,"relevance","DIRECT","evidenceType","research"));ads.add(Map.of("name",names.get(i),"concern",false));}
  var old=Map.<String,Object>of("parts",oldRows,"authenticity",Map.of("categories",ads),"provider","Gemini","model","old");
  var fresh=Map.<String,Object>of("parts",List.of(Map.of("name",names.get(1),"score",18,"relevance","DIRECT","evidenceType","observed")),"authenticity",Map.of("categories",List.of(ads.get(1))),"duplicate",false);
  var combined=Campus.mergeStages(old,fresh,List.of(1),"Ollama","new");
  assertEquals(94,combined.get("total"));assertEquals(true,combined.get("relevancePassed"));
  var rows=(List<?>)combined.get("parts");assertEquals(19,((Map<?,?>)rows.getFirst()).get("score"));
  assertEquals("Gemini",((Map<?,?>)rows.getFirst()).get("provider"));assertEquals("Ollama",((Map<?,?>)rows.get(1)).get("provider"));
 }
}
