# CityPulse — Architecture & API Specification

## 1. System Overview
CityPulse is a three-tier civic intelligence platform designed for Gurugram, Haryana and architected to scale across Indian municipalities via `city_zones` and `departments`.

- **Frontend (`frontend/`)**: React 19, TypeScript, Tailwind CSS, React Router, Recharts, Google Maps JS API (with interactive offline Gurugram GIS fallback).
- **Backend (`backend/`)**: Java 21+, Spring Boot 3.4, Spring Security (JWT + RBAC), Spring Data JPA, Flyway, PostgreSQL/PostGIS (`prod` profile) & H2 (`local` profile), Redis caching (`prod`), STOMP WebSockets (`/ws`).
- **AI Microservice (`ai-service/`)**: Python FastAPI with computer vision classification, perceptual dHash + Haversine duplicate detection, and weekly intelligence report generation.

## 2. Database Schema (`database/migrations/V1__init_schema.sql`)
Normalized 13-table schema:
`roles`, `departments`, `city_zones`, `users`, `civic_issues`, `issue_images`, `issue_supports`, `issue_assignments`, `issue_status_history`, `issue_verifications`, `notifications`, `audit_logs`, `ai_analysis_results`.

## 3. Lifecycle & RBAC Rules
`REPORTED -> AI_ANALYZED -> VERIFIED -> ASSIGNED -> IN_PROGRESS -> RESOLUTION_SUBMITTED -> CITIZEN_VERIFICATION -> RESOLVED` (or `REOPENED` on citizen dispute).
- Citizens cannot assign workers or mark issues `RESOLVED` directly.
- AI outputs carry `is_verified_fact: false` and require explicit confirmation.
- Public issue endpoints mask/omit personal citizen identifiers (`Citizen Sensor #<id>`).

## 4. Core REST Endpoints
- `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
- `GET /api/v1/issues`, `POST /api/v1/issues`, `GET /api/v1/issues/{id}`
- `POST /api/v1/issues/ai/scan`, `POST /api/v1/issues/duplicates/check`
- `POST /api/v1/issues/{id}/support`, `POST /api/v1/issues/{id}/assign`, `PATCH /api/v1/issues/{id}/status`
- `POST /api/v1/issues/{id}/verify`, `PATCH /api/v1/issues/{id}/classification`, `POST /api/v1/issues/{id}/images`
- `GET /api/v1/analytics/summary`, `GET /api/v1/zones`, `GET /api/v1/departments`
- `GET /api/v1/notifications`, `PATCH /api/v1/notifications/{id}/read`
- `GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/{id}`, `POST /api/v1/admin/departments`, `POST /api/v1/admin/zones`, `GET /api/v1/admin/audit-logs`
