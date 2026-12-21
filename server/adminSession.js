/* The admin's signed session cookie, shared by api/admin.js and api/site.js. */
import { createHash, createHmac, scryptSync, timingSafeEqual } from "node:crypto";

const COOKIE = "eventflow_admin";
export const SESSION_MS = 8 * 60 * 60 * 1000;
export const MIN_LENGTH = 12;
let cached = { password: null, key: null };
function signingKey(password) {
  if (cached.password !== password) cached = { password, key: scryptSync(password, "eventflow-admin-session", 32) };
  return cached.key;
}

export const sign = (password, expires) => createHmac("sha256", signingKey(password)).update(String(expires)).digest("hex");

export function same(a, b) {
  const digest = (value) => createHash("sha256").update(String(value)).digest();
  return timingSafeEqual(digest(a), digest(b));
}

export function readSession(req, password) {
  const cookies = String(req.headers.cookie || "").split(/;\s*/);
  const value = cookies.find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) || "";
  const [expires, signature] = value.split(".");
  if (!/^\d+$/.test(expires || "") || !signature || Number(expires) <= Date.now()) return 0;
  return same(signature, sign(password, expires)) ? Number(expires) : 0;
}

export const setCookie = (res, value, seconds) =>
  res.setHeader("Set-Cookie", `${COOKIE}=${value}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${seconds}`);

/* True when the request carries a valid admin session. */
export function isAdmin(req) {
  const password = process.env.ADMIN_PASSWORD || "";
  return password.length >= MIN_LENGTH && readSession(req, password) > 0;
}
