# Collegegram

An Instagram-style social media platform built as the team project of the
[Rahnema College](https://rahnemacollege.com/) software development bootcamp
(autumn 2026, team of four). The interface is in Persian (RTL).

**Live demo:** https://collegegram.ir

## Screenshots

| Explore and search | Profile |
| --- | --- |
| ![Explore and search](docs/screenshots/explore.png) | ![Profile](docs/screenshots/profile.png) |
| **Create post (crop and edit)** | **Direct messages** |
| ![Create post](docs/screenshots/newpost.png) | ![Chat](docs/screenshots/chat.png) |

## Features

- **Accounts:** registration with email verification, login with password or one-time code (OTP), password reset, JWT-based sessions, profile editing with avatar upload.
- **Posts:** multi-image posts, hashtags, likes, comments (with comment likes), saved posts, post sharing.
- **Stories:** time-limited stories with view tracking and a close-friends audience.
- **Social graph:** follow and follow-request flow for private accounts, blocking, close friends, followers/following lists.
- **Discovery:** personalized feed, explore page, search with search history, tag pages.
- **Notifications and chat:** in-app notifications and direct messaging between users.
- **Security and robustness:** request validation with Zod, rate limiting, bcrypt password hashing, centralized error handling.

## Tech stack

| Area | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router, React Hook Form, Zod, Tailwind CSS |
| Backend | Node.js, Express 5, TypeScript, Zod, JWT, bcrypt, Multer + Sharp (image uploads), Nodemailer |
| Database | PostgreSQL 16, Drizzle ORM with SQL migrations |
| API docs | OpenAPI / Swagger UI |
| Testing | Vitest, Supertest |
| DevOps | Docker and Docker Compose, Nginx, GitLab CI/CD with automated deployment to a VPS over SSH, Mailpit for local email testing |

## Architecture

The repository is a monorepo with two apps:

```
apps/
  api/   Express REST API (TypeScript)
    src/routes/        HTTP layer: routing and request/response handling
    src/services/      business logic
    src/repositories/  database access (Drizzle ORM)
    src/validators/    Zod request schemas
    src/middleware/    auth, validation, rate limiting, uploads, error handling
    drizzle/           SQL migrations
  web/   React single-page application (Vite)
    src/pages/         route-level pages
    src/components/    UI components grouped by feature
    src/hooks/         data-fetching and UI hooks
    src/context/       auth, notifications, stories and post state
docker-compose.yml     full stack: db, migrations, api, web, mailpit
compose.production.yml production configuration
scripts/deploy.sh      deployment script used by the CI pipeline
```

The API follows a layered design (routes → services → repositories), so
business rules stay independent from HTTP and database details.

## Getting started

### Run everything with Docker

Requirements: Docker with Docker Compose.

```bash
git clone https://github.com/mojdefiroozbakht/collegegram.git
cd collegegram
cp deploy.env.example .env
# edit .env: set POSTGRES_PASSWORD, JWT_SECRET and OTP_SECRET to long random values,
# and set APP_URL (for example http://localhost)
docker compose up -d --build
```

- App: http://localhost (change `WEB_PORT` in `.env` if port 80 is taken)
- Emails sent by the app (verification, OTP) are caught by Mailpit: http://localhost:8025
- Database migrations run automatically before the API starts.

### Local development without Docker for the apps

Requirements: Node.js 22+, a PostgreSQL 16 database, and an SMTP test server.

```bash
# PostgreSQL and a local mail catcher
docker run -d --name collegegram-db -p 5432:5432 \
  -e POSTGRES_USER=collegegram -e POSTGRES_PASSWORD=collegegram -e POSTGRES_DB=collegegram postgres:16
docker run -d --name mailpit -p 1025:1025 -p 8025:8025 axllent/mailpit

# API (http://localhost:4000)
cd apps/api
cp .env.example .env      # then set JWT_SECRET and OTP_SECRET
npm ci
npm run db:migrate
npm run dev

# Web app (http://localhost:5173), in a second terminal
cd apps/web
npm ci
npm run dev
```

Interactive API documentation is served at http://localhost:4000/api/docs.

## Testing

```bash
cd apps/api
npm run typecheck
npm test            # Vitest + Supertest
```

The CI pipeline runs type checks and tests for the API against a PostgreSQL 16
service, and lint plus a production build for the web app.

## CI/CD

`.gitlab-ci.yml` defines three jobs: `api-check`, `web-check`, and
`deploy-production`. Every merge to `main` that passes both checks is deployed
automatically: the pipeline connects to the server over SSH, pulls the latest
code, and runs `scripts/deploy.sh`, which builds the Docker images, waits for the
database to be healthy, runs migrations, and restarts the services.

The project was developed on the team's GitLab instance; this repository is a
copy of it on GitHub, so the pipeline does not run here.

## Team

Built by a team of four Rahnema College bootcamp participants. Every member worked
across both the frontend and the backend.


## License

This project was created for educational purposes as part of the Rahnema College bootcamp.
