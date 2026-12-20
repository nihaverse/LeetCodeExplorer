# LeetCode Explorer

Turn a LeetCode username into a clear picture of progress: solved problems, contest rating, streaks, difficulty mix, weekly rhythm and head-to-head comparisons.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Django](https://img.shields.io/badge/Django-REST_Framework-092E20?logo=django&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)
![Vercel](https://img.shields.io/badge/Frontend-Vercel-000000?logo=vercel&logoColor=white)
![Render](https://img.shields.io/badge/Backend-Render-46E3B7?logo=render&logoColor=black)

**Live demo:** <https://leet-code-explorer-sandy.vercel.app>

## Contents

- [Features](#features)
- [Roadmap](#roadmap)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Authentication](#authentication)
- [Project structure](#project-structure)
- [Routes](#routes)
- [API](#api)
- [Data source](#data-source)
- [Getting started](#getting-started)
- [Google Cloud setup](#google-cloud-setup)
- [Environment variables](#environment-variables)
- [Deployment](#deployment)
- [Notes and limitations](#notes-and-limitations)
- [Credits](#credits)

## Features

- **Sign in with Google.** No passwords are stored. The Google ID token is verified on the backend.
- **Profile dashboard.** Solved counts, acceptance rate, streak, difficulty mix, contest rating and history, and 12 weeks of submission activity.
- **Compare users.** Put up to four profiles side by side with a scoreboard, charts and coaching tips. The usernames live in the URL, so a comparison can be shared.
- **Visual insights.** Daily submission rhythm, trends, topic momentum and a consistency score for one profile.
- **Resilient sessions.** A sleeping or slow server never logs you out by mistake. See [Authentication](#authentication).
- **Landing page** with an animated 3D cosmic background, and a static [privacy policy](frontend/public/privacy.html).

## Roadmap

- Python MCP server and an AI Companion built on top of the profile data.

## Tech stack

| Layer | Technology |
| :--- | :--- |
| Frontend | React 19, Vite, Tailwind CSS v4, React Router, Recharts, Lucide React, GSAP, Lenis, Three.js with React Three Fiber and Drei, Google Identity Services |
| Backend | Django, Django REST Framework, Simple JWT (with token blacklist), google-auth, django-cors-headers, dj-database-url, psycopg, gunicorn, requests |
| Database | PostgreSQL on Neon (SQLite for local development) |
| Hosting | Vercel (frontend and a serverless proxy function), Render (Django) |
| Tooling | `uv` for Python dependencies |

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

The browser only talks to the Vercel domain. The proxy forwards `/api/auth/*`, `/api/profile/*`, `/api/insights/*` and `/api/topics/*` to Django, so the refresh cookie is first-party and stays same-site. Routes are listed explicitly in `frontend/vercel.json`. If you add a new backend route, add a rule for it there too.

The proxy stops waiting for Django after 55 seconds and answers with a clear 504. It logs the method, path, status and duration of each request, and never cookies, headers or bodies. When the upstream answers 429 or 403, it also logs a few response headers and the body size, to show who blocked the request.

## Authentication

- **Google only.** Django verifies the ID token (signature, expiry, audience and a verified email), then finds or creates the user by email.
- **Tokens stay out of storage.** The 30-minute access token lives in memory. The 7-day refresh token lives in an `httpOnly` cookie, rotates on every refresh, and the old one is blacklisted.
- **CSRF protection** on refresh, logout and the Google redirect.
- **Three session states** (`authed`, `anon`, `unavailable`), so a network error or a sleeping server never looks like a logout.
- **Retries only where they are safe.** The CSRF `GET` is retried. Refresh, logout and sign-in are never repeated blindly.
- **Safe logout** that cannot race with a token refresh.

The full design, with the sign-in flow, retry policy, timeouts and trade-offs, is in [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md).

## Project structure

```text
LeetCodeExplorer/
├── backend/
│   ├── config/               settings, urls, wsgi and asgi
│   ├── accounts/             Google sign-in, refresh, logout, me
│   ├── leetcode/             LeetCode data: client, GraphQL queries, services, views
│   ├── manage.py
│   └── requirements.txt
├── frontend/
│   ├── api/
│   │   └── index.js          Vercel serverless proxy to Django
│   ├── public/
│   │   └── privacy.html      static privacy policy page
│   ├── src/
│   │   ├── api/              authClient.js, leetcodeClient.js
│   │   ├── assets/           images
│   │   ├── components/
│   │   │   ├── common/       Button, Loader, ErrorMessage, ProtectedRoute, PublicOnlyRoute
│   │   │   ├── compare/      scoreboard, roster, radar, velocity and coaching
│   │   │   ├── dashboard/    profile card, stats and charts
│   │   │   ├── insights/     contribution field, trends and topic momentum
│   │   │   ├── landing/      hero, 3D scene and smooth scrolling
│   │   │   ├── layout/       sidebar, top navbar and mobile navigation
│   │   │   └── login/        Google button, login form and visuals
│   │   ├── hooks/            useLeetCodeUser, useComparedProfiles, useInsights, useTopics, useLogout
│   │   ├── pages/            LandingPage, LoginPage, Dashboard, Compare, Insights
│   │   ├── styles/           theme.css (design tokens)
│   │   ├── utils/            compare.js, helpers.js, insights.js
│   │   ├── App.jsx           routes
│   │   └── main.jsx
│   └── vercel.json           rewrites for the proxy and the SPA fallback
├── docs/
│   └── AUTHENTICATION.md
└── README.md
```

## Routes

| Route | Page |
| :--- | :--- |
| `/` | Landing page |
| `/login` | Sign in with Google (Login and Sign Up show the same Google button) |
| `/dashboard` | Profile dashboard (login required) |
| `/compare` | Compare up to 4 profiles (login required). Usernames live in the URL: `/compare?users=a,b` |
| `/insights` | Submission rhythm for one profile (login required): `/insights?user=name` |
| `/privacy.html` | Privacy policy (static page) |

## API

All routes need a valid access token except the auth routes.

| Method and path | Purpose |
| :--- | :--- |
| `GET /api/auth/csrf/` | Get a CSRF token |
| `POST /api/auth/google/redirect/` | Used by the web app. Google posts its form (`credential` and `g_csrf_token`) here. On success it sets the refresh cookie and redirects (`303`) to `/dashboard`. On failure it redirects to `/login?error=<code>` |
| `POST /api/auth/google/` | JSON variant of the same sign-in, not used by the web app. Body `{ "credential": "<Google ID token>" }`. Returns `user` and `access` and sets the refresh cookie. Returns `503` if Google's certificates cannot be fetched |
| `POST /api/auth/token/refresh/` | New access token from the cookie (needs CSRF). Returns `401` if the session or the user no longer exists |
| `POST /api/auth/logout/` | Blacklist the refresh token and clear the cookie (needs CSRF) |
| `GET /api/auth/me/` | The current user |
| `GET /api/profile/<username>/` | Normalized LeetCode profile |
| `GET /api/insights/<username>/` | Daily submission counts for the last 84 days (UTC), plus the total of the 84 days before that |
| `GET /api/topics/<username>/` | All-time solve counts per topic (only topics with solves) |

The profile response contains name, avatar, country, solved counts, acceptance rate, streak, contest stats (or `null` if the user never took part in a contest), the last 6 attended contests, and 12 weeks of submission activity.

Successful profile, insights and topics responses are cached for 10 minutes, and a stale copy (up to one day) is served if the data source fails. Errors return `{"error": "..."}` with a matching status: `404` user not found, `429` rate limit, `502` and `504` upstream problems.

## Data source

`DATA_SOURCE` picks where Django gets LeetCode data:

- `graphql`: Django calls `https://leetcode.com/graphql` directly (`backend/leetcode/lc_graphql.py`). This is what production uses.
- `alfa` (the default in code): Django calls an [alfa-leetcode-api](https://github.com/alfaarghya/alfa-leetcode-api) instance set in `LEETCODE_API_BASE`, with retries for services that are waking up.

The GraphQL queries are based on `alfa-leetcode-api`, which is MIT licensed. This is an unofficial use of LeetCode's GraphQL endpoint, so queries and rate limits can change without notice.

## Getting started

Two servers run at the same time. Restart both after changing a `.env` file, because they only read it at startup. You need a Google OAuth Client ID first: see [Google Cloud setup](#google-cloud-setup).

### 1. Backend

Create `backend/.env`:

```env
DATA_SOURCE=graphql
GOOGLE_CLIENT_ID=<your-client-id>.apps.googleusercontent.com
```

Run the server:

```powershell
cd backend
uv sync
uv run python manage.py migrate
uv run python manage.py runserver
```

It runs on `http://127.0.0.1:8000` with a local SQLite database.

### 2. Frontend

Create `frontend/.env`:

```env
VITE_GOOGLE_CLIENT_ID=<your-client-id>.apps.googleusercontent.com
```

```powershell
cd frontend
npm install
npm run dev
```

It runs on `http://localhost:5173`. The Vite dev server proxies `/api` to Django, so cookies and the Google redirect work the same way as in production.

## Google Cloud setup

1. Create a Google Cloud project and configure **Google Auth Platform**: app name, support email, audience **External**.
2. Scopes: only `openid`, `email` and `profile`.
3. Create an **OAuth client ID** of type **Web application** and add:
   - **Authorized JavaScript origins** (no path, no trailing slash): `http://localhost:5173` and your deployed frontend URL.
   - **Authorized redirect URIs** (exact match, with the trailing slash): `http://localhost:5173/api/auth/google/redirect/` and `https://<your-frontend>/api/auth/google/redirect/`.
4. On the **Branding** page, set the homepage and the privacy policy URL (`https://<your-frontend>/privacy.html`).
5. **Publish the app** (In production) so any Google account can sign in. While it is in Testing, only listed test users can.

The sign-in flow needs only the **Client ID**, which is public. The client secret is not used and must never be committed.

## Environment variables

### Backend

| Variable | Purpose |
| :--- | :--- |
| `DJANGO_SECRET_KEY` | Secret key (required in production) |
| `DJANGO_DEBUG` | `False` in production |
| `DJANGO_ALLOWED_HOSTS` | Comma-separated hosts, for example `.onrender.com` |
| `CSRF_TRUSTED_ORIGINS` | The deployed frontend origin |
| `CORS_ALLOWED_ORIGINS` | Extra allowed origins (optional) |
| `DATABASE_URL` | PostgreSQL connection string (SQLite is used if unset) |
| `GOOGLE_CLIENT_ID` | Google OAuth Client ID, used to verify ID tokens (public value) |
| `DATA_SOURCE` | `graphql` or `alfa` |
| `LEETCODE_API_BASE` | Only needed when `DATA_SOURCE=alfa` |

### Frontend

| Variable | Purpose |
| :--- | :--- |
| `VITE_GOOGLE_CLIENT_ID` | The same Google Client ID, used by the sign-in button |
| `VITE_API_BASE_URL` | Optional. Defaults to `/api` (same-origin), which is what you want |

> **Note:** Never commit `.env` files. The Google Client ID is public, but keep it out of the repo anyway so each environment sets its own.

## Deployment

- **Vercel:** Root Directory is `frontend`. The serverless function in `frontend/api/` and `vercel.json` handle the proxy and the SPA fallback. Set `VITE_GOOGLE_CLIENT_ID` as a non-secret (Config) variable, and redeploy after changing it, because Vite reads it at build time.
- **Render:** Root Directory is `backend`. The build command is `pip install -r requirements.txt && python manage.py migrate`, and the start command is `gunicorn config.wsgi:application --timeout 150`. After adding a dependency, regenerate `requirements.txt` with `uv export --no-hashes --no-dev -o requirements.txt`.

## Notes and limitations

- **Free-tier cold starts.** Render's free services sleep after about 15 minutes without traffic, so the first request after a break can take around a minute. While the service is asleep or waking up, Render can also briefly answer `429`. The app shows a "server may be waking up" message, retries the CSRF request with growing waits, and gives the Retry button a short cooldown.
- **Google only.** There is no email-and-password login or password reset. If Google is unavailable, nobody can sign in.
- **Submissions, not solved problems.** Weekly activity and insights are built from LeetCode's submission calendar, which counts submissions per UTC day. A submission near midnight can land on the neighbouring day, and the calendar covers the current year.
- **Topic counts are all-time**, because LeetCode does not date them. One problem can count under several topics.
- **Consistency score** is this project's own formula: 60% active-day coverage, 25% longest streak (full marks at 14 days) and 15% steady weeks (7-day blocks with 3 or more active days).
- **Left out on purpose:** design elements that LeetCode data cannot support (yearly target, peer percentile, weekly quest).
- **Refresh token rotation.** If a refresh succeeds on the server but its response never reaches the browser, the browser keeps the old, now blacklisted token and the user has to sign in again. Refresh is not retried automatically, to avoid losing tokens in exactly this way.

## Credits

[alfa-leetcode-api](https://github.com/alfaarghya/alfa-leetcode-api) by alfaarghya (MIT) was the original data source and the reference for the GraphQL queries.
