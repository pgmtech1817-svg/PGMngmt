package com.supportportal.pg.model;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(name = "pg_beds", uniqueConstraints = @UniqueConstraint(name = "uk_pg_bed_number", columnNames = {"room_id", "bed_number"}))
public class PgBed {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "pg_id", nullable = false) private Long pgId;
    @Column(name = "room_id", nullable = false) private Long roomId;
    @Column(name = "bed_number", nullable = false) private Integer bedNumber;
    @Column(name = "bed_type", nullable = false, columnDefinition = "varchar(16) not null default 'LOWER'") private String bedType = "LOWER";
    @Column(nullable = false) private String status = "VACANT";
    @Column(name = "occupancy_source") private String occupancySource;
    @Column(name = "occupant_name") private String occupantName;
    @Column(name = "occupant_email") private String occupantEmail;
    @Column(name = "occupant_phone") private String occupantPhone;
    @Column(name = "occupied_at") private Instant occupiedAt;

    public PgBed() {}
    public PgBed(Long pgId, Long roomId, Integer bedNumber) {
        this.pgId = pgId; this.roomId = roomId; this.bedNumber = bedNumber;
    }
    public Long getId() { return id; } public Long getPgId() { return pgId; }
    public Long getRoomId() { return roomId; } public Integer getBedNumber() { return bedNumber; }
    public String getBedType() { return bedType; } public void setBedType(String v) { bedType = v; }
    public String getStatus() { return status; } public void setStatus(String v) { status = v; }
    public String getOccupancySource() { return occupancySource; } public void setOccupancySource(String v) { occupancySource = v; }
    public String getOccupantName() { return occupantName; } public void setOccupantName(String v) { occupantName = v; }
    public String getOccupantEmail() { return occupantEmail; } public void setOccupantEmail(String v) { occupantEmail = v; }
    public String getOccupantPhone() { return occupantPhone; } public void setOccupantPhone(String v) { occupantPhone = v; }
    public Instant getOccupiedAt() { return occupiedAt; } public void setOccupiedAt(Instant v) { occupiedAt = v; }
}
