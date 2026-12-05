package in.citypulse.service;

import in.citypulse.domain.entity.AuditLogEntity;
import in.citypulse.domain.entity.UserEntity;
import in.citypulse.repository.AuditLogRepository;
import org.springframework.stereotype.Service;

@Service
public class AuditLogService {
    private final AuditLogRepository auditLogRepository;

    public AuditLogService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    public void record(UserEntity actor, String action, String entityType, String entityId, String detailsJson) {
        AuditLogEntity log = new AuditLogEntity();
        log.setActor(actor);
        log.setActorRole(actor != null ? actor.getRole().getName().name() : "SYSTEM");
        log.setAction(action);
        log.setEntityType(entityType);
        log.setEntityId(entityId);
        log.setDetailsJson(detailsJson != null ? detailsJson : "{}");
        auditLogRepository.save(log);
    }
}
