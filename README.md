# LeetCode Explorer

A LeetCode analytics app: log in, search a username, and see solved problems, contest rating, streak, acceptance rate, difficulty mix, weekly activity and rating history, and compare with another user.

**Live:** https://leet-code-explorer-sandy.vercel.app

## Status

| Area | Status |
|---|---|
| Landing page (animated, 3D cosmic background) | Done |
| Login / Signup (same route, form switches in place) | Done |
| Authentication (JWT, httpOnly refresh cookie, CSRF, logout) | Done |
| Dashboard with real data | Done |
| Django backend, PostgreSQL, deployed | Done |
| Google login (OAuth) | Planned |
| Forgot password, email verification | Planned |
| Compare Users page, Visual insights, Saved profiles | Planned |
| Python MCP server and AI Companion | Planned |

## Tech stack

**Frontend:** React 19, Vite, Tailwind CSS v4, React Router, Recharts, Lucide React, GSAP, Lenis, Three.js with React Three Fiber and Drei.

**Backend:** Django, Django REST Framework, Simple JWT (with token blacklist), django-cors-headers, dj-database-url, psycopg, gunicorn, requests. Dependencies are managed with uv.

**Database:** PostgreSQL on Neon.

**Hosting:** Vercel (frontend and a serverless proxy function), Render (Django).

## Architecture

```text
Browser
  |  /api/...
  v
Vercel  (frontend/api/index.js, a serverless proxy)
  |
  v
Django on Render
  |
  v
LeetCode GraphQL   (DATA_SOURCE=graphql)
  or alfa-leetcode-api   (DATA_SOURCE=alfa, optional fallback)
```

The browser only talks to the Vercel domain. The proxy forwards `/api/auth/*` and `/api/profile/*` to Django, so the refresh cookie is first-party and stays same-site. Routes are listed explicitly in `frontend/vercel.json`. If you add a new backend route, add a rule for it there too.

## Authentication

- Email and password signup and login.
- **Access token** (30 minutes) is kept in memory only, never in `localStorage`.
- **Refresh token** (7 days) lives in an `httpOnly` cookie (`lc_refresh`), `SameSite=Lax`, `Secure` in production, limited to the `/api/auth/` path.
- Refresh tokens **rotate** on every refresh, and used tokens are **blacklisted**. Logout blacklists the current one.
- Refresh and logout require a **CSRF token** (`GET /api/auth/csrf/`, sent back as `X-CSRFToken`).
- `/dashboard` is a protected route. A logged-in user opening `/login` is sent to the dashboard.

## Project structure

```text
LeetCode/
├── frontend/
│   ├── api/index.js         Vercel serverless proxy to Django
│   ├── vercel.json          rewrites for the proxy and the SPA fallback
│   └── src/
│       ├── api/             authClient.js, leetcodeClient.js
│       ├── components/      common, dashboard, landing, layout, login
│       ├── hooks/           useLeetCodeUser.js
│       ├── pages/           LandingPage, LoginPage, Dashboard
│       └── styles/          theme.css (design tokens)
└── backend/
    ├── config/              settings and urls
    ├── accounts/            signup, login, logout, refresh, me
    └── leetcode/            client.py, lc_graphql.py, services.py, views.py
```

## Routes

| Route | Page |
|---|---|
| `/` | Landing page |
| `/login` | Login and Signup |
| `/dashboard` | Profile dashboard (login required) |

## API

All routes need a valid access token except the auth routes.

| Method and path | Purpose |
|---|---|
| `GET /api/auth/csrf/` | Get a CSRF token |
| `POST /api/auth/signup/` | Create an account, returns `user` and `access`, sets the refresh cookie |
| `POST /api/auth/login/` | Log in, same response as signup |
| `POST /api/auth/token/refresh/` | New access token from the cookie (needs CSRF) |
| `POST /api/auth/logout/` | Blacklist the refresh token and clear the cookie (needs CSRF) |
| `GET /api/auth/me/` | The current user |
| `GET /api/profile/<username>/` | Normalized LeetCode profile |

The profile response contains name, avatar, country, solved counts, acceptance rate, streak, contest stats (or `null` if the user never took part in a contest), the last 6 attended contests, and 12 weeks of submission activity. Successful profiles are cached for 10 minutes, and a stale copy (up to one day) is served if the data source fails. Errors return `{"error": "..."}` with a matching status: 404 user not found, 429 rate limit, 502/504 upstream problems.

## Data source

`DATA_SOURCE` picks where Django gets LeetCode data:

- `graphql`: Django calls `https://leetcode.com/graphql` directly (`backend/leetcode/lc_graphql.py`). This is what production uses.
- `alfa` (the default in code): Django calls an [alfa-leetcode-api](https://github.com/alfaarghya/alfa-leetcode-api) instance set in `LEETCODE_API_BASE`, with retries for services that are waking up.

The GraphQL queries are based on alfa-leetcode-api, which is MIT licensed. This is an unofficial use of LeetCode's GraphQL endpoint, so queries and rate limits can change without notice.

## Running locally

Two servers run at the same time.

**1. Backend**

Create `backend/.env`:

```text
DATA_SOURCE=graphql
```

```powershell
cd backend
uv sync
uv run python manage.py migrate
uv run python manage.py runserver
```

Runs on `http://127.0.0.1:8000` with a local SQLite database.

**2. Frontend**

```powershell
cd frontend
npm install
npm run dev
```

Runs on `http://localhost:5173`. The Vite dev server proxies `/api` to Django, so cookies work the same way as in production.

## Environment variables

**Backend**

| Variable | Purpose |
|---|---|
| `DJANGO_SECRET_KEY` | Secret key (required in production) |
| `DJANGO_DEBUG` | `False` in production |
| `DJANGO_ALLOWED_HOSTS` | Comma-separated hosts, for example `.onrender.com` |
| `CSRF_TRUSTED_ORIGINS` | The deployed frontend origin |
| `CORS_ALLOWED_ORIGINS` | Extra allowed origins (optional) |
| `DATABASE_URL` | PostgreSQL connection string (SQLite is used if unset) |
| `DATA_SOURCE` | `graphql` or `alfa` |
| `LEETCODE_API_BASE` | Only needed when `DATA_SOURCE=alfa` |

**Frontend**

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Optional. Defaults to `/api` (same-origin), which is what you want |

Never commit `.env` files.

## Deployment notes

- **Vercel:** Root Directory is `frontend`. The serverless function in `frontend/api/` and `vercel.json` handle the proxy and the SPA fallback.
- **Render:** Root Directory is `backend`. Build command is `pip install -r requirements.txt && python manage.py migrate`, and start command is `gunicorn config.wsgi:application --timeout 150`.
- Free Render services sleep after about 15 minutes without traffic, so the first request after a break can take around a minute.

## Notes and limitations

- Weekly activity counts **submissions**, not solved problems, because that is what LeetCode's calendar provides. The calendar covers the current year.
- Design elements that LeetCode data cannot support (yearly target, peer percentile, weekly quest) are intentionally left out.
- "Continue with Google" and "Forgot password" are not connected yet.
- Terms of Service and Privacy Policy in the signup form are text only.

## Credits

[alfa-leetcode-api](https://github.com/alfaarghya/alfa-leetcode-api) by alfaarghya (MIT) was the original data source and the reference for the GraphQL queries.
