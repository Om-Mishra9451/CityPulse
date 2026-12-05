package in.citypulse.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class NewsService {
    public static final Set<String> VALID_CATEGORIES = Set.of(
        "ALL",
        "ROAD_ACCIDENTS",
        "ROAD_INFRASTRUCTURE",
        "ROAD_CONSTRUCTION",
        "ROAD_REPAIRS",
        "TRAFFIC_ALERTS",
        "ROAD_SAFETY"
    );

    private static final List<String> LUCKNOW_LOCALITIES = List.of(
        "Shaheed Path",
        "Hazratganj",
        "Gomti Nagar",
        "Alambagh",
        "Charbagh",
        "Indira Nagar",
        "Aliganj",
        "Sitapur Road",
        "Faizabad Road",
        "Kanpur Road",
        "Raebareli Road",
        "Awadh Crossing",
        "Polytechnic",
        "Munshi Pulia",
        "Tedhi Pulia",
        "Vidhan Sabha",
        "Chinhat",
        "Vikas Nagar",
        "Mahanagar",
        "Aminabad",
        "Kisan Path",
        "VIP Road",
        "Para",
        "Ayodhya",
        "Lucknow-Ayodhya"
    );

    private record CacheEntry(Map<String, Object> payload, Instant expiresAt) {}

    private final String apiKey;
    private final String baseUrl;
    private final RestTemplate restTemplate;
    private final Map<String, CacheEntry> cache = new ConcurrentHashMap<>();
    private final Object rateLock = new Object();
    private long lastRequestEpochMs = 0L;

    @Autowired
    public NewsService(
        @Value("${citypulse.gnews.api-key:}") String apiKey,
        @Value("${citypulse.gnews.base-url:https://gnews.io/api/v4}") String baseUrl
    ) {
        this(apiKey, baseUrl, createRestTemplate());
    }

    NewsService(String apiKey, String baseUrl, RestTemplate restTemplate) {
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.baseUrl = baseUrl.replaceAll("/$", "");
        this.restTemplate = restTemplate;
    }

    private static RestTemplate createRestTemplate() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3500);
        factory.setReadTimeout(6500);
        return new RestTemplate(factory);
    }

    public Map<String, Object> fetchRoadNews(String rawCategory, String rawCity, String rawQuery, int max) {
        String category = rawCategory != null ? rawCategory.trim().toUpperCase() : "ALL";
        if (!VALID_CATEGORIES.contains(category)) {
            category = "ALL";
        }
        String city = (rawCity != null && !rawCity.isBlank()) ? rawCity.trim() : "Lucknow";
        int limit = Math.max(1, Math.min(10, max));

        if (apiKey.isBlank()) {
            return emptyResponse(false, category, city, "GNEWS_API_KEY is not configured.");
        }

        String searchQuery = buildQuery(category, city, rawQuery);
        String cacheKey = city.toLowerCase() + "|" + category + "|" + searchQuery.toLowerCase() + "|" + limit;
        CacheEntry cached = cache.get(cacheKey);
        if (cached != null && cached.expiresAt().isAfter(Instant.now())) {
            return cached.payload();
        }

        try {
            URI uri = UriComponentsBuilder.fromUriString(baseUrl + "/search")
                .queryParam("q", searchQuery)
                .queryParam("lang", "en")
                .queryParam("country", "in")
                .queryParam("max", limit)
                .queryParam("apikey", apiKey)
                .build()
                .encode()
                .toUri();

            @SuppressWarnings("unchecked")
            Map<String, Object> raw;
            synchronized (rateLock) {
                long elapsed = System.currentTimeMillis() - lastRequestEpochMs;
                if (elapsed < 1150L) {
                    Thread.sleep(1150L - elapsed);
                }
                lastRequestEpochMs = System.currentTimeMillis();
                raw = restTemplate.getForObject(uri, Map.class);
            }
            if (raw == null || !(raw.get("articles") instanceof List<?> rawArticles)) {
                return emptyResponse(true, category, city, "No news payload received from GNews.");
            }

            List<Map<String, Object>> normalized = new ArrayList<>();
            for (Object item : rawArticles) {
                if (!(item instanceof Map<?, ?> a)) continue;
                String title = str(a.get("title"));
                String description = str(a.get("description"));
                String articleUrl = str(a.get("url"));
                String image = str(a.get("image"));
                String publishedAt = str(a.get("publishedAt"));
                String sourceName = "News Desk";
                String sourceUrl = "";
                if (a.get("source") instanceof Map<?, ?> src) {
                    sourceName = str(src.get("name"));
                    sourceUrl = str(src.get("url"));
                }

                String inferredCategory = category.equals("ALL") ? classifyArticle(title + " " + description) : category;
                String locationHint = extractLocationHint(title + " " + description, city);
                String accidentType = classifyAccidentType(title + " " + description);

                Map<String, Object> mapped = new LinkedHashMap<>();
                mapped.put("id", str(a.get("id")).isBlank() ? Integer.toHexString(articleUrl.hashCode()) : str(a.get("id")));
                mapped.put("title", title);
                mapped.put("description", description);
                mapped.put("url", articleUrl);
                mapped.put("image", image);
                mapped.put("publishedAt", publishedAt);
                mapped.put("sourceName", sourceName);
                mapped.put("sourceUrl", sourceUrl);
                mapped.put("category", inferredCategory);
                mapped.put("locationHint", locationHint);
                mapped.put("accidentCategory", accidentType);
                normalized.add(mapped);
            }

            Map<String, Object> result = new LinkedHashMap<>();
            result.put("configured", true);
            result.put("liveSource", true);
            result.put("category", category);
            result.put("city", city);
            result.put("query", searchQuery);
            result.put("totalArticles", normalized.size());
            result.put("articles", normalized);
            result.put("fetchedAt", Instant.now().toString());
            result.put("errorMessage", null);

            cache.put(cacheKey, new CacheEntry(result, Instant.now().plusSeconds(600)));
            return result;
        } catch (Exception ex) {
            return emptyResponse(true, category, city, "Unable to load live GNews articles: " + ex.getMessage());
        }
    }

    private String buildQuery(String category, String city, String rawQuery) {
        if (rawQuery != null && !rawQuery.isBlank()) {
            return city + " AND (" + rawQuery.trim() + ")";
        }
        return switch (category) {
            case "ROAD_ACCIDENTS" -> city + " AND (accident OR crash OR collision)";
            case "ROAD_INFRASTRUCTURE" -> city + " AND (road OR highway OR flyover OR underpass)";
            case "ROAD_CONSTRUCTION" -> city + " AND (construction OR underpass OR flyover OR expressway)";
            case "ROAD_REPAIRS" -> city + " AND (repair OR pothole OR resurfacing)";
            case "TRAFFIC_ALERTS" -> city + " AND (traffic OR jam OR diversion)";
            case "ROAD_SAFETY" -> city + " AND (safety OR traffic OR helmet)";
            default -> city + " AND (road OR traffic OR accident)";
        };
    }

    private String classifyArticle(String text) {
        String t = text.toLowerCase();
        if (t.contains("accident") || t.contains("crash") || t.contains("collision") || t.contains("killed") || t.contains("injured")) {
            return "ROAD_ACCIDENTS";
        }
        if (t.contains("construction") || t.contains("underpass") || t.contains("flyover") || t.contains("expressway")) {
            return "ROAD_CONSTRUCTION";
        }
        if (t.contains("repair") || t.contains("pothole") || t.contains("resurfacing") || t.contains("waterlogging")) {
            return "ROAD_REPAIRS";
        }
        if (t.contains("traffic") || t.contains("diversion") || t.contains("jam") || t.contains("congestion")) {
            return "TRAFFIC_ALERTS";
        }
        if (t.contains("safety") || t.contains("challan") || t.contains("helmet") || t.contains("speed")) {
            return "ROAD_SAFETY";
        }
        return "ROAD_INFRASTRUCTURE";
    }

    private String classifyAccidentType(String text) {
        String t = text.toLowerCase();
        if (t.contains("highway") || t.contains("expressway") || t.contains("shaheed path")) return "Highway / Corridor Incident";
        if (t.contains("two-wheeler") || t.contains("bike") || t.contains("scooter")) return "Two-Wheeler Collision";
        if (t.contains("truck") || t.contains("bus") || t.contains("dumper")) return "Heavy Vehicle Collision";
        if (t.contains("pedestrian") || t.contains("crossing")) return "Pedestrian / Crossing Incident";
        if (t.contains("accident") || t.contains("crash") || t.contains("collision")) return "Road Traffic Collision";
        return "Road Incident Update";
    }

    private String extractLocationHint(String text, String city) {
        String lower = text.toLowerCase();
        for (String loc : LUCKNOW_LOCALITIES) {
            if (lower.contains(loc.toLowerCase())) {
                return loc + ", " + city;
            }
        }
        return city + ", Uttar Pradesh";
    }

    private Map<String, Object> emptyResponse(boolean configured, String category, String city, String errorMessage) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("configured", configured);
        result.put("liveSource", true);
        result.put("category", category);
        result.put("city", city);
        result.put("totalArticles", 0);
        result.put("articles", List.of());
        result.put("fetchedAt", Instant.now().toString());
        result.put("errorMessage", errorMessage);
        return result;
    }

    private static String str(Object o) {
        return o == null ? "" : String.valueOf(o);
    }
}
