import { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import Navbar from "../components/Navbar";
import { isBlacklisted } from "../lib/blacklist";
import { isAdminEmail } from "../lib/admin";
import { Icon } from "../components/ui/Icon";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  // ProtectedRoute signs out suspended accounts and sends them here.
  const [error, setError] = useState(
    location.state?.suspended
      ? "This account has been suspended. If you think this is a mistake, contact EventFlow support."
      : ""
  );
  const [loading, setLoading] = useState(false);

  // A blacklisted account was sent here: sign it out everywhere.
  useEffect(() => {
    if (!location.state?.suspended) return;
    localStorage.removeItem("eventflowUser");
    localStorage.removeItem("eventflowLoggedIn");
    window.dispatchEvent(new Event("eventflow-auth-changed"));
  }, [location.state]);
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  };

  // ============================================================
  // REDIRECT USER
  // ============================================================

  const redirectUser = (user) => {
    const role = user.accountType || user.role;

    if (role === "vendor") {
      navigate("/dashboard/vendor", {
        replace: true,
      });
      return;
    }

    if (role === "organizer") {
      navigate("/dashboard/organizer", {
        replace: true,
      });
      return;
    }

    if (role === "venue") {
      navigate("/dashboard/venue", {
        replace: true,
      });
      return;
    }

    navigate("/discover", {
      replace: true,
    });
  };

  // ============================================================
  // LOGIN
  // ============================================================

  const handleSubmit = (e) => {
    e.preventDefault();

    setError("");

    const email = formData.email.trim().toLowerCase();
    const password = formData.password;

    if (!email) {
      setError("Please enter your email address.");
      return;
    }

    if (!password) {
      setError("Please enter your password.");
      return;
    }

    // The admin account has its own sign-in page.
    if (isAdminEmail(email)) {
      navigate("/admin/login", { state: { email, fromUserLogin: true } });
      return;
    }

    setLoading(true);

    try {
      let accounts = [];

      const savedAccounts =
        localStorage.getItem("eventflowAccounts");

      if (savedAccounts) {
        try {
          const parsedAccounts = JSON.parse(savedAccounts);

          if (Array.isArray(parsedAccounts)) {
            accounts = parsedAccounts;
          }
        } catch (error) {
          console.error(
            "Unable to read EventFlow accounts:",
            error
          );
        }
      }

      // --------------------------------------------------------
      // Backward compatibility
      // --------------------------------------------------------

      if (accounts.length === 0) {
        const oldUser =
          localStorage.getItem("eventflowUser");

        if (oldUser) {
          try {
            const oldAccount = JSON.parse(oldUser);

            if (
              oldAccount &&
              oldAccount.email
            ) {
              accounts = [oldAccount];

              localStorage.setItem(
                "eventflowAccounts",
                JSON.stringify(accounts)
              );
            }
          } catch (error) {
            console.error(
              "Unable to migrate old account:",
              error
            );
          }
        }
      }

      // --------------------------------------------------------
      // No accounts
      // --------------------------------------------------------

      if (accounts.length === 0) {
        setError(
          "No EventFlow account was found. Please create an account first."
        );

        setLoading(false);
        return;
      }

      // --------------------------------------------------------
      // Find account
      // --------------------------------------------------------

      const user = accounts.find(
        (account) =>
          String(account.email || "")
            .trim()
            .toLowerCase() === email
      );

      if (!user) {
        setError(
          "No EventFlow account was found with this email address."
        );

        setLoading(false);
        return;
      }

      // --------------------------------------------------------
      // Password
      // --------------------------------------------------------

      if (
        String(user.password || "") !== password
      ) {
        setError(
          "Incorrect email or password."
        );

        setLoading(false);
        return;
      }

      if (isBlacklisted(user)) {
        setError(
          "This account has been suspended. If you think this is a mistake, contact EventFlow support."
        );

        setLoading(false);
        return;
      }

      // --------------------------------------------------------
      // Login successful
      // --------------------------------------------------------

      localStorage.setItem(
        "eventflowUser",
        JSON.stringify(user)
      );

      localStorage.setItem(
        "eventflowLoggedIn",
        "true"
      );

      window.dispatchEvent(
        new Event("eventflow-auth-changed")
      );

      // --------------------------------------------------------
      // Return to protected page
      // --------------------------------------------------------

      const from = location.state?.from;

      if (
        from &&
        typeof from === "string" &&
        from !== "/login"
      ) {
        navigate(from, {
          replace: true,
        });

        setLoading(false);
        return;
      }

      // --------------------------------------------------------
      // Dashboard
      // --------------------------------------------------------

      redirectUser(user);
    } catch (error) {
      console.error(
        "Login error:",
        error
      );

      setError(
        "Something went wrong while logging in. Please try again."
      );

      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper text-cream">
      <Navbar />

      <main className="relative flex min-h-[calc(100vh-80px)] items-center overflow-hidden px-4 py-6 sm:py-10 sm:px-6 lg:px-8">
        {/* Background decoration */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-32 -top-32 h-72 w-72 rounded-full bg-gold/10 blur-3xl" />
          <div className="absolute -bottom-32 -right-32 h-80 w-80 rounded-full bg-gold/10 blur-3xl" />
        </div>

        <div className="relative mx-auto grid w-full max-w-6xl overflow-hidden rounded-2xl border border-line bg-raised shadow-sm lg:grid-cols-2">
          {/* Left panel */}
          <div className="hidden bg-paper p-5 sm:p-10 text-cream lg:flex lg:flex-col lg:justify-between xl:p-14">
            <div>
              <Link
                to="/"
                className="inline-flex items-center gap-3"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold text-lg font-bold">
                  E
                </div>

                <span className="text-lg font-bold tracking-tight">
                  EventFlow
                </span>
              </Link>

              <div className="mt-12 sm:mt-20 max-w-md">
                <p className="text-xs font-bold text-gold">
                  Your event marketplace
                </p>

                <h1 className="mt-4 text-3xl sm:text-4xl font-bold leading-tight tracking-tight xl:text-5xl">
                  Bring your event together in one place.
                </h1>

                <p className="mt-6 text-base leading-7 text-fog">
                  Discover trusted event vendors and venues,
                  manage your bookings and keep your event
                  planning organized with EventFlow.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <LoginFeature
                icon="check"
                title="Discover event providers"
                description="Find services and venues for your next event."
              />

              <LoginFeature
                icon="check"
                title="Manage your bookings"
                description="Keep your requests, quotations and agreements together."
              />

              <LoginFeature
                icon="check"
                title="Plan with confidence"
                description="Compare requirements and communicate with providers."
              />
            </div>
          </div>

          {/* Right panel */}
          <div className="p-6 sm:p-10 lg:p-12 xl:p-14">
            {/* Mobile logo */}
            <div className="mb-8 lg:hidden">
              <Link
                to="/"
                className="inline-flex items-center gap-3"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold text-lg font-bold text-cream">
                  E
                </div>

                <span className="text-lg font-bold tracking-tight text-cream">
                  EventFlow
                </span>
              </Link>
            </div>

            {/* Heading */}
            <div className="max-w-md">
              <p className="text-xs font-bold text-gold">
                Account access
              </p>

              <h2 className="mt-2 text-3xl font-bold tracking-tight text-cream">
                Welcome back
              </h2>

              <p className="mt-3 text-sm leading-6 text-mist">
                Sign in to continue managing your EventFlow
                activity.
              </p>
            </div>

            {/* Form card */}
            <div className="mt-8">
              {error && (
                <div
                  role="alert"
                  className="mb-5 flex gap-3 rounded-2xl border border-rose/20 bg-rose/10 p-4 text-sm text-rose"
                >
                  <span className="font-bold">
                    !
                  </span>

                  <p className="leading-5">
                    {error}
                  </p>
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                className="space-y-5"
              >
                {/* Email */}
                <div>
                  <label
                    htmlFor="email"
                    className="block text-sm font-semibold text-cream"
                  >
                    Email address
                  </label>

                  <div className="relative mt-2">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-fog">
                      @
                    </span>

                    <input
                      id="email"
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="you@example.com"
                      autoComplete="email"
                      required
                      className="w-full rounded-xl border border-line bg-raised py-3.5 pl-11 pr-4 text-sm text-cream outline-none transition placeholder:text-fog hover:border-line-bright focus:border-gold focus:ring-4 focus:ring-gold/20"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="password"
                      className="block text-sm font-semibold text-cream"
                    >
                      Password
                    </label>

                    <button
                      type="button"
                      onClick={() =>
                        alert(
                          "Password reset will be available when EventFlow has a backend."
                        )
                      }
                      className="text-xs font-semibold text-gold transition hover:text-gold-dim"
                    >
                      Forgot password?
                    </button>
                  </div>

                  <div className="relative mt-2">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-fog">
                      <Icon name="lock" />
                    </span>

                    <input
                      id="password"
                      name="password"
                      type={
                        showPassword
                          ? "text"
                          : "password"
                      }
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      required
                      className="w-full rounded-xl border border-line bg-raised py-3.5 pl-12 pr-20 text-sm text-cream outline-none transition placeholder:text-fog hover:border-line-bright focus:border-gold focus:ring-4 focus:ring-gold/20"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowPassword(
                          (previous) => !previous
                        )
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-mist transition hover:bg-surface hover:text-cream"
                    >
                      {showPassword
                        ? "Hide"
                        : "Show"}
                    </button>
                  </div>
                </div>

                {/* Remember */}
                <label className="flex cursor-pointer items-center gap-3 select-none">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-line-bright text-gold focus:ring-gold/200"
                  />

                  <span className="text-sm text-mist">
                    Keep me signed in
                  </span>
                </label>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={loading}
                  className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gold px-5 py-3.5 text-sm font-semibold text-cream shadow-sm transition hover:bg-gold-dim hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Signing in...
                    </>
                  ) : (
                    <>
                      Sign in
                      <span className="transition-transform group-hover:translate-x-0.5">
                        <Icon name="arrow-right" />
                      </span>
                    </>
                  )}
                </button>
              </form>

              {/* Register */}
              <div className="mt-7 border-t border-line pt-7 text-center">
                <p className="text-sm text-mist">
                  Don't have an EventFlow account?
                </p>

                <Link
                  to="/register"
                  className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-gold transition hover:text-gold-dim"
                >
                  Create your account
                  <span><Icon name="arrow-right" /></span>
                </Link>
              </div>
            </div>

            {/* Footer */}
            <div className="mt-8 flex flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-left">
              <Link
                to="/"
                className="text-sm font-medium text-fog transition hover:text-gold"
              >
                <Icon name="arrow-left" /> Back to EventFlow
              </Link>

              <Link to="/admin/login" className="text-xs font-medium text-fog transition hover:text-gold">
                Admin sign in
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function LoginFeature({
  icon,
  title,
  description,
}) {
  return (
    <div className="flex gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-raised/10 text-sm font-bold text-gold">
        <Icon name={icon} />
      </div>

      <div>
        <p className="text-sm font-semibold text-cream">
          {title}
        </p>

        <p className="mt-1 text-xs leading-5 text-mist">
          {description}
        </p>
      </div>
    </div>
  );
}
