import { useState } from "react";
import { OCCASIONS, OCCASION_GROUPS, PALETTES, calendar, ghanaToday, occasionById, resolveTheme } from "../../lib/occasions";
import { saveSiteTheme } from "../../lib/siteApi";
import { rememberTheme, useSiteTheme } from "../../lib/siteTheme";
import Greeting from "../theme/Greeting";
import Motif from "../theme/Motif";

const MODES = [
  { id: "auto", label: "Follow the calendar", hint: "Ghana's holidays switch on and off by themselves." },
  { id: "manual", label: "Choose one myself", hint: "Pick any festival, with your own greeting if you like." },
  { id: "off", label: "Everyday look", hint: "No festival colours or greeting." },
];

const field = "mt-1.5 w-full rounded-lg border border-line-bright bg-raised px-3 py-2.5 text-sm text-cream outline-none ring-1 ring-line focus:ring-2 focus:ring-gold";
const date = (value) => new Date(`${value}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

function Swatch({ occasion }) {
  const { extra, paper } = PALETTES[occasion.palette];
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ background: paper, color: extra[0] }}>
      <Motif name={occasion.motif} className="h-5 w-5" />
    </span>
  );
}

function Upcoming() {
  const today = ghanaToday();
  return (
    <section className="rounded-2xl border border-line bg-raised p-5 sm:p-6">
      <h3 className="font-bold text-cream">Coming up</h3>
      <ul className="mt-3 divide-y divide-line">
        {calendar(today).slice(0, 6).map(({ occasion, from, to }) => (
          <li key={`${occasion.id}-${from}`} className="flex items-center gap-3 py-2.5 text-sm">
            <Swatch occasion={occasion} />
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-cream">{occasion.name}</span>
              <span className="text-mist">{from === to ? date(from) : `${date(from)} to ${date(to)}`}</span>
            </span>
            {from <= today && <span className="rounded-full bg-gold/10 px-2.5 py-1 text-xs font-semibold text-gold-dim">On now</span>}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs leading-5 text-mist">
        Eid dates are calculated and can be a day out until the moon is sighted. If they are, choose Eid yourself on the day.
      </p>
    </section>
  );
}

function OccasionPicker({ value, onChange }) {
  const [query, setQuery] = useState("");
  const text = query.trim().toLowerCase();
  const found = OCCASIONS.filter((item) => `${item.name} ${item.group}`.toLowerCase().includes(text));
  return (
    <div>
      <label className="text-sm font-semibold text-cream">
        Festival or holiday
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search, e.g. Homowo or Halloween" className={field} />
      </label>
      <div className="mt-3 max-h-96 overflow-y-auto rounded-xl border border-line p-2">
        {OCCASION_GROUPS.map((group) => {
          const items = found.filter((item) => item.group === group);
          if (items.length === 0) return null;
          return (
            <fieldset key={group} className="mb-3 last:mb-0">
              <legend className="px-2 py-1.5 text-xs font-semibold text-mist">{group}</legend>
              <div className="grid gap-1 sm:grid-cols-2">
                {items.map((item) => (
                  <label
                    key={item.id}
                    className={`relative flex cursor-pointer items-center gap-3 rounded-lg border p-2 text-sm focus-within:ring-2 focus-within:ring-gold ${
                      value === item.id ? "border-gold bg-gold/10" : "border-transparent hover:bg-surface"
                    }`}
                  >
                    <input type="radio" name="occasion" className="sr-only" checked={value === item.id} onChange={() => onChange(item)} />
                    <Swatch occasion={item} />
                    <span className="min-w-0">
                      <span className="block font-medium text-cream">{item.name}</span>
                      <span className="block text-xs text-mist">{item.when}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          );
        })}
        {found.length === 0 && <p className="p-3 text-sm text-mist">Nothing by that name. Pick a similar one and write your own greeting.</p>}
      </div>
    </div>
  );
}

/* What the choice will look like, in the festival's own colours. */
function Preview({ look }) {
  if (!look) return <p className="rounded-xl border border-line p-5 text-sm text-mist">The site keeps its everyday navy and orange.</p>;
  const { accent, ink, paper } = PALETTES[look.occasion.palette];
  return (
    <div className="overflow-hidden rounded-xl border border-line" style={{ background: paper, color: ink }}>
      <Greeting occasion={look.occasion} greeting={look.greeting} />
      <div className="p-5">
        <p className="text-xl font-bold leading-tight">Find the people who make your event happen.</p>
        <span className="mt-4 inline-block rounded-xl px-4 py-2.5 text-sm font-semibold text-white" style={{ background: accent }}>
          Search
        </span>
      </div>
    </div>
  );
}

/* Dresses the whole site for a holiday or festival. */
export default function ThemeManager({ shared }) {
  const { theme } = useSiteTheme();
  const [draft, setDraft] = useState(theme);
  const [status, setStatus] = useState({ busy: false, message: "", error: "" });
  const update = (changes) => {
    setDraft((current) => ({ ...current, ...changes }));
    setStatus({ busy: false, message: "", error: "" });
  };

  const save = async (event) => {
    event.preventDefault();
    if (draft.mode === "manual" && !occasionById(draft.occasion)) {
      return setStatus({ busy: false, message: "", error: "Choose a festival first." });
    }
    if (!shared) {
      rememberTheme(draft);
      return setStatus({ busy: false, message: "Shown in this browser only, as a preview.", error: "" });
    }
    setStatus({ busy: true, message: "", error: "" });
    try {
      const { theme: saved } = await saveSiteTheme(draft);
      rememberTheme(saved);
      setDraft(saved);
      setStatus({ busy: false, message: "Saved. Visitors see it within a few minutes.", error: "" });
    } catch (problem) {
      setStatus({ busy: false, message: "", error: problem.message });
    }
  };

  const look = draft.mode === "manual" && !occasionById(draft.occasion) ? null : resolveTheme({ ...draft, until: "" });

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <form onSubmit={save} className="min-w-0 space-y-6 rounded-2xl border border-line bg-raised p-5 sm:p-6">
        <fieldset className="min-w-0">
          <legend className="font-bold text-cream">How the site looks</legend>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {MODES.map((mode) => (
              <label
                key={mode.id}
                className={`relative cursor-pointer rounded-xl border p-4 focus-within:ring-2 focus-within:ring-gold ${
                  draft.mode === mode.id ? "border-gold bg-gold/10" : "border-line hover:border-gold/50"
                }`}
              >
                <input type="radio" name="mode" className="sr-only" checked={draft.mode === mode.id} onChange={() => update({ mode: mode.id })} />
                <span className="block text-sm font-semibold text-cream">{mode.label}</span>
                <span className="mt-1 block text-xs leading-5 text-mist">{mode.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {draft.mode === "manual" && (
          <>
            <OccasionPicker value={draft.occasion} onChange={(item) => update({ occasion: item.id, greeting: item.greeting })} />
            <div className="grid gap-4 sm:grid-cols-[1.6fr_1fr]">
              <label className="text-sm font-semibold text-cream">
                Greeting
                <input value={draft.greeting} maxLength={90} onChange={(event) => update({ greeting: event.target.value })} className={field} />
              </label>
              <label className="text-sm font-semibold text-cream">
                Last day (optional)
                <input type="date" min={ghanaToday()} value={draft.until} onChange={(event) => update({ until: event.target.value })} className={field} />
              </label>
            </div>
            <p className="-mt-3 text-xs text-mist">After the last day the site goes back to following the calendar. Without one, it stays until you change it.</p>
          </>
        )}

        <div>
          <p className="mb-2 text-sm font-semibold text-cream">Preview</p>
          <Preview look={look} />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={status.busy} className="rounded-xl bg-gold px-5 py-3 text-sm font-semibold text-raised hover:bg-gold-dim disabled:opacity-60">
            {status.busy ? "Saving..." : shared ? "Save for everyone" : "Preview in this browser"}
          </button>
          <p role="status" className="text-sm text-mist">{status.message}</p>
          {status.error && <p role="alert" className="text-sm font-medium text-rose-700">{status.error}</p>}
        </div>
      </form>
      <Upcoming />
    </div>
  );
}
