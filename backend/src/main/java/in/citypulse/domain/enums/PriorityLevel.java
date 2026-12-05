package in.citypulse.domain.enums;

public enum PriorityLevel {
    LOW,
    MEDIUM,
    HIGH,
    CRITICAL;

    public static PriorityLevel fromScore(double score) {
        if (score >= 78.0) return CRITICAL;
        if (score >= 56.0) return HIGH;
        if (score >= 34.0) return MEDIUM;
        return LOW;
    }
}
