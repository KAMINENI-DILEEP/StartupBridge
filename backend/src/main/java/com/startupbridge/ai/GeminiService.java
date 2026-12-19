package com.startupbridge.ai;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * GeminiService — named service boundary for Gemini reasoning (spec §17).
 * Thin facade over the existing {@link LlmClient} (OpenAI-compatible Gemini
 * endpoint) so controllers/services depend on a stable Gemini API instead of
 * the low-level HTTP client. No duplication: all transport stays in LlmClient.
 */
@Service
public class GeminiService {
    private static final Logger log = LoggerFactory.getLogger(GeminiService.class);

    private final LlmClient llm;

    public GeminiService(LlmClient llm) {
        this.llm = llm;
    }

    public boolean isAvailable() {
        return llm.isConfigured();
    }

    public String model() {
        return llm.model();
    }

    /** Single system+user call. Returns null when unavailable so callers fall back gracefully. */
    public String ask(String system, String user, long maxTokens) {
        if (!llm.isConfigured()) return null;
        try {
            List<Map<String, String>> msgs = new ArrayList<>();
            msgs.add(Map.of("role", "system", "content", system == null ? "" : system));
            msgs.add(Map.of("role", "user", "content", user == null ? "" : user));
            return llm.chat(msgs, maxTokens);
        } catch (LlmClient.LlmException e) {
            log.warn("Gemini call failed: {}", e.getMessage());
            return null;
        }
    }

    public String assessmentWithImages(String system,String data,List<String> images,long maxTokens){
        if(!llm.isConfigured())return null;
        try{return llm.assessmentWithImages(system,data,images,maxTokens);}catch(LlmClient.LlmException e){log.warn("Gemini multimodal assessment failed: {}",e.getClass().getSimpleName());return null;}
    }
    /** Multi-turn chat with bounded history. Returns null when unavailable. */
    public String chat(List<Map<String, String>> messages, long maxTokens) {
        if (!llm.isConfigured()) return null;
        try {
            return llm.chat(messages, maxTokens);
        } catch (LlmClient.LlmException e) {
            log.warn("Gemini chat failed: {}", e.getMessage());
            return null;
        }
    }

    /**
     * Multi-turn chat with function tools. Returns null when unavailable or on
     * transport failure so callers fall back gracefully. Tool schemas are
     * OpenAI-compatible; the Gemini endpoint speaks the same protocol.
     */
    public LlmClient.ToolResult chatWithTools(List<Map<String, Object>> messages,
                                              List<LlmClient.ToolDef> tools, long maxTokens) {
        if (!llm.isConfigured()) return null;
        try {
            return llm.chatWithTools(messages, tools, maxTokens);
        } catch (LlmClient.LlmException e) {
            log.warn("Gemini tools chat failed: {}", e.getMessage());
            return null;
        }
    }
}
