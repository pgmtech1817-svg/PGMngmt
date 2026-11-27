package com.supportportal.auth.service;

import com.supportportal.auth.model.User;
import com.supportportal.auth.repository.UserRepository;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.Date;
import java.util.HashMap;
import java.util.Map;
import java.util.List;
import java.nio.charset.StandardCharsets;

@Service
public class UserServiceImpl implements UserService {
    private final UserRepository userRepository;
    private final KafkaEventPublisher eventPublisher;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
    private final byte[] jwtKey;
    private final long jwtExpirationMs;

    public UserServiceImpl(UserRepository userRepository, KafkaEventPublisher eventPublisher, @Value("${app.jwtSecret}") String secret, @Value("${app.jwtExpirationMs}") long jwtExpirationMs) {
        this.userRepository = userRepository;
        this.eventPublisher = eventPublisher;
        this.jwtKey = secret.getBytes(StandardCharsets.UTF_8);
        if (this.jwtKey.length < 32) {
            throw new IllegalArgumentException("app.jwtSecret must be at least 32 UTF-8 bytes for HMAC-SHA JWT signing");
        }
        this.jwtExpirationMs = jwtExpirationMs;
    }

    @Override
    public Map<String, Object> authenticate(String email, String password) {
        var opt = userRepository.findByEmail(email);
        if (opt.isEmpty()) throw new RuntimeException("Invalid credentials");
        User user = opt.get();
        if (!encoder.matches(password, user.getPasswordHash())) throw new RuntimeException("Invalid credentials");
        if ("SUSPENDED".equals(user.getAccountStatus()) || "PENDING_APPROVAL".equals(user.getAccountStatus())) {
            throw new RuntimeException("Account is not active");
        }

        Date now = new Date();
        Date exp = new Date(now.getTime() + jwtExpirationMs);
        String token = Jwts.builder()
                .setSubject(user.getEmail())
                .claim("id", user.getId())
                .claim("name", user.getName())
                .claim("role", user.getRole())
                .setIssuedAt(now)
                .setExpiration(exp)
                .signWith(Keys.hmacShaKeyFor(jwtKey))
                .compact();

        Map<String,Object> resp = new HashMap<>();
        Map<String,Object> usr = new HashMap<>();
        usr.put("id", user.getId()); usr.put("name", user.getName()); usr.put("email", user.getEmail()); usr.put("role", user.getRole()); usr.put("accountStatus", user.getAccountStatus());
        resp.put("token", token);
        resp.put("user", usr);
        return resp;
    }

    @Override
    public Map<String, Object> register(String name, String email, String phone, String password, String role) {
        if (name == null || name.isBlank() || email == null || email.isBlank() || password == null || password.length() < 8) {
            throw new IllegalArgumentException("Name, email and a password of at least 8 characters are required");
        }
        String normalizedEmail = email.trim().toLowerCase();
        if (userRepository.findByEmail(normalizedEmail).isPresent()) {
            throw new IllegalArgumentException("Email is already registered");
        }
        String normalizedRole = "OWNER".equalsIgnoreCase(role) ? "OWNER"
                : ("ADMIN".equalsIgnoreCase(role) ? "ADMIN" : "OCCUPANT");
        User user = new User();
        user.setName(name.trim());
        user.setEmail(normalizedEmail);
        user.setPhone(phone);
        user.setPasswordHash(encoder.encode(password));
        user.setRole(normalizedRole);
        user.setAccountStatus("OWNER".equals(normalizedRole) ? "PENDING_APPROVAL" : "ACTIVE");
        User saved = userRepository.save(user);
        eventPublisher.publishUserRegistered(saved.getId(), saved.getEmail(), saved.getRole(), saved.getAccountStatus());
        Map<String, Object> response = new HashMap<>();
        response.put("id", saved.getId());
        response.put("email", saved.getEmail());
        response.put("role", saved.getRole());
        response.put("accountStatus", saved.getAccountStatus());
        response.put("message", "OWNER".equals(normalizedRole) ? "Registration submitted for approval" : "Registration successful");
        return response;
    }

    public List<User> pendingOwners() {
        return userRepository.findByRoleAndAccountStatus("OWNER", "PENDING_APPROVAL");
    }

    public User approveOwner(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Owner account not found"));
        if (!"OWNER".equals(user.getRole())) {
            throw new IllegalArgumentException("Only owner accounts can be approved");
        }
        user.setAccountStatus("ACTIVE");
        return userRepository.save(user);
    }

}
