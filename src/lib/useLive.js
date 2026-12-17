import { useEffect, useState } from "react";

export const LIVE_EVENTS = [
  "eventflow-commission-updated",
  "eventflow-blacklist-updated",
  "eventflow-settings-updated",
  "eventflow-bookings-updated",
  "eventflow-venues-updated",
  "storage",
];

/*
 * Re-reads localStorage-backed data whenever one of the app's update
 * events fires. `read` must be a stable (module-level) function.
 */
export function useLiveValue(read, events = LIVE_EVENTS) {
  const [value, setValue] = useState(read);

  useEffect(() => {
    const refresh = () => setValue(read());
    events.forEach((name) => window.addEventListener(name, refresh));
    return () => events.forEach((name) => window.removeEventListener(name, refresh));
  }, [read, events]);

  return value;
}
