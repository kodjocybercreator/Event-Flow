import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import {
  getNotificationKey,
  readNotifications,
  saveNotifications,
  withDelivery,
  getDeliveryChannels,
  isCounterOffer,
  formatRelativeTime,
  externalDeliveryEnabled,
  stripDelivery,
} from "../lib/notifications";
import { Icon } from "../components/ui/Icon";

function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem("eventflowUser") || "null");
  } catch {
    return null;
  }
}

function getDashboardPath(user) {
  const accountType = String(
    user?.accountType || user?.role || ""
  ).toLowerCase();

  if (accountType === "vendor") return "/dashboard/vendor";
  if (
    accountType === "venue" ||
    accountType === "venueowner" ||
    accountType === "venue_owner"
  ) {
    return "/dashboard/venue";
  }

  return "/dashboard/organizer";
}

function iconForType(type) {
  const value = String(type || "").toLowerCase();

  if (value.includes("counter")) return "swap";
  if (value.includes("quotation") || value.includes("quote")) return "tag";
  if (value.includes("booking")) return "clipboard";
  if (value.includes("registration") || value.includes("approval")) return "check";
  if (value.includes("message") || value.includes("chat")) return "mail";

  return "bell";
}

function DeliveryChips({ channels }) {
  const labels = { gmail: "Gmail", sms: "SMS" };

  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {channels.map((channel) => (
        <span
          key={channel}
          className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-bold text-emerald-500"
        >
          <span aria-hidden="true"><Icon name="check" /></span>
          {labels[channel] || channel}
        </span>
      ))}
    </span>
  );
}

const FILTERS = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "counter", label: "Counter offers" },
];

export default function Messages() {
  const navigate = useNavigate();
  const [user] = useState(() => getCurrentUser());
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState("all");

  const notificationKey = useMemo(() => getNotificationKey(user), [user]);

  useEffect(() => {
    if (!notificationKey) return;

    const load = () => {
      setNotifications(
        readNotifications(notificationKey).map(withDelivery)
      );
    };

    load();

    const events = [
      "eventflow-notifications-updated",
      "eventflow-bookings-updated",
      "eventflow-booking-updated",
      "storage",
    ];

    events.forEach((name) => window.addEventListener(name, load));

    return () => {
      events.forEach((name) => window.removeEventListener(name, load));
    };
  }, [notificationKey]);

  const visible = useMemo(() => {
    const sorted = [...notifications].sort(
      (a, b) =>
        new Date(b?.createdAt || 0).getTime() -
        new Date(a?.createdAt || 0).getTime()
    );

    if (filter === "unread") {
      return sorted.filter((item) => !item?.read);
    }

    if (filter === "counter") {
      return sorted.filter((item) => isCounterOffer(item));
    }

    return sorted;
  }, [notifications, filter]);

  const unread = notifications.filter((item) => !item?.read).length;

  const markRead = (id) => {
    const updated = notifications.map((item) =>
      String(item.id) === String(id) ? { ...item, read: true } : item
    );

    setNotifications(updated);
    saveNotifications(
      notificationKey,
      updated.map(stripDelivery)
    );
  };

  const markAllRead = () => {
    const updated = notifications.map((item) => ({ ...item, read: true }));

    setNotifications(updated);
    saveNotifications(
      notificationKey,
      updated.map(stripDelivery)
    );
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-paper text-cream">
        <Navbar />
        <main className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-4 py-10 sm:py-16 text-center">
          <h1 className="text-2xl font-bold text-cream">Sign in to view messages</h1>
          <p className="mt-3 text-sm text-mist">
            Your booking updates, quotations and counter offers live in your
            EventFlow account.
          </p>
          <Link
            to="/login"
            className="mt-6 rounded-xl bg-gold px-6 py-3 text-sm font-semibold text-cream transition hover:bg-gold-dim"
          >
            Sign in
          </Link>
        </main>
      </div>
    );
  }

  const dashboardPath = getDashboardPath(user);

  return (
    <div className="min-h-screen bg-paper text-cream">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 pb-12 sm:pb-28 pt-8 sm:px-6 lg:px-8 lg:pb-16">
        {/* Header */}
        <section className="overflow-hidden rounded-2xl border border-line bg-raised shadow-sm">
          <div className="relative px-6 py-7 sm:px-8">
            <div className="absolute inset-x-0 top-0 h-1 bg-gold" />

            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <p className="text-xs font-bold text-gold">
                  Inbox
                </p>

                <h1 className="mt-1 text-2xl font-bold tracking-tight text-cream sm:text-3xl">
                  Messages
                </h1>

                <p className="mt-2 max-w-xl text-sm leading-6 text-mist">
                  Booking requests, quotations and counter offers from
                  providers.{externalDeliveryEnabled
                    ? " We also send each one to your email and by SMS."
                    : ""}
                </p>
              </div>

              <div className="flex items-center gap-3">
                {unread > 0 && (
                  <span className="rounded-full border border-gold/30 bg-gold/10 px-3 py-1.5 text-xs font-bold text-gold">
                    {unread} unread
                  </span>
                )}

                <Link
                  to={dashboardPath}
                  className="rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-bold text-mist transition hover:border-gold/30 hover:text-cream"
                >
                  My dashboard
                </Link>
              </div>
            </div>

            {/* Filters */}
            <div className="mt-6 flex flex-wrap gap-2">
              {FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                    filter === item.id
                      ? "bg-gold text-cream"
                      : "border border-line bg-surface text-mist hover:text-cream"
                  }`}
                >
                  {item.label}
                </button>
              ))}

              {unread > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="ml-auto rounded-full px-4 py-2 text-xs font-semibold text-gold transition hover:text-gold-dim"
                >
                  Mark all as read
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Message list */}
        <section className="mt-5 overflow-hidden rounded-2xl border border-line bg-raised shadow-sm">
          {visible.length === 0 ? (
            <div className="px-6 py-8 sm:py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gold/10 text-xl text-gold">
                <Icon name="mail" />
              </div>

              <h2 className="mt-5 text-lg font-bold text-cream">
                {filter === "unread"
                  ? "You're all caught up"
                  : "No messages yet"}
              </h2>

              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-mist">
                {filter === "counter"
                  ? "Counter offers from providers will appear here."
                  : "Updates about your bookings, quotations and counter offers will land here."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {visible.map((item) => {
                const channels = getDeliveryChannels(item);
                const counter = isCounterOffer(item);

                return (
                  <li key={String(item.id)}>
                    <button
                      type="button"
                      onClick={() => {
                        markRead(item.id);
                        // e.g. the sign-up notification opens the profile page.
                        if (typeof item.link === "string" && item.link.startsWith("/")) navigate(item.link);
                      }}
                      className={`flex w-full items-start gap-4 px-5 py-5 text-left transition hover:bg-surface sm:px-7 ${
                        item.read ? "bg-raised" : "bg-gold/5"
                      }`}
                    >
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base ${
                          counter
                            ? "bg-gold/15 text-gold"
                            : "bg-surface text-mist"
                        }`}
                        aria-hidden="true"
                      >
                        <Icon name={iconForType(item.type)} />
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-sm font-bold ${
                              item.read ? "text-mist" : "text-cream"
                            }`}
                          >
                            {item.title || "EventFlow update"}
                          </span>

                          {!item.read && (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-gold" />
                          )}

                          <span className="text-[11px] text-fog">
                            {formatRelativeTime(item.createdAt)}
                          </span>
                        </span>

                        <span className="mt-1 block text-sm leading-6 text-mist">
                          {item.message}
                        </span>

                        <span className="mt-2.5 flex flex-wrap items-center gap-3">
                          {externalDeliveryEnabled && <DeliveryChips channels={channels} />}

                          {item.bookingId && (
                            <span className="font-mono text-xs font-bold text-fog">
                              {item.bookingId}
                            </span>
                          )}

                          <span className="text-xs font-semibold text-gold-dim">
                            {item.link ? item.linkLabel || "Open" : "Open in dashboard"} <Icon name="arrow-right" />
                          </span>
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {externalDeliveryEnabled && (
          <p className="mt-5 text-center text-xs text-fog">
            Every update here is also sent to your email and by SMS, so you
            never miss a booking.
          </p>
        )}
      </main>
    </div>
  );
}
