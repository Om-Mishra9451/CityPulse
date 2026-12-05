-- =============================================================================
-- CityPulse Lucknow — Optional Demo Seed SQL (Idempotent, tagged DEMO DATA)
-- Run ONLY in staging/demo databases AFTER supabase_civic_intelligence_upgrade.sql
-- Do NOT mix demo rows into real production telemetry without is_demo = true.
-- =============================================================================

INSERT INTO public.environmental_alerts (
  id, locality, road_name, hazard_type, risk_level, advisory_message,
  source, weather_snapshot, latitude, longitude, is_demo, predicted_at
)
VALUES
  ('11111111-1111-4111-8111-000000000001', 'Charbagh', 'Station Road Underpass', 'WATERLOGGING_PREDICTION', 'HIGH',
   'Predicted waterlogging risk (DEMO DATA baseline) in low-lying Charbagh underpass.', 'DEMO DATA',
   '18 mm/hr forecast, 89% prob', 26.8316, 80.9218, true, now()),
  ('11111111-1111-4111-8111-000000000002', 'Gomti Nagar', 'Patrakarpuram Crossing', 'WATERLOGGING_PREDICTION', 'HIGH',
   'Predicted waterlogging risk near Patrakarpuram drainage junction (DEMO DATA).', 'DEMO DATA',
   '16.5 mm/hr, 32 mm 3h accumulated', 26.8548, 80.9964, true, now()),
  ('11111111-1111-4111-8111-000000000003', 'Hazratganj', 'Mahatma Gandhi Marg Avenue', 'WIND_TREE_FALL_RISK', 'MODERATE',
   'Strong wind conditions may increase the risk of falling branches or vulnerable trees (DEMO DATA).', 'DEMO DATA',
   '54 km/h gusts, soil moisture 0.34', 26.8467, 80.9462, true, now()),
  ('11111111-1111-4111-8111-000000000004', 'Alambagh', 'Kanpur Road Flyover Stretch', 'COMBINED_ROAD_HAZARD', 'HIGH',
   'Combined rainfall + existing road hazard reports increase estimated driving risk (DEMO DATA).', 'DEMO DATA',
   '58 km/h gusts, 14 mm/hr rain', 26.8142, 80.9016, true, now()),
  ('11111111-1111-4111-8111-000000000005', 'Indira Nagar', 'Faizabad Road Munshipulia', 'WIND_TREE_FALL_RISK', 'LOW',
   'Moderate gusts near Munshipulia flyover; streetlighting advisory (DEMO DATA).', 'DEMO DATA',
   '36 km/h gusts, light rain', 26.8794, 80.9935, true, now())
ON CONFLICT (id) DO NOTHING;
