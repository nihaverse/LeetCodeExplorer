const BACKEND = "https://leetcode-explorer-backend.onrender.com";
const UPSTREAM_TIMEOUT_MS = 55000; // shorter than the client's 60 s

const SKIP_REQ = new Set([
  "connection", "keep-alive", "transfer-encoding", "upgrade",
  "host", "content-length", "accept-encoding",
]);

export default async function handler(req, res) {
  const started = Date.now();
  const method = req.method || "GET";
  const path = (req.url || "").split("?")[0]; // no query string in logs
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  // Only method, path, status and duration are logged: never cookies, headers or bodies.
  const log = (status, note = "") =>
    console.log(`proxy ${method} ${path} ${status} ${Date.now() - started}ms${note}`);

  try {
    const target = BACKEND + req.url;

    const headers = {};
    for (const [k, v] of Object.entries(req.headers)) {
      if (v == null || SKIP_REQ.has(k.toLowerCase())) continue;
      headers[k] = Array.isArray(v) ? v.join(", ") : v;
    }

    let body;
    if (method !== "GET" && method !== "HEAD" && req.body != null) {
      const type = String(req.headers["content-type"] || "");
      if (typeof req.body === "string" || Buffer.isBuffer(req.body)) {
        body = req.body;
      } else if (type.includes("application/x-www-form-urlencoded")) {
        // Google posts a form: send it on as a form, not as JSON
        body = new URLSearchParams(req.body).toString();
      } else {
        body = JSON.stringify(req.body);
      }
    }

    const upstream = await fetch(target, {
      method,
      headers,
      body,
      redirect: "manual",
      signal: controller.signal,
    });

    // Read the whole body first, so a timeout can never leave Set-Cookie on an error response.
    const payload = Buffer.from(await upstream.arrayBuffer());

        // Render's sleeping-service limit or Cloudflare's challenge: retrying will not help.
    // Tell the browser with one clear signal instead of passing the raw 429 on.
    const routing = upstream.headers.get("x-render-routing") || "";
    const challenged = upstream.headers.get("cf-mitigated") === "challenge";
    if (
      (upstream.status === 429 || upstream.status === 403) &&
      (challenged || routing.includes("hibernate-rate-limited"))
    ) {
      const h = (name) => (upstream.headers.get(name) || "-").slice(0, 80);
      log(
        upstream.status,
        ` blocked server=${h("server")} routing=${h("x-render-routing")}` +
          ` mitigated=${h("cf-mitigated")} type=${h("content-type")}` +
          ` retry-after=${h("retry-after")} ray=${h("cf-ray")} bytes=${payload.length}`
      );

      // Google's form post is a page navigation, so send the browser back to the login page
      if (path.startsWith("/api/auth/google/redirect")) {
        res.status(303);
        res.setHeader("Location", "/login?error=blocked");
        res.end();
        return;
      }

      res.setHeader("Cache-Control", "no-store");
      res.status(503).json({
        code: "blocked",
        error: "The server is not accepting requests right now.",
      });
      return;
    }

    res.status(upstream.status);
    const setCookies = upstream.headers.getSetCookie?.() ?? [];
    if (setCookies.length) res.setHeader("Set-Cookie", setCookies);
    upstream.headers.forEach((value, key) => {
      const k = key.toLowerCase();
      if (["set-cookie", "transfer-encoding", "connection", "content-encoding", "content-length"].includes(k)) return;
      res.setHeader(key, value);
    });

    if (upstream.status === 429 || upstream.status === 403) {
      // Evidence only: a few response headers and the body size, never cookies or the body itself.
      const h = (name) => (upstream.headers.get(name) || "-").slice(0, 80);
      log(
        upstream.status,
        ` blocked server=${h("server")} routing=${h("x-render-routing")}` +
          ` mitigated=${h("cf-mitigated")} type=${h("content-type")}` +
          ` retry-after=${h("retry-after")} ray=${h("cf-ray")} bytes=${payload.length}`
      );
    } else {
      log(upstream.status);
    }
    res.send(payload);
  } catch (err) {
    if (err?.name === "AbortError") {
      log(504, " timeout");
      res.status(504).json({ error: "Backend took too long to respond." });
    } else {
      log(502, ` ${err?.name || "error"}`);
      res.status(502).json({ error: "Proxy could not reach the backend." });
    }
  } finally {
    clearTimeout(timer);
  }
}
