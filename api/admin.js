/*
 * /api/admin  (Vercel serverless function): the admin sign-in.
 *
 *   GET     is this browser signed in?
 *   POST    { password }  sign in
 *   DELETE  sign out
 *
 * The password lives only in the ADMIN_PASSWORD environment variable (never
 * VITE_-prefixed, which would put it in the browser bundle). Until it is set
 * nobody can sign in. The session is a signed cookie that page scripts cannot
 * read; its key comes from the password, so changing that ends every session.
 */
import { createHash, createHmac, scryptSync, timingSafeEqual } from "node:crypto";

const COOKIE = "eventflow_admin";
const SESSION_MS = 8 * 60 * 60 * 1000;
const MIN_LENGTH = 12;
const MAX_FAILURES = 8; // wrong passwords per IP per window, on each server instance
const WINDOW_MS = 15 * 60 * 1000;
const failures = new Map();

let cached = { password: null, key: null };
function signingKey(password) {
  if (cached.password !== password) cached = { password, key: scryptSync(password, "eventflow-admin-session", 32) };
  return cached.key;
}

const sign = (password, expires) => createHmac("sha256", signingKey(password)).update(String(expires)).digest("hex");

function same(a, b) {
  const digest = (value) => createHash("sha256").update(String(value)).digest();
  return timingSafeEqual(digest(a), digest(b));
}

function readSession(req, password) {
  const cookies = String(req.headers.cookie || "").split(/;\s*/);
  const value = cookies.find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) || "";
  const [expires, signature] = value.split(".");
  if (!/^\d+$/.test(expires || "") || !signature || Number(expires) <= Date.now()) return 0;
  return same(signature, sign(password, expires)) ? Number(expires) : 0;
}

const setCookie = (res, value, seconds) =>
  res.setHeader("Set-Cookie", `${COOKIE}=${value}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${seconds}`);

function recentFailures(ip) {
  const entry = failures.get(ip);
  if (!entry || Date.now() - entry.start > WINDOW_MS) return { count: 0, start: Date.now() };
  return entry;
}

function readPassword(body) {
  try {
    const value = (typeof body === "string" ? JSON.parse(body) : body)?.password;
    return typeof value === "string" ? value.slice(0, 200) : "";
  } catch {
    return "";
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const password = process.env.ADMIN_PASSWORD || "";
  if (password.length < MIN_LENGTH) {
    if (password) console.error(`ADMIN_PASSWORD must be at least ${MIN_LENGTH} characters; admin sign-in is off.`);
    return res.status(503).json({ error: "Admin sign-in has not been set up yet." });
  }

  if (req.method === "GET") {
    const expires = readSession(req, password);
    return res.status(200).json({ signedIn: expires > 0, expires: expires || null });
  }

  if (req.method === "DELETE") {
    setCookie(res, "", 0);
    return res.status(200).json({ signedIn: false });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST, DELETE");
    return res.status(405).json({ error: "Method not allowed." });
  }

  // Only a page on this site can send JSON here without a CORS preflight.
  if (!String(req.headers["content-type"] || "").startsWith("application/json")) {
    return res.status(415).json({ error: "Send JSON." });
  }

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "unknown";
  const attempts = recentFailures(ip);
  if (attempts.count >= MAX_FAILURES) {
    return res.status(429).json({ error: "Too many wrong passwords. Try again in 15 minutes." });
  }

  if (!same(readPassword(req.body), password)) {
    failures.set(ip, { ...attempts, count: attempts.count + 1 });
    await new Promise((resolve) => setTimeout(resolve, 600));
    return res.status(401).json({ error: "Incorrect password." });
  }

  failures.delete(ip);
  const expires = Date.now() + SESSION_MS;
  setCookie(res, `${expires}.${sign(password, expires)}`, SESSION_MS / 1000);
  return res.status(200).json({ signedIn: true, expires });
}
