import { useState } from "react";
import { Link } from "react-router-dom";
import { PROFILE_PATH, missingProfileFields } from "../lib/profile";

function readAccount(user) {
  try {
    const accounts = JSON.parse(localStorage.getItem("eventflowAccounts") || "[]");
    const email = String(user?.email || "").toLowerCase();
    const account = Array.isArray(accounts)
      ? accounts.find((item) => String(item?.email || "").toLowerCase() === email)
      : null;
    return account || user;
  } catch {
    return user;
  }
}

/*
 * Dashboard reminder shown until the profile has the basics. It can be
 * hidden for this visit; the inbox notification stays for later.
 */
export default function ProfileNudge({ user }) {
  const [hidden, setHidden] = useState(false);
  const missing = missingProfileFields(readAccount(user));
  if (hidden || !user || missing.length === 0) return null;

  return (
    <aside className="mb-6 flex flex-col gap-3 rounded-2xl border border-gold/30 bg-gold/10 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div>
        <p className="font-semibold text-cream">Finish setting up your profile</p>
        <p className="mt-0.5 text-sm text-mist">Still to add: {missing.join(", ")}. It only takes a minute.</p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <button type="button" onClick={() => setHidden(true)} className="text-sm text-mist hover:text-cream">
          Later
        </button>
        <Link to={PROFILE_PATH} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-raised hover:bg-ink/90">
          Edit profile
        </Link>
      </div>
    </aside>
  );
}
