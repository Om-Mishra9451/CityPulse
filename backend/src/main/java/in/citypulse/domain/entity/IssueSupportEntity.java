package in.citypulse.domain.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "issue_supports", uniqueConstraints = @UniqueConstraint(columnNames = {"issue_id", "user_id"}))
public class IssueSupportEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "issue_id", nullable = false)
    private CivicIssueEntity issue;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private UserEntity user;

    @Column(length = 300)
    private String comment;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public CivicIssueEntity getIssue() { return issue; }
    public void setIssue(CivicIssueEntity issue) { this.issue = issue; }
    public UserEntity getUser() { return user; }
    public void setUser(UserEntity user) { this.user = user; }
    public String getComment() { return comment; }
    public void setComment(String comment) { this.comment = comment; }
    public Instant getCreatedAt() { return createdAt; }
}
