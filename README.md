# LeetCode Explorer

A LeetCode analytics app: sign in with Google, search a username, and see solved problems, contest rating, streak, acceptance rate, difficulty mix, weekly activity and rating history, and compare with another user.

**Live:** [https://leet-code-explorer-sandy.vercel.app](https://leet-code-explorer-sandy.vercel.app)

## Status

| Area | Status |
| :--- | :--- |
| Landing page (animated, 3D cosmic background) | Done |
| Login and Sign Up screens (same route, both use Google) | Done |
| Sign in with Google (ID token verified on the backend) | Done |
| Sessions (JWT, httpOnly refresh cookie, CSRF, logout) | Done |
| Dashboard with real data | Done |
| Django backend, PostgreSQL, deployed | Done |
| Privacy policy page | Done |
| Compare Users page (roster, scoreboard, charts, coaching tips) | Done |
| Visual insights page (daily rhythm, trends, topics, coaching) | Done |
| Python MCP server and AI Companion | Planned |

## Tech stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router, Recharts, Lucide React, GSAP, Lenis, Three.js with React Three Fiber and Drei, Google Identity Services.
- **Backend:** Django, Django REST Framework, Simple JWT (with token blacklist), google-auth, django-cors-headers, dj-database-url, psycopg, gunicorn, requests. Dependencies are managed with `uv`.
- **Database:** PostgreSQL on Neon.
- **Hosting:** Vercel (frontend and a serverless proxy function), Render (Django).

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

The browser only talks to the Vercel domain. The proxy forwards `/api/auth/*`, `/api/profile/*`, `/api/insights/*` and `/api/topics/*` to Django, so the refresh cookie is first-party and stays same-site. Routes are listed explicitly in `frontend/vercel.json`. If you add a new backend route, add a rule for it there too.The proxy stops waiting for Django after 55 s and logs only the method, path, status and duration of each request, never cookies, headers or bodies.

## Authentication

- **Sign-in is Google only.** The frontend gets a Google ID token (Google Identity Services) and sends it to `POST /api/auth/google/`. Django verifies the token's signature and expiry, checks that it was issued for this app's Client ID, requires a verified Google email, and then finds or creates the user by email.
- **No passwords are stored.** Accounts created through Google have no usable password. If an account with the same email already existed from the earlier email-and-password version, the first Google sign-in takes it over: its password is disabled and its old sessions are revoked.
- **Access token** (30 minutes) is kept in memory only, never in `localStorage`.
- **Refresh token** (7 days) lives in an `httpOnly` cookie (`lc_refresh`), `SameSite=Lax`, `Secure` in production, limited to the `/api/auth/` path.
- Refresh tokens **rotate** on every refresh, and used tokens are **blacklisted**. Logout blacklists the current one.
- Refresh and logout require a **CSRF token** (`GET /api/auth/csrf/`, sent back as `X-CSRFToken`).
- `/dashboard` is a protected route. A logged-in user opening `/login` is sent to the dashboard.

### Session reliability

- **Three session states.** Restoring a session returns `authed`, `anon` or `unavailable`. Only a real 401 counts as logged out. A network error or a sleeping server shows a "server may be waking up" message and a Retry button instead of redirecting to login.
- **Safe retries.** Only the `GET` for the CSRF token is retried (twice, with short waits). Refresh, logout and Google sign-in are never retried automatically, because they change state on the server. A refresh that fails with a CSRF error is repeated once, since Django rejects it before touching the token.
- **Timeouts.** The browser waits up to 30 s per CSRF attempt and 60 s for other auth calls, enough for a Render cold start. The Vercel proxy gives up after 55 s and returns a clear 504.
- **Logout.** Logout runs under the same Web Lock as token refresh, so the two never race. The local session is cleared only after the server confirms, and a failed logout shows an error instead of looking successful.
- **Google button.** It shows loading and signing-in states, ignores a second click while a sign-in runs, and can reload Google's script after a failed load.

## Project structure

```text
LeetCode/
├── frontend/
│   ├── api/index.js         Vercel serverless proxy to Django
│   ├── vercel.json          rewrites for the proxy and the SPA fallback
│   ├── public/privacy.html  static privacy policy page
│   └── src/
│       ├── api/             authClient.js, leetcodeClient.js
│       ├── components/      common, compare, dashboard, insights, landing, layout, login
│       ├── hooks/           useLeetCodeUser, useComparedProfiles, useInsights, useTopics
│       ├── pages/           LandingPage, LoginPage, Dashboard
│       └── styles/          theme.css (design tokens)
└── backend/
    ├── config/              settings and urls
    ├── accounts/            Google sign-in, logout, refresh, me
    └── leetcode/            client.py, lc_graphql.py, services.py, views.py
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
| `POST /api/auth/google/` | Body `{ "credential": "<Google ID token>" }`. Signs in or creates the account, returns `user` and `access`, sets the refresh cookie. Returns 503 if Google's certificates cannot be fetched |
| `POST /api/auth/token/refresh/` | New access token from the cookie (needs CSRF). Returns 401 if the user no longer exists ||
| `POST /api/auth/logout/` | Blacklist the refresh token and clear the cookie (needs CSRF) |
| `GET /api/auth/me/` | The current user |
| `GET /api/profile/<username>/` | Normalized LeetCode profile |
| `GET /api/insights/<username>/` | Daily submission counts for the last 84 days (UTC), plus the total of the 84 days before that |
| `GET /api/topics/<username>/` | All-time solve counts per topic (only topics with solves) |

The profile response contains name, avatar, country, solved counts, acceptance rate, streak, contest stats (or `null` if the user never took part in a contest), the last 6 attended contests, and 12 weeks of submission activity. Successful profiles are cached for 10 minutes, and a stale copy (up to one day) is served if the data source fails. Errors return `{"error": "..."}` with a matching status: `404` user not found, `429` rate limit, `502`/`504` upstream problems.
Insights and topics responses are cached the same way as profiles (10 minutes, with a stale copy for up to one day if LeetCode fails).

## Data source

`DATA_SOURCE` picks where Django gets LeetCode data:

- `graphql`: Django calls `https://leetcode.com/graphql` directly (`backend/leetcode/lc_graphql.py`). This is what production uses.
- `alfa` (the default in code): Django calls an [alfa-leetcode-api](https://github.com/alfaarghya/alfa-leetcode-api) instance set in `LEETCODE_API_BASE`, with retries for services that are waking up.

The GraphQL queries are based on `alfa-leetcode-api`, which is MIT licensed. This is an unofficial use of LeetCode's GraphQL endpoint, so queries and rate limits can change without notice.

## Google Cloud setup

1. Create a Google Cloud project and configure **Google Auth Platform**: app name, support email, audience **External**.
2. Scopes: only `openid`, `email` and `profile`.
3. Create an **OAuth client ID** of type **Web application**. Add these **Authorized JavaScript origins** (no trailing slash): `http://localhost:5173` and your deployed frontend URL. Leave redirect URIs empty.
4. On the **Branding** page, set the homepage and the privacy policy URL (`https://<your-frontend>/privacy.html`).
5. **Publish the app** (In production) so any Google account can sign in. While it is in Testing, only listed test users can.

This flow needs only the **Client ID**, which is public. The client secret is not used and must never be committed.

## Running locally

Two servers run at the same time. Restart both after changing a `.env` file, because they only read it at startup.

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

Runs on `http://127.0.0.1:8000` with a local SQLite database.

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

Runs on `http://localhost:5173`. The Vite dev server proxies `/api` to Django, so cookies work the same way as in production.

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

## Deployment notes

- **Vercel:** Root Directory is `frontend`. The serverless function in `frontend/api/` and `vercel.json` handle the proxy and the SPA fallback. Set `VITE_GOOGLE_CLIENT_ID` as a non-secret (Config) variable, and redeploy after changing it, because Vite reads it at build time.
- **Render:** Root Directory is `backend`. Build command is `pip install -r requirements.txt && python manage.py migrate`, and start command is `gunicorn config.wsgi:application --timeout 150`. After adding a dependency, regenerate `requirements.txt` (`uv export --no-hashes --no-dev -o requirements.txt`).
- Free Render services sleep after about 15 minutes without traffic, so the first request after a break can take around a minute.

## Notes and limitations

- Weekly activity counts **submissions**, not solved problems, because that is what LeetCode's calendar provides. The calendar covers the current year.
- Design elements that LeetCode data cannot support (yearly target, peer percentile, weekly quest) are intentionally left out.
- Sign-in is Google only, so there is no email-and-password login or password reset. If Google is unavailable, nobody can sign in.
- Insights are built from LeetCode's submission calendar, which counts **submissions** per **UTC** day. A submission near midnight can land on the neighbouring day.
- The consistency score is this project's own formula: 60% active-day coverage, 25% longest streak (full marks at 14 days) and 15% steady weeks (7-day blocks with 3+ active days).
- Topic counts are **all-time**, because LeetCode does not date them. One problem can count under several topics.
- Refresh tokens rotate. If a refresh succeeds on the server but its response never reaches the browser (for example a proxy timeout), the browser keeps the old, now blacklisted token and the user has to sign in again. Refresh is not retried automatically, to avoid exactly this kind of token loss.

## Credits

[alfa-leetcode-api](https://github.com/alfaarghya/alfa-leetcode-api) by alfaarghya (MIT) was the original data source and the reference for the GraphQL queries.
