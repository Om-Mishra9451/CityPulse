package in.citypulse;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class CityPulseApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String loginAs(String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
            .andExpect(status().isOk())
            .andReturn();
        JsonNode node = objectMapper.readTree(res.getResponse().getContentAsString());
        return node.get("token").asText();
    }

    @Test
    void fullCivicLifecycleAndRbacEnforcement() throws Exception {
        // 1. Register a new citizen
        MvcResult regRes = mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "fullName": "Rohan Mehra",
                      "email": "rohan.mehra@example.in",
                      "phoneNumber": "+919810012345",
                      "password": "StrongPassword123"
                    }
                    """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.user.role").value("CITIZEN"))
            .andReturn();
        String citizenToken = objectMapper.readTree(regRes.getResponse().getContentAsString()).get("token").asText();

        // 2. Citizen creates a pothole issue near IFFCO Chowk Metro
        MvcResult createRes = mockMvc.perform(post("/api/v1/issues")
                .header("Authorization", "Bearer " + citizenToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "title": "Deep pothole outside IFFCO Chowk Gate 1",
                      "description": "Large pothole near pedestrian crossing causing traffic bottlenecks.",
                      "category": "POTHOLE",
                      "aiSuggestedCategory": "POTHOLE",
                      "severity": "HIGH",
                      "latitude": 28.4724,
                      "longitude": 77.0722,
                      "addressText": "IFFCO Chowk Metro Gate 1, Gurugram",
                      "citizensAffectedEstimate": 350
                    }
                    """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.isDemoData").value(false))
            .andExpect(jsonPath("$.priorityBreakdown.totalScore").isNumber())
            .andReturn();

        JsonNode created = objectMapper.readTree(createRes.getResponse().getContentAsString());
        long issueId = created.get("id").asLong();
        assertThat(created.get("reporterDisplayLabel").asText()).startsWith("Citizen Sensor #");

        // 3. Citizen MUST NOT be allowed to assign workers or directly mark RESOLVED
        mockMvc.perform(post("/api/v1/issues/" + issueId + "/assign")
                .header("Authorization", "Bearer " + citizenToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"departmentId\":1}"))
            .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/issues/" + issueId + "/status")
                .header("Authorization", "Bearer " + citizenToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"RESOLVED\"}"))
            .andExpect(status().isForbidden());

        // 4. Authority assigns department and field worker
        String authorityToken = loginAs("authority@citypulse.demo", "CityPulse@2026");
        MvcResult workersRes = mockMvc.perform(get("/api/v1/admin/workers")
                .header("Authorization", "Bearer " + authorityToken))
            .andExpect(status().isOk())
            .andReturn();
        long workerId = objectMapper.readTree(workersRes.getResponse().getContentAsString()).get(0).get("id").asLong();

        mockMvc.perform(post("/api/v1/issues/" + issueId + "/assign")
                .header("Authorization", "Bearer " + authorityToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"departmentId\":1,\"fieldWorkerId\":" + workerId + ",\"notes\":\"Urgent repair\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("ASSIGNED"));

        // 5. Field worker transitions to IN_PROGRESS -> RESOLUTION_SUBMITTED (enters CITIZEN_VERIFICATION)
        String workerToken = loginAs("worker@citypulse.demo", "CityPulse@2026");
        mockMvc.perform(patch("/api/v1/issues/" + issueId + "/status")
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"IN_PROGRESS\",\"remarks\":\"Crew on site\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        mockMvc.perform(patch("/api/v1/issues/" + issueId + "/status")
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"RESOLUTION_SUBMITTED\",\"remarks\":\"Asphalt patched and compacted\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CITIZEN_VERIFICATION"));

        // 6. Citizen disputes once -> REOPENED, then after re-submission confirms -> RESOLVED
        mockMvc.perform(post("/api/v1/issues/" + issueId + "/verify")
                .header("Authorization", "Bearer " + citizenToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"confirmedResolved\":false,\"feedback\":\"Edge still crumbling\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("REOPENED"))
            .andExpect(jsonPath("$.reopenCount").value(1));

        mockMvc.perform(patch("/api/v1/issues/" + issueId + "/status")
                .header("Authorization", "Bearer " + workerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"RESOLUTION_SUBMITTED\",\"remarks\":\"Re-compacted full edge\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CITIZEN_VERIFICATION"));

        mockMvc.perform(post("/api/v1/issues/" + issueId + "/verify")
                .header("Authorization", "Bearer " + citizenToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"confirmedResolved\":true,\"feedback\":\"Clean repair verified\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("RESOLVED"));

        // 7. Image upload with perceptual hash + duplicate check endpoint
        byte[] pngHeader = new byte[] {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00};
        org.springframework.mock.web.MockMultipartFile photo = new org.springframework.mock.web.MockMultipartFile(
            "file", "pothole.png", "image/png", pngHeader
        );
        mockMvc.perform(multipart("/api/v1/issues/" + issueId + "/images")
                .file(photo)
                .param("stage", "REPORT")
                .param("perceptualHash", "8e4c2a1f9b7d3c50")
                .header("Authorization", "Bearer " + citizenToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.stage").value("REPORT"));

        mockMvc.perform(post("/api/v1/issues/duplicates/check")
                .header("Authorization", "Bearer " + citizenToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "latitude": 28.4724,
                      "longitude": 77.0722,
                      "category": "POTHOLE",
                      "description": "Large pothole near pedestrian crossing",
                      "perceptualHash": "8e4c2a1f9b7d3c50"
                    }
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$").isArray());

        // 8. Citizen edit & withdraw/delete own early-stage issue + RBAC enforcement
        MvcResult draftRes = mockMvc.perform(post("/api/v1/issues")
                .header("Authorization", "Bearer " + citizenToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "title": "Streetlight out near Sector 29 park",
                      "description": "Pole light flickering near main walkway.",
                      "category": "STREETLIGHT",
                      "severity": "MEDIUM",
                      "latitude": 28.4685,
                      "longitude": 77.0645,
                      "addressText": "Sector 29 Park Gate, Gurugram",
                      "citizensAffectedEstimate": 80
                    }
                    """))
            .andExpect(status().isCreated())
            .andReturn();
        long draftId = objectMapper.readTree(draftRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(put("/api/v1/issues/" + draftId)
                .header("Authorization", "Bearer " + citizenToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "title": "Two streetlights out near Sector 29 park",
                      "description": "Both pole lights completely dark near main walkway.",
                      "category": "STREETLIGHT",
                      "severity": "HIGH",
                      "addressText": "Sector 29 Park North Gate, Gurugram",
                      "citizensAffectedEstimate": 140
                    }
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.title").value("Two streetlights out near Sector 29 park"))
            .andExpect(jsonPath("$.severity").value("HIGH"));

        // Citizen cannot edit already-resolved issue
        mockMvc.perform(put("/api/v1/issues/" + issueId)
                .header("Authorization", "Bearer " + citizenToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "title": "Tampered title",
                      "description": "Should be rejected after resolution.",
                      "category": "POTHOLE",
                      "severity": "LOW",
                      "addressText": "Anywhere",
                      "citizensAffectedEstimate": 10
                    }
                    """))
            .andExpect(status().isForbidden());

        // Citizen withdraws their own un-assigned report
        mockMvc.perform(delete("/api/v1/issues/" + draftId)
                .header("Authorization", "Bearer " + citizenToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.deleted").value(true));

        // 9. Super Admin CRUD for Department & Zone
        String adminToken = loginAs("admin@citypulse.demo", "CityPulse@2026");
        MvcResult deptRes = mockMvc.perform(post("/api/v1/admin/departments")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "code": "MCG-PARKS",
                      "name": "Horticulture & Parks",
                      "contactEmail": "parks@citypulse.demo",
                      "slaHours": 36
                    }
                    """))
            .andExpect(status().isOk())
            .andReturn();
        long deptId = objectMapper.readTree(deptRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(put("/api/v1/admin/departments/" + deptId)
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "name": "Horticulture & Urban Parks",
                      "contactEmail": "parks.mcg@citypulse.demo",
                      "slaHours": 24,
                      "isActive": true
                    }
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Horticulture & Urban Parks"));

        mockMvc.perform(delete("/api/v1/admin/departments/" + deptId)
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.deleted").value(true));

        MvcResult zoneRes = mockMvc.perform(post("/api/v1/admin/zones")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "cityName": "Gurugram",
                      "stateName": "Haryana",
                      "zoneCode": "GGN-Z99",
                      "name": "Test Sector 99",
                      "centerLat": 28.45,
                      "centerLng": 77.01,
                      "populationEstimate": 50000
                    }
                    """))
            .andExpect(status().isOk())
            .andReturn();
        long zoneId = objectMapper.readTree(zoneRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(put("/api/v1/admin/zones/" + zoneId)
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "cityName": "Gurugram",
                      "stateName": "Haryana",
                      "name": "Updated Sector 99",
                      "centerLat": 28.451,
                      "centerLng": 77.012,
                      "populationEstimate": 60000
                    }
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("Updated Sector 99"));

        mockMvc.perform(delete("/api/v1/admin/zones/" + zoneId)
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.deleted").value(true));

        // 10. Analytics endpoint works
        mockMvc.perform(get("/api/v1/analytics/summary"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalIssues").isNumber())
            .andExpect(jsonPath("$.aiWeeklyReport.isVerifiedFact").value(false));

        // 11. Lucknow Road Safety endpoints (Hospitals + Accident Blackspots)
        mockMvc.perform(get("/api/v1/safety/hospitals?lat=26.8489&lng=80.9425"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.city").value("Lucknow"))
            .andExpect(jsonPath("$.hospitals").isArray())
            .andExpect(jsonPath("$.hospitals[0].distanceKm").isNumber());

        mockMvc.perform(get("/api/v1/safety/blackspots"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.city").value("Lucknow"))
            .andExpect(jsonPath("$.isOfficialCertification").value(false))
            .andExpect(jsonPath("$.blackspots").isArray());

        // 12. Lucknow Pothole Monitoring Map API (list demo, create non-demo, filter, status update, delete)
        mockMvc.perform(get("/api/v1/potholes"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$").isArray())
            .andExpect(jsonPath("$[0].district").value("Lucknow"))
            .andExpect(jsonPath("$[0].isDemo").value(true));

        String createdPotholeJson = mockMvc.perform(post("/api/v1/potholes")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "title": "Integration test pothole near Hazratganj",
                      "roadName": "Mahatma Gandhi Marg",
                      "locality": "Hazratganj",
                      "latitude": 26.8495,
                      "longitude": 80.9468,
                      "severity": "HIGH",
                      "description": "Reported by automated integration test"
                    }
                    """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.isDemo").value(false))
            .andExpect(jsonPath("$.status").value("Pending"))
            .andReturn().getResponse().getContentAsString();

        Long potholeId = objectMapper.readTree(createdPotholeJson).get("id").asLong();

        mockMvc.perform(get("/api/v1/potholes?locality=Hazratganj&severity=HIGH&search=Mahatma"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].id").value(potholeId));

        mockMvc.perform(patch("/api/v1/potholes/" + potholeId + "/status")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\": \"Resolved\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("Resolved"));

        mockMvc.perform(delete("/api/v1/potholes/" + potholeId)
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.deleted").value(true));
    }
}
