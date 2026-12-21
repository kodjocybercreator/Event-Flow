import { LogoMark } from "../components/Logo";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { withDelivery } from "../lib/notifications";
import { isPublished, isVendorAccountPublic, visibilityLabel } from "../lib/listings";
import CommissionStatus from "../components/CommissionStatus";
import { getCommission, summarizeCommission } from "../lib/commission";
import { useLiveValue } from "../lib/useLive";
import CommissionAdmin from "../components/admin/CommissionAdmin";
import AdminSettings from "../components/admin/AdminSettings";
import BlacklistManager from "../components/admin/BlacklistManager";
import SharedNotice from "../components/admin/SharedNotice";
import ThemeManager from "../components/admin/ThemeManager";
import { useSharedSite } from "../components/admin/useSharedSite";

const readCommissionSummary = () => summarizeCommission();
import { Icon } from "../components/ui/Icon";
import LiveActivity from "../components/admin/LiveActivity";
import { getLiveSnapshot } from "../lib/liveActivity";

const ACCOUNTS_KEY = "eventflowAccounts";
const VENUES_KEY = "eventflowVenues";
const BOOKINGS_KEY = "eventflowBookings";
const NOTIFICATIONS_KEY = "eventflowAdminNotifications";
const SECURITY_LOGS_KEY = "eventflowSecurityLogs";
const EVENTS_KEY = "eventflowEvents";

function getJson(key, fallback = []) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function createId(prefix = "EF") {
  return `${prefix}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)
    .toUpperCase()}`;
}

function formatDate(value) {
  if (!value) return "Not set";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not set";

  return date.toLocaleDateString("en-GH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value) {
  if (!value) return "Not set";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not set";

  return date.toLocaleString("en-GH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatMoney(value) {
  const amount = Number(value || 0);

  return `GH₵${amount.toLocaleString("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getStatusClasses(status) {
  const normalized = String(status || "").toLowerCase();

  if (
    [
      "approved",
      "accepted",
      "completed",
      "active",
    ].includes(normalized)
  ) {
    return "bg-emerald-50 text-emerald-700 border border-emerald-200";
  }

  if (
    [
      "rejected",
      "cancelled",
      "canceled",
      "failed",
      "disputed",
      "suspended",
    ].includes(normalized)
  ) {
    return "bg-rose/10 text-rose border border-rose/20";
  }

  return "bg-amber/10 text-amber border border-amber/20";
}

function getProviderName(booking) {
  return (
    booking?.vendorName ||
    booking?.venueName ||
    booking?.providerName ||
    booking?.businessName ||
    booking?.serviceProviderName ||
    "Provider"
  );
}

function getBookingAmount(booking) {
  return Number(
    booking?.agreedPrice ??
      booking?.finalPrice ??
      booking?.quotedPrice ??
      booking?.quotationPrice ??
      booking?.vendorQuotationPrice ??
      booking?.price ??
      0
  );
}

function getAccountName(account) {
  const fullName = `${account?.firstName || ""} ${
    account?.lastName || ""
  }`.trim();

  return (
    fullName ||
    account?.businessName ||
    account?.name ||
    account?.email ||
    "Unknown user"
  );
}

function getVenueName(venue) {
  return (
    venue?.name ||
    venue?.businessName ||
    venue?.venueName ||
    "Unnamed venue"
  );
}

/*
 * Vendor gallery compatibility helper.
 *
 * Different versions of the vendor registration page may save
 * photos under slightly different property names. This helper
 * supports all of the common names so the admin can still see
 * the uploaded gallery.
 */
function getVendorImages(vendor) {
  const possibleImageFields = [
    vendor?.images,
    vendor?.photos,
    vendor?.gallery,
    vendor?.portfolioImages,
    vendor?.portfolio,
  ];

  for (const value of possibleImageFields) {
    if (Array.isArray(value) && value.length > 0) {
      return value.filter(Boolean);
    }
  }

  const singleImage =
    vendor?.coverImage ||
    vendor?.image ||
    vendor?.imageUrl ||
    vendor?.photo ||
    vendor?.profileImage ||
    "";

  return singleImage ? [singleImage] : [];
}

/*
 * Normalise an image value.
 *
 * This allows the admin gallery to support both:
 *
 * "data:image/..."
 *
 * and objects such as:
 *
 * { url: "...", src: "...", image: "..." }
 */
function getImageSource(image) {
  if (!image) return "";

  if (typeof image === "string") {
    return image;
  }

  if (typeof image === "object") {
    return (
      image.url ||
      image.src ||
      image.image ||
      image.imageUrl ||
      image.data ||
      ""
    );
  }

  return "";
}

export default function AdminDashboard({ session, onSignOut }) {
  const navigate = useNavigate();

  const [admin, setAdmin] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [venues, setVenues] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [securityLogs, setSecurityLogs] = useState([]);
  const [events, setEvents] = useState([]);
  const [lastUpdated, setLastUpdated] = useState(null);

  const [activeSection, setActiveSection] = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);

  /*
   * Vendor image viewer
   */
  const [selectedVendor, setSelectedVendor] = useState(null);
  const [selectedVendorImageIndex, setSelectedVendorImageIndex] =
    useState(0);

  /*
   * Venue image viewer
   */
  const [selectedVenue, setSelectedVenue] = useState(null);
  const [selectedVenueImageIndex, setSelectedVenueImageIndex] =
    useState(0);

  const shared = useSharedSite();

  const loadData = useCallback(() => {
    try {
      if (Date.now() > new Date(session.sessionExpiresAt).getTime()) {
        onSignOut();
        return;
      }

      setAdmin({ ...session, lastActivityAt: new Date().toISOString() });
      setAccounts(getJson(ACCOUNTS_KEY, []));
      setVenues(getJson(VENUES_KEY, []));
      setBookings(getJson(BOOKINGS_KEY, []));
      setNotifications(getJson(NOTIFICATIONS_KEY, []));
      setSecurityLogs(getJson(SECURITY_LOGS_KEY, []));
      setEvents(getJson(EVENTS_KEY, []));
      setLastUpdated(Date.now());
    } catch (error) {
      console.error("Failed to load admin data:", error);
    }
  }, [session, onSignOut]);

  useEffect(() => {
    loadData();

    const handleUpdate = () => {
      loadData();
    };

    window.addEventListener("eventflow-venues-updated", handleUpdate);
    window.addEventListener("eventflow-bookings-updated", handleUpdate);
    window.addEventListener("eventflow-auth-changed", handleUpdate);
    window.addEventListener("eventflow-admin-auth-changed", handleUpdate);
    window.addEventListener("eventflow-events-updated", handleUpdate);
    window.addEventListener("eventflow-quotations-updated", handleUpdate);
    window.addEventListener("eventflow-accounts-updated", handleUpdate);
    window.addEventListener("storage", handleUpdate);

    // Poll so bookings made in other browsers/tabs show up live.
    const interval = setInterval(loadData, 10000);

    return () => {
      window.removeEventListener(
        "eventflow-venues-updated",
        handleUpdate
      );
      window.removeEventListener(
        "eventflow-bookings-updated",
        handleUpdate
      );
      window.removeEventListener(
        "eventflow-auth-changed",
        handleUpdate
      );
      window.removeEventListener(
        "eventflow-admin-auth-changed",
        handleUpdate
      );
      window.removeEventListener(
        "eventflow-events-updated",
        handleUpdate
      );
      window.removeEventListener(
        "eventflow-quotations-updated",
        handleUpdate
      );
      window.removeEventListener(
        "eventflow-accounts-updated",
        handleUpdate
      );
      window.removeEventListener("storage", handleUpdate);

      clearInterval(interval);
    };
  }, [loadData]);

  const addSecurityLog = useCallback(
    ({ type, description, severity = "info" }) => {
      const log = {
        id: createId("SEC"),
        type,
        description,
        severity,
        createdAt: new Date().toISOString(),
        adminEmail: admin?.email || "admin",
      };

      const existing = getJson(SECURITY_LOGS_KEY, []);
      const updated = [log, ...existing].slice(0, 500);

      saveJson(SECURITY_LOGS_KEY, updated);
      setSecurityLogs(updated);
    },
    [admin]
  );

  const addAdminNotification = useCallback(
    ({
      sourceId,
      type,
      title,
      message,
      severity = "info",
      linkSection = "overview",
      createdAt,
    }) => {
      const existing = getJson(NOTIFICATIONS_KEY, []);

      if (
        sourceId &&
        existing.some(
          (notification) => notification.sourceId === sourceId
        )
      ) {
        return;
      }

      const notification = withDelivery({
        id: createId("NOT"),
        sourceId: sourceId || null,
        type,
        title,
        message,
        severity,
        linkSection,
        read: false,
        createdAt: createdAt || new Date().toISOString(),
      });

      const updated = [notification, ...existing].slice(0, 300);

      saveJson(NOTIFICATIONS_KEY, updated);
      setNotifications(updated);
    },
    []
  );

  useEffect(() => {
    if (!admin) return;

    const currentAccounts = getJson(ACCOUNTS_KEY, []);
    const currentVenues = getJson(VENUES_KEY, []);
    const currentBookings = getJson(BOOKINGS_KEY, []);

    currentAccounts
      .filter(
        (account) =>
          account.accountType === "vendor"
      )
      .forEach((vendor) => {
        const vendorName =
          `${vendor.firstName || ""} ${
            vendor.lastName || ""
          }`.trim() ||
          vendor.businessName ||
          vendor.name ||
          vendor.email ||
          "A vendor";

        addAdminNotification({
          sourceId: `vendor-registration-${vendor.id}`,
          type: "vendor_registration",
          title: "New vendor joined",
          message: `${vendorName} created a vendor profile.`,
          severity: "info",
          linkSection: "listings",
          createdAt: vendor.createdAt,
        });
      });

    currentVenues.forEach((venue) => {
        addAdminNotification({
          sourceId: `venue-registration-${venue.id}`,
          type: "venue_registration",
          title: "New venue added",
          message: `${getVenueName(
            venue
          )} was added${isPublished(venue) ? " and published" : " as a draft"}.`,
          severity: "info",
          linkSection: "listings",
          createdAt: venue.createdAt,
        });
      });

    currentBookings.forEach((booking) => {
      const bookingId =
        booking.id || booking.bookingId || createId("BOOK");

      addAdminNotification({
        sourceId: `booking-created-${bookingId}`,
        type: "booking_created",
        title: "New booking activity",
        message: `${
          booking.eventName || "An event"
        } has a booking request with ${getProviderName(booking)}.`,
        severity: "info",
        linkSection: "bookings",
        createdAt: booking.createdAt,
      });
    });

  }, [admin, addAdminNotification]);

  const organizers = useMemo(
    () =>
      accounts.filter(
        (account) => account.accountType === "organizer"
      ),
    [accounts]
  );

  const vendors = useMemo(
    () =>
      accounts.filter(
        (account) => account.accountType === "vendor"
      ),
    [accounts]
  );

  const venueOwners = useMemo(
    () =>
      accounts.filter(
        (account) =>
          account.accountType === "venue" ||
          account.accountType === "venueOwner" ||
          account.accountType === "venue_owner"
      ),
    [accounts]
  );

  // Admin is read-only: providers publish or draft their own listings.
  const publishedVenues = useMemo(() => venues.filter(isPublished), [venues]);

  const draftVenueCount = venues.length - publishedVenues.length;

  const commissionSummary = useLiveValue(readCommissionSummary);

  const unreadNotifications = useMemo(
    () => notifications.filter((item) => !item.read),
    [notifications]
  );

  const recentBookings = useMemo(
    () =>
      [...bookings]
        .sort(
          (a, b) =>
            new Date(
              b.createdAt || b.updatedAt || 0
            ).getTime() -
            new Date(
              a.createdAt || a.updatedAt || 0
            ).getTime()
        )
        .slice(0, 10),
    [bookings]
  );

  const securityAlerts = useMemo(
    () =>
      securityLogs.filter((log) =>
        ["high", "critical"].includes(
          String(log.severity || "").toLowerCase()
        )
      ),
    [securityLogs]
  );

  const markNotificationRead = (notificationId) => {
    const current = getJson(NOTIFICATIONS_KEY, []);

    const updated = current.map((item) =>
      item.id === notificationId
        ? { ...item, read: true }
        : item
    );

    saveJson(NOTIFICATIONS_KEY, updated);
    setNotifications(updated);
  };

  const markAllNotificationsRead = () => {
    const current = getJson(NOTIFICATIONS_KEY, []);

    const updated = current.map((item) => ({
      ...item,
      read: true,
    }));

    saveJson(NOTIFICATIONS_KEY, updated);
    setNotifications(updated);
  };

  const navigateToSection = (section) => {
    // Older notifications still point at the removed approvals section.
    setActiveSection(section === "approvals" ? "listings" : section);
    setMobileMenuOpen(false);
    setNotificationOpen(false);
  };

  const logout = () => {
    addSecurityLog({
      type: "admin_logout",
      description: `${admin?.email || "Admin"} signed out of the admin console.`,
      severity: "info",
    });

    onSignOut();
  };

  const openVendorGallery = (vendor) => {
    const images = getVendorImages(vendor);

    if (images.length === 0) return;

    setSelectedVendor(vendor);
    setSelectedVendorImageIndex(0);
  };

  const closeVendorGallery = () => {
    setSelectedVendor(null);
    setSelectedVendorImageIndex(0);
  };

  const showNextVendorImage = () => {
    if (!selectedVendor) return;

    const images = getVendorImages(selectedVendor);

    if (images.length === 0) return;

    setSelectedVendorImageIndex((current) =>
      current >= images.length - 1 ? 0 : current + 1
    );
  };

  const showPreviousVendorImage = () => {
    if (!selectedVendor) return;

    const images = getVendorImages(selectedVendor);

    if (images.length === 0) return;

    setSelectedVendorImageIndex((current) =>
      current <= 0 ? images.length - 1 : current - 1
    );
  };

  const openVenueGallery = (venue) => {
    const images = Array.isArray(venue?.images)
      ? venue.images
      : [];

    if (images.length === 0) return;

    setSelectedVenue(venue);
    setSelectedVenueImageIndex(0);
  };

  const closeVenueGallery = () => {
    setSelectedVenue(null);
    setSelectedVenueImageIndex(0);
  };

  const showNextVenueImage = () => {
    if (!selectedVenue) return;

    const images = Array.isArray(selectedVenue?.images)
      ? selectedVenue.images
      : [];

    if (images.length === 0) return;

    setSelectedVenueImageIndex((current) =>
      current >= images.length - 1 ? 0 : current + 1
    );
  };

  const showPreviousVenueImage = () => {
    if (!selectedVenue) return;

    const images = Array.isArray(selectedVenue?.images)
      ? selectedVenue.images
      : [];

    if (images.length === 0) return;

    setSelectedVenueImageIndex((current) =>
      current <= 0 ? images.length - 1 : current - 1
    );
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (selectedVendor) {
        if (event.key === "Escape") {
          closeVendorGallery();
        }

        if (event.key === "ArrowRight") {
          showNextVendorImage();
        }

        if (event.key === "ArrowLeft") {
          showPreviousVendorImage();
        }
      }

      if (selectedVenue) {
        if (event.key === "Escape") {
          closeVenueGallery();
        }

        if (event.key === "ArrowRight") {
          showNextVenueImage();
        }

        if (event.key === "ArrowLeft") {
          showPreviousVenueImage();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedVendor, selectedVenue]);

  const liveCount = useMemo(() => {
    const live = getLiveSnapshot(bookings, events);
    return live.negotiating.length + live.upcoming.length;
  }, [bookings, events]);

  const navItems = [
    {
      id: "overview",
      label: "Overview",
      icon: "building",
    },
    {
      id: "listings",
      label: "Listings",
      icon: "layers",
      count: venues.length + vendors.length,
    },
    {
      id: "analytics",
      label: "Analytics",
      icon: "grid",
      href: "/admin/analytics",
    },
    {
      id: "live",
      label: "Live now",
      icon: "clock",
      count: liveCount,
    },
    {
      id: "bookings",
      label: "Bookings",
      icon: "clipboard",
      count: bookings.length,
    },
    {
      id: "users",
      label: "Users",
      icon: "users",
      count: accounts.length,
    },
    {
      id: "blacklist",
      label: "Blacklist",
      icon: "lock",
    },
    {
      id: "theme",
      label: "Festival theme",
      icon: "sparkle",
    },
    {
      id: "commission",
      label: "Commission",
      icon: "tag",
      count: commissionSummary.awaiting + commissionSummary.onHold,
    },
    {
      id: "settings",
      label: "Settings",
      icon: "settings",
    },
    {
      id: "security",
      label: "Security & Audit",
      icon: "shield",
      count: securityAlerts.length,
    },
  ];

  const sectionTitles = {
    overview: "Overview",
    listings: "Venues & vendors",
    live: "Live bookings & events",
    bookings: "Bookings",
    users: "Users",
    blacklist: "Blacklist",
    theme: "Festival theme",
    security: "Security & Audit",
    commission: "Commission",
    settings: "Settings",
  };

  if (!admin) {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center text-cream">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-white" />

          <p className="text-sm text-fog">
            Loading EventFlow Admin Console...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface text-cream">
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Close menu"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-paper/50 lg:hidden"
        />
      )}

      {/* =========================
          VENDOR PHOTO VIEWER
      ========================== */}
      {selectedVendor && (
        <VendorGalleryModal
          vendor={selectedVendor}
          images={getVendorImages(selectedVendor)}
          currentIndex={selectedVendorImageIndex}
          onClose={closeVendorGallery}
          onNext={showNextVendorImage}
          onPrevious={showPreviousVendorImage}
          onSelect={setSelectedVendorImageIndex}
        />
      )}

      {/* =========================
          VENUE PHOTO VIEWER
      ========================== */}
      {selectedVenue && (
        <VenueGalleryModal
          venue={selectedVenue}
          images={Array.isArray(selectedVenue?.images)
            ? selectedVenue.images
            : []}
          currentIndex={selectedVenueImageIndex}
          onClose={closeVenueGallery}
          onNext={showNextVenueImage}
          onPrevious={showPreviousVenueImage}
          onSelect={setSelectedVenueImageIndex}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[280px] flex-col bg-paper text-cream shadow-lg transition-transform duration-300 ${
          mobileMenuOpen
            ? "translate-x-0"
            : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex h-20 items-center border-b border-line px-6">
          <div className="flex items-center gap-3">
            <LogoMark className="h-10" />

            <div>
              <p className="font-bold tracking-tight">
                EventFlow
              </p>

              <p className="text-xs font-medium text-fog">
                Admin Console
              </p>
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
          <div className="mb-3 px-3 text-xs font-semibold text-mist">
            Management
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.href) {
                    navigate(item.href);
                    return;
                  }
                  navigateToSection(item.id);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition ${
                  activeSection === item.id
                    ? "bg-raised text-cream shadow-lg"
                    : "text-fog hover:bg-raised/10 hover:text-cream"
                }`}
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-paper/10 text-base">
                  <Icon name={item.icon} />
                </span>

                <span className="flex-1">
                  {item.label}
                </span>

                {item.count !== undefined &&
                  item.count > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        activeSection === item.id
                          ? "bg-surface text-mist"
                          : "bg-raised/10 text-fog"
                      }`}
                    >
                      {item.count > 99
                        ? "99+"
                        : item.count}
                    </span>
                  )}
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-auto border-t border-line p-4">
          <div className="mb-3 rounded-2xl bg-raised/5 p-4">
            <p className="text-xs text-mist">
              Signed in as
            </p>

            <p className="mt-1 truncate text-sm font-semibold text-cream">
              {admin.email || "Administrator"}
            </p>

            <p className="mt-1 text-[11px] text-emerald-400">
              <Icon name="dot" /> Admin session active
            </p>
          </div>

          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-fog transition hover:bg-rose/100/10 hover:text-rose"
          >
            <span><Icon name="logout" /></span>
            Log out
          </button>
        </div>
      </aside>

      <div className="lg:pl-[280px]">
        <header className="sticky top-0 z-20 border-b border-line bg-raised/95 backdrop-blur">
          <div className="flex h-20 items-center justify-between px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setMobileMenuOpen(!mobileMenuOpen)
                }
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-raised text-mist lg:hidden"
              >
                <Icon name="menu" />
              </button>

              <div>
                <p className="text-xs font-medium text-fog">
                  EventFlow Administration
                </p>

                <h1 className="text-xl font-bold tracking-tight text-cream">
                  {sectionTitles[activeSection]}
                </h1>
              </div>
            </div>

            <div className="relative flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={logout}
                className="flex h-11 items-center gap-2 whitespace-nowrap rounded-xl border border-line bg-raised px-3 text-sm font-semibold text-cream shadow-sm transition hover:border-rose hover:text-rose-700 sm:px-4"
              >
                <Icon name="logout" /> Log out
              </button>
              <button
                type="button"
                aria-label="Notifications"
                onClick={() =>
                  setNotificationOpen(!notificationOpen)
                }
                className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-raised text-lg shadow-sm transition hover:bg-surface"
              >
                <Icon name="bell" />
                {unreadNotifications.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-cream">
                    {unreadNotifications.length > 9
                      ? "9+"
                      : unreadNotifications.length}
                  </span>
                )}
              </button>

              {notificationOpen && (
                <div className="absolute right-0 top-full mt-3 w-[360px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-line bg-raised shadow-lg">
                  <div className="flex items-center justify-between border-b border-line px-4 py-4">
                    <div>
                      <p className="font-bold text-cream">
                        Notifications
                      </p>

                      <p className="text-xs text-mist">
                        Platform activity
                      </p>
                    </div>

                    {unreadNotifications.length > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-xs font-semibold text-gold hover:text-gold-dim"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-[420px] overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-5 py-6 sm:py-10 text-center">
                        <div className="text-3xl"><Icon name="bell" /></div>

                        <p className="mt-3 text-sm font-semibold text-mist">
                          No notifications
                        </p>

                        <p className="mt-1 text-xs text-fog">
                          New platform activity will appear here.
                        </p>
                      </div>
                    ) : (
                      notifications.slice(0, 20).map((item) => (
                        <button
                          type="button"
                          key={item.id}
                          onClick={() => {
                            markNotificationRead(item.id);
                            navigateToSection(
                              item.linkSection || "overview"
                            );
                          }}
                          className={`block w-full border-b border-line px-4 py-4 text-left transition hover:bg-surface ${
                            item.read
                              ? "bg-raised"
                              : "bg-gold/10/50"
                          }`}
                        >
                          <div className="flex gap-3">
                            <div
                              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm ${
                                item.severity ===
                                "warning"
                                  ? "bg-amber/15 text-amber"
                                  : item.severity ===
                                    "success"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-gold/15 text-gold"
                              }`}
                            >
                              {item.severity ===
                              "warning"
                                ? "!"
                                : item.severity ===
                                  "success"
                                ? <Icon name="check" />
                                : "i"}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-3">
                                <p className="text-sm font-semibold text-cream">
                                  {item.title}
                                </p>

                                {!item.read && (
                                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-gold" />
                                )}
                              </div>

                              <p className="mt-1 text-xs leading-5 text-mist">
                                {item.message}
                              </p>

                              <p className="mt-2 text-[10px] text-fog">
                                {formatDateTime(
                                  item.createdAt
                                )}
                              </p>
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8">
          {/* =========================
              OVERVIEW
          ========================== */}
          {activeSection === "overview" && (
            <div className="space-y-6">
              <section className="overflow-hidden rounded-2xl bg-ink p-6 text-raised shadow-md sm:p-8">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <p className="text-sm font-medium text-raised/70">
                      EventFlow Platform
                    </p>

                    <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
                      Good day, Administrator.
                    </h2>

                    <p className="mt-3 max-w-2xl text-sm leading-6 text-raised/80 sm:text-base">
                      Manage providers, bookings, users and
                      live platform activity from one place.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/15 bg-raised/10 p-5 backdrop-blur">
                    <p className="text-xs text-mist">
                      Session
                    </p>

                    <p className="mt-1 text-sm font-semibold">
                      {admin.email}
                    </p>

                    <p className="mt-2 text-xs text-mist">
                      Last activity
                    </p>

                    <p className="mt-1 text-sm font-medium">
                      {formatDateTime(
                        admin.lastActivityAt
                      )}
                    </p>
                  </div>
                </div>
              </section>

              <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="Total Users"
                  value={accounts.length}
                  detail={`${organizers.length} organizers`}
                  icon="users"
                />

                <StatCard
                  label="Published venues"
                  value={publishedVenues.length}
                  detail={`${draftVenueCount} in drafts`}
                  icon="building"
                />

                <StatCard
                  label="Bookings"
                  value={bookings.length}
                  detail={`${liveCount} in progress now`}
                  icon="clipboard"
                />

                <StatCard
                  label="Commission due"
                  value={formatMoney(commissionSummary.due.amount)}
                  detail={`${commissionSummary.onHold} on hold, ${commissionSummary.awaiting} payment${commissionSummary.awaiting === 1 ? "" : "s"} to check`}
                  icon="tag"
                />
              </section>

              <section className="grid gap-6 xl:grid-cols-3">
                <div className="rounded-2xl border border-line bg-surface p-6 xl:col-span-2">
                  <div className="mb-5 flex items-center justify-between gap-4">
                    <h3 className="text-xl font-bold text-cream">
                      Live right now
                    </h3>

                    <button
                      type="button"
                      onClick={() => navigateToSection("live")}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-gold hover:text-gold-dim"
                    >
                      Open live board <Icon name="arrow-right" />
                    </button>
                  </div>

                  <LiveActivity bookings={bookings} events={events} lastUpdated={lastUpdated} limit={3} />
                </div>

                <div className="rounded-2xl border border-line bg-raised p-6 shadow-sm">
                  <p className="text-xs font-semibold text-fog">
                    At a glance
                  </p>

                  <div className="mt-5 space-y-3">
                    <AttentionCard
                      label="Bookings in progress"
                      count={liveCount}
                      onClick={() =>
                        navigateToSection("live")
                      }
                    />

                    <AttentionCard
                      label="Venues and vendors"
                      count={venues.length + vendors.length}
                      onClick={() =>
                        navigateToSection("listings")
                      }
                    />

                    <AttentionCard
                      label="Security alerts"
                      count={securityAlerts.length}
                      onClick={() =>
                        navigateToSection("security")
                      }
                    />
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-line bg-raised shadow-sm">
                <div className="flex items-center justify-between border-b border-line px-6 py-5">
                  <div>
                    <p className="text-xs font-semibold text-fog">
                      Activity
                    </p>

                    <h3 className="mt-1 text-xl font-bold text-cream">
                      Recent bookings
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      navigateToSection("bookings")
                    }
                    className="text-sm font-semibold text-gold"
                  >
                    View all <Icon name="arrow-right" />
                  </button>
                </div>

                {recentBookings.length === 0 ? (
                  <EmptyState
                    icon="clipboard"
                    title="No bookings yet"
                    text="Booking activity will appear here once organizers start making requests."
                  />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {recentBookings.map((booking, index) => (
                      <div
                        key={booking.id || booking.bookingId || `recent-${index}`}
                        className="flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 items-center gap-4">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold">
                            <Icon name="clipboard" />
                          </div>

                          <div className="min-w-0">
                            <p className="truncate font-semibold text-cream">
                              {booking.eventName ||
                                "Untitled event"}
                            </p>

                            <p className="mt-1 truncate text-xs text-mist">
                              {getProviderName(booking)},{" "}
                              {formatDate(
                                booking.eventDate ||
                                  booking.date
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className="text-sm font-bold text-cream">
                              {formatMoney(
                                getBookingAmount(booking)
                              )}
                            </p>

                            <p className="mt-1 text-xs text-fog">
                              {formatDateTime(
                                booking.createdAt
                              )}
                            </p>
                          </div>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusClasses(
                              booking.status
                            )}`}
                          >
                            {booking.status || "Pending"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* =========================
              APPROVALS
          ========================== */}
          {activeSection === "listings" && (
            <div className="space-y-6">
              <PageHeader
                eyebrow="View only"
                title="Venues and vendors"
                description="Everything providers have listed, including drafts. Providers publish and edit their own listings; this view cannot change them."
              />

              {/* VENUES */}
              <section className="rounded-2xl border border-line bg-raised shadow-sm">
                <div className="border-b border-line px-6 py-5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="text-lg font-bold text-cream">
                        Venues
                      </h3>

                      <p className="mt-1 text-sm text-mist">
                        Venue details and gallery photos as the
                        owner listed them.
                      </p>
                    </div>

                    <span className="w-fit rounded-full bg-paper px-3 py-1 text-xs font-bold text-mist">
                      {publishedVenues.length} published, {draftVenueCount} drafts
                    </span>
                  </div>
                </div>

                {venues.length === 0 ? (
                  <EmptyState
                    icon="building"
                    title="No venue registrations"
                    text="Venue owners will appear here after submitting their registration."
                  />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {venues.map((venue) => {
                      const images = Array.isArray(
                        venue.images
                      )
                        ? venue.images
                        : [];

                      const ownerName =
                        venue.ownerName ||
                        venue.businessName ||
                        venue.email ||
                        "Venue owner";

                      return (
                        <div
                          key={venue.id}
                          className="p-6"
                        >
                          <div className="flex flex-col gap-5 xl:flex-row">
                            <div className="flex gap-4">
                              <button
                                type="button"
                                onClick={() =>
                                  openVenueGallery(
                                    venue
                                  )
                                }
                                disabled={
                                  images.length === 0
                                }
                                className="group relative h-24 w-32 shrink-0 overflow-hidden rounded-2xl bg-surface text-left disabled:cursor-default"
                              >
                                {venue.coverImage ||
                                venue.image ||
                                venue.imageUrl ||
                                images[0] ? (
                                  <>
                                    <img
                                      src={
                                        venue.coverImage ||
                                        venue.image ||
                                        venue.imageUrl ||
                                        images[0]
                                      }
                                      alt={getVenueName(
                                        venue
                                      )}
                                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                    />

                                    {images.length >
                                      0 && (
                                      <span className="absolute inset-x-2 bottom-2 rounded-lg bg-paper/70 px-2 py-1 text-center text-[10px] font-bold text-cream backdrop-blur">
                                        View gallery,{" "}
                                        {images.length}
                                      </span>
                                    )}
                                  </>
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center text-2xl text-fog">
                                    <Icon name="building" />
                                  </div>
                                )}
                              </button>

                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h4 className="font-bold text-cream">
                                    {getVenueName(
                                      venue
                                    )}
                                  </h4>

                                  <span
                                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                                      isPublished(venue)
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-paper text-mist"
                                    }`}
                                  >
                                    {visibilityLabel(venue)}
                                  </span>
                                </div>

                                <p className="mt-1 text-sm text-mist">
                                  {venue.venueType ||
                                    "Event venue"}{" "}
                                 ,{" "}
                                  {venue.location ||
                                    "Location not provided"}
                                </p>

                                <p className="mt-2 text-xs text-fog">
                                  Submitted{" "}
                                  {formatDate(
                                    venue.createdAt
                                  )}
                                </p>
                              </div>
                            </div>

                            <div className="grid flex-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                              <InfoItem
                                label="Owner"
                                value={ownerName}
                              />

                              <InfoItem
                                label="Capacity"
                                value={
                                  venue.capacity
                                    ? `${Number(
                                        venue.capacity
                                      ).toLocaleString()} guests`
                                    : "Not set"
                                }
                              />

                              <InfoItem
                                label="Starting price"
                                value={
                                  venue.price
                                    ? formatMoney(
                                        venue.price
                                      )
                                    : "Not set"
                                }
                              />

                              <InfoItem
                                label="Gallery"
                                value={`${images.length} photo${
                                  images.length === 1
                                    ? ""
                                    : "s"
                                }`}
                              />
                            </div>
                          </div>

                          <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <p className="text-xs text-fog">
                                Contact
                              </p>

                              <p className="mt-1 text-sm font-medium text-mist">
                                {venue.email ||
                                  venue.ownerEmail ||
                                  "No email"}
                                {venue.phone
                                  ? `, ${venue.phone}`
                                  : ""}
                              </p>
                            </div>


                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* VENDORS */}
              <section className="rounded-2xl border border-line bg-raised shadow-sm">
                <div className="border-b border-line px-6 py-5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="text-lg font-bold text-cream">
                        Vendors
                      </h3>

                      <p className="mt-1 text-sm text-mist">
                        Vendor profiles and portfolio photos as
                        the vendor listed them.
                      </p>
                    </div>

                    <span className="w-fit rounded-full bg-paper px-3 py-1 text-xs font-bold text-mist">
                      {vendors.length} vendors
                    </span>
                  </div>
                </div>

                {vendors.length === 0 ? (
                  <EmptyState
                    icon="users"
                    title="No vendor registrations"
                    text="Vendor accounts will appear here after registration."
                  />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {vendors.map((vendor) => {
                      const vendorImages =
                        getVendorImages(vendor);

                      const vendorName =
                        getAccountName(vendor);

                      const isPublic =
                        isVendorAccountPublic(vendor);

                      return (
                        <div
                          key={vendor.id}
                          className="p-6"
                        >
                          <div className="flex flex-col gap-6 xl:flex-row">
                            {/* Vendor identity */}
                            <div className="flex min-w-0 flex-1 items-start gap-4">
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold/10 font-bold text-gold">
                                {(
                                  vendor.firstName ||
                                  vendor.businessName ||
                                  vendor.email ||
                                  "V"
                                )
                                  .charAt(0)
                                  .toUpperCase()}
                              </div>

                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h4 className="font-bold text-cream">
                                    {vendorName}
                                  </h4>

                                  <span
                                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                                      isVendorAccountPublic(vendor)
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-paper text-mist"
                                    }`}
                                  >
                                    {isVendorAccountPublic(vendor) ? "Public" : "Hidden"}
                                  </span>
                                </div>

                                <p className="mt-1 text-sm text-mist">
                                  {vendor.email ||
                                    "No email"}
                                </p>

                                {vendor.phone && (
                                  <p className="mt-1 text-sm text-mist">
                                    {vendor.phone}
                                  </p>
                                )}

                                {vendor.businessName &&
                                  vendor.businessName !==
                                    vendorName && (
                                    <p className="mt-2 text-xs text-fog">
                                      Business:{" "}
                                      <span className="font-medium text-mist">
                                        {
                                          vendor.businessName
                                        }
                                      </span>
                                    </p>
                                  )}

                                <p className="mt-2 text-xs text-fog">
                                  Registered{" "}
                                  {formatDate(
                                    vendor.createdAt
                                  )}
                                </p>
                              </div>
                            </div>

                            {/* Vendor gallery */}
                            <div className="w-full xl:max-w-[500px]">
                              <div className="mb-3 flex items-center justify-between gap-3">
                                <div>
                                  <p className="text-xs font-bold text-fog">
                                    Portfolio
                                  </p>

                                  <p className="mt-1 text-xs text-mist">
                                    {vendorImages.length} photo
                                    {vendorImages.length ===
                                    1
                                      ? ""
                                      : "s"}{" "}
                                    uploaded
                                  </p>
                                </div>

                                {vendorImages.length >
                                  0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openVendorGallery(
                                        vendor
                                      )
                                    }
                                    className="rounded-xl border border-line bg-raised px-3 py-2 text-xs font-bold text-gold transition hover:border-gold/30 hover:bg-gold/10"
                                  >
                                    View all
                                  </button>
                                )}
                              </div>

                              {vendorImages.length ===
                              0 ? (
                                <div className="flex min-h-[110px] items-center justify-center rounded-2xl border border-dashed border-line bg-surface px-5 text-center">
                                  <div>
                                    <div className="text-2xl text-fog">
                                      <Icon name="image" />
                                    </div>

                                    <p className="mt-2 text-xs font-semibold text-mist">
                                      No portfolio photos
                                    </p>

                                    <p className="mt-1 text-[11px] text-fog">
                                      This vendor has not uploaded
                                      photos.
                                    </p>
                                  </div>
                                </div>
                              ) : (
                                <div className="grid grid-cols-4 gap-2">
                                  {vendorImages
                                    .slice(0, 4)
                                    .map(
                                      (
                                        image,
                                        index
                                      ) => {
                                        const src =
                                          getImageSource(
                                            image
                                          );

                                        return (
                                          <button
                                            type="button"
                                            key={`${vendor.id}-image-${index}`}
                                            onClick={() => {
                                              setSelectedVendor(
                                                vendor
                                              );
                                              setSelectedVendorImageIndex(
                                                index
                                              );
                                            }}
                                            className="group relative aspect-square overflow-hidden rounded-xl bg-surface"
                                          >
                                            {src ? (
                                              <img
                                                src={src}
                                                alt={`${vendorName} portfolio ${
                                                  index +
                                                  1
                                                }`}
                                                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                              />
                                            ) : (
                                              <div className="flex h-full w-full items-center justify-center text-xs text-fog">
                                                Image
                                              </div>
                                            )}

                                            {index ===
                                              3 &&
                                              vendorImages.length >
                                                4 && (
                                                <div className="absolute inset-0 flex items-center justify-center bg-paper/60">
                                                  <span className="text-sm font-bold text-cream">
                                                    +
                                                    {vendorImages.length -
                                                      4}
                                                  </span>
                                                </div>
                                              )}

                                            <div className="absolute inset-0 bg-paper/0 transition group-hover:bg-paper/20" />
                                          </button>
                                        );
                                      }
                                    )}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Vendor review information */}
                          <div className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-2 lg:grid-cols-4">
                            <InfoItem
                              label="Account type"
                              value="Service provider"
                            />

                            <InfoItem
                              label="Gallery"
                              value={`${vendorImages.length} photo${
                                vendorImages.length ===
                                1
                                  ? ""
                                  : "s"
                              }`}
                            />

                            <InfoItem
                              label="Registration"
                              value={formatDate(
                                vendor.createdAt
                              )}
                            />

                            <InfoItem
                              label="Profile"
                              value={isPublic ? "Public" : "Hidden"}
                            />
                          </div>

                          {/* Vendor actions */}
                          <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <p className="text-xs text-fog">
                                View only
                              </p>

                              <p className="mt-1 text-sm text-mist">
                                The vendor manages their own profile
                                and decides which services to publish.
                              </p>
                            </div>

                            <div className="flex flex-wrap gap-2">
                              {vendorImages.length >
                                0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openVendorGallery(
                                      vendor
                                    )
                                  }
                                  className="rounded-xl border border-line bg-raised px-4 py-2.5 text-xs font-bold text-mist transition hover:border-gold/30 hover:bg-gold/10 hover:text-gold-dim"
                                >
                                  View photos
                                </button>
                              )}

                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* =========================
              LIVE BOOKINGS & EVENTS
          ========================== */}
          {activeSection === "live" && (
            <div className="space-y-6">
              <PageHeader
                eyebrow="Live"
                title="Live bookings & events"
                description="Every booking still in progress and every organizer event from today onwards. Refreshes automatically every few seconds."
              />

              <LiveActivity bookings={bookings} events={events} lastUpdated={lastUpdated} />
            </div>
          )}

          {/* =========================
              BOOKINGS
          ========================== */}
          {activeSection === "bookings" && (
            <div className="space-y-6">
              <PageHeader
                eyebrow="Marketplace activity"
                title="Bookings"
                description="Monitor organizer requests, provider agreements and booking status across EventFlow."
              />

              <section className="grid gap-4 sm:grid-cols-2">
                <StatCard
                  label="Commission owed"
                  value={formatMoney(commissionSummary.due.amount)}
                  detail={`Past months not yet confirmed. ${formatMoney(commissionSummary.open.amount)} building up this month`}
                  icon="tag"
                />

                <StatCard
                  label="Commission received"
                  value={formatMoney(commissionSummary.settled.amount)}
                  detail="Payments you have confirmed"
                  icon="check"
                />
              </section>

              <section className="overflow-hidden rounded-2xl border border-line bg-raised shadow-sm">
                {bookings.length === 0 ? (
                  <EmptyState
                    icon="clipboard"
                    title="No bookings"
                    text="Booking requests will appear here as organizers use the marketplace."
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[1000px]">
                      <thead>
                        <tr className="border-b border-line bg-surface/70 text-left text-xs font-bold text-fog">
                          <th className="px-6 py-4">
                            Event
                          </th>

                          <th className="px-6 py-4">
                            Organizer
                          </th>

                          <th className="px-6 py-4">
                            Provider
                          </th>

                          <th className="px-6 py-4">
                            Event date
                          </th>

                          <th className="px-6 py-4">
                            Value
                          </th>

                          <th className="px-6 py-4">
                            Status
                          </th>

                          <th className="px-6 py-4">
                            Commission
                          </th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-100">
                        {bookings.map((booking, index) => (
                          <tr
                            key={booking.id || booking.bookingId || `row-${index}`}
                            className="transition hover:bg-surface"
                          >
                            <td className="px-6 py-5">
                              <p className="font-semibold text-cream">
                                {booking.eventName ||
                                  "Untitled event"}
                              </p>

                              <p className="mt-1 text-xs text-fog">
                                {booking.eventType ||
                                  "Event"}
                              </p>
                            </td>

                            <td className="px-6 py-5">
                              <p className="text-sm font-medium text-mist">
                                {booking.organizerName ||
                                  booking.organizerEmail ||
                                  "Organizer"}
                              </p>

                              {booking.organizerEmail && (
                                <p className="mt-1 text-xs text-fog">
                                  {
                                    booking.organizerEmail
                                  }
                                </p>
                              )}
                            </td>

                            <td className="px-6 py-5 text-sm text-mist">
                              {getProviderName(booking)}
                            </td>

                            <td className="px-6 py-5 text-sm text-mist">
                              {formatDate(
                                booking.eventDate ||
                                  booking.date
                              )}
                            </td>

                            <td className="px-6 py-5">
                              <p className="text-sm font-bold text-cream">
                                {formatMoney(
                                  getBookingAmount(
                                    booking
                                  )
                                )}
                              </p>

                            </td>

                            <td className="px-6 py-5">
                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-bold ${getStatusClasses(
                                  booking.status
                                )}`}
                              >
                                {booking.status ||
                                  "Pending"}
                              </span>
                            </td>

                            <td className="px-6 py-5">
                              {getCommission(booking) ? (
                                <CommissionStatus booking={booking} compact />
                              ) : (
                                <span className="text-xs text-fog">
                                  Not locked yet
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* =========================
              USERS
          ========================== */}
          {activeSection === "users" && (
            <div className="space-y-6">
              <PageHeader
                eyebrow="Platform accounts"
                title="Users"
                description="View the different account types registered across the EventFlow marketplace."
              />

              <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="All users"
                  value={accounts.length}
                  detail="Registered accounts"
                  icon="users"
                />

                <StatCard
                  label="Organizers"
                  value={organizers.length}
                  detail="Event organizers"
                  icon="camera"
                />

                <StatCard
                  label="Vendors"
                  value={vendors.length}
                  detail="Service providers"
                  icon="tag"
                />

                <StatCard
                  label="Venue owners"
                  value={venueOwners.length}
                  detail="Venue providers"
                  icon="building"
                />
              </section>

              <section className="overflow-hidden rounded-2xl border border-line bg-raised shadow-sm">
                {accounts.length === 0 ? (
                  <EmptyState
                    icon="users"
                    title="No users registered"
                    text="New EventFlow accounts will appear here."
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[900px]">
                      <thead>
                        <tr className="border-b border-line bg-surface/70 text-left text-xs font-bold text-fog">
                          <th className="px-6 py-4">
                            Account
                          </th>

                          <th className="px-6 py-4">
                            Email
                          </th>

                          <th className="px-6 py-4">
                            Role
                          </th>

                          <th className="px-6 py-4">
                            Status
                          </th>

                          <th className="px-6 py-4">
                            Registered
                          </th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-100">
                        {accounts.map((account) => (
                          <tr
                            key={account.id}
                            className="transition hover:bg-surface"
                          >
                            <td className="px-6 py-5">
                              <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-sm font-bold text-mist">
                                  {getAccountName(
                                    account
                                  )
                                    .charAt(0)
                                    .toUpperCase()}
                                </div>

                                <div>
                                  <p className="font-semibold text-cream">
                                    {getAccountName(
                                      account
                                    )}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="px-6 py-5 text-sm text-mist">
                              {account.email || "Not set"}
                            </td>

                            <td className="px-6 py-5">
                              <span className="rounded-full bg-surface px-3 py-1 text-xs font-bold text-mist">
                                {account.accountType ||
                                  "Unknown"}
                              </span>
                            </td>

                            <td className="px-6 py-5">
                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-bold ${getStatusClasses(
                                  account.status ||
                                    "active"
                                )}`}
                              >
                                {account.status ||
                                  "Active"}
                              </span>
                            </td>

                            <td className="px-6 py-5 text-sm text-mist">
                              {formatDate(
                                account.createdAt
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {activeSection === "blacklist" && (
            <div className="space-y-6">
              <PageHeader
                eyebrow="Whole site"
                title="Blacklist"
                description="Block someone from signing in or signing up again. You can lift it at any time."
              />
              <SharedNotice shared={shared} />
              {shared.status !== "loading" && <BlacklistManager accounts={accounts} shared={shared.status === "ready"} />}
            </div>
          )}

          {activeSection === "theme" && (
            <div className="space-y-6">
              <PageHeader
                eyebrow="Whole site"
                title="Festival theme"
                description="Dress the whole site for a holiday or festival, with a greeting on every page."
              />
              <SharedNotice shared={shared} />
              {shared.status !== "loading" && <ThemeManager shared={shared.status === "ready"} />}
            </div>
          )}

          {/* =========================
              COMMISSION
          ========================== */}
          {activeSection === "commission" && (
            <div className="space-y-6">
              <PageHeader
                eyebrow="Monthly billing"
                title="Commission"
                description="Check payment references and see who owes what. An overdue account stays on hold until you confirm its payment."
              />
              <CommissionAdmin adminEmail={admin?.email} />
            </div>
          )}

          {/* =========================
              SETTINGS
          ========================== */}
          {activeSection === "settings" && (
            <div className="space-y-6">
              <PageHeader
                eyebrow="Whole site"
                title="Settings"
                description="What you save here applies to every account and page on EventFlow."
              />
              <AdminSettings />
            </div>
          )}

          {/* =========================
              SECURITY
          ========================== */}
          {activeSection === "security" && (
            <div className="space-y-6">
              <PageHeader
                eyebrow="Platform protection"
                title="Security & Audit"
                description="Review administrative activity and important platform events."
              />

              <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="Admin session"
                  value="Active"
                  detail={admin.email}
                  icon="dot"
                />

                <StatCard
                  label="Audit records"
                  value={securityLogs.length}
                  detail="Recorded events"
                  icon="settings"
                />

                <StatCard
                  label="High priority"
                  value={securityAlerts.length}
                  detail="Requires attention"
                  icon="alert"
                />

                <StatCard
                  label="Session expiry"
                  value={
                    admin.sessionExpiresAt
                      ? formatDate(
                          admin.sessionExpiresAt
                        )
                      : "Not set"
                  }
                  detail="Current admin session"
                  icon="clock"
                />
              </section>

              <section className="overflow-hidden rounded-2xl border border-line bg-raised shadow-sm">
                <div className="border-b border-line px-6 py-5">
                  <h3 className="text-lg font-bold text-cream">
                    Audit log
                  </h3>

                  <p className="mt-1 text-sm text-mist">
                    Administrative actions and important system
                    events.
                  </p>
                </div>

                {securityLogs.length === 0 ? (
                  <EmptyState
                    icon="settings"
                    title="No audit records"
                    text="Security and administrative activity will appear here."
                  />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {securityLogs.map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-start sm:justify-between"
                      >
                        <div className="flex gap-4">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                              log.severity ===
                                "critical" ||
                              log.severity === "high"
                                ? "bg-rose/10 text-rose"
                                : "bg-surface text-mist"
                            }`}
                          >
                            {log.severity ===
                              "critical" ||
                            log.severity === "high"
                              ? "!"
                              : <Icon name="check" />}
                          </div>

                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold text-cream">
                                {log.type ||
                                  "System event"}
                              </p>

                              <span
                                className={`rounded-full px-2 py-0.5 text-xs font-bold ${getStatusClasses(
                                  log.severity
                                )}`}
                              >
                                {log.severity ||
                                  "info"}
                              </span>
                            </div>

                            <p className="mt-1 text-sm leading-6 text-mist">
                              {log.description}
                            </p>

                            <p className="mt-2 text-[10px] text-fog">
                              {log.adminEmail || "System"},{" "}
                              {formatDateTime(
                                log.createdAt
                              )}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-amber/20 bg-amber/10 p-6">
                <div className="flex gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber/15 text-amber">
                    !
                  </div>

                  <div>
                    <h3 className="font-bold text-amber-900">
                      Development security notice
                    </h3>

                    <p className="mt-1 max-w-3xl text-sm leading-6 text-amber-800">
                      EventFlow currently stores authentication,
                      account, booking and administrative data in
                      browser localStorage. This is suitable for
                      the current prototype, but production
                      deployment should move authentication,
                      authorization, provider approval and
                      financial records to a secure backend with
                      server-side access controls.
                    </p>
                  </div>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function VendorGalleryModal({
  vendor,
  images,
  currentIndex,
  onClose,
  onNext,
  onPrevious,
  onSelect,
}) {
  const currentImage = getImageSource(
    images[currentIndex]
  );

  const vendorName = getAccountName(vendor);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-paper/90 p-4 backdrop-blur-xl">
      <div className="flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-paper shadow-lg">
        <div className="flex items-center justify-between border-b border-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-gold">
              Vendor portfolio review
            </p>

            <h3 className="mt-1 truncate text-lg font-bold text-cream">
              {vendorName}
            </h3>

            <p className="mt-1 text-xs text-fog">
              Photo {currentIndex + 1} of {images.length}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-raised/5 text-lg text-cream transition hover:bg-raised/10"
          >
            <Icon name="x" />
          </button>
        </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center bg-paper p-4 sm:p-8">
          {currentImage ? (
            <img
              src={currentImage}
              alt={`${vendorName} portfolio`}
              className="max-h-[65vh] max-w-full rounded-2xl object-contain shadow-lg"
            />
          ) : (
            <div className="text-sm text-fog">
              Image could not be displayed.
            </div>
          )}

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={onPrevious}
                aria-label="Previous photo"
                className="absolute left-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-paper/70 text-xl text-cream shadow-lg backdrop-blur transition hover:bg-raised"
              >
                <Icon name="chevron-left" />
              </button>

              <button
                type="button"
                onClick={onNext}
                aria-label="Next photo"
                className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-paper/70 text-xl text-cream shadow-lg backdrop-blur transition hover:bg-raised"
              >
                <Icon name="chevron-right" />
              </button>
            </>
          )}
        </div>

        <div className="border-t border-line bg-paper px-4 py-4 sm:px-6">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {images.map((image, index) => {
              const src = getImageSource(image);

              return (
                <button
                  type="button"
                  key={`gallery-${index}`}
                  onClick={() => onSelect(index)}
                  className={`h-16 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                    index === currentIndex
                      ? "border-gold/50"
                      : "border-transparent opacity-60 hover:opacity-100"
                  }`}
                >
                  {src ? (
                    <img
                      src={src}
                      alt={`Portfolio ${index + 1}`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-raised text-xs text-fog">
                      Image
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function VenueGalleryModal({
  venue,
  images,
  currentIndex,
  onClose,
  onNext,
  onPrevious,
  onSelect,
}) {
  const currentImage = getImageSource(
    images[currentIndex]
  );

  const venueName = getVenueName(venue);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-paper/90 p-4 backdrop-blur-xl">
      <div className="flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-paper shadow-lg">
        <div className="flex items-center justify-between border-b border-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-gold">
              Venue gallery review
            </p>

            <h3 className="mt-1 truncate text-lg font-bold text-cream">
              {venueName}
            </h3>

            <p className="mt-1 text-xs text-fog">
              Photo {currentIndex + 1} of {images.length}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-raised/5 text-lg text-cream transition hover:bg-raised/10"
          >
            <Icon name="x" />
          </button>
        </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center bg-paper p-4 sm:p-8">
          {currentImage ? (
            <img
              src={currentImage}
              alt={`${venueName} gallery`}
              className="max-h-[65vh] max-w-full rounded-2xl object-contain shadow-lg"
            />
          ) : (
            <div className="text-sm text-fog">
              Image could not be displayed.
            </div>
          )}

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={onPrevious}
                aria-label="Previous photo"
                className="absolute left-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-paper/70 text-xl text-cream shadow-lg backdrop-blur transition hover:bg-raised"
              >
                <Icon name="chevron-left" />
              </button>

              <button
                type="button"
                onClick={onNext}
                aria-label="Next photo"
                className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-paper/70 text-xl text-cream shadow-lg backdrop-blur transition hover:bg-raised"
              >
                <Icon name="chevron-right" />
              </button>
            </>
          )}
        </div>

        <div className="border-t border-line bg-paper px-4 py-4 sm:px-6">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {images.map((image, index) => {
              const src = getImageSource(image);

              return (
                <button
                  type="button"
                  key={`venue-gallery-${index}`}
                  onClick={() => onSelect(index)}
                  className={`h-16 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                    index === currentIndex
                      ? "border-gold/50"
                      : "border-transparent opacity-60 hover:opacity-100"
                  }`}
                >
                  {src ? (
                    <img
                      src={src}
                      alt={`Venue photo ${index + 1}`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-raised text-[10px] text-fog">
                      Image
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function PageHeader({ eyebrow, title, description }) {
  return (
    <section>
      <p className="text-xs font-bold text-gold">
        {eyebrow}
      </p>

      <h2 className="mt-2 text-3xl font-bold tracking-tight text-cream">
        {title}
      </h2>

      <p className="mt-2 max-w-3xl text-sm leading-6 text-mist sm:text-base">
        {description}
      </p>
    </section>
  );
}

function StatCard({ label, value, detail, icon }) {
  return (
    <div className="rounded-2xl border border-line bg-raised p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-fog">
            {label}
          </p>

          <p className="mt-3 text-2xl font-bold tracking-tight text-cream">
            {value}
          </p>

          <p className="mt-1 truncate text-xs text-fog">
            {detail}
          </p>
        </div>

        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold/10 font-bold text-gold">
          <Icon name={icon} />
        </div>
      </div>
    </div>
  );
}

function AttentionCard({ label, count, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-left transition hover:border-gold/30 hover:bg-gold/10"
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-raised text-sm font-bold text-gold shadow-sm">
        {count}
      </div>

      <span className="flex-1 text-sm font-semibold text-mist">
        {label}
      </span>

      <span className="text-fog"><Icon name="arrow-right" /></span>
    </button>
  );
}

function InfoItem({ label, value }) {
  return (
    <div>
      <p className="text-xs font-bold text-fog">
        {label}
      </p>

      <p className="mt-1 truncate text-sm font-semibold text-mist">
        {value}
      </p>
    </div>
  );
}

function EmptyState({ icon, title, text }) {
  return (
    <div className="px-6 py-8 sm:py-14 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-surface text-xl text-fog">
        <Icon name={icon} />
      </div>

      <h3 className="mt-4 font-bold text-cream">
        {title}
      </h3>

      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-mist">
        {text}
      </p>
    </div>
  );
}
