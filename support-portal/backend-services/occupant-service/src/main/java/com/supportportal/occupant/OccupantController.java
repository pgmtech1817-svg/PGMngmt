package com.supportportal.occupant;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/occupants")
public class OccupantController {
    private final Map<UUID, Map<String, Object>> requests = new ConcurrentHashMap<>();

    @PostMapping("/join-requests")
    public ResponseEntity<?> createJoinRequest(@RequestBody Map<String, Object> body) {
        require(body, "pgId", "applicantUserId");
        UUID id = UUID.randomUUID();
        Map<String, Object> request = new LinkedHashMap<>(body);
        request.put("id", id);
        request.put("status", "PENDING");
        request.put("createdAt", OffsetDateTime.now());
        requests.put(id, request);
        return ResponseEntity.status(201).body(request);
    }

    @GetMapping("/join-requests/{id}")
    public ResponseEntity<?> getJoinRequest(@PathVariable UUID id) {
        Map<String, Object> request = requests.get(id);
        return request == null ? ResponseEntity.notFound().build() : ResponseEntity.ok(request);
    }

    @PostMapping("/join-requests/{id}/decision")
    public ResponseEntity<?> decide(@PathVariable UUID id, @RequestBody Map<String, String> body) {
        Map<String, Object> request = requests.get(id);
        if (request == null) return ResponseEntity.notFound().build();
        String status = body.get("status");
        if (!"APPROVED_ALLOTTED".equals(status) && !"REJECTED".equals(status)) {
            return ResponseEntity.badRequest().body(Map.of("message", "status must be APPROVED_ALLOTTED or REJECTED"));
        }
        request.put("status", status);
        request.put("decidedAt", OffsetDateTime.now());
        return ResponseEntity.ok(request);
    }

    private void require(Map<String, Object> body, String... fields) {
        for (String field : fields) {
            if (body.get(field) == null || body.get(field).toString().isBlank()) {
                throw new IllegalArgumentException(field + " is required");
            }
        }
    }
}
