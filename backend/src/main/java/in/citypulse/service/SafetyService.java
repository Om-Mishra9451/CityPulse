package in.citypulse.service;

import in.citypulse.domain.entity.CityZoneEntity;
import in.citypulse.domain.entity.CivicIssueEntity;
import in.citypulse.domain.entity.HospitalEntity;
import in.citypulse.domain.enums.IssueCategory;
import in.citypulse.domain.enums.IssueStatus;
import in.citypulse.domain.enums.PriorityLevel;
import in.citypulse.domain.enums.SeverityLevel;
import in.citypulse.repository.CityZoneRepository;
import in.citypulse.repository.CivicIssueRepository;
import in.citypulse.repository.HospitalRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class SafetyService {
    private static final Set<IssueCategory> HAZARD_CATEGORIES = Set.of(
        IssueCategory.POTHOLE,
        IssueCategory.FALLEN_TREE,
        IssueCategory.WATERLOGGING,
        IssueCategory.OPEN_MANHOLE,
        IssueCategory.ROAD_CONSTRUCTION,
        IssueCategory.ROAD_DAMAGE,
        IssueCategory.TRAFFIC_SIGNAL_FAILURE,
        IssueCategory.OTHER
    );

    private final HospitalRepository hospitalRepository;
    private final CivicIssueRepository issueRepository;
    private final CityZoneRepository zoneRepository;

    public SafetyService(
        HospitalRepository hospitalRepository,
        CivicIssueRepository issueRepository,
        CityZoneRepository zoneRepository
    ) {
        this.hospitalRepository = hospitalRepository;
        this.issueRepository = issueRepository;
        this.zoneRepository = zoneRepository;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> findNearbyHospitals(double lat, double lng) {
        List<Map<String, Object>> hospitals = hospitalRepository.findAll().stream()
            .map(h -> {
                double distMeters = GeoUtils.haversineMeters(lat, lng, h.getLatitude(), h.getLongitude());
                double distKm = Math.round((distMeters / 1000.0) * 100.0) / 100.0;
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", h.getId());
                m.put("name", h.getName());
                m.put("locality", h.getLocality());
                m.put("address", h.getAddress());
                m.put("phoneNumber", h.getPhoneNumber());
                m.put("traumaLevel", h.getTraumaLevel());
                m.put("latitude", h.getLatitude());
                m.put("longitude", h.getLongitude());
                m.put("is24x7", h.getIs24x7());
                m.put("distanceKm", distKm);
                m.put("googleMapsDirectionsUrl",
                    "https://www.google.com/maps/dir/?api=1&destination=" + h.getLatitude() + "," + h.getLongitude());
                return m;
            })
            .sorted(Comparator.comparingDouble(m -> (Double) m.get("distanceKm")))
            .toList();

        return Map.of(
            "city", "Lucknow",
            "referenceLat", lat,
            "referenceLng", lng,
            "totalHospitals", hospitals.size(),
            "hospitals", hospitals
        );
    }

    @Transactional(readOnly = true)
    public Map<String, Object> analyzeBlackspots(String locality, Integer days, String riskLevel) {
        Instant cutoff = (days != null && days > 0) ? Instant.now().minus(days, ChronoUnit.DAYS) : null;

        List<CivicIssueEntity> lucknowIssues = issueRepository.findAllByOrderByPriorityScoreDescCreatedAtDesc().stream()
            .filter(i -> GeoUtils.isWithinLucknow(i.getLatitude(), i.getLongitude()))
            .filter(i -> cutoff == null || (i.getCreatedAt() != null && i.getCreatedAt().isAfter(cutoff)))
            .filter(i -> {
                if (locality == null || locality.isBlank()) return true;
                String q = locality.toLowerCase();
                return (i.getZone() != null && i.getZone().getName().toLowerCase().contains(q))
                    || (i.getAddressText() != null && i.getAddressText().toLowerCase().contains(q));
            })
            .toList();

        List<CivicIssueEntity> safetyRelevant = lucknowIssues.stream()
            .filter(i -> i.getCategory() == IssueCategory.ROAD_ACCIDENT
                || i.getSeverity() == SeverityLevel.CRITICAL
                || i.getSeverity() == SeverityLevel.HIGH)
            .toList();

        // Cluster nearby accidents and high-risk road defects within 450m
        List<List<CivicIssueEntity>> clusters = new ArrayList<>();
        for (CivicIssueEntity item : safetyRelevant) {
            List<CivicIssueEntity> target = null;
            for (List<CivicIssueEntity> cluster : clusters) {
                CivicIssueEntity anchor = cluster.get(0);
                if (GeoUtils.haversineMeters(anchor.getLatitude(), anchor.getLongitude(), item.getLatitude(), item.getLongitude()) <= 450.0) {
                    target = cluster;
                    break;
                }
            }
            if (target == null) {
                target = new ArrayList<>();
                clusters.add(target);
            }
            target.add(item);
        }

        List<Map<String, Object>> blackspots = new ArrayList<>();
        for (List<CivicIssueEntity> cluster : clusters) {
            CivicIssueEntity lead = cluster.get(0);
            long accidentCount = cluster.stream().filter(i -> i.getCategory() == IssueCategory.ROAD_ACCIDENT).count();
            long hazardCount = cluster.size() - accidentCount;
            long criticalCount = cluster.stream().filter(i -> i.getSeverity() == SeverityLevel.CRITICAL).count();
            long highCount = cluster.stream().filter(i -> i.getSeverity() == SeverityLevel.HIGH).count();
            long verifiedCount = cluster.stream().filter(i -> !Boolean.TRUE.equals(i.getIsDemoData()) && isAdminVerified(i.getStatus())).count();
            long citizenCount = cluster.stream().filter(i -> !Boolean.TRUE.equals(i.getIsDemoData())).count();
            long pilotCount = cluster.stream().filter(i -> Boolean.TRUE.equals(i.getIsDemoData())).count();

            double avgLat = cluster.stream().mapToDouble(CivicIssueEntity::getLatitude).average().orElse(lead.getLatitude());
            double avgLng = cluster.stream().mapToDouble(CivicIssueEntity::getLongitude).average().orElse(lead.getLongitude());

            double riskScore = Math.min(100.0,
                Math.round((accidentCount * 24.0 + hazardCount * 10.0 + criticalCount * 14.0 + highCount * 7.0 + verifiedCount * 5.0) * 10.0) / 10.0
            );
            String computedRisk = PriorityLevel.fromScore(riskScore).name();
            if (riskLevel != null && !riskLevel.isBlank() && !computedRisk.equalsIgnoreCase(riskLevel.trim())) {
                continue;
            }

            Map<String, Object> spot = new LinkedHashMap<>();
            spot.put("clusterId", "BLK-LKO-" + lead.getId());
            spot.put("stretchName", lead.getAddressText() != null ? lead.getAddressText() : (lead.getZone() != null ? lead.getZone().getName() : "Lucknow Corridor"));
            spot.put("locality", lead.getZone() != null ? lead.getZone().getName() : "Lucknow");
            spot.put("latitude", Math.round(avgLat * 100000.0) / 100000.0);
            spot.put("longitude", Math.round(avgLng * 100000.0) / 100000.0);
            spot.put("accidentFrequency", accidentCount);
            spot.put("verifiedHazardCount", hazardCount);
            spot.put("totalIncidents", cluster.size());
            spot.put("criticalCount", criticalCount);
            spot.put("highCount", highCount);
            spot.put("riskScore", riskScore);
            spot.put("riskLevel", computedRisk);
            spot.put("adminVerifiedCount", verifiedCount);
            spot.put("citizenReportedCount", citizenCount);
            spot.put("pilotSampleCount", pilotCount);
            spot.put("isOfficialCertification", false);
            spot.put("latestIncidentAt", cluster.stream().map(CivicIssueEntity::getCreatedAt).filter(Objects::nonNull).max(Instant::compareTo).orElse(Instant.now()));
            spot.put("issueIds", cluster.stream().map(CivicIssueEntity::getId).toList());
            blackspots.add(spot);
        }

        blackspots.sort((a, b) -> Double.compare((Double) b.get("riskScore"), (Double) a.get("riskScore")));

        List<Map<String, Object>> localityStats = zoneRepository.findAll().stream()
            .filter(z -> "Lucknow".equalsIgnoreCase(z.getCityName()))
            .map(z -> {
                List<CivicIssueEntity> zi = lucknowIssues.stream()
                    .filter(i -> i.getZone() != null && z.getId().equals(i.getZone().getId()))
                    .toList();
                long acc = zi.stream().filter(i -> i.getCategory() == IssueCategory.ROAD_ACCIDENT).count();
                long crit = zi.stream().filter(i -> i.getSeverity() == SeverityLevel.CRITICAL).count();
                long haz = zi.stream().filter(i -> HAZARD_CATEGORIES.contains(i.getCategory())).count();
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("zoneId", z.getId());
                m.put("zoneCode", z.getZoneCode());
                m.put("locality", z.getName());
                m.put("accidentCount", acc);
                m.put("hazardCount", haz);
                m.put("criticalCount", crit);
                m.put("totalReports", zi.size());
                return m;
            })
            .sorted((a, b) -> Long.compare((Long) b.get("accidentCount"), (Long) a.get("accidentCount")))
            .toList();

        List<Map<String, Object>> accidentHistory = lucknowIssues.stream()
            .filter(i -> i.getCategory() == IssueCategory.ROAD_ACCIDENT)
            .map(i -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", i.getId());
                m.put("trackingCode", i.getTrackingCode());
                m.put("title", i.getTitle());
                m.put("locality", i.getZone() != null ? i.getZone().getName() : "Lucknow");
                m.put("addressText", i.getAddressText());
                m.put("severity", i.getSeverity().name());
                m.put("status", i.getStatus().name());
                m.put("latitude", i.getLatitude());
                m.put("longitude", i.getLongitude());
                m.put("isDemoData", Boolean.TRUE.equals(i.getIsDemoData()));
                m.put("dataProvenance", provenanceLabel(i));
                m.put("createdAt", i.getCreatedAt());
                return m;
            })
            .toList();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("city", "Lucknow");
        response.put("totalBlackspots", blackspots.size());
        response.put("blackspots", blackspots);
        response.put("localityStats", localityStats);
        response.put("accidentHistory", accidentHistory);
        response.put("isOfficialCertification", false);
        response.put("disclaimer",
            "Black spot risk scores are calculated from CityPulse citizen-reported, admin-verified, and labeled pilot records. " +
            "They are advisory safety indicators and not official MoRTH / UP Police blackspot certifications unless explicitly verified.");
        return response;
    }

    private boolean isAdminVerified(IssueStatus status) {
        return status == IssueStatus.VERIFIED
            || status == IssueStatus.ASSIGNED
            || status == IssueStatus.IN_PROGRESS
            || status == IssueStatus.RESOLUTION_SUBMITTED
            || status == IssueStatus.CITIZEN_VERIFICATION
            || status == IssueStatus.RESOLVED;
    }

    private String provenanceLabel(CivicIssueEntity i) {
        if (Boolean.TRUE.equals(i.getIsDemoData())) return "PILOT_SAMPLE";
        if (isAdminVerified(i.getStatus())) return "ADMIN_VERIFIED";
        return "CITIZEN_REPORTED";
    }
}
