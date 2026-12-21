import { useMemo, useState } from "react";
import { blockPerson, getBlacklist, isBlacklisted, unblockPerson } from "../../lib/blacklist";
import { useLiveValue } from "../../lib/useLive";

const readBlacklist = () => getBlacklist();

function accountName(account) {
  return (
    account.businessName ||
    [account.firstName, account.lastName].filter(Boolean).join(" ") ||
    account.email ||
    account.phone
  );
}

const TYPE_LABEL = { organizer: "Organizer", vendor: "Vendor", venue: "Venue owner" };

/*
 * Blacklisting blocks sign-in, hides the person's listings and stops the
 * same email or phone from registering again. It can be lifted.
 */
export default function BlacklistManager({ accounts, shared }) {
  const blacklist = useLiveValue(readBlacklist);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const matches = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (text.length < 2) return [];
    return accounts
      .filter((account) => !isBlacklisted(account, blacklist))
      .filter((account) =>
        [accountName(account), account.email, account.phone].some((value) =>
          String(value || "").toLowerCase().includes(text)
        )
      )
      .slice(0, 6);
  }, [accounts, blacklist, query]);

  // Someone who signed up on another phone isn't in this list, so an email or number can be typed in.
  const typed = query.trim();
  const typedPerson = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed)
    ? { email: typed }
    : /^[+\d\s()-]{9,20}$/.test(typed)
      ? { phone: typed }
      : null;

  const confirmBlacklist = async (event) => {
    event.preventDefault();
    if (reason.trim().length < 5) {
      setError("Write a short reason so you remember why later.");
      return;
    }
    setBusy(true);
    try {
      await blockPerson(selected, reason, shared);
      setSelected(null);
      setReason("");
      setQuery("");
      setError("");
    } catch (blacklistError) {
      setError(blacklistError.message);
    } finally {
      setBusy(false);
    }
  };

  const lift = async (entry) => {
    if (!window.confirm(`Let ${entry.name} use EventFlow again?`)) return;
    setError("");
    try {
      await unblockPerson(entry.id, shared);
    } catch (liftError) {
      setError(liftError.message);
    }
  };

  return (
    <section className="rounded-2xl border border-line bg-raised p-5 sm:p-6">
      <h3 className="text-lg font-bold text-cream">Blacklist</h3>
      <p className="mt-1 text-sm text-mist">
        For accounts you don't trust. They can't sign in, their listings disappear, and the same
        email or phone number can't sign up again.
      </p>

      {selected ? (
        <form onSubmit={confirmBlacklist} className="mt-4 rounded-xl border border-rose/30 bg-rose/5 p-4">
          <p className="text-sm text-cream">
            Blacklist <strong>{accountName(selected)}</strong>
            {selected.email && accountName(selected) !== selected.email && ` (${selected.email})`}?
          </p>
          <label htmlFor="blacklist-reason" className="mt-3 block text-xs text-mist">
            Reason (only admins see this)
          </label>
          <input
            id="blacklist-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={300}
            placeholder="e.g. Took deposits and did not show up"
            className="mt-1 w-full rounded-lg border border-line-bright bg-raised px-3 py-2 text-sm"
          />
          {error && <p role="alert" className="mt-2 text-xs text-rose">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button type="submit" disabled={busy} className="rounded-lg bg-rose-700 px-3 py-2 text-sm font-semibold text-raised disabled:opacity-60">
              {busy ? "Saving..." : "Blacklist"}
            </button>
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                setError("");
              }}
              className="px-2 text-sm text-mist"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-4">
          <label htmlFor="blacklist-search" className="text-xs text-mist">
            Search for an account, or type the person's email or phone number
          </label>
          <input
            id="blacklist-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="mt-1 w-full max-w-md rounded-lg border border-line-bright bg-raised px-3 py-2 text-sm"
          />
          {matches.length > 0 && (
            <ul className="mt-2 max-w-md divide-y divide-line rounded-lg border border-line">
              {matches.map((account) => (
                <li key={account.id || account.email} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="min-w-0 text-sm">
                    <span className="block truncate text-cream">{accountName(account)}</span>
                    <span className="block truncate text-xs text-mist">
                      {TYPE_LABEL[account.accountType] || account.accountType}, {account.email}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelected(account)}
                    className="shrink-0 text-sm font-medium text-rose hover:underline"
                  >
                    Blacklist
                  </button>
                </li>
              ))}
            </ul>
          )}
          {typed.length >= 2 && matches.length === 0 && (
            typedPerson && !isBlacklisted(typedPerson, blacklist) ? (
              <button type="button" onClick={() => setSelected(typedPerson)} className="mt-3 rounded-lg border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose/5">
                Blacklist {typed}
              </button>
            ) : (
              <p className="mt-2 text-sm text-mist">
                {typedPerson ? "Already blacklisted." : "No matching accounts here. Type their full email or phone number to blacklist them."}
              </p>
            )
          )}
          {error && <p role="alert" className="mt-2 text-sm text-rose-700">{error}</p>}
        </div>
      )}

      <div className="mt-6 border-t border-line pt-4">
        <h4 className="text-sm font-semibold text-cream">
          Blacklisted ({blacklist.length})
        </h4>
        {blacklist.length === 0 ? (
          <p className="mt-2 text-sm text-mist">Nobody so far.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {blacklist.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm text-cream">
                    {entry.name}{" "}
                    {entry.email && entry.email !== entry.name && <span className="text-mist">({entry.email})</span>}
                  </p>
                  <p className="text-xs text-mist">
                    {entry.reason || "No reason given"}, since{" "}
                    {new Date(entry.createdAt).toLocaleDateString("en-GH", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
                <button type="button" onClick={() => lift(entry)} className="text-sm text-mist hover:text-cream hover:underline">
                  Lift
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
