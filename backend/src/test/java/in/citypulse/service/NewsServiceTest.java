package in.citypulse.service;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class NewsServiceTest {

    @Test
    void fetchRoadNewsParsesGNewsArticlesAndExtractsLucknowLocation() {
        RestTemplate restTemplate = new RestTemplate();
        MockRestServiceServer server = MockRestServiceServer.createServer(restTemplate);

        server.expect(requestTo(containsString("https://gnews.io/api/v4/search")))
            .andExpect(method(HttpMethod.GET))
            .andRespond(withSuccess("""
                {
                  "totalArticles": 1,
                  "articles": [
                    {
                      "id": "abc123",
                      "title": "Lucknow: Traffic diversion near Shaheed Path after truck collision",
                      "description": "Commuters faced delays near Shaheed Path and Gomti Nagar.",
                      "url": "https://example.in/news/1",
                      "image": "https://example.in/img/1.jpg",
                      "publishedAt": "2026-12-04T10:00:00Z",
                      "source": { "name": "Hindustan Times", "url": "https://www.hindustantimes.com" }
                    }
                  ]
                }
                """, MediaType.APPLICATION_JSON));

        NewsService service = new NewsService("test-key", "https://gnews.io/api/v4", restTemplate);
        Map<String, Object> res = service.fetchRoadNews("ROAD_ACCIDENTS", "Lucknow", null, 6);

        server.verify();
        assertThat(res.get("configured")).isEqualTo(true);
        assertThat(res.get("totalArticles")).isEqualTo(1);
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> articles = (List<Map<String, Object>>) res.get("articles");
        assertThat(articles.get(0).get("locationHint")).isEqualTo("Shaheed Path, Lucknow");
        assertThat(articles.get(0).get("sourceName")).isEqualTo("Hindustan Times");
    }

    @Test
    void returnsEmptyStateWithoutFakeDataWhenApiKeyMissing() {
        NewsService service = new NewsService("", "https://gnews.io/api/v4", new RestTemplate());
        Map<String, Object> res = service.fetchRoadNews("ROAD_ACCIDENTS", "Lucknow", null, 6);

        assertThat(res.get("configured")).isEqualTo(false);
        assertThat(res.get("totalArticles")).isEqualTo(0);
        assertThat((List<?>) res.get("articles")).isEmpty();
    }
}
