package com.supportportal.pg.controller;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.interceptor.TransactionAspectSupport;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.supportportal.pg.model.Pg;
import com.supportportal.pg.model.PgDocument;
import com.supportportal.pg.repository.PgDocumentRepository;
import com.supportportal.pg.repository.PgRepository;
import com.supportportal.pg.service.KafkaEventPublisher;
import com.supportportal.pg.service.PgInventoryService;

@RestController
@RequestMapping("/api/pgs")
public class PgController {
    private final PgRepository repo;
    private final KafkaEventPublisher eventPublisher;
    private final PgDocumentRepository documentRepo;
    private final PgInventoryService inventoryService;
    public PgController(PgRepository repo, KafkaEventPublisher eventPublisher, PgDocumentRepository documentRepo, PgInventoryService inventoryService){ this.repo = repo; this.eventPublisher = eventPublisher; this.documentRepo = documentRepo; this.inventoryService = inventoryService; }

    @PostMapping(value = "/submit", consumes = "multipart/form-data")
    @Transactional
    public ResponseEntity<?> submit(@RequestPart("data") Pg p,
            @RequestPart("ownershipProof") MultipartFile ownershipProof,
            @RequestPart("ownerKyc") MultipartFile ownerKyc,
            @RequestPart("propertyRegistration") MultipartFile propertyRegistration,
            @RequestPart("fireSafetyCertificate") MultipartFile fireSafetyCertificate,
            @RequestPart("addressProof") MultipartFile addressProof,
            @RequestPart(value = "rooms", required = false) List<PgInventoryService.RoomConfiguration> roomConfigurations) {
        if (p.getName() == null || p.getName().isBlank() || p.getAddress() == null || p.getAddress().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "PG name and address are required"));
        }
        MultipartFile[] files = { ownershipProof, ownerKyc, propertyRegistration, fireSafetyCertificate, addressProof };
        String[] types = { "OWNERSHIP_LEASE", "OWNER_KYC", "PROPERTY_REGISTRATION", "FIRE_SAFETY", "ADDRESS_PROOF" };
        for (MultipartFile file : files) {
            if (file == null || file.isEmpty()) return ResponseEntity.badRequest().body(Map.of("message", "All five required documents must be uploaded"));
        }
        try {
            p.setApproved(false);
            p.setReviewComment(null);
            Pg saved = repo.save(p);
            if (roomConfigurations == null || roomConfigurations.isEmpty()) inventoryService.generate(saved);
            else inventoryService.configureRooms(saved.getId(), roomConfigurations);
            for (int i = 0; i < files.length; i++) {
                PgDocument document = new PgDocument();
                document.setPgId(saved.getId());
                document.setDocumentType(types[i]);
                document.setFileName(files[i].getOriginalFilename());
                document.setContentType(files[i].getContentType());
                document.setFileSize(files[i].getSize());
                document.setContent(files[i].getBytes());
                document.setApproved(false);
                documentRepo.save(document);
            }
            eventPublisher.publishPgCreated(saved);
            return ResponseEntity.status(201).body(saved);
        } catch (IllegalArgumentException ex) {
            TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        } catch (Exception ex) {
            TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
            return ResponseEntity.internalServerError().body(Map.of("message", "Unable to store property documents"));
        }
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody Pg p){
        if (p.getName() == null || p.getName().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "PG name is required"));
        }
        p.setApproved(false);
        p.setReviewComment(null);
        Pg saved = repo.save(p);
        inventoryService.generate(saved);
        eventPublisher.publishPgCreated(saved);
        return ResponseEntity.status(201).body(saved);
    }

    @org.springframework.web.bind.annotation.PutMapping("/{id}")
    public ResponseEntity<?> updateOwnerProperty(@PathVariable Long id, @RequestBody Pg changes) {
        return repo.findById(id).map(pg -> {
            if (changes.getOwnerId() == null || !changes.getOwnerId().equals(pg.getOwnerId()))
                return ResponseEntity.status(403).body(Map.of("message", "Only the property owner can edit these details"));
            if (changes.getName() == null || changes.getName().isBlank()
                    || changes.getAddress() == null || changes.getAddress().isBlank())
                return ResponseEntity.badRequest().body(Map.of("message", "PG name and address are required"));

            pg.setName(changes.getName());
            pg.setAddress(changes.getAddress());
            pg.setDescription(changes.getDescription());
            pg.setLatitude(changes.getLatitude());
            pg.setLongitude(changes.getLongitude());
            pg.setGoogleMapLink(changes.getGoogleMapLink());
            pg.setSingleBedRate(changes.getSingleBedRate());
            pg.setDoubleSharingRate(changes.getDoubleSharingRate());
            pg.setTripleSharingRate(changes.getTripleSharingRate());
            pg.setSharedRate(changes.getSharedRate());
            pg.setRoomSharingRates(changes.getRoomSharingRates());
            pg.setFacilities(changes.getFacilities());
            pg.setImageUrls(changes.getImageUrls());
            return ResponseEntity.ok(repo.save(pg));
        }).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/review")
    public ResponseEntity<?> review(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        return repo.findById(id).map(pg -> {
            boolean approved = Boolean.TRUE.equals(body.get("approved"));
            pg.setApproved(approved);
            pg.setReviewComment(String.valueOf(body.getOrDefault("comment", "")));
            return ResponseEntity.ok(repo.save(pg));
        }).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @GetMapping("/pending")
    public ResponseEntity<?> pending() { return ResponseEntity.ok(repo.findByApprovedFalseOrderByCreatedAtAsc()); }

    @GetMapping("/{id}/documents")
    public ResponseEntity<?> documents(@PathVariable Long id) {
        if (!repo.existsById(id)) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(documentRepo.findByPgIdOrderByCreatedAtAsc(id).stream().map(d -> {
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("id", d.getId()); result.put("pgId", d.getPgId());
            result.put("documentType", d.getDocumentType()); result.put("fileName", d.getFileName());
            result.put("contentType", d.getContentType()); result.put("fileSize", d.getFileSize());
            result.put("approved", d.getApproved()); result.put("reviewComment", d.getReviewComment());
            result.put("createdAt", d.getCreatedAt()); return result;
        }).toList());
    }

    @PostMapping("/documents/{documentId}/review")
    public ResponseEntity<?> reviewDocument(@PathVariable Long documentId, @RequestBody Map<String, Object> body) {
        return documentRepo.findById(documentId).map(document -> {
            boolean approved = Boolean.TRUE.equals(body.get("approved"));
            document.setApproved(approved);
            document.setReviewComment(String.valueOf(body.getOrDefault("comment", "")));
            return ResponseEntity.ok(documentRepo.save(document));
        }).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @GetMapping("/documents/{documentId}/content")
    public ResponseEntity<?> documentContent(@PathVariable Long documentId) {
        return documentRepo.findById(documentId).map(document -> ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + document.getFileName() + "\"")
                .contentType(MediaType.parseMediaType(document.getContentType() == null ? MediaType.APPLICATION_OCTET_STREAM_VALUE : document.getContentType()))
                .body(document.getContent())).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getById(@PathVariable Long id) {
        return repo.findById(id)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @GetMapping("/{id}/inventory")
    public ResponseEntity<?> inventory(@PathVariable Long id) {
        if (!repo.existsById(id)) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(inventoryService.inventory(id));
    }

    @GetMapping("/{id}/booking-history")
    public ResponseEntity<?> bookingHistory(@PathVariable Long id) {
        if (!repo.existsById(id)) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(inventoryService.bookingHistory(id));
    }

    @PostMapping("/{id}/inventory/generate")
    public ResponseEntity<?> generateInventory(@PathVariable Long id) {
        return repo.findById(id).map(pg -> { inventoryService.generate(pg); return ResponseEntity.ok(inventoryService.inventory(id)); })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @org.springframework.web.bind.annotation.PutMapping("/{id}/inventory/rooms")
    public ResponseEntity<?> configureRooms(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        try {
            Object rawRooms = body.get("rooms");
            if (!(rawRooms instanceof List<?> roomItems))
                throw new IllegalArgumentException("A rooms list is required");
            List<PgInventoryService.RoomConfiguration> configurations = new ArrayList<>();
            for (Object item : roomItems) {
                if (!(item instanceof Map<?, ?> room))
                    throw new IllegalArgumentException("Each room must be an object");
                Object roomNumber = room.get("roomNumber");
                configurations.add(new PgInventoryService.RoomConfiguration(
                    roomNumber == null ? null : roomNumber.toString(),
                        room.get("floorName") == null ? null : room.get("floorName").toString(),
                        integerValue(room.get("sharing")),
                        integerValue(room.get("lowerBeds")),
                        integerValue(room.get("upperBeds")),
                        parseOccupants(room.get("occupants"))));
            }
            return ResponseEntity.ok(inventoryService.configureRooms(id, configurations));
        } catch (java.util.NoSuchElementException e) {
            return ResponseEntity.notFound().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @org.springframework.web.bind.annotation.PatchMapping("/beds/{bedId}/occupancy")
    public ResponseEntity<?> updateOccupancy(@PathVariable Long bedId, @RequestBody Map<String, Object> body) {
        try { return ResponseEntity.ok(inventoryService.update(bedId, body)); }
        catch (java.util.NoSuchElementException e) { return ResponseEntity.notFound().build(); }
        catch (IllegalArgumentException e) { return ResponseEntity.badRequest().body(Map.of("message", e.getMessage())); }
    }

    private Integer integerValue(Object value) {
        if (value instanceof Number number) return number.intValue();
        try { return value == null ? null : Integer.valueOf(value.toString()); }
        catch (NumberFormatException e) { return null; }
    }

    private List<PgInventoryService.BedAssignment> parseOccupants(Object value) {
        if (!(value instanceof List<?> occupantItems)) return null;
        List<PgInventoryService.BedAssignment> assignments = new ArrayList<>();
        for (Object item : occupantItems) {
            if (!(item instanceof Map<?, ?> occupant))
                throw new IllegalArgumentException("Each occupant assignment must be an object");
            Object name = occupant.get("name");
            Object email = occupant.get("email");
            Object phone = occupant.get("phone");
            assignments.add(new PgInventoryService.BedAssignment(
                    integerValue(occupant.get("bedNumber")),
                    name == null ? null : name.toString(),
                    email == null ? null : email.toString(),
                    phone == null ? null : phone.toString()));
        }
        return assignments;
    }

    @GetMapping
    public ResponseEntity<?> listAll() {
        return ResponseEntity.ok(repo.findAll());
    }

    @GetMapping("/search")
    public ResponseEntity<?> search(@RequestParam double lat, @RequestParam double lng, @RequestParam(defaultValue = "5") double radiusKm){
        List<Object[]> rows = repo.findNearbyRaw(lat, lng, radiusKm);
        List<Map<String,Object>> out = new ArrayList<>();
        for (Object[] r : rows) {
            Map<String,Object> m = new LinkedHashMap<>();
            m.put("id", r[0]);
            m.put("name", r[1]);
            m.put("address", r[2]);
            m.put("description", r[3]);
            m.put("latitude", r[4]);
            m.put("longitude", r[5]);
            m.put("googleMapLink", r[6]);
            m.put("rating", r[7]);
            m.put("reviewCount", r[8]);
            m.put("totalBeds", r[9]);
            m.put("availableBeds", r[10]);
            m.put("singleBedRate", r[11]);
            m.put("doubleSharingRate", r[12]);
            m.put("sharedRate", r[13]);
            m.put("facilities", r[14]);
            m.put("imageUrls", r[15]);
            m.put("createdAt", r[16]);
            m.put("distanceKm", r[r.length-1]);
            out.add(m);
        }
        return ResponseEntity.ok(out);
    }
}
