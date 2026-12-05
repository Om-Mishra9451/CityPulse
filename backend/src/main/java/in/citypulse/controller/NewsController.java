package in.citypulse.controller;

import in.citypulse.service.NewsService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/news")
public class NewsController {
    private final NewsService newsService;

    public NewsController(NewsService newsService) {
        this.newsService = newsService;
    }

    @GetMapping
    public Map<String, Object> getNews(
        @RequestParam(defaultValue = "ALL") String category,
        @RequestParam(defaultValue = "Lucknow") String city,
        @RequestParam(required = false) String q,
        @RequestParam(defaultValue = "9") int max
    ) {
        return newsService.fetchRoadNews(category, city, q, max);
    }
}
