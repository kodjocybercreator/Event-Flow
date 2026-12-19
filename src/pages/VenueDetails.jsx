import { Link, useNavigate, useLocation, useParams, useSearchParams } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { checkStayRequest, dayAfter, isStay, staySummary } from "../lib/stays";
import { StayRequestFields, StayRooms } from "../components/stays/StayDetails";
import Navbar from "../components/Navbar";
import { PlaceMap } from "../components/map/MapView";
import { Icon } from "../components/ui/Icon";
import { isVenueVisible } from "../lib/listings";

/* Drafts stay private, but their owner can preview them. */
function canViewVenue(venue) {
  if (isVenueVisible(venue)) return true;
  try {
    const user = JSON.parse(localStorage.getItem("eventflowUser") || "null");
    const email = String(user?.email || "").toLowerCase();
    return Boolean(email) && String(venue.ownerEmail || "").toLowerCase() === email;
  } catch {
    return false;
  }
}

const BOOKINGS_KEY = "eventflowBookings";

const EVENT_TYPES = [
  "Wedding",
  "Engagement",
  "Birthday",
  "Funeral",
  "Naming Ceremony",
  "Graduation",
  "Corporate Event",
  "Conference",
  "Church Event",
  "Party",
  "Other",
];

function getCurrentUser() {
  try {
    return JSON.parse(
      localStorage.getItem("eventflowUser") || "null"
    );
  } catch {
    return null;
  }
}

function getStoredVenues() {
  try {
    const venues = JSON.parse(
      localStorage.getItem("eventflowVenues") || "[]"
    );

    return Array.isArray(venues) ? venues : [];
  } catch {
    return [];
  }
}

function formatPrice(value) {
  const amount = Number(value || 0);

  if (!amount) {
    return "Price on request";
  }

  return `GH₵${amount.toLocaleString("en-GH")}`;
}

function getVenueName(venue) {
  return (
    venue?.name ||
    venue?.businessName ||
    venue?.venueName ||
    "Event Venue"
  );
}

function getVenueImages(venue) {
  if (!venue) {
    return [];
  }

  const possibleImages = [];

  // New gallery format
  if (Array.isArray(venue.images)) {
    possibleImages.push(...venue.images);
  }

  if (Array.isArray(venue.photos)) {
    possibleImages.push(...venue.photos);
  }

  // Older/single-image formats
  possibleImages.push(
    venue.coverImage,
    venue.image,
    venue.imageUrl,
    venue.photo,
    venue.thumbnail
  );

  const uniqueImages = [];

  for (const image of possibleImages) {
    if (
      typeof image === "string" &&
      image.trim() &&
      !uniqueImages.includes(image)
    ) {
      uniqueImages.push(image);
    }
  }

  return uniqueImages;
}

export default function VenueDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [venue, setVenue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showBookingForm, setShowBookingForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  // Gallery state
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Dates and people chosen on the "Places to stay" search carry over.
  const [searchParams] = useSearchParams();
  const location = useLocation();

  const [formData, setFormData] = useState({
    eventName: "",
    eventType: "",
    eventDate: "",
    eventTime: "",
    guestCount: searchParams.get("guests") || "",
    message: "",
    checkIn: searchParams.get("checkIn") || "",
    checkOut: searchParams.get("checkOut") || "",
    roomId: "",
    roomCount: "1",
  });

  /*
   * ============================================================
   * LOAD VENUE
   * ============================================================
   */

  const loadVenue = () => {
    try {
      const savedVenues = getStoredVenues();

      const foundVenue = savedVenues.find(
        (item) => String(item.id) === String(id)
      );

      if (!foundVenue || !canViewVenue(foundVenue)) {
        setVenue(null);
      } else {
        setVenue(foundVenue);
      }
    } catch (err) {
      console.error("Failed to load venue:", err);
      setVenue(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVenue();
  }, [id]);

  /*
   * ============================================================
   * LISTEN FOR VENUE UPDATES
   * ============================================================
   */

  useEffect(() => {
    const handleUpdate = () => {
      loadVenue();
    };

    window.addEventListener(
      "eventflow-venues-updated",
      handleUpdate
    );

    window.addEventListener("storage", handleUpdate);

    return () => {
      window.removeEventListener(
        "eventflow-venues-updated",
        handleUpdate
      );

      window.removeEventListener("storage", handleUpdate);
    };
  }, [id]);

  /*
   * ============================================================
   * VENUE DATA
   * ============================================================
   */

  const venueName = useMemo(
    () => getVenueName(venue),
    [venue]
  );

  const venueType = venue?.venueType || "Event Venue";

  const venueLocation =
    venue?.location || "Location not provided";

  const venueCapacity = Number(venue?.capacity || 0);

  const venuePrice = Number(venue?.price || 0);

  const stay = isStay(venue);
  const stayRooms = staySummary(venue?.rooms);

  const venueImages = useMemo(
    () => getVenueImages(venue),
    [venue]
  );

  const venueImage =
    venueImages[activeImageIndex] ||
    venueImages[0] ||
    "";

  const venueDescription =
    venue?.description ||
    "A venue listed on EventFlow. Contact the venue owner for more information about availability, pricing and event arrangements.";

  /*
   * ============================================================
   * RESET GALLERY WHEN VENUE CHANGES
   * ============================================================
   */

  useEffect(() => {
    setActiveImageIndex(0);
    setLightboxOpen(false);
  }, [venue]);

  /*
   * ============================================================
   * SAVED VENUE
   * ============================================================
   */

  useEffect(() => {
    const user = getCurrentUser();

    if (!user?.email || !venue) {
      setSaved(false);
      return;
    }

    try {
      const key = `eventflowSavedItems_${user.email.toLowerCase()}`;

      const items = JSON.parse(
        localStorage.getItem(key) || "[]"
      );

      if (!Array.isArray(items)) {
        setSaved(false);
        return;
      }

      const isSaved = items.some(
        (item) =>
          String(item.id) === String(venue.id) &&
          item.type === "venue"
      );

      setSaved(isSaved);
    } catch {
      setSaved(false);
    }
  }, [venue]);

  const handleSaveVenue = () => {
    const currentUser = getCurrentUser();

    if (!currentUser) {
      navigate("/login");
      return;
    }

    const key = `eventflowSavedItems_${currentUser.email.toLowerCase()}`;

    try {
      const existing = JSON.parse(
        localStorage.getItem(key) || "[]"
      );

      const savedItems = Array.isArray(existing)
        ? existing
        : [];

      const alreadySaved = savedItems.some(
        (item) =>
          String(item.id) === String(venue.id) &&
          item.type === "venue"
      );

      let updatedItems;

      if (alreadySaved) {
        updatedItems = savedItems.filter(
          (item) =>
            !(
              String(item.id) === String(venue.id) &&
              item.type === "venue"
            )
        );

        setSaved(false);
      } else {
        updatedItems = [
          ...savedItems,
          {
            id: venue.id,
            type: "venue",
            name: venueName,
            location: venueLocation,
            category: venueType,
            image: venueImage,
            savedAt: new Date().toISOString(),
          },
        ];

        setSaved(true);
      }

      localStorage.setItem(
        key,
        JSON.stringify(updatedItems)
      );

      window.dispatchEvent(
        new Event("eventflow-saved-items-updated")
      );
    } catch (err) {
      console.error("Failed to save venue:", err);
      alert("Unable to update saved venue.");
    }
  };

  /*
   * ============================================================
   * GALLERY CONTROLS
   * ============================================================
   */

  const openGallery = (index = 0) => {
    if (!venueImages.length) {
      return;
    }

    setActiveImageIndex(index);
    setLightboxOpen(true);
  };

  const closeGallery = () => {
    setLightboxOpen(false);
  };

  const showNextImage = () => {
    if (!venueImages.length) {
      return;
    }

    setActiveImageIndex(
      (previous) =>
        (previous + 1) % venueImages.length
    );
  };

  const showPreviousImage = () => {
    if (!venueImages.length) {
      return;
    }

    setActiveImageIndex(
      (previous) =>
        (previous - 1 + venueImages.length) %
        venueImages.length
    );
  };

  useEffect(() => {
    if (!lightboxOpen) {
      return;
    }

    const handleKeyboard = (event) => {
      if (event.key === "Escape") {
        closeGallery();
      }

      if (event.key === "ArrowRight") {
        showNextImage();
      }

      if (event.key === "ArrowLeft") {
        showPreviousImage();
      }
    };

    document.addEventListener(
      "keydown",
      handleKeyboard
    );

    const originalOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener(
        "keydown",
        handleKeyboard
      );

      document.body.style.overflow =
        originalOverflow;
    };
  }, [lightboxOpen, venueImages.length]);

  /*
   * ============================================================
   * FORM
   * ============================================================
   */

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
      // Picking a check-in date assumes one night until told otherwise.
      ...(name === "checkIn" && value && !(previous.checkOut > value)
        ? { checkOut: dayAfter(value) }
        : {}),
    }));

    if (error) {
      setError("");
    }
  };

  /*
   * ============================================================
   * START BOOKING
   * ============================================================
   */

  const handleRequestVenue = () => {
    const currentUser = getCurrentUser();

    if (!currentUser) {
      navigate("/login", { state: { from: `${location.pathname}${location.search}` } });
      return;
    }

    if (currentUser.accountType !== "organizer") {
      alert("Only organizers can request a venue.");
      return;
    }

    setError("");
    setShowBookingForm(true);

    setTimeout(() => {
      document
        .getElementById("booking-form")
        ?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
    }, 50);
  };

  /*
   * ============================================================
   * SUBMIT VENUE REQUEST
   * ============================================================
   */

  const handleSubmit = (event) => {
    event.preventDefault();

    setError("");

    const currentUser = getCurrentUser();

    if (!currentUser) {
      navigate("/login", { state: { from: `${location.pathname}${location.search}` } });
      return;
    }

    if (currentUser.accountType !== "organizer") {
      setError("Only organizers can request a venue.");
      return;
    }

    let request;

    if (stay) {
      const checked = checkStayRequest(formData, venue);
      if (checked.error) {
        setError(checked.error);
        return;
      }
      request = checked.request;
    } else {
      if (
        !formData.eventName.trim() ||
        !formData.eventType ||
        !formData.eventDate ||
        !formData.eventTime ||
        !formData.guestCount
      ) {
        setError("Please complete all required fields.");
        return;
      }
      request = {
        eventName: formData.eventName.trim(),
        eventType: formData.eventType,
        eventDate: formData.eventDate,
        eventTime: formData.eventTime,
        guestCount: Number(formData.guestCount),
      };
    }

    const guestCount = request.guestCount;

    if (guestCount <= 0) {
      setError("Guest count must be greater than zero.");
      return;
    }

    if (
      !stay &&
      venueCapacity &&
      guestCount > venueCapacity
    ) {
      setError(
        `This venue can accommodate up to ${venueCapacity.toLocaleString()} guests.`
      );
      return;
    }

    setSubmitting(true);

    try {
      const organizerName =
        currentUser.firstName &&
        currentUser.lastName
          ? `${currentUser.firstName} ${currentUser.lastName}`
          : currentUser.firstName ||
            currentUser.name ||
            "Event Organizer";

      const bookingId = `EF-BOOK-${Date.now()}-${Math.random()
        .toString(36)
        .substring(2, 8)
        .toUpperCase()}`;

      const now = new Date().toISOString();

      /*
       * Keep venue bookings compatible with the existing
       * EventFlow booking / quotation system.
       */

      const booking = {
        id: bookingId,

        /* Venue */
        venueId: venue.id,
        venueName,
        venueEmail:
          venue.email ||
          venue.ownerEmail ||
          "",
        venuePhone: venue.phone || "",
        venueOwnerId: venue.ownerId || "",
        venueOwnerName:
          venue.ownerName || "",

        /* Compatibility with provider dashboards */
        vendorId: venue.id,
        vendorName: venueName,
        vendorEmail:
          venue.email ||
          venue.ownerEmail ||
          "",
        vendorPhone: venue.phone || "",
        vendorType: "Venue",

        /* Service */
        serviceId: `venue_${venue.id}`,
        serviceName: venueName,
        serviceCategory: venueType,
        price: request.price ?? venuePrice,
        pricingType: request.pricingType || "Starting from",

        /* Event */
        eventName: request.eventName,
        eventType: request.eventType,
        eventDate: request.eventDate,
        eventTime: request.eventTime,
        guestCount,
        ...(request.stay || {}),
        location: venueLocation,
        message: formData.message.trim(),

        /* Organizer */
        organizerId: currentUser.id || "",
        organizerName,
        organizerEmail:
          currentUser.email || "",
        organizerPhone:
          currentUser.phone || "",

        /* Booking */
        status: "pending",
        createdAt: now,
        updatedAt: now,

        /*
         * Payment remains unset until both sides agree
         * on a quotation.
         */
        paymentStatus: "unpaid",
        paymentOption: "",
        amountPaid: 0,
        remainingBalance: 0,
      };

      /*
       * ========================================================
       * CANONICAL BOOKINGS
       * ========================================================
       */

      let existingBookings = [];

      try {
        existingBookings = JSON.parse(
          localStorage.getItem(BOOKINGS_KEY) || "[]"
        );
      } catch {
        existingBookings = [];
      }

      const updatedBookings = [
        ...existingBookings,
        booking,
      ];

      localStorage.setItem(
        BOOKINGS_KEY,
        JSON.stringify(updatedBookings)
      );

      /*
       * ========================================================
       * ORGANIZER BOOKINGS
       * ========================================================
       */

      let organizerBookings = [];

      try {
        organizerBookings = JSON.parse(
          localStorage.getItem(
            "eventflowOrganizerBookings"
          ) || "[]"
        );
      } catch {
        organizerBookings = [];
      }

      localStorage.setItem(
        "eventflowOrganizerBookings",
        JSON.stringify([
          ...organizerBookings,
          booking,
        ])
      );

      /*
       * ========================================================
       * VENUE OWNER BOOKINGS
       * ========================================================
       */

      if (venue.email || venue.ownerEmail) {
        const venueEmail = (
          venue.email ||
          venue.ownerEmail ||
          ""
        ).toLowerCase();

        const venueBookingKey =
          `eventflowVendorBookings_${venueEmail}`;

        let venueBookings = [];

        try {
          venueBookings = JSON.parse(
            localStorage.getItem(
              venueBookingKey
            ) || "[]"
          );
        } catch {
          venueBookings = [];
        }

        localStorage.setItem(
          venueBookingKey,
          JSON.stringify([
            ...venueBookings,
            booking,
          ])
        );
      }

      /*
       * ========================================================
       * LATEST BOOKING
       * ========================================================
       */

      localStorage.setItem(
        "eventflowLatestBooking",
        JSON.stringify(booking)
      );

      /*
       * ========================================================
       * EVENTS
       * ========================================================
       */

      window.dispatchEvent(
        new Event("eventflow-bookings-updated")
      );

      window.dispatchEvent(
        new Event("eventflow-booking-created")
      );

      navigate(
        `/booking-success/${bookingId}`
      );
    } catch (err) {
      console.error(
        "Failed to create venue booking:",
        err
      );

      setError(
        "Something went wrong while creating your booking request."
      );

      setSubmitting(false);
    }
  };

  /*
   * ============================================================
   * LOADING
   * ============================================================
   */

  if (loading) {
    return (
      <div className="min-h-screen bg-surface">
        <Navbar />

        <main className="mx-auto flex min-h-[70vh] max-w-4xl items-center justify-center px-5">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-raised shadow-sm">
              <div className="h-7 w-7 animate-spin rounded-full border-[3px] border-line border-t-indigo-600" />
            </div>

            <p className="mt-4 text-sm font-semibold text-mist">
              Loading venue...
            </p>
          </div>
        </main>
      </div>
    );
  }

  /*
   * ============================================================
   * NOT FOUND
   * ============================================================
   */

  if (!venue) {
    return (
      <div className="min-h-screen bg-surface">
        <Navbar />

        <main className="mx-auto flex min-h-[70vh] max-w-4xl items-center justify-center px-5 py-8 sm:py-12">
          <div className="w-full rounded-2xl border border-line bg-raised p-5 text-center shadow-sm sm:p-12">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-gold/10 text-3xl">
              <Icon name="building" />
            </div>

            <p className="mt-6 text-xs font-bold text-gold">
              EventFlow Venues
            </p>

            <h1 className="mt-3 text-3xl font-bold tracking-tight text-cream">
              Venue not found
            </h1>

            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-mist">
              This venue may have been removed, is no longer
              available, or has not been published yet.
            </p>

            <Link
              to="/discover/venues"
              className="mt-7 inline-flex items-center justify-center rounded-xl bg-gold px-6 py-3 text-sm font-bold text-cream transition hover:bg-gold-dim"
            >
              <Icon name="arrow-left" /> Browse venues
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface text-cream">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* =====================================================
            BREADCRUMB
        ====================================================== */}

        <div className="flex items-center gap-2 text-sm">
          <Link
            to="/discover/venues"
            className="font-semibold text-mist transition hover:text-gold"
          >
            Venues
          </Link>

          <span className="text-fog">/</span>

          <span className="truncate font-semibold text-cream">
            {venueName}
          </span>
        </div>

        {/* =====================================================
            VENUE HERO / GALLERY
        ====================================================== */}

        <section className="mt-5 overflow-hidden rounded-2xl border border-line bg-raised shadow-sm">
          {/* GALLERY HERO */}

          <div className="relative h-48 overflow-hidden bg-surface sm:h-96 lg:h-[500px]">
            {venueImages.length > 0 ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    openGallery(activeImageIndex)
                  }
                  className="group absolute inset-0 z-10 block h-full w-full cursor-zoom-in"
                  aria-label="Open venue gallery"
                >
                  <img
                    src={venueImage}
                    alt={`${venueName} venue`}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                  />

                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-black/10" />

                  <div className="absolute right-5 top-20 hidden rounded-xl bg-paper/30 px-4 py-2 text-xs font-bold text-cream backdrop-blur-xl transition group-hover:bg-paper/50 sm:block">
                    Click to view gallery
                  </div>
                </button>

                {/* Gallery count */}

                {venueImages.length > 1 && (
                  <div className="pointer-events-none absolute bottom-5 right-5 z-20 rounded-xl border border-white/15 bg-paper/40 px-3 py-2 text-xs font-bold text-cream backdrop-blur-xl">
                    <Icon name="camera" /> {activeImageIndex + 1} /{" "}
                    {venueImages.length}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(99,102,241,0.5),_transparent_45%),linear-gradient(115deg,_#020617,_#1e1b4b,_#4338ca)]" />

                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="flex h-28 w-28 items-center justify-center rounded-2xl border border-line bg-raised/10 text-4xl shadow-lg backdrop-blur-xl sm:h-36 sm:w-36 sm:text-7xl">
                    <Icon name="building" />
                  </div>
                </div>

                <div className="absolute -right-24 -top-24 h-52 sm:h-80 w-80 rounded-full border border-line" />

                <div className="absolute -bottom-40 -left-20 h-56 sm:h-96 w-96 rounded-full border border-line" />
              </>
            )}

            {/* Back */}

            <div className="absolute left-5 top-5 z-30 sm:left-7 sm:top-7">
              <Link
                to="/discover/venues"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-paper/25 px-4 py-2.5 text-sm font-semibold text-cream backdrop-blur-xl transition hover:bg-paper/40"
              >
                <Icon name="arrow-left" /> Venues
              </Link>
            </div>

            {/* Verified */}

            <div className="absolute right-5 top-5 z-30 sm:right-7 sm:top-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-raised/10 px-3 py-2 text-xs font-bold text-cream backdrop-blur-xl">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                EventFlow Verified
              </div>
            </div>

            {/* Hero title */}

            <div className="absolute bottom-6 left-5 right-5 z-30 sm:bottom-8 sm:left-8 sm:right-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-raised/10 px-3 py-1.5 text-xs font-bold text-cream backdrop-blur-xl">
                  {venueType}
                </span>

                <span className="rounded-full bg-emerald-500/90 px-3 py-1.5 text-xs font-bold text-cream">
                  <Icon name="check" /> Taking requests
                </span>
              </div>

              <h1 className="mt-3 max-w-3xl text-3xl font-bold tracking-tight text-cream sm:text-4xl lg:text-5xl">
                {venueName}
              </h1>

              <p className="mt-2 flex items-center gap-2 text-sm font-medium text-cream/80 sm:text-base">
                <span><Icon name="pin" /></span>
                {venueLocation}
              </p>
            </div>
          </div>

          {/* ===================================================
              GALLERY THUMBNAILS
          ==================================================== */}

          {venueImages.length > 1 && (
            <div className="border-b border-line bg-raised px-4 py-4 sm:px-8">
              <div className="flex gap-3 overflow-x-auto pb-1">
                {venueImages.map((image, index) => (
                  <button
                    key={`${image}-${index}`}
                    type="button"
                    onClick={() =>
                      setActiveImageIndex(index)
                    }
                    className={`relative h-20 w-28 shrink-0 overflow-hidden rounded-xl border-2 transition sm:h-24 sm:w-32 ${
                      index === activeImageIndex
                        ? "border-gold ring-2 ring-indigo-100"
                        : "border-transparent opacity-75 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={image}
                      alt={`${venueName} gallery ${index + 1}`}
                      className="h-full w-full object-cover"
                    />

                    {index === 0 && (
                      <span className="absolute bottom-1 left-1 rounded-md bg-paper/60 px-1.5 py-0.5 text-xs font-bold text-cream">
                        Cover
                      </span>
                    )}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    openGallery(activeImageIndex)
                  }
                  className="flex h-20 w-28 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-xs font-bold text-mist transition hover:border-gold/30 hover:bg-gold/10 hover:text-gold-dim sm:h-24 sm:w-32"
                >
                  View all
                </button>
              </div>
            </div>
          )}

          {/* HERO DETAILS */}

          <div className="p-5 sm:p-8 lg:p-10">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <p className="text-xs font-bold text-gold">
                  {stay ? "Place to stay" : "Event venue"}
                </p>

                <h2 className="mt-2 text-2xl font-bold tracking-tight text-cream sm:text-3xl">
                  {stay ? "Rooms for the night" : "A place for your next event"}
                </h2>

                <p className="mt-3 max-w-2xl text-sm leading-6 text-mist">
                  {stay
                    ? "See the rooms and nightly prices below, then choose your dates. The owner confirms your booking."
                    : "Explore the venue details and photo gallery below. When you're ready, send a booking request and let the venue owner review your event requirements."}
                </p>
              </div>

              {/* PRICE */}

              <div className="shrink-0 rounded-2xl border border-gold/20 bg-gold/10 px-5 py-4 lg:min-w-[220px]">
                <p className="text-xs font-bold text-mist">
                  {stay ? "Per night from" : "Starting from"}
                </p>

                <p className="mt-1 text-2xl font-bold text-cream">
                  {venuePrice > 0
                    ? formatPrice(venuePrice)
                    : "Contact owner"}
                </p>

                <p className="mt-1 text-xs text-mist">
                  Final price confirmed after requirements review
                </p>
              </div>
            </div>

            {/* INFORMATION */}

            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              <VenueInfoCard
                icon="building"
                label="Venue type"
                value={venueType}
              />

              <VenueInfoCard
                icon="users"
                label={stay ? "Rooms" : "Capacity"}
                value={
                  stay
                    ? `${stayRooms.totalRooms} rooms, sleeps ${stayRooms.sleeps}`
                    : venueCapacity > 0
                      ? `${venueCapacity.toLocaleString()} guests`
                      : "Not specified"
                }
              />

              <VenueInfoCard
                icon="pin"
                label="Location"
                value={venueLocation}
              />
            </div>
          </div>
        </section>

        {/* =====================================================
            MAIN CONTENT
        ====================================================== */}

        <section className="mt-8 grid gap-5 sm:gap-8 lg:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.75fr)]">
          {/* ===================================================
              LEFT
          ==================================================== */}

          <div className="min-w-0 space-y-8">
            {/* PHOTO GALLERY */}

            {venueImages.length > 0 && (
              <section className="rounded-2xl border border-line bg-raised p-6 shadow-sm sm:p-8">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="text-xs font-bold text-gold">
                      Venue gallery
                    </p>

                    <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-cream">
                      Explore the space
                    </h2>

                    <p className="mt-2 text-sm leading-6 text-mist">
                      View photos uploaded by the venue owner.
                    </p>
                  </div>

                  <span className="w-fit rounded-full bg-surface px-3 py-1.5 text-xs font-bold text-mist">
                    {venueImages.length} photo
                    {venueImages.length === 1 ? "" : "s"}
                  </span>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {venueImages.map((image, index) => (
                    <button
                      key={`${image}-${index}-gallery`}
                      type="button"
                      onClick={() =>
                        openGallery(index)
                      }
                      className={`group relative overflow-hidden rounded-2xl bg-surface text-left ${
                        index === 0
                          ? "col-span-2 aspect-[16/9] sm:col-span-2"
                          : "aspect-[4/3]"
                      }`}
                    >
                      <img
                        src={image}
                        alt={`${venueName} photo ${index + 1}`}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />

                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 transition group-hover:opacity-100" />

                      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between opacity-0 transition group-hover:opacity-100">
                        <span className="rounded-lg bg-paper/50 px-2.5 py-1.5 text-xs font-bold text-cream backdrop-blur-xl">
                          View photo
                        </span>

                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-raised/90 text-sm text-cream">
                          <Icon name="arrow-up-right" />
                        </span>
                      </div>

                      {index === 0 && (
                        <span className="absolute left-3 top-3 rounded-full bg-gold px-2.5 py-1 text-xs font-bold text-cream">
                          Cover photo
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* ABOUT */}

            <section className="rounded-2xl border border-line bg-raised p-6 shadow-sm sm:p-8">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-lg">
                  <Icon name="sparkle" />
                </div>

                <div>
                  <p className="text-xs font-bold text-gold">
                    About the venue
                  </p>

                  <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-cream">
                    Venue overview
                  </h2>
                </div>
              </div>

              <p className="mt-6 text-sm leading-7 text-mist">
                {venueDescription}
              </p>
            </section>

            {stay && <StayRooms venue={venue} />}

            <section className="rounded-2xl border border-line bg-raised p-5 shadow-sm sm:p-8">
              <h2 className="text-lg font-bold text-cream sm:text-xl">Where it is</h2>
              <p className="mt-1 text-sm text-mist">{venueLocation}</p>
              <div className="mt-4">
                <PlaceMap location={venueLocation} pin={venue.pin} title={venueName} />
              </div>
            </section>


            {/* VENUE HIGHLIGHTS */}

            <section className="rounded-2xl border border-line bg-raised p-6 shadow-sm sm:p-8">
              <p className="text-xs font-bold text-gold">
                Venue information
              </p>

              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-cream">
                Everything you need to know
              </h2>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <Highlight
                  icon="users"
                  title="Guest capacity"
                  text={
                    venueCapacity
                      ? `Suitable for up to ${venueCapacity.toLocaleString()} guests.`
                      : "Capacity information has not been provided."
                  }
                />

                <Highlight
                  icon="pin"
                  title="Event location"
                  text={venueLocation}
                />

                <Highlight
                  icon="building"
                  title="Venue category"
                  text={venueType}
                />

                <Highlight
                  icon="check"
                  title="Book through EventFlow"
                  text="Send a request, agree a price and keep every message in one place."
                />
              </div>
            </section>

            {/* OWNER */}

            <section className="rounded-2xl border border-line bg-raised p-6 shadow-sm sm:p-8">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface text-lg">
                  <Icon name="briefcase" />
                </div>

                <div>
                  <p className="text-xs font-bold text-gold">
                    Venue provider
                  </p>

                  <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-cream">
                    Venue owner
                  </h2>
                </div>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <OwnerInfo
                  label="Owner"
                  value={
                    venue.ownerName ||
                    "Venue Owner"
                  }
                  icon="user"
                />

                <OwnerInfo
                  label="Contact"
                  value={
                    venue.phone ||
                    "Contact through EventFlow"
                  }
                  icon="phone"
                />

                {venue.email && (
                  <OwnerInfo
                    label="Email"
                    value={venue.email}
                    icon="mail"
                  />
                )}
              </div>
            </section>

            {/* BOOKING FORM */}

            {showBookingForm ? (
              <section
                id="booking-form"
                className="overflow-hidden rounded-2xl border border-gold/20 bg-gold/10"
              >
                <div className="border-b border-gold/20 bg-raised/60 p-6 sm:p-8">
                  <p className="text-xs font-bold text-gold">
                    Booking request
                  </p>

                  <h2 className="mt-2 text-2xl font-bold tracking-tight text-cream">
                    Request {venueName}
                  </h2>

                  <p className="mt-2 max-w-2xl text-sm leading-6 text-mist">
                    {stay
                      ? "Choose your dates and rooms. The owner confirms availability and the final price."
                      : "Tell the venue owner about your event. They can review your requirements and respond with a quotation."}
                  </p>
                </div>

                <form
                  onSubmit={handleSubmit}
                  className="p-6 sm:p-8"
                >
                  {error && (
                    <div className="mb-6 flex items-start gap-3 rounded-2xl border border-rose/20 bg-rose/10 px-4 py-4 text-sm font-medium text-rose">
                      <span>!</span>
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="grid gap-5 sm:grid-cols-2">
                    {stay ? (
                      <StayRequestFields venue={venue} formData={formData} onChange={handleChange} />
                    ) : (
                    <>
                    <Field
                      label="Event name"
                      required
                    >
                      <input
                        type="text"
                        name="eventName"
                        value={formData.eventName}
                        onChange={handleChange}
                        placeholder="e.g. Christopher & Ama Wedding"
                        className="form-input"
                      />
                    </Field>

                    <Field
                      label="Event type"
                      required
                    >
                      <select
                        name="eventType"
                        value={formData.eventType}
                        onChange={handleChange}
                        className="form-input"
                      >
                        <option value="">
                          Select event type
                        </option>

                        {EVENT_TYPES.map((type) => (
                          <option
                            key={type}
                            value={type}
                          >
                            {type}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field
                      label="Event date"
                      required
                    >
                      <input
                        type="date"
                        name="eventDate"
                        value={formData.eventDate}
                        onChange={handleChange}
                        min={
                          new Date()
                            .toISOString()
                            .split("T")[0]
                        }
                        className="form-input"
                      />
                    </Field>

                    <Field
                      label="Event time"
                      required
                    >
                      <input
                        type="time"
                        name="eventTime"
                        value={formData.eventTime}
                        onChange={handleChange}
                        className="form-input"
                      />
                    </Field>

                    <Field
                      label="Number of guests"
                      required
                      hint={
                        venueCapacity
                          ? `Maximum ${venueCapacity.toLocaleString()} guests`
                          : ""
                      }
                    >
                      <input
                        type="number"
                        name="guestCount"
                        value={formData.guestCount}
                        onChange={handleChange}
                        min="1"
                        max={
                          venueCapacity || undefined
                        }
                        placeholder="e.g. 200"
                        className="form-input"
                      />
                    </Field>

                    <Field label="Venue location">
                      <input
                        type="text"
                        value={venueLocation}
                        readOnly
                        className="form-input cursor-default bg-surface text-mist"
                      />
                    </Field>

                    </>
                    )}

                    <div className="sm:col-span-2">
                      <Field label={stay ? "Message to the owner" : "Message to venue owner"}>
                        <textarea
                          name="message"
                          value={formData.message}
                          onChange={handleChange}
                          rows="4"
                          placeholder={
                            stay
                              ? "Arrival time, airport pickup, extra bed, or anything the owner should know..."
                              : "Tell the venue owner anything important about your event, setup requirements, expected guests, or special arrangements..."
                          }
                          className="form-input resize-none"
                        />
                      </Field>
                    </div>
                  </div>

                  <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gold px-6 py-3.5 text-sm font-bold text-cream transition hover:bg-gold-dim disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {submitting ? (
                        <>
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                          Sending request...
                        </>
                      ) : (
                        <>
                          {stay ? "Send stay request" : "Send venue request"}
                          <span><Icon name="arrow-right" /></span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setShowBookingForm(false);
                        setError("");
                      }}
                      className="rounded-xl border border-line bg-raised px-6 py-3.5 text-sm font-bold text-mist transition hover:bg-surface disabled:opacity-60"
                    >
                      Cancel
                    </button>
                  </div>

                  <p className="mt-4 text-center text-xs leading-5 text-fog">
                    Your request does not automatically confirm the
                    venue. The venue owner must review and respond.
                  </p>
                </form>
              </section>
            ) : (
              <section className="rounded-2xl border border-gold/20 bg-gold/10 p-6 sm:p-8">
                <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-bold text-gold">
                      Interested in this venue?
                    </p>

                    <h2 className="mt-2 text-2xl font-bold tracking-tight text-cream">
                      Start your booking request
                    </h2>

                    <p className="mt-2 max-w-xl text-sm leading-6 text-mist">
                      Share your event details and let the venue
                      owner review your requirements.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleRequestVenue}
                    className="shrink-0 rounded-xl bg-gold px-6 py-3.5 text-sm font-bold text-cream shadow-sm transition hover:bg-gold-dim"
                  >
                    {stay ? "Check availability" : "Request this venue"} <Icon name="arrow-right" />
                  </button>
                </div>
              </section>
            )}
          </div>

          {/* ===================================================
              RIGHT
          ==================================================== */}

          <aside className="space-y-6">
            {/* BOOKING CARD */}

            <section className="sticky top-24 overflow-hidden rounded-2xl border border-line bg-raised shadow-sm">
              <div className="bg-surface p-6 text-cream">
                <p className="text-xs font-bold text-gold">
                  {stay ? "Book a stay" : "Reserve your date"}
                </p>

                <h2 className="mt-2 text-2xl font-bold">
                  {venueName}
                </h2>

                <p className="mt-2 text-sm leading-6 text-fog">
                  Send a request with your event details and receive
                  a response from the venue owner.
                </p>
              </div>

              <div className="p-6">
                <div className="flex items-end justify-between border-b border-line pb-5">
                  <div>
                    <p className="text-xs font-medium text-fog">
                      {stay ? "Per night from" : "Starting from"}
                    </p>

                    <p className="mt-1 text-2xl font-bold text-cream">
                      {venuePrice > 0
                        ? formatPrice(venuePrice)
                        : "On request"}
                    </p>
                  </div>

                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                    Available
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleRequestVenue}
                  className="mt-5 w-full rounded-xl bg-gold px-5 py-3.5 text-sm font-bold text-cream transition hover:bg-gold-dim"
                >
                  {stay ? "Check availability" : "Request this venue"} <Icon name="arrow-right" />
                </button>

                <button
                  type="button"
                  onClick={handleSaveVenue}
                  className={`mt-3 w-full rounded-xl border px-5 py-3 text-sm font-bold transition ${
                    saved
                      ? "border-gold/30 bg-gold/10 text-gold"
                      : "border-line bg-raised text-mist hover:border-gold/30 hover:bg-gold/10 hover:text-gold-dim"
                  }`}
                >
                  {saved
                    ? "Saved venue"
                    : "Save venue"}
                </button>

                <p className="mt-4 text-center text-xs leading-5 text-fog">
                  Final pricing is confirmed after the venue reviews
                  your event requirements.
                </p>
              </div>
            </section>

            {/* VENUE QUICK FACTS */}

            <section className="rounded-2xl border border-line bg-raised p-6 shadow-sm">
              <h2 className="font-bold text-cream">
                Venue details
              </h2>

              <div className="mt-5 space-y-4">
                <DetailRow
                  icon="building"
                  label="Venue type"
                  value={venueType}
                />

                <DetailRow
                  icon="users"
                  label="Capacity"
                  value={
                    venueCapacity
                      ? `${venueCapacity.toLocaleString()} guests`
                      : "Not specified"
                  }
                />

                <DetailRow
                  icon="pin"
                  label="Location"
                  value={venueLocation}
                />

                <DetailRow
                  icon="camera"
                  label="Photos"
                  value={
                    venueImages.length
                      ? `${venueImages.length} available`
                      : "No photos"
                  }
                />

                <DetailRow
                  icon="check"
                  label="Status"
                  value="Listed on EventFlow"
                />
              </div>
            </section>

            {/* TRUST */}

            <section className="rounded-2xl border border-emerald-100 bg-emerald-50 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-raised text-emerald-600 shadow-sm">
                <Icon name="check" />
              </div>

              <h3 className="mt-4 font-bold text-cream">
                Verified by EventFlow
              </h3>

              <p className="mt-2 text-sm leading-6 text-mist">
                This venue is listed on EventFlow and organizers
                can send it a booking request.
              </p>
            </section>

            {/* BOOKING PROCESS */}

            <section className="rounded-2xl border border-line bg-raised p-6 shadow-sm">
              <p className="text-xs font-bold text-gold">
                How booking works
              </p>

              <h2 className="mt-2 text-xl font-bold text-cream">
                Simple and transparent
              </h2>

              <div className="mt-5 space-y-4">
                <MiniStep
                  number="01"
                  title="Send your request"
                  text="Share your event date, guest count and requirements."
                />

                <MiniStep
                  number="02"
                  title="Venue reviews"
                  text="The venue owner reviews your event details."
                />

                <MiniStep
                  number="03"
                  title="Agree on price"
                  text="Review the quotation before confirming the booking."
                />
              </div>
            </section>

            {/* DISCOVER MORE */}

            <section className="rounded-2xl border border-line bg-surface p-6 text-cream">
              <p className="text-xs font-bold text-gold">
                Still exploring?
              </p>

              <h3 className="mt-3 text-xl font-bold">
                Find another venue
              </h3>

              <p className="mt-2 text-sm leading-6 text-fog">
                Compare more venues and find a location
                that fits your event.
              </p>

              <Link
                to="/discover/venues"
                className="mt-5 inline-flex w-full items-center justify-center rounded-xl bg-raised px-5 py-3 text-sm font-bold text-cream transition hover:bg-surface"
              >
                Browse venues <Icon name="arrow-right" />
              </Link>
            </section>
          </aside>
        </section>
      </main>

      {/* =======================================================
          GALLERY LIGHTBOX
      ======================================================== */}

      {lightboxOpen && venueImages.length > 0 && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-surface/95 p-3 backdrop-blur-xl sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`${venueName} photo gallery`}
          onClick={closeGallery}
        >
          {/* Close */}

          <button
            type="button"
            onClick={closeGallery}
            className="absolute right-4 top-4 z-[110] flex h-11 w-11 items-center justify-center rounded-full border border-line bg-raised/10 text-xl text-cream backdrop-blur-xl transition hover:bg-raised/20 sm:right-7 sm:top-7"
            aria-label="Close gallery"
          >
            <Icon name="x" />
          </button>

          {/* Counter */}

          <div className="absolute left-4 top-5 z-[110] rounded-full border border-line bg-raised/10 px-3 py-2 text-xs font-bold text-cream backdrop-blur-xl sm:left-7 sm:top-7">
            {activeImageIndex + 1} /{" "}
            {venueImages.length}
          </div>

          {/* Main Image */}

          <div
            className="relative flex h-full w-full max-w-6xl items-center justify-center"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <img
              src={venueImages[activeImageIndex]}
              alt={`${venueName} photo ${
                activeImageIndex + 1
              }`}
              className="max-h-[78vh] max-w-full rounded-2xl object-contain shadow-lg"
            />

            {/* Previous */}

            {venueImages.length > 1 && (
              <button
                type="button"
                onClick={showPreviousImage}
                className="absolute left-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-raised/10 text-2xl text-cream backdrop-blur-xl transition hover:bg-raised/20 sm:left-4 sm:h-14 sm:w-14"
                aria-label="Previous image"
              >
                <Icon name="chevron-left" />
              </button>
            )}

            {/* Next */}

            {venueImages.length > 1 && (
              <button
                type="button"
                onClick={showNextImage}
                className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-raised/10 text-2xl text-cream backdrop-blur-xl transition hover:bg-raised/20 sm:right-4 sm:h-14 sm:w-14"
                aria-label="Next image"
              >
                <Icon name="chevron-right" />
              </button>
            )}

            {/* Bottom thumbnails */}

            {venueImages.length > 1 && (
              <div className="absolute bottom-0 left-1/2 flex max-w-full -translate-x-1/2 gap-2 overflow-x-auto rounded-2xl border border-line bg-paper/30 p-2 backdrop-blur-xl">
                {venueImages.map(
                  (image, index) => (
                    <button
                      type="button"
                      key={`lightbox-${image}-${index}`}
                      onClick={() =>
                        setActiveImageIndex(index)
                      }
                      className={`h-12 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition sm:h-14 sm:w-20 ${
                        index === activeImageIndex
                          ? "border-white"
                          : "border-transparent opacity-60 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={image}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =======================================================
          SMALL FORM STYLES
      ======================================================== */}

      <style>{`
        .form-input {
          margin-top: 0.5rem;
          width: 100%;
          border-radius: 0.75rem;
          border: 1px solid rgb(226 232 240);
          background: white;
          padding: 0.75rem 1rem;
          font-size: 0.875rem;
          line-height: 1.5rem;
          color: rgb(15 23 42);
          outline: none;
          transition:
            border-color 150ms ease,
            box-shadow 150ms ease;
        }

        .form-input::placeholder {
          color: rgb(148 163 184);
        }

        .form-input:focus {
          border-color: rgb(99 102 241);
          box-shadow: 0 0 0 3px rgb(224 231 255);
        }
      `}</style>
    </div>
  );
}

/* ============================================================
   VENUE INFO CARD
============================================================ */

function VenueInfoCard({ icon, label, value }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-raised text-lg shadow-sm">
          <Icon name={icon} />
        </div>

        <div className="min-w-0">
          <p className="text-xs font-bold text-fog">
            {label}
          </p>

          <p className="mt-1 truncate text-sm font-bold text-cream">
            {value}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   HIGHLIGHT
============================================================ */

function Highlight({ icon, title, text }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-raised text-lg shadow-sm">
        <Icon name={icon} />
      </div>

      <h3 className="mt-4 text-sm font-bold text-cream">
        {title}
      </h3>

      <p className="mt-1.5 text-sm leading-6 text-mist">
        {text}
      </p>
    </div>
  );
}

/* ============================================================
   OWNER INFO
============================================================ */

function OwnerInfo({ icon, label, value }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-surface p-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-raised text-sm shadow-sm">
        <Icon name={icon} />
      </div>

      <div className="min-w-0">
        <p className="text-xs font-medium text-fog">
          {label}
        </p>

        <p className="mt-1 break-words text-sm font-bold text-cream">
          {value}
        </p>
      </div>
    </div>
  );
}

/* ============================================================
   DETAIL ROW
============================================================ */

function DetailRow({ icon, label, value }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface text-sm">
        <Icon name={icon} />
      </div>

      <div className="min-w-0">
        <p className="text-xs font-medium text-fog">
          {label}
        </p>

        <p className="mt-0.5 break-words text-sm font-semibold text-cream">
          {value}
        </p>
      </div>
    </div>
  );
}

/* ============================================================
   MINI STEP
============================================================ */

function MiniStep({ number, title, text }) {
  return (
    <div className="flex gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gold text-[10px] font-bold text-cream">
        {number}
      </div>

      <div>
        <h3 className="text-sm font-bold text-cream">
          {title}
        </h3>

        <p className="mt-1 text-xs leading-5 text-mist">
          {text}
        </p>
      </div>
    </div>
  );
}

/* ============================================================
   FORM FIELD
============================================================ */

function Field({
  label,
  required = false,
  hint = "",
  children,
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label className="text-sm font-semibold text-mist">
          {label}

          {required && (
            <span className="ml-1 text-gold">
              *
            </span>
          )}
        </label>

        {hint && (
          <span className="text-xs text-fog">
            {hint}
          </span>
        )}
      </div>

      {children}
    </div>
  );
}
