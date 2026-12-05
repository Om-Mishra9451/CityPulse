package in.citypulse.repository;

import in.citypulse.domain.entity.IssueVerificationEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface IssueVerificationRepository extends JpaRepository<IssueVerificationEntity, Long> {
    List<IssueVerificationEntity> findByIssueIdOrderByCreatedAtDesc(Long issueId);
    void deleteByIssueId(Long issueId);
}
