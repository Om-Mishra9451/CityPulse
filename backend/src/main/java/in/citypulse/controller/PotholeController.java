package in.citypulse.controller;

import in.citypulse.domain.entity.PotholeEntity;
import in.citypulse.repository.PotholeRepository;
import in.citypulse.service.GeoUtils;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Set;

@RestController
@RequestMapping("/api/v1/potholes")
public class PotholeController {
    private static final Set<String> VALID_SEVERITIES = Set.of("LOW", "MEDIUM", "HIGH");
    private static final Set<String> VALID_STATUSES = Set.of("Pending", "Verified", "In Progress", "Resolved");

    private final PotholeRepository potholeRepository;
    private final SimpMessagingTemplate messagingTemplate;

    public PotholeController(PotholeRepository potholeRepository, SimpMessagingTemplate messagingTemplate) {
        this.potholeRepository = potholeRepository;
        this.messagingTemplate = messagingTemplate;
    }

    public record CreatePotholeRequest(
        @NotBlank @Size(min = 4, max = 180) String title,
        @NotBlank @Size(min = 2, max = 160) String roadName,
        @NotBlank @Size(min = 2, max = 100) String locality,
        @NotNull Double latitude,
        @NotNull Double longitude,
        @NotBlank String severity,
        @NotBlank @Size(min = 6, max = 2000) String description,
        String imageUrl
    ) {}

    public record UpdatePotholeStatusRequest(@NotBlank String status) {}

    @GetMapping
    public List<PotholeEntity> listPotholes(
        @RequestParam(required = false) String locality,
        @RequestParam(required = false) String severity,
        @RequestParam(required = false) String status,
        @RequestParam(required = false) String search
    ) {
        return potholeRepository.findAllByOrderByReportedAtDesc().stream()
            .filter(p -> GeoUtils.isWithinLucknow(p.getLatitude(), p.getLongitude()))
            .filter(p -> locality == null || locality.isBlank() || p.getLocality().equalsIgnoreCase(locality.trim()))
            .filter(p -> severity == null || severity.isBlank() || p.getSeverity().equalsIgnoreCase(severity.trim()))
            .filter(p -> status == null || status.isBlank() || p.getStatus().equalsIgnoreCase(status.trim()))
            .filter(p -> {
                if (search == null || search.isBlank()) return true;
                String q = search.toLowerCase();
                return p.getRoadName().toLowerCase().contains(q)
                    || p.getLocality().toLowerCase().contains(q)
                    || p.getTitle().toLowerCase().contains(q);
            })
            .toList();
    }

    @PostMapping
    public ResponseEntity<PotholeEntity> createPothole(@Valid @RequestBody CreatePotholeRequest req) {
        if (!GeoUtils.isWithinLucknow(req.latitude(), req.longitude())) {
            throw new IllegalArgumentException("Coordinates must be inside Lucknow, Uttar Pradesh (26.65–27.05 N, 80.75–81.15 E).");
        }
        String sev = req.severity().trim().toUpperCase();
        if (!VALID_SEVERITIES.contains(sev)) {
            throw new IllegalArgumentException("Severity must be LOW, MEDIUM, or HIGH.");
        }

        PotholeEntity p = new PotholeEntity();
        p.setTitle(req.title().trim());
        p.setRoadName(req.roadName().trim());
        p.setLocality(req.locality().trim());
        p.setDistrict("Lucknow");
        p.setLatitude(req.latitude());
        p.setLongitude(req.longitude());
        p.setSeverity(sev);
        p.setStatus("Pending");
        p.setDescription(req.description().trim());
        p.setImageUrl(req.imageUrl());
        p.setReportedAt(Instant.now());
        p.setIsDemo(false);

        PotholeEntity saved = potholeRepository.save(p);
        messagingTemplate.convertAndSend("/topic/potholes", Map.of("event", "CREATED", "pothole", saved));
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('MUNICIPAL_AUTHORITY','FIELD_WORKER','SUPER_ADMIN')")
    public PotholeEntity updateStatus(@PathVariable Long id, @Valid @RequestBody UpdatePotholeStatusRequest req) {
        if (!VALID_STATUSES.contains(req.status())) {
            throw new IllegalArgumentException("Status must be Pending, Verified, In Progress, or Resolved.");
        }
        PotholeEntity p = potholeRepository.findById(id)
            .orElseThrow(() -> new NoSuchElementException("Pothole not found"));
        p.setStatus(req.status());
        PotholeEntity saved = potholeRepository.save(p);
        messagingTemplate.convertAndSend("/topic/potholes", Map.of("event", "UPDATED", "pothole", saved));
        return saved;
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public Map<String, Object> deletePothole(@PathVariable Long id) {
        PotholeEntity p = potholeRepository.findById(id)
            .orElseThrow(() -> new NoSuchElementException("Pothole not found"));
        potholeRepository.delete(p);
        messagingTemplate.convertAndSend("/topic/potholes", Map.of("event", "DELETED", "id", id));
        return Map.of("deleted", true, "id", id);
    }
}
