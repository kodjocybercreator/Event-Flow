/*
 * Accounts the admin has blacklisted. A blacklisted person cannot sign
 * in, their listings are hidden, and the same email or phone number
 * cannot register again until the admin lifts it.
 *
 * The server holds the real list (api/site.js). The admin's browser keeps a
 * copy of all of it; anyone else's only ever learns about its own user.
 */
import { addToBlacklist, checkPerson, removeFromBlacklist } from "./siteApi";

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
  if (!email && !normalizePhone(account?.phone)) throw new Error("Enter an email address or a phone number.");

  const list = getBlacklist();
  if (findBlacklistEntry(account, list)) return list;

  const entry = {
    id: `bl-${Date.now()}`,
    email,
    phone: String(account?.phone || "").trim(),
    name:
      [account?.firstName, account?.lastName].filter(Boolean).join(" ") ||
      account?.businessName ||
      email ||
      String(account?.phone || "").trim(),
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

const OWN_ENTRY = "server";

/* Asks the server about one person, and falls back to what is known here. */
export async function checkBlacklisted({ email, phone } = {}) {
  try {
    const { ready, blocked } = await checkPerson({ email, phone });
    if (ready) {
      const list = getBlacklist();
      const others = list.filter((entry) => entry.id !== OWN_ENTRY);
      const next = blocked && !findBlacklistEntry({ email, phone }, others)
        ? [{ id: OWN_ENTRY, email: normalizeEmail(email), phone: String(phone || "") }, ...others]
        : others;
      if (JSON.stringify(next) !== JSON.stringify(list)) saveBlacklist(next);
    }
  } catch (error) {
    // An unreachable server must not lock everyone out.
    console.error("Blacklist check skipped:", error.message);
  }
  return isBlacklisted({ email, phone });
}

/* Admin: takes the server's list, first sending up any made only in this browser. */
export async function syncBlacklist(serverList) {
  let list = serverList;
  for (const entry of getBlacklist().filter((item) => String(item.id).startsWith("bl-"))) {
    list = (await addToBlacklist(entry)).blacklist;
  }
  saveBlacklist(list);
}

/* Admin: block or unblock for everyone, or only here when storage isn't connected. */
export async function blockPerson(person, reason, shared) {
  if (!shared) return blacklistAccount(person, reason);
  const name = [person.firstName, person.lastName].filter(Boolean).join(" ") || person.businessName || "";
  const { blacklist } = await addToBlacklist({ ...pick(person), name, reason });
  return saveBlacklist(blacklist);
}

export async function unblockPerson(id, shared) {
  if (!shared) return liftBlacklist(id);
  return saveBlacklist((await removeFromBlacklist(id)).blacklist);
}

const pick = ({ email, phone, accountType }) => ({ email, phone, accountType });

export { BLACKLIST_EVENT };
