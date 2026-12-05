-- ============================================================================
-- CityPulse Lucknow Road Safety & Pothole Monitoring — Complete Supabase Schema
-- Safe & Idempotent: Can be pasted and run directly in Supabase SQL Editor.
-- ============================================================================

-- 1. Helper Trigger Function: Auto-update updated_at timestamps
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 2. Reference Tables: Lucknow Zones, Departments, Trauma Hospitals
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.city_zones (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  city_name TEXT NOT NULL DEFAULT 'Lucknow',
  state_name TEXT NOT NULL DEFAULT 'Uttar Pradesh',
  zone_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  center_lat DOUBLE PRECISION NOT NULL,
  center_lng DOUBLE PRECISION NOT NULL,
  population_estimate INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.departments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  city_code TEXT NOT NULL DEFAULT 'LKO',
  contact_email TEXT,
  sla_hours INTEGER NOT NULL DEFAULT 48,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.hospitals (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  locality TEXT NOT NULL,
  address TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  trauma_level TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  is_24x7 BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. User Profiles (Linked to auth.users — stores RBAC role without exposing PII)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT 'Lucknow Citizen',
  role TEXT NOT NULL DEFAULT 'CITIZEN'
    CHECK (role IN ('CITIZEN', 'MUNICIPAL_AUTHORITY', 'FIELD_WORKER', 'SUPER_ADMIN')),
  zone_id BIGINT REFERENCES public.city_zones(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-create profile whenever a user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role, is_active)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), 'Lucknow Citizen'),
    'CITIZEN',
    TRUE
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Role helper functions (SECURITY DEFINER avoids recursive RLS lookups)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active = TRUE),
    'ANON'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_authority()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND is_active = TRUE
      AND role IN ('MUNICIPAL_AUTHORITY', 'SUPER_ADMIN')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND is_active = TRUE
      AND role IN ('MUNICIPAL_AUTHORITY', 'FIELD_WORKER', 'SUPER_ADMIN')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND is_active = TRUE
      AND role = 'SUPER_ADMIN'
  );
$$;

-- Prevent non-super-admins from elevating their own role or is_active flag
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active)
     AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only SUPER_ADMIN may modify user role or active status';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_prevent_escalation ON public.profiles;
CREATE TRIGGER trg_profiles_prevent_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- ============================================================================
-- 4. Pothole Reporting Table (Required Structure + Lucknow Geofence)
-- ============================================================================

CREATE SEQUENCE IF NOT EXISTS public.pothole_complaint_seq START 1001;

CREATE TABLE IF NOT EXISTS public.potholes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  complaint_code TEXT NOT NULL UNIQUE DEFAULT ('LKO-PH-' || LPAD(nextval('public.pothole_complaint_seq')::TEXT, 5, '0')),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  road_name TEXT NOT NULL,
  locality TEXT NOT NULL,
  district TEXT NOT NULL DEFAULT 'Lucknow',
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude >= 26.65 AND latitude <= 27.05),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude >= 80.75 AND longitude <= 81.15),
  description TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('Low', 'Medium', 'High', 'Critical')),
  image_url TEXT,
  status TEXT NOT NULL DEFAULT 'Pending'
    CHECK (status IN ('Pending', 'Verified', 'In Progress', 'Resolved', 'Rejected')),
  admin_remarks TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_potholes_locality ON public.potholes(locality);
CREATE INDEX IF NOT EXISTS idx_potholes_severity ON public.potholes(severity);
CREATE INDEX IF NOT EXISTS idx_potholes_status ON public.potholes(status);
CREATE INDEX IF NOT EXISTS idx_potholes_user_id ON public.potholes(user_id);

DROP TRIGGER IF EXISTS trg_potholes_updated_at ON public.potholes;
CREATE TRIGGER trg_potholes_updated_at
  BEFORE UPDATE ON public.potholes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 5. Full Civic & Road Hazard Platform Tables (Issues, Images, History, Audit)
-- ============================================================================

CREATE SEQUENCE IF NOT EXISTS public.civic_tracking_seq START 2001;

CREATE TABLE IF NOT EXISTS public.civic_issues (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tracking_code TEXT NOT NULL UNIQUE DEFAULT ('LKO-RD-' || LPAD(nextval('public.civic_tracking_seq')::TEXT, 5, '0')),
  reporter_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'POTHOLE', 'FALLEN_TREE', 'OPEN_MANHOLE', 'TRAFFIC_SIGNAL_FAILURE',
    'ROAD_DAMAGE', 'WATERLOGGING', 'STREETLIGHT', 'ROAD_ACCIDENT',
    'TRAFFIC_PROBLEM', 'ROAD_CONSTRUCTION', 'DRAINAGE', 'WATER_LEAKAGE',
    'GARBAGE', 'OTHER'
  )),
  ai_suggested_category TEXT,
  severity TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  priority_level TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (priority_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  priority_score DOUBLE PRECISION NOT NULL DEFAULT 50,
  priority_breakdown JSONB DEFAULT '{}'::JSONB,
  status TEXT NOT NULL DEFAULT 'REPORTED' CHECK (status IN (
    'REPORTED', 'AI_ANALYZED', 'UNDER_REVIEW', 'VERIFIED', 'ASSIGNED',
    'IN_PROGRESS', 'RESOLUTION_SUBMITTED', 'CITIZEN_VERIFICATION',
    'RESOLVED', 'REOPENED', 'REJECTED'
  )),
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude >= 26.65 AND latitude <= 27.05),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude >= 80.75 AND longitude <= 81.15),
  address_text TEXT NOT NULL,
  zone_id BIGINT REFERENCES public.city_zones(id) ON DELETE SET NULL,
  department_id BIGINT REFERENCES public.departments(id) ON DELETE SET NULL,
  assigned_worker_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  citizens_affected_estimate INTEGER NOT NULL DEFAULT 50,
  support_count INTEGER NOT NULL DEFAULT 1,
  reopen_count INTEGER NOT NULL DEFAULT 0,
  is_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  reporter_display_label TEXT NOT NULL DEFAULT 'Lucknow Citizen',
  ai_confidence_score DOUBLE PRECISION,
  perceptual_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_civic_issues_reporter ON public.civic_issues(reporter_id);
CREATE INDEX IF NOT EXISTS idx_civic_issues_category ON public.civic_issues(category);
CREATE INDEX IF NOT EXISTS idx_civic_issues_status ON public.civic_issues(status);

DROP TRIGGER IF EXISTS trg_civic_issues_updated_at ON public.civic_issues;
CREATE TRIGGER trg_civic_issues_updated_at
  BEFORE UPDATE ON public.civic_issues
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.issue_images (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  issue_id BIGINT NOT NULL REFERENCES public.civic_issues(id) ON DELETE CASCADE,
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  stage TEXT NOT NULL DEFAULT 'REPORT' CHECK (stage IN ('REPORT', 'BEFORE', 'AFTER', 'VERIFICATION')),
  url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.issue_status_history (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  issue_id BIGINT NOT NULL REFERENCES public.civic_issues(id) ON DELETE CASCADE,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_by_role TEXT NOT NULL DEFAULT 'CITIZEN',
  from_status TEXT,
  to_status TEXT NOT NULL,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.issue_supports (
  issue_id BIGINT NOT NULL REFERENCES public.civic_issues(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (issue_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  issue_id BIGINT REFERENCES public.civic_issues(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'STATUS_CHANGED',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details_json JSONB DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 6. Row Level Security (RLS) Policies
-- ============================================================================

ALTER TABLE public.city_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hospitals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.potholes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.civic_issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issue_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issue_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issue_supports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Reference tables: Public read, SUPER_ADMIN write
DROP POLICY IF EXISTS "Public read city_zones" ON public.city_zones;
CREATE POLICY "Public read city_zones" ON public.city_zones FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin manage city_zones" ON public.city_zones;
CREATE POLICY "Admin manage city_zones" ON public.city_zones FOR ALL TO authenticated
  USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Public read departments" ON public.departments;
CREATE POLICY "Public read departments" ON public.departments FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin manage departments" ON public.departments;
CREATE POLICY "Admin manage departments" ON public.departments FOR ALL TO authenticated
  USING (public.is_admin_or_authority()) WITH CHECK (public.is_admin_or_authority());

DROP POLICY IF EXISTS "Public read hospitals" ON public.hospitals;
CREATE POLICY "Public read hospitals" ON public.hospitals FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin manage hospitals" ON public.hospitals;
CREATE POLICY "Admin manage hospitals" ON public.hospitals FOR ALL TO authenticated
  USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- Profiles: Users read/update own profile (role guarded by trigger); Admins view all
DROP POLICY IF EXISTS "Users view own profile or admin all" ON public.profiles;
CREATE POLICY "Users view own profile or admin all" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_admin_or_authority());
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.is_super_admin())
  WITH CHECK (id = auth.uid() OR public.is_super_admin());

-- Potholes RLS:
-- 1. Anyone can view pothole map records (contains no private PII).
DROP POLICY IF EXISTS "Public read potholes" ON public.potholes;
CREATE POLICY "Public read potholes" ON public.potholes FOR SELECT USING (true);

-- 2. Authenticated users can submit new non-demo Pending complaints linked to their UID.
DROP POLICY IF EXISTS "Authenticated users insert own potholes" ON public.potholes;
CREATE POLICY "Authenticated users insert own potholes" ON public.potholes FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND is_demo = FALSE
    AND status = 'Pending'
  );

-- 3. Owners can edit ONLY their own Pending complaint details (cannot change status or is_demo).
DROP POLICY IF EXISTS "Owners update own pending potholes" ON public.potholes;
CREATE POLICY "Owners update own pending potholes" ON public.potholes FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND status = 'Pending' AND is_demo = FALSE)
  WITH CHECK (auth.uid() = user_id AND status = 'Pending' AND is_demo = FALSE);

-- 4. Authorized municipal authority / admins can verify, reject, or update status.
DROP POLICY IF EXISTS "Admins moderate potholes" ON public.potholes;
CREATE POLICY "Admins moderate potholes" ON public.potholes FOR UPDATE TO authenticated
  USING (public.is_admin_or_authority())
  WITH CHECK (public.is_admin_or_authority());

-- 5. Owners can delete own Pending non-demo complaints; Admins can remove/replace demo or invalid records.
DROP POLICY IF EXISTS "Owners or admins delete potholes" ON public.potholes;
CREATE POLICY "Owners or admins delete potholes" ON public.potholes FOR DELETE TO authenticated
  USING (
    (auth.uid() = user_id AND status = 'Pending' AND is_demo = FALSE)
    OR public.is_admin_or_authority()
  );

-- Civic Issues RLS:
DROP POLICY IF EXISTS "Public read civic_issues" ON public.civic_issues;
CREATE POLICY "Public read civic_issues" ON public.civic_issues FOR SELECT USING (true);

DROP POLICY IF EXISTS "Authenticated users insert own civic_issues" ON public.civic_issues;
CREATE POLICY "Authenticated users insert own civic_issues" ON public.civic_issues FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = reporter_id
    AND is_demo_data = FALSE
    AND status IN ('REPORTED', 'AI_ANALYZED')
  );

DROP POLICY IF EXISTS "Owners or staff update civic_issues" ON public.civic_issues;
CREATE POLICY "Owners or staff update civic_issues" ON public.civic_issues FOR UPDATE TO authenticated
  USING (
    (auth.uid() = reporter_id AND status IN ('REPORTED', 'AI_ANALYZED', 'CITIZEN_VERIFICATION') AND is_demo_data = FALSE)
    OR public.is_staff()
  )
  WITH CHECK (
    public.is_staff()
    OR (auth.uid() = reporter_id AND is_demo_data = FALSE AND status IN ('REPORTED', 'AI_ANALYZED', 'RESOLVED', 'REOPENED'))
  );

DROP POLICY IF EXISTS "Owners pending or admins delete civic_issues" ON public.civic_issues;
CREATE POLICY "Owners pending or admins delete civic_issues" ON public.civic_issues FOR DELETE TO authenticated
  USING (
    (auth.uid() = reporter_id AND status IN ('REPORTED', 'AI_ANALYZED') AND is_demo_data = FALSE)
    OR public.is_admin_or_authority()
  );

-- Issue Images, History, Supports, Notifications, Audit Logs
DROP POLICY IF EXISTS "Public read issue_images" ON public.issue_images;
CREATE POLICY "Public read issue_images" ON public.issue_images FOR SELECT USING (true);
DROP POLICY IF EXISTS "Authenticated upload issue_images" ON public.issue_images;
CREATE POLICY "Authenticated upload issue_images" ON public.issue_images FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = uploaded_by);

DROP POLICY IF EXISTS "Public read issue_status_history" ON public.issue_status_history;
CREATE POLICY "Public read issue_status_history" ON public.issue_status_history FOR SELECT USING (true);
DROP POLICY IF EXISTS "Authenticated append issue_status_history" ON public.issue_status_history;
CREATE POLICY "Authenticated append issue_status_history" ON public.issue_status_history FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = changed_by);

DROP POLICY IF EXISTS "Public read issue_supports" ON public.issue_supports;
CREATE POLICY "Public read issue_supports" ON public.issue_supports FOR SELECT USING (true);
DROP POLICY IF EXISTS "Authenticated support once" ON public.issue_supports;
CREATE POLICY "Authenticated support once" ON public.issue_supports FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users read own notifications" ON public.notifications;
CREATE POLICY "Users read own notifications" ON public.notifications FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users mark own notifications read" ON public.notifications;
CREATE POLICY "Users mark own notifications read" ON public.notifications FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins read audit_logs" ON public.audit_logs;
CREATE POLICY "Admins read audit_logs" ON public.audit_logs FOR SELECT TO authenticated
  USING (public.is_admin_or_authority());
DROP POLICY IF EXISTS "Staff write audit_logs" ON public.audit_logs;
CREATE POLICY "Staff write audit_logs" ON public.audit_logs FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = actor_id AND public.is_staff());

-- RPC to safely confirm/upvote an existing hazard (prevents bypassing issue update RLS)
CREATE OR REPLACE FUNCTION public.support_civic_issue(p_issue_id BIGINT, p_remarks TEXT DEFAULT 'Confirmed nearby Lucknow hazard.')
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
  v_inserted INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.issue_supports (issue_id, user_id, remarks)
  VALUES (p_issue_id, auth.uid(), p_remarks)
  ON CONFLICT (issue_id, user_id) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  UPDATE public.civic_issues
  SET support_count = GREATEST(support_count, 1) + (CASE WHEN v_inserted > 0 THEN 1 ELSE 0 END)
  WHERE id = p_issue_id
  RETURNING support_count INTO v_count;

  RETURN COALESCE(v_count, 0);
END;
$$;

-- ============================================================================
-- 7. Supabase Storage Bucket & Security Policies (road-report-images)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'road-report-images',
  'road-report-images',
  TRUE,
  5242880, -- 5 MB max file size
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public view road report images" ON storage.objects;
CREATE POLICY "Public view road report images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'road-report-images');

DROP POLICY IF EXISTS "Authenticated upload own folder road images" ON storage.objects;
CREATE POLICY "Authenticated upload own folder road images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'road-report-images'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

DROP POLICY IF EXISTS "Owners or admins delete road report images" ON storage.objects;
CREATE POLICY "Owners or admins delete road report images"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'road-report-images'
    AND ((storage.foldername(name))[1] = auth.uid()::TEXT OR public.is_admin_or_authority())
  );

-- ============================================================================
-- 8. Realtime Publication Setup
-- ============================================================================

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['potholes', 'civic_issues', 'issue_status_history', 'issue_images']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END;
$$;

-- ============================================================================
-- 9. Seed Lucknow Zones, Departments, Hospitals & 18 DEMO DATA Potholes
-- ============================================================================

INSERT INTO public.city_zones (city_name, state_name, zone_code, name, center_lat, center_lng, population_estimate)
VALUES
  ('Lucknow', 'Uttar Pradesh', 'LKO-Z1', 'Hazratganj & Vidhan Sabha Marg', 26.8489, 80.9425, 210000),
  ('Lucknow', 'Uttar Pradesh', 'LKO-Z2', 'Gomti Nagar & Shaheed Path', 26.8548, 81.0012, 340000),
  ('Lucknow', 'Uttar Pradesh', 'LKO-Z3', 'Alambagh & Kanpur Road', 26.8130, 80.8965, 290000),
  ('Lucknow', 'Uttar Pradesh', 'LKO-Z4', 'Indira Nagar & Faizabad Road', 26.8825, 80.9960, 275000),
  ('Lucknow', 'Uttar Pradesh', 'LKO-Z5', 'Charbagh & Station Road', 26.8322, 80.9195, 315000),
  ('Lucknow', 'Uttar Pradesh', 'LKO-Z6', 'Aliganj & Sitapur Road', 26.8972, 80.9415, 245000),
  ('Lucknow', 'Uttar Pradesh', 'LKO-Z7', 'Chinhat & Ayodhya Road', 26.8810, 81.0550, 195000),
  ('Lucknow', 'Uttar Pradesh', 'LKO-Z8', 'Jankipuram & Kursi Road', 26.9245, 80.9555, 220000),
  ('Lucknow', 'Uttar Pradesh', 'LKO-Z9', 'Aminabad & Chowk Old City', 26.8515, 80.9185, 265000),
  ('Lucknow', 'Uttar Pradesh', 'LKO-Z10', 'Mahanagar & Nishatganj', 26.8745, 80.9570, 230000)
ON CONFLICT (zone_code) DO NOTHING;

INSERT INTO public.departments (code, name, city_code, contact_email, sla_hours)
VALUES
  ('LKO-ROADS', 'Lucknow Municipal Road Engineering Wing (LMC)', 'LKO', 'roads-lmc@citypulse.demo', 36),
  ('LKO-PWD', 'UP PWD Lucknow Division (Highway & Arterial Corridors)', 'LKO', 'pwd-lko@citypulse.demo', 48),
  ('LKO-TRAFFIC', 'Lucknow Traffic & Road Safety Directorate', 'LKO', 'traffic-lko@citypulse.demo', 12),
  ('LKO-DRAIN', 'Stormwater & Waterlogging Rapid Cell (LMC)', 'LKO', 'drainage-lko@citypulse.demo', 24),
  ('LKO-LIGHT', 'Smart Streetlight & Signal Maintenance (LESCO/LSL)', 'LKO', 'lighting-lko@citypulse.demo', 24),
  ('LKO-CONST', 'UP State Bridge & Road Construction Oversight', 'LKO', 'bridges-lko@citypulse.demo', 72)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.hospitals (name, locality, address, phone_number, trauma_level, latitude, longitude, is_24x7)
VALUES
  ('KGMU Trauma Centre', 'Chowk / Charbagh', 'Shah Mina Road, Chowk, Lucknow, UP 226003', '0522-2258880 / 9453004209', 'Level-1 Govt Trauma Facility', 26.8692, 80.9162, TRUE),
  ('Dr. Ram Manohar Lohia Institute (RMLIMS)', 'Gomti Nagar', 'Vibhuti Khand, Gomti Nagar, Lucknow, UP 226010', '0522-6692000 / 0522-6692001', '24x7 Emergency & Trauma Care', 26.8632, 81.0040, TRUE),
  ('Shyama Prasad Mukherjee (Civil) Hospital', 'Hazratganj', 'Park Road, Narhi, Hazratganj, Lucknow, UP 226001', '0522-4027513', 'District Emergency Hospital', 26.8442, 80.9408, TRUE),
  ('Balrampur Hospital', 'Kaiserbagh / Golaganj', 'Kaiserbagh (Golaganj), Lucknow, UP 226018', '0522-2627551 / +91-9519109212', 'Govt Multi-Speciality Emergency', 26.8548, 80.9195, TRUE),
  ('SGPGI Emergency & Trauma', 'Raebareli Road', 'Raebareli Road, Lucknow, UP 226014', '0522-2494470 / 0522-2494070', 'Tertiary Critical Care & Emergency', 26.7453, 80.9355, TRUE),
  ('Lok Bandhu Raj Narayan Combined Hospital', 'Alambagh / Aashiyana', 'LDA Colony, Kanpur Road, Lucknow, UP 226012', '0522-2421146', 'Govt Combined Emergency', 26.7924, 80.8926, TRUE),
  ('Medanta Hospital Lucknow', 'Gomti Nagar / Shaheed Path', 'Sector A, Pocket 1, Amar Shaheed Path, Golf City, Lucknow, UP 226030', '1068 / 0522-4505050', '24x7 Multi-Specialty Trauma & ICU', 26.7862, 80.9964, TRUE),
  ('Sahara Hospital (Max) Lucknow', 'Gomti Nagar', 'Viraj Khand-1, Near Hahnemann Chauraha, Gomti Nagar, Lucknow, UP 226010', '0522-6780001 / 0522-6780002', '24x7 Emergency & Neurosurgery', 26.8498, 81.0226, TRUE),
  ('Apollomedics Super Speciality Hospital', 'Alambagh', 'KBC 31, Kanpur - Lucknow Road, Sector B, LDA Colony (Bargawan), Lucknow, UP 226012', '1066 / 08429021957', '24x7 Advanced Accident & Emergency', 26.7988, 80.8904, TRUE),
  ('Vivekananda Polyclinic & Institute', 'Mahanagar / Nirala Nagar', 'Vivekananda Puram, Nirala Nagar, Near IT College Flyover, Lucknow, UP 226007', '0522-2321277', '24x7 Casualty & Orthopaedic Care', 26.8754, 80.9464, TRUE)
ON CONFLICT (name) DO UPDATE SET
  locality = EXCLUDED.locality,
  address = EXCLUDED.address,
  phone_number = EXCLUDED.phone_number,
  trauma_level = EXCLUDED.trauma_level,
  latitude = EXCLUDED.latitude,
  longitude = EXCLUDED.longitude,
  is_24x7 = EXCLUDED.is_24x7;

-- Seed 18 Illustrative Demo Potholes (Only if table is currently empty; all marked is_demo = TRUE)
INSERT INTO public.potholes (title, road_name, locality, district, latitude, longitude, description, severity, status, is_demo, reported_at)
SELECT * FROM (
  VALUES
    ('Deep carriageway crater before Polytechnic rotary', 'Faizabad Road (Polytechnic Chauraha)', 'Gomti Nagar', 'Lucknow', 26.8668, 80.9992, 'DEMO DATA: Multi-lane surface depression near bus bay causing sudden braking for two-wheelers.', 'Critical', 'In Progress', TRUE, NOW() - INTERVAL '6 hours'),
    ('Asphalt settlement beside Cinepolis service lane', 'Lohia Path Service Road', 'Gomti Nagar', 'Lucknow', 26.8505, 81.0085, 'DEMO DATA: Water-accumulating depression along outer shoulder outside Cinepolis mall.', 'Medium', 'Verified', TRUE, NOW() - INTERVAL '14 hours'),
    ('Edge breakup near Vidhan Sabha Marg median', 'Vidhan Sabha Marg', 'Hazratganj', 'Lucknow', 26.8424, 80.9388, 'DEMO DATA: Sharp-edged pothole cluster in westbound lane near Sachivalaya approach.', 'High', 'Pending', TRUE, NOW() - INTERVAL '9 hours'),
    ('Utility cut depression at Sikandar Bagh crossing', 'Ashok Marg (Sikandar Bagh Chauraha)', 'Hazratganj', 'Lucknow', 26.8540, 80.9532, 'DEMO DATA: Cold-mix patch completed after cable duct trench settlement.', 'Low', 'Resolved', TRUE, NOW() - INTERVAL '72 hours'),
    ('Broken top layer on Kapoorthala market turn', 'Kapoorthala Road', 'Aliganj', 'Lucknow', 26.8832, 80.9428, 'DEMO DATA: Wheel-rutting and loose aggregate near central rotary entrance.', 'Medium', 'Pending', TRUE, NOW() - INTERVAL '20 hours'),
    ('Approaching joint pothole at Purania Flyover ramp', 'Sitapur Road (Purania Crossing)', 'Aliganj', 'Lucknow', 26.8935, 80.9344, 'DEMO DATA: Exposed reinforcement edge at expansion joint creating severe jolt for scooters.', 'High', 'Verified', TRUE, NOW() - INTERVAL '18 hours'),
    ('Submerged pothole outside Charbagh Gate 2', 'Station Road', 'Charbagh', 'Lucknow', 26.8318, 80.9206, 'DEMO DATA: Standing drainage water hides 14 cm deep cavity in auto-rickshaw lane.', 'Critical', 'In Progress', TRUE, NOW() - INTERVAL '11 hours'),
    ('Service lane raveling near KK Hospital crossing', 'Vidhan Sabha – Charbagh Link Rd', 'Charbagh', 'Lucknow', 26.8364, 80.9265, 'DEMO DATA: Resurfaced 4m bituminous patch inspected after monsoon rundown.', 'Low', 'Resolved', TRUE, NOW() - INTERVAL '96 hours'),
    ('Large crater near Munshi Pulia metro pillar 19', 'Ring Road (Munshi Pulia)', 'Indira Nagar', 'Lucknow', 26.8858, 80.9964, 'DEMO DATA: Heavy bus braking zone with deep asphalt failure impacting night traffic.', 'High', 'Pending', TRUE, NOW() - INTERVAL '5 hours'),
    ('Uneven manhole collar & shoulder rut', 'Faizabad Road (Bhootnath Crossing)', 'Indira Nagar', 'Lucknow', 26.8768, 80.9798, 'DEMO DATA: Recessed inspection cover creating sudden vertical drop near left curb.', 'Medium', 'Verified', TRUE, NOW() - INTERVAL '28 hours'),
    ('Heavy truck rutting on Awadh underpass exit', 'Kanpur Road (Awadh Crossing)', 'Alambagh', 'Lucknow', 26.8035, 80.8906, 'DEMO DATA: Deep longitudinal depression formed under overloaded freight movement.', 'High', 'In Progress', TRUE, NOW() - INTERVAL '15 hours'),
    ('Cracked bituminous strip opposite Phoenix Mall', 'Kanpur Road Service Lane', 'Alambagh', 'Lucknow', 26.7980, 80.8884, 'DEMO DATA: Shallow surface flaking affecting cyclist and e-rickshaw lane.', 'Low', 'Pending', TRUE, NOW() - INTERVAL '34 hours'),
    ('Cavity cluster near Kamta Tiraha bus stand', 'Ayodhya Road (Kamta Crossing)', 'Chinhat', 'Lucknow', 26.8758, 81.0282, 'DEMO DATA: High-speed merge stretch with multiple interconnected potholes.', 'Critical', 'Pending', TRUE, NOW() - INTERVAL '4 hours'),
    ('Bitumen stripping at Matiyari junction turn', 'Dewa Road – Ayodhya Rd Junction', 'Chinhat', 'Lucknow', 26.8808, 81.0456, 'DEMO DATA: Sealed with hot-mix asphalt during weekend maintenance block.', 'Medium', 'Resolved', TRUE, NOW() - INTERVAL '110 hours'),
    ('Shoulder erosion near Engineering College crossing', 'Kursi Road', 'Jankipuram', 'Lucknow', 26.9218, 80.9522, 'DEMO DATA: Unpaved road shoulder drop-off along southbound carriageway.', 'Medium', 'Pending', TRUE, NOW() - INTERVAL '22 hours'),
    ('Cobblestone & tarmac break near Jhulelal Park lane', 'Kaiserbagh – Aminabad Park Road', 'Aminabad', 'Lucknow', 26.8476, 80.9242, 'DEMO DATA: Dense bazaar bottleneck with sunken utility trench across narrow lane.', 'Medium', 'In Progress', TRUE, NOW() - INTERVAL '16 hours'),
    ('Shallow pothole cluster around Gole Market rotary', 'Mahanagar Main Road', 'Mahanagar', 'Lucknow', 26.8732, 80.9574, 'DEMO DATA: Preventive resurfacing completed around southern rotary exit.', 'Low', 'Resolved', TRUE, NOW() - INTERVAL '84 hours'),
    ('Bridge approach deck spalling toward IT Crossing', 'Nishatganj Bridge Approach', 'Mahanagar', 'Lucknow', 26.8662, 80.9548, 'DEMO DATA: Worn surface concrete exposing aggregate at bridge ramp peak.', 'Medium', 'Verified', TRUE, NOW() - INTERVAL '26 hours')
) AS seed_rows(title, road_name, locality, district, latitude, longitude, description, severity, status, is_demo, reported_at)
WHERE NOT EXISTS (SELECT 1 FROM public.potholes LIMIT 1);

-- ============================================================================
-- 10. Seed 16 Illustrative Lucknow Civic & Road Safety Issues (If Empty)
-- ============================================================================

INSERT INTO public.civic_issues (
  title, description, category, ai_suggested_category, severity, priority_level,
  priority_score, priority_breakdown, status, latitude, longitude, address_text,
  zone_id, department_id, citizens_affected_estimate, support_count,
  is_demo_data, reporter_display_label, created_at, updated_at, resolved_at
)
SELECT
  s.title,
  s.description,
  s.category,
  s.category,
  s.severity,
  s.priority_level,
  s.priority_score,
  jsonb_build_object(
    'totalScore', s.priority_score,
    'level', s.priority_level,
    'severityScore', 22,
    'safetyRiskScore', 18,
    'citizensAffectedScore', 13,
    'durationScore', 5,
    'proximityScore', 10,
    'supportScore', 7,
    'nearestSensitiveLandmark', s.landmark
  ),
  s.status,
  s.latitude,
  s.longitude,
  s.address_text,
  (SELECT id FROM public.city_zones WHERE zone_code = s.zone_code LIMIT 1),
  (SELECT id FROM public.departments WHERE code = s.dept_code LIMIT 1),
  s.citizens_affected,
  s.support_count,
  TRUE,
  'DEMO DATA',
  s.created_at,
  s.updated_at,
  s.resolved_at
FROM (
  VALUES
    ('High-speed merging crash zone on Shaheed Path Sultanpur Rd loop', 'DEMO DATA: Heavy commercial vehicles merging abruptly onto Shaheed Path expressway loop without crash attenuators.', 'ROAD_ACCIDENT', 'CRITICAL', 'CRITICAL', 91.5, 'IN_PROGRESS', 26.7928, 80.9942, 'Shaheed Path – Sultanpur Road Cloverleaf, Lucknow', 'LKO-Z2', 'LKO-PWD', 1450, 28, 'Medanta Hospital Shaheed Path (720m)', NOW() - INTERVAL '4 days', NOW() - INTERVAL '12 hours', NULL::TIMESTAMPTZ),
    ('Deep crater pothole near Polytechnic Chauraha flyover ramp', 'DEMO DATA: Severe asphalt crater on Faizabad Road descent causing sudden braking and two-wheeler skids.', 'POTHOLE', 'CRITICAL', 'CRITICAL', 89.2, 'IN_PROGRESS', 26.8668, 80.9992, 'Polytechnic Chauraha, Faizabad Road, Lucknow', 'LKO-Z2', 'LKO-ROADS', 980, 24, 'RMLIMS Gomti Nagar (640m)', NOW() - INTERVAL '2 days', NOW() - INTERVAL '6 hours', NULL::TIMESTAMPTZ),
    ('Multi-vehicle braking collision near Awadh Crossing underpass', 'DEMO DATA: Poor lane markings and heavy freight movement causing rear-end collisions at Awadh Crossing.', 'ROAD_ACCIDENT', 'CRITICAL', 'CRITICAL', 88.8, 'VERIFIED', 26.8035, 80.8906, 'Awadh Crossing Underpass, Kanpur Road, Lucknow', 'LKO-Z3', 'LKO-TRAFFIC', 1120, 22, 'Apollomedics Hospital (580m)', NOW() - INTERVAL '5 days', NOW() - INTERVAL '1 day', NULL::TIMESTAMPTZ),
    ('All-way traffic signal failure at Chinhat Tiraha', 'DEMO DATA: Non-functional signal lights causing heavy truck-two-wheeler conflict at Ayodhya Road merge.', 'TRAFFIC_SIGNAL_FAILURE', 'CRITICAL', 'CRITICAL', 86.2, 'ASSIGNED', 26.8810, 81.0550, 'Chinhat Tiraha, Ayodhya Road, Lucknow', 'LKO-Z7', 'LKO-TRAFFIC', 1150, 25, 'Chinhat Tiraha (40m)', NOW() - INTERVAL '11 hours', NOW() - INTERVAL '5 hours', NULL::TIMESTAMPTZ),
    ('Uncovered storm manhole in busy Aminabad market lane', 'DEMO DATA: Broken cast-iron manhole cover exposing 6ft shaft near Aminabad Ghanta Ghar intersection.', 'OPEN_MANHOLE', 'CRITICAL', 'CRITICAL', 88.4, 'VERIFIED', 26.8448, 80.9262, 'Aminabad Market Road, Lucknow', 'LKO-Z9', 'LKO-DRAIN', 720, 21, 'Balrampur Hospital (680m)', NOW() - INTERVAL '18 hours', NOW() - INTERVAL '12 hours', NULL::TIMESTAMPTZ),
    ('High-speed intersection collision hazard at Engineering College Crossing', 'DEMO DATA: Repeated night-time two-wheeler crashes due to missing speed table and faded zebra crossing.', 'ROAD_ACCIDENT', 'HIGH', 'HIGH', 78.9, 'VERIFIED', 26.9230, 80.9524, 'Engineering College Crossing, Kursi Road, Jankipuram, Lucknow', 'LKO-Z8', 'LKO-TRAFFIC', 690, 17, 'Jankipuram Crossing (90m)', NOW() - INTERVAL '6 days', NOW() - INTERVAL '2 days', NULL::TIMESTAMPTZ),
    ('Severe waterlogging & pothole cluster near IT Crossing Flyover', 'DEMO DATA: Blocked stormwater inlet submerging carriageway beside IT College flyover approach.', 'WATERLOGGING', 'HIGH', 'HIGH', 74.8, 'CITIZEN_VERIFICATION', 26.8716, 80.9472, 'IT Crossing Flyover Approach, Nirala Nagar, Lucknow', 'LKO-Z10', 'LKO-DRAIN', 640, 15, 'Vivekananda Polyclinic (480m)', NOW() - INTERVAL '9 days', NOW() - INTERVAL '8 hours', NULL::TIMESTAMPTZ),
    ('Dark stretch & non-functional streetlights on Munshi Pulia Ring Road', 'DEMO DATA: Twelve consecutive LED poles dark along Munshi Pulia – Indira Nagar Ring Road flyover ramp.', 'STREETLIGHT', 'HIGH', 'HIGH', 72.1, 'AI_ANALYZED', 26.8856, 80.9962, 'Munshi Pulia Ring Road, Indira Nagar, Lucknow', 'LKO-Z4', 'LKO-LIGHT', 830, 19, 'Munshi Pulia Metro (180m)', NOW() - INTERVAL '14 days', NOW() - INTERVAL '14 days', NULL::TIMESTAMPTZ),
    ('Submerged carriageway pothole outside Charbagh Railway Gate 2', 'DEMO DATA: Standing water conceals 14cm deep depression in auto-rickshaw lane near Charbagh station.', 'POTHOLE', 'CRITICAL', 'CRITICAL', 85.4, 'ASSIGNED', 26.8318, 80.9206, 'Station Road, Charbagh Gate 2, Lucknow', 'LKO-Z5', 'LKO-ROADS', 1200, 26, 'Charbagh Metro Hub (110m)', NOW() - INTERVAL '16 days', NOW() - INTERVAL '3 days', NULL::TIMESTAMPTZ),
    ('Unbarricaded metro utility trench on Vidhan Sabha Marg', 'DEMO DATA: Open road-cutting trench beside westbound carriageway lacking reflective cones at night.', 'ROAD_CONSTRUCTION', 'HIGH', 'HIGH', 77.6, 'IN_PROGRESS', 26.8424, 80.9388, 'Vidhan Sabha Marg, Hazratganj, Lucknow', 'LKO-Z1', 'LKO-CONST', 880, 16, 'Civil Hospital Hazratganj (320m)', NOW() - INTERVAL '19 days', NOW() - INTERVAL '2 days', NULL::TIMESTAMPTZ),
    ('Fallen neem tree blocking two lanes in Mahanagar', 'DEMO DATA: Uprooted tree obstructing Gol Market – Nishatganj morning traffic.', 'FALLEN_TREE', 'HIGH', 'HIGH', 76.5, 'IN_PROGRESS', 26.8762, 80.9565, 'Gol Market Road, Mahanagar, Lucknow', 'LKO-Z10', 'LKO-ROADS', 510, 13, 'Mahanagar Crossing (210m)', NOW() - INTERVAL '9 hours', NOW() - INTERVAL '3 hours', NULL::TIMESTAMPTZ),
    ('Two-wheeler skid zone near Sultanpur Road – Shaheed Path Ramp', 'DEMO DATA: Loose gravel spill and faded lane paint on Sultanpur Road ramp causing frequent skids.', 'ROAD_ACCIDENT', 'HIGH', 'HIGH', 80.3, 'REPORTED', 26.7895, 81.0018, 'Sultanpur Road – Shaheed Path Ramp, Lucknow', 'LKO-Z2', 'LKO-PWD', 740, 18, 'Medanta Hospital (450m)', NOW() - INTERVAL '24 days', NOW() - INTERVAL '24 days', NULL::TIMESTAMPTZ),
    ('Edge carriageway failure at Kamta–Matiyari Ayodhya Rd', 'DEMO DATA: Deep shoulder drop-off along NH-27 Kamta Tiraha to Matiyari corridor repaired with hot-mix asphalt.', 'ROAD_DAMAGE', 'HIGH', 'HIGH', 79.4, 'RESOLVED', 26.8782, 81.0365, 'Kamta – Matiyari Stretch, Ayodhya Road (NH-27), Lucknow', 'LKO-Z7', 'LKO-PWD', 910, 22, 'Kamta Bus Stand (95m)', NOW() - INTERVAL '34 days', NOW() - INTERVAL '30 days', NOW() - INTERVAL '30 days'),
    ('Purania Flyover expansion joint spalling on Sitapur Road', 'DEMO DATA: Exposed steel expansion joint edge repaired and leveled on Sitapur Road.', 'ROAD_DAMAGE', 'MEDIUM', 'MEDIUM', 62.5, 'RESOLVED', 26.8935, 80.9344, 'Purania Flyover, Sitapur Road, Aliganj, Lucknow', 'LKO-Z6', 'LKO-PWD', 620, 14, 'Aliganj Sector O (310m)', NOW() - INTERVAL '41 days', NOW() - INTERVAL '37 days', NOW() - INTERVAL '37 days'),
    ('Utility cut depression at Sikandar Bagh crossing', 'DEMO DATA: Cold-mix bituminous patch completed and verified by citizens.', 'POTHOLE', 'LOW', 'LOW', 46.0, 'RESOLVED', 26.8540, 80.9532, 'Ashok Marg, Sikandar Bagh Chauraha, Hazratganj, Lucknow', 'LKO-Z1', 'LKO-ROADS', 430, 9, 'Hazratganj Crossing (900m)', NOW() - INTERVAL '48 days', NOW() - INTERVAL '45 days', NOW() - INTERVAL '45 days'),
    ('Missing chevron signage at Shaheed Path Lohia Hospital exit', 'DEMO DATA: Reflective chevron boards and rumble strips installed ahead of hospital exit ramp.', 'TRAFFIC_PROBLEM', 'MEDIUM', 'MEDIUM', 58.2, 'RESOLVED', 26.8595, 81.0052, 'Shaheed Path – RMLIMS Exit, Gomti Nagar, Lucknow', 'LKO-Z2', 'LKO-TRAFFIC', 540, 11, 'RMLIMS Trauma Centre (240m)', NOW() - INTERVAL '54 days', NOW() - INTERVAL '50 days', NOW() - INTERVAL '50 days')
) AS s(
  title, description, category, severity, priority_level, priority_score, status,
  latitude, longitude, address_text, zone_code, dept_code, citizens_affected,
  support_count, landmark, created_at, updated_at, resolved_at
)
WHERE NOT EXISTS (SELECT 1 FROM public.civic_issues LIMIT 1);

-- Seed initial status history rows for any seeded civic_issues lacking history
INSERT INTO public.issue_status_history (issue_id, changed_by_role, from_status, to_status, remarks, created_at)
SELECT
  ci.id,
  CASE WHEN ci.status = 'RESOLVED' THEN 'FIELD_WORKER' WHEN ci.status IN ('VERIFIED', 'ASSIGNED') THEN 'MUNICIPAL_AUTHORITY' ELSE 'CITIZEN' END,
  NULL,
  ci.status,
  'Initial Lucknow Road Intelligence pilot telemetry entry (DEMO DATA).',
  ci.created_at
FROM public.civic_issues ci
WHERE ci.is_demo_data = TRUE
  AND NOT EXISTS (SELECT 1 FROM public.issue_status_history h WHERE h.issue_id = ci.id);
