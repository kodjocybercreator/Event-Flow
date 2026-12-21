import { useEffect, useState } from "react";
import { syncBlacklist } from "../../lib/blacklist";
import { fetchAdminSite } from "../../lib/siteApi";
import { rememberTheme } from "../../lib/siteTheme";

/* Loads the shared theme and blacklist. status: loading, ready, off (no storage yet) or error. */
export function useSharedSite() {
  const [state, setState] = useState({ status: "loading", error: "" });

  useEffect(() => {
    let current = true;
    fetchAdminSite()
      .then(async ({ ready, theme, blacklist }) => {
        if (ready) {
          rememberTheme(theme);
          await syncBlacklist(blacklist);
        }
        if (current) setState({ status: ready ? "ready" : "off", error: "" });
      })
      .catch((error) => current && setState({ status: "error", error: error.message }));
    return () => {
      current = false;
    };
  }, []);

  return state;
}
