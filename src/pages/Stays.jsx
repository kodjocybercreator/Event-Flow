import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import DiscoverTabs from "../components/discover/DiscoverTabs";
import MapToggle from "../components/discover/MapToggle";
import { Icon } from "../components/ui/Icon";
import { createAccessChecker } from "../lib/access";
import { isVenueVisible } from "../lib/listings";
import { dayAfter, isStay, matchesStaySearch, nightsBetween, staySummary, todayISO } from "../lib/stays";

const money = (value) => `GH₵ ${Number(value || 0).toLocaleString("en-GH")}`;
const fieldClass =
  "mt-2 block h-12 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-base font-normal text-cream outline-none placeholder:text-fog focus:border-gold focus:ring-2 focus:ring-gold/20 sm:text-sm";
const stayName = (stay) => stay.businessName || stay.name || "Place to stay";

function loadStays() {
  try {
    const venues = JSON.parse(localStorage.getItem("eventflowVenues") || "[]");
    const check = createAccessChecker();
    return venues.filter((venue) => isStay(venue) && isVenueVisible(venue, check));
  } catch (error) {
    console.error("Failed to load places to stay:", error);
    return [];
  }
}

function useStays() {
  const [stays, setStays] = useState(loadStays);
  useEffect(() => {
    const refresh = () => setStays(loadStays());
    window.addEventListener("eventflow-venues-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("eventflow-venues-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return stays;
}

function StayCard({ stay, query, nights }) {
  const { fromPrice, totalRooms, sleeps } = staySummary(stay.rooms);
  const image = stay.coverImage || stay.images?.[0];
  return (
    <Link
      to={`/venues/${encodeURIComponent(stay.id)}${query ? `?${query}` : ""}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-raised shadow-sm transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
    >
      <div className="flex aspect-[3/2] items-center justify-center overflow-hidden bg-surface">
        {image ? (
          <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <Icon name="bed" className="text-4xl text-gold" />
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="truncate text-lg font-bold text-cream">{stayName(stay)}</h3>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-mist">
          <Icon name="pin" className="shrink-0" />
          <span className="truncate">{stay.location || "Location not provided"}</span>
        </p>
        <p className="mt-3 text-sm text-mist">
          {stay.venueType} · {totalRooms} room{totalRooms === 1 ? "" : "s"} · sleeps {sleeps}
        </p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <p>
            <span className="block text-xs text-mist">From</span>
            <span className="font-bold text-cream">{money(fromPrice)}</span>
            <span className="text-sm text-mist"> a night</span>
          </p>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-gold-dim">
            {nights > 0 ? `Book ${nights} night${nights === 1 ? "" : "s"}` : "See rooms"} <Icon name="arrow-right" />
          </span>
        </div>
      </div>
    </Link>
  );
}

/* Hotels, guest houses and apartments, searched by place, nights and people. */
export default function Stays() {
  const stays = useStays();
  const [params, setParams] = useSearchParams();
  const where = params.get("where") || "";
  const checkIn = params.get("checkIn") || "";
  const checkOut = params.get("checkOut") || "";
  const guests = params.get("guests") || "";
  const nights = Math.max(0, nightsBetween(checkIn, checkOut));

  const results = useMemo(() => stays.filter((stay) => matchesStaySearch(stay, { where, guests })), [stays, where, guests]);

  const change = (event) => {
    const { name, value } = event.target;
    const next = new URLSearchParams(params);
    if (value) next.set(name, value.slice(0, 60));
    else next.delete(name);
    const from = next.get("checkIn");
    if (name === "checkIn" && from && !(next.get("checkOut") > from)) next.set("checkOut", dayAfter(from));
    setParams(next, { replace: true });
  };

  const carry = new URLSearchParams(Object.entries({ checkIn, checkOut, guests }).filter(([, value]) => value)).toString();
  const searching = Boolean(where || guests);

  return (
    <div className="min-h-screen bg-paper text-cream">
      <Navbar />
      <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14 lg:px-12">
        <DiscoverTabs />
        <h1 className="mt-6 text-3xl font-bold tracking-tight sm:text-5xl">A place to stay for the night.</h1>
        <p className="mt-3 max-w-2xl leading-7 text-mist">
          Hotels, guest houses and apartments across Ghana, for you or for guests travelling to your event.
        </p>

        <form
          role="search"
          onSubmit={(event) => event.preventDefault()}
          className="mt-8 grid grid-cols-2 gap-4 rounded-2xl border border-line bg-raised p-4 shadow-sm sm:p-5 lg:grid-cols-[1.6fr_1fr_1fr_0.7fr]"
        >
          <label className="col-span-2 text-sm font-semibold text-mist lg:col-span-1">
            Where
            <input name="where" value={where} onChange={change} placeholder="Town, area or hotel name" className={fieldClass} />
          </label>
          <label className="min-w-0 text-sm font-semibold text-mist">
            Check-in
            <input type="date" name="checkIn" min={todayISO()} value={checkIn} onChange={change} className={fieldClass} />
          </label>
          <label className="min-w-0 text-sm font-semibold text-mist">
            Check-out
            <input type="date" name="checkOut" min={checkIn ? dayAfter(checkIn) : todayISO()} value={checkOut} onChange={change} className={fieldClass} />
          </label>
          <label className="col-span-2 text-sm font-semibold text-mist lg:col-span-1">
            People
            <input type="number" name="guests" min="1" inputMode="numeric" value={guests} onChange={change} placeholder="e.g. 2" className={fieldClass} />
          </label>
        </form>

        {results.length > 0 ? (
          <>
            <p className="mt-8 text-sm text-mist" aria-live="polite">
              {results.length} place{results.length === 1 ? "" : "s"} to stay
            </p>
            <MapToggle
              items={results.map((stay) => ({ name: stayName(stay), location: stay.location, pin: stay.pin, href: `/venues/${stay.id}` }))}
            />
            <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((stay) => (
                <StayCard key={stay.id} stay={stay} query={carry} nights={nights} />
              ))}
            </div>
          </>
        ) : (
          <section className="mt-8 rounded-2xl border border-line bg-raised px-6 py-12 text-center">
            <Icon name="bed" className="mx-auto text-4xl text-gold" />
            <h2 className="mt-4 text-xl font-bold">{searching ? "No places match your search" : "No places to stay listed yet"}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-mist">
              {searching
                ? "Try a nearby town or fewer people."
                : "Hotels, guest houses and apartments will appear here as their owners list them."}
            </p>
            {searching && (
              <button type="button" onClick={() => setParams({}, { replace: true })} className="mt-5 rounded-xl border border-line px-5 py-3 text-sm font-semibold hover:border-gold">
                Clear search
              </button>
            )}
          </section>
        )}

        <p className="mt-10 text-sm text-mist">
          Own a hotel or guest house?{" "}
          <Link to="/register/venue" className="font-semibold text-cream underline decoration-gold decoration-2 underline-offset-4">
            List your rooms
          </Link>
        </p>
      </main>
    </div>
  );
}
