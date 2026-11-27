package com.supportportal.pg.model;

import java.time.Instant;

import jakarta.persistence.*;

@Entity
@Table(name = "pg_documents")
public class PgDocument {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "pg_id", nullable = false) private Long pgId;
    @Column(nullable = false, length = 64) private String documentType;
    @Column(nullable = false) private String fileName;
    private String contentType;
    private Long fileSize;
    @Lob @Column(nullable = false, columnDefinition = "LONGBLOB") private byte[] content;
    private Boolean approved = false;
    @Lob private String reviewComment;
    @Column(name = "created_at", updatable = false) private Instant createdAt;

    public PgDocument() {}
    public Long getId() { return id; }
    public Long getPgId() { return pgId; }
    public void setPgId(Long pgId) { this.pgId = pgId; }
    public String getDocumentType() { return documentType; }
    public void setDocumentType(String value) { documentType = value; }
    public String getFileName() { return fileName; }
    public void setFileName(String value) { fileName = value; }
    public String getContentType() { return contentType; }
    public void setContentType(String value) { contentType = value; }
    public Long getFileSize() { return fileSize; }
    public void setFileSize(Long value) { fileSize = value; }
    public byte[] getContent() { return content; }
    public void setContent(byte[] value) { content = value; }
    public Boolean getApproved() { return approved; }
    public void setApproved(Boolean value) { approved = value; }
    public String getReviewComment() { return reviewComment; }
    public void setReviewComment(String value) { reviewComment = value; }
    public Instant getCreatedAt() { return createdAt; }
}
