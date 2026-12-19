package com.startupbridge.review;

import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** Narrow canonicalization for score stability. Never used for original snapshots or transfer authorization. */
final class ScoringEvidence {
    private ScoringEvidence() {}
    // Only a standalone, bare domain list and the specific non-evidentiary caveat.
    // No free-form text, URL path, invented results, or missing work is removed.
    private static final String DOMAIN = "(?:https?://)?(?:[a-z0-9-]+\\.)+[a-z]{2,}(?:/)?";
    private static final String SOURCES = "Sources for verification are "+DOMAIN+"(?:[ \\t]*(?:,|and)[ \\t]*"+DOMAIN+")*\\.";
    private static final String CAVEAT = "Their current feature availability needs independent verification\\.";
    private static final Pattern NEUTRAL = Pattern.compile("(?i)^(?:"+CAVEAT+"|"+SOURCES+"(?:[ \\t]+"+CAVEAT+")?)$");
    static String normalize(String answer) {
        String original=answer.replace("\r\n","\n").replace('\r','\n').strip();
        var lines=original.lines().map(String::stripTrailing).toList();
        int end=lines.size();
        // Only trailing lines, never a statement embedded within substantive evidence.
        while(end>0&&(lines.get(end-1).isBlank()||NEUTRAL.matcher(lines.get(end-1).strip()).matches()))end--;
        String canonical=String.join("\n",lines.subList(0,end)).strip();
        return canonical.isBlank()?original:canonical;
    }
    static List<String> normalize(List<String> answers){return answers.stream().map(ScoringEvidence::normalize).toList();}
    static boolean reusable(Map<String,Object> cached,String fingerprint,String version){
        return fingerprint.equals(cached.get("scoringFingerprint"))
            && version.equals(cached.get("promptVersion"))
            && Boolean.FALSE.equals(cached.get("crossStartup"))
            && cached.get("provider") instanceof String && cached.get("model") instanceof String
            && cached.get("total") instanceof Number && cached.get("parts") instanceof List<?> parts && parts.size()==5;
    }
}
