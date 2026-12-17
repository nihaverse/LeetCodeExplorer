let refreshing = null;

const isCsrfError = (error) =>
  error.status === 403 && error.message.startsWith("CSRF Failed");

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

async function loadUser() {
  const user = await request("/auth/me/", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  setSession(accessToken, user);
}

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
    if (error.status !== 401) return "unavailable";
  }

  // access token rejected: refresh once, then try again
  const result = await refreshSession();
  if (result !== "authed") return result;

  try {
    await loadUser();
    return "authed";
  } catch (error) {
    if (error.status !== 401) return "unavailable";
    clearSession();
    return "anon";
  }
}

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
