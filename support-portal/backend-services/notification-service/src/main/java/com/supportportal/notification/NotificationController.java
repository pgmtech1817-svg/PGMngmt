package com.supportportal.notification;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.concurrent.CopyOnWriteArrayList;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private final List<Map<String, Object>> notifications = new CopyOnWriteArrayList<>();

    @PostMapping
    public ResponseEntity<?> queue(@RequestBody Map<String, Object> body) {
        if (body.get("recipient") == null || body.get("template") == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "recipient and template are required"));
        }
        Map<String, Object> notification = new LinkedHashMap<>(body);
        notification.put("id", UUID.randomUUID());
        notification.put("status", "QUEUED");
        notification.put("createdAt", OffsetDateTime.now());
        notifications.add(notification);
        return ResponseEntity.status(202).body(notification);
    }

    @GetMapping
    public List<Map<String, Object>> list() {
        return List.copyOf(notifications);
    }
}
