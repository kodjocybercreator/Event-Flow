/*
 * EventFlow commission.
 *
 * - A booking counts once its price is locked. Rates come from the
 *   admin's settings (10% vendors, 15% venue owners by default).
 * - Each provider's first months after sign-up are free (3 by default).
 * - Commission is billed per calendar month. A month is paid by the
 *   admin's grace day of the next month (the 3rd by default); after
 *   that the provider's account is on hold until the admin confirms.
 * - The provider sends a MoMo/bank reference; only the admin can
 *   confirm it. How organizers pay providers is between them.
 */

import { getSettings } from "./settings";

const BOOKINGS_KEY = "eventflowBookings";
const ACCOUNTS_KEY = "eventflowAccounts";
const VENUES_KEY = "eventflowVenues";
const PAYMENTS_KEY = "eventflowCommissionPayments";

export const COMMISSION_EVENT = "eventflow-commission-updated";

const LOCKED_STATUSES = new Set(["accepted", "confirmed", "approved", "completed"]);

function readArray(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch (error) {
    console.error(`Unable to read ${key}:`, error);
    return [];
  }
}

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function toDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

const lower = (value) => String(value || "").trim().toLowerCase();

/* ---------------- bookings ---------------- */

export function providerKind(booking) {
  const explicit = lower(
    booking?.providerType || booking?.bookingType || booking?.providerCategory
  );
  if (explicit.includes("venue")) return "venue";
  if (explicit.includes("vendor")) return "vendor";
  return booking?.venueId ? "venue" : "vendor";
}

export function lockedPrice(booking) {
  return toNumber(booking?.agreedPrice ?? booking?.finalPrice);
}

export function isPriceLocked(booking) {
  return LOCKED_STATUSES.has(lower(booking?.status)) && lockedPrice(booking) > 0;
}

function lockedAtOf(booking) {
  return (
    toDate(booking?.agreedAt) ||
    toDate(booking?.acceptedAt) ||
    toDate(booking?.agreementAcceptedAt) ||
    toDate(booking?.confirmedAt) ||
    toDate(booking?.updatedAt) ||
    toDate(booking?.createdAt) ||
    new Date()
  );
}

/* The login email of whoever owes the commission. */
export function providerEmailOf(booking, venues = []) {
  if (providerKind(booking) === "venue") {
    const venue = venues.find((item) => String(item?.id) === String(booking?.venueId));
    return lower(venue?.ownerEmail || booking?.venueOwnerEmail || booking?.venueEmail || booking?.vendorEmail);
  }
  return lower(booking?.vendorEmail || booking?.providerEmail);
}

/* ---------------- months ---------------- */

export function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(key) {
  const [year, month] = String(key).split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("en-GH", { month: "long", year: "numeric" });
}

function monthDates(key, graceDays) {
  const [year, month] = String(key).split("-").map(Number);
  const closesAt = new Date(year, month, 1); // first day of next month
  const overdueFrom = new Date(year, month, 1 + graceDays);
  const payBy = new Date(overdueFrom.getTime() - 1);
  return { closesAt, payBy, overdueFrom };
}

function addMonths(date, months) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}

export function freeUntilFor(account, settings = getSettings()) {
  const joined = toDate(account?.createdAt);
  return joined ? addMonths(joined, settings.commission.freeMonths) : null;
}

/* ---------------- context ---------------- */

export function loadBillingContext() {
  return {
    bookings: readArray(BOOKINGS_KEY),
    accounts: readArray(ACCOUNTS_KEY),
    venues: readArray(VENUES_KEY),
    payments: readArray(PAYMENTS_KEY),
    settings: getSettings(),
    now: new Date(),
  };
}

/* Commission for one booking, or null until its price is locked. */
export function getCommission(booking, ctx = loadBillingContext()) {
  if (!isPriceLocked(booking)) return null;

  const kind = providerKind(booking);
  const percent = ctx.settings.commission[kind === "venue" ? "venuePercent" : "vendorPercent"];
  const base = lockedPrice(booking);
  const lockedAt = lockedAtOf(booking);
  const providerEmail = providerEmailOf(booking, ctx.venues);
  const account = ctx.accounts.find((item) => lower(item?.email) === providerEmail);
  const freeUntil = freeUntilFor(account, ctx.settings);
  const free = Boolean(freeUntil && lockedAt < freeUntil);

  return {
    kind,
    percent,
    base,
    lockedAt,
    month: monthKey(lockedAt),
    providerEmail,
    free,
    freeUntil,
    amount: free ? 0 : Math.round(base * percent) / 100,
  };
}

/* ---------------- statements ---------------- */

function latestPayment(payments, email, month) {
  return payments
    .filter((p) => lower(p.providerEmail) === email && p.month === month && p.status !== "replaced")
    .sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)))[0] || null;
}

/*
 * Monthly statements for one provider, newest first. Status is one of:
 * open (month still running), due, awaiting (reference sent),
 * overdue, paid, free (nothing owed).
 */
export function getStatements(email, ctx = loadBillingContext()) {
  const providerEmail = lower(email);
  const graceDays = ctx.settings.commission.graceDays;
  const months = new Map();

  ctx.bookings.forEach((booking) => {
    const commission = getCommission(booking, ctx);
    if (!commission || commission.providerEmail !== providerEmail) return;
    const month = months.get(commission.month) || { month: commission.month, items: [], amount: 0 };
    month.items.push({ booking, commission });
    month.amount += commission.amount;
    months.set(commission.month, month);
  });

  return [...months.values()]
    .map((month) => {
      const dates = monthDates(month.month, graceDays);
      const payment = latestPayment(ctx.payments, providerEmail, month.month);
      const amount = Math.round(month.amount * 100) / 100;
      const pastDue = ctx.now >= dates.overdueFrom;

      let status;
      if (amount === 0) status = "free";
      else if (payment?.status === "confirmed") status = "paid";
      else if (ctx.now < dates.closesAt) status = "open";
      else if (payment?.status === "submitted") status = "awaiting";
      else status = pastDue ? "overdue" : "due";

      return {
        ...month,
        amount,
        label: monthLabel(month.month),
        ...dates,
        payment,
        status,
        // Unpaid after the grace day: the account is on hold.
        blocking: amount > 0 && status !== "paid" && status !== "open" && pastDue,
      };
    })
    .sort((a, b) => b.month.localeCompare(a.month));
}

export function getProviderBilling(email, ctx = loadBillingContext()) {
  const statements = getStatements(email, ctx);
  const account = ctx.accounts.find((item) => lower(item?.email) === lower(email));
  const unpaid = statements.filter((s) => ["due", "awaiting", "overdue"].includes(s.status));

  return {
    statements,
    owed: unpaid.reduce((total, s) => total + s.amount, 0),
    unpaid,
    current: statements.find((s) => s.status === "open") || null,
    onHold: statements.some((s) => s.blocking),
    freeUntil: freeUntilFor(account, ctx.settings),
  };
}

/* Every provider with locked bookings, for the admin. */
export function getAllBilling(ctx = loadBillingContext()) {
  const emails = new Set();
  ctx.bookings.forEach((booking) => {
    if (isPriceLocked(booking)) emails.add(providerEmailOf(booking, ctx.venues));
  });
  emails.delete("");

  return [...emails].map((email) => {
    const account = ctx.accounts.find((item) => lower(item?.email) === email);
    return {
      email,
      account,
      name:
        account?.businessName ||
        [account?.firstName, account?.lastName].filter(Boolean).join(" ") ||
        email,
      accountType: account?.accountType || "",
      ...getProviderBilling(email, ctx),
    };
  });
}

/* Admin totals: owed (closed months not yet confirmed), this month, paid. */
export function summarizeCommission(ctx = loadBillingContext()) {
  const summary = {
    due: { count: 0, amount: 0 },
    open: { count: 0, amount: 0 },
    settled: { count: 0, amount: 0 },
    onHold: 0,
    awaiting: 0,
  };
  getAllBilling(ctx).forEach((provider) => {
    if (provider.onHold) summary.onHold += 1;
    provider.statements.forEach((s) => {
      if (s.status === "paid") {
        summary.settled.count += 1;
        summary.settled.amount += s.amount;
      } else if (s.status === "open") {
        summary.open.count += 1;
        summary.open.amount += s.amount;
      } else if (s.status !== "free") {
        summary.due.count += 1;
        summary.due.amount += s.amount;
        if (s.status === "awaiting") summary.awaiting += 1;
      }
    });
  });
  return summary;
}

/* ---------------- payments ---------------- */

export function getPayments() {
  return readArray(PAYMENTS_KEY);
}

function savePayments(payments) {
  localStorage.setItem(PAYMENTS_KEY, JSON.stringify(payments));
  window.dispatchEvent(new Event(COMMISSION_EVENT));
}

const REFERENCE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ./-]{3,39}$/;

/* Provider says they have paid a month. Only the admin can confirm it. */
export function submitPaymentReference({ providerEmail, providerName, month, amount, reference, accountLabel }) {
  const ref = String(reference || "").trim();
  if (!REFERENCE_PATTERN.test(ref)) {
    throw new Error("Enter the transaction ID from your MoMo or bank receipt (4 to 40 letters or numbers).");
  }
  const email = lower(providerEmail);
  const payments = getPayments().map((p) =>
    lower(p.providerEmail) === email && p.month === month && p.status !== "confirmed"
      ? { ...p, status: "replaced" }
      : p
  );
  const record = {
    id: `pay-${Date.now()}`,
    providerEmail: email,
    providerName: String(providerName || email).slice(0, 80),
    month,
    amount: Number(amount) || 0,
    reference: ref,
    accountLabel: String(accountLabel || "").slice(0, 80),
    status: "submitted",
    submittedAt: new Date().toISOString(),
  };
  savePayments([record, ...payments]);
  return record;
}

function reviewPayment(paymentId, changes) {
  let found = null;
  const payments = getPayments().map((p) => {
    if (p.id !== paymentId) return p;
    found = { ...p, ...changes, reviewedAt: new Date().toISOString() };
    return found;
  });
  if (!found) throw new Error("That payment could not be found. Refresh and try again.");
  savePayments(payments);
  return found;
}

export function confirmPayment(paymentId, adminEmail) {
  return reviewPayment(paymentId, { status: "confirmed", reviewedBy: adminEmail || "admin" });
}

export function rejectPayment(paymentId, adminEmail, note) {
  return reviewPayment(paymentId, {
    status: "rejected",
    reviewedBy: adminEmail || "admin",
    note: String(note || "").trim().slice(0, 200),
  });
}

/* Admin records a payment they received without a provider reference. */
export function recordPaymentByAdmin({ providerEmail, providerName, month, amount }, adminEmail) {
  const record = {
    id: `pay-${Date.now()}`,
    providerEmail: lower(providerEmail),
    providerName: String(providerName || providerEmail).slice(0, 80),
    month,
    amount: Number(amount) || 0,
    reference: "Recorded by admin",
    status: "confirmed",
    submittedAt: new Date().toISOString(),
    reviewedAt: new Date().toISOString(),
    reviewedBy: adminEmail || "admin",
  };
  savePayments([record, ...getPayments()]);
  return record;
}

/* ---------------- formatting ---------------- */

export function formatCedis(amount) {
  return `GH₵${Number(amount || 0).toLocaleString("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDay(date) {
  return date
    ? new Date(date).toLocaleDateString("en-GH", { day: "numeric", month: "short", year: "numeric" })
    : "";
}
