package in.citypulse.repository;

import in.citypulse.domain.entity.IssueAssignmentEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface IssueAssignmentRepository extends JpaRepository<IssueAssignmentEntity, Long> {
    List<IssueAssignmentEntity> findByFieldWorkerIdAndStatusOrderByAssignedAtDesc(Long fieldWorkerId, String status);
    List<IssueAssignmentEntity> findByIssueIdOrderByAssignedAtDesc(Long issueId);
    Optional<IssueAssignmentEntity> findFirstByIssueIdAndStatusOrderByAssignedAtDesc(Long issueId, String status);
    boolean existsByDepartmentId(Long departmentId);
    void deleteByIssueId(Long issueId);
}
