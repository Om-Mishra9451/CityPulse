package in.citypulse.controller;

import in.citypulse.domain.entity.*;
import in.citypulse.domain.enums.RoleName;
import in.citypulse.dto.ApiDtos.*;
import in.citypulse.repository.*;
import in.citypulse.security.AuthenticatedUser;
import in.citypulse.service.AuditLogService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final DepartmentRepository departmentRepository;
    private final CityZoneRepository zoneRepository;
    private final CivicIssueRepository issueRepository;
    private final IssueAssignmentRepository assignmentRepository;
    private final AuditLogRepository auditLogRepository;
    private final AuditLogService auditLogService;

    public AdminController(
        UserRepository userRepository,
        RoleRepository roleRepository,
        DepartmentRepository departmentRepository,
        CityZoneRepository zoneRepository,
        CivicIssueRepository issueRepository,
        IssueAssignmentRepository assignmentRepository,
        AuditLogRepository auditLogRepository,
        AuditLogService auditLogService
    ) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.departmentRepository = departmentRepository;
        this.zoneRepository = zoneRepository;
        this.issueRepository = issueRepository;
        this.assignmentRepository = assignmentRepository;
        this.auditLogRepository = auditLogRepository;
        this.auditLogService = auditLogService;
    }

    @GetMapping("/workers")
    @PreAuthorize("hasAnyRole('MUNICIPAL_AUTHORITY','SUPER_ADMIN')")
    public List<UserSummary> listWorkers() {
        return userRepository.findByRoleName(RoleName.FIELD_WORKER).stream()
            .map(AuthController::toSummary)
            .toList();
    }

    @GetMapping("/users")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public List<UserSummary> listAllUsers() {
        return userRepository.findAll().stream().map(AuthController::toSummary).toList();
    }

    @PatchMapping("/users/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public UserSummary updateUserRole(
        @PathVariable Long id,
        @Valid @RequestBody UpdateUserRoleRequest req,
        @AuthenticationPrincipal AuthenticatedUser authUser
    ) {
        UserEntity target = userRepository.findById(id).orElseThrow();
        UserEntity actor = userRepository.findById(authUser.userId()).orElseThrow();
        RoleEntity newRole = roleRepository.findByName(req.role()).orElseThrow();
        target.setRole(newRole);
        target.setDepartment(req.departmentId() != null ? departmentRepository.findById(req.departmentId()).orElse(null) : null);
        target.setZone(req.zoneId() != null ? zoneRepository.findById(req.zoneId()).orElse(null) : null);
        if (req.isActive() != null) target.setIsActive(req.isActive());
        target.setUpdatedAt(Instant.now());
        UserEntity saved = userRepository.save(target);

        auditLogService.record(actor, "USER_ROLE_UPDATED", "USER", id.toString(),
            "{\"newRole\":\"" + req.role() + "\"}");
        return AuthController.toSummary(saved);
    }

    @PostMapping("/departments")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public DepartmentEntity createDepartment(
        @Valid @RequestBody CreateDepartmentRequest req,
        @AuthenticationPrincipal AuthenticatedUser authUser
    ) {
        DepartmentEntity d = new DepartmentEntity();
        d.setCode(req.code().trim().toUpperCase());
        d.setName(req.name().trim());
        d.setContactEmail(req.contactEmail().trim());
        d.setSlaHours(req.slaHours());
        DepartmentEntity saved = departmentRepository.save(d);
        UserEntity actor = userRepository.findById(authUser.userId()).orElseThrow();
        auditLogService.record(actor, "DEPARTMENT_CREATED", "DEPARTMENT", saved.getId().toString(), "{}");
        return saved;
    }

    @PutMapping("/departments/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public DepartmentEntity updateDepartment(
        @PathVariable Long id,
        @Valid @RequestBody UpdateDepartmentRequest req,
        @AuthenticationPrincipal AuthenticatedUser authUser
    ) {
        DepartmentEntity d = departmentRepository.findById(id).orElseThrow();
        d.setName(req.name().trim());
        d.setContactEmail(req.contactEmail().trim());
        d.setSlaHours(req.slaHours());
        if (req.isActive() != null) d.setIsActive(req.isActive());
        d.setUpdatedAt(Instant.now());
        DepartmentEntity saved = departmentRepository.save(d);
        UserEntity actor = userRepository.findById(authUser.userId()).orElseThrow();
        auditLogService.record(actor, "DEPARTMENT_UPDATED", "DEPARTMENT", id.toString(), "{}");
        return saved;
    }

    @DeleteMapping("/departments/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public Map<String, Object> deleteDepartment(
        @PathVariable Long id,
        @AuthenticationPrincipal AuthenticatedUser authUser
    ) {
        DepartmentEntity d = departmentRepository.findById(id).orElseThrow();
        if (assignmentRepository.existsByDepartmentId(id)) {
            throw new IllegalArgumentException("Cannot delete department with existing issue assignments; deactivate it instead.");
        }
        List<UserEntity> linkedUsers = userRepository.findByDepartmentId(id);
        linkedUsers.forEach(u -> u.setDepartment(null));
        userRepository.saveAll(linkedUsers);

        List<CivicIssueEntity> linkedIssues = issueRepository.findByDepartmentId(id);
        linkedIssues.forEach(i -> i.setDepartment(null));
        issueRepository.saveAll(linkedIssues);

        departmentRepository.delete(d);
        UserEntity actor = userRepository.findById(authUser.userId()).orElseThrow();
        auditLogService.record(actor, "DEPARTMENT_DELETED", "DEPARTMENT", id.toString(), "{}");
        return Map.of("deleted", true, "id", id);
    }

    @PostMapping("/zones")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public CityZoneEntity createZone(
        @Valid @RequestBody CreateZoneRequest req,
        @AuthenticationPrincipal AuthenticatedUser authUser
    ) {
        CityZoneEntity z = new CityZoneEntity();
        z.setCityName(req.cityName().trim());
        z.setStateName(req.stateName().trim());
        z.setZoneCode(req.zoneCode().trim().toUpperCase());
        z.setName(req.name().trim());
        z.setCenterLat(req.centerLat());
        z.setCenterLng(req.centerLng());
        z.setPopulationEstimate(req.populationEstimate());
        CityZoneEntity saved = zoneRepository.save(z);
        UserEntity actor = userRepository.findById(authUser.userId()).orElseThrow();
        auditLogService.record(actor, "ZONE_CREATED", "CITY_ZONE", saved.getId().toString(), "{}");
        return saved;
    }

    @PutMapping("/zones/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public CityZoneEntity updateZone(
        @PathVariable Long id,
        @Valid @RequestBody UpdateZoneRequest req,
        @AuthenticationPrincipal AuthenticatedUser authUser
    ) {
        CityZoneEntity z = zoneRepository.findById(id).orElseThrow();
        z.setCityName(req.cityName().trim());
        z.setStateName(req.stateName().trim());
        z.setName(req.name().trim());
        z.setCenterLat(req.centerLat());
        z.setCenterLng(req.centerLng());
        z.setPopulationEstimate(req.populationEstimate());
        CityZoneEntity saved = zoneRepository.save(z);
        UserEntity actor = userRepository.findById(authUser.userId()).orElseThrow();
        auditLogService.record(actor, "ZONE_UPDATED", "CITY_ZONE", id.toString(), "{}");
        return saved;
    }

    @DeleteMapping("/zones/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public Map<String, Object> deleteZone(
        @PathVariable Long id,
        @AuthenticationPrincipal AuthenticatedUser authUser
    ) {
        CityZoneEntity z = zoneRepository.findById(id).orElseThrow();
        List<UserEntity> linkedUsers = userRepository.findByZoneId(id);
        linkedUsers.forEach(u -> u.setZone(null));
        userRepository.saveAll(linkedUsers);

        List<CivicIssueEntity> linkedIssues = issueRepository.findByZoneId(id);
        linkedIssues.forEach(i -> i.setZone(null));
        issueRepository.saveAll(linkedIssues);

        zoneRepository.delete(z);
        UserEntity actor = userRepository.findById(authUser.userId()).orElseThrow();
        auditLogService.record(actor, "ZONE_DELETED", "CITY_ZONE", id.toString(), "{}");
        return Map.of("deleted", true, "id", id);
    }

    @GetMapping("/audit-logs")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public List<Map<String, Object>> getAuditLogs() {
        return auditLogRepository.findTop100ByOrderByCreatedAtDesc().stream()
            .map(l -> Map.<String, Object>of(
                "id", l.getId(),
                "actorRole", l.getActorRole(),
                "actorName", l.getActor() != null ? l.getActor().getFullName() : "System",
                "action", l.getAction(),
                "entityType", l.getEntityType(),
                "entityId", l.getEntityId(),
                "detailsJson", l.getDetailsJson(),
                "createdAt", l.getCreatedAt()
            ))
            .toList();
    }
}
