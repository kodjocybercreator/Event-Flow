/*
 * Navigation per account type. The top bar and the phone bottom bar both
 * read from here so each role sees only what it uses: a venue owner never
 * gets a "Venues" button, a vendor gets Services, and so on.
 */
import { roleOf } from "./profile";

export const ME_PATH = { organizer: "/organizer/me", vendor: "/account/profile", venue: "/account/profile" };

export const DASHBOARD_PATH = {
  organizer: "/dashboard/organizer",
  vendor: "/dashboard/vendor",
  venue: "/dashboard/venue",
};

export function navItemsFor(user) {
  const role = roleOf(user);

  if (role === "organizer") {
    return [
      { label: "Home", to: DASHBOARD_PATH.organizer, icon: "dashboard" },
      { label: "Discover", to: "/discover", icon: "search", match: ["/discover", "/venues"] },
      { label: "Bookings", to: "/dashboard/organizer#organizer-provider-negotiations", icon: "calendar" },
      { label: "Messages", to: "/messages", icon: "chat", badge: true },
      { label: "Me", to: ME_PATH.organizer, icon: "user", me: true },
    ];
  }

  if (role === "vendor") {
    return [
      { label: "Home", to: DASHBOARD_PATH.vendor, icon: "dashboard" },
      { label: "Bookings", to: "/dashboard/vendor/bookings", icon: "calendar" },
      { label: "Services", to: "/dashboard/vendor/services", icon: "briefcase" },
      { label: "Messages", to: "/messages", icon: "chat", badge: true },
      { label: "Me", to: ME_PATH.vendor, icon: "user", me: true },
    ];
  }

  if (role === "venue") {
    return [
      { label: "Home", to: DASHBOARD_PATH.venue, icon: "dashboard" },
      { label: "Bookings", to: "/dashboard/venue#venue-bookings", icon: "calendar" },
      { label: "Listings", to: "/dashboard/venue#venue-listings", icon: "venue" },
      { label: "Messages", to: "/messages", icon: "chat", badge: true },
      { label: "Me", to: ME_PATH.venue, icon: "user", me: true },
    ];
  }

  return [
    { label: "Home", to: "/", icon: "home" },
    { label: "Discover", to: "/discover", icon: "search", match: ["/discover", "/venues"] },
    { label: "Sign in", to: "/login", icon: "user" },
  ];
}

export function isNavItemActive(item, location) {
  const [path, hash] = item.to.split("#");
  if (item.match) return item.match.some((prefix) => location.pathname.startsWith(prefix));
  if (path === "/") return location.pathname === "/";
  if (location.pathname !== path) return false;
  return hash ? location.hash === `#${hash}` : !location.hash;
}

/* Clears the session. Bookings and listings stay in place. */
export function signOut() {
  localStorage.removeItem("eventflowUser");
  localStorage.removeItem("eventflowLoggedIn");
  window.dispatchEvent(new Event("eventflow-auth-changed"));
}

/* What to call someone in the header: their business for providers. */
export function displayNameFor(user) {
  const person = `${user?.firstName || ""} ${user?.lastName || ""}`.trim();
  const role = roleOf(user);
  if (role === "vendor" || role === "venue") return user?.businessName || user?.vendorName || person || "Your business";
  return person || "Your account";
}
