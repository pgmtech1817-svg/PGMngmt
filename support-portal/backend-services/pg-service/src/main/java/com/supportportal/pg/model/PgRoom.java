package com.supportportal.pg.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(name = "pg_rooms", uniqueConstraints = @UniqueConstraint(name = "uk_pg_room_number", columnNames = {"pg_id", "room_number"}))
public class PgRoom {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "pg_id", nullable = false) private Long pgId;
    @Column(name = "room_number", nullable = false) private String roomNumber;
    @Column(name = "floor_name", nullable = false, length = 64) private String floorName = "Ground Floor";
    @Column(name = "sharing_type", nullable = false) private String sharingType;
    @Column(nullable = false) private Integer capacity;

    public PgRoom() {}
    public PgRoom(Long pgId, String roomNumber, String sharingType, Integer capacity) {
        this.pgId = pgId; this.roomNumber = roomNumber; this.sharingType = sharingType; this.capacity = capacity;
    }
    public PgRoom(Long pgId, String roomNumber, String floorName, String sharingType, Integer capacity) {
        this(pgId, roomNumber, sharingType, capacity);
        this.floorName = floorName == null || floorName.isBlank() ? "Ground Floor" : floorName.trim();
    }
    public Long getId() { return id; } public Long getPgId() { return pgId; }
    public String getRoomNumber() { return roomNumber; } public void setRoomNumber(String v) { roomNumber = v; }
    public String getFloorName() { return floorName; } public void setFloorName(String v) { floorName = v; }
    public String getSharingType() { return sharingType; } public void setSharingType(String v) { sharingType = v; }
    public Integer getCapacity() { return capacity; } public void setCapacity(Integer v) { capacity = v; }
}
