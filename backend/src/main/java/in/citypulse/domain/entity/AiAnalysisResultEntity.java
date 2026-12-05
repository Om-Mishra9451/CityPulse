package in.citypulse.domain.entity;

import in.citypulse.domain.enums.IssueCategory;
import in.citypulse.domain.enums.SeverityLevel;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "ai_analysis_results")
public class AiAnalysisResultEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "issue_id", nullable = false)
    private CivicIssueEntity issue;

    @Column(name = "model_version", nullable = false, length = 64)
    private String modelVersion;

    @Enumerated(EnumType.STRING)
    @Column(name = "predicted_category", nullable = false, length = 40)
    private IssueCategory predictedCategory;

    @Enumerated(EnumType.STRING)
    @Column(name = "predicted_severity", nullable = false, length = 20)
    private SeverityLevel predictedSeverity;

    @Column(name = "confidence_score", nullable = false)
    private Double confidenceScore;

    @Column(name = "generated_description", nullable = false, columnDefinition = "TEXT")
    private String generatedDescription;

    @Column(name = "detected_objects_json", nullable = false, columnDefinition = "TEXT")
    private String detectedObjectsJson = "[]";

    @Column(name = "duplicate_candidates_json", nullable = false, columnDefinition = "TEXT")
    private String duplicateCandidatesJson = "[]";

    @Column(name = "is_verified_fact", nullable = false)
    private Boolean isVerifiedFact = false;

    @Column(name = "citizen_accepted")
    private Boolean citizenAccepted;

    @Enumerated(EnumType.STRING)
    @Column(name = "admin_corrected_category", length = 40)
    private IssueCategory adminCorrectedCategory;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public CivicIssueEntity getIssue() { return issue; }
    public void setIssue(CivicIssueEntity issue) { this.issue = issue; }
    public String getModelVersion() { return modelVersion; }
    public void setModelVersion(String modelVersion) { this.modelVersion = modelVersion; }
    public IssueCategory getPredictedCategory() { return predictedCategory; }
    public void setPredictedCategory(IssueCategory predictedCategory) { this.predictedCategory = predictedCategory; }
    public SeverityLevel getPredictedSeverity() { return predictedSeverity; }
    public void setPredictedSeverity(SeverityLevel predictedSeverity) { this.predictedSeverity = predictedSeverity; }
    public Double getConfidenceScore() { return confidenceScore; }
    public void setConfidenceScore(Double confidenceScore) { this.confidenceScore = confidenceScore; }
    public String getGeneratedDescription() { return generatedDescription; }
    public void setGeneratedDescription(String generatedDescription) { this.generatedDescription = generatedDescription; }
    public String getDetectedObjectsJson() { return detectedObjectsJson; }
    public void setDetectedObjectsJson(String detectedObjectsJson) { this.detectedObjectsJson = detectedObjectsJson; }
    public String getDuplicateCandidatesJson() { return duplicateCandidatesJson; }
    public void setDuplicateCandidatesJson(String duplicateCandidatesJson) { this.duplicateCandidatesJson = duplicateCandidatesJson; }
    public Boolean getIsVerifiedFact() { return isVerifiedFact; }
    public void setIsVerifiedFact(Boolean isVerifiedFact) { if (Boolean.TRUE.equals(isVerifiedFact)) throw new IllegalArgumentException("AI analysis cannot be marked as a verified fact"); this.isVerifiedFact = false; }
    public Boolean getCitizenAccepted() { return citizenAccepted; }
    public void setCitizenAccepted(Boolean citizenAccepted) { this.citizenAccepted = citizenAccepted; }
    public IssueCategory getAdminCorrectedCategory() { return adminCorrectedCategory; }
    public void setAdminCorrectedCategory(IssueCategory adminCorrectedCategory) { this.adminCorrectedCategory = adminCorrectedCategory; }
    public Instant getCreatedAt() { return createdAt; }
}
