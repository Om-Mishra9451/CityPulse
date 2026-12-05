-- CityPulse Schema Migration V6: Dedicated Lucknow Pothole Monitoring Table

CREATE TABLE IF NOT EXISTS potholes (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(180) NOT NULL,
    road_name VARCHAR(160) NOT NULL,
    locality VARCHAR(100) NOT NULL,
    district VARCHAR(80) NOT NULL DEFAULT 'Lucknow',
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH')),
    status VARCHAR(24) NOT NULL CHECK (status IN ('Pending', 'Verified', 'In Progress', 'Resolved')),
    description TEXT NOT NULL,
    image_url VARCHAR(512),
    reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_demo BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_potholes_locality ON potholes(locality);
CREATE INDEX IF NOT EXISTS idx_potholes_severity ON potholes(severity);
CREATE INDEX IF NOT EXISTS idx_potholes_status ON potholes(status);
