package in.citypulse.repository;

import in.citypulse.domain.entity.PotholeEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PotholeRepository extends JpaRepository<PotholeEntity, Long> {
    List<PotholeEntity> findAllByOrderByReportedAtDesc();
}
