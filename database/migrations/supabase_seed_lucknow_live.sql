-- ============================================================================
-- CityPulse Lucknow: Idempotent Live Seed Script (Hospitals + Civic Issues)
-- Safe to run directly in Supabase SQL Editor on an existing database.
-- ============================================================================

-- 1. Upsert verified Lucknow Hospitals & Trauma Centres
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

-- 2. Seed 16 Illustrative Lucknow Road Safety Issues (only if civic_issues is empty)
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

-- 3. Seed status history for seeded civic_issues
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
