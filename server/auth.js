/**
 * The single shared admin login, as on the MCIL site.
 *
 * There are no per-user accounts: whoever knows the password edits the site.
 * This module is a deliberately thin seam: if the login ever becomes per-user
 * or moves to an identity provider, only this file and the login route change.
 *
 * Environment:
 * * `ADMIN_PASSWORD`       the shared password. **Required.** With it unset the
 *                          panel refuses every login rather than falling back
 *                          to a guessable default.
 * * `ADMIN_SESSION_SECRET` key the session cookie is signed with. Optional;
 *                          defaults to the password, so changing the password
 *                          also signs everyone out.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "kbg_admin";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // seven days

export function getAdminPassword() {
  const password = process.env.ADMIN_PASSWORD;
  return password && password.length > 0 ? password : null;
}

export const isAdminDisabled = () => getAdminPassword() === null;

const signingSecret = () => process.env.ADMIN_SESSION_SECRET || getAdminPassword();

/** Constant-time equality that does not leak the length either. */
function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  const max = Math.max(left.length, right.length, 1);
  const l = Buffer.alloc(max);
  const r = Buffer.alloc(max);
  left.copy(l);
  right.copy(r);
  return timingSafeEqual(l, r) && left.length === right.length;
}

export function checkPassword(candidate) {
  const expected = getAdminPassword();
  if (expected === null) return false;
  if (typeof candidate !== "string" || candidate.length === 0) return false;
  return safeEqual(candidate, expected);
}

function sign(payload) {
  const secret = signingSecret();
  if (!secret) throw new Error("No admin signing secret configured");
  return createHmac("sha256", secret).update(payload).digest("hex");
}

/** A session token that expires SESSION_MAX_AGE from now. */
export function createSessionToken() {
  const payload = `admin.${Date.now() + SESSION_MAX_AGE * 1000}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token) {
  if (!token || signingSecret() === null) return false;
  const parts = String(token).split(".");
  if (parts.length !== 3) return false;
  const [scope, expires, signature] = parts;
  if (scope !== "admin") return false;
  const expiresAt = Number(expires);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;
  return safeEqual(signature, sign(`${scope}.${expires}`));
}

export function readCookie(req, name) {
  const header = req.headers.cookie || "";
  for (const part of header.split(";")) {
    const at = part.indexOf("=");
    if (at > 0 && part.slice(0, at).trim() === name) return decodeURIComponent(part.slice(at + 1).trim());
  }
  return null;
}

export const isAdminRequest = (req) => verifySessionToken(readCookie(req, SESSION_COOKIE));

/** Secure whenever the visitor reached us over HTTPS (Cloud Run terminates TLS in front). */
export function sessionCookie(req, value, maxAge) {
  const https = req.headers["x-forwarded-proto"] === "https" || req.socket.encrypted;
  return [
    `${SESSION_COOKIE}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
    https ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

/* A small brake on password guessing: after 10 wrong passwords from one
   address in 15 minutes, that address waits out the rest of the window. */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;
const failures = new Map();

export function loginBlocked(ip) {
  const entry = failures.get(ip);
  if (!entry) return false;
  if (Date.now() - entry.first > WINDOW_MS) {
    failures.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

export function noteFailure(ip) {
  const entry = failures.get(ip);
  if (!entry || Date.now() - entry.first > WINDOW_MS) failures.set(ip, { first: Date.now(), count: 1 });
  else entry.count += 1;
  if (failures.size > 5000) failures.clear(); // never let the table grow without bound
}

export const clearFailures = (ip) => failures.delete(ip);
