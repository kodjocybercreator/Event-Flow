import { NavLink } from "react-router-dom";

/* Vendors and venues both live under Discover. */
const TABS = [
  { label: "Vendors", to: "/discover", end: true },
  { label: "Venues & stays", to: "/discover/venues" },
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
            `rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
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
