# CityPulse — Lucknow Road Safety, Pothole Monitoring & AI Weather Hazard Platform

> *"Every citizen becomes a sensor for their city."*  
> Active Focus: **Lucknow, Uttar Pradesh, India** (with multi-zone municipal architecture)

CityPulse is a full-stack civic road-safety and infrastructure intelligence platform combining **crowdsourced hazard & pothole reporting**, **computer-vision AI image scanning**, **Open-Meteo weather hazard prediction (waterlogging & tree-fall risk)**, **accident black-spot clustering**, **112 emergency & hospital routing**, and **closed-loop municipal repair verification** backed by **Supabase**, **FastAPI**, and **Spring Boot**.

---

## Key Features

### 1. Interactive Lucknow Road Safety & Pothole Maps (`/map`, `/potholes`)
- **Lucknow Pothole Monitoring Map (`/potholes`):** Leaflet + OpenStreetMap interactive map inside Lucknow geofence (`26.65–27.05°N, 80.75–81.15°E`), severity filtering, photo uploads to Supabase Storage (`road-report-images`), live `postgres_changes` sync, and citizen/admin status workflow (`Pending`, `Verified`, `In Progress`, `Resolved`, `Rejected`).
- **Lucknow Road Safety GIS Map (`/map`):** Interactive GIS map with Gomti Riverfront, Shaheed Path & NH-27 corridors, trauma hospitals overlay, accident black-spot rings, and a **Weather Risk Overlay** toggle.

### 2. AI-Based Weather Hazard Prediction & Road Safety System (`/weather-safety`)
- **Live Lucknow Weather (`Open-Meteo`):** Fetches hourly and 7-day forecasts (`rain`, `precipitation`, `precipitation_probability`, `showers`, `wind_speed_10m`, `wind_gusts_10m`, `relative_humidity_2m`, `soil_moisture_0_to_7cm`, `weather_code`) in `Asia/Kolkata` (`IST`) with auto-refresh and error handling.
- **Waterlogging Risk Engine:** Evaluates configurable 1-hour (`>= 5 mm` Low, `>= 15 mm` High) and 3-hour accumulated rainfall (`>= 30 mm` Very High) thresholds with heightened sensitivity in historically waterlogging-prone Lucknow underpass areas.
- **Tree-Fall & Branch-Break Risk Engine:** Evaluates wind gusts (`>= 30 / 40 / 60 / 80 km/h`) amplified by heavy rainfall and high topsoil moisture (`soil_moisture_0_to_7cm`), displaying weather-based advisory warnings.
- **Combined Road Safety Score (`0–100`):** Integrates weather hazard predictions with active potholes, road damage, and citizen complaints (`Safe`, `Low risk`, `Moderate risk`, `High risk`).
- **Demo Mode (4 Scenarios):** Switch between **Scenario A — Heavy Rain**, **Scenario B — Strong Wind**, **Scenario C — Extreme Weather**, and **Scenario D — Normal Weather** with explicit `DEMO DATA` labeling and zero mixing with live API data or database complaints.

### 3. AI City Scanner & Duplicate Detection (`/report`, `ai-service/`)
- **Image Analysis (`POST /api/v1/issues/ai/scan` → `ai-service` `/api/v1/ai/analyze`):** Optional YOLOv8 detection (`YOLO_MODEL_PATH`) with deterministic OpenCV/Pillow image-statistics & keyword fallback, plus 64-bit `dHash` perceptual hashing. Always flags AI output with `is_verified_fact: false` and explicit citizen confirmation controls.
- **Duplicate Clustering (`POST /api/v1/ai/duplicates`):** Combines Haversine GPS proximity, category match, `dHash` Hamming similarity, and Jaccard text similarity to let citizens upvote existing hazards (`support_civic_issue` RPC) instead of creating duplicate tickets.

### 4. Emergency 112 Assistance, Hospitals & Accident Black Spots (`/emergency`, `/blackspots`, `/accidents`)
- **Emergency Assistance (`/emergency`):** One-tap `112` (UP Police) and `108` (Ambulance) call actions, GPS coordinate copy/WhatsApp sharing, accident reporting, and distance-sorted Lucknow trauma hospitals (KGMU, RMLIMS, Civil Hospital, Balrampur, SGPGI, Lok Bandhu, Medanta, Sahara, Apollomedics, Vivekananda Polyclinic).
- **Accident Black Spots (`/blackspots`):** Clusters `ROAD_ACCIDENT`, `CRITICAL`, and `HIGH` reports within 450m to compute advisory corridor risk scores with provenance badges (`Citizen Reported`, `Admin Verified`, `Pilot Sample`).
- **Live Road & Accident News (`/news`, `/accidents`):** Fetches Lucknow road, traffic, and accident news via `/api/v1/news` powered by the GNews API (`GNEWS_API_KEY`).

### 5. Closed-Loop Repair Lifecycle & RBAC Dashboards (`/repairs`, `/analytics`, `/authority`, `/worker`, `/admin`)
- **Ticket Lifecycle:** `REPORTED` → `AI_ANALYZED` → `VERIFIED` → `ASSIGNED` → `IN_PROGRESS` → `CITIZEN_VERIFICATION` → `RESOLVED` (or `REOPENED` on citizen dispute).
- **4-Role RBAC:** `CITIZEN`, `MUNICIPAL_AUTHORITY`, `FIELD_WORKER`, and `SUPER_ADMIN` enforced via Supabase Auth + PostgreSQL RLS (`public.profiles`) or Spring Security JWT.
- **Analytics (`/analytics`):** Monthly trends, category distribution, locality breakdown, department SLA scorecards, and an AI-generated Weekly Road Intelligence Brief.

### 6. Government Road Portals Directory (`/government-portals`)
- Independent directory connecting citizens to official Uttar Pradesh road & grievance platforms (**UP PWD GIS Portal**, **UP PWD Nigrani**, **UP Jansunwai**, **UP PWD Works Monitoring / Chanakya**, and **Jal Jeevan Mission UP**) with search, category filters, dynamic summary counts, and clear non-affiliation disclaimers.

---

## Architecture & Project Structure

```text
├── vercel.json                       # Vercel Multi-Service config (frontend + internal ai-service binding)
├── docker-compose.yml                # Full containerized stack (PostGIS, Redis, ai-service, backend, frontend)
├── render.yaml                       # Render Blueprint for ai-service + Spring Boot backend
├── .github/workflows/ci.yml          # GitHub Actions CI (Maven test, pytest, Vitest + Vite build)
├── .env.example                      # Environment variable template
├── frontend/                         # React 19 + TypeScript + Vite + Tailwind + Leaflet + Recharts
│   ├── api/v1/
│   │   ├── news.js                   # Vercel serverless function -> GNews API
│   │   └── issues/ai/scan.js         # Vercel serverless proxy -> internal ai-service via AI_SERVICE_URL binding
│   ├── src/
│   │   ├── components/               # Layout, CityMapCanvas, LucknowPotholeMap, Badges
│   │   ├── context/                  # AuthContext (Supabase + legacy JWT), WeatherContext (Open-Meteo + Demo)
│   │   ├── data/                     # demoData.ts, demoWeatherData.ts, uploadedDatasets.ts
│   │   ├── pages/                    # 21+ screens including WeatherSafetyPage & GovernmentPortalsPage
│   │   ├── services/                 # supabaseClient, supabaseDataService, weatherApiClient, weatherPredictionEngine, apiClient, realtimeClient
│   │   └── test/                     # Vitest suites (citypulse.test.tsx, weatherSafety.test.tsx)
│   └── vercel.json                   # Frontend SPA fallback rewrite
├── ai-service/                       # Python FastAPI microservice (vision scan, dHash, duplicates, weekly digest)
│   ├── main.py
│   ├── test_main.py
│   └── requirements.txt
├── backend/                          # Java 21 / Spring Boot 3.4 REST API, JWT, WebSockets, Priority Engine, Flyway
│   ├── pom.xml
│   └── src/
├── database/migrations/              # SQL schemas & seeds (PostgreSQL/PostGIS V1–V6 + Supabase RLS schemas)
│   ├── supabase_full_schema.sql      # Complete idempotent Supabase schema, RLS, Storage bucket, Realtime, & seeds
│   └── supabase_seed_lucknow_live.sql# Idempotent hospital upsert + civic_issues seed script
└── infra/                            # Kubernetes manifests (infra/k8s/) & local runner scripts (infra/scripts/)
```

```mermaid
flowchart LR
  Browser["React + Vite Frontend"] -->|Auth, DB, Storage, Realtime| Supabase["Supabase (Postgres + RLS + Storage)"]
  Browser -->|Forecast| OpenMeteo["Open-Meteo API (Asia/Kolkata)"]
  Browser -->|GET /api/v1/news| NewsFn["Vercel Function /api/v1/news"] --> GNews["GNews API"]
  Browser -->|POST /api/v1/issues/ai/scan| ScanFn["Vercel Function /api/v1/issues/ai/scan"] -->|Service Binding AI_SERVICE_URL| AI["FastAPI ai-service"]
  Browser -.->|Optional Local / Self-Hosted| Spring["Spring Boot Backend (:8080)"] -.-> AI
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 5.7, Vite 6, Tailwind CSS 3.4, React Router 7, Recharts, Leaflet / `react-leaflet`, Lucide Icons, Vitest + React Testing Library |
| **Cloud / BaaS** | Supabase (`@supabase/supabase-js`), PostgreSQL with Row Level Security (RLS), Supabase Auth, Supabase Storage (`road-report-images`), Supabase Realtime |
| **AI Microservice** | Python, FastAPI, Uvicorn, Pydantic, Pillow, NumPy (`dHash` + CV heuristics), optional YOLOv8 (`ultralytics`), `pytest` |
| **Backend (Optional / Self-Hosted)** | Java 21, Spring Boot 3.4, Spring Security + JWT (`jjwt`), Spring Data JPA, Flyway, STOMP WebSockets, Redis, PostgreSQL/PostGIS / MySQL / H2 |
| **External APIs** | Open-Meteo Forecast API (`Asia/Kolkata`), GNews API, OpenStreetMap tiles |
| **Deployment & CI** | Vercel Multi-Service (`vercel.json`), Render (`render.yaml`), Docker Compose, Kubernetes (`infra/k8s/`), GitHub Actions |

---

## Application Routes

| Route | Description | Access |
| :--- | :--- | :--- |
| `/` | Lucknow Road Safety Overview & Command Hub | Public |
| `/weather-safety` | AI Weather Hazard Prediction & Road Safety Dashboard | Public |
| `/map` | Lucknow Road Safety GIS Map (with Weather Risk Overlay) | Public |
| `/potholes` | Lucknow Pothole Monitoring Map (OpenStreetMap + Supabase) | Public (Sign in to submit) |
| `/blackspots` | Accident Black Spot Identification & Locality Charts | Public |
| `/hazards` | Live Road Hazards Feed & Community Confirmation | Public (Sign in to confirm) |
| `/emergency` | 112 / 108 Assistance, GPS Share & Trauma Hospitals | Public (Sign in to submit) |
| `/report` | Report a Civic / Road Problem with AI City Scanner | Public (Sign in to submit) |
| `/issues` & `/issues/:id` | Searchable Road Issues & Full Lifecycle Inspector | Public |
| `/repairs` | 5-Stage Road Repair Progress & History Tracker | Public |
| `/analytics` | Road Intelligence Charts, SLA Scorecard & AI Weekly Brief | Public |
| `/accidents` & `/news` | Lucknow Accident Reports & Live GNews Road Updates | Public |
| `/government-portals` | Uttar Pradesh Government Road Portals Directory | Public |
| `/auth` | Sign In & Citizen Registration | Public |
| `/my-reports`, `/profile` | User Complaints & Profile / Notifications | Authenticated |
| `/citizen` | Citizen Hub | `CITIZEN`, `SUPER_ADMIN` |
| `/authority`, `/departments` | Municipal Triage Desk & Department SLA Management | `MUNICIPAL_AUTHORITY`, `SUPER_ADMIN` |
| `/worker` | Field Worker Task Queue & Before/After Evidence Upload | `FIELD_WORKER`, `SUPER_ADMIN` |
| `/admin` | Super Admin Role, Zone & Audit Log Management | `SUPER_ADMIN` |

---

## Environment Variables

Copy `.env.example` to `.env` (and configure `frontend/.env` for Vite):

| Variable | Where Used | Purpose |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Frontend | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Frontend | Supabase publishable anon key |
| `VITE_API_BASE_URL` | Frontend | Optional external Spring Boot API base URL (leave empty on Vercel / Supabase mode) |
| `VITE_GOOGLE_MAPS_API_KEY` | Frontend | Optional Google Maps JS API key |
| `GNEWS_API_KEY` | Vercel Function / Backend | Live GNews API key for `/api/v1/news` |
| `AI_SERVICE_URL` | Vercel Binding / Backend | Injected automatically by Vercel Services (`vercel.json`) or set to `http://localhost:8000` locally |
| `YOLO_MODEL_PATH` | AI Service | Optional path to a YOLOv8 `.pt` model file |
| `SPRING_PROFILES_ACTIVE` | Backend | `local` (H2), `prod` (PostgreSQL/PostGIS + Redis), or `mysql` |
| `JWT_SECRET` | Backend | 32+ char JWT signing secret for Spring Boot auth |

---

## Supabase Database Setup

1. Create a Supabase project and open **SQL Editor**.
2. Paste and run [database/migrations/supabase_full_schema.sql](file:///Users/ommishra/Downloads/helo/database/migrations/supabase_full_schema.sql) (creates `city_zones`, `departments`, `hospitals`, `profiles`, `potholes`, `civic_issues`, `issue_images`, `issue_status_history`, `issue_supports`, `notifications`, `audit_logs`, RLS policies, `road-report-images` storage bucket, realtime publication, and initial Lucknow seed data).
3. If your database already existed earlier and you want to update hospitals and seed `civic_issues`, run [database/migrations/supabase_seed_lucknow_live.sql](file:///Users/ommishra/Downloads/helo/database/migrations/supabase_seed_lucknow_live.sql).
4. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `frontend/.env` (and in Vercel Project Environment Variables).

---

## Local Development

### Option 1: Quick Start (Frontend + Spring Boot Backend + AI Service)
```bash
./infra/scripts/start-local.sh
```
- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8080`
- AI Service: `http://localhost:8000`

### Option 2: Start Services Manually
1. **AI Microservice (FastAPI):**
   ```bash
   cd ai-service
   python3 -m venv .venv && source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn main:app --reload --port 8000
   ```
2. **Spring Boot Backend (Optional, `local` H2 profile):**
   ```bash
   cd backend
   mvn spring-boot:run
   ```
3. **Frontend (Vite):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

### Option 3: Vercel Services Local Runner
```bash
vercel dev
```
Runs `frontend` and internal `ai-service` together and injects the `AI_SERVICE_URL` service binding.

---

## Testing & Verification

```bash
# Frontend TypeScript check, production build & Vitest suite
cd frontend
npm run build
npm test

# Python AI Microservice tests
cd ai-service
.venv/bin/pytest -v

# Spring Boot backend tests
cd backend
mvn test
```

---

## Deployment

### Vercel Multi-Service Deployment (Recommended)
The root [vercel.json](file:///Users/ommishra/Downloads/helo/vercel.json) configures a multi-service Vercel project:
- **`frontend`** (`root: "frontend"`, `framework: "vite"`) — public on `/(.*)`, bound to `ai-service` via `AI_SERVICE_URL`.
- **`ai-service`** (`root: "ai-service"`, `framework: "fastapi"`, `entrypoint: "main:app"`) — internal service called by [frontend/api/v1/issues/ai/scan.js](file:///Users/ommishra/Downloads/helo/frontend/api/v1/issues/ai/scan.js).

When importing on Vercel:
1. Keep **Root Directory** as `.` (repo root).
2. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `GNEWS_API_KEY` in Vercel Environment Variables.
3. Add your deployed Vercel domain to **Supabase → Authentication → URL Configuration**.

### Docker Compose
```bash
docker compose up --build
```
Runs PostGIS (`5432`), Redis (`6379`), `ai-service` (`8000`), `backend` (`8080`), and `frontend` (`3000`).

---

## Demo Accounts & Transparency Disclaimers

- **Demo Credentials (Password: `CityPulse@2026`):**
  - Citizen: `citizen@citypulse.demo`
  - Municipal Authority: `authority@citypulse.demo`
  - Field Worker: `worker@citypulse.demo`
  - Super Admin: `admin@citypulse.demo`
  *(In live Supabase Auth mode, users must be registered or created in Supabase `auth.users` + `public.profiles`.)*
- **Disclaimers:**
  - All pilot/demo records are labeled `Pilot Sample` / `DEMO DATA`.
  - AI scanner predictions, weather-based waterlogging/tree-fall estimates, black-spot scores, and road safety scores (`0–100`) are **advisory indicators**, not official government certifications or IMD/UP Police alerts.
  - External links on `/government-portals` point to independent Uttar Pradesh government portals; CityPulse is not officially affiliated with the Government of Uttar Pradesh.
