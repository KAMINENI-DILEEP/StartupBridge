package com.startupbridge.review;

import java.security.Principal;
import java.util.*;
import java.util.concurrent.*;
import com.startupbridge.entity.User;
import org.springframework.web.server.ResponseStatusException;

public class QueueChecks {
    public static void main(String[] args) throws Exception {
        CountDownLatch release = new CountDownLatch(1);
        Campus stub = new Campus(null, null, null, null, null) {
            User me(Principal p) {
                return new User() {
                    public Long getId() {
                        return Long.valueOf(p.getName());
                    }
                };
            }

            String project(User u, long id, boolean writing) {
                return "test";
            }

            Object evaluateProject(Principal p, long id, Map<String, String> b) throws Exception {
                if (!release.await(5, TimeUnit.SECONDS))
                    throw new TimeoutException();
                return null;
            }
        };
        var settings = new AssessmentSettings(null) {
            @Override
            
            int n(String key) {
                return switch (key) {
                    case "parallel" -> 5;
                    case "queue" -> 100;
                    default -> throw new IllegalArgumentException(key);
                };
            }
        };

        var queue = new ReadinessQueue(stub, settings);
        Principal owner = () -> "1";
        try {
            UUID id = (UUID) queue.submit(owner, -1, Map.of()).get("job");
            try {
                queue.submit(owner, -1, Map.of());
                throw new AssertionError("Duplicate accepted");
            } catch (ResponseStatusException expected) {
            }
            try {
                queue.status(() -> "2", id);
                throw new AssertionError("Foreign job exposed");
            } catch (ResponseStatusException expected) {
                assert expected.getStatusCode().value() == 404;
            }
            release.countDown();
            for (int i = 0; i < 200; i++) {
                if ("complete".equals(queue.status(owner, id).get("status"))) {
                    System.out.println("Queue checks passed");
                    return;
                }
                Thread.sleep(10);
            }
            throw new AssertionError("Job did not finish");
        } finally {
            release.countDown();
            queue.stop();
        }
    }
}
