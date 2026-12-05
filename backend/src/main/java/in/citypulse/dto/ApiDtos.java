package in.citypulse.dto;

import in.citypulse.domain.enums.*;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class ApiDtos {
    private ApiDtos() {}

    public record RegisterRequest(
        @NotBlank @Size(min = 2, max = 120) String fullName,
        @NotBlank @Email String email,
        @Size(max = 24) String phoneNumber,
        @NotBlank @Size(min = 8, max = 100) String password
    ) {}

    public record LoginRequest(
        @NotBlank @Email String email,
        @NotBlank String password
    ) {}

    public record UserSummary(
        Long id,
        String fullName,
        String emailMasked,
        RoleName role,
        Long departmentId,
        String departmentName,
        Long zoneId,
        String zoneName,
        Boolean isActive
    ) {}

    public record AuthResponse(
        String token,
        UserSummary user
    ) {}

    public record CreateIssueRequest(
        @NotBlank @Size(min = 5, max = 180) String title,
        @NotBlank @Size(min = 10, max = 3000) String description,
        @NotNull IssueCategory category,
        IssueCategory aiSuggestedCategory,
        @NotNull SeverityLevel severity,
        @NotNull @DecimalMin("-90.0") @DecimalMax("90.0") Double latitude,
        @NotNull @DecimalMin("-180.0") @DecimalMax("180.0") Double longitude,
        String addressText,
        @Min(1) @Max(50000) Integer citizensAffectedEstimate,
        String aiGeneratedDescription,
        Double aiConfidenceScore,
        String perceptualHash
    ) {}

    public record UpdateIssueRequest(
        @NotBlank @Size(min = 5, max = 180) String title,
        @NotBlank @Size(min = 10, max = 3000) String description,
        @NotNull IssueCategory category,
        @NotNull SeverityLevel severity,
        String addressText,
        @Min(1) @Max(50000) Integer citizensAffectedEstimate
    ) {}

    public record AssignIssueRequest(
        @NotNull Long departmentId,
        Long fieldWorkerId,
        String notes
    ) {}

    public record UpdateStatusRequest(
        @NotNull IssueStatus status,
        String remarks
    ) {}

    public record VerifyResolutionRequest(
        @NotNull Boolean confirmedResolved,
        @Size(max = 1000) String feedback
    ) {}

    public record CorrectCategoryRequest(
        @NotNull IssueCategory correctedCategory,
        SeverityLevel correctedSeverity,
        String remarks
    ) {}

    public record SupportRequest(
        @Size(max = 300) String comment
    ) {}

    public record DuplicateCheckQuery(
        @NotNull Double latitude,
        @NotNull Double longitude,
        IssueCategory category,
        String description,
        String perceptualHash
    ) {}

    public record DuplicateCandidateDto(
        Long issueId,
        String trackingCode,
        String title,
        IssueCategory category,
        Double distanceMeters,
        Double similarityScore,
        String reason,
        IssueStatus status,
        Integer supportCount
    ) {}

    public record ImageDto(
        Long id,
        ImageStage stage,
        String url,
        Instant createdAt
    ) {}

    public record StatusHistoryDto(
        Long id,
        IssueStatus fromStatus,
        IssueStatus toStatus,
        String changedByRole,
        String remarks,
        Instant createdAt
    ) {}

    public record PriorityBreakdown(
        Double totalScore,
        PriorityLevel level,
        Double severityScore,
        Double safetyRiskScore,
        Double citizensAffectedScore,
        Double durationScore,
        Double proximityScore,
        Double supportScore,
        String nearestSensitiveLandmark
    ) {}

    public record IssueDto(
        Long id,
        String trackingCode,
        String title,
        String description,
        IssueCategory category,
        IssueCategory aiSuggestedCategory,
        SeverityLevel severity,
        PriorityLevel priorityLevel,
        Double priorityScore,
        PriorityBreakdown priorityBreakdown,
        IssueStatus status,
        Double latitude,
        Double longitude,
        String addressText,
        String zoneName,
        Long zoneId,
        String departmentName,
        Long departmentId,
        String assignedWorkerName,
        Long assignedWorkerId,
        Integer citizensAffectedEstimate,
        Integer supportCount,
        Integer reopenCount,
        Boolean isDemoData,
        String reporterDisplayLabel,
        List<ImageDto> images,
        List<StatusHistoryDto> history,
        Instant createdAt,
        Instant updatedAt,
        Instant resolvedAt
    ) {}

    public record NotificationDto(
        Long id,
        Long issueId,
        NotificationType type,
        String title,
        String message,
        Boolean isRead,
        Instant createdAt
    ) {}

    public record ZoneStatsDto(
        Long zoneId,
        String zoneCode,
        String zoneName,
        long openCount,
        long resolvedCount,
        double avgResolutionHours
    ) {}

    public record DepartmentPerformanceDto(
        Long departmentId,
        String code,
        String name,
        Integer slaHours,
        long assignedCount,
        long resolvedCount,
        double avgResolutionHours,
        double resolutionRatePercent
    ) {}

    public record CategoryCountDto(
        IssueCategory category,
        long count
    ) {}

    public record MonthlyTrendDto(
        String month,
        long reported,
        long resolved,
        long accidents
    ) {}

    public record LocalityStatDto(
        String locality,
        long accidentCount,
        long totalIssues
    ) {}

    public record AnalyticsSummaryDto(
        long totalIssues,
        long openIssues,
        long resolvedIssues,
        long reportedAccidents,
        double resolutionRatePercent,
        double avgResolutionHours,
        boolean includesDemoData,
        List<ZoneStatsDto> zoneStats,
        List<DepartmentPerformanceDto> departmentPerformance,
        List<CategoryCountDto> categoryBreakdown,
        List<MonthlyTrendDto> monthlyTrend,
        List<LocalityStatDto> accidentsByLocality,
        Map<String, Object> aiWeeklyReport
    ) {}

    public record UpdateUserRoleRequest(
        @NotNull RoleName role,
        Long departmentId,
        Long zoneId,
        Boolean isActive
    ) {}

    public record CreateDepartmentRequest(
        @NotBlank String code,
        @NotBlank String name,
        @NotBlank @Email String contactEmail,
        @Min(1) @Max(720) Integer slaHours
    ) {}

    public record UpdateDepartmentRequest(
        @NotBlank String name,
        @NotBlank @Email String contactEmail,
        @Min(1) @Max(720) Integer slaHours,
        Boolean isActive
    ) {}

    public record CreateZoneRequest(
        @NotBlank String cityName,
        @NotBlank String stateName,
        @NotBlank String zoneCode,
        @NotBlank String name,
        @NotNull Double centerLat,
        @NotNull Double centerLng,
        Integer populationEstimate
    ) {}

    public record UpdateZoneRequest(
        @NotBlank String cityName,
        @NotBlank String stateName,
        @NotBlank String name,
        @NotNull Double centerLat,
        @NotNull Double centerLng,
        Integer populationEstimate
    ) {}
}
