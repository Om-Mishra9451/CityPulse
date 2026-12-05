-- CityPulse PostgreSQL + PostGIS Schema Migration V1
-- Pilot City: Gurugram, Haryana, India (designed for multi-city scale)

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Roles
CREATE TABLE roles (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(40) NOT NULL UNIQUE CHECK (name IN ('CITIZEN', 'MUNICIPAL_AUTHORITY', 'FIELD_WORKER', 'SUPER_ADMIN')),
    description VARCHAR(255) NOT NULL,
    permissions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Departments
CREATE TABLE departments (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    city_code VARCHAR(32) NOT NULL DEFAULT 'GGN',
    contact_email VARCHAR(160) NOT NULL,
    sla_hours INTEGER NOT NULL DEFAULT 48 CHECK (sla_hours > 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. City Zones (Geospatial boundaries for scalable Indian city wards/zones)
CREATE TABLE city_zones (
    id BIGSERIAL PRIMARY KEY,
    city_name VARCHAR(80) NOT NULL DEFAULT 'Gurugram',
    state_name VARCHAR(80) NOT NULL DEFAULT 'Haryana',
    zone_code VARCHAR(40) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    center_lat DOUBLE PRECISION NOT NULL,
    center_lng DOUBLE PRECISION NOT NULL,
    boundary GEOMETRY(Polygon, 4326),
    population_estimate INTEGER,
    sensitive_landmarks_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_city_zones_boundary ON city_zones USING GIST (boundary);
CREATE INDEX idx_city_zones_city ON city_zones (city_name);

-- 4. Users
CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    role_id BIGINT NOT NULL REFERENCES roles(id),
    department_id BIGINT REFERENCES departments(id),
    zone_id BIGINT REFERENCES city_zones(id),
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    phone_number VARCHAR(24),
    password_hash VARCHAR(255) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    preferred_language VARCHAR(16) NOT NULL DEFAULT 'en',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_role ON users(role_id);
CREATE INDEX idx_users_dept ON users(department_id);
CREATE INDEX idx_users_email ON users(email);

-- 5. Civic Issues
CREATE TABLE civic_issues (
    id BIGSERIAL PRIMARY KEY,
    tracking_code VARCHAR(32) NOT NULL UNIQUE,
    reporter_id BIGINT NOT NULL REFERENCES users(id),
    zone_id BIGINT REFERENCES city_zones(id),
    department_id BIGINT REFERENCES departments(id),
    title VARCHAR(180) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(40) NOT NULL CHECK (category IN (
        'POTHOLE', 'GARBAGE', 'WATER_LEAKAGE', 'DRAINAGE', 'STREETLIGHT', 'ROAD_DAMAGE', 'OTHER'
    )),
    ai_suggested_category VARCHAR(40),
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    priority_level VARCHAR(20) NOT NULL CHECK (priority_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    priority_score NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (priority_score >= 0 AND priority_score <= 100),
    priority_explanation_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(32) NOT NULL CHECK (status IN (
        'REPORTED',
        'AI_ANALYZED',
        'VERIFIED',
        'ASSIGNED',
        'IN_PROGRESS',
        'RESOLUTION_SUBMITTED',
        'CITIZEN_VERIFICATION',
        'RESOLVED',
        'REOPENED'
    )),
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    location GEOGRAPHY(Point, 4326) NOT NULL,
    address_text VARCHAR(255),
    citizens_affected_estimate INTEGER NOT NULL DEFAULT 25 CHECK (citizens_affected_estimate >= 1),
    is_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
    is_public BOOLEAN NOT NULL DEFAULT TRUE,
    support_count INTEGER NOT NULL DEFAULT 1 CHECK (support_count >= 0),
    duplicate_of_issue_id BIGINT REFERENCES civic_issues(id),
    reopen_count INTEGER NOT NULL DEFAULT 0 CHECK (reopen_count >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

CREATE INDEX idx_civic_issues_location ON civic_issues USING GIST (location);
CREATE INDEX idx_civic_issues_status ON civic_issues(status);
CREATE INDEX idx_civic_issues_category ON civic_issues(category);
CREATE INDEX idx_civic_issues_priority ON civic_issues(priority_level, priority_score DESC);
CREATE INDEX idx_civic_issues_zone ON civic_issues(zone_id);
CREATE INDEX idx_civic_issues_dept ON civic_issues(department_id);
CREATE INDEX idx_civic_issues_reporter ON civic_issues(reporter_id);
CREATE INDEX idx_civic_issues_created ON civic_issues(created_at DESC);

-- 6. Issue Images
CREATE TABLE issue_images (
    id BIGSERIAL PRIMARY KEY,
    issue_id BIGINT NOT NULL REFERENCES civic_issues(id) ON DELETE CASCADE,
    uploaded_by_id BIGINT NOT NULL REFERENCES users(id),
    image_stage VARCHAR(24) NOT NULL CHECK (image_stage IN ('REPORT', 'BEFORE', 'AFTER', 'VERIFICATION')),
    storage_key VARCHAR(255) NOT NULL,
    public_url VARCHAR(512) NOT NULL,
    content_type VARCHAR(64) NOT NULL,
    file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),
    perceptual_hash VARCHAR(64),
    width INTEGER,
    height INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_issue_images_issue ON issue_images(issue_id);
CREATE INDEX idx_issue_images_phash ON issue_images(perceptual_hash);

-- 7. Issue Supports (Upvotes / Me-Too Confirmations)
CREATE TABLE issue_supports (
    id BIGSERIAL PRIMARY KEY,
    issue_id BIGINT NOT NULL REFERENCES civic_issues(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    comment VARCHAR(300),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_issue_support_user UNIQUE (issue_id, user_id)
);

CREATE INDEX idx_issue_supports_issue ON issue_supports(issue_id);

-- 8. Issue Assignments
CREATE TABLE issue_assignments (
    id BIGSERIAL PRIMARY KEY,
    issue_id BIGINT NOT NULL REFERENCES civic_issues(id) ON DELETE CASCADE,
    department_id BIGINT NOT NULL REFERENCES departments(id),
    assigned_by_id BIGINT NOT NULL REFERENCES users(id),
    field_worker_id BIGINT REFERENCES users(id),
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    due_at TIMESTAMPTZ,
    status VARCHAR(24) NOT NULL CHECK (status IN ('ACTIVE', 'COMPLETED', 'REASSIGNED')),
    notes TEXT
);

CREATE INDEX idx_issue_assignments_worker ON issue_assignments(field_worker_id, status);
CREATE INDEX idx_issue_assignments_issue ON issue_assignments(issue_id);

-- 9. Issue Status History
CREATE TABLE issue_status_history (
    id BIGSERIAL PRIMARY KEY,
    issue_id BIGINT NOT NULL REFERENCES civic_issues(id) ON DELETE CASCADE,
    changed_by_id BIGINT NOT NULL REFERENCES users(id),
    from_status VARCHAR(32),
    to_status VARCHAR(32) NOT NULL,
    remarks TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_issue_status_history_issue ON issue_status_history(issue_id, created_at ASC);

-- 10. Issue Verifications (Citizen Confirmation or Dispute)
CREATE TABLE issue_verifications (
    id BIGSERIAL PRIMARY KEY,
    issue_id BIGINT NOT NULL REFERENCES civic_issues(id) ON DELETE CASCADE,
    verified_by_id BIGINT NOT NULL REFERENCES users(id),
    is_confirmed_resolved BOOLEAN NOT NULL,
    feedback TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_issue_verifications_issue ON issue_verifications(issue_id);

-- 11. Notifications
CREATE TABLE notifications (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    issue_id BIGINT REFERENCES civic_issues(id) ON DELETE SET NULL,
    type VARCHAR(40) NOT NULL CHECK (type IN (
        'REPORT_SUBMITTED',
        'ISSUE_ASSIGNED',
        'STATUS_CHANGED',
        'RESOLUTION_SUBMITTED',
        'VERIFICATION_REQUESTED',
        'ISSUE_REOPENED'
    )),
    title VARCHAR(160) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read, created_at DESC);

-- 12. Audit Logs
CREATE TABLE audit_logs (
    id BIGSERIAL PRIMARY KEY,
    actor_id BIGINT REFERENCES users(id),
    actor_role VARCHAR(40) NOT NULL,
    action VARCHAR(80) NOT NULL,
    entity_type VARCHAR(60) NOT NULL,
    entity_id VARCHAR(64) NOT NULL,
    details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip_address VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);

-- 13. AI Analysis Results
CREATE TABLE ai_analysis_results (
    id BIGSERIAL PRIMARY KEY,
    issue_id BIGINT NOT NULL REFERENCES civic_issues(id) ON DELETE CASCADE,
    model_version VARCHAR(64) NOT NULL,
    predicted_category VARCHAR(40) NOT NULL,
    predicted_severity VARCHAR(20) NOT NULL,
    confidence_score NUMERIC(5,4) NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 1),
    generated_description TEXT NOT NULL,
    detected_objects_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    duplicate_candidates_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_verified_fact BOOLEAN NOT NULL DEFAULT FALSE CHECK (is_verified_fact = FALSE),
    citizen_accepted BOOLEAN,
    admin_corrected_category VARCHAR(40),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_analysis_issue ON ai_analysis_results(issue_id);
