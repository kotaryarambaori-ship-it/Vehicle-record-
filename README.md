# Vehicle Record

Hindi-first vehicle record register with a public web-search feature.

## Features
- Search the app's PostgreSQL records by Indian vehicle registration number.
- Search public web pages through LangSearch and show source links/snippets.
- Mark public web results as unverified leads; users must inspect the original source.
- Admin-key protected create, edit, and delete.
- Vehicle statuses: normal, stolen, recovered.
- Sighting timeline with user-entered place and timestamp.
- PostgreSQL persistence and health endpoint at /api/health.
- No private registered-owner lookup and no false live GPS tracking.

## Render environment variables
1. `DATABASE_URL` — PostgreSQL Internal Database URL.
2. `ADMIN_API_KEY` — a long private admin key.
3. `LANGSEARCH_API_KEY` — API key from https://langsearch.com/ for public web search.

Never commit secrets. Node 20+ provides the built-in fetch API.

## Government data
No government vehicle-data API is connected in this release. Parivahan/VAHAN information must only be integrated through an API or access arrangement officially authorized for this use. Do not scrape protected portals or bypass CAPTCHA/login controls.

## Important limits
Public search results do not prove that a page refers to the same vehicle. A registration number alone cannot reveal a vehicle's live GPS position or private registered-owner details. Save only information that has been independently checked and is lawful to retain.
