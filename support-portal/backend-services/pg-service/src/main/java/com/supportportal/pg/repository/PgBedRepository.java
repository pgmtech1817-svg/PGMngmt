package com.supportportal.pg.repository;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.supportportal.pg.model.PgBed;
public interface PgBedRepository extends JpaRepository<PgBed, Long> {
    List<PgBed> findByPgIdOrderByRoomIdAscBedNumberAsc(Long pgId);
    List<PgBed> findByRoomIdOrderByBedNumberAsc(Long roomId);
    void deleteByRoomIdAndBedNumberGreaterThan(Long roomId, Integer bedNumber);
    void deleteByRoomId(Long roomId);
    long countByPgIdAndStatus(Long pgId, String status);
    void deleteByPgId(Long pgId);
}
