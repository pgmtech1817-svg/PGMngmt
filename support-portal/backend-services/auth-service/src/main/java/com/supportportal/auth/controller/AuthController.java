package com.supportportal.auth.controller;

import com.supportportal.auth.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final UserService userService;
    private final com.supportportal.auth.service.OtpService otpService;

    public AuthController(UserService userService, com.supportportal.auth.service.OtpService otpService) {
        this.userService = userService;
        this.otpService = otpService;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String,String> body){
        String email = body.get("email");
        String password = body.get("password");
        if (email == null || password == null) return ResponseEntity.badRequest().body(Map.of("message","email and password required"));
        try {
            Map<String,Object> resp = userService.authenticate(email, password);
            return ResponseEntity.ok(resp);
        } catch (RuntimeException ex) {
            return ResponseEntity.status(401).body(Map.of("message", ex.getMessage()));
        }
    }

    @PostMapping("/otp/request")
    public ResponseEntity<?> requestOtp(@RequestBody Map<String, String> body) {
        try {
            return ResponseEntity.accepted().body(
                    otpService.request(body.get("identifier"), body.get("intent")));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }

    @PostMapping("/otp/verify")
    public ResponseEntity<?> verifyOtp(@RequestBody Map<String, String> body) {
        try {
            return ResponseEntity.ok(otpService.verify(
                    body.get("identifier"), body.get("intent"), body.get("code")));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }

    @PostMapping("/password/forgot")
    public ResponseEntity<?> forgotPassword(@RequestBody Map<String, String> body) {
        try {
            return ResponseEntity.accepted().body(otpService.requestPasswordReset(body.get("email")));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }

    @PostMapping("/password/reset")
    public ResponseEntity<?> resetPassword(@RequestBody Map<String, String> body) {
        try {
            return ResponseEntity.ok(otpService.resetPassword(
                    body.get("email"), body.get("code"), body.get("newPassword")));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }

    @PostMapping("/signup")
    public ResponseEntity<?> signup(@RequestBody Map<String,String> body) {
        try {
            return ResponseEntity.status(201).body(userService.register(
                    body.get("name"), body.get("email"), body.get("phone"),
                    body.get("password"), body.get("role")));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }

    @GetMapping("/admin/pending-owners")
    public ResponseEntity<?> pendingOwners() {
        return ResponseEntity.ok(userService.pendingOwners());
    }

    @PostMapping("/admin/owners/{id}/approve")
    public ResponseEntity<?> approveOwner(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(userService.approveOwner(id));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }
}
