import { API_BASE_URL, authFetch } from "./authClient";

// 502/504 usually mean the free data service was asleep; the first attempt wakes it up.
const RETRY_STATUSES = [502, 504];
const MAX_ATTEMPTS = 2;
const RETRY_DELAY_MS = 3000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Fetch a normalized user profile from the Django backend.
 * authFetch adds the access token and retries once after a refresh on 401.
 */
export async function getUserProfile(username) {
  const url = `${API_BASE_URL}/profile/${encodeURIComponent(username)}/`;

  for (let attempt = 1; ; attempt++) {
    let response;
    try {
      response = await authFetch(url);
    } catch {
      throw new Error("Could not reach the server. Please try again.");
    }

    let data = null;
    try {
      data = await response.json();
    } catch {
      // response had no JSON body
    }

    if (response.status === 401) {
      throw new Error("Your session has expired. Please log in again.");
    }
    if (response.ok) {
      return data;
    }

    if (RETRY_STATUSES.includes(response.status) && attempt < MAX_ATTEMPTS) {
      await sleep(RETRY_DELAY_MS);
      continue;
    }
    throw new Error(data?.error || "Failed to fetch user profile");
  }
}

export async function getInsights(username) {
  let response;
  try {
    response = await authFetch(
      `${API_BASE_URL}/insights/${encodeURIComponent(username)}/`
    );
  } catch {
    throw new Error("Could not reach the server. Please try again.");
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // response had no JSON body
  }

  if (response.status === 401) {
    throw new Error("Your session has expired. Please log in again.");
  }
  if (!response.ok) {
    throw new Error(data?.error || "Failed to load submission activity");
  }
  return data;
}

export async function getTopics(username) {
  let response;
  try {
    response = await authFetch(
      `${API_BASE_URL}/topics/${encodeURIComponent(username)}/`
    );
  } catch {
    throw new Error("Could not reach the server. Please try again.");
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // response had no JSON body
  }

  if (response.status === 401) {
    throw new Error("Your session has expired. Please log in again.");
  }
  if (!response.ok) {
    throw new Error(data?.error || "Failed to load topic data");
  }
  return data;
}
