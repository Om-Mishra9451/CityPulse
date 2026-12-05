-- Optional Supabase SQL setup for Lucknow Pothole Monitoring Map
-- Run this in Supabase SQL Editor if connecting a Supabase project via VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY

CREATE TABLE IF NOT EXISTS public.potholes (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title TEXT NOT NULL,
    road_name TEXT NOT NULL,
    locality TEXT NOT NULL,
    district TEXT NOT NULL DEFAULT 'Lucknow',
    latitude DOUBLE PRECISION NOT NULL CHECK (latitude >= 26.65 AND latitude <= 27.05),
    longitude DOUBLE PRECISION NOT NULL CHECK (longitude >= 80.75 AND longitude <= 81.15),
    severity TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH')),
    status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Verified', 'In Progress', 'Resolved')),
    description TEXT NOT NULL,
    image_url TEXT,
    reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_demo BOOLEAN NOT NULL DEFAULT FALSE
);

ALTER TABLE public.potholes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read potholes"
    ON public.potholes FOR SELECT
    USING (true);

CREATE POLICY "Authenticated insert real potholes"
    ON public.potholes FOR INSERT
    TO authenticated
    WITH CHECK (is_demo = FALSE);

CREATE POLICY "Authenticated update potholes"
    ON public.potholes FOR UPDATE
    TO authenticated
    USING (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.potholes;
