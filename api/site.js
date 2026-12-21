/*
 * /api/site  (Vercel serverless function): what every visitor shares.
 *
 *   GET              the festival theme (public, cached for a minute)
 *   GET ?view=admin  theme and blacklist (admin only)
 *   POST {email, phone}   is this person blacklisted? Answers yes or no only.
 *   PUT  {theme} | {block} | {unblock}   (admin only)
 */
import { randomUUID } from "node:crypto";
import { isAdmin } from "../server/adminSession.js";
import { readShared, storeReady, writeShared } from "../server/siteStore.js";
import { DEFAULT_THEME, normalizeTheme } from "../src/lib/occasions.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NOT_READY = "Site-wide storage isn't connected yet, so this can't be shared with everyone.";
const MAX_BLOCKED = 5000;

const text = (value, max) =>
  Array.from(String(value ?? ""), (char) => (char.charCodeAt(0) < 32 ? " " : char)).join("").trim().slice(0, max);
const cleanEmail = (value) => text(value, 254).toLowerCase();
/* Ghana numbers match on their last 9 digits: 024..., +23324... */
const phoneKey = (value) => {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits.length >= 9 ? digits.slice(-9) : "";
};
const matches = (entry, email, phone) => Boolean((email && entry.email === email) || (phone && phoneKey(entry.phone) === phone));

function readBody(req) {
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    return body && typeof body === "object" ? body : {};
  } catch {
    return {};
  }
}

async function getPublic(req, res) {
  const theme = storeReady() ? normalizeTheme(await readShared("theme", DEFAULT_THEME)) : DEFAULT_THEME;
  // Vercel keeps it for a minute; browsers always ask again, so a change shows quickly.
  res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
  res.setHeader("CDN-Cache-Control", "max-age=60");
  return res.status(200).json({ theme });
}

async function getAdmin(req, res) {
  if (!isAdmin(req)) return res.status(401).json({ error: "Sign in as admin first." });
  if (!storeReady()) return res.status(200).json({ ready: false, theme: DEFAULT_THEME, blacklist: [] });
  const [theme, blacklist] = await Promise.all([readShared("theme", DEFAULT_THEME), readShared("blacklist", [])]);
  return res.status(200).json({ ready: true, theme: normalizeTheme(theme), blacklist });
}

async function checkPerson(req, res) {
  if (!storeReady()) return res.status(200).json({ ready: false, blocked: false });
  const body = readBody(req);
  const email = cleanEmail(body.email);
  const phone = phoneKey(body.phone);
  if (!email && !phone) return res.status(400).json({ error: "An email or phone number is needed." });
  const list = await readShared("blacklist", []);
  return res.status(200).json({ ready: true, blocked: list.some((entry) => matches(entry, email, phone)) });
}

function newEntry(raw) {
  const email = cleanEmail(raw.email);
  const phone = text(raw.phone, 20);
  if (email && !EMAIL_RE.test(email)) return { error: "That email address doesn't look right." };
  if (phone && !phoneKey(phone)) return { error: "That phone number doesn't look right." };
  if (!email && !phone) return { error: "Enter an email address or a phone number." };
  return {
    entry: {
      id: `sb-${randomUUID()}`,
      email,
      phone,
      name: text(raw.name, 120) || email || phone,
      accountType: text(raw.accountType, 20),
      reason: text(raw.reason, 300),
      createdAt: new Date().toISOString(),
      by: "admin",
    },
  };
}

async function change(req, res) {
  if (!isAdmin(req)) return res.status(401).json({ error: "Your admin session has ended. Sign in again." });
  if (!storeReady()) return res.status(503).json({ error: NOT_READY });
  const body = readBody(req);

  if (body.theme) {
    const theme = normalizeTheme(body.theme);
    await writeShared("theme", theme);
    return res.status(200).json({ theme });
  }

  if (body.block || body.unblock) {
    const list = await readShared("blacklist", []);
    let next = list.filter((entry) => entry.id !== body.unblock);
    if (body.block) {
      const { entry, error } = newEntry(body.block);
      if (error) return res.status(400).json({ error });
      if (list.length >= MAX_BLOCKED) return res.status(400).json({ error: "The blacklist is full." });
      if (!list.some((item) => matches(item, entry.email, phoneKey(entry.phone)))) next = [entry, ...list];
    }
    await writeShared("blacklist", next);
    return res.status(200).json({ blacklist: next });
  }

  return res.status(400).json({ error: "Nothing to change." });
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "GET") {
      const wantsAdmin = new URL(req.url, "http://site").searchParams.get("view") === "admin";
      return await (wantsAdmin ? getAdmin : getPublic)(req, res);
    }
    if (req.method === "POST" || req.method === "PUT") {
      if (!String(req.headers["content-type"] || "").startsWith("application/json")) {
        return res.status(415).json({ error: "Send JSON." });
      }
      return await (req.method === "POST" ? checkPerson : change)(req, res);
    }
    res.setHeader("Allow", "GET, POST, PUT");
    return res.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    console.error("EventFlow site data error:", error);
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).json({ error: "The saved site data couldn't be reached. Please try again." });
  }
}
