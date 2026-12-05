package in.citypulse.service;

import in.citypulse.domain.entity.CityZoneEntity;
import in.citypulse.domain.entity.CivicIssueEntity;
import in.citypulse.domain.entity.DepartmentEntity;
import in.citypulse.domain.enums.IssueCategory;
import in.citypulse.domain.enums.IssueStatus;
import in.citypulse.dto.ApiDtos.*;
import in.citypulse.repository.CityZoneRepository;
import in.citypulse.repository.CivicIssueRepository;
import in.citypulse.repository.DepartmentRepository;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class AnalyticsService {
    private final CivicIssueRepository issueRepository;
    private final CityZoneRepository zoneRepository;
    private final DepartmentRepository departmentRepository;
    private final AiIntegrationService aiIntegrationService;

    public AnalyticsService(
        CivicIssueRepository issueRepository,
        CityZoneRepository zoneRepository,
        DepartmentRepository departmentRepository,
        AiIntegrationService aiIntegrationService
    ) {
        this.issueRepository = issueRepository;
        this.zoneRepository = zoneRepository;
        this.departmentRepository = departmentRepository;
        this.aiIntegrationService = aiIntegrationService;
    }

    @Transactional(readOnly = true)
    public AnalyticsSummaryDto getSummary() {
        List<CivicIssueEntity> all = issueRepository.findAll();
        long total = all.size();
        long resolved = all.stream().filter(i -> i.getStatus() == IssueStatus.RESOLVED).count();
        long open = total - resolved;
        long reportedAccidents = all.stream().filter(i -> i.getCategory() == IssueCategory.ROAD_ACCIDENT).count();
        double rate = total > 0 ? Math.round((resolved * 1000.0) / total) / 10.0 : 0.0;
        double avgHours = all.stream()
            .filter(i -> i.getResolvedAt() != null && i.getCreatedAt() != null)
            .mapToDouble(i -> Math.max(1.0, Duration.between(i.getCreatedAt(), i.getResolvedAt()).toMinutes() / 60.0))
            .average()
            .orElse(0.0);
        avgHours = Math.round(avgHours * 10.0) / 10.0;
        boolean includesDemo = all.stream().anyMatch(i -> Boolean.TRUE.equals(i.getIsDemoData()));

        List<ZoneStatsDto> zoneStats = new ArrayList<>();
        for (CityZoneEntity z : zoneRepository.findAll()) {
            List<CivicIssueEntity> zIssues = all.stream()
                .filter(i -> i.getZone() != null && z.getId().equals(i.getZone().getId()))
                .toList();
            long zRes = zIssues.stream().filter(i -> i.getStatus() == IssueStatus.RESOLVED).count();
            long zOpen = zIssues.size() - zRes;
            double zAvg = zIssues.stream()
                .filter(i -> i.getResolvedAt() != null)
                .mapToDouble(i -> Math.max(1.0, Duration.between(i.getCreatedAt(), i.getResolvedAt()).toMinutes() / 60.0))
                .average()
                .orElse(0.0);
            zoneStats.add(new ZoneStatsDto(z.getId(), z.getZoneCode(), z.getName(), zOpen, zRes, Math.round(zAvg * 10.0) / 10.0));
        }

        List<DepartmentPerformanceDto> deptPerf = new ArrayList<>();
        for (DepartmentEntity d : departmentRepository.findAll()) {
            List<CivicIssueEntity> dIssues = all.stream()
                .filter(i -> i.getDepartment() != null && d.getId().equals(i.getDepartment().getId()))
                .toList();
            long dAssigned = dIssues.size();
            long dRes = dIssues.stream().filter(i -> i.getStatus() == IssueStatus.RESOLVED).count();
            double dAvg = dIssues.stream()
                .filter(i -> i.getResolvedAt() != null)
                .mapToDouble(i -> Math.max(1.0, Duration.between(i.getCreatedAt(), i.getResolvedAt()).toMinutes() / 60.0))
                .average()
                .orElse(0.0);
            double dRate = dAssigned > 0 ? Math.round((dRes * 1000.0) / dAssigned) / 10.0 : 0.0;
            deptPerf.add(new DepartmentPerformanceDto(
                d.getId(), d.getCode(), d.getName(), d.getSlaHours(),
                dAssigned, dRes, Math.round(dAvg * 10.0) / 10.0, dRate
            ));
        }

        List<CategoryCountDto> catCounts = Arrays.stream(IssueCategory.values())
            .map(c -> new CategoryCountDto(c, all.stream().filter(i -> i.getCategory() == c).count()))
            .filter(cc -> cc.count() > 0)
            .sorted(Comparator.comparingLong(CategoryCountDto::count).reversed())
            .toList();

        DateTimeFormatter monthFmt = DateTimeFormatter.ofPattern("MMM yyyy").withZone(ZoneId.of("Asia/Kolkata"));
        Map<String, long[]> monthBuckets = new LinkedHashMap<>();
        all.stream()
            .filter(i -> i.getCreatedAt() != null)
            .sorted(Comparator.comparing(CivicIssueEntity::getCreatedAt))
            .forEach(i -> {
                String label = monthFmt.format(i.getCreatedAt());
                long[] counts = monthBuckets.computeIfAbsent(label, k -> new long[3]);
                counts[0] += 1;
                if (i.getStatus() == IssueStatus.RESOLVED) counts[1] += 1;
                if (i.getCategory() == IssueCategory.ROAD_ACCIDENT) counts[2] += 1;
            });
        List<MonthlyTrendDto> monthlyTrend = monthBuckets.entrySet().stream()
            .map(e -> new MonthlyTrendDto(e.getKey(), e.getValue()[0], e.getValue()[1], e.getValue()[2]))
            .toList();

        List<LocalityStatDto> accidentsByLocality = zoneRepository.findAll().stream()
            .map(z -> {
                List<CivicIssueEntity> zIssues = all.stream()
                    .filter(i -> i.getZone() != null && z.getId().equals(i.getZone().getId()))
                    .toList();
                long accCount = zIssues.stream().filter(i -> i.getCategory() == IssueCategory.ROAD_ACCIDENT).count();
                return new LocalityStatDto(z.getName(), accCount, zIssues.size());
            })
            .filter(l -> l.totalIssues() > 0 || l.accidentCount() > 0)
            .sorted(Comparator.comparingLong(LocalityStatDto::accidentCount).reversed()
                .thenComparing(Comparator.comparingLong(LocalityStatDto::totalIssues).reversed()))
            .toList();

        Map<String, Object> weeklyReport = aiIntegrationService.generateWeeklyReport(
            total, resolved, avgHours, includesDemo, zoneStats, catCounts
        );

        return new AnalyticsSummaryDto(
            total, open, resolved, reportedAccidents, rate, avgHours, includesDemo,
            zoneStats, deptPerf, catCounts, monthlyTrend, accidentsByLocality, weeklyReport
        );
    }
}
