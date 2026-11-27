package com.supportportal.auth.repository;

import com.supportportal.auth.model.OtpVerification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface OtpVerificationRepository extends JpaRepository<OtpVerification, Long> {
    Optional<OtpVerification> findTopByIdentifierAndIntentAndConsumedFalseOrderByCreatedAtDesc(
            String identifier, String intent);
}
