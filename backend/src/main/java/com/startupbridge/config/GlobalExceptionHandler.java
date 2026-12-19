package com.startupbridge.config;

import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.async.AsyncRequestNotUsableException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;

@RestControllerAdvice
public class GlobalExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        String message = ex.getBindingResult().getFieldErrors().stream()
                .findFirst()
                .map(error -> {
                    String defaultMessage = error.getDefaultMessage();
                    if (defaultMessage != null && !defaultMessage.isBlank()) {
                        return defaultMessage;
                    }
                    return friendlyFieldName(error.getField()) + " is invalid.";
                })
                .orElse("Please check the highlighted fields and try again.");

        return ResponseEntity.badRequest().body(errorBody(message));
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<Map<String, Object>> handleConstraintViolation(ConstraintViolationException ex) {
        String message = ex.getConstraintViolations().stream()
                .findFirst()
                .map(v -> v.getMessage())
                .filter(s -> s != null && !s.isBlank())
                .orElse("Please check the entered details and try again.");

        return ResponseEntity.badRequest().body(errorBody(message));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> handleStatus(ResponseStatusException ex) {
        log.warn("Request rejected: {} {}", ex.getStatusCode(), ex.getReason());
        return ResponseEntity.status(ex.getStatusCode())
                .body(errorBody(Objects.toString(ex.getReason(), "Request failed. Please try again.")));
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<Map<String, Object>> handleNotFound(NoResourceFoundException ex) {
        log.warn("No handler/resources for requested path: {}", ex.getResourcePath());
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(errorBody("Endpoint not found."));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> handleUnreadable(HttpMessageNotReadableException ex) {
        log.warn("Malformed request body rejected: {}", ex.getMessage());
        return ResponseEntity.badRequest().body(errorBody("Request body could not be read. Check the JSON you sent."));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, Object>> handleUploadTooLarge(MaxUploadSizeExceededException ex) {
        log.warn("Upload rejected because it exceeded the configured size limit");
        return ResponseEntity.badRequest().body(errorBody("That file is too large. Please choose a file of 10 MB or smaller."));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, Object>> handleBadRequest(IllegalArgumentException ex) {
        String message = ex.getMessage();
        return ResponseEntity.badRequest().body(errorBody(
                message == null || message.isBlank() ? "Please check your details and try again." : message));
    }

    @ExceptionHandler(AsyncRequestNotUsableException.class)
    public void handleAsyncDisconnect(AsyncRequestNotUsableException ex) {
        // The client closed an SSE stream while a write was in flight. The
        // response is already unusable, so there is nothing useful to send.
        log.debug("Client disconnected from an async response: {}", ex.getMessage());
    }

    @ExceptionHandler(org.springframework.dao.ConcurrencyFailureException.class)
    public ResponseEntity<Map<String,Object>> concurrentWrite(org.springframework.dao.ConcurrencyFailureException ex) {
        log.warn("Concurrent record update",ex);
        return ResponseEntity.status(HttpStatus.CONFLICT).body(errorBody("Another update is in progress. Refresh the record before trying again."));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handle(Exception ex) {
        // Keep technical details in the server log only. Never expose stack traces,
        // Java class names, SQL messages or Spring framework details to users.
        String reference=java.util.UUID.randomUUID().toString().substring(0,8);
        log.error("Backend incident "+reference, ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(errorBody("The operation could not be completed. Support reference " + reference + "."));
    }

    private Map<String, Object> errorBody(String message) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("error", message);
        body.put("message", message);
        return body;
    }

    private String friendlyFieldName(String field) {
        return switch (field) {
            case "name" -> "Full name";
            case "email" -> "Email address";
            case "password" -> "Password";
            case "code" -> "Verification code";
            default -> field == null || field.isBlank() ? "This field" : field;
        };
    }
}
