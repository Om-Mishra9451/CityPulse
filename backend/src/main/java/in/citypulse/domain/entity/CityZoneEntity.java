package in.citypulse.domain.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "city_zones")
public class CityZoneEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "city_name", nullable = false, length = 80)
    private String cityName = "Gurugram";

    @Column(name = "state_name", nullable = false, length = 80)
    private String stateName = "Haryana";

    @Column(name = "zone_code", nullable = false, unique = true, length = 40)
    private String zoneCode;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(name = "center_lat", nullable = false)
    private Double centerLat;

    @Column(name = "center_lng", nullable = false)
    private Double centerLng;

    @Column(name = "population_estimate")
    private Integer populationEstimate;

    @Column(name = "sensitive_landmarks_json", nullable = false, columnDefinition = "TEXT")
    private String sensitiveLandmarksJson = "[]";

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getCityName() { return cityName; }
    public void setCityName(String cityName) { this.cityName = cityName; }
    public String getStateName() { return stateName; }
    public void setStateName(String stateName) { this.stateName = stateName; }
    public String getZoneCode() { return zoneCode; }
    public void setZoneCode(String zoneCode) { this.zoneCode = zoneCode; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public Double getCenterLat() { return centerLat; }
    public void setCenterLat(Double centerLat) { this.centerLat = centerLat; }
    public Double getCenterLng() { return centerLng; }
    public void setCenterLng(Double centerLng) { this.centerLng = centerLng; }
    public Integer getPopulationEstimate() { return populationEstimate; }
    public void setPopulationEstimate(Integer populationEstimate) { this.populationEstimate = populationEstimate; }
    public String getSensitiveLandmarksJson() { return sensitiveLandmarksJson; }
    public void setSensitiveLandmarksJson(String sensitiveLandmarksJson) { this.sensitiveLandmarksJson = sensitiveLandmarksJson; }
    public Instant getCreatedAt() { return createdAt; }
}
