package in.citypulse.controller;

import in.citypulse.domain.entity.NotificationEntity;
import in.citypulse.dto.ApiDtos.NotificationDto;
import in.citypulse.repository.NotificationRepository;
import in.citypulse.security.AuthenticatedUser;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {
    private final NotificationRepository notificationRepository;

    public NotificationController(NotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    @GetMapping
    public List<NotificationDto> myNotifications(@AuthenticationPrincipal AuthenticatedUser user) {
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(user.userId()).stream()
            .map(n -> new NotificationDto(
                n.getId(),
                n.getIssue() != null ? n.getIssue().getId() : null,
                n.getType(),
                n.getTitle(),
                n.getMessage(),
                n.getIsRead(),
                n.getCreatedAt()
            ))
            .toList();
    }

    @PatchMapping("/{id}/read")
    public Map<String, Object> markRead(@PathVariable Long id, @AuthenticationPrincipal AuthenticatedUser user) {
        NotificationEntity n = notificationRepository.findById(id).orElseThrow();
        if (n.getUser().getId().equals(user.userId())) {
            n.setIsRead(true);
            notificationRepository.save(n);
        }
        return Map.of("id", id, "isRead", true);
    }

    @PostMapping("/read-all")
    public Map<String, Object> markAllRead(@AuthenticationPrincipal AuthenticatedUser user) {
        List<NotificationEntity> all = notificationRepository.findByUserIdOrderByCreatedAtDesc(user.userId());
        all.forEach(n -> n.setIsRead(true));
        notificationRepository.saveAll(all);
        return Map.of("updated", all.size());
    }

    @DeleteMapping("/{id}")
    public Map<String, Object> deleteNotification(@PathVariable Long id, @AuthenticationPrincipal AuthenticatedUser user) {
        NotificationEntity n = notificationRepository.findById(id).orElseThrow();
        if (n.getUser().getId().equals(user.userId())) {
            notificationRepository.delete(n);
        }
        return Map.of("deleted", true, "id", id);
    }
}
