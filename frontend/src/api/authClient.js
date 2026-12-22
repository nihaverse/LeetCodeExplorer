// Same-origin by default: Vite proxy in dev, Vercel rewrite in production.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

/* ---------- in-memory session (never written to storage) ---------- */

let accessToken = null;
let currentUser = null;
const listeners = new Set();

export const getAccessToken = () => accessToken;
export const getCurrentUser = () => currentUser;

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify() {
  listeners.forEach((listener) => listener(currentUser));
}

function setSession(token, user) {
  accessToken = token;
  if (user !== undefined) currentUser = user;
  // A refresh restores the token before we know the user; that is not a logout.
  if (currentUser) notify();
}

function clearSession() {
  accessToken = null;
  currentUser = null;
  notify();
}

/* ---------- helpers ---------- */

// Backend errors come as {error}, {detail} or {field: [messages]}
function messageFrom(data, fallback) {
  if (!data || typeof data !== "object") return fallback;
  if (typeof data.error === "string") return data.error;
  if (typeof data.detail === "string") return data.detail;
  const first = Object.values(data)[0];
  if (Array.isArray(first) && first.length) return String(first[0]);
  return fallback;
}

// Proxy or server is down or waking up: show one clear message instead of the raw body.
const SERVER_DOWN = new Set([502, 503, 504]);
const TIMEOUT_CSRF = 30000; // 30 s per attempt
const TIMEOUT_DEFAULT = 60000; // 60 s, enough for a cold start
const CSRF_GAPS = [5000, 10000]; // waits before retry 1 and retry 2
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(
  path,
  { method = "GET", body, headers = {}, timeout = TIMEOUT_DEFAULT } = {}
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    let response;
    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        method,
        headers: {
          ...(body ? { "Content-Type": "application/json" } : {}),
          ...headers,
        },
        body: body ? JSON.stringify(body) : undefined,
        credentials: "same-origin", // sends the httpOnly refresh cookie
        signal: controller.signal,
      });
    } catch (err) {
      if (err.name === "AbortError") {
        const timeoutError = new Error("Server is taking too long. Please try again.");
        timeoutError.timeout = true;
        throw timeoutError;
      }
      throw new Error("Could not reach the server. Please try again.");
    }

    let data = null;
    try {
      data = await response.json();
    } catch {
      // no JSON body (e.g. 204)
    }

  if (!response.ok) {
    // The proxy answers 503 {"code": "blocked"} when Render or Cloudflare refuses the request.
    const blocked = response.status === 503 && data?.code === "blocked";
    let message;
    if (blocked) {
      message =
        "The server is asleep and not accepting requests yet. Please try again in a little while.";
    } else if (response.status === 429) {
      message = "Server is busy or waking up. Please wait a moment.";
    } else if (SERVER_DOWN.has(response.status)) {
      message = "Server is not reachable right now. Please try again.";
    } else {
      message = messageFrom(data, "Something went wrong.");
    }
    const error = new Error(message);
    error.status = response.status;
    if (blocked) error.blocked = true;
    throw error;
  }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

// Only this GET is retried: it changes nothing on the server, so repeating it is safe.
async function csrfHeaders() {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const { csrfToken } = await request("/auth/csrf/", { timeout: TIMEOUT_CSRF });
      return { "X-CSRFToken": csrfToken };
    } catch (error) {
      const retryable =
        !error.blocked &&
        (error.timeout ||
          error.status === undefined ||
          error.status === 429 ||
          error.status >= 500);
      if (!retryable || attempt >= CSRF_GAPS.length) throw error;
      await sleep(CSRF_GAPS[attempt]);
    }
  }
}

const isCsrfError = (error) =>
  error.status === 403 && error.message.startsWith("CSRF Failed");

/* ---------- login ---------- */

export async function loginWithGoogle(credential) {
  const data = await request("/auth/google/", {
    method: "POST",
    body: { credential },
  });
  setSession(data.access, data.user);
  return data.user;
}

/* ---------- refresh (rotation-safe) ---------- */

// Each refresh token works only once (rotation + blacklist). Within a tab, callers share
// one request; across tabs, a Web Lock makes refreshes run one after another, so the
// second tab sends the already-rotated cookie instead of the blacklisted one.
// Results: "authed" | "anon" (really logged out) | "unavailable" (temporary problem).
let refreshing = null;

async function doRefresh(canRetry = true) {
  try {
    const data = await request("/auth/token/refresh/", {
      method: "POST",
      headers: await csrfHeaders(),
    });
    setSession(data.access);
    return "authed";
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      return "anon";
    }
    if (error.blocked) return "blocked";
    // A CSRF failure never touches the refresh token, so one retry is safe.
    if (canRetry && isCsrfError(error)) return doRefresh(false);
    return "unavailable";
  }
}

export function refreshSession() {
  if (refreshing) return refreshing;

  const run = navigator.locks
    ? navigator.locks.request("lc-refresh", () => doRefresh())
    : doRefresh();

  refreshing = run
    .catch(() => "unavailable")
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/* ---------- logout ---------- */

// Logout shares the refresh lock, so it never runs at the same time as a refresh.
// The local session is cleared only after the server confirmed the logout.
let loggingOut = null;

async function doLogout(canRetry = true) {
  try {
    await request("/auth/logout/", {
      method: "POST",
      headers: await csrfHeaders(),
    });
  } catch (error) {
    if (canRetry && isCsrfError(error)) return doLogout(false);
    throw error; // the caller shows the message; the session stays
  }
}

export function logout() {
  if (loggingOut) return loggingOut;

  const run = navigator.locks
    ? navigator.locks.request("lc-refresh", () => doLogout())
    : (refreshing || Promise.resolve()).catch(() => {}).then(() => doLogout());

  loggingOut = run
    .then(() => clearSession())
    .finally(() => {
      loggingOut = null;
    });
  return loggingOut;
}

/* ---------- restore session ---------- */

async function loadUser() {
  const user = await request("/auth/me/", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  setSession(accessToken, user);
}

// Called by the route guard. After a page reload memory is empty, so ask the cookie for a session.
// Returns "authed" | "anon" | "unavailable".
export async function restoreSession() {
  if (accessToken && currentUser) return "authed";

  if (!accessToken) {
    const result = await refreshSession();
    if (result !== "authed") return result;
  }
  if (currentUser) return "authed";

  try {
    await loadUser();
    return "authed";
  } catch (error) {
        if (error.status !== 401) return error.blocked ? "blocked" : "unavailable";
  }

  // access token rejected: refresh once, then try again
  const result = await refreshSession();
  if (result !== "authed") return result;

  try {
    await loadUser();
    return "authed";
  } catch (error) {
    if (error.status !== 401) return error.blocked ? "blocked" : "unavailable";
    clearSession();
    return "anon";
  }
}

/* ---------- authenticated requests ---------- */

export async function authFetch(url, options = {}) {
  if (!accessToken) await refreshSession();

  const send = () =>
    fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${accessToken}`,
      },
    });

  let response = await send();

  if (response.status === 401 && (await refreshSession()) === "authed") {
    response = await send();
    if (response.status === 401) clearSession();
  }

  return response;
}
