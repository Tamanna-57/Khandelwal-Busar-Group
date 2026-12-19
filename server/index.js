/**
 * The Khandelwal Busar Group web server: the site plus its admin panel.
 *
 *   npm run dev    this server with Vite inside it (hot reload), port 5173
 *   npm start      the built site from dist/, port $PORT (8080 by default)
 *
 * What it does on top of serving files:
 * * fills the page with the saved content before sending it (see
 *   src/content/slots.js), so an edit is in the HTML itself on the next load;
 * * /admin: the password-protected editor, and the small JSON API behind it;
 * * /uploads/*: pictures uploaded in the panel (file backend only; on Cloud
 *   Storage they are served straight from the bucket).
 */
import "./env.js"; // must come first: settings from .env.local
import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import { isContentSection } from "../src/content/defaults.js";
import { isPlainObject } from "../src/content/merge.js";
import { renderSlots } from "../src/content/slots.js";
import {
  SESSION_MAX_AGE,
  checkPassword,
  clearFailures,
  createSessionToken,
  isAdminDisabled,
  isAdminRequest,
  loginBlocked,
  noteFailure,
  sessionCookie,
} from "./auth.js";
import { getBackend } from "./storage.js";
import { getContent, resetSection, saveSection } from "./store.js";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, extensionList, extensionOf, isStoredName, safeName } from "./uploads.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DIST = path.join(ROOT, "dist");
const DEV = process.argv.includes("--dev");
const PORT = Number(process.env.PORT || (DEV ? 5173 : 8080));
const MAX_JSON_BYTES = 2 * 1024 * 1024;

/* ------------------------------------------------------------ static files */

let vite = null;
let serveStatic = null;
if (DEV) {
  const { createServer } = await import("vite");
  vite = await createServer({ root: ROOT, server: { middlewareMode: true }, appType: "custom" });
} else {
  const sirv = (await import("sirv")).default;
  serveStatic = sirv(DIST, {
    etag: true,
    setHeaders(res, pathname) {
      if (pathname.startsWith("/assets/")) res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      else if (pathname.startsWith("/media/")) res.setHeader("Cache-Control", "public, max-age=604800");
    },
  });
}

const pageCache = new Map();
/** One of the site's HTML pages, as built (or, in dev, as Vite transforms it). */
async function pageHtml(file, url) {
  if (DEV) return vite.transformIndexHtml(url, await fs.readFile(path.join(ROOT, file), "utf8"));
  if (!pageCache.has(file)) pageCache.set(file, await fs.readFile(path.join(DIST, file), "utf8"));
  return pageCache.get(file);
}

/* ---------------------------------------------------------------- helpers */

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "SAMEORIGIN",
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { ...SECURITY_HEADERS, ...headers });
  res.end(body);
}

const json = (res, status, data, headers = {}) =>
  send(res, status, JSON.stringify(data), { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers });

const redirect = (res, to) => send(res, 303, "", { Location: to, "Cache-Control": "no-store" });

function clientIp(req) {
  return String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket.remoteAddress || "?";
}

/** State-changing admin calls must come from this site's own pages. */
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true; // same-origin fetches of GET/HEAD, and non-browser tools
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_JSON_BYTES) throw Object.assign(new Error("Too large"), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8") || "null");
  } catch {
    return null;
  }
}

/** Only a path on this site may follow a login: never another origin. */
const safeNext = (value) => (typeof value === "string" && value.startsWith("/") && !value.startsWith("//") ? value : "/admin");

/* ----------------------------------------------------------------- pages */

async function sitePage(req, res, url) {
  const [{ content }, html] = await Promise.all([getContent(), pageHtml("index.html", url.pathname)]);
  const admin = isAdminRequest(req);
  const data = JSON.stringify(content).replace(/</g, "\\u003c");
  let page = renderSlots(html, content).replace(
    "<!--site-content-->",
    `<script id="site-content" type="application/json">${data}</script>` +
      // a signed-in admin gets the in-page editor (src/admin/editbar.js)
      (admin ? `<script id="site-admin" type="application/json">true</script>` : "")
  );
  if (admin) {
    // as on the MCIL site: "Admin" in the footer becomes "Edit site" and "Sign out"
    page = page.replace(
      '<span class="ftr__admin" id="ftrAdmin"><a href="/admin/login">Admin</a></span>',
      '<span class="ftr__admin" id="ftrAdmin"><a href="/admin">Edit site</a><button type="button" id="ftrSignOut">Sign out</button></span>'
    );
  }
  send(res, 200, page, {
    "Content-Type": "text/html; charset=utf-8",
    // the page differs for a signed-in admin: never let a shared cache keep it
    "Cache-Control": "private, no-cache",
    Vary: "Cookie",
  });
}

async function adminPage(res, file, url) {
  send(res, 200, await pageHtml(file, url.pathname), {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Robots-Tag": "noindex, nofollow",
  });
}

/* -------------------------------------------------------------- admin API */

async function login(req, res) {
  if (isAdminDisabled()) {
    return json(res, 503, { error: "The admin panel is not set up yet. Set ADMIN_PASSWORD on the server and restart it." });
  }
  const ip = clientIp(req);
  if (loginBlocked(ip)) return json(res, 429, { error: "Too many wrong passwords. Wait 15 minutes and try again." });
  const body = await readJson(req);
  if (!checkPassword(body?.password)) {
    noteFailure(ip);
    return json(res, 401, { error: "Incorrect password." });
  }
  clearFailures(ip);
  json(res, 200, { ok: true }, { "Set-Cookie": sessionCookie(req, createSessionToken(), SESSION_MAX_AGE) });
}

async function contentApi(req, res, section) {
  if (section === null) {
    if (req.method !== "GET") return json(res, 405, { error: "Method not allowed." });
    const { content, overrides, updatedAt } = await getContent();
    return json(res, 200, { content, edited: Object.keys(overrides), updatedAt, storage: getBackend().name });
  }
  if (!isContentSection(section)) return json(res, 404, { error: `Unknown content section: ${section}` });

  if (req.method === "GET") {
    const { content } = await getContent();
    return json(res, 200, { section, value: content[section] });
  }
  if (req.method === "PUT") {
    const body = await readJson(req);
    if (!body || !isPlainObject(body.value)) return json(res, 400, { error: 'Request body must be {"value": {...}}' });
    try {
      const content = await saveSection(section, body.value);
      return json(res, 200, { section, value: content[section] });
    } catch (error) {
      console.error("[admin] save failed:", error);
      return json(res, 500, { error: "Could not save. See the server log for details." });
    }
  }
  if (req.method === "DELETE") {
    try {
      const content = await resetSection(section);
      return json(res, 200, { section, value: content[section] });
    } catch (error) {
      console.error("[admin] reset failed:", error);
      return json(res, 500, { error: "Could not restore the original." });
    }
  }
  json(res, 405, { error: "Method not allowed." });
}

async function upload(req, res) {
  const length = Number(req.headers["content-length"]);
  if (!Number.isFinite(length)) return json(res, 411, { error: "Upload size unknown." });
  if (length > MAX_IMAGE_BYTES + 256 * 1024) {
    return json(res, 413, { error: `That file is over the ${Math.round(MAX_IMAGE_BYTES / 1024 / 1024)} MB limit.` });
  }
  let form;
  try {
    const request = new Request("http://upload.local/", {
      method: "POST",
      headers: { "content-type": req.headers["content-type"] || "" },
      body: Readable.toWeb(req),
      duplex: "half",
    });
    form = await request.formData();
  } catch {
    return json(res, 400, { error: "Could not read the upload." });
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return json(res, 400, { error: "No file uploaded." });
  if (file.size > MAX_IMAGE_BYTES) {
    return json(res, 413, { error: `That file is over the ${Math.round(MAX_IMAGE_BYTES / 1024 / 1024)} MB limit.` });
  }
  const safe = safeName(file.name);
  if (!safe) return json(res, 400, { error: `Unsupported file type. Use ${extensionList()}.` });
  try {
    const url = await getBackend().saveFile(file, safe);
    json(res, 200, { url, name: file.name });
  } catch (error) {
    console.error("[admin] upload failed:", error);
    json(res, 500, { error: "Could not save the file. See the server log." });
  }
}

/** Pictures saved by the file backend. */
async function uploaded(req, res, name) {
  const backend = getBackend();
  if (backend.name !== "file" || !isStoredName(name)) return send(res, 404, "Not found");
  const file = path.join(backend.uploadDir, name);
  try {
    const stat = await fs.stat(file);
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      "Content-Type": IMAGE_TYPES[extensionOf(name)] || "application/octet-stream",
      "Content-Length": stat.size,
      "Cache-Control": "public, max-age=31536000, immutable",
      // an uploaded SVG can carry script: never let it run as a page on this origin
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
    });
    if (req.method === "HEAD") return res.end();
    createReadStream(file).pipe(res);
  } catch {
    send(res, 404, "Not found");
  }
}

/* ---------------------------------------------------------------- router */

async function handle(req, res) {
  const url = new URL(req.url, "http://local");
  const p = url.pathname;
  const signedIn = isAdminRequest(req);

  if ((p === "/" || p === "/index.html") && (req.method === "GET" || req.method === "HEAD")) return sitePage(req, res, url);

  // The panel and its login. The pages are gated here; the data is gated
  // again in every API route below, which is what actually protects it.
  if (p === "/admin" || p === "/admin/" || p === "/admin/index.html") {
    if (!signedIn) return redirect(res, `/admin/login?next=${encodeURIComponent(p)}`);
    return adminPage(res, "admin/index.html", url);
  }
  if (p === "/admin/login" || p === "/admin/login/" || p === "/admin/login/index.html") {
    if (signedIn) return redirect(res, safeNext(url.searchParams.get("next")));
    return adminPage(res, "admin/login/index.html", url);
  }

  if (p.startsWith("/api/admin/")) {
    if (req.method !== "GET" && !sameOrigin(req)) return json(res, 403, { error: "Cross-site request refused." });
    if (p === "/api/admin/login" && req.method === "POST") return login(req, res);
    if (p === "/api/admin/session") return json(res, 200, { signedIn, configured: !isAdminDisabled() });
    if (p === "/api/admin/logout" && req.method === "POST") {
      return json(res, 200, { ok: true }, { "Set-Cookie": sessionCookie(req, "", 0) });
    }
    if (!signedIn) return json(res, 401, { error: "Not signed in." });
    if (p === "/api/admin/content") return contentApi(req, res, null);
    const m = p.match(/^\/api\/admin\/content\/([a-z]+)$/);
    if (m) return contentApi(req, res, m[1]);
    if (p === "/api/admin/upload" && req.method === "POST") return upload(req, res);
    return json(res, 404, { error: "Not found." });
  }

  if (p.startsWith("/uploads/")) return uploaded(req, res, p.slice("/uploads/".length));

  const fallthrough = () => send(res, 404, "Not found", { "Content-Type": "text/plain; charset=utf-8" });
  if (DEV) return vite.middlewares(req, res, fallthrough);
  return serveStatic(req, res, fallthrough);
}

http
  .createServer((req, res) => {
    handle(req, res).catch((error) => {
      console.error("[server]", req.method, req.url, error);
      if (!res.headersSent) json(res, error.status || 500, { error: error.status === 413 ? "Too large." : "Server error." });
      else res.end();
    });
  })
  .listen(PORT, () => {
    console.log(`Khandelwal Busar Group: http://localhost:${PORT}  (admin: /admin)${DEV ? "  [dev]" : ""}`);
    if (isAdminDisabled()) console.log("  ADMIN_PASSWORD is not set: the admin panel will refuse every login.");
    console.log(`  saved content: ${getBackend().name === "gcs" ? `gs://${process.env.GCS_BUCKET}` : getBackend().dir}`);
  });
