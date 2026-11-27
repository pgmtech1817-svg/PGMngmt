package com.supportportal.pg.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.supportportal.pg.model.Pg;

public interface PgRepository extends JpaRepository<Pg, Long> {
    List<Pg> findByApprovedFalseOrderByCreatedAtAsc();

    @Query(value = "SELECT p.id, p.name, p.address, p.description, p.latitude, p.longitude, p.google_map_link, p.rating, p.review_count, p.total_beds, p.available_beds, p.single_bed_rate, p.double_sharing_rate, p.shared_rate, p.facilities, p.image_urls, p.created_at, (6371 * acos(cos(radians(:lat)) * cos(radians(p.latitude)) * cos(radians(p.longitude) - radians(:lng)) + sin(radians(:lat)) * sin(radians(p.latitude)))) AS distance_km FROM pgs p WHERE p.approved = true HAVING distance_km <= :radiusKm ORDER BY distance_km", nativeQuery = true)
    List<Object[]> findNearbyRaw(@Param("lat") double lat, @Param("lng") double lng, @Param("radiusKm") double radiusKm);
}
