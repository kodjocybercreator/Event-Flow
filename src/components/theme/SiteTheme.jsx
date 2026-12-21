import { useEffect, useLayoutEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { PALETTES } from "../../lib/occasions";
import { checkBlacklisted } from "../../lib/blacklist";
import { fetchSiteTheme } from "../../lib/siteApi";
import { applyTheme, rememberTheme, useSiteTheme } from "../../lib/siteTheme";
import Greeting from "./Greeting";
import Motif from "./Motif";

const REFRESH_MS = 5 * 60 * 1000;

function currentUser() {
  try {
    return JSON.parse(localStorage.getItem("eventflowUser") || "null");
  } catch {
    return null;
  }
}

/* Fetches what the admin has set for everyone, now and every few minutes. */
function useServerSync() {
  useEffect(() => {
    const sync = () => {
      fetchSiteTheme()
        .then(({ theme }) => rememberTheme(theme))
        .catch((error) => console.warn("Using the last known site theme:", error.message));
      const user = currentUser();
      if (user?.email) checkBlacklisted(user);
    };
    const syncIfVisible = () => {
      if (!document.hidden) sync();
    };
    sync();
    const timer = window.setInterval(syncIfVisible, REFRESH_MS);
    // A page opened or left in the background catches up when it is looked at.
    document.addEventListener("visibilitychange", syncIfVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", syncIfVisible);
    };
  }, []);
}

/* A few motifs drift down once per visit. Hidden for people who prefer less motion. */
function Drift({ occasion }) {
  const colors = PALETTES[occasion.palette].extra;
  return (
    <div aria-hidden="true" className="theme-drift pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {Array.from({ length: 14 }, (_, index) => (
        <span
          key={index}
          style={{
            left: `${(index * 37 + 5) % 96}%`,
            color: colors[index % colors.length],
            width: 14 + ((index * 7) % 14),
            animationDuration: `${8 + ((index * 5) % 6)}s`,
            animationDelay: `${(index * 0.45) % 5}s`,
          }}
        >
          <Motif name={occasion.motif} className="h-auto w-full" />
        </span>
      ))}
    </div>
  );
}

function firstTimeThisVisit(id) {
  try {
    const key = `eventflowDrift_${id}`;
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
    return true;
  } catch {
    return false;
  }
}

function DriftOnce({ occasion }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const timers = [];
    timers.push(
      window.setTimeout(() => {
        if (!firstTimeThisVisit(occasion.id)) return;
        setShow(true);
        timers.push(window.setTimeout(() => setShow(false), 20_000));
      }, 400)
    );
    return () => timers.forEach(window.clearTimeout);
  }, [occasion.id]);
  return show ? <Drift occasion={occasion} /> : null;
}

/* Colours, greeting and decorations for the current festival, on every page. */
export default function SiteTheme() {
  const { active } = useSiteTheme();
  const { pathname } = useLocation();
  useServerSync();
  useLayoutEffect(() => applyTheme(active), [active]);

  // The admin console has its own full-height layout; it takes the colours only.
  if (!active || pathname.startsWith("/admin")) return null;
  return (
    <>
      <Greeting occasion={active.occasion} greeting={active.greeting} />
      <DriftOnce key={active.occasion.id} occasion={active.occasion} />
    </>
  );
}
