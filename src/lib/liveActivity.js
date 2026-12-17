/*
 * Pure helpers that turn raw bookings/events from localStorage into the
 * admin's live view. Kept out of the component so they stay testable.
 */

const CLOSED = new Set([
  "rejected",
  "declined",
  "cancelled",
  "canceled",
  "completed",
  "expired",
]);

const CONFIRMED = new Set(["accepted", "confirmed"]);

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

function dayValue(value) {
  if (!value) return null;
  const date = new Date(String(value).length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function bookingStatus(booking) {
  return String(
    booking?.status || booking?.negotiationStatus || booking?.quotationStatus || "pending"
  )
    .trim()
    .toLowerCase();
}

function providerName(booking) {
  return (
    booking?.vendorName ||
    booking?.venueName ||
    booking?.providerName ||
    booking?.businessName ||
    "Provider"
  );
}

function byDate(a, b) {
  return (a.day ?? Infinity) - (b.day ?? Infinity);
}

export function getLiveSnapshot(bookings = [], events = []) {
  const today = startOfToday();

  const openBookings = (Array.isArray(bookings) ? bookings : [])
    .map((booking, index) => {
      const status = bookingStatus(booking);
      const eventDate = booking?.eventDate || booking?.date;
      return {
        ...booking,
        key: String(booking?.id ?? booking?.bookingId ?? `booking-${index}`),
        status,
        eventDate,
        day: dayValue(eventDate),
        providerName: providerName(booking),
        location: booking?.location || booking?.eventLocation || booking?.venueLocation || "",
      };
    })
    .filter((booking) => !CLOSED.has(booking.status))
    // events already in the past are no longer "live"
    .filter((booking) => booking.day === null || booking.day >= today);

  const negotiating = openBookings
    .filter((booking) => !CONFIRMED.has(booking.status))
    .sort(byDate);

  const upcoming = openBookings
    .filter((booking) => CONFIRMED.has(booking.status))
    .sort(byDate);

  const liveEvents = (Array.isArray(events) ? events : [])
    .map((event, index) => {
      const day = dayValue(event?.date || event?.eventDate);
      return {
        ...event,
        key: String(event?.id ?? `event-${index}`),
        date: event?.date || event?.eventDate,
        day,
        isToday: day === today,
        guestCount: Number(event?.guestCount || event?.guests || 0),
      };
    })
    .filter((event) => event.day !== null && event.day >= today)
    .filter((event) => !CLOSED.has(String(event?.status || "").toLowerCase()))
    .sort(byDate);

  const todayBookings = openBookings.filter((booking) => booking.day === today);

  return {
    negotiating,
    upcoming,
    events: liveEvents,
    today: [...todayBookings, ...liveEvents.filter((event) => event.isToday)],
  };
}
