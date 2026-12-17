import { useState } from "react";
import { ListingsMap } from "../map/MapView";

/* "Show on map" switch above a list of listings. */
export default function MapToggle({ items }) {
  const [open, setOpen] = useState(false);
  // One pin per business even when it has several services.
  const unique = [...new Map(items.map((item) => [item.href, item])).values()];

  return (
    <div className="mt-6">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-2 rounded-xl border border-line bg-raised px-4 py-2.5 text-sm font-semibold text-cream hover:border-gold/40"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
          <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14" />
        </svg>
        {open ? "Hide map" : "Show on map"}
      </button>
      {open && (
        <div className="mt-4">
          <ListingsMap items={unique} />
        </div>
      )}
    </div>
  );
}
