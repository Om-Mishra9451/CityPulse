package in.citypulse.repository;

import in.citypulse.domain.entity.UserEntity;
import in.citypulse.domain.enums.RoleName;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<UserEntity, Long> {
    Optional<UserEntity> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    List<UserEntity> findByRoleName(RoleName roleName);
    List<UserEntity> findByDepartmentIdAndRoleName(Long departmentId, RoleName roleName);
    List<UserEntity> findByDepartmentId(Long departmentId);
    List<UserEntity> findByZoneId(Long zoneId);
}
