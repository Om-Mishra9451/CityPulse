# CityPulse — Intelligent Civic Problem-Solving Platform

> *"Every citizen becomes a sensor for their city."*  
> Initial Pilot: **Gurugram, Haryana, India**

## Modules
- `frontend/` — React + TypeScript + Tailwind CSS + Recharts + STOMP WebSockets + Interactive City Map (13 screens + Vitest suite)
- `backend/` — Java 21+ / Spring Boot REST + JWT + RBAC + WebSockets + Priority Engine + Flyway + AI Microservice Integration
- `ai-service/` — Python FastAPI Computer Vision Scanner, Duplicate Detector, Weekly City Digest
- `database/migrations/` — PostgreSQL + PostGIS normalized schema & Gurugram pilot seed
- `infra/` — Kubernetes manifests (`infra/k8s/`), env bootstrap & local runner (`infra/scripts/`)
- `.github/workflows/ci.yml` & `docker-compose.yml` — Containerized stack & CI checks

## Local Development

### Quick Start (All 3 Services)
```bash
./infra/scripts/start-local.sh
```
Frontend: `http://localhost:5173` · Backend: `http://localhost:8080` · AI Service: `http://localhost:8000`

### Or Start Manually

#### 1. Start AI Microservice (FastAPI)
```bash
cd ai-service
.venv/bin/uvicorn main:app --reload --port 8000
```

### 2. Start Spring Boot Backend (`local` profile with seeded Gurugram pilot)
```bash
cd backend
mvn spring-boot:run
```

### 3. Start Frontend (Vite)
```bash
cd frontend
npm run dev
```

### Demo Accounts (Password: `CityPulse@2026`)
- Citizen: `citizen@citypulse.demo`
- Municipal Authority: `authority@citypulse.demo`
- Field Worker: `worker@citypulse.demo`
- Super Admin: `admin@citypulse.demo`
