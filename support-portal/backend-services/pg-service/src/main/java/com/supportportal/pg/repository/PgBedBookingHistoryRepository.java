package com.supportportal.pg.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.supportportal.pg.model.PgBedBookingHistory;

public interface PgBedBookingHistoryRepository extends JpaRepository<PgBedBookingHistory, Long> {
    List<PgBedBookingHistory> findByPgIdOrderByChangedAtDescIdDesc(Long pgId);
}