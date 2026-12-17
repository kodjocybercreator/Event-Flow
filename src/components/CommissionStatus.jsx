import { formatCedis, formatDay, getCommission, monthLabel } from "../lib/commission";

/*
 * One booking's share of EventFlow commission. It's paid monthly, so this
 * only says which month it counts towards; the monthly statement on the
 * dashboard is where it gets paid.
 */
export default function CommissionStatus({ booking, compact = false }) {
  const commission = getCommission(booking);
  if (!commission) return null;

  const text = commission.free
    ? `No commission: locked during the free period (until ${formatDay(commission.freeUntil)})`
    : `${commission.percent}% commission, ${formatCedis(commission.amount)}, added to your ${monthLabel(commission.month)} bill`;

  if (compact) {
    return (
      <span className="text-xs text-mist">
        {commission.free
          ? "Free period"
          : `${commission.percent}%, ${formatCedis(commission.amount)} (${monthLabel(commission.month)})`}
      </span>
    );
  }

  return <p className="mt-3 text-xs leading-5 text-mist">{text}</p>;
}
