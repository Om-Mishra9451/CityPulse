package in.citypulse.repository;

import in.citypulse.domain.entity.CityZoneEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CityZoneRepository extends JpaRepository<CityZoneEntity, Long> {
    Optional<CityZoneEntity> findByZoneCode(String zoneCode);
    List<CityZoneEntity> findByCityNameIgnoreCase(String cityName);
}
