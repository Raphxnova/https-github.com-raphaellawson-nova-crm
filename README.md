# Nova CRM

Nova CRM is a Next.js frontend with a separate Express API and PostgreSQL persistence.

## Requirements

- Node.js 22 or newer
- PostgreSQL
- npm

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in the values. Never commit real credentials.

3. Initialize the database:

   ```bash
   npm run db:init
   ```

4. Start the frontend:

   ```bash
   npm run dev
   ```

5. In a second terminal, start the API:

   ```bash
   npm run dev:api
   ```

The API health endpoint is `/api/health` on the configured API port (default `4000`).

## Verification

```bash
npm test
npm run build
```

Pull requests and pushes to `main`, `staging`, and `dev` run the same checks through GitHub Actions.

## Deployment checklist

- Configure a strong `JWT_SECRET` (at least 32 characters).
- Configure `DATABASE_URL` or the individual PostgreSQL connection variables.
- Set `CORS_ORIGIN` to the exact HTTPS frontend origins in production.
- Confirm PostgreSQL TLS settings for the hosting provider.
- Configure HTTPS, health checks, backups, log retention, and monitoring at the hosting provider.
- Test registration, login, per-user contact/deal isolation, and database recovery in staging.
- Configure external integrations only through the hosting platform's secret manager.
- Run a complete staging acceptance test before production deployment.

This repository does not itself prove that the separately hosted Floot apps or external integrations are connected or production-ready.
