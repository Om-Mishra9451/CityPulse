package in.citypulse.controller;

import in.citypulse.service.SafetyService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/safety")
public class SafetyController {
    private final SafetyService safetyService;

    public SafetyController(SafetyService safetyService) {
        this.safetyService = safetyService;
    }

    @GetMapping("/hospitals")
    public Map<String, Object> nearbyHospitals(
        @RequestParam(defaultValue = "26.8467") double lat,
        @RequestParam(defaultValue = "80.9462") double lng
    ) {
        return safetyService.findNearbyHospitals(lat, lng);
    }

    @GetMapping("/blackspots")
    public Map<String, Object> blackspots(
        @RequestParam(required = false) String locality,
        @RequestParam(required = false) Integer days,
        @RequestParam(required = false) String riskLevel
    ) {
        return safetyService.analyzeBlackspots(locality, days, riskLevel);
    }
}
