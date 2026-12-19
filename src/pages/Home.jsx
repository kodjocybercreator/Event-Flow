import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { Icon } from "../components/ui/Icon";
import { ghanaPhotos, ghanaVideo } from "../lib/media";

const occasions = [
  { name: "Weddings", note: "Church, court or garden", photo: ghanaPhotos.bride },
  { name: "Traditional engagements", note: "Kente, drinks and family", photo: ghanaPhotos.kente },
  { name: "Parties and festivals", note: "Birthdays to homecomings", photo: ghanaPhotos.streetCelebration },
  { name: "Beach and outdoor", note: "Labadi to Ada", photo: ghanaPhotos.beach },
];

const otherOccasions = [
  "Naming ceremonies",
  "Graduations",
  "Funerals and one-week",
  "Conferences",
  "Church events",
  "Product launches",
];

const services = [
  { icon: "camera", title: "Photographers", text: "From the engagement to the after-party." },
  { icon: "video", title: "Videographers", text: "Full coverage, highlight reels and drone shots." },
  { icon: "sparkle", title: "Decorators", text: "Draping, florals, lighting and table settings." },
  { icon: "music", title: "DJs and live bands", text: "Highlife, afrobeats, gospel, whatever the crowd needs." },
  { icon: "food", title: "Caterers", text: "Jollof, waakye, small chops and full buffets." },
  { icon: "brush", title: "Makeup and styling", text: "Bridal glam and looks for the whole party." },
];

const steps = [
  {
    title: "Tell providers what you need",
    text: "Pick a vendor or venue, add your date, location and guest count, and send a request.",
  },
  {
    title: "Talk it through",
    text: "They reply with a price. Accept it, or send a counter offer. Every reply lands in your Messages.",
  },
  {
    title: "Agree and get planning",
    text: "Once you both agree on a price, the booking is confirmed and saved on your dashboard.",
  },
];

const locations = ["Accra", "Kumasi", "Takoradi", "Tamale", "Cape Coast", "Ho"];

function Photo({ photo, className = "", sizes = "(min-width: 1024px) 33vw, 100vw", eager = false }) {
  return (
    <img
      src={photo.src}
      srcSet={photo.srcSet}
      sizes={sizes}
      alt={photo.alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      decoding="async"
      className={`h-full w-full object-cover ${className}`}
    />
  );
}

/*
 * The hero clip only plays on wide screens with motion allowed and no
 * data-saver; everyone else gets the still photo, so phones never
 * download the video.
 */
function shouldPlayVideo() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  const wide = window.matchMedia("(min-width: 1024px)").matches;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = navigator.connection?.saveData === true;
  return wide && !calm && !saveData;
}

function HeroMedia() {
  const [playVideo] = useState(shouldPlayVideo);
  const poster = ghanaPhotos.accraArch;

  return (
    <figure className="relative h-full min-h-[220px] overflow-hidden rounded-2xl bg-elevated sm:min-h-[440px]">
      {playVideo ? (
        <video
          className="absolute inset-0 h-full w-full object-cover"
          src={ghanaVideo.src}
          poster={poster.src}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-label="Traffic moving along the coastal highway in Accra"
        />
      ) : (
        <div className="absolute inset-0">
          <Photo photo={poster} eager sizes="(min-width: 1024px) 45vw, 100vw" />
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-ink/70 to-transparent" />

      <figcaption className="absolute bottom-4 left-5 right-5 text-sm font-medium text-raised">
        {playVideo ? ghanaVideo.place : poster.place}
      </figcaption>
    </figure>
  );
}

function SearchBar() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [where, setWhere] = useState("");

  const submit = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (where.trim()) params.set("location", where.trim());
    navigate(`/discover${params.toString() ? `?${params}` : ""}`);
  };

  return (
    <form
      onSubmit={submit}
      role="search"
      className="mt-10 grid gap-2 rounded-2xl border border-line bg-raised p-2 shadow-sm sm:grid-cols-[1.3fr_1fr_auto]"
    >
      <label className="flex items-center gap-3 rounded-xl px-4 py-3 focus-within:bg-surface">
        <Icon name="search" className="text-lg text-fog" />
        <span className="sr-only">What do you need?</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value.slice(0, 80))}
          placeholder="Photographer, DJ, venue..."
          className="w-full bg-transparent text-sm text-cream outline-none placeholder:text-fog"
        />
      </label>
      <label className="flex items-center gap-3 rounded-xl px-4 py-3 focus-within:bg-surface sm:border-l sm:border-line">
        <Icon name="pin" className="text-lg text-fog" />
        <span className="sr-only">Where?</span>
        <input
          value={where}
          onChange={(event) => setWhere(event.target.value.slice(0, 60))}
          placeholder="Accra, Kumasi..."
          list="home-locations"
          className="w-full bg-transparent text-sm text-cream outline-none placeholder:text-fog"
        />
        <datalist id="home-locations">
          {locations.map((place) => (
            <option key={place} value={place} />
          ))}
        </datalist>
      </label>
      <button
        type="submit"
        className="rounded-xl bg-gold px-6 py-3 text-sm font-semibold text-raised transition-colors hover:bg-gold-dim focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 focus-visible:ring-offset-2"
      >
        Search
      </button>
    </form>
  );
}

export default function Home() {
  return (
    <div className="min-h-screen bg-paper text-cream">
      <Navbar />

      <main>
        {/* HERO */}
        <section className="mx-auto max-w-7xl px-5 pb-10 sm:pb-16 pt-10 sm:px-8 lg:px-12 lg:pb-24 lg:pt-16">
          <div className="grid items-stretch gap-6 sm:gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
            <div className="flex flex-col justify-center">
              <p className="text-sm font-medium text-gold-dim">Event planning, made in Ghana</p>

              <h1 className="mt-4 text-[2.6rem] font-bold leading-[1.05] tracking-tight text-cream sm:text-6xl">
                Find the people who make your event happen.
              </h1>

              <p className="mt-6 max-w-xl text-lg leading-8 text-mist">
                Venues, photographers, decorators, DJs and caterers across Ghana.
                Send a request, talk prices, and keep every booking in one place.
              </p>

              <SearchBar />

              <p className="mt-5 text-sm text-mist">
                Planning for a client or for yourself?{" "}
                <Link to="/register" className="font-semibold text-cream underline decoration-gold decoration-2 underline-offset-4 hover:text-gold-dim">
                  Create a free organizer account
                </Link>
              </p>
            </div>

            <HeroMedia />
          </div>
        </section>

        {/* OCCASIONS */}
        <section className="border-t border-line bg-raised py-10 sm:py-16 lg:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="max-w-xl text-3xl font-bold tracking-tight sm:text-4xl">
                What are you planning?
              </h2>
              <Link to="/discover" className="inline-flex items-center gap-2 text-sm font-semibold text-gold-dim hover:text-gold">
                Browse all providers <Icon name="arrow-right" />
              </Link>
            </div>

            {/* Phones: a swipeable row of small cards. Wider screens: a grid. */}
            <div className="-mx-5 mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:mt-10 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
              {occasions.map((item) => (
                <Link
                  key={item.name}
                  to="/discover"
                  className="group relative block aspect-[3/4] w-[62%] shrink-0 snap-start overflow-hidden rounded-2xl bg-elevated sm:aspect-[4/5] sm:w-auto"
                >
                  <Photo photo={item.photo} sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 62vw" className="transition-transform duration-500 group-hover:scale-[1.03]" />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/10 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3.5 text-raised sm:p-5">
                    <h3 className="text-base font-semibold sm:text-lg">{item.name}</h3>
                    <p className="mt-0.5 text-xs text-raised/75 sm:mt-1 sm:text-sm">{item.note}</p>
                  </div>
                </Link>
              ))}
            </div>

            <Link
              to="/discover/stays"
              className="group mt-6 flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-gold/50 sm:mt-8 sm:p-6"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-2xl text-gold">
                <Icon name="bed" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold sm:text-lg">Need a place to stay for the night?</span>
                <span className="mt-0.5 block text-sm text-mist">Book a hotel, guest house or apartment for you or your guests.</span>
              </span>
              <Icon name="arrow-right" className="shrink-0 text-xl text-gold-dim" />
            </Link>

            <div className="mt-8 flex flex-wrap gap-2">
              <span className="mr-1 self-center text-sm text-mist">Also:</span>
              {otherOccasions.map((name) => (
                <Link
                  key={name}
                  to="/discover"
                  className="rounded-full border border-line px-4 py-2 text-sm text-cream transition-colors hover:border-gold/40 hover:bg-gold/10"
                >
                  {name}
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section id="how-it-works" className="py-10 sm:py-16 lg:py-24">
          <div className="mx-auto grid max-w-7xl gap-6 sm:gap-12 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:px-12">
            <div>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                No more chasing people on WhatsApp.
              </h2>
              <p className="mt-5 max-w-md leading-7 text-mist">
                Requests, quotes and counter offers all happen on EventFlow,
                so you always know who replied, what they offered and what was agreed.
              </p>
              <div className="mt-8 hidden overflow-hidden rounded-2xl lg:block lg:aspect-[4/3]">
                <Photo photo={ghanaPhotos.preWedding} sizes="40vw" />
              </div>
            </div>

            <ol className="space-y-px self-center overflow-hidden rounded-2xl border border-line bg-line">
              {steps.map((step, index) => (
                <li key={step.title} className="flex gap-5 bg-raised p-6 sm:p-8">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gold/40 text-sm font-semibold text-gold-dim">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="font-semibold">{step.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-mist">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* SERVICES */}
        <section className="border-y border-line bg-raised py-10 sm:py-16 lg:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
            <div className="grid gap-6 sm:gap-12 lg:grid-cols-[1fr_1.4fr]">
              <div>
                <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  Every role, one marketplace.
                </h2>
                <p className="mt-5 hidden max-w-md leading-7 text-mist sm:block">
                  Compare portfolios and starting prices, then message the ones
                  you like. Prices are agreed with each provider, never fixed by us.
                </p>
                <div className="mt-8 hidden aspect-[4/3] overflow-hidden rounded-2xl sm:block">
                  <Photo photo={ghanaPhotos.bridalDetails} sizes="(min-width: 1024px) 35vw, 100vw" />
                </div>
              </div>

              {/* Phones: icon tiles, three across. Wider screens: a described list. */}
              <ul className="grid grid-cols-3 content-start gap-2 sm:grid-cols-2 sm:gap-x-10 sm:gap-y-0">
                {services.map((service) => (
                  <li key={service.title} className="sm:border-b sm:border-line sm:py-6">
                    <Link to="/discover" className="group flex h-full flex-col items-center gap-2 rounded-xl border border-line px-1.5 py-4 text-center sm:h-auto sm:flex-row sm:items-start sm:gap-4 sm:rounded-none sm:border-0 sm:p-0 sm:text-left">
                      <Icon name={service.icon} className="mt-0.5 text-xl text-gold" />
                      <span>
                        <span className="block text-xs font-semibold group-hover:text-gold-dim sm:text-base">
                          {service.title}
                        </span>
                        <span className="mt-1 hidden text-sm leading-6 text-mist sm:block">{service.text}</span>
                      </span>
                    </Link>
                  </li>
                ))}
                <li className="col-span-3 pt-4 text-sm sm:col-span-2 sm:py-6 sm:text-base">
                  <Link to="/discover/venues" className="inline-flex items-center gap-2 font-semibold text-gold-dim hover:text-gold">
                    Looking for a venue instead? Browse venues <Icon name="arrow-right" />
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* FOR BUSINESSES */}
        <section id="businesses" className="py-10 sm:py-16 lg:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
            <div className="grid overflow-hidden rounded-2xl bg-ink text-raised lg:grid-cols-2">
              <div className="p-5 sm:p-12">
                <p className="text-sm font-medium text-gold">For vendors and venue owners</p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                  Get booked by people already planning.
                </h2>
                <p className="mt-5 max-w-md leading-7 text-raised/75">
                  List your services or your space, answer requests with your own
                  price, and keep every conversation with organizers in one inbox.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link
                    to="/register/vendor"
                    className="rounded-xl bg-gold px-6 py-3 text-sm font-semibold text-raised transition-colors hover:bg-gold-dim"
                  >
                    Join as a vendor
                  </Link>
                  <Link
                    to="/register/venue"
                    className="rounded-xl border border-raised/30 px-6 py-3 text-sm font-semibold text-raised transition-colors hover:bg-raised/10"
                  >
                    List your venue
                  </Link>
                </div>
              </div>
              <div className="relative hidden min-h-[260px] sm:block">
                <Photo photo={ghanaPhotos.dancer} sizes="(min-width: 1024px) 50vw, 100vw" />
              </div>
            </div>
          </div>
        </section>

        {/* CLOSING: left out on phones, where the same buttons are always in reach. */}
        <section className="hidden px-8 pb-20 text-center sm:block lg:pb-28">
          <h2 className="mx-auto max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
            Your next event starts with one message.
          </h2>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/discover" className="btn-primary">
              Explore providers
            </Link>
            <Link to="/register" className="btn-outline">
              Create an account
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
