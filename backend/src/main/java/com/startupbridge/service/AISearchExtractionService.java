package com.startupbridge.service;

import com.startupbridge.entity.*;
import com.startupbridge.repository.OpportunityRepository;
import com.startupbridge.repository.StartupRepository;
import com.startupbridge.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Natural-language → structured filter extraction ("semantic search") with
 * grouped results across startups, investors and opportunities.
 */
@Service
public class AISearchExtractionService {

    public record SearchQuery(String raw, String industry, String stage, String country, String city,
                              Long minAmount, Long maxAmount, Long minValuation, Long maxValuation, List<String> keywords) {}

    private static final List<String> KNOWN_INDUSTRIES = List.of(
            "ai", "artificial intelligence", "machine learning", "fintech", "financial", "saas", "software",
            "healthtech", "healthcare", "medtech", "edtech", "education", "agritech", "agriculture", "cleantech",
            "climate", "renewable", "energy", "ecommerce", "e-commerce", "retail", "marketplace", "deeptech",
            "deep tech", "blockchain", "web3", "crypto", "cybersecurity", "security", "logistics", "supply chain",
            "iot", "hardware", "spacetech", "space", "drones", "drone", "biotech", "gaming", "media", "entertainment",
            "foodtech", "food", "mobility", "ev", "electric vehicle", "govtech", "legaltech", "proptech", "martech",
            "adtech", "hrtech", "insurtech", "insurance", "semiconductor", "chips", "robotics", "vr", "ar",
            "augmented reality", "virtual reality", "metaverse", "genai", "generative ai", "analytics", "cloud",
            "cybersecurity", "travel", "hospitality", "manufacturing", "construction", "automotive", "fintech");

    private static final List<String> KNOWN_CITIES = List.of(
            "bangalore", "bengaluru", "mumbai", "delhi", "noida", "gurgaon", "gurugram", "pune", "hyderabad",
            "chennai", "kolkata", "ahmedabad", "jaipur", "lucknow", "kochi", "kozhikode", "indore", "surat",
            "new york", "san francisco", "london", "singapore", "dubai", "berlin", "toronto", "washington",
            "san diego", "austin", "boston", "seattle", "amsterdam", "paris", "mexico city", "sao paulo");

    private static final List<String> KNOWN_COUNTRIES = List.of(
            "india", "usa", "us", "united states", "america", "uk", "united kingdom", "singapore", "uae",
            "germany", "france", "canada", "australia", "israel", "netherlands", "japan", "china", "indonesia");

    private final StartupRepository startups;
    private final UserRepository users;
    private final OpportunityRepository opportunities;
    private final PrivacyService privacy;

    public AISearchExtractionService(StartupRepository startups, UserRepository users,
                                     OpportunityRepository opportunities, PrivacyService privacy) {
        this.startups = startups;
        this.users = users;
        this.opportunities = opportunities;
        this.privacy = privacy;
    }

    public SearchQuery extract(String rawQuery) {
        String q = rawQuery == null ? "" : rawQuery.toLowerCase(Locale.ROOT).replaceAll("[\\p{Punct}]+", " ").replaceAll("\\s+", " ").trim();
        if (q.isBlank()) return new SearchQuery(q, null, null, null, null, null, null, null, null, List.of());

        String industry = null;
        String[] words = q.split(" ");
        for (int i = 0; i < words.length; i++) {
            String w = words[i];
            if (w.length() < 2) continue;
            // two-word industries such as "machine learning", "artificial intelligence"
            String pair = w + " " + (i + 1 < words.length ? words[i + 1] : "");
            Optional<String> hit = KNOWN_INDUSTRIES.stream().filter(in -> in.equals(pair)).findFirst();
            if (hit.isEmpty()) hit = KNOWN_INDUSTRIES.stream().filter(in -> in.equals(w)).findFirst();
            if (hit.isPresent()) { industry = hit.get(); break; }
        }

        String stage = null;
        if (q.contains("series a") || q.contains("series-a")) stage = "SERIES A";
        else if (q.contains("series b") || q.contains("series-b")) stage = "SERIES B";
        else if (q.contains("series c") || q.contains("series-c")) stage = "SERIES C";
        else if (q.contains("pre-seed") || q.contains("pre seed")) stage = "PRE-SEED";
        else if (q.contains("growth stage") || q.contains("growth")) stage = "GROWTH";
        else if (q.contains("late stage") || q.contains("late-stage") || q.contains("late")) stage = "LATE";
        else if (q.contains("seed")) stage = "SEED";
        else if (q.contains("idea")) stage = "IDEA";

        String country = KNOWN_COUNTRIES.stream().filter(q::contains).findFirst().orElse(null);
        String city = KNOWN_CITIES.stream().filter(c -> q.contains(c)).findFirst().orElse(null);

        Long[] amounts = parseAmounts(q);
        Long minAmount = null, maxAmount = null;
        if (q.contains("under") || q.contains("less than") || q.contains("upto") || q.contains("up to")) maxAmount = amounts[1];
        if (q.contains("over") || q.contains("above") || q.contains("more than") || q.contains("minimum")) minAmount = amounts[0];
        if (quantitativeRange(q)) { minAmount = amounts[0]; maxAmount = amounts[1]; }

        List<String> keywords = new ArrayList<>();
        for (String w : words) {
            if (w.length() < 3 || STOPWORDS.contains(w) || w.equals(industry) || w.equals(stage == null ? null : stage.toLowerCase())
                    || (country != null && w.equals(country)) || (city != null && w.equals(city))) continue;
            if (!keywords.contains(w)) keywords.add(w);
        }
        if (keywords.size() > 6) keywords = keywords.subList(0, 6);
        return new SearchQuery(rawQuery, industry, stage, country, city, minAmount, maxAmount, null, null, keywords);
    }

    private boolean quantitativeRange(String q) {
        return q.contains("between") || q.contains("from") && q.contains("to") && q.matches(".*\\d.*\\d+.*");
    }

    /** returns {primary, secondary} amount in rupees when two figures are mentioned */
    private Long[] parseAmounts(String q) {
        Pattern p = Pattern.compile("(\\d+(?:\\.\\d+)?)\\s*(crore|crs?|cr|million|mn|lakh|\\u20b9|rs\\.?)?");
        Matcher m = p.matcher(q);
        List<Long> amounts = new ArrayList<>();
        while (m.find()) {
            String unit = m.group(2) == null ? "" : m.group(2).toLowerCase(Locale.ROOT);
            double num;
            try { num = Double.parseDouble(m.group(1)); } catch (Exception e) { continue; }
            long rupees;
            if (unit.startsWith("cr")) rupees = (long) (num * 10_000_000L);
            else if (unit.startsWith("m") || unit.startsWith("mn")) rupees = (long) (num * 1_000_000L);
            else if (unit.startsWith("l")) rupees = (long) (num * 100_000L);
            else if (unit.equals("\u20b9") || unit.startsWith("rs")) rupees = (long) num;
            else rupees = (long) (num * 100_000L); // bare number treated as lakh
            amounts.add(rupees);
        }
        if (amounts.isEmpty()) return new Long[]{null, null};
        if (amounts.size() >= 2) return new Long[]{Math.min(amounts.get(0), amounts.get(1)), Math.max(amounts.get(0), amounts.get(1))};
        return new Long[]{amounts.get(0), amounts.get(0)};
    }

    public Map<String, Object> search(String rawQuery, int limit, User viewer) {
        SearchQuery sq = extract(rawQuery);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("parsed", Map.of(
                "industry", Objects.toString(sq.industry(), ""),
                "stage", Objects.toString(sq.stage(), ""),
                "country", Objects.toString(sq.country(), ""),
                "city", Objects.toString(sq.city(), ""),
                "minAmount", Objects.toString(sq.minAmount(), ""),
                "maxAmount", Objects.toString(sq.maxAmount(), ""),
                "keywords", sq.keywords()));
        out.put("startups", searchStartups(sq, limit, viewer));
        out.put("investors", searchInvestors(sq, limit, viewer));
        out.put("opportunities", searchOpportunities(sq, limit));
        return out;
    }

    public List<Map<String, Object>> searchStartups(SearchQuery sq, int limit, User viewer) {
        return startups.findByStatusOrderByCreatedAtDesc("APPROVED",
                org.springframework.data.domain.PageRequest.of(0, Math.min(1000, Math.max(50, limit * 5))))
                .stream().filter(s -> !s.isStealth() && matches(sq, s))
                .filter(s -> privacy.isDiscoverable(viewer, s.getFounder()))
                .limit(limit).map(s -> startupMap(s, viewer)).toList();
    }

    public List<Map<String, Object>> searchInvestors(SearchQuery sq, int limit, User viewer) {
        return users.findByRole(Role.INVESTOR,
                org.springframework.data.domain.PageRequest.of(0, Math.min(500, Math.max(25, limit * 5))))
                .stream().filter(u -> invMatches(sq, u))
                .filter(u -> privacy.isDiscoverable(viewer, u))
                .limit(limit).map(u -> {
                    Map<String, Object> m = new LinkedHashMap<>(privacy.investorCard(u, viewer));
                    m.put("type", "INVESTOR");
                    return m;
                }).toList();
    }

    public List<Map<String, Object>> searchOpportunities(SearchQuery sq, int limit) {
        return opportunities.findByStatusOrderByDeadlineAsc("OPEN",
                org.springframework.data.domain.PageRequest.of(0, Math.min(500, Math.max(25, limit * 5))))
                .stream().filter(o -> oppMatches(sq, o)).limit(limit).map(this::opportunityMap).toList();
    }

    private boolean matches(SearchQuery sq, Startup s) {
        String hay = (Objects.toString(s.getName(), "") + " " + Objects.toString(s.getIndustry(), "") + " "
                + Objects.toString(s.getCategory(), "") + " " + Objects.toString(s.getTechnology(), "") + " "
                + Objects.toString(s.getProblem(), "") + " " + Objects.toString(s.getSolution(), "") + " "
                + Objects.toString(s.getCompetitiveAdvantage(), "") + " " + Objects.toString(s.getLocation(), "") + " "
                + Objects.toString(s.getCountry(), "")).toLowerCase(Locale.ROOT);
        if (sq.industry() != null && !hay.contains(sq.industry())) return false;
        if (sq.stage() != null) {
            String st = stageKey(s.getFundingStage());
            String want = stageKey(sq.stage());
            if (!st.equals(want) && !(want.equals("seed") && st.equals("preseed")) && !(want.equals("preseed") && st.equals("seed"))) return false;
        }
        if (sq.city() != null && !(hay.contains(sq.city()) || Objects.toString(s.getLocation(), "").toLowerCase(Locale.ROOT).contains(sq.city()))) return false;
        if (sq.country() != null && !containsCountry(hay, sq.country())) return false;
        if (sq.minAmount() != null && s.getFundingRequired() != null && s.getFundingRequired() < sq.minAmount()) return false;
        if (sq.maxAmount() != null && s.getFundingRequired() != null && s.getFundingRequired() > sq.maxAmount()) return false;
        for (String k : sq.keywords()) if (!hay.contains(k)) return false;
        return true;
    }

    private boolean invMatches(SearchQuery sq, User u) {
        String hay = (Objects.toString(u.getName(), "") + " " + Objects.toString(u.getIndustryPreferences(), "") + " "
                + Objects.toString(u.getStagePreferences(), "") + " " + Objects.toString(u.getInvestmentInterests(), "")
                + " " + Objects.toString(u.getLocationPreferences(), "") + " " + Objects.toString(u.getPreferredGeography(), "")
                + " " + Objects.toString(u.getBio(), "")).toLowerCase(Locale.ROOT);
        if (sq.industry() != null && !hay.contains(sq.industry())) {
            boolean any = Arrays.stream(Objects.toString(u.getIndustryPreferences(), "").split("[,\\|;]"))
                    .anyMatch(t -> sq.industry().contains(t.trim().toLowerCase(Locale.ROOT)) || t.trim().toLowerCase(Locale.ROOT).contains(sq.industry()));
            if (!any) return false;
        }
        if (sq.country() != null && !containsCountry(hay, sq.country())) return false;
        if (sq.city() != null && !hay.contains(sq.city())) return false;
        for (String k : sq.keywords()) if (!hay.contains(k)) return false;
        return true;
    }

    private boolean oppMatches(SearchQuery sq, Opportunity o) {
        String hay = (Objects.toString(o.getTitle(), "") + " " + Objects.toString(o.getIndustry(), "") + " "
                + Objects.toString(o.getDescription(), "") + " " + Objects.toString(o.getCountry(), "") + " "
                + Objects.toString(o.getLocation(), "")).toLowerCase(Locale.ROOT);
        if (sq.industry() != null && !hay.contains(sq.industry())) return false;
        for (String k : sq.keywords()) if (!hay.contains(k)) return false;
        return true;
    }

    private boolean containsCountry(String hay, String country) {
        return hay.contains(country)
                || ("us".equals(country) && (hay.contains("usa") || hay.contains("united states")))
                || ("uae".equals(country) && hay.contains("dubai"))
                || ("uk".equals(country) && (hay.contains("london") || hay.contains("united kingdom")));
    }

    private String stageKey(String stage) {
        if (stage == null) return "";
        String s = stage.trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z]", " ");
        s = s.trim().replaceAll("\\s+", "");
        if (s.contains("seriesa")) return "seriesa";
        if (s.contains("seriesb")) return "seriesb";
        if (s.contains("seriesc")) return "seriesc";
        if (s.contains("late")) return "late";
        if (s.contains("growth")) return "growth";
        if (s.contains("preseed") || s.contains("pre")) return "preseed";
        if (s.contains("seed")) return "seed";
        if (s.contains("idea")) return "idea";
        return "";
    }

    private Map<String, Object> startupMap(Startup s, User viewer) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId());
        m.put("name", s.getName());
        m.put("industry", s.getIndustry());
        m.put("category", s.getCategory());
        m.put("fundingStage", s.getFundingStage());
        m.put("location", s.getLocation());
        m.put("country", s.getCountry());
        m.put("technology", s.getTechnology());
        m.put("fundingRequired", s.getFundingRequired());
        m.put("valuation", s.getValuation());
        m.put("problem", s.getProblem());
        m.put("solution", s.getSolution());
        m.put("foundedYear", s.getFoundedYear());
        m.put("logoUrl", s.getLogoUrl());
        m.put("founder", privacy.publicUserSummary(s.getFounder(), viewer));
        m.put("type", "STARTUP");
        return m;
    }

    private Map<String, Object> opportunityMap(Opportunity o) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", o.getId());
        m.put("title", o.getTitle());
        m.put("provider", o.getProvider());
        m.put("type", o.getType());
        m.put("country", o.getCountry());
        m.put("deadline", String.valueOf(o.getDeadline()));
        m.put("description", o.getDescription());
        m.put("url", o.getUrl());
        m.put("benefit", o.getBenefit());
        m.put("daysLeft", o.getDeadline() == null ? null : LocalDate.now().until(o.getDeadline()).getDays());
        m.put("type", "OPPORTUNITY");
        return m;
    }

    private static final Set<String> STOPWORDS = Set.of(
            "startup", "startups", "company", "companies", "investor", "investors", "funding", "raise", "raising",
            "seek", "seeking", "looking", "want", "wants", "need", "needs", "and", "the", "for", "with", "that",
            "this", "have", "has", "from", "them", "at", "in", "on", "of", "how", "much", "many", "which", "what",
            "who", "where", "when", "prefer", "interested", "round", "stage", "deal", "deals", "pitch", "good");
}