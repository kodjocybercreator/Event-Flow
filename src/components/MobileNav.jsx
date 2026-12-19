import { Link, useLocation } from "react-router-dom";
import { getNotificationKey, readNotifications } from "../lib/notifications";
import { isNavItemActive, navItemsFor } from "../lib/navigation";
import { useLiveValue } from "../lib/useLive";
import MeMenu from "./MeMenu";

const BADGE_EVENTS = ["eventflow-notifications-updated", "eventflow-auth-changed", "storage"];

/*
 * Phone bottom bar. Each account type gets its own buttons (see
 * lib/navigation.js). "Me" opens a small menu with the profile and sign out.
 */

const ICONS = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z",
  dashboard: "M4 4h7v7H4V4Zm9 0h7v4h-7V4ZM4 13h7v7H4v-7Zm9-3h7v10h-7V10Z",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.35-4.35",
  venue: "M4 21V8l8-5 8 5v13M9 21v-6h6v6",
  chat: "M21 12a8 8 0 0 1-8 8H4l2.2-2.6A8 8 0 1 1 21 12Zm-12 0h.01M12 12h.01M16 12h.01",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 8a8 8 0 0 1 16 0",
  calendar: "M7 3v3m10-3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z",
  briefcase: "M9 6V4h6v2M4 7h16v12H4V7Zm0 5h16",
};

function readUnread() {
  try {
    const user = JSON.parse(localStorage.getItem("eventflowUser") || "null");
    if (!user) return 0;
    return readNotifications(getNotificationKey(user)).filter((item) => !item?.read).length;
  } catch {
    return 0;
  }
}

export default function MobileNav({ user }) {
  const location = useLocation();
  const unread = useLiveValue(readUnread, BADGE_EVENTS);
  const items = navItemsFor(user);

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-paper/95 backdrop-blur-xl lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <ul className="mx-auto flex max-w-lg items-stretch">
        {items.map((item) => {
          const active = isNavItemActive(item, location);
          const badge = item.badge ? unread : 0;
          const className = `relative flex min-h-[56px] w-full flex-col items-center justify-center gap-0.5 px-1 pt-1.5 text-[11px] font-semibold transition-colors ${
            active ? "text-gold" : "text-mist hover:text-cream"
          }`;
          const content = (
            <>
              <span className="relative">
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
                  <path d={ICONS[item.icon] || ICONS.home} />
                </svg>
                {badge > 0 && (
                  <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[9px] font-bold text-cream">
                    {badge > 9 ? "9+" : badge}
                    <span className="sr-only"> unread</span>
                  </span>
                )}
              </span>
              <span className="truncate">{item.label}</span>
              {active && <span className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-gold" />}
            </>
          );
          return (
            <li key={item.label} className="min-w-0 flex-1">
              {item.me ? (
                <MeMenu user={user} placement="above" buttonClassName={className}>
                  {content}
                </MeMenu>
              ) : (
                <Link to={item.to} aria-current={active ? "page" : undefined} className={className}>
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
