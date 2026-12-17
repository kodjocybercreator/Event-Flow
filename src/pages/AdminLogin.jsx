import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../components/ui/Icon";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "../lib/admin";

const MAX_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 10;
const SESSION_HOURS = 8;

function getJson(key, fallback = null) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function createId(prefix = "EF") {
  return `${prefix}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)
    .toUpperCase()}`;
}

function getSecurityState() {
  const stored = getJson("eventflowAdminSecurity", null);

  // A lock that has run out starts the count again; otherwise one more
  // typo straight after the lock would lock the console again.
  if (stored?.lockedUntil && new Date(stored.lockedUntil).getTime() <= Date.now()) {
    return { ...stored, failedAttempts: 0, lockedUntil: null };
  }

  return (
    stored || {
      failedAttempts: 0,
      lockedUntil: null,
      lastLoginAt: null,
      lastLoginEmail: null,
    }
  );
}

function AdminLogin() {
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(() => String(location.state?.email || ""));
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(() =>
    location.state?.fromUserLogin ? "Admin accounts sign in here, not on the main sign-in page." : ""
  );

  const [loading, setLoading] = useState(false);
  const [lockedUntil, setLockedUntil] = useState(null);

  useEffect(() => {
    const existingAdmin = getJson("eventflowAdmin", null);

    if (
      existingAdmin &&
      existingAdmin.role === "admin" &&
      existingAdmin.sessionExpiresAt &&
      new Date(existingAdmin.sessionExpiresAt).getTime() > Date.now()
    ) {
      navigate("/admin", { replace: true });
      return;
    }

    if (existingAdmin) {
      localStorage.removeItem("eventflowAdmin");
    }

    const security = getSecurityState();

    if (
      security.lockedUntil &&
      new Date(security.lockedUntil).getTime() > Date.now()
    ) {
      setLockedUntil(security.lockedUntil);
    }
  }, [navigate]);

  const isLocked =
    lockedUntil && new Date(lockedUntil).getTime() > Date.now();

  const getRemainingLockTime = () => {
    if (!lockedUntil) return "";

    const difference =
      new Date(lockedUntil).getTime() - Date.now();

    if (difference <= 0) return "";

    const minutes = Math.ceil(difference / 60000);

    return `${minutes} minute${minutes === 1 ? "" : "s"}`;
  };

  const recordSecurityEvent = (event) => {
    const logs = getJson("eventflowSecurityLogs", []);

    logs.unshift({
      id: createId("EF-SEC"),
      timestamp: new Date().toISOString(),
      actor: "Admin Authentication",
      type: event.type,
      description: event.description,
      email: event.email || email.trim().toLowerCase(),
      severity: event.severity || "info",
    });

    localStorage.setItem(
      "eventflowSecurityLogs",
      JSON.stringify(logs.slice(0, 300))
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setNotice("");

    if (isLocked) {
      setError(
        `Too many failed attempts. Try again in ${getRemainingLockTime()}.`
      );
      return;
    }

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      setError("Enter your admin email and password.");
      return;
    }

    setLoading(true);

    await new Promise((resolve) => setTimeout(resolve, 500));

    // Phone keyboards and autofill often add a space at the end.
    if (
      cleanEmail === ADMIN_EMAIL &&
      password.trim() === ADMIN_PASSWORD
    ) {
      const now = new Date();
      const expiresAt = new Date(
        now.getTime() + SESSION_HOURS * 60 * 60 * 1000
      );

      const adminSession = {
        id: "eventflow-admin-001",
        email: ADMIN_EMAIL,
        name: "EventFlow Administrator",
        role: "admin",

        loginAt: now.toISOString(),
        lastActivityAt: now.toISOString(),
        sessionExpiresAt: expiresAt.toISOString(),
      };

      saveJson("eventflowAdmin", adminSession);

      saveJson("eventflowAdminSecurity", {
        failedAttempts: 0,
        lockedUntil: null,
        lastLoginAt: now.toISOString(),
        lastLoginEmail: cleanEmail,
      });

      recordSecurityEvent({
        type: "ADMIN_LOGIN_SUCCESS",
        description: "Administrator signed into the EventFlow admin console.",
        email: cleanEmail,
        severity: "info",
      });

      window.dispatchEvent(
        new Event("eventflow-admin-auth-changed")
      );

      navigate("/admin", { replace: true });

      setLoading(false);
      return;
    }

    const security = getSecurityState();

    const failedAttempts = Number(security.failedAttempts || 0) + 1;

    if (failedAttempts >= MAX_ATTEMPTS) {
      const lockDate = new Date(
        Date.now() + LOCKOUT_MINUTES * 60 * 1000
      );

      const newSecurityState = {
        ...security,
        failedAttempts,
        lockedUntil: lockDate.toISOString(),
        lastLoginEmail: cleanEmail,
      };

      saveJson(
        "eventflowAdminSecurity",
        newSecurityState
      );

      setLockedUntil(lockDate.toISOString());

      recordSecurityEvent({
        type: "ADMIN_ACCOUNT_LOCKED",
        description:
          "Administrator login was temporarily locked after repeated failed attempts.",
        email: cleanEmail,
        severity: "high",
      });

      setError(
        `Too many failed attempts. Admin access is locked for ${LOCKOUT_MINUTES} minutes.`
      );
    } else {
      saveJson("eventflowAdminSecurity", {
        ...security,
        failedAttempts,
        lastLoginEmail: cleanEmail,
      });

      recordSecurityEvent({
        type: "ADMIN_LOGIN_FAILED",
        description: "A failed administrator login attempt was detected.",
        email: cleanEmail,
        severity: "warning",
      });

      setError(
        `Invalid administrator credentials. Attempt ${failedAttempts} of ${MAX_ATTEMPTS}.`
      );
    }

    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-paper">
      <div className="grid min-h-screen lg:grid-cols-2">
        {/* Brand panel */}
        <div className="relative hidden overflow-hidden bg-ink lg:flex">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.22),transparent_35%),radial-gradient(circle_at_bottom_left,rgba(0,0,0,0.2),transparent_40%)]" />

          <div className="relative flex w-full flex-col justify-between p-6 sm:p-12 xl:p-16">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-raised text-xl font-bold text-ink shadow-lg">
                  E
                </div>

                <div>
                  <p className="text-lg font-bold text-raised">
                    EventFlow
                  </p>

                  <p className="text-xs text-raised/70">
                    Administration Console
                  </p>
                </div>
              </div>

              <div className="mt-12 sm:mt-24 max-w-xl">
                <p className="text-sm font-semibold text-raised/70">
                  Secure Operations
                </p>

                <h1 className="mt-4 text-3xl sm:text-5xl font-bold leading-tight text-raised">
                  Manage your event marketplace with confidence.
                </h1>

                <p className="mt-6 max-w-lg text-lg leading-8 text-raised/75">
                  See every listing, live booking and event across the
                  marketplace from one secure, view-only workspace.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              {[
                ["01", "Listings"],
                ["02", "Live bookings"],
                ["03", "Security"],
              ].map(([number, label]) => (
                <div
                  key={number}
                  className="rounded-2xl border border-white/15 bg-raised/10 p-4 backdrop-blur"
                >
                  <p className="text-xs font-bold text-raised/50">
                    {number}
                  </p>
                  <p className="mt-2 text-sm font-semibold text-raised">
                    {label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Login panel */}
        <div className="flex items-center justify-center bg-surface px-5 py-6 sm:py-10 sm:px-8">
          <div className="w-full max-w-md">
            <div className="mb-8 lg:hidden">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gold text-xl font-bold text-raised">
                  E
                </div>

                <div>
                  <p className="font-bold text-cream">
                    EventFlow
                  </p>

                  <p className="text-xs text-mist">
                    Administration Console
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-raised p-7 shadow-sm sm:p-9">
              <div className="mb-8">
                <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gold/10 text-2xl">
                  <Icon name="lock" />
                </div>

                <p className="text-sm font-semibold text-gold-dim">
                  Restricted Access
                </p>

                <h2 className="mt-2 text-3xl font-bold text-cream">
                  Admin sign in
                </h2>

                <p className="mt-2 text-sm leading-6 text-mist">
                  Authorized EventFlow administrators only.
                </p>
              </div>

              {error && (
                <div className="mb-5 rounded-2xl border border-rose/20 bg-rose/10 px-4 py-3 text-sm leading-6 text-rose">
                  {error}
                </div>
              )}

              {notice && (
                <div className="mb-5 rounded-2xl border border-emerald/20 bg-emerald/10 px-4 py-3 text-sm text-emerald">
                  {notice}
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                className="space-y-5"
              >
                <div>
                  <label className="mb-2 block text-sm font-bold text-mist">
                    Administrator email
                  </label>

                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@eventflow.com"
                    autoComplete="username"
                    disabled={isLocked || loading}
                    className="w-full rounded-2xl border border-line-bright bg-raised px-4 py-3.5 text-sm text-cream outline-none transition placeholder:text-fog focus:border-gold focus:ring-4 focus:ring-gold/20 disabled:cursor-not-allowed disabled:bg-surface"
                    required
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-mist">
                    Password
                  </label>

                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) =>
                        setPassword(e.target.value)
                      }
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      disabled={isLocked || loading}
                      className="w-full rounded-2xl border border-line-bright bg-raised px-4 py-3.5 pr-20 text-sm text-cream outline-none transition placeholder:text-fog focus:border-gold focus:ring-4 focus:ring-gold/20 disabled:cursor-not-allowed disabled:bg-surface"
                      required
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowPassword((value) => !value)
                      }
                      disabled={isLocked || loading}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-bold text-mist hover:bg-surface"
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLocked || loading}
                  className="w-full rounded-2xl bg-gold px-5 py-3.5 font-bold text-raised shadow-sm transition hover:bg-gold-dim disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading
                    ? "Verifying access..."
                    : isLocked
                    ? "Temporarily locked"
                    : "Sign in securely"}
                </button>
              </form>

              <div className="mt-7 flex items-start gap-3 rounded-2xl bg-surface p-4">
                <span className="text-lg"><Icon name="shield" /></span>

                <div>
                  <p className="text-xs font-bold text-mist">
                    Protected administration area
                  </p>

                  <p className="mt-1 text-xs leading-5 text-mist">
                    Failed login attempts are monitored and repeated
                    failures temporarily lock the admin sign-in.
                  </p>
                </div>
              </div>

              <div className="mt-5 border-t border-line pt-5 text-center">
                <p className="text-xs text-fog">
                  EventFlow Administration, Authorized personnel only
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminLogin;
