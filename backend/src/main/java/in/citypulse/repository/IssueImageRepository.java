package in.citypulse.repository;

import in.citypulse.domain.entity.IssueImageEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface IssueImageRepository extends JpaRepository<IssueImageEntity, Long> {
    List<IssueImageEntity> findByIssueIdOrderByCreatedAtAsc(Long issueId);
    List<IssueImageEntity> findByIssueIdInAndPerceptualHashIsNotNull(List<Long> issueIds);
    void deleteByIssueId(Long issueId);
}
