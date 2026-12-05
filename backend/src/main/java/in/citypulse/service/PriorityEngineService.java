package in.citypulse.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.citypulse.domain.entity.CivicIssueEntity;
import in.citypulse.domain.enums.IssueCategory;
import in.citypulse.domain.enums.IssueStatus;
import in.citypulse.domain.enums.PriorityLevel;
import in.citypulse.dto.ApiDtos.PriorityBreakdown;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;

@Service
public class PriorityEngineService {
    private final ObjectMapper objectMapper;

    public PriorityEngineService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public PriorityBreakdown evaluate(CivicIssueEntity issue) {
        // 1. Severity score (0 - 30)
        double severityScore = switch (issue.getSeverity()) {
            case CRITICAL -> 30.0;
            case HIGH -> 22.0;
            case MEDIUM -> 13.0;
            case LOW -> 6.0;
        };

        // 2. Public safety risk by category (0 - 20)
        double safetyRiskScore = switch (issue.getCategory()) {
            case ROAD_ACCIDENT, OPEN_MANHOLE -> 20.0;
            case POTHOLE, WATER_LEAKAGE, WATERLOGGING, FALLEN_TREE, TRAFFIC_SIGNAL_FAILURE -> 18.0;
            case DRAINAGE, STREETLIGHT, ROAD_DAMAGE -> 16.0;
            case TRAFFIC_PROBLEM, ROAD_CONSTRUCTION -> 15.0;
            case GARBAGE -> 10.0;
            case OTHER -> 8.0;
        };

        // 3. Citizens affected estimate (0 - 15)
        int affected = issue.getCitizensAffectedEstimate() != null ? issue.getCitizensAffectedEstimate() : 25;
        double citizensScore = Math.min(15.0, Math.round((Math.log10(Math.max(1, affected)) / 3.0) * 15.0 * 10.0) / 10.0);

        // 4. Unresolved duration (0 - 15)
        double durationScore = 2.0;
        if (issue.getStatus() != IssueStatus.RESOLVED && issue.getCreatedAt() != null) {
            long hours = Math.max(0, Duration.between(issue.getCreatedAt(), Instant.now()).toHours());
            durationScore = Math.min(15.0, Math.round((hours / 120.0) * 15.0 * 10.0) / 10.0);
        }

        // 5. Proximity to sensitive locations (hospitals, schools, metro stations) (0 - 12)
        double minDistance = Double.MAX_VALUE;
        String nearestLandmark = "None within 1.5km";
        for (GeoUtils.Landmark lm : GeoUtils.GURUGRAM_SENSITIVE_LANDMARKS) {
            double dist = GeoUtils.haversineMeters(issue.getLatitude(), issue.getLongitude(), lm.lat(), lm.lng());
            if (dist < minDistance) {
                minDistance = dist;
                nearestLandmark = lm.name() + " (" + Math.round(dist) + "m)";
            }
        }
        double proximityScore = 0.0;
        if (minDistance <= 300) proximityScore = 12.0;
        else if (minDistance <= 750) proximityScore = 8.0;
        else if (minDistance <= 1500) proximityScore = 4.0;
        else nearestLandmark = "Beyond 1.5km (" + nearestLandmark + ")";

        // 6. Supporting citizen reports (0 - 8)
        int supports = issue.getSupportCount() != null ? issue.getSupportCount() : 1;
        double supportScore = Math.min(8.0, Math.round((supports / 15.0) * 8.0 * 10.0) / 10.0);

        double total = Math.min(100.0,
            Math.round((severityScore + safetyRiskScore + citizensScore + durationScore + proximityScore + supportScore) * 10.0) / 10.0
        );
        PriorityLevel level = PriorityLevel.fromScore(total);

        return new PriorityBreakdown(
            total,
            level,
            severityScore,
            safetyRiskScore,
            citizensScore,
            durationScore,
            proximityScore,
            supportScore,
            nearestLandmark
        );
    }

    public void applyPriority(CivicIssueEntity issue) {
        PriorityBreakdown breakdown = evaluate(issue);
        issue.setPriorityScore(breakdown.totalScore());
        issue.setPriorityLevel(breakdown.level());
        try {
            issue.setPriorityExplanationJson(objectMapper.writeValueAsString(breakdown));
        } catch (JsonProcessingException e) {
            issue.setPriorityExplanationJson("{}");
        }
    }

    public PriorityBreakdown parseBreakdown(CivicIssueEntity issue) {
        try {
            if (issue.getPriorityExplanationJson() != null && !issue.getPriorityExplanationJson().isBlank()) {
                return objectMapper.readValue(issue.getPriorityExplanationJson(), PriorityBreakdown.class);
            }
        } catch (Exception ignored) {}
        return evaluate(issue);
    }
}
