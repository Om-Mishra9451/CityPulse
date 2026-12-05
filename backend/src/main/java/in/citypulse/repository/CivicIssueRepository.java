package in.citypulse.repository;

import in.citypulse.domain.entity.CivicIssueEntity;
import in.citypulse.domain.enums.IssueCategory;
import in.citypulse.domain.enums.IssueStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CivicIssueRepository extends JpaRepository<CivicIssueEntity, Long> {
    Optional<CivicIssueEntity> findByTrackingCode(String trackingCode);
    List<CivicIssueEntity> findByReporterIdOrderByCreatedAtDesc(Long reporterId);
    List<CivicIssueEntity> findByDepartmentIdOrderByPriorityScoreDesc(Long departmentId);
    List<CivicIssueEntity> findByStatusNot(IssueStatus status);
    List<CivicIssueEntity> findByCategoryAndStatusNot(IssueCategory category, IssueStatus status);
    List<CivicIssueEntity> findAllByOrderByPriorityScoreDescCreatedAtDesc();
    List<CivicIssueEntity> findByZoneId(Long zoneId);
    List<CivicIssueEntity> findByDepartmentId(Long departmentId);
    List<CivicIssueEntity> findByDuplicateOfIssueId(Long duplicateOfIssueId);
}
