package in.citypulse.service;

import in.citypulse.domain.entity.*;
import in.citypulse.domain.enums.*;
import in.citypulse.dto.ApiDtos.*;
import in.citypulse.repository.*;
import in.citypulse.security.AuthenticatedUser;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class IssueService {
    private final CivicIssueRepository issueRepository;
    private final UserRepository userRepository;
    private final CityZoneRepository zoneRepository;
    private final DepartmentRepository departmentRepository;
    private final IssueImageRepository imageRepository;
    private final IssueSupportRepository supportRepository;
    private final IssueAssignmentRepository assignmentRepository;
    private final IssueStatusHistoryRepository historyRepository;
    private final IssueVerificationRepository verificationRepository;
    private final AiAnalysisResultRepository aiResultRepository;
    private final NotificationRepository notificationRepository;
    private final PriorityEngineService priorityEngineService;
    private final StorageService storageService;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;

    public IssueService(
        CivicIssueRepository issueRepository,
        UserRepository userRepository,
        CityZoneRepository zoneRepository,
        DepartmentRepository departmentRepository,
        IssueImageRepository imageRepository,
        IssueSupportRepository supportRepository,
        IssueAssignmentRepository assignmentRepository,
        IssueStatusHistoryRepository historyRepository,
        IssueVerificationRepository verificationRepository,
        AiAnalysisResultRepository aiResultRepository,
        NotificationRepository notificationRepository,
        PriorityEngineService priorityEngineService,
        StorageService storageService,
        NotificationService notificationService,
        AuditLogService auditLogService
    ) {
        this.issueRepository = issueRepository;
        this.userRepository = userRepository;
        this.zoneRepository = zoneRepository;
        this.departmentRepository = departmentRepository;
        this.imageRepository = imageRepository;
        this.supportRepository = supportRepository;
        this.assignmentRepository = assignmentRepository;
        this.historyRepository = historyRepository;
        this.verificationRepository = verificationRepository;
        this.aiResultRepository = aiResultRepository;
        this.notificationRepository = notificationRepository;
        this.priorityEngineService = priorityEngineService;
        this.storageService = storageService;
        this.notificationService = notificationService;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public List<IssueDto> listIssues(
        IssueCategory category,
        SeverityLevel severity,
        IssueStatus status,
        Long zoneId,
        Long departmentId,
        String search
    ) {
        return issueRepository.findAllByOrderByPriorityScoreDescCreatedAtDesc().stream()
            .filter(i -> category == null || i.getCategory() == category)
            .filter(i -> severity == null || i.getSeverity() == severity)
            .filter(i -> status == null || i.getStatus() == status)
            .filter(i -> zoneId == null || (i.getZone() != null && zoneId.equals(i.getZone().getId())))
            .filter(i -> departmentId == null || (i.getDepartment() != null && departmentId.equals(i.getDepartment().getId())))
            .filter(i -> {
                if (search == null || search.isBlank()) return true;
                String q = search.toLowerCase();
                return i.getTitle().toLowerCase().contains(q)
                    || i.getTrackingCode().toLowerCase().contains(q)
                    || (i.getAddressText() != null && i.getAddressText().toLowerCase().contains(q));
            })
            .map(this::toDto)
            .toList();
    }

    @Transactional(readOnly = true)
    public IssueDto getIssue(Long id) {
        CivicIssueEntity issue = issueRepository.findById(id)
            .orElseThrow(() -> new NoSuchElementException("Issue not found: " + id));
        return toDto(issue);
    }

    @Transactional(readOnly = true)
    public List<IssueDto> listMyReports(Long userId) {
        return issueRepository.findByReporterIdOrderByCreatedAtDesc(userId).stream()
            .map(this::toDto)
            .toList();
    }

    @Transactional(readOnly = true)
    public List<IssueDto> listWorkerAssignments(Long workerId) {
        List<IssueAssignmentEntity> assignments = assignmentRepository
            .findByFieldWorkerIdAndStatusOrderByAssignedAtDesc(workerId, "ACTIVE");
        return assignments.stream().map(a -> toDto(a.getIssue())).toList();
    }

    @Transactional
    public IssueDto createIssue(CreateIssueRequest req, AuthenticatedUser authUser) {
        UserEntity reporter = userRepository.findById(authUser.userId())
            .orElseThrow(() -> new NoSuchElementException("Reporter not found"));

        CivicIssueEntity issue = new CivicIssueEntity();
        issue.setTrackingCode(generateTrackingCode());
        issue.setReporter(reporter);
        issue.setTitle(req.title().trim());
        issue.setDescription(req.description().trim());
        issue.setCategory(req.category());
        issue.setAiSuggestedCategory(req.aiSuggestedCategory());
        issue.setSeverity(req.severity());
        issue.setLatitude(req.latitude());
        issue.setLongitude(req.longitude());
        issue.setAddressText(req.addressText());
        issue.setCitizensAffectedEstimate(req.citizensAffectedEstimate() != null ? req.citizensAffectedEstimate() : 25);
        issue.setStatus(req.aiSuggestedCategory() != null ? IssueStatus.AI_ANALYZED : IssueStatus.REPORTED);
        issue.setZone(findNearestZone(req.latitude(), req.longitude()));
        issue.setIsDemoData(false);
        issue.setSupportCount(1);
        priorityEngineService.applyPriority(issue);

        CivicIssueEntity saved = issueRepository.save(issue);

        if (req.aiSuggestedCategory() != null) {
            AiAnalysisResultEntity ai = new AiAnalysisResultEntity();
            ai.setIssue(saved);
            ai.setModelVersion("citypulse-cv-v1");
            ai.setPredictedCategory(req.aiSuggestedCategory());
            ai.setPredictedSeverity(req.severity());
            ai.setConfidenceScore(req.aiConfidenceScore() != null ? req.aiConfidenceScore() : 0.75);
            ai.setGeneratedDescription(req.aiGeneratedDescription() != null ? req.aiGeneratedDescription() : req.description());
            ai.setIsVerifiedFact(false);
            ai.setCitizenAccepted(req.aiSuggestedCategory() == req.category());
            aiResultRepository.save(ai);
        }

        recordHistory(saved, reporter, null, IssueStatus.REPORTED, "Citizen submitted civic issue report.");
        if (saved.getStatus() == IssueStatus.AI_ANALYZED) {
            recordHistory(saved, reporter, IssueStatus.REPORTED, IssueStatus.AI_ANALYZED,
                "AI recommendation reviewed by citizen (unverified advisory output).");
        }

        notificationService.notifyUser(
            reporter,
            saved,
            NotificationType.REPORT_SUBMITTED,
            "Report Logged: " + saved.getTrackingCode(),
            "Your report \"" + saved.getTitle() + "\" has been logged with priority " + saved.getPriorityLevel() + "."
        );
        userRepository.findByRoleName(RoleName.MUNICIPAL_AUTHORITY).forEach(authority ->
            notificationService.notifyUser(
                authority,
                saved,
                NotificationType.REPORT_SUBMITTED,
                "New Civic Issue: " + saved.getTrackingCode(),
                saved.getPriorityLevel() + " priority " + saved.getCategory() + " reported near " +
                    (saved.getZone() != null ? saved.getZone().getName() : "Gurugram") + "."
            )
        );
        auditLogService.record(reporter, "ISSUE_CREATED", "CIVIC_ISSUE", saved.getId().toString(),
            "{\"trackingCode\":\"" + saved.getTrackingCode() + "\",\"category\":\"" + saved.getCategory() + "\"}");
        notificationService.broadcastIssueUpdate(saved.getId(), saved.getStatus().name());
        if (saved.getSeverity() == SeverityLevel.CRITICAL || saved.getCategory() == IssueCategory.ROAD_ACCIDENT) {
            notificationService.broadcastHazardAlert(saved, "SERIOUS_HAZARD_REPORTED");
        }
        return toDto(saved);
    }

    @Transactional
    public IssueDto updateIssue(Long issueId, UpdateIssueRequest req, AuthenticatedUser authUser) {
        CivicIssueEntity issue = issueRepository.findById(issueId)
            .orElseThrow(() -> new NoSuchElementException("Issue not found"));
        UserEntity actor = userRepository.findById(authUser.userId())
            .orElseThrow(() -> new NoSuchElementException("User not found"));

        boolean isStaff = authUser.role() == RoleName.MUNICIPAL_AUTHORITY || authUser.role() == RoleName.SUPER_ADMIN;
        boolean isOwnerEarlyStage = issue.getReporter().getId().equals(authUser.userId())
            && (issue.getStatus() == IssueStatus.REPORTED || issue.getStatus() == IssueStatus.AI_ANALYZED);

        if (!isStaff && !isOwnerEarlyStage) {
            throw new AccessDeniedException("Citizens can only edit their own reports before municipal triage/assignment.");
        }
        if (issue.getStatus() == IssueStatus.RESOLVED && authUser.role() != RoleName.SUPER_ADMIN) {
            throw new IllegalStateException("Resolved issues cannot be edited.");
        }

        issue.setTitle(req.title().trim());
        issue.setDescription(req.description().trim());
        issue.setCategory(req.category());
        issue.setSeverity(req.severity());
        if (req.addressText() != null) {
            issue.setAddressText(req.addressText().trim());
        }
        if (req.citizensAffectedEstimate() != null) {
            issue.setCitizensAffectedEstimate(req.citizensAffectedEstimate());
        }
        issue.setUpdatedAt(Instant.now());
        priorityEngineService.applyPriority(issue);
        CivicIssueEntity saved = issueRepository.save(issue);

        recordHistory(saved, actor, saved.getStatus(), saved.getStatus(), "Issue report details updated.");
        auditLogService.record(actor, "ISSUE_UPDATED", "CIVIC_ISSUE", issueId.toString(),
            "{\"title\":\"" + saved.getTitle().replace("\"", "'") + "\"}");
        notificationService.broadcastIssueUpdate(issueId, saved.getStatus().name());
        return toDto(saved);
    }

    @Transactional
    public void deleteIssue(Long issueId, AuthenticatedUser authUser) {
        CivicIssueEntity issue = issueRepository.findById(issueId)
            .orElseThrow(() -> new NoSuchElementException("Issue not found"));
        UserEntity actor = userRepository.findById(authUser.userId())
            .orElseThrow(() -> new NoSuchElementException("User not found"));

        boolean isAdmin = authUser.role() == RoleName.SUPER_ADMIN;
        boolean isOwnerEarlyStage = issue.getReporter().getId().equals(authUser.userId())
            && (issue.getStatus() == IssueStatus.REPORTED || issue.getStatus() == IssueStatus.AI_ANALYZED);

        if (!isAdmin && !isOwnerEarlyStage) {
            throw new AccessDeniedException("Only Super Admins or the reporting citizen (before triage/assignment) can delete a report.");
        }

        List<NotificationEntity> linkedNotifications = notificationRepository.findByIssueId(issueId);
        linkedNotifications.forEach(n -> n.setIssue(null));
        notificationRepository.saveAll(linkedNotifications);

        List<CivicIssueEntity> duplicates = issueRepository.findByDuplicateOfIssueId(issueId);
        duplicates.forEach(d -> d.setDuplicateOfIssueId(null));
        issueRepository.saveAll(duplicates);

        aiResultRepository.deleteByIssueId(issueId);
        verificationRepository.deleteByIssueId(issueId);
        historyRepository.deleteByIssueId(issueId);
        assignmentRepository.deleteByIssueId(issueId);
        supportRepository.deleteByIssueId(issueId);
        imageRepository.deleteByIssueId(issueId);
        issueRepository.delete(issue);

        auditLogService.record(actor, "ISSUE_DELETED", "CIVIC_ISSUE", issueId.toString(),
            "{\"trackingCode\":\"" + issue.getTrackingCode() + "\"}");
        notificationService.broadcastIssueUpdate(issueId, "DELETED");
    }

    @Transactional
    public IssueDto supportIssue(Long issueId, SupportRequest req, AuthenticatedUser authUser) {
        CivicIssueEntity issue = issueRepository.findById(issueId)
            .orElseThrow(() -> new NoSuchElementException("Issue not found"));
        UserEntity user = userRepository.findById(authUser.userId())
            .orElseThrow(() -> new NoSuchElementException("User not found"));

        if (!supportRepository.existsByIssueIdAndUserId(issueId, user.getId())) {
            IssueSupportEntity support = new IssueSupportEntity();
            support.setIssue(issue);
            support.setUser(user);
            support.setComment(req != null ? req.comment() : null);
            supportRepository.save(support);
            issue.setSupportCount(issue.getSupportCount() + 1);
            issue.setUpdatedAt(Instant.now());
            priorityEngineService.applyPriority(issue);
            issueRepository.save(issue);
            auditLogService.record(user, "ISSUE_SUPPORTED", "CIVIC_ISSUE", issueId.toString(), "{}");
        }
        return toDto(issue);
    }

    @Transactional
    public IssueDto assignIssue(Long issueId, AssignIssueRequest req, AuthenticatedUser authUser) {
        if (authUser.role() != RoleName.MUNICIPAL_AUTHORITY && authUser.role() != RoleName.SUPER_ADMIN) {
            throw new AccessDeniedException("Only Municipal Authorities or Super Admins can assign issues.");
        }
        CivicIssueEntity issue = issueRepository.findById(issueId)
            .orElseThrow(() -> new NoSuchElementException("Issue not found"));
        UserEntity actor = userRepository.findById(authUser.userId()).orElseThrow();
        DepartmentEntity dept = departmentRepository.findById(req.departmentId())
            .orElseThrow(() -> new NoSuchElementException("Department not found"));

        UserEntity worker = null;
        if (req.fieldWorkerId() != null) {
            worker = userRepository.findById(req.fieldWorkerId())
                .orElseThrow(() -> new NoSuchElementException("Field worker not found"));
            if (worker.getRole().getName() != RoleName.FIELD_WORKER) {
                throw new IllegalArgumentException("Selected user is not a Field Worker.");
            }
        }

        assignmentRepository.findFirstByIssueIdAndStatusOrderByAssignedAtDesc(issueId, "ACTIVE")
            .ifPresent(prev -> {
                prev.setStatus("REASSIGNED");
                assignmentRepository.save(prev);
            });

        IssueAssignmentEntity assignment = new IssueAssignmentEntity();
        assignment.setIssue(issue);
        assignment.setDepartment(dept);
        assignment.setAssignedBy(actor);
        assignment.setFieldWorker(worker);
        assignment.setDueAt(Instant.now().plus(dept.getSlaHours(), ChronoUnit.HOURS));
        assignment.setStatus("ACTIVE");
        assignment.setNotes(req.notes());
        assignmentRepository.save(assignment);

        IssueStatus prevStatus = issue.getStatus();
        issue.setDepartment(dept);
        issue.setStatus(IssueStatus.ASSIGNED);
        issue.setUpdatedAt(Instant.now());
        issueRepository.save(issue);

        String remarks = "Assigned to " + dept.getName() + (worker != null ? " (Worker: " + worker.getFullName() + ")" : "");
        recordHistory(issue, actor, prevStatus, IssueStatus.ASSIGNED, remarks);

        notificationService.notifyUser(issue.getReporter(), issue, NotificationType.ISSUE_ASSIGNED,
            "Issue Assigned: " + issue.getTrackingCode(), remarks);
        if (worker != null) {
            notificationService.notifyUser(worker, issue, NotificationType.ISSUE_ASSIGNED,
                "New Field Task: " + issue.getTrackingCode(),
                "You have been assigned \"" + issue.getTitle() + "\" (" + issue.getPriorityLevel() + " priority).");
        }
        auditLogService.record(actor, "ISSUE_ASSIGNED", "CIVIC_ISSUE", issueId.toString(),
            "{\"departmentId\":" + dept.getId() + ",\"workerId\":" + (worker != null ? worker.getId() : "null") + "}");
        notificationService.broadcastIssueUpdate(issueId, issue.getStatus().name());
        return toDto(issue);
    }

    @Transactional
    public IssueDto updateStatus(Long issueId, UpdateStatusRequest req, AuthenticatedUser authUser) {
        if (authUser.role() == RoleName.CITIZEN) {
            throw new AccessDeniedException("Citizens cannot directly alter official issue workflow status.");
        }
        CivicIssueEntity issue = issueRepository.findById(issueId)
            .orElseThrow(() -> new NoSuchElementException("Issue not found"));
        UserEntity actor = userRepository.findById(authUser.userId()).orElseThrow();

        if (authUser.role() == RoleName.FIELD_WORKER) {
            if (req.status() != IssueStatus.IN_PROGRESS && req.status() != IssueStatus.RESOLUTION_SUBMITTED) {
                throw new AccessDeniedException("Field workers can only move tasks to IN_PROGRESS or RESOLUTION_SUBMITTED.");
            }
        }

        IssueStatus prev = issue.getStatus();
        issue.setStatus(req.status());
        issue.setUpdatedAt(Instant.now());
        if (req.status() == IssueStatus.RESOLVED) {
            issue.setResolvedAt(Instant.now());
        }
        priorityEngineService.applyPriority(issue);
        issueRepository.save(issue);

        recordHistory(issue, actor, prev, req.status(), req.remarks());

        if (req.status() == IssueStatus.RESOLUTION_SUBMITTED) {
            issue.setStatus(IssueStatus.CITIZEN_VERIFICATION);
            issueRepository.save(issue);
            recordHistory(issue, actor, IssueStatus.RESOLUTION_SUBMITTED, IssueStatus.CITIZEN_VERIFICATION,
                "Awaiting citizen verification of completed work.");
            notificationService.notifyUser(issue.getReporter(), issue, NotificationType.VERIFICATION_REQUESTED,
                "Verify Resolution: " + issue.getTrackingCode(),
                "Work has been submitted for \"" + issue.getTitle() + "\". Please verify if the issue is resolved.");
        } else {
            notificationService.notifyUser(issue.getReporter(), issue, NotificationType.STATUS_CHANGED,
                "Status Updated: " + issue.getTrackingCode(),
                "Status moved from " + prev + " to " + issue.getStatus() + ".");
        }

        if (req.status() == IssueStatus.VERIFIED
            && (issue.getSeverity() == SeverityLevel.HIGH || issue.getSeverity() == SeverityLevel.CRITICAL)) {
            notificationService.broadcastHazardAlert(issue, "VERIFIED_SERIOUS_HAZARD");
            if (issue.getZone() != null) {
                userRepository.findByZoneId(issue.getZone().getId()).stream()
                    .filter(u -> !u.getId().equals(issue.getReporter().getId()))
                    .forEach(nearbyUser -> notificationService.notifyUser(
                        nearbyUser,
                        issue,
                        NotificationType.STATUS_CHANGED,
                        "Verified Road Hazard Nearby: " + issue.getTrackingCode(),
                        issue.getSeverity() + " " + issue.getCategory().name().replace('_', ' ') +
                            " verified in " + issue.getZone().getName() + "."
                    ));
            }
        }

        auditLogService.record(actor, "ISSUE_STATUS_CHANGED", "CIVIC_ISSUE", issueId.toString(),
            "{\"from\":\"" + prev + "\",\"to\":\"" + issue.getStatus() + "\"}");
        notificationService.broadcastIssueUpdate(issueId, issue.getStatus().name());
        return toDto(issue);
    }

    @Transactional
    public IssueDto verifyResolution(Long issueId, VerifyResolutionRequest req, AuthenticatedUser authUser) {
        CivicIssueEntity issue = issueRepository.findById(issueId)
            .orElseThrow(() -> new NoSuchElementException("Issue not found"));
        UserEntity citizen = userRepository.findById(authUser.userId()).orElseThrow();

        boolean isReporterOrSupporter = issue.getReporter().getId().equals(citizen.getId())
            || supportRepository.existsByIssueIdAndUserId(issueId, citizen.getId())
            || authUser.role() == RoleName.SUPER_ADMIN;
        if (!isReporterOrSupporter) {
            throw new AccessDeniedException("Only the reporting or supporting citizen can verify resolution.");
        }
        if (issue.getStatus() != IssueStatus.RESOLUTION_SUBMITTED && issue.getStatus() != IssueStatus.CITIZEN_VERIFICATION) {
            throw new IllegalStateException("Issue is not currently awaiting citizen verification.");
        }

        IssueVerificationEntity verification = new IssueVerificationEntity();
        verification.setIssue(issue);
        verification.setVerifiedBy(citizen);
        verification.setIsConfirmedResolved(req.confirmedResolved());
        verification.setFeedback(req.feedback());
        verificationRepository.save(verification);

        IssueStatus prev = issue.getStatus();
        if (Boolean.TRUE.equals(req.confirmedResolved())) {
            issue.setStatus(IssueStatus.RESOLVED);
            issue.setResolvedAt(Instant.now());
            recordHistory(issue, citizen, prev, IssueStatus.RESOLVED,
                "Citizen verified resolution" + (req.feedback() != null ? ": " + req.feedback() : "."));
            auditLogService.record(citizen, "ISSUE_VERIFIED_RESOLVED", "CIVIC_ISSUE", issueId.toString(), "{}");
        } else {
            issue.setStatus(IssueStatus.REOPENED);
            issue.setReopenCount(issue.getReopenCount() + 1);
            issue.setResolvedAt(null);
            recordHistory(issue, citizen, prev, IssueStatus.REOPENED,
                "Citizen disputed resolution and reopened issue" + (req.feedback() != null ? ": " + req.feedback() : "."));
            userRepository.findByRoleName(RoleName.MUNICIPAL_AUTHORITY).forEach(authority ->
                notificationService.notifyUser(authority, issue, NotificationType.ISSUE_REOPENED,
                    "Issue Reopened: " + issue.getTrackingCode(),
                    "Citizen disputed resolution for \"" + issue.getTitle() + "\".")
            );
            auditLogService.record(citizen, "ISSUE_REOPENED", "CIVIC_ISSUE", issueId.toString(), "{}");
        }
        issue.setUpdatedAt(Instant.now());
        priorityEngineService.applyPriority(issue);
        issueRepository.save(issue);
        notificationService.broadcastIssueUpdate(issueId, issue.getStatus().name());
        return toDto(issue);
    }

    @Transactional
    public IssueDto correctClassification(Long issueId, CorrectCategoryRequest req, AuthenticatedUser authUser) {
        if (authUser.role() != RoleName.MUNICIPAL_AUTHORITY && authUser.role() != RoleName.SUPER_ADMIN) {
            throw new AccessDeniedException("Only authorities or super admins can correct classifications.");
        }
        CivicIssueEntity issue = issueRepository.findById(issueId)
            .orElseThrow(() -> new NoSuchElementException("Issue not found"));
        UserEntity actor = userRepository.findById(authUser.userId()).orElseThrow();

        issue.setCategory(req.correctedCategory());
        if (req.correctedSeverity() != null) {
            issue.setSeverity(req.correctedSeverity());
        }
        issue.setUpdatedAt(Instant.now());
        priorityEngineService.applyPriority(issue);
        issueRepository.save(issue);

        aiResultRepository.findTopByIssueIdOrderByCreatedAtDesc(issueId).ifPresent(ai -> {
            ai.setAdminCorrectedCategory(req.correctedCategory());
            aiResultRepository.save(ai);
        });

        recordHistory(issue, actor, issue.getStatus(), issue.getStatus(),
            "Classification corrected to " + req.correctedCategory() +
                (req.remarks() != null ? " — " + req.remarks() : ""));
        auditLogService.record(actor, "CLASSIFICATION_CORRECTED", "CIVIC_ISSUE", issueId.toString(),
            "{\"correctedCategory\":\"" + req.correctedCategory() + "\"}");
        return toDto(issue);
    }

    @Transactional
    public ImageDto uploadIssueImage(Long issueId, ImageStage stage, MultipartFile file, String perceptualHash, AuthenticatedUser authUser) {
        CivicIssueEntity issue = issueRepository.findById(issueId)
            .orElseThrow(() -> new NoSuchElementException("Issue not found"));
        UserEntity uploader = userRepository.findById(authUser.userId()).orElseThrow();

        if ((stage == ImageStage.BEFORE || stage == ImageStage.AFTER) && authUser.role() == RoleName.CITIZEN) {
            throw new AccessDeniedException("Only field workers or authorities can upload official before/after evidence.");
        }

        StorageService.StoredFile stored = storageService.storeImage(file);
        IssueImageEntity img = new IssueImageEntity();
        img.setIssue(issue);
        img.setUploadedBy(uploader);
        img.setImageStage(stage);
        img.setStorageKey(stored.storageKey());
        img.setPublicUrl(stored.publicUrl());
        img.setContentType(stored.contentType());
        img.setFileSizeBytes(stored.sizeBytes());
        img.setPerceptualHash(perceptualHash);
        IssueImageEntity saved = imageRepository.save(img);

        auditLogService.record(uploader, "IMAGE_UPLOADED", "CIVIC_ISSUE", issueId.toString(),
            "{\"stage\":\"" + stage + "\"}");
        return new ImageDto(saved.getId(), saved.getImageStage(), saved.getPublicUrl(), saved.getCreatedAt());
    }

    private void recordHistory(CivicIssueEntity issue, UserEntity actor, IssueStatus from, IssueStatus to, String remarks) {
        IssueStatusHistoryEntity h = new IssueStatusHistoryEntity();
        h.setIssue(issue);
        h.setChangedBy(actor);
        h.setFromStatus(from);
        h.setToStatus(to);
        h.setRemarks(remarks);
        historyRepository.save(h);
    }

    private CityZoneEntity findNearestZone(double lat, double lng) {
        return zoneRepository.findAll().stream()
            .min(Comparator.comparingDouble(z -> GeoUtils.haversineMeters(lat, lng, z.getCenterLat(), z.getCenterLng())))
            .orElse(null);
    }

    private String generateTrackingCode() {
        int rand = 1000 + new Random().nextInt(9000);
        return "GGN-" + Calendar.getInstance().get(Calendar.YEAR) + "-" + rand + "-" +
            Long.toHexString(System.nanoTime() % 0xFFF).toUpperCase();
    }

    public IssueDto toDto(CivicIssueEntity issue) {
        List<ImageDto> images = imageRepository.findByIssueIdOrderByCreatedAtAsc(issue.getId()).stream()
            .map(i -> new ImageDto(i.getId(), i.getImageStage(), i.getPublicUrl(), i.getCreatedAt()))
            .toList();
        List<StatusHistoryDto> history = historyRepository.findByIssueIdOrderByCreatedAtAsc(issue.getId()).stream()
            .map(h -> new StatusHistoryDto(
                h.getId(),
                h.getFromStatus(),
                h.getToStatus(),
                h.getChangedBy().getRole().getName().name(),
                h.getRemarks(),
                h.getCreatedAt()
            ))
            .toList();
        Optional<IssueAssignmentEntity> activeAssign = assignmentRepository
            .findFirstByIssueIdAndStatusOrderByAssignedAtDesc(issue.getId(), "ACTIVE");

        String reporterLabel = Boolean.TRUE.equals(issue.getIsDemoData())
            ? "Demonstration Pilot Sensor"
            : "Citizen Sensor #" + issue.getReporter().getId();

        return new IssueDto(
            issue.getId(),
            issue.getTrackingCode(),
            issue.getTitle(),
            issue.getDescription(),
            issue.getCategory(),
            issue.getAiSuggestedCategory(),
            issue.getSeverity(),
            issue.getPriorityLevel(),
            issue.getPriorityScore(),
            priorityEngineService.parseBreakdown(issue),
            issue.getStatus(),
            issue.getLatitude(),
            issue.getLongitude(),
            issue.getAddressText(),
            issue.getZone() != null ? issue.getZone().getName() : null,
            issue.getZone() != null ? issue.getZone().getId() : null,
            issue.getDepartment() != null ? issue.getDepartment().getName() : null,
            issue.getDepartment() != null ? issue.getDepartment().getId() : null,
            activeAssign.map(a -> a.getFieldWorker() != null ? a.getFieldWorker().getFullName() : null).orElse(null),
            activeAssign.map(a -> a.getFieldWorker() != null ? a.getFieldWorker().getId() : null).orElse(null),
            issue.getCitizensAffectedEstimate(),
            issue.getSupportCount(),
            issue.getReopenCount(),
            issue.getIsDemoData(),
            reporterLabel,
            images,
            history,
            issue.getCreatedAt(),
            issue.getUpdatedAt(),
            issue.getResolvedAt()
        );
    }
}
