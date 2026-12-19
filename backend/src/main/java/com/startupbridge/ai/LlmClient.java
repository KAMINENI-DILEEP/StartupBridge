package com.startupbridge.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Minimal OpenAI-compatible chat-completions client backed by the JDK HttpClient,
 * pointed at Google's Gemini (via its OpenAI-compatible endpoint). Config is read
 * from server-side configuration (env vars via application.properties); the API key
 * is supplied ONLY via GEMINI_API_KEY and is never exposed to the browser.
 */
@Component
public class LlmClient {
    private static final Logger log = LoggerFactory.getLogger(LlmClient.class);

    private final String apiKey;
    private final String baseUrl;
    private final String model;
    private final Duration timeout;
    private final ObjectMapper mapper = new ObjectMapper();
    @org.springframework.beans.factory.annotation.Autowired(required=false) AiRouting routing;
    private boolean managed(){return routing!=null&&routing.saved("general")!=null;}
    public static LlmClient forRoute(AiRouting.Route route){return new LlmClient(route.key(),route.base(),route.model(),route.timeout());}
    private <T>T routed(java.util.function.Function<LlmClient,T> call){
        LlmException last=new NotConfiguredException();
        for(var route:routing.selected("general")){long start=System.currentTimeMillis();try{T result=call.apply(forRoute(route));routing.count("general",route.provider(),true,System.currentTimeMillis()-start);return result;}
            catch(LlmException e){routing.count("general",route.provider(),false,System.currentTimeMillis()-start);last=e;if(Thread.currentThread().isInterrupted())throw e;}}
        throw last;
    }
    public static String probe(AiRouting.Route route,boolean general){
        try{
            var client=forRoute(route);
            String raw=client.chat(List.of(Map.of("role","user","content","Return exactly JSON: {\"ok\":true}")),128);
            var tree=client.mapper.readTree(raw.strip().replaceFirst("(?i)^```(?:json)?\\s*","").replaceFirst("\\s*```$",""));
            if(!tree.path("ok").asBoolean(false))return "Invalid structured JSON response.";
            if(general){
                var img=new java.awt.image.BufferedImage(48,48,java.awt.image.BufferedImage.TYPE_INT_RGB);var g=img.createGraphics();g.setColor(java.awt.Color.RED);g.fillRect(0,0,48,48);g.dispose();
                var bytes=new java.io.ByteArrayOutputStream();javax.imageio.ImageIO.write(img,"png",bytes);
                String image="data:image/png;base64,"+java.util.Base64.getEncoder().encodeToString(bytes.toByteArray());
                String vision=client.assessmentWithImages("Return only the predominant color name.","What color is this image?",List.of(image),128);
                if(!vision.toLowerCase(java.util.Locale.ROOT).contains("red"))return "Image capability test did not identify the test image.";
                var tool=client.chatWithTools(List.of(Map.of("role","user","content","Call the test_connection function now.")),List.of(new ToolDef("test_connection","Test function",Map.of("type","object","properties",Map.of()))),128);
                if(tool.toolCalls().stream().noneMatch(c->c.name().equals("test_connection")))return "Tool-call capability test failed.";
            }
            return null;
        }catch(LlmException e){return e.getMessage();}catch(Exception e){return "Connection or required capability test failed: "+e.getClass().getSimpleName();}
    }

    public static class LlmException extends RuntimeException {
        public LlmException(String message) { super(message); }
        public LlmException(String message, Throwable cause) { super(message, cause); }
    }

    public static final class NotConfiguredException extends LlmException {
        public NotConfiguredException() { super("AI provider is not configured"); }
    }

    /** A single function call requested by the model (OpenAI-compatible tool_calls). */
    public record ToolCall(String id, String name, Map<String, Object> arguments) {}

    /** Text answer plus any tool calls the model requested (empty when none). */
    public record ToolResult(String content, List<ToolCall> toolCalls) {}

    /** Tool definition in OpenAI function format: {name, description, parameters}. */
    public record ToolDef(String name, String description, Map<String, Object> parameters) {}

    public LlmClient(
            @Value("${ai.api-key:}") String apiKey,
            @Value("${ai.base-url:https://generativelanguage.googleapis.com/v1beta/openai}") String baseUrl,
            @Value("${ai.model:gemini-3.5-flash-lite}") String model,
            @Value("${ai.timeout-ms:30000}") long timeoutMs) {
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.baseUrl = baseUrl == null || baseUrl.isBlank() ? "https://generativelanguage.googleapis.com/v1beta/openai" : baseUrl.trim().replaceAll("/+$", "");
        this.model = model == null || model.isBlank() ? "gemini-3.5-flash-lite" : model.trim();
        this.timeout = Duration.ofMillis(timeoutMs > 0 ? timeoutMs : 30_000);
    }

    public boolean isConfigured() {
        return managed()?!routing.selected("general").isEmpty():!apiKey.isBlank();
    }

    public String model() {
        return managed()?routing.selected("general").stream().findFirst().map(AiRouting.Route::model).orElse(model):model;
    }

    /**
     * Sends a chat completion request. Messages are {role, content} maps where role is
     * "system", "user" or "assistant". Non-200 responses are raised as LlmException with a
     * human-friendly message; network/timeout failures are wrapped with a clear cause.
     */
    public String chat(List<Map<String, String>> messages, long maxTokens) throws LlmException {
        if(managed())return routed(c->c.chat(messages,maxTokens));
        List<Map<String,Object>> safe = new ArrayList<>();
        for (Map<String,String> m:messages) safe.add(Map.of("role",m.getOrDefault("role","user"),"content",m.getOrDefault("content","")));
        boolean assessment=messages.stream().anyMatch(m->"system".equals(m.get("role"))&&m.getOrDefault("content","").contains("COACH_V2"));
        return complete(safe,maxTokens,assessment);
    }
    public String assessmentWithImages(String system,String data,List<String> images,long maxTokens){
        if(managed())return routed(c->c.assessmentWithImages(system,data,images,maxTokens));
        List<Map<String,Object>> parts=new ArrayList<>();parts.add(Map.of("type","text","text",data));
        for(String image:images)parts.add(Map.of("type","image_url","image_url",Map.of("url",image)));
        return complete(List.of(Map.of("role","system","content",system),Map.of("role","user","content",parts)),maxTokens,true);
    }
    private String complete(List<Map<String,Object>> safe,long maxTokens,boolean assessment){
        if (!isConfigured()) throw new NotConfiguredException();

        String endpoint = baseUrl + "/chat/completions";
        HttpRequest request;
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("model", model);
            payload.put("messages",safe);
            if(!model.startsWith("gpt-5"))payload.put("temperature",assessment?0.0:0.6);
            if (maxTokens > 0) payload.put(model.startsWith("gpt-5")?"max_completion_tokens":"max_tokens", maxTokens);

            request = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .timeout(timeout)
                    .header("Content-Type", "application/json")
                    .header("Authorization", "Bearer " + apiKey)
                    .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(payload)))
                    .build();
        } catch (Exception e) {
            throw new LlmException("Failed to build the AI request: " + e.getMessage(), e);
        }

        HttpResponse<String> response;
        try {
            HttpClient client = HttpClient.newBuilder()
                    .connectTimeout(timeout)
                    .followRedirects(HttpClient.Redirect.NEVER)
                    .build();
            response = client.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (java.io.IOException e) {
            log.warn("LlmClient network error for {}: {}", endpoint, e.getMessage());
            throw new LlmException("Could not reach the AI provider due to a network error. Please try again shortly.", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new LlmException("The AI request was interrupted. Please try again.", e);
        }

        String body = response.body() == null ? "" : response.body();
        if (response.statusCode() == 429) {
            throw new LlmException("The AI provider is rate-limiting requests right now. Please wait a moment and try again.");
        }
        if (response.statusCode() == 401 || response.statusCode() == 403) {
            throw new LlmException("The AI provider rejected the API key. Please check the GEMINI_API_KEY environment variable on the server.");
        }
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            String detail = extractError(body);
            log.warn("LlmClient provider HTTP {}", response.statusCode());
            throw new LlmException("The AI provider returned an error (" + response.statusCode() + ").");
        }

        try {
            JsonNode root = mapper.readTree(body);
            JsonNode choice = root.path("choices");
            if (choice.isArray() && choice.size() > 0) {
                String content = choice.get(0).path("message").path("content").asText("");
                if (content == null || content.isBlank()) {
                    throw new LlmException("The AI provider returned an empty response. Please try again.");
                }
                return content;
            }
            throw new LlmException("The AI provider returned an unexpected response format. Please try again.");
        } catch (LlmException e) {
            throw e;
        } catch (Exception e) {
            throw new LlmException("Could not parse the AI provider response. Please try again.", e);
        }
    }

    /**
     * Chat completion with function tools. The model may answer directly
     * (toolCalls empty) or request tool executions the caller must run and feed
     * back as role=tool messages in a follow-up call.
     */
    public ToolResult chatWithTools(List<Map<String, Object>> messages, List<ToolDef> tools, long maxTokens) throws LlmException {
        if(managed())return routed(c->c.chatWithTools(messages,tools,maxTokens));
        if (!isConfigured()) throw new NotConfiguredException();

        String endpoint = baseUrl + "/chat/completions";
        HttpRequest request;
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("model", model);
            payload.put("messages", messages);
            if(!model.startsWith("gpt-5"))payload.put("temperature", 0.2);
            if (maxTokens > 0) payload.put(model.startsWith("gpt-5")?"max_completion_tokens":"max_tokens", maxTokens);
            if (tools != null && !tools.isEmpty()) {
                List<Map<String, Object>> defs = new ArrayList<>();
                for (ToolDef t : tools) {
                    Map<String, Object> fn = new LinkedHashMap<>();
                    fn.put("name", t.name());
                    fn.put("description", t.description());
                    fn.put("parameters", t.parameters());
                    defs.add(Map.of("type", "function", "function", fn));
                }
                payload.put("tools", defs);
                payload.put("tool_choice", "auto");
            }

            request = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .timeout(timeout)
                    .header("Content-Type", "application/json")
                    .header("Authorization", "Bearer " + apiKey)
                    .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(payload)))
                    .build();
        } catch (Exception e) {
            throw new LlmException("Failed to build the AI request: " + e.getMessage(), e);
        }

        HttpResponse<String> response;
        try {
            HttpClient client = HttpClient.newBuilder()
                    .connectTimeout(timeout)
                    .followRedirects(HttpClient.Redirect.NEVER)
                    .build();
            response = client.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (java.io.IOException e) {
            log.warn("LlmClient network error for {}: {}", endpoint, e.getMessage());
            throw new LlmException("Could not reach the AI provider due to a network error. Please try again shortly.", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new LlmException("The AI request was interrupted. Please try again.", e);
        }

        String body = response.body() == null ? "" : response.body();
        if (response.statusCode() == 429) {
            throw new LlmException("The AI provider is rate-limiting requests right now. Please wait a moment and try again.");
        }
        if (response.statusCode() == 401 || response.statusCode() == 403) {
            throw new LlmException("The AI provider rejected the API key. Please check the GEMINI_API_KEY environment variable on the server.");
        }
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            String detail = extractError(body);
            log.warn("LlmClient provider HTTP {}", response.statusCode());
            throw new LlmException("The AI provider returned an error (" + response.statusCode() + ").");
        }

        try {
            JsonNode root = mapper.readTree(body);
            JsonNode choice = root.path("choices");
            if (!choice.isArray() || choice.isEmpty()) {
                throw new LlmException("The AI provider returned an unexpected response format. Please try again.");
            }
            JsonNode msg = choice.get(0).path("message");
            String content = msg.path("content").asText("");
            List<ToolCall> calls = new ArrayList<>();
            JsonNode rawCalls = msg.path("tool_calls");
            if (rawCalls.isArray()) {
                for (JsonNode rc : rawCalls) {
                    String id = rc.path("id").asText("");
                    JsonNode fn = rc.path("function");
                    String name = fn.path("name").asText("");
                    if (name.isBlank()) continue;
                    Map<String, Object> args = new LinkedHashMap<>();
                    String argText = fn.path("arguments").asText("");
                    if (!argText.isBlank()) {
                        try {
                            JsonNode a = mapper.readTree(argText);
                            a.properties().forEach(e -> {
                                JsonNode v = e.getValue();
                                if (v.isNumber()) args.put(e.getKey(), v.numberValue());
                                else if (v.isBoolean()) args.put(e.getKey(), v.booleanValue());
                                else if (!v.isNull()) args.put(e.getKey(), v.asText());
                            });
                        } catch (Exception ignored) { /* malformed args: call with empty map */ }
                    }
                    calls.add(new ToolCall(id, name, args));
                }
            }
            if ((content == null || content.isBlank()) && calls.isEmpty()) {
                throw new LlmException("The AI provider returned an empty response. Please try again.");
            }
            return new ToolResult(content == null ? "" : content, calls);
        } catch (LlmException e) {
            throw e;
        } catch (Exception e) {
            throw new LlmException("Could not parse the AI provider response. Please try again.", e);
        }
    }

    private String extractError(String body) {
        if (body == null || body.isBlank()) return "No error detail was provided.";
        try {
            JsonNode root = mapper.readTree(body);
            JsonNode msg = root.path("error").path("message");
            if (msg.isTextual() && !msg.asText().isBlank()) return msg.asText();
            String tissue = body.length() > 180 ? body.substring(0, 180) + "…" : body;
            return tissue;
        } catch (Exception e) {
            return body.length() > 180 ? body.substring(0, 180) + "…" : body;
        }
    }
}