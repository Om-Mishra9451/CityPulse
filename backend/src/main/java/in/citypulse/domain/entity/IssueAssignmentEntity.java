package in.citypulse.domain.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "issue_assignments")
public class IssueAssignmentEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "issue_id", nullable = false)
    private CivicIssueEntity issue;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "department_id", nullable = false)
    private DepartmentEntity department;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "assigned_by_id", nullable = false)
    private UserEntity assignedBy;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "field_worker_id")
    private UserEntity fieldWorker;

    @Column(name = "assigned_at", nullable = false, updatable = false)
    private Instant assignedAt = Instant.now();

    @Column(name = "due_at")
    private Instant dueAt;

    @Column(nullable = false, length = 24)
    private String status = "ACTIVE";

    @Column(columnDefinition = "TEXT")
    private String notes;

    public Long getId() { return id; }
    public CivicIssueEntity getIssue() { return issue; }
    public void setIssue(CivicIssueEntity issue) { this.issue = issue; }
    public DepartmentEntity getDepartment() { return department; }
    public void setDepartment(DepartmentEntity department) { this.department = department; }
    public UserEntity getAssignedBy() { return assignedBy; }
    public void setAssignedBy(UserEntity assignedBy) { this.assignedBy = assignedBy; }
    public UserEntity getFieldWorker() { return fieldWorker; }
    public void setFieldWorker(UserEntity fieldWorker) { this.fieldWorker = fieldWorker; }
    public Instant getAssignedAt() { return assignedAt; }
    public Instant getDueAt() { return dueAt; }
    public void setDueAt(Instant dueAt) { this.dueAt = dueAt; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
}
