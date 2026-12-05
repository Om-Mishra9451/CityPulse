package in.citypulse.security;

import in.citypulse.domain.enums.RoleName;

public record AuthenticatedUser(
    Long userId,
    String email,
    String fullName,
    RoleName role
) {}
