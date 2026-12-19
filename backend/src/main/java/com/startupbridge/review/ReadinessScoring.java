package com.startupbridge.review;

import java.util.*;

/** Server-owned arithmetic and evidence policy. The selected model judges the four individual criteria only. */
final class ReadinessScoring {
    enum Mode {
        ACTUAL, DEMO;
        static Mode parse(String value) {
            if (value == null || value.equals("official") || value.equals("actual")) return ACTUAL;
            if (value.equals("demo")) return DEMO;
            throw new IllegalArgumentException("Unknown validation mode.");
        }
    }
    static final List<String> CATEGORIES = List.of("Originality", "Problem validation", "Technical feasibility", "Customer validation", "Business feasibility");
    static final Set<String> TYPES = Set.of("observed", "executed simulation", "research", "projection", "synthetic", "invented", "missing", "partial research", "mixed", "financial model");
    static final List<String> ACTUAL_CRITERIA = List.of("Relevance", "Evidence quality", "Research and implementation", "Target achievement");
    static final List<String> DEMO_CRITERIA = List.of("Relevance", "Completeness", "Internal consistency", "Target achievement");
    private static final List<String> FOCUS = List.of("feature and competitor comparison", "problem survey and demand measures", "prototype test cases and technical results", "customer feedback and usability measures", "cost, pricing and financial model");
    record Input(String category, String evidenceType, List<Integer> marks, List<String> basis, boolean concern) {
        Input(String category,String evidenceType,List<Integer> marks){this(category,evidenceType,marks,Collections.nCopies(4,evidenceType),false);}
    }
    static boolean unsupported(String type,int category){
        return Set.of("invented","missing","synthetic","projection").contains(type)||("executed simulation".equals(type)&&category!=2)||("financial model".equals(type)&&category!=4);
    }
    static boolean currentVersion(Object v){return v instanceof Number n && (n.intValue()==4||n.intValue()==5);}
    static boolean qualifies(int score, boolean flagged, int used){return score>=80&&!flagged&&used<3;}
    static Map<String,Object> score(Mode mode, List<Input> inputs, List<String> evidence, boolean modelFlag, boolean duplicate) {
        Objects.requireNonNull(mode);
        if (inputs.size()!=5 || evidence.size()<5) throw new IllegalArgumentException("Exactly five categories required.");
        boolean demo=mode==Mode.DEMO, flagged=modelFlag||duplicate;
        var criteria=ACTUAL_CRITERIA;
        var rows=new ArrayList<Map<String,Object>>();
        int total=0;
        for(int i=0;i<5;i++) {
            Input input=inputs.get(i);
            if(!CATEGORIES.get(i).equals(input.category()) || !TYPES.contains(input.evidenceType()) || input.marks().size()!=4 || input.marks().stream().anyMatch(n->n==null||n<0||n>5))
                throw new IllegalArgumentException("Invalid category, classification or subcriterion marks.");
            if(input.basis()==null||input.basis().size()!=4||input.basis().stream().anyMatch(b->!TYPES.contains(b))||(input.basis().get(1).equals("mixed")||input.basis().get(3).equals("mixed")))throw new IllegalArgumentException("Invalid criterion evidence basis.");
            var points=new ArrayList<>(input.marks());
            flagged|=input.concern();
            String type=input.evidenceType();
            boolean blank=evidence.get(i)==null||evidence.get(i).isBlank();
            if(blank){ type="missing"; Collections.fill(points,0); }
            boolean unsupported=unsupported(type,i);
            boolean[] restricted=new boolean[4];
            for(int j:new int[]{1,3}){
                restricted[j]=unsupported||unsupported(input.basis().get(j),i);
                if(restricted[j]){points.set(j,0);flagged=true;}
            }
            if(input.basis().stream().anyMatch(b->Set.of("invented","synthetic","projection").contains(b)))flagged=true;
            if(points.get(0)==0)points.set(3,0); // Irrelevant material cannot demonstrate the saved target.
            if(points.get(1)==0)flagged=true;
            var marks=new ArrayList<Map<String,Object>>();
            var gaps=new ArrayList<String>();
            var strengths=new ArrayList<String>();
            int sum=0;
            for(int j=0;j<4;j++) {
                int n=points.get(j); sum+=n;
                String why=description(false,j,n,unsupported?type:input.basis().get(j),blank,restricted[j]);
                marks.add(Map.of("criterion",criteria.get(j),"points",n,"why",why,"deduction",5-n,"maximum",5,"basis",blank?"missing":input.basis().get(j),"modelPoints",input.marks().get(j)));
                if(n==5)strengths.add(criteria.get(j));
                if(n<5)gaps.add(action(false,i,j,type,blank));
            }
            total+=sum;
            gaps=new ArrayList<>(new LinkedHashSet<>(gaps));
            String next=gaps.isEmpty()?"No scoring deductions in this category. Maintain this quality.":gaps.getFirst();
            var row=new LinkedHashMap<String,Object>();
            row.put("name",input.category()); row.put("score",sum); row.put("evidenceType",type);row.put("marks",marks);
            row.put("reason",sum+"/20; "+(20-sum)+" points deducted across "+(4-strengths.size())+" subcriteria. Evidence: "+type+". "+"Evidence is subject to strict authenticity review in both modes.");
            row.put("next",next);row.put("strengths",strengths.isEmpty()?"No subcriterion received full marks.":String.join(", ",strengths)+" received full marks.");
            row.put("missing",gaps.isEmpty()?"No scoring gaps identified.":String.join(" ",gaps));
            row.put("steps",gaps);row.put("tools",gaps.isEmpty()?List.of():List.of("Saved experiment targets", "Evidence records and calculation checklist"));
            row.put("targets",gaps.isEmpty()?List.of():List.of("Address the deducted criteria and meet the original saved target for "+FOCUS.get(i)+"."));
            rows.add(row);
        }
         // A model flag cannot turn a full-quality demo into an approval review.
        var byScore=Comparator.comparingInt((Map<String,Object> r)->((Number)r.get("score")).intValue());
        var best=rows.stream().max(byScore).orElseThrow();var low=rows.stream().min(byScore).orElseThrow();
        String summary=best.get("score").equals(low.get("score"))?"All five areas scored "+best.get("score")+"/20.":"Highest score: "+best.get("name")+" ("+best.get("score")+"/20). Lowest score: "+low.get("name")+" ("+low.get("score")+"/20).";
        if(demo)summary+=" DEMO - Not for approval. Scores do not establish real-world readiness."+(flagged?" Some practice evidence needs clarification.":"");
        else if(flagged)summary+=" Evidence flagged for review; not cleared for approval.";
        var result=new LinkedHashMap<String,Object>();
        result.put("parts",rows);result.put("total",total);result.put("flagged",flagged);result.put("duplicate",duplicate);result.put("summary",summary);
        result.put("demo",demo);result.put("mode",demo?"demo":"actual");result.put("scoringVersion",5);if(demo)result.put("eligibleForApproval",false);
        result.put("level",level(mode,total,80,flagged));
        return result;
    }
    static String level(Mode mode,int total,int threshold,boolean flagged){
        if(flagged)return "Needs review";

        return total>=threshold?"Threshold reached":total>=threshold-20?"Minor improvements":total>=threshold-40?"Major improvements":"Early development";
    }
    private static String description(boolean demo,int j,int n,String type,boolean blank,boolean unsupported){
        if(blank)return "No category evidence supplied; no marks awarded.";
        if(unsupported&&(j==1||j==3))return "No credit for unsupported "+type+" evidence or claimed outcomes in this mode.";
        String[] aspects=demo?new String[]{"fit to the experiment","completeness of the practice evidence","internal consistency and method","achievement of the saved target within the stated demo scenario"}:new String[]{"fit to the experiment","quality and traceability of actual evidence","research and implementation","supported achievement of the saved target"};
        return n==5?"Full credit for "+aspects[j]+".":n==0?"No credit demonstrated for "+aspects[j]+".":"Partial credit for "+aspects[j]+"; "+(5-n)+" of 5 points remain.";
    }
    private static String action(boolean demo,int i,int j,String type,boolean blank){
        String focus=FOCUS.get(i);
        if(blank)return "Supply category evidence for "+focus+".";
        return switch(j){
            case 0 -> "Connect the "+focus+" directly to the saved experiment and project problem.";
            case 1 -> demo?"Complete the "+focus+" with sample size, inputs, method and results; label simulated data.":"Provide traceable, authentic records for "+focus+" with method and provenance.";
            case 2 -> demo?"Reconcile calculations, totals, assumptions and findings in the "+focus+".":"Document the research and actual execution supporting the "+focus+".";
            default -> "Compare "+focus+" against the exact saved target; show measured or "+(demo?"clearly simulated":"verifiable")+" progress and address any shortfall.";
        };
    }
}
