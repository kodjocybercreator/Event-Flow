/*
 * Profile details and the "finish your profile" nudge. Sign-up only asks
 * for the basics; everything else can be filled in later from
 * /account/profile.
 */

import { validPoint } from "./geo";

const ACCOUNTS_KEY = "eventflowAccounts";
const USER_KEY = "eventflowUser";

export const PROFILE_PATH = "/account/profile";

export const VENDOR_CATEGORIES = [
  "Photography",
  "Videography",
  "Photography & Videography",
  "Decoration",
  "DJ & Music",
  "Catering",
  "Makeup & Beauty",
  "Event Planning",
  "MC & Hosting",
  "Florist",
  "Fashion & Styling",
  "Transportation",
  "Other",
];

export function roleOf(user) {
  const role = String(user?.accountType || user?.role || "").toLowerCase();
  return ["venueowner", "venue_owner"].includes(role) ? "venue" : role;
}

/* Fields each role should fill in, with what they are called on screen. */
const REQUIRED = {
  organizer: { firstName: "first name", lastName: "last name", phone: "phone number" },
  vendor: {
    firstName: "first name",
    phone: "phone number",
    businessName: "business name",
    category: "service category",
    location: "location",
    bio: "short description of your business",
  },
  venue: {
    firstName: "first name",
    phone: "phone number",
    businessName: "business name",
    location: "location",
  },
};

export function missingProfileFields(user) {
  const fields = REQUIRED[roleOf(user)] || {};
  return Object.entries(fields)
    .filter(([key]) => !String(user?.[key] ?? "").trim())
    .map(([, label]) => label);
}

export function isProfileComplete(user) {
  return missingProfileFields(user).length === 0;
}

const GHANA_PHONE = /^(\+?233|0)[235]\d{8}$/;

/* Validates the profile form. Returns { values, errors }. */
export function validateProfile(input, role) {
  const text = (value, max) => String(value ?? "").trim().slice(0, max);
  const values = {
    firstName: text(input.firstName, 50),
    lastName: text(input.lastName, 50),
    phone: text(input.phone, 20),
    businessName: text(input.businessName, 80),
    category: text(input.category, 60),
    location: text(input.location, 80),
    bio: text(input.bio, 800),
    instagram: text(input.instagram, 60).replace(/^@/, ""),
    pin: validPoint(input.pin?.lat, input.pin?.lng),
  };
  const errors = {};

  if (!values.firstName) errors.firstName = "Enter your first name.";
  if (values.phone && !GHANA_PHONE.test(values.phone.replace(/[\s-]/g, ""))) {
    errors.phone = "Enter a Ghana number, like 024 123 4567 or +233 24 123 4567.";
  }
  if (role === "vendor" && values.category && !VENDOR_CATEGORIES.includes(values.category)) {
    errors.category = "Choose a category from the list.";
  }
  if (values.instagram && !/^[A-Za-z0-9._]{1,30}$/.test(values.instagram)) {
    errors.instagram = "Use just the Instagram handle, like ama.shots";
  }
  return { values, errors };
}

/* Saves to the account list and the signed-in session together. */
export function saveProfile(user, values) {
  const accounts = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "[]");
  if (!Array.isArray(accounts)) throw new Error("Your account could not be found.");

  const email = String(user?.email || "").toLowerCase();
  const index = accounts.findIndex((account) => String(account?.email || "").toLowerCase() === email);
  if (index === -1) throw new Error("Your account could not be found. Please sign in again.");

  const updated = {
    ...accounts[index],
    ...values,
    vendorName: values.businessName || accounts[index].vendorName,
    updatedAt: new Date().toISOString(),
  };
  accounts[index] = updated;
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));

  // The session copy never carries large fields such as portfolio images.
  const session = { ...updated };
  delete session.images;
  delete session.password;
  const nextSession = { ...JSON.parse(localStorage.getItem(USER_KEY) || "{}"), ...session };
  delete nextSession.password;
  localStorage.setItem(USER_KEY, JSON.stringify(nextSession));
  window.dispatchEvent(new Event("eventflow-auth-changed"));
  return updated;
}

function notificationKeyFor(user) {
  const email = String(user?.email || "").toLowerCase();
  const prefix = { organizer: "Organizer", vendor: "Vendor", venue: "Venue" }[roleOf(user)];
  return prefix && email ? `eventflow${prefix}Notifications_${email}` : null;
}

/* Inbox notification sent right after sign-up. */
export function sendWelcomeNotification(user) {
  const key = notificationKeyFor(user);
  if (!key) return;
  const role = roleOf(user);
  const message =
    role === "organizer"
      ? "Add your phone number and details so providers can reach you about bookings. You can do this any time."
      : "Add your business name, location and a short description so organizers can find you. Then add your first " +
        (role === "venue" ? "venue." : "service.");

  try {
    const existing = JSON.parse(localStorage.getItem(key) || "[]");
    const list = Array.isArray(existing) ? existing : [];
    const item = {
      id: `welcome-${Date.now()}`,
      type: "profile",
      title: "Welcome to EventFlow. Finish setting up your profile",
      message,
      link: PROFILE_PATH,
      linkLabel: "Edit profile",
      read: false,
      createdAt: new Date().toISOString(),
    };
    localStorage.setItem(key, JSON.stringify([item, ...list]));
    window.dispatchEvent(new Event("eventflow-notifications-updated"));
  } catch (error) {
    console.error("Unable to save welcome notification:", error);
  }
}
