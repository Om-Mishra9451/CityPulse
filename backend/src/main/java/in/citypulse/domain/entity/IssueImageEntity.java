package in.citypulse.domain.entity;

import in.citypulse.domain.enums.ImageStage;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "issue_images")
public class IssueImageEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "issue_id", nullable = false)
    private CivicIssueEntity issue;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "uploaded_by_id", nullable = false)
    private UserEntity uploadedBy;

    @Enumerated(EnumType.STRING)
    @Column(name = "image_stage", nullable = false, length = 24)
    private ImageStage imageStage;

    @Column(name = "storage_key", nullable = false)
    private String storageKey;

    @Column(name = "public_url", nullable = false, length = 512)
    private String publicUrl;

    @Column(name = "content_type", nullable = false, length = 64)
    private String contentType;

    @Column(name = "file_size_bytes", nullable = false)
    private Long fileSizeBytes;

    @Column(name = "perceptual_hash", length = 64)
    private String perceptualHash;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public CivicIssueEntity getIssue() { return issue; }
    public void setIssue(CivicIssueEntity issue) { this.issue = issue; }
    public UserEntity getUploadedBy() { return uploadedBy; }
    public void setUploadedBy(UserEntity uploadedBy) { this.uploadedBy = uploadedBy; }
    public ImageStage getImageStage() { return imageStage; }
    public void setImageStage(ImageStage imageStage) { this.imageStage = imageStage; }
    public String getStorageKey() { return storageKey; }
    public void setStorageKey(String storageKey) { this.storageKey = storageKey; }
    public String getPublicUrl() { return publicUrl; }
    public void setPublicUrl(String publicUrl) { this.publicUrl = publicUrl; }
    public String getContentType() { return contentType; }
    public void setContentType(String contentType) { this.contentType = contentType; }
    public Long getFileSizeBytes() { return fileSizeBytes; }
    public void setFileSizeBytes(Long fileSizeBytes) { this.fileSizeBytes = fileSizeBytes; }
    public String getPerceptualHash() { return perceptualHash; }
    public void setPerceptualHash(String perceptualHash) { this.perceptualHash = perceptualHash; }
    public Instant getCreatedAt() { return createdAt; }
}
