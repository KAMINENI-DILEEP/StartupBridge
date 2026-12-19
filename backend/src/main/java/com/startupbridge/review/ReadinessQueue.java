
package com.startupbridge.review;

import java.security.Principal;
import java.util.*;
import java.util.concurrent.*;

import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static com.startupbridge.review.Evolution.*;

/** Bounded local work queue. Only the owner's report is persisted by Campus. */
@RestController
@RequestMapping("/api/campus/jobs")
public class ReadinessQueue {

    private final Campus campus;
    private final AssessmentSettings settings;

    private final ThreadPoolExecutor pool =
        new ThreadPoolExecutor(
            5,
            5,
            30,
            TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(100),
            Thread.ofPlatform()
                .daemon(true)
                .name("validation-", 1)
                .factory()
        );

    private final Map<UUID, Job> jobs =
        new ConcurrentHashMap<>();

    private final Set<Long> active =
        ConcurrentHashMap.newKeySet();

    private static class Job {

        final long uid;

        volatile String status = "queued";
        volatile String message = "";
        volatile long expires = Long.MAX_VALUE;

        Job(long uid) {
            this.uid = uid;
        }
    }

    public ReadinessQueue(
            Campus campus,
            AssessmentSettings settings) {

        this.campus = campus;
        this.settings = settings;

        pool.allowCoreThreadTimeOut(true);
    }

    @jakarta.annotation.PreDestroy
    void stop() {
        pool.shutdownNow();
    }

    private synchronized void updateParallelLimit(int parallel) {

        parallel = Math.max(1, parallel);

        if (parallel > pool.getMaximumPoolSize()) {

            pool.setMaximumPoolSize(parallel);
            pool.setCorePoolSize(parallel);

        } else {

            pool.setCorePoolSize(parallel);
            pool.setMaximumPoolSize(parallel);
        }
    }

    @PostMapping("/{project}")
    @ResponseStatus(HttpStatus.ACCEPTED)
    Map<String, Object> submit(
            Principal p,
            @PathVariable long project,
            @RequestBody Map<String, String> body) {

        var user = campus.me(p);

        campus.validationProject(user, project, "demo".equalsIgnoreCase(body.get("mode")));

        long uid = user.getId();

        check(
            body.size() <= 12 &&
            body.values()
                .stream()
                .filter(Objects::nonNull)
                .mapToLong(String::length)
                .sum() < 7100000,
            "Submission too large."
        );

        // Read parallel evaluation limit from admin settings.
        int parallel = settings.n("parallel");

        updateParallelLimit(parallel);

        // Read queue capacity from admin settings.
        check(
            pool.getQueue().size() < settings.n("queue"),
            "Validation queue busy."
        );

        // Prevent multiple assessments by the same student.
        check(
            active.add(uid),
            "You already have a validation running. Check your reports shortly."
        );

        // Enforce demo attempt limits and cooldown.
        try {

            if (project < 0 &&
                "demo".equalsIgnoreCase(body.get("mode"))) {

                settings.checkDemo(uid);
            }

        } catch (RuntimeException e) {

            active.remove(uid);
            throw e;
        }

        // Remove expired job records.
        jobs.values().removeIf(
            j -> j.expires < System.currentTimeMillis()
        );

        var id = UUID.randomUUID();
        var job = new Job(uid);

        jobs.put(id, job);

        String principal = p.getName();

        try {

            pool.execute(() -> {

                job.status = "running";

                try {

                    Principal owner = () -> principal;

                    allow(campus.me(owner).getId() == uid);

                    campus.evaluateProject(
                        owner,
                        project,
                        body
                    );

                    job.status = "complete";

                } catch (Exception e) {

                    job.message =
                        e instanceof ResponseStatusException r
                        && r.getReason() != null

                        ? r.getReason()

                        : "Validation interrupted. Check your reports before retrying.";

                    job.status = "failed";

                    org.slf4j.LoggerFactory
                        .getLogger(ReadinessQueue.class)
                        .error(
                            "Validation job {} failed for user {}",
                            id,
                            uid,
                            e
                        );

                } finally {

                    active.remove(uid);

                    job.expires =
                        System.currentTimeMillis() + 600000;
                }
            });

        } catch (RejectedExecutionException busy) {

            active.remove(uid);
            jobs.remove(id);

            throw new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Validation queue busy. Try again shortly."
            );
        }

        return Map.of("job", id);
    }

    @GetMapping("/{id}")
    Map<String, String> status(
            Principal p,
            @PathVariable UUID id) {

        var job = jobs.get(id);

        if (job == null ||
            job.expires < System.currentTimeMillis() ||
            job.uid != campus.me(p).getId()) {

            throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Check your validation history."
            );
        }

        return Map.of(
            "status", job.status,
            "message", job.message
        );
    }
}
