package com.supportportal.scheduler;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api/scheduler")
public class SchedulerController {
    @GetMapping("/jobs")
    public Map<String, Object> jobs() {
        return Map.of("status", "READY", "jobs", new String[]{"invoice-generation", "overdue-reminders", "retention-purge"});
    }

    @PostMapping("/jobs/{jobName}/run")
    public ResponseEntity<?> run(@PathVariable String jobName) {
        if (!SetOfJobs.contains(jobName)) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.accepted().body(Map.of(
                "job", jobName,
                "status", "QUEUED",
                "queuedAt", OffsetDateTime.now()));
    }

    private static final class SetOfJobs {
        private static boolean contains(String value) {
            return java.util.Set.of("invoice-generation", "overdue-reminders", "retention-purge").contains(value);
        }
    }
}
