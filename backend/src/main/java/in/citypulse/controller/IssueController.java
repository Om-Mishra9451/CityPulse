package in.citypulse.controller;

import in.citypulse.domain.enums.ImageStage;
import in.citypulse.domain.enums.IssueCategory;
import in.citypulse.domain.enums.IssueStatus;
import in.citypulse.domain.enums.SeverityLevel;
import in.citypulse.dto.ApiDtos.*;
import in.citypulse.security.AuthenticatedUser;
import in.citypulse.service.AiIntegrationService;
import in.citypulse.service.IssueService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/issues")
public class IssueController {
    private final IssueService issueService;
    private final AiIntegrationService aiIntegrationService;

    public IssueController(IssueService issueService, AiIntegrationService aiIntegrationService) {
        this.issueService = issueService;
        this.aiIntegrationService = aiIntegrationService;
    }

    @GetMapping
    public List<IssueDto> listIssues(
        @RequestParam(required = false) IssueCategory category,
        @RequestParam(required = false) SeverityLevel severity,
        @RequestParam(required = false) IssueStatus status,
        @RequestParam(required = false) Long zoneId,
        @RequestParam(required = false) Long departmentId,
        @RequestParam(required = false) String search
    ) {
        return issueService.listIssues(category, severity, status, zoneId, departmentId, search);
    }

    @GetMapping("/{id}")
    public IssueDto getIssue(@PathVariable Long id) {
        return issueService.getIssue(id);
    }

    @GetMapping("/my")
    public List<IssueDto> myReports(@AuthenticationPrincipal AuthenticatedUser user) {
        return issueService.listMyReports(user.userId());
    }

    @GetMapping("/worker/assigned")
    @PreAuthorize("hasAnyRole('FIELD_WORKER','MUNICIPAL_AUTHORITY','SUPER_ADMIN')")
    public List<IssueDto> workerAssigned(@AuthenticationPrincipal AuthenticatedUser user) {
        return issueService.listWorkerAssignments(user.userId());
    }

    @PostMapping
    public ResponseEntity<IssueDto> createIssue(
        @Valid @RequestBody CreateIssueRequest req,
        @AuthenticationPrincipal AuthenticatedUser user
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(issueService.createIssue(req, user));
    }

    @PutMapping("/{id}")
    public IssueDto updateIssue(
        @PathVariable Long id,
        @Valid @RequestBody UpdateIssueRequest req,
        @AuthenticationPrincipal AuthenticatedUser user
    ) {
        return issueService.updateIssue(id, req, user);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, Object>> deleteIssue(
        @PathVariable Long id,
        @AuthenticationPrincipal AuthenticatedUser user
    ) {
        issueService.deleteIssue(id, user);
        return ResponseEntity.ok(Map.of("deleted", true, "id", id));
    }

    @PostMapping("/ai/scan")
    public Map<String, Object> scanImage(
        @RequestParam("file") MultipartFile file,
        @RequestParam(value = "hint", required = false, defaultValue = "") String hint
    ) {
        return aiIntegrationService.analyzeImage(file, hint);
    }

    @PostMapping("/duplicates/check")
    public List<DuplicateCandidateDto> checkDuplicates(@Valid @RequestBody DuplicateCheckQuery query) {
        return aiIntegrationService.findDuplicates(query);
    }

    @PostMapping("/{id}/support")
    public IssueDto supportIssue(
        @PathVariable Long id,
        @RequestBody(required = false) SupportRequest req,
        @AuthenticationPrincipal AuthenticatedUser user
    ) {
        return issueService.supportIssue(id, req, user);
    }

    @PostMapping("/{id}/assign")
    @PreAuthorize("hasAnyRole('MUNICIPAL_AUTHORITY','SUPER_ADMIN')")
    public IssueDto assignIssue(
        @PathVariable Long id,
        @Valid @RequestBody AssignIssueRequest req,
        @AuthenticationPrincipal AuthenticatedUser user
    ) {
        return issueService.assignIssue(id, req, user);
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('MUNICIPAL_AUTHORITY','FIELD_WORKER','SUPER_ADMIN')")
    public IssueDto updateStatus(
        @PathVariable Long id,
        @Valid @RequestBody UpdateStatusRequest req,
        @AuthenticationPrincipal AuthenticatedUser user
    ) {
        return issueService.updateStatus(id, req, user);
    }

    @PostMapping("/{id}/verify")
    public IssueDto verifyResolution(
        @PathVariable Long id,
        @Valid @RequestBody VerifyResolutionRequest req,
        @AuthenticationPrincipal AuthenticatedUser user
    ) {
        return issueService.verifyResolution(id, req, user);
    }

    @PatchMapping("/{id}/classification")
    @PreAuthorize("hasAnyRole('MUNICIPAL_AUTHORITY','SUPER_ADMIN')")
    public IssueDto correctClassification(
        @PathVariable Long id,
        @Valid @RequestBody CorrectCategoryRequest req,
        @AuthenticationPrincipal AuthenticatedUser user
    ) {
        return issueService.correctClassification(id, req, user);
    }

    @PostMapping("/{id}/images")
    public ImageDto uploadImage(
        @PathVariable Long id,
        @RequestParam("stage") ImageStage stage,
        @RequestParam("file") MultipartFile file,
        @RequestParam(value = "perceptualHash", required = false) String perceptualHash,
        @AuthenticationPrincipal AuthenticatedUser user
    ) {
        return issueService.uploadIssueImage(id, stage, file, perceptualHash, user);
    }
}
