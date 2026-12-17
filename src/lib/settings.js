import { useEffect, useState } from "react";

/*
 * Site-wide settings owned by the admin. Every page reads them from here,
 * so a change in the admin's Settings applies to all accounts at once.
 */

const SETTINGS_KEY = "eventflowSiteSettings";
const SETTINGS_EVENT = "eventflow-settings-updated";

export const BANKS = [
  "CalBank",
  "GCB Bank",
  "Ecobank Ghana",
  "Stanbic Bank",
  "Absa Bank Ghana",
  "Fidelity Bank",
  "Zenith Bank",
  "Access Bank",
  "ADB",
  "Republic Bank",
];

export const MOMO_NETWORKS = ["MTN MoMo", "Telecel Cash", "AT Money"];

export const DEFAULT_SETTINGS = {
  commission: {
    vendorPercent: 10,
    venuePercent: 15,
    freeMonths: 3,
    // Days into the next month before an unpaid month is overdue.
    graceDays: 3,
  },
  // Where providers send their monthly commission.
  paymentAccounts: [],
  // Short notice shown at the top of every page. Empty hides it.
  announcement: "",
  supportPhone: "",
};

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number * 100) / 100));
}

function cleanText(value, max) {
  return String(value ?? "")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim()
    .slice(0, max);
}

/* Validates anything read from storage or typed into the form. */
export function normalizeSettings(raw) {
  const commission = raw?.commission || {};
  const defaults = DEFAULT_SETTINGS.commission;

  const paymentAccounts = (Array.isArray(raw?.paymentAccounts) ? raw.paymentAccounts : [])
    .map((account, index) => ({
      id: cleanText(account?.id, 40) || `acct-${index}`,
      type: account?.type === "momo" ? "momo" : "bank",
      provider: cleanText(account?.provider, 60),
      accountName: cleanText(account?.accountName, 80),
      accountNumber: cleanText(account?.accountNumber, 30),
      branch: cleanText(account?.branch, 60),
    }))
    .filter((account) => account.provider && account.accountNumber)
    .slice(0, 8);

  return {
    commission: {
      vendorPercent: clampNumber(commission.vendorPercent, 0, 50, defaults.vendorPercent),
      venuePercent: clampNumber(commission.venuePercent, 0, 50, defaults.venuePercent),
      freeMonths: clampNumber(commission.freeMonths, 0, 24, defaults.freeMonths),
      graceDays: clampNumber(commission.graceDays, 0, 28, defaults.graceDays),
    },
    paymentAccounts,
    announcement: cleanText(raw?.announcement, 200),
    supportPhone: cleanText(raw?.supportPhone, 20),
  };
}

export function getSettings() {
  try {
    return normalizeSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null") || DEFAULT_SETTINGS);
  } catch (error) {
    console.error("Unable to read site settings, using defaults:", error);
    return normalizeSettings(DEFAULT_SETTINGS);
  }
}

export function saveSettings(next) {
  const clean = normalizeSettings(next);
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(clean));
  window.dispatchEvent(new Event(SETTINGS_EVENT));
  return clean;
}

/* Re-renders when the admin saves, in this tab or another one. */
export function useSiteSettings() {
  const [settings, setSettings] = useState(getSettings);

  useEffect(() => {
    const refresh = () => setSettings(getSettings());
    window.addEventListener(SETTINGS_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(SETTINGS_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return settings;
}
