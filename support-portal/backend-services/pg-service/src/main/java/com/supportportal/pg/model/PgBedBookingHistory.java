package com.supportportal.pg.model;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "pg_bed_booking_history")
public class PgBedBookingHistory {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "pg_id", nullable = false)
    private Long pgId;

    @Column(name = "room_number", nullable = false)
    private String roomNumber;

    @Column(name = "bed_number", nullable = false)
    private Integer bedNumber;

    @Column(name = "bed_type", nullable = false)
    private String bedType;

    @Column(nullable = false)
    private String action;

    @Column(name = "occupant_name")
    private String occupantName;

    @Column(name = "occupant_email")
    private String occupantEmail;

    @Column(name = "occupant_phone")
    private String occupantPhone;

    @Column(name = "changed_at", nullable = false)
    private Instant changedAt;

    protected PgBedBookingHistory() {}

    public PgBedBookingHistory(Long pgId, String roomNumber, Integer bedNumber, String bedType,
            String action, String occupantName, String occupantEmail, String occupantPhone, Instant changedAt) {
        this.pgId = pgId;
        this.roomNumber = roomNumber;
        this.bedNumber = bedNumber;
        this.bedType = bedType;
        this.action = action;
        this.occupantName = occupantName;
        this.occupantEmail = occupantEmail;
        this.occupantPhone = occupantPhone;
        this.changedAt = changedAt;
    }

    public Long getId() { return id; }
    public Long getPgId() { return pgId; }
    public String getRoomNumber() { return roomNumber; }
    public Integer getBedNumber() { return bedNumber; }
    public String getBedType() { return bedType; }
    public String getAction() { return action; }
    public String getOccupantName() { return occupantName; }
    public String getOccupantEmail() { return occupantEmail; }
    public String getOccupantPhone() { return occupantPhone; }
    public Instant getChangedAt() { return changedAt; }
}