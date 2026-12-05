package in.citypulse.domain.enums;

public enum SeverityLevel {
    LOW(15.0),
    MEDIUM(35.0),
    HIGH(65.0),
    CRITICAL(90.0);

    private final double baseWeight;

    SeverityLevel(double baseWeight) {
        this.baseWeight = baseWeight;
    }

    public double getBaseWeight() {
        return baseWeight;
    }
}
