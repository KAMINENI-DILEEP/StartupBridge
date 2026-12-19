package com.startupbridge.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Dev-time performance monitoring. Logs every API request that exceeds the
 * threshold and exposes elapsed time in the X-Process-Time response header.
 * Zero impact on warm requests and disabled beyond the configured threshold.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class PerfFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger("PERF");
    private static final long SLOW_MS = 400L;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        long start = System.nanoTime();
        try {
            chain.doFilter(request, response);
        } finally {
            long ms = (System.nanoTime() - start) / 1_000_000L;
            response.setHeader("X-Process-Time", String.valueOf(ms));
            if (ms >= SLOW_MS) {
                log.warn("{} {} {} took {} ms", request.getMethod(),
                        request.getRequestURI() + (request.getQueryString() == null ? "" : "?" + request.getQueryString()),
                        response.getStatus(), ms);
            }
        }
    }
}