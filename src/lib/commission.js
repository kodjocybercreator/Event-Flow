/*
 * EventFlow commission on bookings whose price is locked. Commission is
 * 10% for vendors and 15% for venue owners. How it is paid happens
 * outside the app: the provider marks it settled here, and the admin
 * can only see the status.
 */

const BOOKINGS_KEY = "eventflowBookings";

export const COMMISSION_RATES = { vendor: 0.1, venue: 0.15 };

const LOCKED_STATUSES = new Set(["accepted", "confirmed", "approved", "completed"]);

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

export function providerKind(booking) {
  const explicit = String(
    booking?.providerType || booking?.bookingType || booking?.providerCategory || ""
  ).toLowerCase();
  if (explicit.includes("venue")) return "venue";
  if (explicit.includes("vendor")) return "vendor";
  return booking?.venueId ? "venue" : "vendor";
}

export function lockedPrice(booking) {
  return toNumber(booking?.agreedPrice ?? booking?.finalPrice);
}

export function isPriceLocked(booking) {
  const status = String(booking?.status || "").toLowerCase();
  return LOCKED_STATUSES.has(status) && lockedPrice(booking) > 0;
}

/* Returns null until the booking's price is locked. */
export function getCommission(booking) {
  if (!isPriceLocked(booking)) return null;

  const kind = providerKind(booking);
  const rate = COMMISSION_RATES[kind];
  const base = lockedPrice(booking);

  return {
    kind,
    rate,
    percent: Math.round(rate * 100),
    base,
    amount: Math.round(base * rate * 100) / 100,
    settled: booking?.commissionStatus === "settled",
    settledAt: booking?.commissionSettledAt || null,
  };
}

export function summarizeCommission(bookings = []) {
  return (Array.isArray(bookings) ? bookings : []).reduce(
    (summary, booking) => {
      const commission = getCommission(booking);
      if (!commission) return summary;
      const bucket = commission.settled ? "settled" : "due";
      summary[bucket].count += 1;
      summary[bucket].amount += commission.amount;
      return summary;
    },
    { due: { count: 0, amount: 0 }, settled: { count: 0, amount: 0 } }
  );
}

export function formatCedis(amount) {
  return `GH₵${Number(amount || 0).toLocaleString("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/*
 * Provider records that they have settled the commission. Returns the
 * updated booking, or null if it is not found or not locked yet.
 */
export function markCommissionSettled(bookingId) {
  let bookings;
  try {
    bookings = JSON.parse(localStorage.getItem(BOOKINGS_KEY) || "[]");
  } catch (error) {
    console.error("Unable to read bookings:", error);
    return null;
  }
  if (!Array.isArray(bookings)) return null;

  let updatedBooking = null;
  const updated = bookings.map((booking) => {
    const id = booking?.id ?? booking?.bookingId;
    if (String(id) !== String(bookingId) || !isPriceLocked(booking)) return booking;
    const now = new Date().toISOString();
    updatedBooking = {
      ...booking,
      commissionStatus: "settled",
      commissionSettledAt: now,
      updatedAt: now,
    };
    return updatedBooking;
  });

  if (!updatedBooking) return null;

  localStorage.setItem(BOOKINGS_KEY, JSON.stringify(updated));
  window.dispatchEvent(new Event("eventflow-bookings-updated"));
  return updatedBooking;
}
