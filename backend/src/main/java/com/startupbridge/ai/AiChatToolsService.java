package com.startupbridge.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.startupbridge.entity.Opportunity;
import com.startupbridge.entity.Role;
import com.startupbridge.entity.Startup;
import com.startupbridge.entity.User;
import com.startupbridge.repository.OpportunityRepository;
import com.startupbridge.repository.StartupRepository;
import org.springframework.data.domain.PageRequest;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Backend data tools for the StartupBridge AI assistant.
 *
 * Gemini decides WHEN a tool is needed from natural language; these methods
 * provide the authoritative data (Java clock, MySQL via existing
 * services/repositories). Every user-scoped tool filters by the authenticated
 * user — Gemini can never bypass backend authorization. No web search here.
 */
@Service
public class AiChatToolsService {

    private static final Logger log = LoggerFactory.getLogger(AiChatToolsService.class);

    private final StartupRepository startups;
    private final OpportunityRepository opportunities;
    private final AgentToolDispatcher agentTools;
    @org.springframework.beans.factory.annotation.Autowired private org.springframework.jdbc.core.JdbcTemplate db;
    private final ObjectMapper mapper = new ObjectMapper();

    public AiChatToolsService(StartupRepository startups,
                              OpportunityRepository opportunities, AgentToolDispatcher agentTools) {
        this.startups = startups;
        this.opportunities = opportunities;
        this.agentTools = agentTools;
    }

    /** OpenAI-compatible schemas for every tool Gemini may call. */
    public List<LlmClient.ToolDef> schemas() { return schemas(null); }
    public List<LlmClient.ToolDef> schemas(User user) {
        List<LlmClient.ToolDef> defs = new ArrayList<>();
        defs.add(def("get_current_datetime", "Current date and time from the server clock. Use for any question about today, now, date, time, day of week, tomorrow or yesterday.",
                Map.of("type", "object", "properties", Map.of(
                        "timezone", Map.of("type", "string", "description", "IANA timezone, e.g. Asia/Kolkata, America/New_York, Europe/London. Defaults to Asia/Kolkata.")))));
        defs.add(def("get_my_profile", "The authenticated user's own StartupBridge profile (name, role, bio, preferences). Never other users.",
                Map.of("type", "object", "properties", Map.of())));
        defs.add(def("get_my_startups", "Startups owned by the authenticated entrepreneur. Empty for investors.",
                Map.of("type", "object", "properties", Map.of())));
        if(admin(user))defs.add(def("get_platform_stats", "Aggregate StartupBridge deployment stats (approved startups, investors).",
                Map.of("type", "object", "properties", Map.of())));
        if(owned(user))defs.add(def("search_startups", "Search approved startups on this StartupBridge deployment.",
                Map.of("type", "object", "properties", Map.of(
                        "query", Map.of("type", "string", "description", "Keywords, e.g. fintech seed."),
                        "industry", Map.of("type", "string"),
                        "stage", Map.of("type", "string"))),
                List.of("query")));
        if(admin(user))defs.add(def("search_investors", "Search registered investors on this StartupBridge deployment.",
                Map.of("type", "object", "properties", Map.of(
                        "query", Map.of("type", "string", "description", "Keywords, e.g. angel fintech."),
                        "industry", Map.of("type", "string"))),
                List.of("query")));
        defs.add(def("get_opportunities", "Open ecosystem opportunities (grants, accelerators, programs).",
                Map.of("type", "object", "properties", Map.of(
                        "query", Map.of("type", "string", "description", "Optional focus keywords.")))));
        return defs;
    }

    private LlmClient.ToolDef def(String name, String desc, Map<String, Object> schema) {
        return new LlmClient.ToolDef(name, desc, schema);
    }

    private LlmClient.ToolDef def(String name, String desc, Map<String, Object> schema, List<String> required) {
        Map<String, Object> withReq = new LinkedHashMap<>(schema);
        withReq.put("required", required);
        return new LlmClient.ToolDef(name, desc, withReq);
    }

    /** Executes one model-requested call. Returns JSON for the follow-up turn. */
    public String execute(User user, String toolName, Map<String, Object> args) {
        try {
            Map<String, Object> safe = args == null ? Map.of() : args;
            return switch (toolName) {
                case "get_current_datetime" -> currentDateTime(str(safe.get("timezone"), "Asia/Kolkata"));
                case "get_my_profile" -> myProfile(user);
                case "get_my_startups" -> myStartups(user);
                case "get_platform_stats" -> admin(user)?toJson(Map.of("accountsByRole",db.queryForList("select role,count(*) as total from users where account_status='ACTIVE' group by role"))):"{\"error\":\"Account statistics are restricted to administrators\"}";
                case "search_startups" -> !owned(user)?"{\"error\":\"Sign in to discover startups\"}":searchStartups(str(safe.get("query"), ""), str(safe.get("industry"), null), str(safe.get("stage"), null));
                case "search_investors" -> !admin(user)?"{\"error\":\"Restricted account directory\"}":searchInvestors(str(safe.get("query"), ""), str(safe.get("industry"), null));
                case "get_opportunities" -> opportunities(str(safe.get("query"), ""));
                default -> "{\"error\":\"unknown tool: " + toolName + "\"}";
            };
        } catch (Exception e) {
            log.warn("AI tool {} failed", toolName);
            return "{\"error\":\"tool temporarily unavailable\"}";
        }
    }

    /** Structured cards/sources for the chat response, derived from tool outputs. */
    public void collectCards(String toolName, String toolJson, List<Map<String, Object>> cards, List<Map<String, Object>> sources) {
        try {
            if (toolJson == null || toolJson.contains("\"error\"")) return;
            Map<?, ?> parsed = mapper.readValue(toolJson, Map.class);
            Object items = parsed.get("items");
            if (items instanceof List<?> list) {
                int shown = 0;
                for (Object o : list) {
                    if (shown >= 5 || !(o instanceof Map<?, ?> m)) continue;
                    Map<String, Object> card = new LinkedHashMap<>();
                    card.put("type", toolName.equals("get_my_matches") || toolName.startsWith("search_") ? "match" : "info");
                    card.put("name", str(m.get("name"), "—"));
                    if (m.get("score") != null) card.put("score", m.get("score"));
                    if (m.get("industry") != null) card.put("industry", m.get("industry"));
                    if (m.get("detail") != null) card.put("detail", m.get("detail"));
                    cards.add(card);
                    shown++;
                }
                if (shown > 0) sources.add(Map.of("type", "STARTUPBRIDGE_DB", "label", "StartupBridge Database"));
            } else if (parsed.containsKey("count") || parsed.containsKey("total")) {
                sources.add(Map.of("type", "STARTUPBRIDGE_DB", "label", "StartupBridge Database"));
            }
        } catch (Exception ignored) { /* cards are decorative; reply text carries the data */ }
    }

    private String currentDateTime(String zoneId) {
        ZoneId zone;
        try {
            zone = ZoneId.of(zoneId == null || zoneId.isBlank() ? "Asia/Kolkata" : zoneId.trim());
        } catch (Exception e) {
            zone = ZoneId.of("Asia/Kolkata");
        }
        ZonedDateTime now = ZonedDateTime.now(zone);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("timezone", zone.getId());
        m.put("iso", now.toOffsetDateTime().toString());
        m.put("date", now.format(DateTimeFormatter.ofPattern("EEEE, MMMM d, yyyy", Locale.ENGLISH)));
        m.put("time", now.format(DateTimeFormatter.ofPattern("h:mm a", Locale.ENGLISH)));
        m.put("dayOfWeek", now.getDayOfWeek().toString());
        m.put("shortZone", now.format(DateTimeFormatter.ofPattern("z", Locale.ENGLISH)));
        m.put("utcOffset", now.getOffset().toString());
        m.put("tomorrow", now.plusDays(1).format(DateTimeFormatter.ofPattern("EEEE, MMMM d, yyyy", Locale.ENGLISH)));
        m.put("yesterday", now.minusDays(1).format(DateTimeFormatter.ofPattern("EEEE, MMMM d, yyyy", Locale.ENGLISH)));
        return toJson(m);
    }

    private boolean admin(User user){return owned(user)&&user.getRole()==Role.ADMIN;}
    private String myProfile(User user) {
        if (!owned(user)) return "{\"error\":\"sign in to view your profile\"}";
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", safe(user.getName()));
        m.put("email", safe(user.getEmail()));
        m.put("role", user.getRole() == null ? "" : user.getRole().name());
        if(user.getRole()==Role.STUDENT){
            var profile=db.queryForList("select college,department,academic,skills,interests,linkedin,github from campus_profile where uid=?",user.getId());
            m.put("educationAndProfile",profile.isEmpty()?Map.of():profile.getFirst());
            m.put("collegeIdVerified",!db.queryForList("select uid from student_identity where uid=? and outcome='APPROVED'",user.getId()).isEmpty());
            m.put("verifiedEducation",db.queryForList("select grad_year,department,outcome from student_identity where uid=?",user.getId()));
            if(!profile.isEmpty()){var fields=profile.getFirst();long present=List.of("college","department","academic","skills","interests").stream().filter(k->fields.get(k)!=null&&!fields.get(k).toString().isBlank()).count();m.put("requiredProfileFieldsCompleted",present+"/5");m.put("profileCompletionPercent",present*20);}
            m.put("ownedIdeas",db.queryForList("select title,sector from campus_idea where owner_id=?",user.getId()));
            m.put("teams",db.queryForList("select i.title,t.kind,(select count(*) from campus_team m where m.idea=i.id and m.kind in ('OWNER','MEMBER')) as members from campus_team t join campus_idea i on i.id=t.idea where t.uid=? and t.kind in ('OWNER','MEMBER')",user.getId()));
            m.put("officialAssessments",db.queryForList("select total,decision from campus_test where author=? and project<0 order by id desc limit 3",user.getId()));
            m.put("pendingInvitations",db.queryForObject("select count(*) from campus_team where uid=? and kind='INVITE_V2'",Integer.class,user.getId()));
            return toJson(m);
        }
        m.put("bio", safe(user.getBio()));
        m.put("organization", safe(user.getOrganization()));
        m.put("location", safe(user.getLocationPreferences()));
        m.put("designation", safe(user.getDesignation()));
        m.put("investorType", safe(user.getInvestorType()));
        m.put("industryPreferences", safe(user.getIndustryPreferences()));
        m.put("stagePreferences", safe(user.getStagePreferences()));
        m.put("investmentStrategy", safe(user.getInvestmentStrategy()));
        m.put("verificationStatus", safe(user.getVerificationStatus()));
        m.put("profileCompletion", user.getProfileCompletion());
        if(user.getRole()==Role.INVESTOR){
            m.put("watchlist",db.queryForList("select s.name,s.status from sb_watch w join startups s on s.id=w.sid where w.viewer=? and s.status='APPROVED'",user.getId()));
            m.put("investmentRequests",db.queryForList("select s.name,r.status from investment_requests r join startups s on s.id=r.startup_id where r.investor_id=?",user.getId()));
        }else if(user.getRole()==Role.ENTREPRENEUR){
            m.put("investmentRequests",db.queryForList("select s.name,r.status from investment_requests r join startups s on s.id=r.startup_id where s.founder_id=?",user.getId()));
        }
        return toJson(m);
    }

    private String myStartups(User user) {
        if (!owned(user)) return "{\"error\":\"sign in to view your startups\"}";
        if (user.getRole() != Role.ENTREPRENEUR) return "{\"startups\":[],\"note\":\"Only entrepreneurs own startups.\"}";
        List<Map<String, Object>> items = new ArrayList<>();
        try {
            for (Startup s : startups.findByFounderOrderByCreatedAtDesc(user)) {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("name", safe(s.getName()));
                m.put("industry", safe(s.getIndustry()));
                m.put("stage", safe(s.getFundingStage()));
                m.put("status", safe(s.getStatus()));
                m.put("problem", safe(s.getProblem()));
                m.put("solution", safe(s.getSolution()));
                m.put("targetCustomers", safe(s.getTargetCustomers()));
                m.put("fundingRequired", s.getFundingRequired());
                items.add(m);
            }
        } catch (Exception e) {
            return "{\"error\":\"startup data temporarily unavailable\"}";
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("count", items.size());
        out.put("items", items);
        return toJson(out);
    }


    private String searchStartups(String query, String industry, String stage) {
        AgentToolDispatcher.ToolResult r = agentTools.searchStartupsDb(
                query == null ? "" : query, emptyToNull(industry), emptyToNull(stage));
        return toolResultJson(r);
    }

    private String searchInvestors(String query, String industry) {
        AgentToolDispatcher.ToolResult r = agentTools.searchInvestorsDb(
                query == null ? "" : query, emptyToNull(industry), null, null);
        return toolResultJson(r);
    }

    /** Open ecosystem opportunities from the StartupBridge catalogue (DB only). */
    private String opportunities(String query) {
        String q = query == null ? "" : query.trim().toLowerCase(java.util.Locale.ROOT);
        List<Map<String, Object>> items = new ArrayList<>();
        try {
            List<Opportunity> pool = opportunities.findByStatusOrderByDeadlineAsc("OPEN", PageRequest.of(0, 200));
            for (Opportunity o : pool) {
                if (items.size() >= 8) break;
                String hay = (safe(o.getTitle()) + " " + safe(o.getDescription()) + " "
                        + safe(o.getIndustry()) + " " + safe(o.getType()) + " " + safe(o.getCountry())).toLowerCase(java.util.Locale.ROOT);
                boolean hit = q.isBlank();
                if (!hit) {
                    for (String w : q.split("\\s+")) {
                        if (w.length() > 3 && hay.contains(w)) { hit = true; break; }
                    }
                }
                if (!hit) continue;
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("name", safe(o.getTitle()));
                m.put("industry", safe(o.getIndustry()));
                m.put("detail", safe(o.getBenefit()) + (o.getDeadline() == null ? "" : " | Deadline: " + o.getDeadline()));
                items.add(m);
            }
        } catch (Exception e) {
            return "{\"error\":\"opportunity data temporarily unavailable\"}";
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("count", items.size());
        out.put("items", items);
        return toJson(out);
    }

    private String toolResultJson(AgentToolDispatcher.ToolResult r) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("summary", r.summary());
        out.put("count", r.cards().size());
        List<Map<String, Object>> items = new ArrayList<>();
        for (Map<String, Object> c : r.cards()) {
            if (items.size() >= 8) break;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", str(c.getOrDefault("name", c.get("title")), "—"));
            m.put("industry", str(c.get("industry"), ""));
            m.put("detail", str(c.getOrDefault("snippet", c.get("summary")), ""));
            items.add(m);
        }
        out.put("items", items);
        return toJson(out);
    }

    private boolean owned(User user) {
        return user != null && user.getId() != null && "ACTIVE".equalsIgnoreCase(user.getAccountStatus());
    }

    private String safe(String v) {
        return v == null ? "" : v;
    }

    private String str(Object v, String fallback) {
        if (v == null) return fallback == null ? "" : fallback;
        String s = String.valueOf(v);
        return s.isBlank() && fallback != null ? fallback : s;
    }

    private String emptyToNull(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }

    private String toJson(Object o) {
        try {
            return mapper.writeValueAsString(o);
        } catch (Exception e) {
            return "{}";
        }
    }

}
