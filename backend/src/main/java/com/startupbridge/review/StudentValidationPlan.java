package com.startupbridge.review;
import java.util.*;

/** Server-owned achievable student experiment targets; AI supplies project-specific topic phrases only. */
final class StudentValidationPlan {
    static final String HEADER = "Validation objectives";
    static final String TOPIC_PROMPT = "Return only a JSON object with a topics array of exactly five short noun phrases (each 3-100 characters, no numbers, instructions or newlines). In order: existing alternatives to the idea; the key user problem; the core prototype feature; likely users for feedback; the proposed revenue mechanism or cost-saving model. Tailor each phrase to the supplied project, not generic examples. Do not invent research or requirements.";
    static boolean simplified(String plan){return plan != null && plan.startsWith(HEADER+"\n");}
    static String render(List<String> topics){
        if(topics.size()!=5)throw new IllegalArgumentException("Five topics required");
        for(String t:topics)if(t==null||t.strip().length()<3||t.length()>100||t.matches("(?s).*[\\r\\n\\p{Cntrl}].*"))throw new IllegalArgumentException("Invalid topic");
        return HEADER+"\n"+String.join("\n",List.of(
            "1. Originality — Compare two existing solutions related to "+topics.get(0)+" and explain one meaningful difference in your idea.",
            "2. Problem validation — Ask at least three potential users about "+topics.get(1)+". Summarize their actual responses and your conclusion.",
            "3. Technical feasibility — Demonstrate "+topics.get(2)+" with a basic prototype or executed simulation. Describe three functional tests, expected and observed results, and any failures.",
            "4. Customer validation — Ask at least three "+topics.get(3)+" for feedback on the idea or prototype. Summarize actual responses and one improvement.",
            "5. Business feasibility — Explain "+topics.get(4)+" with reasonable cost and revenue or savings assumptions, basic calculations and a conclusion. No actual sales required."
        ));
    }
}
