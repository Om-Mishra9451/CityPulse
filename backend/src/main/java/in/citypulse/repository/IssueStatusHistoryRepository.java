package in.citypulse.repository;

import in.citypulse.domain.entity.IssueStatusHistoryEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface IssueStatusHistoryRepository extends JpaRepository<IssueStatusHistoryEntity, Long> {
    List<IssueStatusHistoryEntity> findByIssueIdOrderByCreatedAtAsc(Long issueId);
    void deleteByIssueId(Long issueId);
}
