import { LogoMark } from "../Logo";
import { Link, useNavigate } from "react-router-dom";
import { useProviderBilling } from "../../lib/access";
import { formatCedis, formatDay } from "../../lib/commission";
import CommissionPanel from "./CommissionPanel";

/*
 * Shown instead of any signed-in page while a vendor or venue owner has
 * a commission month past its pay-by date.
 */
export default function AccountOnHold({ user }) {
  const navigate = useNavigate();
  const billing = useProviderBilling(user?.email);
  const late = billing.statements.filter((s) => s.blocking);
  const oldest = late[late.length - 1];

  const signOut = () => {
    localStorage.removeItem("eventflowUser");
    localStorage.removeItem("eventflowLoggedIn");
    window.dispatchEvent(new Event("eventflow-auth-changed"));
    navigate("/", { replace: true });
  };

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-line bg-raised">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Link to="/" className="flex items-center gap-2.5 text-lg font-bold text-cream">
            <LogoMark className="h-10" />
            <span>
              Event<span className="text-gold">Flow</span>
            </span>
          </Link>
          <button type="button" onClick={signOut} className="text-sm font-medium text-mist hover:text-cream">
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-6 sm:py-10">
        <h1 className="text-2xl font-bold text-cream sm:text-3xl">Your account is on hold</h1>
        <p className="mt-3 text-base leading-7 text-mist">
          {oldest
            ? `Your ${oldest.label} commission of ${formatCedis(oldest.amount)} was due by ${formatDay(oldest.payBy)} and we haven't received it yet. `
            : "There's an unpaid commission month on your account. "}
          Until it's paid, your listings are hidden and your dashboard is locked. Once EventFlow
          confirms the payment, everything comes back as it was.
        </p>
        <p className="mt-2 text-sm text-mist">
          Total to pay now: <strong className="text-cream">{formatCedis(billing.owed)}</strong>
        </p>

        <div className="mt-8">
          <CommissionPanel user={user} />
        </div>
      </main>
    </div>
  );
}
