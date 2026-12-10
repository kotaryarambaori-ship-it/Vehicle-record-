# Vehicle Record

Hindi-first vehicle record and stolen-vehicle sighting register.

## Features
- Search registered records by vehicle registration number.
- Admin-key protected create, edit, and delete.
- Vehicle statuses: normal, stolen, recovered.
- Sighting timeline with user-entered place and timestamp.
- PostgreSQL persistence and health endpoint at /api/health.
- No private owner lookup and no false live GPS tracking.

## Deploy on Render
1. Create a PostgreSQL database and copy its **Internal Database URL** into `DATABASE_URL`.
2. Set a long random `ADMIN_API_KEY` in the web service environment.
3. Create a Render Web Service from this repository. Build: `npm install`; Start: `npm start`.
4. After deployment, check `/api/health` for `database: connected`.

Do not commit database URLs or admin keys. Vehicle plate searches only show records intentionally entered into this app. A registration number alone cannot reveal a vehicle's live GPS position or private registered-owner details.
