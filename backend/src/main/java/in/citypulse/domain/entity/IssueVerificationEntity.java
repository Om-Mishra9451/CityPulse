package in.citypulse.domain.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "issue_verifications")
public class IssueVerificationEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "issue_id", nullable = false)
    private CivicIssueEntity issue;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "verified_by_id", nullable = false)
    private UserEntity verifiedBy;

    @Column(name = "is_confirmed_resolved", nullable = false)
    private Boolean isConfirmedResolved;

    @Column(columnDefinition = "TEXT")
    private String feedback;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public CivicIssueEntity getIssue() { return issue; }
    public void setIssue(CivicIssueEntity issue) { this.issue = issue; }
    public UserEntity getVerifiedBy() { return verifiedBy; }
    public void setVerifiedBy(UserEntity verifiedBy) { this.verifiedBy = verifiedBy; }
    public Boolean getIsConfirmedResolved() { return isConfirmedResolved; }
    public void setIsConfirmedResolved(Boolean isConfirmedResolved) { this.isConfirmedResolved = isConfirmedResolved; }
    public String getFeedback() { return feedback; }
    public void setFeedback(String feedback) { this.feedback = feedback; }
    public Instant getCreatedAt() { return createdAt; }
}
