package com.startupbridge.ai;

import com.startupbridge.entity.Role;
import com.startupbridge.entity.Startup;
import com.startupbridge.entity.User;
import com.startupbridge.repository.StartupRepository;
import com.startupbridge.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class AgentToolDispatcher {

    private final StartupRepository startupRepo;
    private final UserRepository userRepo;

    public AgentToolDispatcher(StartupRepository startupRepo, UserRepository userRepo) {
        this.startupRepo = startupRepo;
        this.userRepo = userRepo;
    }

    public record ToolResult(
            String toolName,
            String summary,
            List<Map<String, Object>> cards,
            List<Map<String, Object>> sources,
            Map<String, Object> rawData
    ) {}

    /**
     * Search startups in StartupBridge MySQL Database.
     */
    public ToolResult searchStartupsDb(String query, String industry, String stage) {
        String q = (query != null) ? query.trim().toLowerCase() : "";
        String ind = (industry != null) ? industry.trim().toLowerCase() : "";
        String stg = (stage != null) ? stage.trim().toLowerCase() : "";

        List<Startup> all = startupRepo.findByStatusOrderByCreatedAtDesc("APPROVED");
        List<Startup> matched = all.stream().filter(s -> !s.isStealth()).filter(s -> {
            boolean matchQ = q.isBlank()
                    || (s.getName() != null && s.getName().toLowerCase().contains(q))
                    || (s.getIndustry() != null && s.getIndustry().toLowerCase().contains(q))
                    || (s.getProblem() != null && s.getProblem().toLowerCase().contains(q))
                    || (s.getSolution() != null && s.getSolution().toLowerCase().contains(q));

            boolean matchInd = ind.isBlank()
                    || (s.getIndustry() != null && s.getIndustry().toLowerCase().contains(ind));

            boolean matchStg = stg.isBlank()
                    || (s.getFundingStage() != null && s.getFundingStage().toLowerCase().contains(stg));

            return matchQ && matchInd && matchStg;
        }).limit(10).toList();

        List<Map<String, Object>> cards = new ArrayList<>();
        for (Startup s : matched) {
            Map<String, Object> card = new LinkedHashMap<>();
            card.put("type", "startup");
            card.put("id", s.getId());
            card.put("name", s.getName());
            card.put("sector", Objects.toString(s.getIndustry(), "Not provided"));
            card.put("round", Objects.toString(s.getFundingStage(), "Not provided"));
            card.put("funding", s.getFundingRequired() != null ? "₹" + formatCurrency(s.getFundingRequired()) : "Undisclosed");
            card.put("valuation", s.getValuation() != null ? "₹" + formatCurrency(s.getValuation()) : "N/A");
            card.put("location", Objects.toString(s.getLocation(), "Not provided"));
            card.put("summary", Objects.toString(s.getProblem(), "Not provided"));
            card.put("source", "StartupBridge Database");
            card.put("sourceType", "STARTUPBRIDGE_DB");
            card.put("onPlatform", true);
            card.put("actions", List.of("View Profile", "Connect", "Save"));
            cards.add(card);
        }

        List<Map<String, Object>> sources = List.of(
                Map.of("type", "STARTUPBRIDGE_DB", "label", "StartupBridge Verified Database", "count", matched.size())
        );

        String summary = matched.isEmpty()
                ? "No approved startups found in the StartupBridge database matching criteria."
                : "Found " + matched.size() + " registered startup(s) on StartupBridge.";

        return new ToolResult("search_startups_db", summary, cards, sources, Map.of("count", matched.size()));
    }

    /**
     * Search investors in StartupBridge MySQL Database.
     */
    public ToolResult searchInvestorsDb(String query, String industry, Long minTicket, Long maxTicket) {
        String q = (query != null) ? query.trim().toLowerCase() : "";
        String ind = (industry != null) ? industry.trim().toLowerCase() : "";

        List<User> investors = userRepo.findByRole(Role.INVESTOR);
        List<User> matched = investors.stream().filter(u -> {
            boolean matchQ = q.isBlank()
                    || (u.getName() != null && u.getName().toLowerCase().contains(q))
                    || (u.getOrganization() != null && u.getOrganization().toLowerCase().contains(q))
                    || (u.getIndustryPreferences() != null && u.getIndustryPreferences().toLowerCase().contains(q))
                    || (u.getBio() != null && u.getBio().toLowerCase().contains(q));

            boolean matchInd = ind.isBlank()
                    || (u.getIndustryPreferences() != null && u.getIndustryPreferences().toLowerCase().contains(ind));

            boolean matchRange = true;
            if (minTicket != null && u.getInvestmentMax() != null && u.getInvestmentMax() < minTicket) matchRange = false;
            if (maxTicket != null && u.getInvestmentMin() != null && u.getInvestmentMin() > maxTicket) matchRange = false;

            return matchQ && matchInd && matchRange;
        }).limit(10).toList();

        List<Map<String, Object>> cards = new ArrayList<>();
        for (User u : matched) {
            Map<String, Object> card = new LinkedHashMap<>();
            card.put("type", "investor");
            card.put("id", u.getId());
            card.put("name", u.getName());
            card.put("organization", Objects.toString(u.getOrganization(), "Not provided"));
            card.put("investorType", Objects.toString(u.getInvestorType(), "Not provided"));
            card.put("sector", Objects.toString(u.getIndustryPreferences(), "Not provided"));
            String minS = u.getInvestmentMin() != null ? "₹" + formatCurrency(u.getInvestmentMin()) : "Undisclosed";
            String maxS = u.getInvestmentMax() != null ? "₹" + formatCurrency(u.getInvestmentMax()) : "Undisclosed";
            card.put("ticketRange", minS + " – " + maxS);
            card.put("location", Objects.toString(u.getLocationPreferences(), "Not provided"));
            card.put("source", "StartupBridge Database");
            card.put("sourceType", "STARTUPBRIDGE_DB");
            card.put("onPlatform", true);
            card.put("actions", List.of("View Profile", "Connect"));
            cards.add(card);
        }

        List<Map<String, Object>> sources = List.of(
                Map.of("type", "STARTUPBRIDGE_DB", "label", "StartupBridge Registered Investors", "count", matched.size())
        );

        String summary = matched.isEmpty()
                ? "No registered investors found matching this thesis."
                : "Found " + matched.size() + " investor(s) on StartupBridge matching your criteria.";

        return new ToolResult("search_investors_db", summary, cards, sources, Map.of("count", matched.size()));
    }

    /**
     * Cross-reference external entities against StartupBridge MySQL database.
     */
    public ToolResult crossReferencePlatform(List<String> names) {
        List<Map<String, Object>> registered = new ArrayList<>();
        List<Startup> allStartups = startupRepo.findAll();
        List<User> allInvestors = userRepo.findAll();

        for (String name : names) {
            if (name == null || name.isBlank()) continue;
            String n = name.trim().toLowerCase();

            Optional<Startup> sMatch = allStartups.stream().filter(s -> !s.isStealth() && "APPROVED".equals(s.getStatus()))
                    .filter(s -> s.getName() != null && s.getName().toLowerCase().contains(n))
                    .findFirst();

            if (sMatch.isPresent()) {
                Startup s = sMatch.get();
                Map<String, Object> card = new LinkedHashMap<>();
                card.put("type", "startup");
                card.put("id", s.getId());
                card.put("name", s.getName());
                card.put("sector", s.getIndustry());
                card.put("onPlatform", true);
                card.put("source", "StartupBridge Database");
                card.put("sourceType", "STARTUPBRIDGE_DB");
                card.put("actions", List.of("View Profile", "Connect"));
                registered.add(card);
                continue;
            }

            Optional<User> uMatch = allInvestors.stream()
                    .filter(u -> (u.getName() != null && u.getName().toLowerCase().contains(n))
                            || (u.getOrganization() != null && u.getOrganization().toLowerCase().contains(n)))
                    .findFirst();

            if (uMatch.isPresent()) {
                User u = uMatch.get();
                Map<String, Object> card = new LinkedHashMap<>();
                card.put("type", "investor");
                card.put("id", u.getId());
                card.put("name", u.getName());
                card.put("organization", u.getOrganization());
                card.put("onPlatform", true);
                card.put("source", "StartupBridge Database");
                card.put("sourceType", "STARTUPBRIDGE_DB");
                card.put("actions", List.of("View Profile", "Connect"));
                registered.add(card);
            }
        }

        String summary = registered.size() + " of " + names.size() + " checked entities are registered on StartupBridge.";
        return new ToolResult("cross_reference_platform", summary, registered, List.of(), Map.of("matchCount", registered.size()));
    }

    /**
     * Get platform statistics.
     */
    public Map<String, Object> getPlatformStats() {
        long startups = startupRepo.count();
        long approved = startupRepo.countByStatus("APPROVED");
        long investors = userRepo.countByRole(Role.INVESTOR);
        long founders = userRepo.countByRole(Role.ENTREPRENEUR);

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalStartups", startups);
        stats.put("approvedStartups", approved);
        stats.put("investors", investors);
        stats.put("founders", founders);
        return stats;
    }

    private String formatCurrency(Long val) {
        if (val == null) return "0";
        if (val >= 10000000) {
            double cr = val / 10000000.0;
            return String.format(Locale.US, "%.1f Cr", cr).replaceAll("\\.0 Cr", " Cr");
        }
        if (val >= 100000) {
            double l = val / 100000.0;
            return String.format(Locale.US, "%.1f L", l).replaceAll("\\.0 L", " L");
        }
        return String.valueOf(val);
    }
}
