package in.citypulse.controller;

import in.citypulse.domain.entity.CityZoneEntity;
import in.citypulse.domain.entity.DepartmentEntity;
import in.citypulse.dto.ApiDtos.AnalyticsSummaryDto;
import in.citypulse.repository.CityZoneRepository;
import in.citypulse.repository.DepartmentRepository;
import in.citypulse.service.AnalyticsService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class AnalyticsController {
    private final AnalyticsService analyticsService;
    private final CityZoneRepository zoneRepository;
    private final DepartmentRepository departmentRepository;

    public AnalyticsController(
        AnalyticsService analyticsService,
        CityZoneRepository zoneRepository,
        DepartmentRepository departmentRepository
    ) {
        this.analyticsService = analyticsService;
        this.zoneRepository = zoneRepository;
        this.departmentRepository = departmentRepository;
    }

    @GetMapping("/analytics/summary")
    public AnalyticsSummaryDto getSummary() {
        return analyticsService.getSummary();
    }

    @GetMapping("/zones")
    public List<CityZoneEntity> listZones() {
        return zoneRepository.findAll();
    }

    @GetMapping("/departments")
    public List<DepartmentEntity> listDepartments() {
        return departmentRepository.findAll();
    }
}
