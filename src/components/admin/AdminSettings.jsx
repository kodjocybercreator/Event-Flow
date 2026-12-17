import { useState } from "react";
import { BANKS, MOMO_NETWORKS, getSettings, saveSettings } from "../../lib/settings";

const field =
  "w-full rounded-lg border border-line-bright bg-raised px-3 py-2 text-sm text-cream outline-none focus:border-gold focus:ring-2 focus:ring-gold/20";

function NumberField({ id, label, hint, value, onChange, suffix, max }) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-cream">
        {label}
      </label>
      <div className="mt-1.5 flex items-center gap-2">
        <input
          id={id}
          type="number"
          min="0"
          max={max}
          step="1"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={`${field} max-w-28`}
        />
        <span className="text-sm text-mist">{suffix}</span>
      </div>
      {hint && <p className="mt-1 text-xs text-fog">{hint}</p>}
    </div>
  );
}

function blankAccount(type) {
  return {
    id: `acct-${Date.now()}`,
    type,
    provider: type === "momo" ? MOMO_NETWORKS[0] : BANKS[0],
    accountName: "",
    accountNumber: "",
    branch: "",
  };
}

/*
 * Site-wide settings. Saving here changes what every provider sees and
 * owes, and the notice shown across the site.
 */
export default function AdminSettings() {
  const [draft, setDraft] = useState(getSettings);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const setCommission = (key, value) =>
    setDraft((current) => ({ ...current, commission: { ...current.commission, [key]: value } }));

  const setAccount = (id, key, value) =>
    setDraft((current) => ({
      ...current,
      paymentAccounts: current.paymentAccounts.map((account) =>
        account.id === id
          ? {
              ...account,
              [key]: value,
              // Switching bank/MoMo resets the provider list choice.
              ...(key === "type" ? { provider: value === "momo" ? MOMO_NETWORKS[0] : BANKS[0] } : {}),
            }
          : account
      ),
    }));

  const addAccount = (type) =>
    setDraft((current) => ({ ...current, paymentAccounts: [...current.paymentAccounts, blankAccount(type)] }));

  const removeAccount = (id) =>
    setDraft((current) => ({
      ...current,
      paymentAccounts: current.paymentAccounts.filter((account) => account.id !== id),
    }));

  const save = (event) => {
    event.preventDefault();
    const incomplete = draft.paymentAccounts.some(
      (account) => !account.accountName.trim() || !account.accountNumber.trim()
    );
    if (incomplete) {
      setError("Each payment account needs an account name and number, or remove it.");
      setMessage("");
      return;
    }
    try {
      const saved = saveSettings(draft);
      setDraft(saved);
      setError("");
      setMessage("Saved. Every account now sees these settings.");
    } catch (saveError) {
      console.error("Unable to save settings:", saveError);
      setError("Settings could not be saved. Your browser storage may be full.");
    }
  };

  return (
    <form onSubmit={save} className="space-y-6">
      <section className="rounded-2xl border border-line bg-raised p-5 sm:p-6">
        <h3 className="text-lg font-bold text-cream">Commission</h3>
        <p className="mt-1 text-sm text-mist">
          Changes apply to every vendor and venue owner, including bookings already locked.
        </p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <NumberField
            id="vendorPercent"
            label="Vendors pay"
            value={draft.commission.vendorPercent}
            onChange={(value) => setCommission("vendorPercent", value)}
            suffix="% of each locked booking"
            max="50"
          />
          <NumberField
            id="venuePercent"
            label="Venue owners pay"
            value={draft.commission.venuePercent}
            onChange={(value) => setCommission("venuePercent", value)}
            suffix="% of each locked booking"
            max="50"
          />
          <NumberField
            id="freeMonths"
            label="Free period for new providers"
            value={draft.commission.freeMonths}
            onChange={(value) => setCommission("freeMonths", value)}
            suffix="months from sign-up"
            max="24"
          />
          <NumberField
            id="graceDays"
            label="Pay by"
            hint="After this day, unpaid accounts go on hold until you confirm payment."
            value={draft.commission.graceDays}
            onChange={(value) => setCommission("graceDays", value)}
            suffix="days into the next month"
            max="28"
          />
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-raised p-5 sm:p-6">
        <h3 className="text-lg font-bold text-cream">Where providers pay you</h3>
        <p className="mt-1 text-sm text-mist">
          Shown under every provider's commission bill. Add as many bank or MoMo accounts as you use.
        </p>

        {draft.paymentAccounts.length === 0 && (
          <p className="mt-4 rounded-lg bg-paper px-3 py-2 text-sm text-mist">
            No accounts yet. Providers will be told to contact you to pay.
          </p>
        )}

        <ul className="mt-4 space-y-4">
          {draft.paymentAccounts.map((account, index) => {
            const options = account.type === "momo" ? MOMO_NETWORKS : BANKS;
            const prefix = `acct-${index}`;
            return (
              <li key={account.id} className="rounded-xl border border-line p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor={`${prefix}-type`} className="text-xs text-mist">Type</label>
                    <select
                      id={`${prefix}-type`}
                      value={account.type}
                      onChange={(event) => setAccount(account.id, "type", event.target.value)}
                      className={field}
                    >
                      <option value="bank">Bank account</option>
                      <option value="momo">Mobile money</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`${prefix}-provider`} className="text-xs text-mist">
                      {account.type === "momo" ? "Network" : "Bank"}
                    </label>
                    <select
                      id={`${prefix}-provider`}
                      value={options.includes(account.provider) ? account.provider : options[0]}
                      onChange={(event) => setAccount(account.id, "provider", event.target.value)}
                      className={field}
                    >
                      {options.map((option) => (
                        <option key={option}>{option}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`${prefix}-name`} className="text-xs text-mist">Account name</label>
                    <input
                      id={`${prefix}-name`}
                      value={account.accountName}
                      onChange={(event) => setAccount(account.id, "accountName", event.target.value)}
                      className={field}
                    />
                  </div>
                  <div>
                    <label htmlFor={`${prefix}-number`} className="text-xs text-mist">
                      {account.type === "momo" ? "MoMo number" : "Account number"}
                    </label>
                    <input
                      id={`${prefix}-number`}
                      value={account.accountNumber}
                      inputMode="numeric"
                      onChange={(event) => setAccount(account.id, "accountNumber", event.target.value)}
                      className={field}
                    />
                  </div>
                  {account.type === "bank" && (
                    <div>
                      <label htmlFor={`${prefix}-branch`} className="text-xs text-mist">Branch (optional)</label>
                      <input
                        id={`${prefix}-branch`}
                        value={account.branch}
                        onChange={(event) => setAccount(account.id, "branch", event.target.value)}
                        className={field}
                      />
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeAccount(account.id)}
                  className="mt-3 text-sm text-rose hover:underline"
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => addAccount("bank")}
            className="rounded-lg border border-line-bright px-3 py-2 text-sm font-medium text-cream hover:bg-paper"
          >
            Add bank account
          </button>
          <button
            type="button"
            onClick={() => addAccount("momo")}
            className="rounded-lg border border-line-bright px-3 py-2 text-sm font-medium text-cream hover:bg-paper"
          >
            Add MoMo number
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-raised p-5 sm:p-6">
        <h3 className="text-lg font-bold text-cream">Across the site</h3>
        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="announcement" className="text-sm font-medium text-cream">
              Notice at the top of every page
            </label>
            <input
              id="announcement"
              value={draft.announcement}
              maxLength={200}
              onChange={(event) => setDraft((current) => ({ ...current, announcement: event.target.value }))}
              placeholder="e.g. Commission for March is due by 3 April."
              className={`${field} mt-1.5`}
            />
            <p className="mt-1 text-xs text-fog">Leave empty to hide it.</p>
          </div>
          <div>
            <label htmlFor="supportPhone" className="text-sm font-medium text-cream">
              Support phone or WhatsApp
            </label>
            <input
              id="supportPhone"
              value={draft.supportPhone}
              inputMode="tel"
              onChange={(event) => setDraft((current) => ({ ...current, supportPhone: event.target.value }))}
              className={`${field} mt-1.5 max-w-xs`}
            />
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          className="rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-raised hover:bg-gold-dim"
        >
          Save settings
        </button>
        {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
        {error && <p role="alert" className="text-sm text-rose">{error}</p>}
      </div>
    </form>
  );
}
