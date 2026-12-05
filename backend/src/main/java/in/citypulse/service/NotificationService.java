package in.citypulse.service;

import in.citypulse.domain.entity.CivicIssueEntity;
import in.citypulse.domain.entity.NotificationEntity;
import in.citypulse.domain.entity.UserEntity;
import in.citypulse.domain.enums.NotificationType;
import in.citypulse.dto.ApiDtos.NotificationDto;
import in.citypulse.repository.NotificationRepository;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

@Service
public class NotificationService {
    private final NotificationRepository notificationRepository;
    private final SimpMessagingTemplate messagingTemplate;

    public NotificationService(
        NotificationRepository notificationRepository,
        SimpMessagingTemplate messagingTemplate
    ) {
        this.notificationRepository = notificationRepository;
        this.messagingTemplate = messagingTemplate;
    }

    public void notifyUser(UserEntity user, CivicIssueEntity issue, NotificationType type, String title, String message) {
        if (user == null) return;
        NotificationEntity entity = new NotificationEntity();
        entity.setUser(user);
        entity.setIssue(issue);
        entity.setType(type);
        entity.setTitle(title);
        entity.setMessage(message);
        NotificationEntity saved = notificationRepository.save(entity);

        NotificationDto dto = new NotificationDto(
            saved.getId(),
            issue != null ? issue.getId() : null,
            saved.getType(),
            saved.getTitle(),
            saved.getMessage(),
            saved.getIsRead(),
            saved.getCreatedAt()
        );
        messagingTemplate.convertAndSend("/topic/notifications/" + user.getId(), dto);
    }

    public void broadcastIssueUpdate(Long issueId, String status) {
        messagingTemplate.convertAndSend("/topic/issues", issueId + ":" + status);
    }

    public void broadcastHazardAlert(CivicIssueEntity issue, String eventType) {
        if (issue == null) return;
        java.util.Map<String, Object> payload = new java.util.LinkedHashMap<>();
        payload.put("issueId", issue.getId());
        payload.put("trackingCode", issue.getTrackingCode());
        payload.put("title", issue.getTitle());
        payload.put("category", issue.getCategory().name());
        payload.put("severity", issue.getSeverity().name());
        payload.put("status", issue.getStatus().name());
        payload.put("locality", issue.getZone() != null ? issue.getZone().getName() : "Lucknow");
        payload.put("addressText", issue.getAddressText() != null ? issue.getAddressText() : "Lucknow");
        payload.put("latitude", issue.getLatitude());
        payload.put("longitude", issue.getLongitude());
        payload.put("eventType", eventType);
        payload.put("timestamp", java.time.Instant.now().toString());
        messagingTemplate.convertAndSend("/topic/hazards", payload);
    }
}
