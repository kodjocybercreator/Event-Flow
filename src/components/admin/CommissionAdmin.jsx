import { useState } from "react";
import {
  confirmPayment,
  formatCedis,
  formatDay,
  getAllBilling,
  getPayments,
  monthLabel,
  recordPaymentByAdmin,
  rejectPayment,
} from "../../lib/commission";
import { useLiveValue } from "../../lib/useLive";

const readBilling = () => getAllBilling();
const readPending = () => getPayments().filter((p) => p.status === "submitted");

const STATUS_TEXT = {
  open: "Running",
  due: "To pay",
  awaiting: "Reference sent",
  overdue: "Overdue, on hold",
  paid: "Confirmed",
  free: "Free period",
};

function PendingPayment({ payment, adminEmail }) {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const run = (action) => {
    try {
      action();
      setError("");
    } catch (actionError) {
      setError(actionError.message);
    }
  };

  return (
    <li className="py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <p className="font-semibold text-cream">{payment.providerName}</p>
          <p className="text-sm text-mist">
            {monthLabel(payment.month)}, {formatCedis(payment.amount)}. Sent{" "}
            {formatDay(payment.submittedAt)}
          </p>
        </div>
        <p className="font-mono text-sm text-cream select-all">{payment.reference}</p>
      </div>

      {rejecting ? (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <label className="sr-only" htmlFor={`note-${payment.id}`}>
            Why the reference was not found
          </label>
          <input
            id={`note-${payment.id}`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="What's wrong? e.g. No payment with this ID"
            className="min-w-0 flex-1 rounded-lg border border-line-bright bg-raised px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => run(() => rejectPayment(payment.id, adminEmail, note))}
            className="rounded-lg bg-rose px-3 py-2 text-sm font-semibold text-raised"
          >
            Send back
          </button>
          <button type="button" onClick={() => setRejecting(false)} className="px-2 text-sm text-mist">
            Cancel
          </button>
        </div>
      ) : (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => run(() => confirmPayment(payment.id, adminEmail))}
            className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-raised hover:bg-emerald-700"
          >
            I've received it
          </button>
          <button
            type="button"
            onClick={() => setRejecting(true)}
            className="rounded-lg border border-line-bright px-3 py-2 text-sm font-medium text-mist hover:bg-paper"
          >
            Can't find it
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-rose">{error}</p>}
    </li>
  );
}

function ProviderRow({ provider, adminEmail }) {
  const [open, setOpen] = useState(provider.onHold);

  const record = (statement) => {
    const ok = window.confirm(
      `Record ${formatCedis(statement.amount)} from ${provider.name} for ${statement.label} as received?`
    );
    if (!ok) return;
    recordPaymentByAdmin(
      { providerEmail: provider.email, providerName: provider.name, month: statement.month, amount: statement.amount },
      adminEmail
    );
  };

  return (
    <li className="py-3">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full flex-wrap items-baseline justify-between gap-3 text-left"
      >
        <span>
          <span className="font-semibold text-cream">{provider.name}</span>
          <span className="ml-2 text-xs text-mist">
            {provider.accountType === "vendor" ? "Vendor" : "Venue owner"}
            {provider.onHold ? ", on hold" : ""}
          </span>
        </span>
        <span className="text-sm tabular-nums text-mist">
          Owes <strong className="text-cream">{formatCedis(provider.owed)}</strong>
          {provider.current ? `, ${formatCedis(provider.current.amount)} this month` : ""}
        </span>
      </button>

      {open && (
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-fog">
              <th className="py-1 font-medium">Month</th>
              <th className="py-1 font-medium">Amount</th>
              <th className="py-1 font-medium">Status</th>
              <th className="py-1" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {provider.statements.map((statement) => (
              <tr key={statement.month}>
                <td className="py-2 text-cream">{statement.label}</td>
                <td className="py-2 tabular-nums">{formatCedis(statement.amount)}</td>
                <td className={`py-2 ${statement.blocking ? "font-medium text-rose" : "text-mist"}`}>
                  {STATUS_TEXT[statement.status]}
                  {statement.payment?.reference && statement.status !== "free"
                    ? ` (${statement.payment.reference})`
                    : ""}
                </td>
                <td className="py-2 text-right">
                  {["due", "overdue", "awaiting"].includes(statement.status) && (
                    <button
                      type="button"
                      onClick={() => record(statement)}
                      className="text-xs font-semibold text-gold-dim hover:underline"
                    >
                      Mark received
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </li>
  );
}

/*
 * Admin view of commission: references waiting to be checked, then every
 * provider's months. Confirming a payment is the only thing that lifts
 * an overdue hold.
 */
export default function CommissionAdmin({ adminEmail }) {
  const providers = useLiveValue(readBilling);
  const pending = useLiveValue(readPending);
  const sorted = [...providers].sort((a, b) => Number(b.onHold) - Number(a.onHold) || b.owed - a.owed);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-line bg-raised p-5 sm:p-6">
        <h3 className="text-lg font-bold text-cream">Payments to check</h3>
        <p className="mt-1 text-sm text-mist">
          Providers send their MoMo or bank transaction ID. Check it against your statement, then
          confirm. Nothing is marked paid until you do.
        </p>
        {pending.length === 0 ? (
          <p className="mt-4 border-t border-line pt-4 text-sm text-mist">Nothing waiting right now.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {pending.map((payment) => (
              <PendingPayment key={payment.id} payment={payment} adminEmail={adminEmail} />
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-raised p-5 sm:p-6">
        <h3 className="text-lg font-bold text-cream">Providers</h3>
        <p className="mt-1 text-sm text-mist">
          Accounts on hold are listed first. Tap a name to see each month.
        </p>
        {sorted.length === 0 ? (
          <p className="mt-4 border-t border-line pt-4 text-sm text-mist">
            No locked bookings yet, so nobody owes commission.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {sorted.map((provider) => (
              <ProviderRow key={provider.email} provider={provider} adminEmail={adminEmail} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
