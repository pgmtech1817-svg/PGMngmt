package com.supportportal.pg.service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.supportportal.pg.model.Pg;
import com.supportportal.pg.model.PgBed;
import com.supportportal.pg.model.PgBedBookingHistory;
import com.supportportal.pg.model.PgRoom;
import com.supportportal.pg.repository.PgBedBookingHistoryRepository;
import com.supportportal.pg.repository.PgBedRepository;
import com.supportportal.pg.repository.PgRepository;
import com.supportportal.pg.repository.PgRoomRepository;

@Service
public class PgInventoryService {
    private final PgRoomRepository rooms;
    private final PgBedRepository beds;
    private final PgBedBookingHistoryRepository bookingHistory;
    private final PgRepository pgs;
    public PgInventoryService(PgRoomRepository rooms, PgBedRepository beds,
            PgBedBookingHistoryRepository bookingHistory, PgRepository pgs) {
        this.rooms = rooms; this.beds = beds; this.bookingHistory = bookingHistory; this.pgs = pgs;
    }

    @Transactional
    public void generate(Pg pg) {
        if (pg.getId() == null) return;
        Map<Integer, Integer> roomCounts = roomCountsBySharing(pg);
        if (roomCounts.isEmpty()) return;
        if (!rooms.findByPgIdOrderByRoomNumberAsc(pg.getId()).isEmpty()) return;
        int number = 1;
        List<Integer> sharingTypes = new ArrayList<>(roomCounts.keySet());
        Collections.sort(sharingTypes);
        for (Integer sharing : sharingTypes) {
            int count = Math.max(0, roomCounts.getOrDefault(sharing, 0));
            for (int i = 0; i < count; i++) {
                PgRoom room = rooms.save(new PgRoom(pg.getId(), String.format("Room %02d", number++),
                        sharing + "-SHARING", sharing));
                for (int bed = 1; bed <= sharing; bed++)
                    beds.save(new PgBed(pg.getId(), room.getId(), bed));
            }
        }
        syncTotals(pg);
    }

    private Map<Integer, Integer> roomCountsBySharing(Pg pg) {
        Map<Integer, Integer> counts = new LinkedHashMap<>();
        if (pg.getRoomSharingCounts() != null && !pg.getRoomSharingCounts().isBlank()) {
            try {
                Map<?, ?> raw = new com.fasterxml.jackson.databind.ObjectMapper().readValue(pg.getRoomSharingCounts(), Map.class);
                for (Map.Entry<?, ?> entry : raw.entrySet()) {
                    if (entry.getKey() == null || entry.getValue() == null) continue;
                    try {
                        int sharing = Integer.parseInt(String.valueOf(entry.getKey()));
                        int count = Integer.parseInt(String.valueOf(entry.getValue()));
                        if (sharing >= 1 && sharing <= 16 && count > 0) counts.put(sharing, count);
                    } catch (NumberFormatException ignored) {
                        // ignore invalid sharing values
                    }
                }
            } catch (Exception ignored) {
                // fallback to legacy fields below
            }
        }
        if (!counts.isEmpty()) return counts;
        counts.put(1, Math.max(0, value(pg.getSingleRooms())));
        counts.put(2, Math.max(0, value(pg.getDoubleRooms())));
        counts.put(3, Math.max(0, value(pg.getTripleRooms())));
        counts.entrySet().removeIf(entry -> entry.getValue() <= 0);
        return counts;
    }

    @Transactional
    public Map<String, Object> inventory(Long pgId) {
        List<PgRoom> roomList = rooms.findByPgIdOrderByRoomNumberAsc(pgId);
        List<PgBed> bedList = beds.findByPgIdOrderByRoomIdAscBedNumberAsc(pgId);
        List<Map<String, Object>> result = new ArrayList<>();
        for (PgRoom room : roomList) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", room.getId()); item.put("roomNumber", room.getRoomNumber());
            item.put("floorName", room.getFloorName());
            item.put("sharingType", room.getSharingType()); item.put("capacity", room.getCapacity());
            item.put("beds", bedList.stream().filter(b -> room.getId().equals(b.getRoomId())).toList());
            result.add(item);
        }
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("pgId", pgId); response.put("rooms", result);
        response.put("totalBeds", bedList.size());
        response.put("occupiedBeds", bedList.stream().filter(b -> "OCCUPIED".equals(b.getStatus())).count());
        response.put("availableBeds", bedList.stream().filter(b -> "VACANT".equals(b.getStatus())).count());
        return response;
    }

    @Transactional(readOnly = true)
    public List<PgBedBookingHistory> bookingHistory(Long pgId) {
        return bookingHistory.findByPgIdOrderByChangedAtDescIdDesc(pgId);
    }

    @Transactional
    public Map<String, Object> configureRooms(Long pgId, List<RoomConfiguration> configurations) {
        Pg pg = pgs.findById(pgId).orElseThrow(NoSuchElementException::new);
        if (configurations == null || configurations.isEmpty() || configurations.size() > 100)
            throw new IllegalArgumentException("Configure between 1 and 100 rooms");

        List<PgRoom> existingRooms = rooms.findByPgIdOrderByRoomNumberAsc(pgId);
        Map<String, PgRoom> existingByNumber = new HashMap<>();
        existingRooms.forEach(room -> existingByNumber.put(room.getRoomNumber(), room));
        Set<String> requestedNumbers = new HashSet<>();

        for (RoomConfiguration configuration : configurations) {
            String roomNumber = configuration.roomNumber() == null ? "" : configuration.roomNumber().trim();
                String floorName = configuration.floorName() == null || configuration.floorName().isBlank()
                    ? "Ground Floor" : configuration.floorName().trim();
            int sharing = configuration.sharing() == null ? 0 : configuration.sharing();
            int lower = configuration.lowerBeds() == null ? -1 : configuration.lowerBeds();
            int upper = configuration.upperBeds() == null ? -1 : configuration.upperBeds();
            if (roomNumber.isBlank() || roomNumber.length() > 32 || !requestedNumbers.add(roomNumber))
                throw new IllegalArgumentException("Room numbers must be unique and no longer than 32 characters");
            if (floorName.length() > 64)
                throw new IllegalArgumentException("Floor name must be no longer than 64 characters");
            if (sharing < 1 || sharing > 16 || lower < 0 || upper < 0 || lower + upper != sharing)
                throw new IllegalArgumentException("Lower and upper beds must add up to the room sharing capacity");
        }

        for (PgRoom existing : existingRooms) {
            if (!requestedNumbers.contains(existing.getRoomNumber())) {
                List<PgBed> roomBeds = beds.findByRoomIdOrderByBedNumberAsc(existing.getId());
                if (roomBeds.stream().anyMatch(bed -> "OCCUPIED".equals(bed.getStatus())))
                    throw new IllegalArgumentException("Move occupants before removing " + existing.getRoomNumber());
                beds.deleteByRoomId(existing.getId());
                rooms.delete(existing);
            }
        }

        for (RoomConfiguration configuration : configurations) {
            String roomNumber = configuration.roomNumber().trim();
            int capacity = configuration.sharing();
            int lowerBeds = configuration.lowerBeds();
            String floorName = configuration.floorName() == null || configuration.floorName().isBlank()
                    ? "Ground Floor" : configuration.floorName().trim();
            PgRoom room = existingByNumber.get(roomNumber);
            if (room == null) room = new PgRoom(pgId, roomNumber, floorName, capacity + "-SHARING", capacity);
            else {
                room.setFloorName(floorName);
                room.setSharingType(capacity + "-SHARING");
                room.setCapacity(capacity);
            }
            room = rooms.save(room);

            List<PgBed> currentBeds = beds.findByRoomIdOrderByBedNumberAsc(room.getId());
            if (currentBeds.size() > capacity) {
                if (currentBeds.subList(capacity, currentBeds.size()).stream()
                        .anyMatch(bed -> "OCCUPIED".equals(bed.getStatus())))
                    throw new IllegalArgumentException("Move occupants before reducing " + roomNumber + " capacity");
                beds.deleteByRoomIdAndBedNumberGreaterThan(room.getId(), capacity);
            }
            Map<Integer, PgBed> bedsByNumber = new HashMap<>();
            currentBeds.stream().filter(bed -> bed.getBedNumber() <= capacity)
                    .forEach(bed -> bedsByNumber.put(bed.getBedNumber(), bed));
            for (int bedNumber = 1; bedNumber <= capacity; bedNumber++) {
                PgBed bed = bedsByNumber.get(bedNumber);
                if (bed == null) bed = new PgBed(pgId, room.getId(), bedNumber);
                bed.setBedType(bedNumber <= lowerBeds ? "LOWER" : "UPPER");
                bed = beds.save(bed);
                bedsByNumber.put(bedNumber, bed);
            }
            if (configuration.occupants() != null) {
                Set<Integer> assignedBedNumbers = new HashSet<>();
                for (BedAssignment assignment : configuration.occupants()) {
                    if (assignment.bedNumber() == null || assignment.bedNumber() < 1
                            || assignment.bedNumber() > capacity || !assignedBedNumbers.add(assignment.bedNumber()))
                        throw new IllegalArgumentException("Occupant assignments must reference a unique bed in " + roomNumber);
                    Map<String, Object> occupancy = new HashMap<>();
                    occupancy.put("occupied", true);
                    occupancy.put("occupancySource", "ONBOARDING");
                    occupancy.put("occupantName", assignment.name());
                    occupancy.put("occupantEmail", assignment.email());
                    occupancy.put("occupantPhone", assignment.phone());
                    update(bedsByNumber.get(assignment.bedNumber()).getId(), occupancy);
                }
            }
        }

        syncTotals(pg);
        return inventory(pgId);
    }

    @Transactional
    public PgBed update(Long bedId, Map<String, Object> body) {
        PgBed bed = beds.findById(bedId).orElseThrow(NoSuchElementException::new);
        boolean occupied = Boolean.TRUE.equals(body.get("occupied"));
        if (occupied) {
            String source = String.valueOf(body.getOrDefault("occupancySource", "ONBOARDING"));
            if (!"ONBOARDING".equals(source) && !Boolean.TRUE.equals(body.get("approvedJoinRequest")))
                throw new IllegalArgumentException("Only onboarding or an approved join request can occupy a bed");
            String email = normalized(body.get("occupantEmail"));
            String phone = normalized(body.get("occupantPhone"));
            if (email.isBlank() && phone.isBlank())
                throw new IllegalArgumentException("Enter an occupant email or phone number");
            boolean alreadyAssigned = beds.findByPgIdOrderByRoomIdAscBedNumberAsc(bed.getPgId()).stream()
                    .filter(other -> !other.getId().equals(bed.getId()) && "OCCUPIED".equals(other.getStatus()))
                    .anyMatch(other -> (!email.isBlank() && email.equals(normalized(other.getOccupantEmail())))
                            || (!phone.isBlank() && phone.equals(normalized(other.getOccupantPhone()))));
            if (alreadyAssigned) throw new IllegalArgumentException("This occupant is already assigned to another bed");
            if (!"OCCUPIED".equals(bed.getStatus())) {
                PgRoom room = rooms.findById(bed.getRoomId()).orElseThrow(NoSuchElementException::new);
                bookingHistory.save(new PgBedBookingHistory(bed.getPgId(), room.getRoomNumber(), bed.getBedNumber(),
                        bed.getBedType(), "BOOKED", (String) body.get("occupantName"),
                        (String) body.get("occupantEmail"), (String) body.get("occupantPhone"), Instant.now()));
            }
            bed.setStatus("OCCUPIED"); bed.setOccupancySource(source); bed.setOccupiedAt(Instant.now());
            bed.setOccupantName((String) body.get("occupantName"));
            bed.setOccupantEmail((String) body.get("occupantEmail"));
            bed.setOccupantPhone((String) body.get("occupantPhone"));
        } else {
            if ("OCCUPIED".equals(bed.getStatus())) {
                PgRoom room = rooms.findById(bed.getRoomId()).orElseThrow(NoSuchElementException::new);
                bookingHistory.save(new PgBedBookingHistory(bed.getPgId(), room.getRoomNumber(), bed.getBedNumber(),
                        bed.getBedType(), "RELEASED", bed.getOccupantName(), bed.getOccupantEmail(),
                        bed.getOccupantPhone(), Instant.now()));
            }
            bed.setStatus("VACANT"); bed.setOccupancySource(null); bed.setOccupiedAt(null);
            bed.setOccupantName(null); bed.setOccupantEmail(null); bed.setOccupantPhone(null);
        }
        PgBed saved = beds.save(bed);
        pgs.findById(bed.getPgId()).ifPresent(this::syncTotals);
        return saved;
    }

    private void syncTotals(Pg pg) {
        int total = (int) beds.countByPgIdAndStatus(pg.getId(), "VACANT") + (int) beds.countByPgIdAndStatus(pg.getId(), "OCCUPIED");
        pg.setTotalBeds(total); pg.setAvailableBeds((int) beds.countByPgIdAndStatus(pg.getId(), "VACANT")); pgs.save(pg);
    }
    private int value(Integer n) { return n == null ? 0 : n; }
    private String normalized(Object value) { return value == null ? "" : value.toString().trim().toLowerCase(Locale.ROOT); }

    public record RoomConfiguration(String roomNumber, String floorName, Integer sharing, Integer lowerBeds, Integer upperBeds,
            List<BedAssignment> occupants) {}
    public record BedAssignment(Integer bedNumber, String name, String email, String phone) {}
}
