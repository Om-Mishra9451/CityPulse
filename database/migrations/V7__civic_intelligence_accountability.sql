-- ============================================================================
-- CityPulse V7: Civic Intelligence, ReportGuard, Trust Score & Accountability
-- Additive migration — preserves all existing tables and data.
-- ============================================================================

-- 1. Extend profiles with Civic Trust Score & restriction governance
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS civic_trust_score INTEGER NOT NULL DEFAULT 50 CHECK (civic_trust_score BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS trust_level TEXT NOT NULL DEFAULT 'Regular Contributor',
  ADD COLUMN IF NOT EXISTS restricted_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS restriction_reason TEXT,
  ADD COLUMN IF NOT EXISTS requires_extra_verification BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS department_id BIGINT REFERENCES public.departments(id) ON DELETE SET NULL;

-- 2. Extend civic_issues with complaint type, deadline/overdue, & ReportGuard summary
ALTER TABLE public.civic_issues
  ADD COLUMN IF NOT EXISTS complaint_type TEXT NOT NULL DEFAULT 'INFRASTRUCTURE'
    CHECK (complaint_type IN ('INFRASTRUCTURE', 'ACCOUNTABILITY')),
  ADD COLUMN IF NOT EXISTS due_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_overdue BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'Pending verification',
  ADD COLUMN IF NOT EXISTS verification_confidence INTEGER NOT NULL DEFAULT 75,
  ADD COLUMN IF NOT EXISTS duplicate_probability DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS spam_risk TEXT NOT NULL DEFAULT 'LOW',
  ADD COLUMN IF NOT EXISTS gps_consistency TEXT NOT NULL DEFAULT 'NO_EXIF_GPS',
  ADD COLUMN IF NOT EXISTS associated_road_name TEXT,
  ADD COLUMN IF NOT EXISTS associated_road_type TEXT;

CREATE INDEX IF NOT EXISTS idx_civic_issues_overdue ON public.civic_issues(is_overdue, due_at);
CREATE INDEX IF NOT EXISTS idx_civic_issues_verification ON public.civic_issues(verification_status);

-- 3. AI ReportGuard Verifications
CREATE TABLE IF NOT EXISTS public.complaint_verifications (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  issue_id BIGINT NOT NULL UNIQUE REFERENCES public.civic_issues(id) ON DELETE CASCADE,
  authenticity_status TEXT NOT NULL DEFAULT 'PENDING_MANUAL_REVIEW',
  duplicate_probability DOUBLE PRECISION NOT NULL DEFAULT 0,
  gps_consistency TEXT NOT NULL DEFAULT 'NO_EXIF_GPS',
  manipulation_indicators JSONB NOT NULL DEFAULT '[]'::JSONB,
  hazard_classification TEXT NOT NULL,
  spam_risk TEXT NOT NULL DEFAULT 'LOW' CHECK (spam_risk IN ('LOW', 'MODERATE', 'HIGH')),
  overall_confidence INTEGER NOT NULL DEFAULT 75 CHECK (overall_confidence BETWEEN 0 AND 100),
  human_review_status TEXT NOT NULL DEFAULT 'PENDING_REVIEW'
    CHECK (human_review_status IN ('PENDING_REVIEW', 'APPROVED', 'FLAGGED_SUSPICIOUS', 'REJECTED')),
  status TEXT NOT NULL DEFAULT 'Pending verification'
    CHECK (status IN ('Verified', 'Pending verification', 'Potential duplicate', 'Suspicious', 'Rejected after review')),
  explanation TEXT NOT NULL DEFAULT '',
  perceptual_hash TEXT,
  photo_gps_lat DOUBLE PRECISION,
  photo_gps_lng DOUBLE PRECISION,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_complaint_verifications_status ON public.complaint_verifications(status);
CREATE INDEX IF NOT EXISTS idx_complaint_verifications_phash ON public.complaint_verifications(perceptual_hash);

-- 4. Duplicate Detection Links
CREATE TABLE IF NOT EXISTS public.complaint_duplicates (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_issue_id BIGINT NOT NULL REFERENCES public.civic_issues(id) ON DELETE CASCADE,
  matched_issue_id BIGINT NOT NULL REFERENCES public.civic_issues(id) ON DELETE CASCADE,
  distance_meters DOUBLE PRECISION NOT NULL,
  phash_similarity DOUBLE PRECISION NOT NULL DEFAULT 0,
  duplicate_probability DOUBLE PRECISION NOT NULL,
  is_unresolved_match BOOLEAN NOT NULL DEFAULT TRUE,
  resolution_action TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (resolution_action IN ('PENDING', 'CONFIRMED_DUPLICATE', 'MARKED_DISTINCT', 'MERGED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (source_issue_id, matched_issue_id)
);

CREATE INDEX IF NOT EXISTS idx_complaint_duplicates_source ON public.complaint_duplicates(source_issue_id);

-- 5. Civic Trust Score History & Appeals
CREATE TABLE IF NOT EXISTS public.civic_score_history (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  issue_id BIGINT REFERENCES public.civic_issues(id) ON DELETE SET NULL,
  delta INTEGER NOT NULL,
  previous_score INTEGER NOT NULL,
  new_score INTEGER NOT NULL,
  event_type TEXT NOT NULL,
  reason TEXT NOT NULL,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  is_reversed BOOLEAN NOT NULL DEFAULT FALSE,
  appeal_status TEXT NOT NULL DEFAULT 'NONE' CHECK (appeal_status IN ('NONE', 'PENDING', 'ACCEPTED', 'DENIED')),
  appeal_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_civic_score_history_user ON public.civic_score_history(user_id, created_at DESC);

-- 6. Authority Accountability & Escalation Tickets
CREATE TABLE IF NOT EXISTS public.accountability_tickets (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ticket_code TEXT NOT NULL UNIQUE,
  linked_issue_id BIGINT NOT NULL REFERENCES public.civic_issues(id) ON DELETE CASCADE,
  reporter_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  department_id BIGINT REFERENCES public.departments(id) ON DELETE SET NULL,
  assigned_officer_name TEXT,
  accountability_category TEXT NOT NULL CHECK (accountability_category IN (
    'NO_ACTION_TAKEN',
    'FALSE_RESOLUTION',
    'NO_FIELD_INSPECTION',
    'POOR_QUALITY_REPAIR',
    'REPEATEDLY_IGNORED',
    'UNPROFESSIONAL_STAFF'
  )),
  description TEXT NOT NULL,
  evidence_image_url TEXT,
  is_overdue_escalation BOOLEAN NOT NULL DEFAULT FALSE,
  escalation_status TEXT NOT NULL DEFAULT 'OPEN'
    CHECK (escalation_status IN ('OPEN', 'UNDER_REVIEW', 'ACTION_DIRECTED', 'RESOLVED', 'DISMISSED')),
  review_notes TEXT,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  is_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_accountability_tickets_issue ON public.accountability_tickets(linked_issue_id);
CREATE INDEX IF NOT EXISTS idx_accountability_tickets_status ON public.accountability_tickets(escalation_status);

-- 7. Authority Assignments & Deadlines
CREATE TABLE IF NOT EXISTS public.authority_assignments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  issue_id BIGINT NOT NULL REFERENCES public.civic_issues(id) ON DELETE CASCADE,
  department_id BIGINT NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  worker_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_officer_name TEXT,
  deadline_at TIMESTAMPTZ NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_authority_assignments_issue ON public.authority_assignments(issue_id);

-- 8. Field Inspections
CREATE TABLE IF NOT EXISTS public.field_inspections (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  issue_id BIGINT NOT NULL REFERENCES public.civic_issues(id) ON DELETE CASCADE,
  inspector_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  inspector_name TEXT NOT NULL DEFAULT 'Field Crew',
  inspection_status TEXT NOT NULL DEFAULT 'SCHEDULED'
    CHECK (inspection_status IN ('SCHEDULED', 'ON_SITE', 'COMPLETED', 'REWORK_REQUIRED')),
  notes TEXT NOT NULL,
  before_image_url TEXT,
  after_image_url TEXT,
  inspected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_field_inspections_issue ON public.field_inspections(issue_id);

-- 9. Environmental Alerts (Forecast-Derived Estimates)
CREATE TABLE IF NOT EXISTS public.environmental_alerts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  area_name TEXT NOT NULL,
  alert_type TEXT NOT NULL,
  risk_level TEXT NOT NULL CHECK (risk_level IN ('LOW', 'MODERATE', 'HIGH', 'VERY_HIGH', 'SEVERE')),
  rainfall_mm DOUBLE PRECISION DEFAULT 0,
  wind_gusts_kmh DOUBLE PRECISION DEFAULT 0,
  summary TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'Open-Meteo',
  is_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Compatibility views matching Module 6 naming without breaking existing tables
CREATE OR REPLACE VIEW public.complaints AS SELECT * FROM public.civic_issues;
CREATE OR REPLACE VIEW public.complaint_evidence AS SELECT * FROM public.issue_images;
CREATE OR REPLACE VIEW public.authority_departments AS SELECT * FROM public.departments;
CREATE OR REPLACE VIEW public.complaint_status_history AS SELECT * FROM public.issue_status_history;
