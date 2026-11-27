package com.supportportal.auth.service;

import com.supportportal.auth.model.OtpVerification;
import com.supportportal.auth.repository.OtpVerificationRepository;
import com.supportportal.auth.repository.UserRepository;
import com.supportportal.auth.model.User;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.Map;

@Service
public class OtpService {
    private static final int MAX_ATTEMPTS = 5;
    private final SecureRandom random = new SecureRandom();
    private final OtpVerificationRepository otpRepository;
    private final UserRepository userRepository;
    private final int expiryMinutes;
    private final boolean exposeDevCode;
    private final JavaMailSender mailSender;
    private final String fromAddress;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    public OtpService(
            OtpVerificationRepository otpRepository,
            UserRepository userRepository,
            @Value("${app.otp.expiry-minutes:5}") int expiryMinutes,
            @Value("${app.otp.expose-dev-code:false}") boolean exposeDevCode,
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${app.mail.from:}") String fromAddress) {
        this.otpRepository = otpRepository;
        this.userRepository = userRepository;
        this.expiryMinutes = expiryMinutes;
        this.exposeDevCode = exposeDevCode;
        this.mailSender = mailSenderProvider.getIfAvailable();
        this.fromAddress = fromAddress;
    }

    @Transactional
    public Map<String, Object> request(String identifier, String intent) {
        String normalizedIdentifier = normalize(identifier);
        String normalizedIntent = normalizeIntent(intent);
        if (normalizedIdentifier.isBlank()) {
            throw new IllegalArgumentException("Email or phone is required");
        }
        if (userRepository.findByEmail(normalizedIdentifier).isEmpty()
                && userRepository.findByPhone(normalizedIdentifier).isEmpty()) {
            throw new IllegalArgumentException("No account exists for this identifier");
        }

        String code = String.format("%06d", random.nextInt(1_000_000));
        OtpVerification verification = new OtpVerification();
        verification.setIdentifier(normalizedIdentifier);
        verification.setIntent(normalizedIntent);
        verification.setOtpHash(hash(code));
        verification.setExpiresAt(OffsetDateTime.now().plusMinutes(expiryMinutes));
        otpRepository.save(verification);
        boolean emailSent = sendEmail(normalizedIdentifier, code);

        Map<String, Object> response = new HashMap<>();
        response.put("message", emailSent
                ? "OTP sent to your email"
                : "OTP generated; email delivery is not configured");
        response.put("expiresInSeconds", expiryMinutes * 60);
        if (exposeDevCode) {
            response.put("developmentCode", code);
        }
        return response;
    }

    @Transactional
    public Map<String, Object> requestPasswordReset(String identifier) {
        return request(identifier, "PASSWORD_RESET");
    }

    @Transactional
    public Map<String, Object> resetPassword(String identifier, String code, String newPassword) {
        if (newPassword == null || newPassword.length() < 8) {
            throw new IllegalArgumentException("Password must contain at least 8 characters");
        }
        verify(identifier, "PASSWORD_RESET", code);
        User user = userRepository.findByEmail(normalize(identifier))
                .orElseThrow(() -> new IllegalArgumentException("Account not found"));
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        return Map.of("message", "Password reset successfully");
    }

    private boolean sendEmail(String identifier, String code) {
        if (!identifier.contains("@") || mailSender == null || fromAddress.isBlank()) {
            return false;
        }
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(fromAddress);
        message.setTo(identifier);
        message.setSubject("Support Portal verification code");
        message.setText("Your verification code is " + code
                + ". It expires in " + expiryMinutes + " minutes.");
        mailSender.send(message);
        return true;
    }

    @Transactional
    public Map<String, Object> verify(String identifier, String intent, String code) {
        String normalizedIdentifier = normalize(identifier);
        String normalizedIntent = normalizeIntent(intent);
        if (code == null || !code.matches("\\d{6}")) {
            throw new IllegalArgumentException("OTP must contain exactly 6 digits");
        }

        OtpVerification verification = otpRepository
                .findTopByIdentifierAndIntentAndConsumedFalseOrderByCreatedAtDesc(
                        normalizedIdentifier, normalizedIntent)
                .orElseThrow(() -> new IllegalArgumentException("OTP is invalid or expired"));

        if (verification.getExpiresAt().isBefore(OffsetDateTime.now())) {
            throw new IllegalArgumentException("OTP is invalid or expired");
        }
        if (verification.getAttempts() >= MAX_ATTEMPTS) {
            throw new IllegalArgumentException("OTP retry limit exceeded");
        }
        verification.setAttempts(verification.getAttempts() + 1);
        if (!MessageDigest.isEqual(hash(code).getBytes(StandardCharsets.UTF_8),
                verification.getOtpHash().getBytes(StandardCharsets.UTF_8))) {
            otpRepository.save(verification);
            throw new IllegalArgumentException("OTP is invalid or expired");
        }

        verification.setConsumed(true);
        otpRepository.save(verification);
        userRepository.findByEmail(normalizedIdentifier)
                .or(() -> userRepository.findByPhone(normalizedIdentifier))
                .ifPresent(user -> {
                    user.setPhoneVerified(true);
                    userRepository.save(user);
                });

        return Map.of("verified", true, "message", "OTP verified");
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim().toLowerCase();
    }

    private String normalizeIntent(String value) {
        return value == null || value.isBlank() ? "SIGNUP" : value.trim().toUpperCase();
    }

    private String hash(String code) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(code.getBytes(StandardCharsets.UTF_8));
            StringBuilder result = new StringBuilder();
            for (byte value : digest) {
                result.append(String.format("%02x", value));
            }
            return result.toString();
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is unavailable", ex);
        }
    }
}
