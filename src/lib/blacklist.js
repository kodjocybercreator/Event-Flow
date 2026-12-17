/*
 * Accounts the admin has blacklisted. A blacklisted person cannot sign
 * in, their listings are hidden, and the same email or phone number
 * cannot register again until the admin lifts it.
 */

const BLACKLIST_KEY = "eventflowBlacklist";
const BLACKLIST_EVENT = "eventflow-blacklist-updated";

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

/* Compare Ghana numbers by their last 9 digits: 024..., +23324... match. */
function normalizePhone(value) {
  const digits = String(value || "").replace(/\D/g, "");
  return digits.length >= 9 ? digits.slice(-9) : "";
}

export function getBlacklist() {
  try {
    const list = JSON.parse(localStorage.getItem(BLACKLIST_KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch (error) {
    console.error("Unable to read blacklist:", error);
    return [];
  }
}

function saveBlacklist(list) {
  localStorage.setItem(BLACKLIST_KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(BLACKLIST_EVENT));
}

export function findBlacklistEntry({ email, phone } = {}, list = getBlacklist()) {
  const mail = normalizeEmail(email);
  const tel = normalizePhone(phone);
  return (
    list.find(
      (entry) =>
        (mail && normalizeEmail(entry.email) === mail) ||
        (tel && normalizePhone(entry.phone) === tel)
    ) || null
  );
}

export function isBlacklisted(person, list) {
  return Boolean(findBlacklistEntry(person, list));
}

export function blacklistAccount(account, reason, adminEmail) {
  const email = normalizeEmail(account?.email);
  if (!email) throw new Error("This account has no email address to blacklist.");

  const list = getBlacklist();
  if (findBlacklistEntry(account, list)) return list;

  const entry = {
    id: `bl-${Date.now()}`,
    email,
    phone: String(account?.phone || "").trim(),
    name:
      [account?.firstName, account?.lastName].filter(Boolean).join(" ") ||
      account?.businessName ||
      email,
    accountType: account?.accountType || "",
    reason: String(reason || "").trim().slice(0, 300),
    createdAt: new Date().toISOString(),
    by: adminEmail || "admin",
  };
  const next = [entry, ...list];
  saveBlacklist(next);
  return next;
}

export function liftBlacklist(entryId) {
  const next = getBlacklist().filter((entry) => entry.id !== entryId);
  saveBlacklist(next);
  return next;
}

export { BLACKLIST_EVENT };
