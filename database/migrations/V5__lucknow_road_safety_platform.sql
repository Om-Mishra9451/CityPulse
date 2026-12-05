-- CityPulse Schema Migration V5: Lucknow Road Safety & Accident Prevention Platform
-- 1. Add FALLEN_TREE, OPEN_MANHOLE, TRAFFIC_SIGNAL_FAILURE to hazard categories
-- 2. Add hospitals table for Lucknow emergency trauma centers & nearby medical navigation
-- 3. Seed additional Lucknow localities (Chinhat, Jankipuram, Aminabad, Mahanagar) & Lucknow hospitals

ALTER TABLE civic_issues DROP CONSTRAINT IF EXISTS civic_issues_category_check;
ALTER TABLE civic_issues ADD CONSTRAINT civic_issues_category_check CHECK (category IN (
    'POTHOLE',
    'FALLEN_TREE',
    'OPEN_MANHOLE',
    'TRAFFIC_SIGNAL_FAILURE',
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

CREATE TABLE IF NOT EXISTS hospitals (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    locality VARCHAR(100) NOT NULL,
    address VARCHAR(255) NOT NULL,
    phone_number VARCHAR(40) NOT NULL,
    trauma_level VARCHAR(64) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    is_24x7 BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO city_zones (city_name, state_name, zone_code, name, center_lat, center_lng, population_estimate, sensitive_landmarks_json) VALUES
('Lucknow', 'Uttar Pradesh', 'LKO-Z7', 'Chinhat & Ayodhya Road', 26.8810, 81.0550, 195000, '[]'),
('Lucknow', 'Uttar Pradesh', 'LKO-Z8', 'Jankipuram & Kursi Road', 26.9235, 80.9520, 225000, '[]'),
('Lucknow', 'Uttar Pradesh', 'LKO-Z9', 'Aminabad & Kaiserbagh', 26.8442, 80.9255, 265000, '[]'),
('Lucknow', 'Uttar Pradesh', 'LKO-Z10', 'Mahanagar & Nishatganj', 26.8768, 80.9570, 210000, '[]')
ON CONFLICT (zone_code) DO NOTHING;

INSERT INTO hospitals (name, locality, address, phone_number, trauma_level, latitude, longitude, is_24x7) VALUES
('KGMU Trauma Centre', 'Chowk / Charbagh', 'Shah Mina Rd, Chowk, Lucknow, UP 226003', '0522-2258880', 'Level 1 Govt Trauma Centre', 26.8692, 80.9162, TRUE),
('Dr. Ram Manohar Lohia Institute (RMLIMS)', 'Gomti Nagar', 'Vibhuti Khand, Gomti Nagar, Lucknow, UP 226010', '0522-6692000', 'Govt Super-Speciality & Emergency', 26.8632, 81.0040, TRUE),
('Shyama Prasad Mukherjee (Civil) Hospital', 'Hazratganj', 'Park Rd, Hazratganj, Lucknow, UP 226001', '0522-2239007', 'District Emergency Hospital', 26.8442, 80.9408, TRUE),
('Balrampur Hospital', 'Aminabad / Golaganj', 'Kaiserbagh, Lucknow, UP 226018', '0522-2624040', 'Govt Multi-Speciality Emergency', 26.8548, 80.9195, TRUE),
('SGPGI Emergency & Trauma', 'Raebareli Road', 'Raebareli Rd, Haibat Mau Mawaiya, Lucknow, UP 226014', '0522-2668700', 'Tertiary Referral Trauma Care', 26.7453, 80.9355, TRUE),
('Lok Bandhu Raj Narayan Combined Hospital', 'Alambagh', 'Sector B, LDA Colony, Kanpur Rd, Lucknow, UP 226012', '0522-2439800', 'Govt Combined Emergency', 26.7924, 80.8926, TRUE),
('Medanta Hospital Lucknow', 'Gomti Nagar / Shaheed Path', 'Sector A, Pocket 1, Sushant Golf City, Shaheed Path, Lucknow, UP 226030', '0522-4505050', '24x7 Critical Trauma & ICU', 26.7862, 80.9964, TRUE),
('Sahara Hospital (Max) Lucknow', 'Gomti Nagar', 'Viraj Khand, Gomti Nagar, Lucknow, UP 226010', '0522-6780001', '24x7 Emergency & Neurosurgery', 26.8498, 81.0226, TRUE),
('Apollomedics Super Speciality Hospital', 'Alambagh', 'KBC-31, Kanpur Rd, Sector B, Bargawan, Alambagh, Lucknow, UP 226012', '0522-6788888', '24x7 Emergency & Cardiac Trauma', 26.7988, 80.8904, TRUE),
('Vivekananda Polyclinic & Institute', 'Mahanagar / Aliganj', 'Vivekananda Puri, Nirala Nagar, Lucknow, UP 226007', '0522-2321277', '24x7 Casualty & Orthopaedic Care', 26.8754, 80.9464, TRUE);
