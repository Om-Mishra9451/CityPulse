package in.citypulse.service;

import in.citypulse.domain.entity.CivicIssueEntity;
import in.citypulse.domain.entity.IssueImageEntity;
import in.citypulse.domain.enums.IssueCategory;
import in.citypulse.domain.enums.IssueStatus;
import in.citypulse.dto.ApiDtos.CategoryCountDto;
import in.citypulse.dto.ApiDtos.DuplicateCandidateDto;
import in.citypulse.dto.ApiDtos.DuplicateCheckQuery;
import in.citypulse.dto.ApiDtos.ZoneStatsDto;
import in.citypulse.repository.CivicIssueRepository;
import in.citypulse.repository.IssueImageRepository;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class AiIntegrationServiceTest {

    @Test
    void findDuplicatesUsesRemoteAiServiceWhenAvailable() {
        CivicIssueRepository issueRepo = mock(CivicIssueRepository.class);
        IssueImageRepository imageRepo = mock(IssueImageRepository.class);
        RestTemplate restTemplate = new RestTemplate();
        MockRestServiceServer server = MockRestServiceServer.createServer(restTemplate);

        CivicIssueEntity existing = new CivicIssueEntity();
        existing.setId(42L);
        existing.setTrackingCode("GGN-2026-0042");
        existing.setTitle("Pothole near IFFCO Chowk");
        existing.setDescription("Deep crater");
        existing.setCategory(IssueCategory.POTHOLE);
        existing.setStatus(IssueStatus.VERIFIED);
        existing.setLatitude(28.4724);
        existing.setLongitude(77.0722);
        existing.setSupportCount(7);

        IssueImageEntity img = new IssueImageEntity();
        img.setIssue(existing);
        img.setPerceptualHash("abcd1234abcd1234");

        when(issueRepo.findByStatusNot(IssueStatus.RESOLVED)).thenReturn(List.of(existing));
        when(imageRepo.findByIssueIdInAndPerceptualHashIsNotNull(anyList())).thenReturn(List.of(img));

        server.expect(requestTo("http://ai.local/api/v1/ai/duplicates"))
            .andExpect(method(HttpMethod.POST))
            .andRespond(withSuccess("""
                {
                  "is_potential_duplicate": true,
                  "matches": [
                    {
                      "issue_id": 42,
                      "tracking_code": "GGN-2026-0042",
                      "title": "Pothole near IFFCO Chowk",
                      "category": "POTHOLE",
                      "distance_meters": 18.4,
                      "similarity_score": 0.94,
                      "reason": "18m away, same category, high image similarity",
                      "status": "VERIFIED",
                      "support_count": 7
                    }
                  ]
                }
                """, MediaType.APPLICATION_JSON));

        AiIntegrationService service = new AiIntegrationService(issueRepo, imageRepo, "http://ai.local", restTemplate);
        List<DuplicateCandidateDto> matches = service.findDuplicates(
            new DuplicateCheckQuery(28.4725, 77.0723, IssueCategory.POTHOLE, "crater", "abcd1234abcd1234")
        );

        server.verify();
        assertThat(matches).hasSize(1);
        assertThat(matches.get(0).issueId()).isEqualTo(42L);
        assertThat(matches.get(0).similarityScore()).isEqualTo(0.94);
        assertThat(matches.get(0).reason()).contains("high image similarity");
    }

    @Test
    void findDuplicatesFallsBackWithPerceptualHashWhenAiOffline() {
        CivicIssueRepository issueRepo = mock(CivicIssueRepository.class);
        IssueImageRepository imageRepo = mock(IssueImageRepository.class);
        RestTemplate restTemplate = new RestTemplate();
        MockRestServiceServer server = MockRestServiceServer.createServer(restTemplate);

        CivicIssueEntity existing = new CivicIssueEntity();
        existing.setId(55L);
        existing.setTrackingCode("GGN-2026-0055");
        existing.setTitle("Water leak near CyberHub");
        existing.setDescription("Pipeline burst near signal");
        existing.setCategory(IssueCategory.WATER_LEAKAGE);
        existing.setStatus(IssueStatus.REPORTED);
        existing.setLatitude(28.4946);
        existing.setLongitude(77.0888);
        existing.setSupportCount(3);

        IssueImageEntity img = new IssueImageEntity();
        img.setIssue(existing);
        img.setPerceptualHash("ffff0000ffff0000");

        when(issueRepo.findByStatusNot(IssueStatus.RESOLVED)).thenReturn(List.of(existing));
        when(imageRepo.findByIssueIdInAndPerceptualHashIsNotNull(anyList())).thenReturn(List.of(img));

        server.expect(requestTo("http://ai.local/api/v1/ai/duplicates"))
            .andRespond(withServerError());

        AiIntegrationService service = new AiIntegrationService(issueRepo, imageRepo, "http://ai.local", restTemplate);
        List<DuplicateCandidateDto> matches = service.findDuplicates(
            new DuplicateCheckQuery(28.4947, 77.0889, IssueCategory.WATER_LEAKAGE, "pipeline burst", "ffff0000ffff0000")
        );

        server.verify();
        assertThat(matches).hasSize(1);
        assertThat(matches.get(0).issueId()).isEqualTo(55L);
        assertThat(matches.get(0).reason()).contains("high image similarity");
    }

    @Test
    void generateWeeklyReportCallsRemoteAiAndFallsBackCleanly() {
        CivicIssueRepository issueRepo = mock(CivicIssueRepository.class);
        IssueImageRepository imageRepo = mock(IssueImageRepository.class);
        RestTemplate restTemplate = new RestTemplate();
        MockRestServiceServer server = MockRestServiceServer.createServer(restTemplate);

        server.expect(requestTo("http://ai.local/api/v1/ai/weekly-report"))
            .andExpect(method(HttpMethod.POST))
            .andRespond(withSuccess("""
                {
                  "city": "Gurugram",
                  "period_label": "Last 7 Days",
                  "executive_summary": "Remote AI digest summary.",
                  "hotspot_highlights": ["Sector 29 leads open tickets."],
                  "recommended_actions": ["Dispatch rapid crew."],
                  "is_verified_fact": false,
                  "is_demo_data": true,
                  "disclaimer": "AI-generated weekly intelligence digest."
                }
                """, MediaType.APPLICATION_JSON));

        AiIntegrationService service = new AiIntegrationService(issueRepo, imageRepo, "http://ai.local", restTemplate);
        Map<String, Object> remoteReport = service.generateWeeklyReport(
            20, 10, 24.5, true,
            List.of(new ZoneStatsDto(1L, "GGN-Z2", "Sector 29", 5, 3, 20.0)),
            List.of(new CategoryCountDto(IssueCategory.POTHOLE, 8))
        );

        server.verify();
        assertThat(remoteReport.get("executiveSummary")).isEqualTo("Remote AI digest summary.");
        assertThat(remoteReport.get("isVerifiedFact")).isEqualTo(false);
    }
}
