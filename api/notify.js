/*
 * POST /api/notify  (Vercel serverless function)
 *
 * Sends an EventFlow notification by Gmail and SMS.
 *
 *   Email: Gmail SMTP with an App Password (GMAIL_USER, GMAIL_APP_PASSWORD).
 *   SMS:   Arkesel, a Ghanaian SMS gateway (ARKESEL_API_KEY, SMS_SENDER_ID).
 *
 * Each channel is skipped (not failed) when its credentials are missing,
 * so the function is safe to deploy before keys exist.
 *
 * IMPORTANT: EventFlow has no server-side auth yet, so this endpoint can be
 * called by anyone who finds it. Origin checks, input limits and a per-IP
 * rate limit reduce abuse, but put it behind real authentication before
 * enabling it for the public.
 */

import nodemailer from "nodemailer";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RATE_LIMIT = 20; // requests per IP per window
const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const entry = hits.get(ip) || { count: 0, start: now };
  if (now - entry.start > WINDOW_MS) {
    entry.count = 0;
    entry.start = now;
  }
  entry.count += 1;
  hits.set(ip, entry);
  return entry.count > RATE_LIMIT;
}

// Ghana numbers: 0XXXXXXXXX or +233XXXXXXXXX -> 233XXXXXXXXX
function normalizeGhanaPhone(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (/^0\d{9}$/.test(digits)) return `233${digits.slice(1)}`;
  if (/^233\d{9}$/.test(digits)) return digits;
  return "";
}

function clean(value, max) {
  // Drop control characters (newlines included) so headers and SMS stay single-line.
  return Array.from(String(value || ""))
    .map((char) => (char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127 ? " " : char))
    .join("")
    .trim()
    .slice(0, max);
}

async function sendEmail(to, subject, message) {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return "skipped";

  const transport = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });

  await transport.sendMail({
    from: `EventFlow <${user}>`,
    to,
    subject,
    text: `${message}\n\nOpen EventFlow to reply: ${process.env.PUBLIC_SITE_URL || ""}/messages`,
  });

  return "sent";
}

async function sendSms(phone, message) {
  const apiKey = process.env.ARKESEL_API_KEY;
  const sender = process.env.SMS_SENDER_ID || "EventFlow";
  if (!apiKey || !phone) return "skipped";

  const response = await fetch("https://sms.arkesel.com/api/v2/sms/send", {
    method: "POST",
    headers: { "api-key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      sender: sender.slice(0, 11),
      message: message.slice(0, 300),
      recipients: [phone],
    }),
  });

  if (!response.ok) {
    throw new Error(`SMS gateway responded with ${response.status}`);
  }

  return "sent";
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Use POST." });
  }

  const allowedOrigin = process.env.PUBLIC_SITE_URL;
  const origin = req.headers.origin;
  if (allowedOrigin && origin && origin !== allowedOrigin) {
    return res.status(403).json({ error: "Origin not allowed." });
  }

  const ip =
    String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
    req.socket?.remoteAddress ||
    "unknown";
  if (rateLimited(ip)) {
    return res.status(429).json({ error: "Too many notifications, try again later." });
  }

  const body = typeof req.body === "string" ? safeJson(req.body) : req.body || {};
  const email = clean(body.email, 254).toLowerCase();
  const phone = normalizeGhanaPhone(body.phone);
  const subject = clean(body.subject, 120) || "EventFlow update";
  const message = clean(body.message, 600);
  const channels = Array.isArray(body.channels) ? body.channels : ["gmail", "sms"];

  if (!EMAIL_RE.test(email) || !message) {
    return res.status(400).json({ error: "A valid email and message are required." });
  }

  const result = { email: "skipped", sms: "skipped" };
  const errors = [];

  if (channels.includes("gmail")) {
    try {
      result.email = await sendEmail(email, subject, message);
    } catch (error) {
      result.email = "failed";
      errors.push(`email: ${error.message}`);
    }
  }

  if (channels.includes("sms")) {
    try {
      result.sms = await sendSms(phone, `EventFlow: ${message}`);
    } catch (error) {
      result.sms = "failed";
      errors.push(`sms: ${error.message}`);
    }
  }

  if (errors.length) {
    console.error("EventFlow notify errors:", errors.join("; "));
    return res.status(502).json({ ...result, error: "One or more channels failed." });
  }

  return res.status(200).json(result);
}

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}
