-- CityPulse Seed Data: Roles, Gurugram Municipal Departments, and Pilot City Zones

INSERT INTO roles (name, description, permissions_json) VALUES
('CITIZEN', 'Resident reporting and verifying civic issues', '["issue:create","issue:read_public","issue:support","issue:verify_own","issue:reopen_own"]'::jsonb),
('MUNICIPAL_AUTHORITY', 'Municipal officer triaging and assigning issues', '["issue:read_all","issue:verify","issue:assign_dept","issue:assign_worker","issue:update_status","analytics:view"]'::jsonb),
('FIELD_WORKER', 'Ground crew executing assigned civic repairs', '["issue:read_assigned","issue:start_work","issue:submit_resolution","image:upload_after"]'::jsonb),
('SUPER_ADMIN', 'Platform administrator overseeing users, zones, and audit logs', '["*"]'::jsonb)
ON CONFLICT (name) DO NOTHING;

INSERT INTO departments (code, name, city_code, contact_email, sla_hours) VALUES
('MCG-ROADS', 'Roads & Highways Division (MCG)', 'GGN', 'roads.mcg@citypulse.demo', 48),
('MCG-SANITATION', 'Sanitation & Solid Waste Management', 'GGN', 'sanitation.mcg@citypulse.demo', 24),
('GMDA-WATER', 'GMDA Water Supply & Pipeline Maintenance', 'GGN', 'water.gmda@citypulse.demo', 18),
('MCG-DRAINAGE', 'Stormwater & Sewerage Drainage Cell', 'GGN', 'drainage.mcg@citypulse.demo', 36),
('MCG-LIGHTING', 'Public Streetlight & Electrical Wing', 'GGN', 'lighting.mcg@citypulse.demo', 24),
('MCG-GENERAL', 'Urban Civic Rapid Response Unit', 'GGN', 'rapid.mcg@citypulse.demo', 48)
ON CONFLICT (code) DO NOTHING;

INSERT INTO city_zones (city_name, state_name, zone_code, name, center_lat, center_lng, population_estimate, sensitive_landmarks_json) VALUES
('Gurugram', 'Haryana', 'GGN-Z1', 'DLF Cyber City & Udyog Vihar', 28.4950, 77.0895, 185000, '[{"name":"CyberHub Transit Plaza","type":"TRANSIT","lat":28.4946,"lng":77.0888},{"name":"Rapid Metro Cyber City","type":"METRO","lat":28.4962,"lng":77.0902}]'::jsonb),
('Gurugram', 'Haryana', 'GGN-Z2', 'Sector 29 & IFFCO Chowk', 28.4685, 77.0645, 142000, '[{"name":"IFFCO Chowk Metro","type":"METRO","lat":28.4725,"lng":77.0724},{"name":"Max Hospital Gurugram","type":"HOSPITAL","lat":28.4622,"lng":77.0762}]'::jsonb),
('Gurugram', 'Haryana', 'GGN-Z3', 'Sector 14 & Old Gurugram', 28.4660, 77.0398, 260000, '[{"name":"Civil Hospital Gurugram","type":"HOSPITAL","lat":28.4601,"lng":77.0265},{"name":"Govt Senior Secondary School Sec 14","type":"SCHOOL","lat":28.4688,"lng":77.0432}]'::jsonb),
('Gurugram', 'Haryana', 'GGN-Z4', 'DLF Phase 1–3 & MG Road', 28.4795, 77.0910, 195000, '[{"name":"MG Road Metro Station","type":"METRO","lat":28.4798,"lng":77.0802},{"name":"Lancers International School","type":"SCHOOL","lat":28.4712,"lng":77.0954}]'::jsonb),
('Gurugram', 'Haryana', 'GGN-Z5', 'Sohna Road & Sector 49', 28.4125, 77.0428, 215000, '[{"name":"Medanta The Medicity","type":"HOSPITAL","lat":28.4395,"lng":77.0407},{"name":"Park Hospital Sector 47","type":"HOSPITAL","lat":28.4231,"lng":77.0479}]'::jsonb),
('Gurugram', 'Haryana', 'GGN-Z6', 'Golf Course Extension & Sector 56', 28.4252, 77.0982, 165000, '[{"name":"Sector 55-56 Rapid Metro","type":"METRO","lat":28.4244,"lng":77.1038},{"name":"W Pratiksha Hospital","type":"HOSPITAL","lat":28.4270,"lng":77.0890}]'::jsonb)
ON CONFLICT (zone_code) DO NOTHING;
