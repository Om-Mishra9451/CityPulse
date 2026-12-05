package in.citypulse.domain.entity;

import in.citypulse.domain.enums.IssueStatus;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "issue_status_history")
public class IssueStatusHistoryEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "issue_id", nullable = false)
    private CivicIssueEntity issue;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "changed_by_id", nullable = false)
    private UserEntity changedBy;

    @Enumerated(EnumType.STRING)
    @Column(name = "from_status", length = 32)
    private IssueStatus fromStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "to_status", nullable = false, length = 32)
    private IssueStatus toStatus;

    @Column(columnDefinition = "TEXT")
    private String remarks;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public CivicIssueEntity getIssue() { return issue; }
    public void setIssue(CivicIssueEntity issue) { this.issue = issue; }
    public UserEntity getChangedBy() { return changedBy; }
    public void setChangedBy(UserEntity changedBy) { this.changedBy = changedBy; }
    public IssueStatus getFromStatus() { return fromStatus; }
    public void setFromStatus(IssueStatus fromStatus) { this.fromStatus = fromStatus; }
    public IssueStatus getToStatus() { return toStatus; }
    public void setToStatus(IssueStatus toStatus) { this.toStatus = toStatus; }
    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }
    public Instant getCreatedAt() { return createdAt; }
}
