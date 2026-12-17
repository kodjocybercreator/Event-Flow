import { useMemo } from "react";
import { Icon } from "../ui/Icon";
import CommissionStatus from "../CommissionStatus";
import { getCommission } from "../../lib/commission";
import { getLiveSnapshot } from "../../lib/liveActivity";

/*
 * Admin "Live" board: every booking still in motion (new requests,
 * quotes and counter offers going back and forth, confirmed bookings
 * whose event has not happened yet) plus organizer events that are
 * today or coming up. Data refreshes whenever the parent reloads.
 */

const STATUS_LABELS = {
  pending: "New request",
  requested: "New request",
  new: "New request",
  vendor_counter: "Vendor countered",
  venue_counter: "Venue countered",
  vendor_quoted: "Quote sent",
  quoted: "Quote sent",
  organizer_counter: "Organizer countered",
  counter_sent: "Organizer countered",
  organizer_counter_offer: "Organizer countered",
  accepted: "Confirmed",
  confirmed: "Confirmed",
};

function statusLabel(status) {
  return STATUS_LABELS[status] || String(status || "Open").replaceAll("_", " ");
}

function formatDay(value) {
  if (!value) return "Date to be set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date to be set";
  return date.toLocaleDateString("en-GH", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function LiveDot() {
  return (
    <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald opacity-60 motion-reduce:animate-none" />
      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald" />
    </span>
  );
}

function Column({ title, hint, count, children, empty }) {
  return (
    <section className="flex min-w-0 flex-col rounded-2xl border border-line bg-raised">
      <header className="flex items-baseline justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h3 className="font-bold text-cream">{title}</h3>
          <p className="mt-0.5 text-xs text-fog">{hint}</p>
        </div>
        <span className="text-2xl font-bold tabular-nums text-cream">{count}</span>
      </header>
      {count === 0 ? (
        <p className="px-5 py-6 sm:py-8 text-sm text-mist">{empty}</p>
      ) : (
        <ul className="divide-y divide-line">{children}</ul>
      )}
    </section>
  );
}

function BookingRow({ booking }) {
  return (
    <li className="px-5 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-cream">
            {booking.eventName || booking.eventType || "Untitled event"}
          </p>
          <p className="mt-0.5 truncate text-xs text-mist">
            {booking.organizerName || booking.organizerEmail || "Organizer"} with{" "}
            {booking.providerName}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            booking.status === "accepted" || booking.status === "confirmed"
              ? "bg-emerald/10 text-emerald"
              : "bg-gold/10 text-gold-dim"
          }`}
        >
          {statusLabel(booking.status)}
        </span>
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fog">
        <span className="inline-flex items-center gap-1.5">
          <Icon name="calendar" /> {formatDay(booking.eventDate)}
        </span>
        {booking.location && (
          <span className="inline-flex items-center gap-1.5">
            <Icon name="pin" /> {booking.location}
          </span>
        )}
      </p>
      {getCommission(booking) && (
        <div className="mt-2">
          <CommissionStatus booking={booking} compact />
        </div>
      )}
    </li>
  );
}

function EventRow({ event }) {
  return (
    <li className="flex items-start justify-between gap-3 px-5 py-4">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-cream">{event.name || "Untitled event"}</p>
        <p className="mt-0.5 truncate text-xs text-mist">
          {event.organizerName || event.organizerEmail || "Organizer"}
          {event.location ? `, ${event.location}` : ""}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className={`text-xs font-semibold ${event.isToday ? "text-emerald" : "text-mist"}`}>
          {event.isToday ? "Today" : formatDay(event.date)}
        </p>
        {event.guestCount > 0 && (
          <p className="mt-0.5 text-[11px] text-fog">{event.guestCount} guests</p>
        )}
      </div>
    </li>
  );
}

export default function LiveActivity({ bookings, events, lastUpdated, limit }) {
  const live = useMemo(() => getLiveSnapshot(bookings, events), [bookings, events]);
  const cap = (list) => (limit ? list.slice(0, limit) : list);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-sm text-mist">
        <LiveDot />
        <span>
          <strong className="font-semibold text-cream">{live.negotiating.length + live.upcoming.length}</strong>{" "}
          bookings in progress, <strong className="font-semibold text-cream">{live.today.length}</strong> happening today
        </span>
        {lastUpdated && (
          <span className="text-xs text-fog">
            Updated {new Date(lastUpdated).toLocaleTimeString("en-GH", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </span>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Column
          title="Being negotiated"
          hint="Requests, quotes and counter offers"
          count={live.negotiating.length}
          empty="No open requests right now."
        >
          {cap(live.negotiating).map((booking) => (
            <BookingRow key={booking.key} booking={booking} />
          ))}
        </Column>

        <Column
          title="Confirmed and coming up"
          hint="Price agreed, event not yet held"
          count={live.upcoming.length}
          empty="No confirmed bookings ahead."
        >
          {cap(live.upcoming).map((booking) => (
            <BookingRow key={booking.key} booking={booking} />
          ))}
        </Column>

        <Column
          title="Live and upcoming events"
          hint="Organizer events from today on"
          count={live.events.length}
          empty="No events scheduled yet."
        >
          {cap(live.events).map((event) => (
            <EventRow key={event.key} event={event} />
          ))}
        </Column>
      </div>
    </div>
  );
}
