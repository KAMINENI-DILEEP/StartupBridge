package com.startupbridge.review;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.locks.ReentrantLock;

/**
 * Validation-only AI transport. Other portals retain their existing
 * integrations.
 */
@Component
final class ValidationAi {
    private static final org.slf4j.Logger LOG = org.slf4j.LoggerFactory.getLogger(ValidationAi.class);
    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8))
            .followRedirects(HttpClient.Redirect.NEVER).build();
    @Autowired(required = false)
    AssessmentSettings settings;
    @Autowired(required=false) com.startupbridge.ai.AiRouting routing;
    List<Route> activeRoutes(){
        if(routing==null||routing.saved("validation")==null)return routes;
        return routing.selected("validation").stream().map(this::route).toList();
    }
    Route route(com.startupbridge.ai.AiRouting.Route r){
        String url=r.provider().equals("Ollama")?r.base().replaceFirst("/v1$","/api/chat"):r.base()+"/chat/completions";
        return new Route(r.provider(),r.model(),r.key(),url,r.provider().equals("Ollama")?100:20,false);
    }
    String probe(com.startupbridge.ai.AiRouting.Route config){
        if (config.provider().equals("Ollama")) {
            try {
                String raw = send(route(config), TextValidation.PROMPT.strip() + "\nREVISION_SUBSET: For this synthetic connection test return exactly one part named Originality, with four integer marks and four reasons, all required fields, meaningfulChange=true, changeReason and changeQuote. Do not return other categories.",
                    "Synthetic test only: a student compared two waste collection solutions and explained a difference. Previous answer contained no comparison.", List.of(), 300000, false);
                var root = json.readTree(raw);
                var parts = root.path("parts");
                if (!parts.isArray() || parts.size()!=1 || !root.path("meaningfulChange").isBoolean() || !root.path("changeReason").isTextual() || !root.path("changeQuote").isTextual()) return "Invalid assessment structure.";
                var part = parts.get(0);
                if (!"Originality".equals(part.path("name").asText()) || !part.path("concern").isBoolean() || !part.path("marks").isArray() || part.path("marks").size()!=4 || !part.path("reasons").isArray() || part.path("reasons").size()!=4) return "Four marks and reasons required.";
                for (int i=0;i<4;i++) if (!part.path("marks").get(i).isInt() || part.path("marks").get(i).asInt()<0 || part.path("marks").get(i).asInt()>5 || !part.path("reasons").get(i).isTextual() || part.path("reasons").get(i).asText().isBlank()) return "Invalid criterion marks or reasons.";
                for (String field : List.of("next","evidenceType","relevance","relevanceReason","answerQuote","contextQuote","authorship")) if (!part.path(field).isTextual()) return "Missing assessment field: " + field;
                return null;
            } catch (InterruptedException e) { Thread.currentThread().interrupt(); return "Interrupted."; }
            catch (ProviderFailure e) { return "Provider connection failed (status " + e.status + ")."; }
            catch (Exception e) { return "Invalid assessment JSON response."; }
        }
        try{String raw=send(route(config),"Return only JSON with boolean ok equal to true.","Connection test",List.of(),Math.min(config.timeout(),120000),false);
            return json.readTree(raw).path("ok").asBoolean(false)?null:"Invalid structured JSON response.";
        }catch(InterruptedException e){Thread.currentThread().interrupt();return "Interrupted.";}catch(ProviderFailure e){return "Provider connection failed (status "+e.status+").";}catch(Exception e){return "Invalid JSON response.";}
    }
    private final Semaphore gate = new Semaphore(5, true);
    private final ArrayDeque<Long> daily = new ArrayDeque<>();

    private synchronized boolean reserve(String route, int rpm) {
        long now = System.currentTimeMillis();
        var t = usage.computeIfAbsent(route, k -> new ArrayDeque<>());
        while (!t.isEmpty() && t.peekFirst() <= now - 60000)
            t.removeFirst();
        while (!daily.isEmpty() && daily.peekFirst() <= now - 86400000)
            daily.removeFirst();
        if (t.size() >= rpm || daily.size() >= (settings == null ? 450 : settings.n("rpd")))
            return false;
        t.addLast(now);
        daily.addLast(now);
        return true;
    }

    private final Map<String, Long> next = new ConcurrentHashMap<>();
    private final Map<String, Long> successes = new ConcurrentHashMap<>(), failures = new ConcurrentHashMap<>();
    private final Map<String, String> lastStatus = new ConcurrentHashMap<>();
    private final Map<String, ArrayDeque<Long>> usage = new HashMap<>();
    private final List<Route> routes;
    private final Transport mockTransport;
    private final String configError;

    record Route(String provider, String model, String key, String url, int rpm, boolean visual) {
    }

    record Result(Map<String, Object> score, String provider, String model, boolean visual) {
    }

    interface Judge {
        Map<String, Object> apply(String raw, boolean visual) throws Exception;
    }

    interface Transport {
        String send(Route route, String prompt, String data, List<String> images, long timeout, boolean visual)
                throws ProviderFailure, InterruptedException;
    }

    @Autowired
    ValidationAi(@Value("${validation.ai-provider:openai}") String provider,
            @Value("${validation.openai-api-key:}") String openaiKey,
            @Value("${validation.openai-model:gpt-5.4-mini}") String openaiModel,
            @Value("${validation.ollama-model:gpt-oss:20b}") String ollamaModel,
            @Value("${validation.ollama-url:http://127.0.0.1:11434/api/chat}") String ollamaUrl,
            @Value("${VALIDATION_GEMINI_API_KEY:${ai.api-key:}}") String gemini,
            @Value("${ai.base-url:https://generativelanguage.googleapis.com/v1beta/openai}") String url,
            @Value("${VALIDATION_GEMINI_MODEL:${ai.model:gemini-3.5-flash-lite}}") String primary,
            @Value("${validation.gemini-fallback:gemini-3.8-flash}") String secondary,
            @Value("${validation.gemini-reserve:gemini-4-hydrogen}") String reserve) {
        var all = new ArrayList<Route>();
        String problem = "";
        switch (provider.strip().toLowerCase(Locale.ROOT)) {
            case "openai" -> {
                if (openaiKey.isBlank() || openaiModel.isBlank())
                    problem = "Set OPENAI_API_KEY and OPENAI_MODEL for validation.";
                else
                    all.add(new Route("OpenAI", openaiModel.strip(), openaiKey.strip(),
                            "https://api.openai.com/v1/chat/completions", 20, false));
            }
            case "ollama" -> {
                if (ollamaModel.isBlank() || !localOllamaUrl(ollamaUrl))
                    problem = "Set a local OLLAMA_URL and OLLAMA_MODEL for validation.";
                else
                    all.add(new Route("Ollama", ollamaModel.strip(), "", ollamaUrl, 2, false));
            }
            case "gemini" -> {
                var seen = new HashSet<String>();
                if ("https://generativelanguage.googleapis.com/v1beta/openai".equals(url.replaceAll("/+$", "")))
                    for (String m : List.of(primary, secondary, reserve))
                        if (!gemini.isBlank() && !m.isBlank() && m.startsWith("gemini-") && seen.add(m))
                            all.add(new Route("Gemini", m, gemini,
                                    "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
                                    m.equals("gemini-3.5-flash-lite") ? 10 : 4, false));
                if (all.isEmpty())
                    problem = "Configure the Gemini API key and validation models.";
            }
            default -> problem = "Set VALIDATION_AI_PROVIDER to openai, ollama, or gemini.";
        }
        routes = List.copyOf(all);
        mockTransport = null;
        configError = problem;
    }

    static boolean localOllamaUrl(String value) {
        try {
            URI uri = URI.create(value);
            String host = uri.getHost();
            return "http".equalsIgnoreCase(uri.getScheme()) && host != null
                    && Set.of("localhost", "127.0.0.1", "[::1]", "::1").contains(host.toLowerCase(Locale.ROOT))
                    && "/api/chat".equals(uri.getPath()) && uri.getRawUserInfo() == null
                    && uri.getRawQuery() == null && uri.getRawFragment() == null;
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    /** Test fixtures can supply a transport without network access. */
    ValidationAi(List<Route> routes, Transport transport) {
        this.routes = List.copyOf(routes);
        this.mockTransport = transport;
        this.configError = "";
    }

    Result evaluate(String prompt, String data, List<String> images, boolean textFallback, boolean consent,
            Judge judge) {
        var selected=activeRoutes();if(selected.isEmpty())throw unavailable(configError.isEmpty()?"No active validation provider.":configError);
        boolean locked = false;
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(selected.stream().anyMatch(r -> r.provider().equals("Ollama")) ? 420 : 180);
        boolean invalid = false;
        try {
            locked = gate.tryAcquire(5, TimeUnit.SECONDS);
            if (!locked)
                throw unavailable("Assessment busy. Your answers are unchanged. Try again shortly.");
            for (Route r : selected) {
                long now = System.currentTimeMillis();
                String route = r.provider() + ":" + r.model();
                if (next.getOrDefault(route, 0L) > now)
                    continue;

                for (int attempt = 0; attempt < (settings == null ? 2 : 1 + settings.n("retries")); attempt++) {
                    long left = TimeUnit.NANOSECONDS.toMillis(deadline - System.nanoTime());
                    if (left < 3000
                            || !reserve(route, Math.min(r.rpm(), settings == null ? r.rpm() : settings.n("rpm"))))
                        break;
                    long started=System.currentTimeMillis();
                    long timeout = Math.min(
                            r.provider().equals("Ollama") ? 300000 : r.provider().equals("OpenAI") ? 45000 : 25000,
                            left);
                    try {
                        String raw = mockTransport == null ? send(r, prompt, data, List.of(), timeout, false)
                                : mockTransport.send(r, prompt, data, List.of(), timeout, false);
                        Map<String, Object> score;
                        try {
                            score = judge.apply(raw, false);
                        } catch (Exception bad) {
                            invalid = true;
                            failures.merge(route, 1L, Long::sum);if(routing!=null)routing.count("validation",r.provider(),false,System.currentTimeMillis()-started);
                            lastStatus.put(route, "Invalid assessment response");
                            LOG.warn(
                                    "assessment provider={} model={} invalid structured response: {}",
                                    r.provider(),
                                    r.model(),
                                    bad.getMessage());
                            if (attempt == 0)
                                continue;
                            break;
                        }
                        successes.merge(route, 1L, Long::sum);if(routing!=null)routing.count("validation",r.provider(),true,System.currentTimeMillis()-started);
                        lastStatus.put(route, "Validated response");
                        return new Result(score, r.provider(), r.model(), false);
                    } catch (ProviderFailure e) {
                        failures.merge(route, 1L, Long::sum);if(routing!=null)routing.count("validation",r.provider(),false,System.currentTimeMillis()-started);
                        lastStatus.put(route, switch (e.status) {
                            case 0 -> "Connection or timeout error";
                            case 401 -> "Invalid API key";
                            case 403 -> "Access denied";
                            case 404 -> "Model or endpoint unavailable";
                            case 429 -> "Rate or quota limit";
                            default -> "Request status " + e.status;
                        });
                        LOG.warn("assessment provider={} model={} request status={}", r.provider(), r.model(),
                                e.status);
                        // Retry transient cloud errors once on the same route.
                        if (attempt < (settings == null ? 1 : settings.n("retries"))
                                && Set.of(502, 503, 504).contains(e.status)) {
                            Thread.sleep(settings == null ? 500
                                    : Math.min(left - 1000, 1000L * settings.n("retryDelay") * (1L << attempt)));
                            continue;
                        }
                        next.put(route, System.currentTimeMillis() + (e.status == 429 ? Math.max(60000, e.retryMs)
                                : e.status == 401 || e.status == 403 || e.status == 404 ? 300000 : 30000));
                        break;
                    }
                }
            }
            throw unavailable(
                    invalid ? "AI returned an incomplete response. No assessment result was recorded. Try again."
                            : "AI is temporarily unavailable. No assessment result was recorded. Try again.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw unavailable("Assessment interrupted. No result saved.");
        } finally {
            if (locked)
                gate.release();
        }
    }

    boolean configuredRoute(Object provider, Object model) {
        return activeRoutes().stream().anyMatch(r -> r.provider().equals(provider) && r.model().equals(model));
    }

    List<Map<String, Object>> status() {
        return activeRoutes().stream().map(r -> {
            String k = r.provider() + ":" + r.model();
            return Map.<String, Object>of("provider", r.provider(), "model", r.model(), "visual", r.visual(),
                    "limitPerMinute", r.rpm(), "success", successes.getOrDefault(k, 0L),
                    "failed", failures.getOrDefault(k, 0L), "status", lastStatus.getOrDefault(k, "Not tested"));
        }).toList();
    }

    private static ResponseStatusException unavailable(String text) {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, text);
    }

    static final class ProviderFailure extends Exception {
        final int status;
        final long retryMs;

        ProviderFailure(int status, long retryMs) {
            this.status = status;
            this.retryMs = retryMs;
        }
    }

    private static Map<String,Object> assessmentSchema(boolean subset) {
    var properties = new LinkedHashMap<String, Object>();
    properties.put("name", Map.of("type", "string", "enum", ReadinessScoring.CATEGORIES));
    properties.put("marks", Map.of("type", "array", "items", Map.of("type", "integer", "minimum", 0, "maximum", 5), "minItems", 4, "maxItems", 4));
    properties.put("reasons", Map.of("type", "array", "items", Map.of("type", "string"), "minItems", 4, "maxItems", 4));
    properties.put("next", Map.of("type", "string"));
    properties.put("concern", Map.of("type", "boolean"));
    properties.put("evidenceType", Map.of("type", "string", "enum", ReadinessScoring.TYPES));
    properties.put("relevance", Map.of("type","string","enum",ValidationRelevance.TYPES));
    properties.put("relevanceReason", Map.of("type","string"));
    properties.put("answerQuote", Map.of("type","string"));
    properties.put("contextQuote", Map.of("type","string"));
    properties.put("authorship", Map.of("type", "string", "enum", ReadinessDetails.AUTHORSHIP));
    var item = Map.of("type", "object", "properties", properties, "required", List.copyOf(properties.keySet()));
        var root = new LinkedHashMap<String,Object>();
        root.put("parts", Map.of("type", "array", "items", item, "minItems", subset ? 1 : 5, "maxItems", 5));
        if (subset) {
            root.put("meaningfulChange", Map.of("type", "boolean"));
            root.put("changeReason", Map.of("type", "string"));
            root.put("changeQuote", Map.of("type", "string"));
        }
        return Map.of("type", "object", "properties", root, "required", List.copyOf(root.keySet()));
    }

    private String send(Route r, String prompt, String data, List<String> images, long millis, boolean visual)
            throws ProviderFailure, InterruptedException {
        try {
            boolean local = r.provider().equals("Ollama");
            var body = new LinkedHashMap<String, Object>();
            body.put("model", r.model());
            body.put("messages",
                    List.of(Map.of("role", "system", "content", local && prompt.contains("REVISION_SUBSET") ? prompt + "\nFor REVISION_SUBSET, return only the requested categories in requested order; each must have exactly four integer marks and four corresponding reason strings. This overrides the full five-entry instruction." : prompt), Map.of("role", "user", "content", data)));
            if (local) {
                body.put("stream", false);
                boolean subset = prompt.contains("REVISION_SUBSET");
                boolean assessment = subset || prompt.contains(TextValidation.PROMPT.strip());
                body.put("format", assessment ? assessmentSchema(subset) : "json");
                if (r.model().toLowerCase(Locale.ROOT).startsWith("qwen3")) body.put("think", false);
                body.put("keep_alive", "10m");
                body.put("options", Map.of("temperature", 0, "num_predict", 8192));
            } else {
                if (!r.provider().equals("OpenAI"))
                    body.put("temperature", 0);
                body.put(r.provider().equals("OpenAI") ? "max_completion_tokens" : "max_tokens",
                        r.provider().equals("OpenAI") ? 8192 : 4096);
                if (r.provider().equals("Gemini") && prompt.contains(TextValidation.PROMPT.strip()) && !prompt.contains("REVISION_SUBSET")) {
                    var schema = assessmentSchema(false);
                    body.put("response_format", Map.of("type", "json_schema", "json_schema", Map.of("name", "readiness_assessment", "schema", schema)));
                } else {
                    body.put("response_format", Map.of("type", "json_object"));
                }
            }
            var builder = HttpRequest.newBuilder(URI.create(r.url())).timeout(Duration.ofMillis(millis))
                    .header("Content-Type", "application/json");
            if (!local)
                builder.header("Authorization", "Bearer " + r.key());
            var req = builder.POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))).build();
            var res = http.send(req, HttpResponse.BodyHandlers.ofString());
            int code = res.statusCode();
            if (code < 200 || code >= 300) {
                long retry = 0;
                try {
                    retry = Math.min(3600,
                            Math.max(0, Long.parseLong(res.headers().firstValue("Retry-After").orElse("0")))) * 1000;
                } catch (NumberFormatException ignored) {
                }
                throw new ProviderFailure(code, retry);
            }
            var root = json.readTree(res.body());
            if (local) {
                String raw = root.path("message").path("content").asText("");
                if (!root.path("done").asBoolean(false) || raw.isBlank()
                        || "length".equals(root.path("done_reason").asText()))
                    throw new ProviderFailure(422, 0);
                return raw;
            }
            var choice = root.path("choices").path(0);
            String raw = choice.path("message").path("content").asText("");
            if (raw.isBlank() || Set.of("length", "content_filter").contains(choice.path("finish_reason").asText()))
                throw new ProviderFailure(422, 0);
            return raw;
        } catch (ProviderFailure | InterruptedException e) {
            throw e;
        } catch (Exception e) {
            throw new ProviderFailure(0, 0);
        }
    }
}
