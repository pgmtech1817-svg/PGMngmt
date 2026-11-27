package com.supportportal.payment;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {
    private final Map<UUID, Map<String, Object>> invoices = new ConcurrentHashMap<>();

    @PostMapping("/invoices")
    public ResponseEntity<?> createInvoice(@RequestBody Map<String, Object> body) {
        Object amount = body.get("amount");
        if (body.get("occupantId") == null || amount == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "occupantId and amount are required"));
        }
        BigDecimal total;
        try {
            total = new BigDecimal(amount.toString());
            if (total.signum() <= 0) throw new NumberFormatException();
        } catch (NumberFormatException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", "amount must be a positive number"));
        }
        UUID id = UUID.randomUUID();
        Map<String, Object> invoice = new LinkedHashMap<>(body);
        invoice.put("id", id);
        invoice.put("invoiceNumber", "INV-" + id.toString().substring(0, 8).toUpperCase());
        invoice.put("amount", total);
        invoice.put("status", "PENDING");
        invoice.put("createdAt", OffsetDateTime.now());
        invoices.put(id, invoice);
        return ResponseEntity.status(201).body(invoice);
    }

    @GetMapping("/invoices/{id}")
    public ResponseEntity<?> getInvoice(@PathVariable UUID id) {
        Map<String, Object> invoice = invoices.get(id);
        return invoice == null ? ResponseEntity.notFound().build() : ResponseEntity.ok(invoice);
    }

    @PostMapping("/webhooks")
    public ResponseEntity<?> paymentWebhook(@RequestBody Map<String, String> body) {
        String invoiceId = body.get("invoiceId");
        String status = body.get("status");
        if (invoiceId == null || status == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "invoiceId and status are required"));
        }
        try {
            UUID id = UUID.fromString(invoiceId);
            Map<String, Object> invoice = invoices.get(id);
            if (invoice == null) return ResponseEntity.notFound().build();
            if (!Set.of("PAID", "OVERDUE", "CANCELLED").contains(status)) {
                return ResponseEntity.badRequest().body(Map.of("message", "Unsupported payment status"));
            }
            invoice.put("status", status);
            invoice.put("updatedAt", OffsetDateTime.now());
            return ResponseEntity.ok(invoice);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", "invoiceId must be a UUID"));
        }
    }
}
