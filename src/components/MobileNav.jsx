import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  getNotificationKey,
  readNotifications,
} from "../lib/notifications";

/*
 * =====================================================
 * MOBILE BOTTOM NAV
 *
 * Phone layouts get their navigation at the bottom of
 * the screen. The first button is the user's dashboard
 * (their home inside EventFlow) and the globe button
 * always opens the public website home (/), which is
 * separate from the dashboard home.
 * =====================================================
 */

function Icon({ path }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

const ICONS = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z",
  dashboard:
    "M4 4h7v7H4V4Zm9 0h7v4h-7V4ZM4 13h7v7H4v-7Zm9-3h7v10h-7V10Z",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.35-4.35",
  venue: "M4 21V8l8-5 8 5v13M9 21v-6h6v6",
  chat:
    "M21 12a8 8 0 0 1-8 8H4l2.2-2.6A8 8 0 1 1 21 12Zm-12 0h.01M12 12h.01M16 12h.01",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 8a8 8 0 0 1 16 0",
  globe:
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0 0c2.5-2.4 3.75-5.4 3.75-9S14.5 5.4 12 3c-2.5 2.4-3.75 5.4-3.75 9S9.5 18.6 12 21ZM3.5 9h17M3.5 15h17",
  calendar:
    "M7 3v3m10-3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z",
};

function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem("eventflowUser") || "null");
  } catch {
    return null;
  }
}

export default function MobileNav() {
  const location = useLocation();
  const [user, setUser] = useState(() => getCurrentUser());
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    const updateUser = () => setUser(getCurrentUser());

    updateUser();

    window.addEventListener("eventflow-auth-changed", updateUser);
    window.addEventListener("storage", updateUser);

    return () => {
      window.removeEventListener("eventflow-auth-changed", updateUser);
      window.removeEventListener("storage", updateUser);
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setUnread(0);
      return;
    }

    const load = () => {
      const key = getNotificationKey(user);
      setUnread(readNotifications(key).filter((item) => !item?.read).length);
    };

    load();

    const events = ["eventflow-notifications-updated", "storage"];
    events.forEach((name) => window.addEventListener(name, load));

    return () => {
      events.forEach((name) => window.removeEventListener(name, load));
    };
  }, [user]);

  const accountType = String(
    user?.accountType || user?.role || ""
  ).toLowerCase();

  const isOrganizer = accountType === "organizer";
  const isVendor = accountType === "vendor";
  const isVenueOwner =
    accountType === "venue" ||
    accountType === "venueowner" ||
    accountType === "venue_owner";

  let items;

  if (isOrganizer) {
    items = [
      { label: "Home", to: "/dashboard/organizer", icon: ICONS.dashboard },
      { label: "Discover", to: "/discover", icon: ICONS.search },
      {
        label: "Messages",
        to: "/messages",
        icon: ICONS.chat,
        badge: unread,
      },
      { label: "Me", to: "/organizer/me", icon: ICONS.user },
      { label: "Site", to: "/", icon: ICONS.globe, site: true },
    ];
  } else if (isVendor) {
    items = [
      { label: "Home", to: "/dashboard/vendor", icon: ICONS.dashboard },
      {
        label: "Bookings",
        to: "/dashboard/vendor/bookings",
        icon: ICONS.calendar,
      },
      { label: "Services", to: "/dashboard/vendor/services", icon: ICONS.home },
      {
        label: "Messages",
        to: "/messages",
        icon: ICONS.chat,
        badge: unread,
      },
      { label: "Site", to: "/", icon: ICONS.globe, site: true },
    ];
  } else if (isVenueOwner) {
    items = [
      { label: "Home", to: "/dashboard/venue", icon: ICONS.dashboard },
      { label: "Venues", to: "/venues", icon: ICONS.venue },
      {
        label: "Messages",
        to: "/messages",
        icon: ICONS.chat,
        badge: unread,
      },
      { label: "Discover", to: "/discover", icon: ICONS.search },
      { label: "Site", to: "/", icon: ICONS.globe, site: true },
    ];
  } else {
    items = [
      { label: "Home", to: "/", icon: ICONS.home },
      { label: "Discover", to: "/discover", icon: ICONS.search },
      { label: "Venues", to: "/venues", icon: ICONS.venue },
      {
        label: user ? "Account" : "Login",
        to: user ? "/organizer/me" : "/login",
        icon: ICONS.user,
      },
    ];
  }

  const isActive = (to) => location.pathname === to.split("#")[0];

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-paper/95 backdrop-blur-xl lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <ul className="mx-auto flex max-w-lg items-stretch">
        {items.map((item) => {
          const active = isActive(item.to);

          return (
            <li key={item.label} className="min-w-0 flex-1">
              <Link
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 pt-2 text-[10px] font-semibold transition-colors ${
                  active
                    ? "text-gold"
                    : item.site
                      ? "text-fog hover:text-cream"
                      : "text-mist hover:text-cream"
                }`}
              >
                <span className="relative">
                  <Icon path={item.icon} />

                  {item.badge > 0 && (
                    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[9px] font-bold text-cream">
                      {item.badge > 9 ? "9+" : item.badge}
                    </span>
                  )}
                </span>

                <span className="truncate">{item.label}</span>

                {active && (
                  <span className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-gold" />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
