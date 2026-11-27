package com.supportportal.pg.model;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.Table;

@Entity
@Table(name = "pgs")
public class Pg {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;
    private String address;
    @Column(length = 2000)
    private String description;
    private Double latitude;
    private Double longitude;

    private Double rating = 0.0;
    private Integer reviewCount = 0;
    private Integer totalBeds = 0;
    private Integer availableBeds = 0;
    private Long ownerId;
    private Integer singleRooms = 0;
    private Integer doubleRooms = 0;
    private Integer tripleRooms = 0;
    private String roomSharingCounts;
    private String roomSharingRates;
    private Double singleBedRate;
    private Double doubleSharingRate;
    private Double tripleSharingRate;
    private Double sharedRate;

    @Column(length = 4000)
    private String facilities;

    @Column(length = 8000)
    private String imageUrls;

    private Boolean approved = false;
    @Lob
    private String reviewComment;

    @Column(name = "google_map_link")
    private String googleMapLink;

    @Column(name = "created_at", updatable = false)
    private Instant createdAt;

    public Pg() {}

    // getters and setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public Double getLatitude() { return latitude; }
    public void setLatitude(Double latitude) { this.latitude = latitude; }
    public Double getLongitude() { return longitude; }
    public void setLongitude(Double longitude) { this.longitude = longitude; }
    public Double getRating() { return rating; }
    public void setRating(Double rating) { this.rating = rating; }
    public Integer getReviewCount() { return reviewCount; }
    public void setReviewCount(Integer reviewCount) { this.reviewCount = reviewCount; }
    public Integer getTotalBeds() { return totalBeds; }
    public void setTotalBeds(Integer totalBeds) { this.totalBeds = totalBeds; }
    public Integer getAvailableBeds() { return availableBeds; }
    public void setAvailableBeds(Integer availableBeds) { this.availableBeds = availableBeds; }
    public Long getOwnerId() { return ownerId; }
    public void setOwnerId(Long ownerId) { this.ownerId = ownerId; }
    public Integer getSingleRooms() { return singleRooms; }
    public void setSingleRooms(Integer singleRooms) { this.singleRooms = singleRooms; }
    public Integer getDoubleRooms() { return doubleRooms; }
    public void setDoubleRooms(Integer doubleRooms) { this.doubleRooms = doubleRooms; }
    public Integer getTripleRooms() { return tripleRooms; }
    public void setTripleRooms(Integer tripleRooms) { this.tripleRooms = tripleRooms; }
    public String getRoomSharingCounts() { return roomSharingCounts; }
    public void setRoomSharingCounts(String roomSharingCounts) { this.roomSharingCounts = roomSharingCounts; }
    public String getRoomSharingRates() { return roomSharingRates; }
    public void setRoomSharingRates(String roomSharingRates) { this.roomSharingRates = roomSharingRates; }
    public Double getSingleBedRate() { return singleBedRate; }
    public void setSingleBedRate(Double singleBedRate) { this.singleBedRate = singleBedRate; }
    public Double getDoubleSharingRate() { return doubleSharingRate; }
    public void setDoubleSharingRate(Double doubleSharingRate) { this.doubleSharingRate = doubleSharingRate; }
    public Double getTripleSharingRate() { return tripleSharingRate; }
    public void setTripleSharingRate(Double tripleSharingRate) { this.tripleSharingRate = tripleSharingRate; }
    public Double getSharedRate() { return sharedRate; }
    public void setSharedRate(Double sharedRate) { this.sharedRate = sharedRate; }
    public String getFacilities() { return facilities; }
    public void setFacilities(String facilities) { this.facilities = facilities; }
    public String getImageUrls() { return imageUrls; }
    public void setImageUrls(String imageUrls) { this.imageUrls = imageUrls; }
    public Boolean getApproved() { return approved; }
    public void setApproved(Boolean approved) { this.approved = approved; }
    public String getReviewComment() { return reviewComment; }
    public void setReviewComment(String reviewComment) { this.reviewComment = reviewComment; }
    public String getGoogleMapLink() { return googleMapLink; }
    public void setGoogleMapLink(String googleMapLink) { this.googleMapLink = googleMapLink; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
