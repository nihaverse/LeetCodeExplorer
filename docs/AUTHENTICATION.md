# Authentication

How sign-in, sessions and logout work in LeetCode Explorer, and why they are built this way. For the overall project, see the [README](../README.md).

## Contents

- [Design goals](#design-goals)
- [Sign-in with Google](#sign-in-with-google)
- [Tokens and cookies](#tokens-and-cookies)
- [Session states](#session-states)
- [Refreshing a session](#refreshing-a-session)
- [Logout](#logout)
- [Retries and timeouts](#retries-and-timeouts)
- [Route guards](#route-guards)
- [Error messages](#error-messages)
- [Trade-offs and limitations](#trade-offs-and-limitations)

## Design goals

- No secrets in browser storage: the access token lives in memory only.
- No passwords: Google is the only way in.
- A slow or sleeping backend (free-tier cold starts) must never look like a logout.
- Requests that change state are never repeated blindly.

## Sign-in with Google

The login button uses Google Identity Services in **redirect mode**. Popup mode left a blank Google page open on some mobile browsers, so Google now posts the sign-in straight to the backend instead.

1. The button is initialised with `ux_mode: "redirect"` and `login_uri` set to `<origin>/api/auth/google/redirect/`.
2. The user picks an account. Google makes a cross-site `POST` to that URL with two form fields: `credential` (the ID token) and `g_csrf_token`.
3. The Vercel proxy forwards the form body to Django unchanged.
4. Django compares `g_csrf_token` in the body with the `g_csrf_token` cookie (double-submit check). A mismatch redirects to `/login?error=csrf`.
5. Django verifies the ID token: signature, expiry, that it was issued for this app's Client ID, and that the Google email is verified.
6. Django finds the user by email, or creates one with no usable password.
7. Django sets the refresh cookie and answers `303` with `Location: /dashboard`.
8. The dashboard route restores the session from the cookie (see [Session states](#session-states)).

The access token is never put in a URL or a redirect. The browser only ever receives the httpOnly cookie, and fetches an access token afterwards through the normal refresh call.

**Account handling.**

- A password-based account that existed before Google sign-in is taken over on its first Google sign-in: the password is disabled and all its old refresh tokens are revoked (a defence against account pre-hijacking).
- A disabled account cannot sign in.
- Two simultaneous first sign-ins for the same email cannot create two users. The second request catches the duplicate and uses the user the first one created.
- If Google's certificates cannot be fetched, the backend answers `503`, not `500`.

**Failures** redirect to `/login?error=<code>`. The code is a short fixed word, never a raw message: `csrf`, `invalid_token`, `google_unavailable`, `email_not_verified`, `account_disabled`, `missing_credential`, `not_configured`. The login form maps each code to a readable message.

A JSON variant of the same sign-in remains at `POST /api/auth/google/`. The web app does not use it.

## Tokens and cookies

| Item | Where it lives | Details |
| :--- | :--- | :--- |
| Access token | JavaScript memory only | 30 minutes. Sent as `Authorization: Bearer ...`. Gone on reload |
| Refresh token | `lc_refresh` cookie | 7 days. `httpOnly`, `SameSite=Lax`, `Secure` in production, path `/api/auth/` |
| CSRF token | `GET /api/auth/csrf/` | Sent back as the `X-CSRFToken` header on refresh and logout |

- Refresh tokens **rotate**: every refresh returns a new one, and the used one is **blacklisted**. A token works only once.
- Logout blacklists the current refresh token and clears the cookie.
- The cookie's path keeps it away from every endpoint except the auth ones.

## Session states

Restoring a session after a reload returns one of three results, not a boolean:

| State | Meaning | What the app does |
| :--- | :--- | :--- |
| `authed` | A valid session exists | Show the page |
| `anon` | The server said there is no valid session (a real `401`) | Redirect to `/login` |
| `unavailable` | The server could not be reached, was too slow, or failed temporarily | Show a waiting message and a Retry button. Do **not** log the user out |

The restore flow: if the access token is in memory, done. Otherwise refresh from the cookie, then load the user from `GET /api/auth/me/`. If `me` answers `401`, refresh once more and try again. Only a repeated `401` clears the session.

## Refreshing a session

- **Single flight inside a tab.** Concurrent callers share one refresh request.
- **Web Lock across tabs.** Refreshes run under the lock `lc-refresh`, one after another. A second tab therefore sends the already-rotated cookie, not the blacklisted one.
- **Results.** Success gives `authed`. A `401` clears the session and gives `anon`. Anything else (network error, timeout, `429`, `5xx`) gives `unavailable` and keeps the session.
- **CSRF failures.** A `403` whose message starts with `CSRF Failed` is retried once with a fresh token. This is safe because Django rejects the request before it touches the refresh token.
- **Deleted users.** If the user no longer exists, the backend answers `401` and clears the cookie, so the client returns to login cleanly.
- **Authenticated requests** (`authFetch`) refresh once after a `401` and repeat the request once. The session is cleared only if the repeated request is still `401`.

## Logout

- Logout runs under the same `lc-refresh` lock as refresh, so the two can never race. Without that, a late refresh could issue a fresh token right after logout.
- It is single flight: the desktop and mobile buttons share one request.
- The local session is cleared **only after the server confirms**. If the server call fails, the user stays signed in and sees an error, instead of looking logged out while the cookie is still valid.
- A CSRF failure is retried once with a fresh token.
- The `useLogout` hook gives both buttons the same pending state and a short-lived error message.

## Retries and timeouts

| Request | Timeout | Retry |
| :--- | :--- | :--- |
| `GET /api/auth/csrf/` | 30 s per attempt | Up to 2 retries, after 5 s and 10 s. Retried on timeouts, network errors, `429` and `5xx` |
| Token refresh, `me`, logout, sign-in | 60 s | None. Refresh and logout retry only once, and only after a CSRF failure |
| Vercel proxy to Django | 55 s | None. Answers a clear `504` |

- The CSRF `GET` changes nothing on the server, so it is the one request repeated freely. The waits are long on purpose: they give a sleeping server time to wake up instead of hammering it.
- The proxy timeout is shorter than the client's, so the client receives a clean `504` rather than a cut connection.
- A timeout on refresh gives `unavailable`. The session is kept, and the next call tries again.

## Route guards

- **`ProtectedRoute`** shows "Checking your session..." and adds "The server may be waking up" after 5 seconds. On `unavailable` it shows a Retry button that stays disabled for 10 seconds after each attempt, so impatient clicks do not pile up requests. On `anon` it redirects to `/login`. It also catches an unexpected rejection and treats it as `unavailable`.
- **`PublicOnlyRoute`** sends a user to `/dashboard` only when the result is exactly `authed`. A temporary failure leaves them on the login page.

## Error messages

| Situation | Message |
| :--- | :--- |
| `502`, `503`, `504` | Server is not reachable right now. Please try again. |
| `429` | Server is busy or waking up. Please wait a moment. |
| Timeout | Server is taking too long. Please try again. |
| Network failure | Could not reach the server. Please try again. |

The Google button also handles script loading: it shows a loading state, removes a failed script tag, and offers "Try again" so a failed load can recover without a page reload.

## Trade-offs and limitations

- **A lost refresh response ends the session.** If the server rotates the token but the response never reaches the browser (for example, a proxy timeout right at that moment), the browser keeps the old, now blacklisted token. The next refresh gets `401` and the user signs in again. Refresh is deliberately not retried, because a retry would be sending a token that may already be used.
- **Token tables grow.** The outstanding and blacklisted token tables are not cleaned automatically. Run `python manage.py flushexpiredtokens` from time to time.
- **Google is a single point of failure.** If Google sign-in is unavailable, nobody can log in.
- **Free-tier edge limits.** Render's free tier can answer `429` while a sleeping service wakes up. The client waits and retries the CSRF request, but the block is outside this app's control.
