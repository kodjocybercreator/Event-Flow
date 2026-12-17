import { useState } from "react";
import { commissionPercentFor, useProviderBilling } from "../../lib/access";
import { formatCedis, formatDay, submitPaymentReference } from "../../lib/commission";
import { useSiteSettings } from "../../lib/settings";
import PaymentDetails from "./PaymentDetails";

const STATUS = {
  open: { text: "This month", tone: "bg-paper text-mist" },
  due: { text: "To pay", tone: "bg-gold/10 text-gold-dim" },
  awaiting: { text: "Checking your payment", tone: "bg-paper text-cream" },
  overdue: { text: "Overdue", tone: "bg-rose/10 text-rose" },
  paid: { text: "Paid", tone: "bg-emerald-50 text-emerald-700" },
  free: { text: "Free period", tone: "bg-emerald-50 text-emerald-700" },
};

function ordinal(day) {
  const suffix = day % 10 === 1 && day !== 11 ? "st" : day % 10 === 2 && day !== 12 ? "nd" : day % 10 === 3 && day !== 13 ? "rd" : "th";
  return `${day}${suffix}`;
}

function ReferenceForm({ statement, user }) {
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");

  const submit = (event) => {
    event.preventDefault();
    try {
      submitPaymentReference({
        providerEmail: user.email,
        providerName: user.businessName || [user.firstName, user.lastName].filter(Boolean).join(" "),
        month: statement.month,
        amount: statement.amount,
        reference,
      });
      setReference("");
      setError("");
    } catch (submitError) {
      setError(submitError.message);
    }
  };

  const inputId = `ref-${statement.month}`;

  return (
    <form onSubmit={submit} className="mt-3">
      <label htmlFor={inputId} className="text-xs text-mist">
        Paid already? Enter the transaction ID from your receipt.
      </label>
      <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
        <input
          id={inputId}
          value={reference}
          onChange={(event) => setReference(event.target.value)}
          placeholder="e.g. 51234567890"
          autoComplete="off"
          className="min-w-0 flex-1 rounded-lg border border-line-bright bg-raised px-3 py-2 text-sm text-cream outline-none focus:border-gold focus:ring-2 focus:ring-gold/20"
        />
        <button
          type="submit"
          className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-raised transition hover:bg-ink/90"
        >
          Send to EventFlow
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-rose">
          {error}
        </p>
      )}
    </form>
  );
}

function StatementRow({ statement, user }) {
  const status = STATUS[statement.status] || STATUS.due;
  const rejected = statement.payment?.status === "rejected";
  const canSend = ["due", "overdue"].includes(statement.status);

  return (
    <li className="py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="font-semibold text-cream">{statement.label}</p>
        <p className="font-semibold tabular-nums text-cream">{formatCedis(statement.amount)}</p>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mist">
        <span className={`rounded-md px-2 py-0.5 font-medium ${status.tone}`}>{status.text}</span>
        <span>
          {statement.items.length} locked booking{statement.items.length === 1 ? "" : "s"}
        </span>
        {statement.status !== "paid" && statement.status !== "free" && (
          <span>Pay by {formatDay(statement.payBy)}</span>
        )}
      </div>

      {statement.status === "awaiting" && (
        <p className="mt-2 text-sm text-mist">
          You sent reference <span className="font-mono text-cream">{statement.payment.reference}</span>.
          EventFlow will confirm it shortly.
        </p>
      )}
      {rejected && canSend && (
        <p className="mt-2 text-sm text-rose">
          We couldn't match reference {statement.payment.reference}
          {statement.payment.note ? `: ${statement.payment.note}` : "."} Please check it and send it again.
        </p>
      )}
      {canSend && <ReferenceForm statement={statement} user={user} />}
    </li>
  );
}

/*
 * What a vendor or venue owner owes EventFlow, month by month, with the
 * admin's payment details underneath.
 */
export default function CommissionPanel({ user, id = "commission" }) {
  const billing = useProviderBilling(user?.email);
  const { commission } = useSiteSettings();
  const percent = commissionPercentFor(user?.accountType);
  const inFreePeriod = billing.freeUntil && new Date() < billing.freeUntil;
  const reference = user?.businessName || [user?.firstName, user?.lastName].filter(Boolean).join(" ");

  return (
    <section id={id} className="rounded-2xl border border-line bg-raised p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <h2 className="text-lg font-bold text-cream">Your EventFlow commission</h2>
          <p className="mt-1 text-sm leading-6 text-mist">
            EventFlow keeps {percent}% of each booking once the price is locked. We add it up
            each month, and it's due by the {ordinal(Math.max(commission.graceDays, 1))} of the
            next month. If a month goes unpaid after that, your account goes on hold until we
            confirm the payment.
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-mist">Owed now</p>
          <p className="text-2xl font-bold tabular-nums text-cream">{formatCedis(billing.owed)}</p>
          {billing.current && (
            <p className="text-xs text-mist">
              {formatCedis(billing.current.amount)} so far this month
            </p>
          )}
        </div>
      </div>

      {inFreePeriod && (
        <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          You're in your free period until {formatDay(billing.freeUntil)}. Bookings locked before
          then cost you nothing.
        </p>
      )}

      {billing.statements.length === 0 ? (
        <p className="mt-5 border-t border-line pt-4 text-sm text-mist">
          Nothing yet. Commission starts once an organizer accepts a price with you.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-line border-t border-line">
          {billing.statements.slice(0, 6).map((statement) => (
            <StatementRow key={statement.month} statement={statement} user={user} />
          ))}
        </ul>
      )}

      <div className="mt-5 border-t border-line pt-5">
        <h3 className="text-sm font-semibold text-cream">Where to pay</h3>
        <div className="mt-3">
          <PaymentDetails reference={reference} />
        </div>
      </div>

      <p className="mt-5 text-xs leading-5 text-fog">
        How organizers pay you is between you and them. This is only EventFlow's share.
      </p>
    </section>
  );
}
