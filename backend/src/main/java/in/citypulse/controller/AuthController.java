package in.citypulse.controller;

import in.citypulse.domain.entity.RoleEntity;
import in.citypulse.domain.entity.UserEntity;
import in.citypulse.domain.enums.RoleName;
import in.citypulse.dto.ApiDtos.*;
import in.citypulse.repository.RoleRepository;
import in.citypulse.repository.UserRepository;
import in.citypulse.security.AuthenticatedUser;
import in.citypulse.security.JwtService;
import in.citypulse.service.AuditLogService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuditLogService auditLogService;

    public AuthController(
        UserRepository userRepository,
        RoleRepository roleRepository,
        PasswordEncoder passwordEncoder,
        JwtService jwtService,
        AuditLogService auditLogService
    ) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.auditLogService = auditLogService;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest req) {
        if (userRepository.existsByEmailIgnoreCase(req.email())) {
            throw new IllegalArgumentException("An account with this email already exists.");
        }
        RoleEntity citizenRole = roleRepository.findByName(RoleName.CITIZEN)
            .orElseThrow(() -> new IllegalStateException("Citizen role not seeded"));

        UserEntity user = new UserEntity();
        user.setFullName(req.fullName().trim());
        user.setEmail(req.email().trim().toLowerCase());
        user.setPhoneNumber(req.phoneNumber());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setRole(citizenRole);
        user.setIsActive(true);
        UserEntity saved = userRepository.save(user);

        auditLogService.record(saved, "CITIZEN_REGISTERED", "USER", saved.getId().toString(), "{}");
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(new AuthResponse(jwtService.generateToken(saved), toSummary(saved)));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest req) {
        UserEntity user = userRepository.findByEmailIgnoreCase(req.email().trim())
            .orElseThrow(() -> new IllegalArgumentException("Invalid email or password."));
        if (!Boolean.TRUE.equals(user.getIsActive())) {
            throw new IllegalArgumentException("Account is deactivated. Contact Super Admin.");
        }
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid email or password.");
        }
        auditLogService.record(user, "USER_LOGIN", "USER", user.getId().toString(), "{}");
        return ResponseEntity.ok(new AuthResponse(jwtService.generateToken(user), toSummary(user)));
    }

    @GetMapping("/me")
    public ResponseEntity<UserSummary> me(@AuthenticationPrincipal AuthenticatedUser authUser) {
        if (authUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        UserEntity user = userRepository.findById(authUser.userId()).orElseThrow();
        return ResponseEntity.ok(toSummary(user));
    }

    public static UserSummary toSummary(UserEntity u) {
        return new UserSummary(
            u.getId(),
            u.getFullName(),
            maskEmail(u.getEmail()),
            u.getRole().getName(),
            u.getDepartment() != null ? u.getDepartment().getId() : null,
            u.getDepartment() != null ? u.getDepartment().getName() : null,
            u.getZone() != null ? u.getZone().getId() : null,
            u.getZone() != null ? u.getZone().getName() : null,
            u.getIsActive()
        );
    }

    private static String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "***";
        String[] parts = email.split("@", 2);
        String local = parts[0];
        String prefix = local.length() <= 2 ? local.substring(0, 1) : local.substring(0, 2);
        return prefix + "***@" + parts[1];
    }
}
