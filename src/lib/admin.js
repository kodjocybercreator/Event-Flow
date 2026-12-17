/*
 * Admin sign-in details. They can be changed per deployment with
 * VITE_ADMIN_EMAIL / VITE_ADMIN_PASSWORD. Note: anything in a browser
 * app can be read by visitors, so this is only a stand-in until the app
 * has a real server-side login.
 */
export const ADMIN_EMAIL = String(import.meta.env.VITE_ADMIN_EMAIL || "admin@eventflow.com").trim().toLowerCase();
export const ADMIN_PASSWORD = String(import.meta.env.VITE_ADMIN_PASSWORD || "Admin@123");

export function isAdminEmail(email) {
  return String(email || "").trim().toLowerCase() === ADMIN_EMAIL;
}
