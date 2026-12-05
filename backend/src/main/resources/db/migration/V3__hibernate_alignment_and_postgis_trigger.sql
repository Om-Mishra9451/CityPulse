-- CityPulse Schema Migration V3
-- 1. Align JPA TEXT/DOUBLE PRECISION types with Hibernate ddl-auto=validate on PostgreSQL
-- 2. Automatically populate PostGIS GEOGRAPHY(Point, 4326) column from latitude/longitude on insert/update

ALTER TABLE roles
    ALTER COLUMN permissions_json TYPE TEXT USING permissions_json::text;

ALTER TABLE city_zones
    ALTER COLUMN sensitive_landmarks_json TYPE TEXT USING sensitive_landmarks_json::text;

ALTER TABLE civic_issues
    ALTER COLUMN priority_score TYPE DOUBLE PRECISION USING priority_score::double precision,
    ALTER COLUMN priority_explanation_json TYPE TEXT USING priority_explanation_json::text,
    ALTER COLUMN location DROP NOT NULL;

ALTER TABLE audit_logs
    ALTER COLUMN details_json TYPE TEXT USING details_json::text;

ALTER TABLE ai_analysis_results
    ALTER COLUMN confidence_score TYPE DOUBLE PRECISION USING confidence_score::double precision,
    ALTER COLUMN detected_objects_json TYPE TEXT USING detected_objects_json::text,
    ALTER COLUMN duplicate_candidates_json TYPE TEXT USING duplicate_candidates_json::text;

CREATE OR REPLACE FUNCTION citypulse_sync_issue_location()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
        NEW.location := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_civic_issues_sync_location ON civic_issues;
CREATE TRIGGER trg_civic_issues_sync_location
    BEFORE INSERT OR UPDATE OF latitude, longitude ON civic_issues
    FOR EACH ROW
    EXECUTE FUNCTION citypulse_sync_issue_location();
