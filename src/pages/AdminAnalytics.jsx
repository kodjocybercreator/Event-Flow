import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { Card } from '../components/ui/Card';
import { StatCard } from '../components/ui/StatCard';
import { Icon } from '../components/ui/Icon';
import { summarizeCommission } from '../lib/commission';

const BOOKINGS_KEY = 'eventflowBookings';

const CONFIRMED = ['accepted', 'confirmed', 'completed'];
const CLOSED = ['rejected', 'declined', 'cancelled', 'canceled', 'expired'];

function getJson(key, fallback = []) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    return Array.isArray(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function formatMoney(value) {
  const amount = Number(value || 0);
  return `GH₵${amount.toLocaleString('en-GH', { maximumFractionDigits: 0 })}`;
}

function formatDate(value) {
  if (!value) return 'Date not set';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date not set';
  return date.toLocaleDateString('en-GH', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getProviderName(booking) {
  return booking?.vendorName || booking?.venueName || booking?.providerName || 'Provider';
}

function getStatus(booking) {
  return String(booking?.status || 'pending').toLowerCase();
}

function getAgreedAmount(booking) {
  return Number(booking?.agreedPrice ?? booking?.finalPrice ?? booking?.price ?? 0) || 0;
}

function percent(part, total) {
  return total ? Math.round((part / total) * 100) : 0;
}

function Bar({ label, value, total, tone }) {
  const width = percent(value, total);
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-sm">
        <span className="text-mist">{label}</span>
        <span className="font-semibold tabular-nums text-cream">{value}</span>
      </div>
      <div className="h-2 w-full rounded-full bg-elevated">
        <div className={`h-2 rounded-full ${tone}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

export default function AdminAnalytics() {
  const [bookings, setBookings] = useState(() => getJson(BOOKINGS_KEY));

  const loadData = useCallback(() => setBookings(getJson(BOOKINGS_KEY)), []);

  useEffect(() => {
    window.addEventListener('eventflow-bookings-updated', loadData);
    window.addEventListener('storage', loadData);
    return () => {
      window.removeEventListener('eventflow-bookings-updated', loadData);
      window.removeEventListener('storage', loadData);
    };
  }, [loadData]);

  const summary = useMemo(() => {
    const confirmed = bookings.filter((b) => CONFIRMED.includes(getStatus(b)));
    const closed = bookings.filter((b) => CLOSED.includes(getStatus(b)));
    const open = bookings.length - confirmed.length - closed.length;
    return {
      confirmed: confirmed.length,
      closed: closed.length,
      open,
      agreedValue: confirmed.reduce((t, b) => t + getAgreedAmount(b), 0),
      commission: summarizeCommission(bookings),
    };
  }, [bookings]);

  const recent = useMemo(
    () =>
      [...bookings]
        .sort(
          (a, b) =>
            new Date(b.updatedAt || b.createdAt || 0).getTime() -
            new Date(a.updatedAt || a.createdAt || 0).getTime()
        )
        .slice(0, 8),
    [bookings]
  );

  return (
    <div className="min-h-screen bg-surface text-cream">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold">Platform analytics</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-cream sm:text-4xl">Bookings at a glance</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-mist sm:text-base">
              How requests move from first message to an agreed price.
            </p>
          </div>
          <Link to="/admin" className="inline-flex items-center gap-2 text-sm font-semibold text-gold hover:text-gold-dim">
            <Icon name="arrow-left" /> Back to admin
          </Link>
        </div>

        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard value={bookings.length} label="All requests" icon="clipboard" detail="Every booking request sent" />
          <StatCard value={summary.open} label="In negotiation" icon="swap" detail="Quotes and counter offers" />
          <StatCard value={summary.confirmed} label="Confirmed" icon="check" detail="Price agreed by both sides" />
          <StatCard value={formatMoney(summary.agreedValue)} label="Agreed value" icon="tag" detail="Sum of confirmed prices" />
        </div>

        <div className="mb-8 grid gap-4 sm:grid-cols-2">
          <StatCard
            value={formatMoney(summary.commission.due.amount)}
            label="Commission due"
            icon="clock"
            detail={`${summary.commission.due.count} locked bookings, 10% vendors and 15% venues`}
          />
          <StatCard
            value={formatMoney(summary.commission.settled.amount)}
            label="Commission settled"
            icon="check"
            detail={`${summary.commission.settled.count} bookings marked settled by providers`}
          />
        </div>

        <div className="mb-8 grid gap-6 lg:grid-cols-3">
          <Card hover={false} className="lg:col-span-2">
            <h2 className="text-lg font-bold text-cream">Latest booking activity</h2>
            <p className="mb-6 text-sm text-mist">Most recently updated requests.</p>
            {recent.length === 0 ? (
              <div className="flex h-56 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line bg-surface text-center">
                <Icon name="inbox" className="mb-3 text-3xl text-fog" />
                <p className="text-sm font-semibold text-cream">No bookings yet</p>
                <p className="mt-1 text-xs text-mist">Requests will show here as organizers send them.</p>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {recent.map((booking, index) => (
                  <li key={booking.id || booking.bookingId || `recent-${index}`} className="flex items-center justify-between gap-4 py-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-cream">{booking.eventName || 'Event booking'}</p>
                      <p className="mt-0.5 truncate text-xs text-mist">
                        {getProviderName(booking)}, {formatDate(booking.eventDate || booking.date)}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-[11px] font-semibold capitalize text-mist">
                      {getStatus(booking).replaceAll('_', ' ')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card hover={false}>
            <h2 className="mb-6 text-lg font-bold text-cream">Where requests end up</h2>
            <div className="space-y-5">
              <Bar label="Confirmed" value={summary.confirmed} total={bookings.length} tone="bg-emerald" />
              <Bar label="Still negotiating" value={summary.open} total={bookings.length} tone="bg-gold" />
              <Bar label="Declined or cancelled" value={summary.closed} total={bookings.length} tone="bg-rose" />
              <div className="border-t border-line pt-4">
                <div className="flex justify-between">
                  <span className="text-sm font-semibold text-cream">Agreement rate</span>
                  <span className="text-sm font-bold tabular-nums text-cream">
                    {percent(summary.confirmed, bookings.length)}%
                  </span>
                </div>
                <p className="mt-1 text-xs text-fog">Share of requests that reached an agreed price.</p>
              </div>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
