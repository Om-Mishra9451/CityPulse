package in.citypulse.repository;

import in.citypulse.domain.entity.IssueSupportEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface IssueSupportRepository extends JpaRepository<IssueSupportEntity, Long> {
    boolean existsByIssueIdAndUserId(Long issueId, Long userId);
    Optional<IssueSupportEntity> findByIssueIdAndUserId(Long issueId, Long userId);
    void deleteByIssueId(Long issueId);
}
