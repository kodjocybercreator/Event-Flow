import { NavLink } from "react-router-dom";

/* Vendors, venues and places to stay all live under Discover. */
const TABS = [
  { label: "Vendors", to: "/discover", end: true },
  { label: "Venues", to: "/discover/venues" },
  { label: "Places to stay", to: "/discover/stays" },
];

export default function DiscoverTabs() {
  return (
    <nav aria-label="Discover" className="inline-flex rounded-xl border border-line bg-raised p-1">
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors sm:px-4 ${
              isActive ? "bg-ink text-raised" : "text-mist hover:text-cream"
            }`
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
