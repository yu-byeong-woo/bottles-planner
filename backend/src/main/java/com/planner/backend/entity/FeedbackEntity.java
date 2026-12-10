package com.planner.backend.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "feedbacks")
public class FeedbackEntity {

    @Id
    private String id = UUID.randomUUID().toString();

    @Column(nullable = false, length = 30)
    private String category;

    @Column(nullable = false, length = 2000)
    private String message;

    @Column(nullable = false, length = 20)
    private String status = "접수됨";

    @Column(nullable = false, length = 80)
    private String authorLabel;

    @Column(length = 64)
    private String authorHash;

    @Column(nullable = false)
    private long createdAt = Instant.now().toEpochMilli();

    public String getId() { return id; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getAuthorLabel() { return authorLabel; }
    public void setAuthorLabel(String authorLabel) { this.authorLabel = authorLabel; }
    public String getAuthorHash() { return authorHash; }
    public void setAuthorHash(String authorHash) { this.authorHash = authorHash; }
    public long getCreatedAt() { return createdAt; }
    public void setCreatedAt(long createdAt) { this.createdAt = createdAt; }
}
