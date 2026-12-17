import { useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import { PinPicker } from "../components/map/MapView";
import {
  VENDOR_CATEGORIES,
  missingProfileFields,
  roleOf,
  saveProfile,
  validateProfile,
} from "../lib/profile";

function readUser() {
  try {
    const user = JSON.parse(localStorage.getItem("eventflowUser") || "null");
    const accounts = JSON.parse(localStorage.getItem("eventflowAccounts") || "[]");
    const email = String(user?.email || "").toLowerCase();
    // Prefer the full account record; the session copy is trimmed.
    const account = Array.isArray(accounts)
      ? accounts.find((item) => String(item?.email || "").toLowerCase() === email)
      : null;
    return account ? { ...user, ...account } : user;
  } catch (error) {
    console.error("Unable to read your account:", error);
    return null;
  }
}

const DASHBOARD = { organizer: "/dashboard/organizer", vendor: "/dashboard/vendor", venue: "/dashboard/venue" };

const input =
  "mt-1.5 w-full rounded-lg border border-line-bright bg-raised px-3 py-2.5 text-sm text-cream outline-none focus:border-gold focus:ring-2 focus:ring-gold/20";

function Field({ id, label, hint, error, children }) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-cream">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-rose">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-xs text-fog">{hint}</p>
      )}
    </div>
  );
}

export default function ProfileSettings() {
  const [user, setUser] = useState(readUser);
  const role = roleOf(user);
  const isProvider = role === "vendor" || role === "venue";

  const [form, setForm] = useState(() => ({
    firstName: user?.firstName || "",
    lastName: user?.lastName || "",
    phone: user?.phone || "",
    businessName: user?.businessName || "",
    category: user?.category || user?.serviceCategory || "",
    location: user?.location || "",
    bio: user?.bio || user?.description || "",
    instagram: user?.instagram || "",
    pin: user?.pin || null,
  }));
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("");

  if (!user) return null;

  const missing = missingProfileFields(user);

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setStatus("");
  };

  const submit = (event) => {
    event.preventDefault();
    const { values, errors: found } = validateProfile(form, role);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setStatus("");
      return;
    }
    try {
      const saved = saveProfile(user, isProvider ? values : { ...values, businessName: "", category: "", bio: "", pin: null });
      setUser(saved);
      setStatus("saved");
    } catch (saveError) {
      console.error("Unable to save profile:", saveError);
      setStatus(saveError.message || "Your profile could not be saved. Please try again.");
    }
  };

  const describe = (name) => (errors[name] ? { "aria-invalid": true, "aria-describedby": `${name}-error` } : {});

  return (
    <div className="min-h-screen bg-paper">
      <Navbar />

      <main className="mx-auto max-w-2xl px-5 py-6 sm:py-10 sm:px-8">
        <Link to={DASHBOARD[role] || "/"} className="text-sm text-mist hover:text-cream">
          Back to dashboard
        </Link>
        <h1 className="mt-3 text-3xl font-bold text-cream">Your profile</h1>
        <p className="mt-2 text-mist">
          {isProvider
            ? "This is what organizers see about you and your business. Change it whenever you like."
            : "Providers use these details to get in touch about your bookings."}
        </p>

        {missing.length > 0 && (
          <p className="mt-5 rounded-lg border border-gold/30 bg-gold/10 px-4 py-3 text-sm text-cream">
            Still to add: {missing.join(", ")}.
          </p>
        )}

        <form onSubmit={submit} noValidate className="mt-6 space-y-8">
          <section className="rounded-2xl border border-line bg-raised p-5 sm:p-6">
            <h2 className="text-lg font-bold text-cream">About you</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field id="firstName" label="First name" error={errors.firstName}>
                <input id="firstName" name="firstName" value={form.firstName} onChange={update} autoComplete="given-name" className={input} {...describe("firstName")} />
              </Field>
              <Field id="lastName" label="Last name">
                <input id="lastName" name="lastName" value={form.lastName} onChange={update} autoComplete="family-name" className={input} />
              </Field>
              <Field id="phone" label="Phone number" hint="Used for booking updates." error={errors.phone}>
                <input id="phone" name="phone" type="tel" value={form.phone} onChange={update} autoComplete="tel" className={input} {...describe("phone")} />
              </Field>
              <Field id="email" label="Email" hint="Your sign-in email can't be changed here.">
                <input id="email" value={user.email} readOnly className={`${input} bg-paper text-mist`} />
              </Field>
            </div>
          </section>

          {isProvider && (
            <section className="rounded-2xl border border-line bg-raised p-5 sm:p-6">
              <h2 className="text-lg font-bold text-cream">Your business</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field id="businessName" label="Business name">
                  <input id="businessName" name="businessName" value={form.businessName} onChange={update} autoComplete="organization" className={input} />
                </Field>
                {role === "vendor" ? (
                  <Field id="category" label="What you do" error={errors.category}>
                    <select id="category" name="category" value={form.category} onChange={update} className={input} {...describe("category")}>
                      <option value="">Choose a category</option>
                      {VENDOR_CATEGORIES.map((category) => (
                        <option key={category}>{category}</option>
                      ))}
                    </select>
                  </Field>
                ) : (
                  <div />
                )}
                <Field id="location" label="Where you're based" hint="Town or area, e.g. East Legon, Accra">
                  <input id="location" name="location" value={form.location} onChange={update} className={input} />
                </Field>
                <Field id="instagram" label="Instagram (optional)" error={errors.instagram}>
                  <input id="instagram" name="instagram" value={form.instagram} onChange={update} placeholder="ama.shots" className={input} {...describe("instagram")} />
                </Field>
              </div>
              <div className="mt-4">
                <p className="text-sm font-medium text-cream">Exact spot on the map</p>
                <div className="mt-1.5">
                  <PinPicker
                    location={form.location}
                    pin={form.pin}
                    onChange={(pin) => {
                      setForm((current) => ({ ...current, pin }));
                      setStatus("");
                    }}
                  />
                </div>
              </div>
              <div className="mt-4">
                <Field id="bio" label="About your business" hint={`${form.bio.length}/800. What you offer, your experience, areas you cover.`}>
                  <textarea id="bio" name="bio" rows={5} maxLength={800} value={form.bio} onChange={update} className={input} />
                </Field>
              </div>
              <p className="mt-4 text-sm text-mist">
                {role === "vendor" ? (
                  <>Prices and packages are set per service in <Link to="/dashboard/vendor/services" className="font-medium text-gold-dim underline">My services</Link>.</>
                ) : (
                  <>Venue photos, capacity and prices are set on your <Link to="/venue-registration" className="font-medium text-gold-dim underline">venue listing</Link>.</>
                )}
              </p>
            </section>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" className="rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-raised hover:bg-gold-dim">
              Save profile
            </button>
            <p role="status" className={`text-sm ${status === "saved" ? "text-emerald-700" : "text-rose"}`}>
              {status === "saved" ? "Saved." : status}
            </p>
          </div>
        </form>
      </main>
    </div>
  );
}
