# CityPulse Infrastructure & Live Deployment

## 1. Environment Bootstrap
```bash
./infra/scripts/generate-env.sh
```
This creates a local `.env` (gitignored) with generated `JWT_SECRET` and `POSTGRES_PASSWORD`.

## 2. Using MySQL & MySQL Workbench (Local or Cloud)
The backend includes a `mysql` Spring profile (`application-mysql.yml`) that automatically creates all 13 tables in MySQL and seeds Lucknow pilot data.

1. Update `.env`:
   ```env
   SPRING_PROFILES_ACTIVE=mysql
   MYSQL_HOST=localhost
   MYSQL_PORT=3306
   MYSQL_DB=citypulse
   MYSQL_USER=root
   MYSQL_PASSWORD=your_mysql_password
   ```
2. Restart `./infra/scripts/start-local.sh`.
3. Open **MySQL Workbench** → connect to `localhost:3306` → inspect schema `citypulse`.

## 3. Going Live on the Internet (Vercel + Render + Cloud MySQL)
1. **Cloud MySQL (viewable in MySQL Workbench)**: Create a free MySQL database on **Aiven** or **Railway**, and connect MySQL Workbench to its host/port/user/password.
2. **Backend & AI Service (Render Blueprint)**:
   - Push this repo to GitHub.
   - In Render: **New → Blueprint** → select your repo (uses `render.yaml`).
   - Fill in `MYSQL_HOST`, `MYSQL_USER`, `MYSQL_PASSWORD`, `GNEWS_API_KEY`, and `CORS_ALLOWED_ORIGINS` (`https://<your-app>.vercel.app`).
   - Note: prefix `AI_SERVICE_URL` with `https://` if Render sets `hostport` without scheme.
3. **Frontend (Vercel)**:
   - Import the repo in Vercel with **Root Directory** = `frontend`.
   - Set `VITE_API_BASE_URL` = `https://<your-render-backend>.onrender.com` and `GNEWS_API_KEY`.
   - Deploy!

## 4. Docker Compose (Self-Hosted Full Stack with PostGIS & Redis)
```bash
docker compose up --build
```
- Frontend (nginx + `/api`, `/uploads`, `/ws` reverse proxy): `http://localhost:3000`
- Backend API: `http://localhost:8080`
- AI Service: `http://localhost:8000`
