# Aditya's Portfolio

A **dynamic, production-ready portfolio website** with a React frontend and a
lightweight **Hono (Node.js)** API. The backend is tuned to run comfortably on
**Render's free tier** — fast cold starts, aggressive caching, and a single
aggregated load-time request.

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | React 19, Vite (pre-rendered), Tailwind CSS + CSS Modules |
| **Backend** | Hono (Node.js 24 LTS, TypeScript) |
| **ORM** | Drizzle ORM |
| **Database** | Neon PostgreSQL (serverless HTTP driver) |
| **Auth/CMS** | JWT cookie + server-rendered admin (hono/jsx) |
| **Email** | Nodemailer (Gmail SMTP) |
| **Containerization** | Docker, Docker Compose |
| **CI/CD** | GitHub Actions |

## ✨ Features

- **Content Management**: Edit projects, skills, certifications, experience, and
  education from a built-in CMS at `/admin`.
- **Contact Form**: Submissions saved to the DB with email notification, a
  per-IP rate limit, and silent spam drops (honeypot field + minimum fill time).
- **Efficient loads**: Pages are pre-rendered at build time from a content
  snapshot, then refreshed with one `/api/portfolio/content/` request
  (cached, ETag/304, gzip/br compression).
- **Project Filtering**: Filter the archive by category.
- **Responsive Design**: Mobile-first, with scroll animations built on
  IntersectionObserver and CSS.

## 🚀 Quick Start

### Prerequisites
- Node.js 24+ (LTS)
- A Neon Postgres database (free tier) — or any Postgres reachable via the Neon driver
- OR: Docker & Docker Compose

### Using Docker

```bash
git clone https://github.com/adityatawde9699/Aditya-s.-tawde.git
cd Aditya-s.-tawde

cp server/.env.example server/.env   # fill in DATABASE_URL, JWT_SECRET, ADMIN_*, email
docker compose up --build
```

Access:
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:8000/api/
- **Admin / CMS**: http://localhost:8000/admin/

### Manual Setup

#### Backend (Hono)
```bash
cd server
cp .env.example .env          # configure DATABASE_URL, JWT_SECRET, ADMIN_USERNAME, ADMIN_PASSWORD
npm install
npm run db:migrate            # create tables
npm run db:seed               # seed portfolio content + admin user
npm run dev                   # http://localhost:8000
```

#### Frontend (React)
```bash
cd client
npm install
npm run dev
```

## 🧪 Testing

```bash
cd server && npm test             # API, CMS, auth, contact form (database mocked)
cd client && npm run test -- --run
cd client && npm run lint
```

CI (`.github/workflows/ci.yml`) runs these on every push and pull request,
builds both packages, and fails on high-severity `npm audit` findings in
production dependencies. Dependabot opens weekly update PRs.

## 📝 Content and pre-rendering

The portfolio content follows the supplied final resume and evidence review:
student status, evaluated NLP/ML projects with dataset context, and the completed
IBM Generative AI Engineering Professional Certificate, highlighted separately
above all 18 original course certificates. The résumé link opens
`client/public/Aditya_Tawde_Resume.pdf`; the supplied DOCX next to it stays
available as a download. After editing the DOCX, export the PDF again:
`cd client/public && soffice --headless --convert-to pdf Aditya_Tawde_Resume.docx`.

Each case study's role, screenshot, diagram and which of the two shows first are
set in the CMS under Projects. A screenshot is an `https://` image link or a file
in `client/public/`, such as `/images/screens/sonara.webp`. Diagrams draw the
project's system flow steps; the diagram field only picks the drawing style. The live link
can be shown as is, marked "sign-in needed", or hidden while a demo is down.
Key notes that start with a number are shown as large results. The skills section
finds its projects by searching their text, so it needs no upkeep.

A case-study page has up to nine sections (overview, problem, approach, architecture,
implementation, challenges, results, lessons, future) and hides the empty ones. Lists
are typed one item per line with parts separated by `|`; the form shows the format.
Features and plans say Built, In progress, Planned or Research idea, a result is marked
"Measured" only when it says how, and every picture says whether it is a screenshot,
chart or concept.

The hero introduction, Focus list and "How I work" are under Introduction and
How I work in the CMS. The site holds no content of its own: everything comes from the database.
Deploy the server before the site when both change: a build stops if the server is
older than the site. A build reads it from the live API (or `VITE_API_URL` / `API_ORIGIN`) and stops if
it cannot, which leaves the published site as it is. `server/src/db/content.json`
is a copy used to fill an empty database, by the tests and by CI; refresh it with
`cd server && npm run db:export-content`.

`cd client && npm run build` creates fully rendered HTML for the homepage,
archive, and each curated case study, including page-specific titles,
descriptions, canonical URLs, social metadata, JSON-LD, and a generated sitemap.
React hydrates these pages for interactive controls and subsequent CMS updates.
The static catalog is available without the API or JavaScript. CMS edits show
on the live site within about a minute. When `VERCEL_DEPLOY_HOOK_URL` is set on
the backend, each edit also triggers a Vercel rebuild a couple of minutes after
the last save. That refreshes the pre-rendered pages, link previews and
`sitemap.xml` (with `<lastmod>` from the CMS edit time), and gives new case
studies their own page. The CMS dashboard also has a "Rebuild site now" button.
Vercel and Nginx serve each route's generated HTML and use `404.html` for
unknown routes.

## 📁 Project Structure

```
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/      # UI components
│   │   ├── services/        # API client (content, warm-up, contact)
│   │   └── test/            # Vitest tests
│   └── Dockerfile
├── server/                 # Hono backend
│   ├── src/
│   │   ├── index.ts         # starts the HTTP server, graceful shutdown
│   │   ├── app.ts           # middleware (CORS, CSRF, CSP, compress) + routes
│   │   ├── config.ts        # env config
│   │   ├── db/              # schema, client, migrate, seed
│   │   ├── lib/             # cache, auth, mailer, sanitize, content mapping
│   │   ├── routes/          # portfolio (content), contact
│   │   └── admin/           # server-rendered CMS (hono/jsx)
│   ├── drizzle/             # generated SQL migrations
│   └── Dockerfile
├── docker-compose.yml
├── render.yaml
└── .github/workflows/ci.yml
```

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health/` | Health check / keep-warm |
| GET | `/api/portfolio/content/` | Everything the site renders, in one response |
| POST | `/api/contact/` | Submit contact form (5/hr/IP) |

The CMS lives at `/admin` (server-rendered; sign in at `/admin/login`, which
sets an httpOnly JWT cookie).

## 🔒 Environment Variables (`server/.env`)

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | Neon Postgres connection string |
| `JWT_SECRET` | Secret for signing admin JWTs |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | CMS login credentials |
| `RECIPIENT_EMAIL` | Where contact-form notifications go |
| `RESEND_API_KEY` / `EMAIL_FROM` | Resend HTTPS email API (needed on Render's free tier, which blocks SMTP) |
| `EMAIL_HOST_USER` / `EMAIL_HOST_PASSWORD` | Gmail SMTP fallback when no Resend key is set |
| `VERCEL_DEPLOY_HOOK_URL` / `PUBLISH_DELAY_SECONDS` | Rebuild the static site (pages, sitemap) after CMS edits |
| `PROD_CLIENT_URL` | Allowed CORS origin (frontend URL) |
| `CACHE_TTL_SECONDS` | Read-endpoint cache TTL (default 3600) |

The client uses `VITE_API_URL` (e.g. `http://localhost:8000/api`) to reach the backend.

## 📜 License

The code is MIT licensed (see [LICENSE](LICENSE)); feel free to use it as a
template for your own portfolio. The personal content (résumé, photos, and the
project and biography text) is not covered by that license.
