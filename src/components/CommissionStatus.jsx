import { useState } from "react";
import { Icon } from "./ui/Icon";
import { formatCedis, getCommission, markCommissionSettled } from "../lib/commission";

/*
 * Commission line for a locked booking. Providers can mark it settled;
 * pass canSettle={false} (admin) for a view-only status.
 */
export default function CommissionStatus({ booking, canSettle = false, onSettled, compact = false }) {
  const [error, setError] = useState("");
  const commission = getCommission(booking);
  if (!commission) return null;

  const settle = () => {
    const ok = window.confirm(
      `Mark the ${commission.percent}% EventFlow commission of ${formatCedis(commission.amount)} as settled?`
    );
    if (!ok) return;
    const updated = markCommissionSettled(booking?.id ?? booking?.bookingId);
    if (!updated) {
      setError("Could not update this booking. Refresh and try again.");
      return;
    }
    setError("");
    onSettled?.(updated);
  };

  const chip = commission.settled ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
      <Icon name="check" /> Settled
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-gold/10 px-2.5 py-0.5 text-xs font-semibold text-gold-dim">
      <Icon name="clock" /> Due
    </span>
  );

  if (compact) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2 text-xs text-mist">
        {commission.percent}% commission, {formatCedis(commission.amount)} {chip}
      </span>
    );
  }

  return (
    <div className="mt-4 rounded-xl border border-line bg-paper px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-fog">
            EventFlow commission ({commission.percent}%)
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm font-bold text-cream">
            {formatCedis(commission.amount)}
            <span className="font-normal text-mist">on {formatCedis(commission.base)}</span>
            {chip}
          </p>
        </div>

        {canSettle && !commission.settled && (
          <button
            type="button"
            onClick={settle}
            className="rounded-xl border border-line-bright bg-raised px-3.5 py-2 text-xs font-semibold text-cream transition hover:bg-surface"
          >
            Mark settled
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-rose">
          {error}
        </p>
      )}
    </div>
  );
}
