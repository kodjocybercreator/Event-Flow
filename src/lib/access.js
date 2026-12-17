import { useEffect, useState } from "react";
import { BLACKLIST_EVENT, getBlacklist, isBlacklisted } from "./blacklist";
import { COMMISSION_EVENT, getProviderBilling, loadBillingContext } from "./commission";
import { getSettings } from "./settings";

/*
 * Whether someone may use EventFlow right now: not blacklisted, and (for
 * vendors and venue owners) no commission month past its pay-by date.
 */

const PROVIDER_ROLES = new Set(["vendor", "venue", "venueowner", "venue_owner"]);

export function isProviderRole(accountType) {
  return PROVIDER_ROLES.has(String(accountType || "").toLowerCase());
}

/* Reads storage once; call the returned function for each person. */
export function createAccessChecker() {
  const blacklist = getBlacklist();
  const ctx = loadBillingContext();
  const cache = new Map();

  return (person) => {
    const email = String(person?.email || "").toLowerCase();
    const key = `${email}|${person?.phone || ""}`;
    if (cache.has(key)) return cache.get(key);

    const blacklisted = isBlacklisted(person, blacklist);
    const onHold = Boolean(email) && getProviderBilling(email, ctx).onHold;
    const result = { blacklisted, onHold, allowed: !blacklisted && !onHold };
    cache.set(key, result);
    return result;
  };
}

export function getAccess(person) {
  return createAccessChecker()(person);
}

const WATCHED_EVENTS = [
  BLACKLIST_EVENT,
  COMMISSION_EVENT,
  "eventflow-settings-updated",
  "eventflow-bookings-updated",
  "storage",
];

/* Live access state for the signed-in person. */
export function useAccess(person) {
  const email = person?.email || "";
  const phone = person?.phone || "";
  const [access, setAccess] = useState(() => getAccess({ email, phone }));

  useEffect(() => {
    const refresh = () => setAccess(getAccess({ email, phone }));
    WATCHED_EVENTS.forEach((name) => window.addEventListener(name, refresh));
    // Months roll over while a tab stays open.
    const timer = window.setInterval(refresh, 60 * 1000);
    return () => {
      WATCHED_EVENTS.forEach((name) => window.removeEventListener(name, refresh));
      window.clearInterval(timer);
    };
  }, [email, phone]);

  return access;
}

/* Live commission statements for one provider. */
export function useProviderBilling(email) {
  const [billing, setBilling] = useState(() => getProviderBilling(email || ""));

  useEffect(() => {
    const refresh = () => setBilling(getProviderBilling(email || ""));
    WATCHED_EVENTS.forEach((name) => window.addEventListener(name, refresh));
    const timer = window.setInterval(refresh, 60 * 1000);
    return () => {
      WATCHED_EVENTS.forEach((name) => window.removeEventListener(name, refresh));
      window.clearInterval(timer);
    };
  }, [email]);

  return billing;
}

export function commissionPercentFor(accountType) {
  const { commission } = getSettings();
  return String(accountType || "").toLowerCase().startsWith("venue")
    ? commission.venuePercent
    : commission.vendorPercent;
}
