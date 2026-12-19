package com.startupbridge.review;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.atomic.*;
import org.springframework.web.server.ResponseStatusException;

/** Local HTTP fixtures. No real API key, model, or external network is used. */
public final class ValidationProviderFixtures {
    private static void require(boolean condition,String message) {
        if (!condition) throw new AssertionError(message);
    }
    public static void main(String[] args) throws Exception {
        var json = new ObjectMapper();
        var body = new AtomicReference<String>();
        var auth = new AtomicReference<String>();
        var response = new AtomicReference<>("");
        var status = new AtomicInteger(200);
        var calls = new AtomicInteger();
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);
        server.createContext("/api/chat", exchange -> {
            calls.incrementAndGet();
            body.set(new String(exchange.getRequestBody().readAllBytes(),StandardCharsets.UTF_8));
            auth.set(exchange.getRequestHeaders().getFirst("Authorization"));
            byte[] bytes=response.get().getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type","application/json");
            exchange.sendResponseHeaders(status.get(),bytes.length);
            try(var out=exchange.getResponseBody()){out.write(bytes);}
        });
        server.start();
        try {
            String url="http://127.0.0.1:"+server.getAddress().getPort()+"/api/chat";
            require(ValidationAi.localOllamaUrl(url),"Loopback URL accepted");
            require(!ValidationAi.localOllamaUrl("http://example.org/api/chat"),"Remote URL rejected");
            require(!ValidationAi.localOllamaUrl("http://localhost@evil.example/api/chat"),"Userinfo URL rejected");
            var openai=new ValidationAi(List.of(new ValidationAi.Route("OpenAI","gpt-5.4-mini","test-key",url,20,false)),null);
            response.set("{\"choices\":[{\"message\":{\"content\":\"{\\\"ok\\\":true}\"},\"finish_reason\":\"stop\"}]}");
            var result=openai.evaluate("Return JSON","evidence",List.of(),false,false,(raw,v)->json.readValue(raw,Map.class));
            var request=json.readTree(body.get());
            require("OpenAI".equals(result.provider()) && Boolean.TRUE.equals(result.score().get("ok")),"OpenAI response parsed");
            require("Bearer test-key".equals(auth.get()),"Authorization header");
            require("gpt-5.4-mini".equals(request.path("model").asText()),"Model selection");
            require("json_object".equals(request.path("response_format").path("type").asText()),"JSON mode");
            require(request.path("messages").size()==2 && request.path("max_completion_tokens").asInt()==8192
                && !request.has("temperature"),"OpenAI request shape");

            var local=new ValidationAi(List.of(new ValidationAi.Route("Ollama","gpt-oss:20b","",url,2,false)),null);
            response.set("{\"message\":{\"content\":\"{\\\"ok\\\":true}\"},\"done\":true,\"done_reason\":\"stop\"}");
            result=local.evaluate("Return JSON","evidence",List.of(),false,false,(raw,v)->json.readValue(raw,Map.class));
            request=json.readTree(body.get());
            require("Ollama".equals(result.provider()) && Boolean.TRUE.equals(result.score().get("ok")),"Local response parsed");
            require(auth.get()==null && !request.path("stream").asBoolean(true) && "json".equals(request.path("format").asText()),"Local request shape");
            require(local.status().getFirst().get("success").equals(1L),"Successful route counted");

            response.set("{\"choices\":[{\"message\":{\"content\":\"invalid\"},\"finish_reason\":\"stop\"}]}");
            var invalid=new ValidationAi(List.of(new ValidationAi.Route("OpenAI","fixture","test-key",url,20,false)),null);
            int before=calls.get();
            try {
                invalid.evaluate("Return JSON","evidence",List.of(),false,false,(raw,v)->{throw new IllegalArgumentException();});
                throw new AssertionError("Invalid output must fail");
            } catch (ResponseStatusException expected) {}
            require(calls.get()==before+2 && invalid.status().getFirst().get("success").equals(0L),"Invalid output retried without scoring");

            var denied=new ValidationAi(List.of(new ValidationAi.Route("OpenAI","fixture","test-key",url,20,false)),null);
            status.set(401);response.set("{}");
            try {
                denied.evaluate("Return JSON","evidence",List.of(),false,false,(raw,v)->Map.of());
                throw new AssertionError("Unauthorized request must fail");
            } catch (ResponseStatusException expected) {}
            require("Invalid API key".equals(denied.status().getFirst().get("status")),"Safe diagnostic");
            var missing=new ValidationAi("openai","","gpt-5.4-mini","gpt-oss:20b",url,"","","","","");
            try {
                missing.evaluate("p","d",List.of(),false,false,(raw,v)->Map.of());
                throw new AssertionError("Missing key must fail");
            } catch (ResponseStatusException expected) {
                require(expected.getReason().contains("OPENAI_API_KEY"),"Configuration error explained");
            }
            System.out.println("Validation provider fixtures passed.");
        } finally { server.stop(0); }
    }
}
