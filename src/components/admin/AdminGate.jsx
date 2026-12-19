import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LogoMark } from "../Logo";

/* The server checks the password and holds the session; see api/admin.js. */
async function callAdmin(method, body) {
  let response;
  try {
    response = await fetch("/api/admin", {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Check your connection and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!data) throw new Error("The admin sign-in server isn't available here.");
  if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}

function SignInForm({ initialError, onSignedIn }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!password) return setError("Enter the admin password.");
    setBusy(true);
    setError("");
    try {
      onSignedIn(await callAdmin("POST", { password }));
    } catch (problem) {
      setError(problem.message);
      setPassword("");
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-5 py-10 text-cream">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-line bg-raised p-6 shadow-sm sm:p-8">
        <LogoMark className="h-14" alt="EventFlow" />
        <h1 className="mt-6 text-2xl font-bold tracking-tight">Admin sign in</h1>
        <label htmlFor="admin-password" className="mt-6 block text-sm font-semibold">
          Password
        </label>
        <input
          id="admin-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-describedby={error ? "admin-error" : undefined}
          className="mt-2 h-12 w-full rounded-xl border border-line bg-surface px-4 text-base outline-none focus:border-gold focus:ring-2 focus:ring-gold/20"
        />
        {error && (
          <p id="admin-error" role="alert" className="mt-3 text-sm font-medium text-rose">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="mt-6 h-12 w-full rounded-xl bg-gold text-sm font-semibold text-cream transition-colors hover:bg-gold-dim disabled:opacity-60"
        >
          {busy ? "Signing in..." : "Sign in"}
        </button>
        <Link to="/" className="mt-5 block text-center text-sm text-mist hover:text-cream">
          Back to EventFlow
        </Link>
      </form>
    </main>
  );
}

/* Shows the sign-in form, or calls children(session, signOut) once signed in. */
export default function AdminGate({ children }) {
  const [state, setState] = useState({ status: "checking", error: "" });

  const accept = useCallback((data) => {
    setState(
      data.signedIn
        ? { status: "in", session: { role: "admin", email: "EventFlow admin", sessionExpiresAt: new Date(data.expires).toISOString() } }
        : { status: "out", error: "" }
    );
  }, []);

  useEffect(() => {
    let current = true;
    callAdmin("GET")
      .then((data) => current && accept(data))
      .catch((problem) => current && setState({ status: "out", error: problem.message }));
    return () => {
      current = false;
    };
  }, [accept]);

  const signOut = useCallback(() => {
    callAdmin("DELETE")
      .then(() => setState({ status: "out", error: "" }))
      .catch(() => setState({ status: "out", error: "You may still be signed in: the server couldn't be reached. Reload and sign out again." }));
  }, []);

  if (state.status === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper text-sm text-mist" role="status">
        Checking sign-in...
      </div>
    );
  }
  if (state.status === "out") return <SignInForm initialError={state.error} onSignedIn={accept} />;
  return children(state.session, signOut);
}
