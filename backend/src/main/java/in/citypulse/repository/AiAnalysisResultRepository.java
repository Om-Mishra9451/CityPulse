package in.citypulse.repository;

import in.citypulse.domain.entity.AiAnalysisResultEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface AiAnalysisResultRepository extends JpaRepository<AiAnalysisResultEntity, Long> {
    Optional<AiAnalysisResultEntity> findTopByIssueIdOrderByCreatedAtDesc(Long issueId);
    void deleteByIssueId(Long issueId);
}
