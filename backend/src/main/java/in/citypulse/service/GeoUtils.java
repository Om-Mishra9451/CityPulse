package in.citypulse.service;

import java.util.List;

public final class GeoUtils {
    private GeoUtils() {}

    public record Landmark(String name, String type, double lat, double lng) {}

    public static final List<Landmark> LUCKNOW_AND_PILOT_LANDMARKS = List.of(
        new Landmark("KGMU Trauma Centre", "HOSPITAL", 26.8692, 80.9162),
        new Landmark("Civil Hospital Hazratganj", "HOSPITAL", 26.8442, 80.9408),
        new Landmark("Dr. RML Institute (Gomti Nagar)", "HOSPITAL", 26.8632, 81.0040),
        new Landmark("SGPGI Emergency Lucknow", "HOSPITAL", 26.7453, 80.9355),
        new Landmark("Balrampur Hospital", "HOSPITAL", 26.8548, 80.9195),
        new Landmark("Hazratganj Metro Station", "METRO", 26.8486, 80.9422),
        new Landmark("Charbagh Railway & Metro Station", "METRO", 26.8318, 80.9191),
        new Landmark("Alambagh Bus Terminal & Metro", "METRO", 26.8126, 80.9001),
        new Landmark("Munshi Pulia Metro Station", "METRO", 26.8856, 80.9965),
        new Landmark("Awadh Crossing Underpass", "TRANSIT", 26.8034, 80.8898),
        new Landmark("Chinhat Tiraha", "TRANSIT", 26.8810, 81.0550),
        new Landmark("Jankipuram Sector F Crossing", "TRANSIT", 26.9235, 80.9520),
        new Landmark("Chaudhary Charan Singh Airport", "TRANSIT", 26.7606, 80.8893)
    );

    public static boolean isWithinLucknow(double lat, double lng) {
        return lat >= 26.65 && lat <= 27.05 && lng >= 80.75 && lng <= 81.15;
    }

    public static final List<Landmark> GURUGRAM_SENSITIVE_LANDMARKS = LUCKNOW_AND_PILOT_LANDMARKS;

    public static double haversineMeters(double lat1, double lon1, double lat2, double lon2) {
        double earthRadiusM = 6_371_000.0;
        double phi1 = Math.toRadians(lat1);
        double phi2 = Math.toRadians(lat2);
        double dPhi = Math.toRadians(lat2 - lat1);
        double dLambda = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dPhi / 2) * Math.sin(dPhi / 2)
            + Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) * Math.sin(dLambda / 2);
        return 2.0 * earthRadiusM * Math.atan2(Math.sqrt(a), Math.sqrt(1.0 - a));
    }
}
