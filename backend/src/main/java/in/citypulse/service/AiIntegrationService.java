package in.citypulse.service;

import in.citypulse.domain.entity.CivicIssueEntity;
import in.citypulse.domain.entity.IssueImageEntity;
import in.citypulse.domain.enums.IssueCategory;
import in.citypulse.domain.enums.IssueStatus;
import in.citypulse.domain.enums.SeverityLevel;
import in.citypulse.dto.ApiDtos.CategoryCountDto;
import in.citypulse.dto.ApiDtos.DuplicateCandidateDto;
import in.citypulse.dto.ApiDtos.DuplicateCheckQuery;
import in.citypulse.dto.ApiDtos.ZoneStatsDto;
import in.citypulse.repository.CivicIssueRepository;
import in.citypulse.repository.IssueImageRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;

@Service
public class AiIntegrationService {
    private final CivicIssueRepository issueRepository;
    private final IssueImageRepository imageRepository;
    private final String aiBaseUrl;
    private final RestTemplate restTemplate;

    @Autowired
    public AiIntegrationService(
        CivicIssueRepository issueRepository,
        IssueImageRepository imageRepository,
        @Value("${citypulse.ai-service.base-url:http://localhost:8000}") String aiBaseUrl
    ) {
        this(issueRepository, imageRepository, aiBaseUrl, createDefaultRestTemplate());
    }

    AiIntegrationService(
        CivicIssueRepository issueRepository,
        IssueImageRepository imageRepository,
        String aiBaseUrl,
        RestTemplate restTemplate
    ) {
        this.issueRepository = issueRepository;
        this.imageRepository = imageRepository;
        String cleaned = aiBaseUrl.trim().replaceAll("/$", "");
        if (!cleaned.startsWith("http://") && !cleaned.startsWith("https://")) {
            cleaned = "http://" + cleaned;
        }
        this.aiBaseUrl = cleaned;
        this.restTemplate = restTemplate;
    }

    private static RestTemplate createDefaultRestTemplate() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(2500);
        factory.setReadTimeout(5000);
        return new RestTemplate(factory);
    }

    public Map<String, Object> analyzeImage(MultipartFile file, String hint) {
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);
            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            byte[] bytes = file.getBytes();
            ByteArrayResource resource = new ByteArrayResource(bytes) {
                @Override
                public String getFilename() {
                    return file.getOriginalFilename() != null ? file.getOriginalFilename() : "upload.jpg";
                }
            };
            body.add("file", resource);
            body.add("hint", hint != null ? hint : "");

            @SuppressWarnings("unchecked")
            Map<String, Object> remote = restTemplate.postForObject(
                aiBaseUrl + "/api/v1/ai/analyze",
                new HttpEntity<>(body, headers),
                Map.class
            );
            if (remote != null) {
                remote.put("is_verified_fact", false);
                return remote;
            }
        } catch (Exception ignored) {
            // Graceful fallback when AI microservice is offline
        }
        return fallbackAnalyze(file != null ? file.getOriginalFilename() : "", hint);
    }

    public List<DuplicateCandidateDto> findDuplicates(DuplicateCheckQuery query) {
        List<CivicIssueEntity> openIssues = issueRepository.findByStatusNot(IssueStatus.RESOLVED);
        if (openIssues.isEmpty()) {
            return List.of();
        }

        Map<Long, String> issueHashes = loadIssueHashes(openIssues);

        try {
            List<Map<String, Object>> candidates = new ArrayList<>();
            for (CivicIssueEntity existing : openIssues) {
                Map<String, Object> c = new LinkedHashMap<>();
                c.put("id", existing.getId());
                c.put("tracking_code", existing.getTrackingCode());
                c.put("title", existing.getTitle());
                c.put("category", existing.getCategory().name());
                c.put("latitude", existing.getLatitude());
                c.put("longitude", existing.getLongitude());
                c.put("description", existing.getDescription() != null ? existing.getDescription() : "");
                c.put("perceptual_hash", issueHashes.get(existing.getId()));
                c.put("status", existing.getStatus().name());
                c.put("support_count", existing.getSupportCount() != null ? existing.getSupportCount() : 1);
                candidates.add(c);
            }

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("latitude", query.latitude());
            payload.put("longitude", query.longitude());
            if (query.category() != null) {
                payload.put("category", query.category().name());
            }
            payload.put("description", query.description() != null ? query.description() : "");
            if (query.perceptualHash() != null && !query.perceptualHash().isBlank()) {
                payload.put("perceptual_hash", query.perceptualHash());
            }
            payload.put("radius_meters", 250.0);
            payload.put("candidates", candidates);

            @SuppressWarnings("unchecked")
            Map<String, Object> remote = restTemplate.postForObject(
                aiBaseUrl + "/api/v1/ai/duplicates",
                payload,
                Map.class
            );
            if (remote != null && remote.get("matches") instanceof List<?> rawMatches) {
                List<DuplicateCandidateDto> mapped = new ArrayList<>();
                for (Object item : rawMatches) {
                    if (item instanceof Map<?, ?> m) {
                        mapped.add(new DuplicateCandidateDto(
                            ((Number) m.get("issue_id")).longValue(),
                            String.valueOf(m.get("tracking_code")),
                            String.valueOf(m.get("title")),
                            IssueCategory.valueOf(String.valueOf(m.get("category"))),
                            ((Number) m.get("distance_meters")).doubleValue(),
                            ((Number) m.get("similarity_score")).doubleValue(),
                            String.valueOf(m.get("reason")),
                            IssueStatus.valueOf(String.valueOf(m.get("status"))),
                            ((Number) m.get("support_count")).intValue()
                        ));
                    }
                }
                return mapped;
            }
        } catch (Exception ignored) {
            // Graceful fallback when AI microservice is offline
        }

        return fallbackFindDuplicates(query, openIssues, issueHashes);
    }

    public Map<String, Object> generateWeeklyReport(
        long totalReported,
        long totalResolved,
        double avgResolutionHours,
        boolean isDemoData,
        List<ZoneStatsDto> zoneStats,
        List<CategoryCountDto> catCounts
    ) {
        try {
            List<Map<String, Object>> zonesPayload = zoneStats.stream()
                .map(z -> Map.<String, Object>of(
                    "zone_name", z.zoneName(),
                    "open_count", z.openCount(),
                    "resolved_count", z.resolvedCount(),
                    "avg_resolution_hours", z.avgResolutionHours()
                ))
                .toList();

            List<Map<String, Object>> catsPayload = catCounts.stream()
                .map(c -> Map.<String, Object>of(
                    "category", c.category().name(),
                    "count", c.count()
                ))
                .toList();

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("city", "Lucknow");
            payload.put("period_label", "Pilot Snapshot (7-Day Window)");
            payload.put("total_reported", totalReported);
            payload.put("total_resolved", totalResolved);
            payload.put("avg_resolution_hours", avgResolutionHours);
            payload.put("zones", zonesPayload);
            payload.put("categories", catsPayload);
            payload.put("is_demo_data", isDemoData);

            @SuppressWarnings("unchecked")
            Map<String, Object> remote = restTemplate.postForObject(
                aiBaseUrl + "/api/v1/ai/weekly-report",
                payload,
                Map.class
            );
            if (remote != null && remote.containsKey("executive_summary")) {
                Map<String, Object> result = new LinkedHashMap<>();
                result.put("city", remote.getOrDefault("city", "Gurugram"));
                result.put("periodLabel", remote.getOrDefault("period_label", "Pilot Snapshot (7-Day Window)"));
                result.put("executiveSummary", remote.get("executive_summary"));
                result.put("hotspotHighlights", remote.getOrDefault("hotspot_highlights", List.of()));
                result.put("recommendedActions", remote.getOrDefault("recommended_actions", List.of()));
                result.put("isVerifiedFact", false);
                result.put("isDemoData", Boolean.TRUE.equals(remote.get("is_demo_data")));
                result.put("disclaimer", remote.getOrDefault("disclaimer", ""));
                return result;
            }
        } catch (Exception ignored) {
            // Graceful fallback when AI microservice is offline
        }

        return fallbackWeeklyReport(totalReported, totalResolved, avgResolutionHours, isDemoData, zoneStats, catCounts);
    }

    private Map<Long, String> loadIssueHashes(List<CivicIssueEntity> openIssues) {
        List<Long> ids = openIssues.stream().map(CivicIssueEntity::getId).toList();
        if (ids.isEmpty()) return Map.of();
        Map<Long, String> map = new HashMap<>();
        for (IssueImageEntity img : imageRepository.findByIssueIdInAndPerceptualHashIsNotNull(ids)) {
            map.putIfAbsent(img.getIssue().getId(), img.getPerceptualHash());
        }
        return map;
    }

    private List<DuplicateCandidateDto> fallbackFindDuplicates(
        DuplicateCheckQuery query,
        List<CivicIssueEntity> openIssues,
        Map<Long, String> issueHashes
    ) {
        List<DuplicateCandidateDto> matches = new ArrayList<>();
        for (CivicIssueEntity existing : openIssues) {
            double distM = GeoUtils.haversineMeters(
                query.latitude(), query.longitude(), existing.getLatitude(), existing.getLongitude()
            );
            if (distM > 250.0) continue;

            double geoScore = Math.max(0.0, 1.0 - (distM / 250.0));
            double catScore = (query.category() != null && query.category() == existing.getCategory()) ? 1.0 : 0.25;
            double textScore = jaccard(query.description(), existing.getTitle() + " " + existing.getDescription());
            String existingHash = issueHashes.get(existing.getId());
            double visualScore = hammingSimilarity(query.perceptualHash(), existingHash);

            double combined = (query.perceptualHash() != null && existingHash != null)
                ? 0.45 * geoScore + 0.25 * catScore + 0.20 * visualScore + 0.10 * textScore
                : 0.55 * geoScore + 0.30 * catScore + 0.15 * textScore;

            if (combined >= 0.48) {
                List<String> reasons = new ArrayList<>();
                reasons.add(Math.round(distM) + "m away");
                if (query.category() == existing.getCategory()) reasons.add("matching category");
                if (visualScore >= 0.65) reasons.add("high image similarity");
                if (textScore >= 0.25) reasons.add("matching description keywords");
                matches.add(new DuplicateCandidateDto(
                    existing.getId(),
                    existing.getTrackingCode(),
                    existing.getTitle(),
                    existing.getCategory(),
                    Math.round(distM * 10.0) / 10.0,
                    Math.round(Math.min(0.99, combined) * 100.0) / 100.0,
                    String.join(", ", reasons),
                    existing.getStatus(),
                    existing.getSupportCount()
                ));
            }
        }
        matches.sort(Comparator.comparingDouble(DuplicateCandidateDto::similarityScore).reversed());
        return matches.stream().limit(5).toList();
    }

    private Map<String, Object> fallbackWeeklyReport(
        long total,
        long resolved,
        double avgHours,
        boolean includesDemo,
        List<ZoneStatsDto> zoneStats,
        List<CategoryCountDto> catCounts
    ) {
        double rate = total > 0 ? Math.round((resolved * 1000.0) / total) / 10.0 : 0.0;
        ZoneStatsDto topZone = zoneStats.stream().max(Comparator.comparingLong(ZoneStatsDto::openCount)).orElse(null);
        String topCat = catCounts.isEmpty() ? "N/A" : catCounts.get(0).category().name().replace('_', ' ');

        Map<String, Object> weeklyReport = new LinkedHashMap<>();
        weeklyReport.put("city", "Lucknow");
        weeklyReport.put("periodLabel", "Pilot Snapshot (7-Day Window)");
        weeklyReport.put("executiveSummary", String.format(
            "CityPulse Road Intelligence tracked %d civic & road reports across Lucknow (%d resolved, %.1f%% closure rate, %.1fh avg turnaround). Leading issue category: %s.",
            total, resolved, rate, avgHours, topCat
        ));
        weeklyReport.put("hotspotHighlights", topZone != null
            ? List.of(
                topZone.zoneName() + " currently leads with " + topZone.openCount() + " open issues.",
                "Top category across wards: " + topCat + "."
              )
            : List.of("No hotspot zones recorded yet."));
        weeklyReport.put("recommendedActions", List.of(
            topZone != null ? "Prioritize rapid-response crew deployment in " + topZone.zoneName() : "Monitor ward queues.",
            "Trigger citizen verification follow-ups on tickets in CITIZEN_VERIFICATION.",
            "Review recurring infrastructure coordinates for permanent capital repairs."
        ));
        weeklyReport.put("isVerifiedFact", false);
        weeklyReport.put("isDemoData", includesDemo);
        weeklyReport.put("disclaimer", includesDemo
            ? "AI-generated weekly intelligence digest over demonstration pilot metrics. Review with municipal leads before publication."
            : "AI-generated weekly intelligence digest derived from live CityPulse records.");
        return weeklyReport;
    }

    private Map<String, Object> fallbackAnalyze(String filename, String hint) {
        String text = ((filename != null ? filename : "") + " " + (hint != null ? hint : "")).toLowerCase();
        IssueCategory cat = IssueCategory.POTHOLE;
        SeverityLevel sev = SeverityLevel.MEDIUM;
        String desc = "AI recommendation: Possible road surface pothole or damage detected. Please confirm category and details.";

        if (text.contains("garbage") || text.contains("waste") || text.contains("trash")) {
            cat = IssueCategory.GARBAGE;
            desc = "AI recommendation: Uncollected solid waste pile observed near street edge.";
        } else if (text.contains("water") || text.contains("leak") || text.contains("pipe")) {
            cat = IssueCategory.WATER_LEAKAGE;
            sev = SeverityLevel.HIGH;
            desc = "AI recommendation: Possible water pipeline leakage causing surface accumulation.";
        } else if (text.contains("drain") || text.contains("sewer") || text.contains("flood")) {
            cat = IssueCategory.DRAINAGE;
            sev = SeverityLevel.HIGH;
            desc = "AI recommendation: Blocked stormwater drain or standing water detected.";
        } else if (text.contains("light") || text.contains("lamp") || text.contains("pole")) {
            cat = IssueCategory.STREETLIGHT;
            desc = "AI recommendation: Non-functional streetlight fixture indicated.";
        } else if (text.contains("road") || text.contains("crack")) {
            cat = IssueCategory.ROAD_DAMAGE;
            sev = SeverityLevel.HIGH;
            desc = "AI recommendation: Damaged carriageway asphalt / pavement fracture.";
        } else if (text.contains("pothole") || text.contains("pit")) {
            cat = IssueCategory.POTHOLE;
            sev = SeverityLevel.HIGH;
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("model_version", "citypulse-backend-fallback-v1");
        res.put("predicted_category", cat.name());
        res.put("predicted_severity", sev.name());
        res.put("confidence_score", 0.74);
        res.put("generated_description", desc);
        res.put("perceptual_hash", "0000000000000000");
        res.put("detected_objects", List.of(Map.of("label", cat.name().toLowerCase(), "confidence", 0.74, "region_hint", "center")));
        res.put("is_verified_fact", false);
        res.put("disclaimer", "AI prediction is an unverified recommendation. Citizen confirmation and municipal verification are required.");
        return res;
    }

    private double hammingSimilarity(String hashA, String hashB) {
        if (hashA == null || hashB == null || hashA.length() != hashB.length() || hashA.isEmpty()) {
            return 0.0;
        }
        try {
            long valA = Long.parseUnsignedLong(hashA, 16);
            long valB = Long.parseUnsignedLong(hashB, 16);
            int dist = Long.bitCount(valA ^ valB);
            int bitLen = hashA.length() * 4;
            return Math.max(0.0, 1.0 - ((double) dist / bitLen));
        } catch (NumberFormatException e) {
            return 0.0;
        }
    }

    private double jaccard(String a, String b) {
        if (a == null || b == null || a.isBlank() || b.isBlank()) return 0.0;
        Set<String> sa = new HashSet<>(Arrays.asList(a.toLowerCase().split("\\W+")));
        Set<String> sb = new HashSet<>(Arrays.asList(b.toLowerCase().split("\\W+")));
        sa.removeIf(s -> s.length() <= 2);
        sb.removeIf(s -> s.length() <= 2);
        if (sa.isEmpty() || sb.isEmpty()) return 0.0;
        Set<String> intersection = new HashSet<>(sa);
        intersection.retainAll(sb);
        Set<String> union = new HashSet<>(sa);
        union.addAll(sb);
        return (double) intersection.size() / union.size();
    }
}
