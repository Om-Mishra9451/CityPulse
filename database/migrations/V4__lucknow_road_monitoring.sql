-- CityPulse Schema Migration V4: Lucknow Road Monitoring Expansion
-- 1. Expand issue category & status constraints for dedicated road monitoring workflows
-- 2. Seed Lucknow, Uttar Pradesh pilot zones and road infrastructure departments

ALTER TABLE civic_issues DROP CONSTRAINT IF EXISTS civic_issues_category_check;
ALTER TABLE civic_issues ADD CONSTRAINT civic_issues_category_check CHECK (category IN (
    'POTHOLE',
    'GARBAGE',
    'WATER_LEAKAGE',
    'DRAINAGE',
    'WATERLOGGING',
    'STREETLIGHT',
    'ROAD_DAMAGE',
    'ROAD_ACCIDENT',
    'TRAFFIC_PROBLEM',
    'ROAD_CONSTRUCTION',
    'OTHER'
));

ALTER TABLE civic_issues DROP CONSTRAINT IF EXISTS civic_issues_status_check;
ALTER TABLE civic_issues ADD CONSTRAINT civic_issues_status_check CHECK (status IN (
    'REPORTED',
    'AI_ANALYZED',
    'UNDER_REVIEW',
    'VERIFIED',
    'ASSIGNED',
    'IN_PROGRESS',
    'RESOLUTION_SUBMITTED',
    'CITIZEN_VERIFICATION',
    'RESOLVED',
    'REOPENED',
    'REJECTED'
));

INSERT INTO departments (code, name, city_code, contact_email, sla_hours) VALUES
('LMC-ROADS', 'Lucknow Municipal Corporation — Road Engineering Wing', 'LKO', 'roads.lmc@citypulse.demo', 36),
('UPPWD-LKO', 'UP Public Works Department (PWD Lucknow Division)', 'LKO', 'pwd.lucknow@citypulse.demo', 48),
('LKO-TRAFFIC', 'Lucknow Traffic & Road Safety Directorate', 'LKO', 'traffic.lko@citypulse.demo', 12),
('LMC-DRAINAGE', 'Stormwater & Waterlogging Rapid Cell (LMC)', 'LKO', 'drainage.lmc@citypulse.demo', 24),
('LMC-LIGHTING', 'Lucknow Streetlight & Highway Illumination', 'LKO', 'lighting.lmc@citypulse.demo', 24),
('UPSBC-CONST', 'UP State Bridge & Road Construction Oversight', 'LKO', 'upsbc.lko@citypulse.demo', 72)
ON CONFLICT (code) DO NOTHING;

INSERT INTO city_zones (city_name, state_name, zone_code, name, center_lat, center_lng, population_estimate, sensitive_landmarks_json) VALUES
('Lucknow', 'Uttar Pradesh', 'LKO-Z1', 'Hazratganj & Vidhan Sabha Marg', 26.8489, 80.9425, 210000, '[{"name":"Hazratganj Metro Station","type":"METRO","lat":26.8486,"lng":80.9422},{"name":"Civil Hospital Hazratganj","type":"HOSPITAL","lat":26.8442,"lng":80.9408}]'::jsonb),
('Lucknow', 'Uttar Pradesh', 'LKO-Z2', 'Gomti Nagar & Shaheed Path', 26.8548, 81.0012, 340000, '[{"name":"Lohia Institute of Medical Sciences","type":"HOSPITAL","lat":26.8632,"lng":81.0040},{"name":"Janeshwar Mishra Crossing","type":"TRANSIT","lat":26.8415,"lng":80.9922}]'::jsonb),
('Lucknow', 'Uttar Pradesh', 'LKO-Z3', 'Alambagh & Kanpur Road', 26.8130, 80.8965, 290000, '[{"name":"Alambagh Bus Terminal & Metro","type":"METRO","lat":26.8126,"lng":80.9001},{"name":"Awadh Crossing Underpass","type":"TRANSIT","lat":26.8034,"lng":80.8898}]'::jsonb),
('Lucknow', 'Uttar Pradesh', 'LKO-Z4', 'Indira Nagar & Faizabad Road', 26.8825, 80.9960, 275000, '[{"name":"Munshi Pulia Metro Station","type":"METRO","lat":26.8856,"lng":80.9965},{"name":"Polytechnic Chauraha","type":"TRANSIT","lat":26.8742,"lng":80.9978}]'::jsonb),
('Lucknow', 'Uttar Pradesh', 'LKO-Z5', 'Charbagh & Aminabad', 26.8322, 80.9195, 315000, '[{"name":"Charbagh Railway & Metro Station","type":"METRO","lat":26.8318,"lng":80.9191},{"name":"KGMU Medical Campus","type":"HOSPITAL","lat":26.8692,"lng":80.9162}]'::jsonb),
('Lucknow', 'Uttar Pradesh', 'LKO-Z6', 'Aliganj & Sitapur Road', 26.8972, 80.9415, 245000, '[{"name":"Tedhi Pulia Flyover","type":"TRANSIT","lat":26.8954,"lng":80.9552},{"name":"Engineering College Crossing","type":"SCHOOL","lat":26.9124,"lng":80.9442}]'::jsonb)
ON CONFLICT (zone_code) DO NOTHING;
