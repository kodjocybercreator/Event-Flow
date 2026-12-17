import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { sendExternalNotification, withDelivery } from "../lib/notifications";
import { Icon } from "../components/ui/Icon";

const BOOKINGS_KEY = "eventflowBookings";
const QUOTATIONS_KEY = "eventflowQuotations";
const EVENTS_KEY = "eventflowEvents";
const SAVED_ITEMS_PREFIX = "eventflowSavedItems_";

/* =====================================================
   STORAGE
===================================================== */

function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem("eventflowUser") || "null");
  } catch {
    return null;
  }
}

function getArray(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function saveArray(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getBookings() {
  return getArray(BOOKINGS_KEY);
}

function saveBookings(bookings) {
  localStorage.setItem(BOOKINGS_KEY, JSON.stringify(bookings));

  window.dispatchEvent(new Event("eventflow-bookings-updated"));
  window.dispatchEvent(new Event("eventflow-booking-updated"));
}

function getQuotations() {
  return getArray(QUOTATIONS_KEY);
}

function saveQuotations(quotations) {
  localStorage.setItem(
    QUOTATIONS_KEY,
    JSON.stringify(quotations)
  );

  window.dispatchEvent(
    new Event("eventflow-quotations-updated")
  );
}

/* =====================================================
   ORGANIZER NOTIFICATIONS
===================================================== */

function getOrganizerNotifications(email) {
  if (!email) return [];
  return getArray(`eventflowOrganizerNotifications_${String(email).toLowerCase()}`);
}

function saveOrganizerNotifications(email, notifications) {
  if (!email) return;
  localStorage.setItem(
    `eventflowOrganizerNotifications_${String(email).toLowerCase()}`,
    JSON.stringify(
      notifications.map((item) =>
        item && !Array.isArray(item.channels) ? withDelivery(item) : item
      )
    )
  );
  window.dispatchEvent(new Event("eventflow-notifications-updated"));
}

/* =====================================================
   GENERAL HELPERS
===================================================== */

function itemId(item) {
  return String(item?.id ?? item?._id ?? "");
}

function money(value) {
  const amount = Number(value) || 0;

  return amount.toLocaleString("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function getOrganizerEmail(user) {
  return String(user?.email || "").toLowerCase();
}

function getOrganizerId(user) {
  return String(user?.id ?? user?._id ?? "");
}

function getBookingStatus(booking) {
  // Different dashboards may update different status fields.
  // Prefer the most meaningful negotiation state instead of allowing
  // a stale "pending" value to hide a quotation or counter offer.
  const statuses = [
    booking?.status,
    booking?.negotiationStatus,
    booking?.quotationStatus,
  ]
    .map((value) => String(value || "").trim().toLowerCase())
    .filter(Boolean);

  const priority = [
    "accepted",
    "rejected",
    "declined",
    "cancelled",
    "canceled",
    "organizer_counter",
    "counter_sent",
    "vendor_counter",
    "vendor_countered",
    "venue_counter",
    "venue_countered",
    "quotation_sent",
    "quotation_received",
    "quoted",
    "vendor_quotation",
    "venue_quotation",
    "sent",
  ];

  for (const candidate of priority) {
    if (statuses.includes(candidate)) return candidate;
  }

  return statuses[0] || "pending";
}

function isFinalStatus(status) {
  return [
    "accepted",
    "rejected",
    "declined",
    "cancelled",
    "canceled",
  ].includes(status);
}

function isForOrganizer(booking, user) {
  const organizerEmail = getOrganizerEmail(user);
  const organizerId = getOrganizerId(user);

  const bookingEmail = String(
    booking?.organizerEmail || ""
  ).toLowerCase();

  const bookingOrganizerId = String(
    booking?.organizerId ??
      booking?.organizerID ??
      ""
  );

  return Boolean(
    (organizerEmail &&
      bookingEmail &&
      organizerEmail === bookingEmail) ||
      (organizerId &&
        bookingOrganizerId &&
        organizerId === bookingOrganizerId)
  );
}

/* =====================================================
   PROVIDER HELPERS
===================================================== */

function getProviderType(booking) {
  const explicitType = String(
    booking?.providerType ||
      booking?.bookingType ||
      booking?.providerCategory ||
      ""
  ).toLowerCase();

  if (
    explicitType.includes("venue") ||
    explicitType.includes("location") ||
    explicitType.includes("hall")
  ) {
    return "venue";
  }

  if (
    explicitType.includes("vendor") ||
    explicitType.includes("service")
  ) {
    return "vendor";
  }

  const category = String(
    booking?.serviceCategory ||
      booking?.category ||
      ""
  ).toLowerCase();

  if (
    category.includes("venue") ||
    category.includes("location") ||
    category.includes("hall")
  ) {
    return "venue";
  }

  return "vendor";
}

function getProviderLabel(booking) {
  return getProviderType(booking) === "venue"
    ? "Venue"
    : "Vendor";
}

function getProviderName(booking) {
  if (getProviderType(booking) === "venue") {
    return (
      booking?.venueName ||
      booking?.providerName ||
      booking?.vendorName ||
      "Venue Provider"
    );
  }

  return (
    booking?.vendorName ||
    booking?.providerName ||
    "Service Provider"
  );
}

function getProviderEmail(booking) {
  return String(
    booking?.vendorEmail ||
      booking?.providerEmail ||
      booking?.venueEmail ||
      ""
  ).toLowerCase();
}

/* =====================================================
   PRICE HELPERS
===================================================== */

function getOriginalPrice(booking) {
  return (
    Number(
      booking?.originalPrice ??
        booking?.servicePrice ??
        booking?.price ??
        booking?.amount ??
        0
    ) || 0
  );
}

/*
  IMPORTANT:
  VendorBookings saves quotations using several field
  names for compatibility. We read all of them here.
*/

function getVendorQuotationPrice(booking) {
  return (
    Number(
      booking?.vendorQuotationPrice ??
        booking?.quotationPrice ??
        booking?.quotedPrice ??
        booking?.quotedAmount ??
        booking?.quoteAmount ??
        booking?.vendorQuote ??
        booking?.providerQuote ??
        booking?.providerQuotationPrice ??
        booking?.vendorFinalPrice ??
        0
    ) || 0
  );
}

function getVendorCounterPrice(booking) {
  return (
    Number(
      booking?.vendorCounterPrice ??
        booking?.providerCounterPrice ??
        booking?.vendorCounterOffer ??
        booking?.counterOfferPrice ??
        0
    ) || 0
  );
}

function getVenueQuotationPrice(booking) {
  return (
    Number(
      booking?.venueQuotationPrice ??
        booking?.venueQuote ??
        booking?.quotationPrice ??
        booking?.quotedPrice ??
        booking?.quotedAmount ??
        booking?.quoteAmount ??
        booking?.providerQuote ??
        booking?.providerQuotationPrice ??
        booking?.venueFinalPrice ??
        0
    ) || 0
  );
}

function getVenueCounterPrice(booking) {
  return (
    Number(
      booking?.venueCounterPrice ??
        booking?.venueCounterOffer ??
        booking?.providerCounterPrice ??
        0
    ) || 0
  );
}

function getOrganizerCounterPrice(booking) {
  return (
    Number(
      booking?.organizerCounterPrice ??
        booking?.counterOfferPrice ??
        booking?.counterOffer ??
        booking?.counterPrice ??
        0
    ) || 0
  );
}

function getAgreedPrice(booking) {
  return (
    Number(
      booking?.agreedPrice ??
        booking?.finalPrice ??
        booking?.acceptedPrice ??
        0
    ) || 0
  );
}

function getProviderQuotationPrice(booking) {
  if (getProviderType(booking) === "venue") {
    return getVenueQuotationPrice(booking);
  }

  return getVendorQuotationPrice(booking);
}

function hasProviderQuotation(booking) {
  const status = getBookingStatus(booking);
  const quotation = getProviderQuotationPrice(booking);

  // The quote amount is the reliable signal. Some older records keep
  // status as "pending" even after the provider has submitted a price.
  return (
    quotation > 0 &&
    !isFinalStatus(status) &&
    !["organizer_counter", "counter_sent", "vendor_counter", "vendor_countered", "venue_counter", "venue_countered"].includes(status)
  );
}

function getCurrentNegotiationPrice(booking) {
  const status = getBookingStatus(booking);

  if (status === "accepted") {
    return getAgreedPrice(booking);
  }

  if (
    status === "organizer_counter" ||
    status === "counter_sent"
  ) {
    return getOrganizerCounterPrice(booking);
  }

  if (
    status === "vendor_counter" ||
    status === "vendor_countered"
  ) {
    return getVendorCounterPrice(booking);
  }

  if (
    status === "venue_counter" ||
    status === "venue_countered"
  ) {
    return getVenueCounterPrice(booking);
  }

  const quotation =
    getProviderQuotationPrice(booking);

  if (quotation > 0) {
    return quotation;
  }

  return getOriginalPrice(booking);
}

/* =====================================================
   STATUS
===================================================== */

function getStatusText(status, providerType = "vendor") {
  const provider =
    providerType === "venue"
      ? "venue"
      : "provider";

  const labels = {
    pending: `Waiting for ${provider}`,

    quotation_sent: "Quotation received",
    quotation_received: "Quotation received",
    quoted: "Quotation received",
    sent: "Quotation received",

    vendor_counter: "New quotation received",
    vendor_countered: "New quotation received",

    venue_counter: "New venue price received",
    venue_countered: "New venue price received",

    organizer_counter:
      `Counter offer sent to ${provider}`,

    counter_sent:
      `Counter offer sent to ${provider}`,

    quotation_rejected:
      "Quotation rejected",

    accepted:
      "Agreement reached",

    rejected:
      "Booking rejected",

    declined:
      "Declined",

    cancelled:
      "Cancelled",

    canceled:
      "Cancelled",
  };

  return labels[status] || "Booking";
}

function getStatusClasses(status) {
  const styles = {
    pending:
      "border-amber/20 bg-amber/10 text-amber",

    quotation_sent:
      "border-gold/30 bg-gold/10 text-gold",

    quotation_received:
      "border-gold/30 bg-gold/10 text-gold",

    quoted:
      "border-gold/30 bg-gold/10 text-gold",

    sent:
      "border-gold/30 bg-gold/10 text-gold",

    vendor_counter:
      "border-blue-200 bg-gold/10 text-gold",

    vendor_countered:
      "border-blue-200 bg-gold/10 text-gold",

    venue_counter:
      "border-blue-200 bg-gold/10 text-gold",

    venue_countered:
      "border-blue-200 bg-gold/10 text-gold",

    organizer_counter:
      "border-gold/30 bg-gold/10 text-gold",

    counter_sent:
      "border-gold/30 bg-gold/10 text-gold",

    quotation_rejected:
      "border-rose/20 bg-rose/10 text-rose",

    accepted:
      "border-emerald-200 bg-emerald-50 text-emerald-700",

    rejected:
      "border-rose/20 bg-rose/10 text-rose",

    declined:
      "border-rose/20 bg-rose/10 text-rose",

    cancelled:
      "border-line bg-surface text-mist",

    canceled:
      "border-line bg-surface text-mist",
  };

  return (
    styles[status] ||
    "border-line bg-surface text-mist"
  );
}

/* =====================================================
   MAIN DASHBOARD
===================================================== */

export default function OrganizerDashboard() {
  const navigate = useNavigate();

  const [user, setUser] =
    useState(getCurrentUser);

  const [events, setEvents] =
    useState([]);

  const [bookings, setBookings] =
    useState([]);

  const [quotations, setQuotations] =
    useState([]);

  const [savedItems, setSavedItems] =
    useState([]);

  const [notifications, setNotifications] =
    useState([]);

  const [showAllNotifications, setShowAllNotifications] =
    useState(false);

  const [selectedNotification, setSelectedNotification] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  /* ===================================================
     AUTH
  =================================================== */

  useEffect(() => {
    const currentUser =
      getCurrentUser();

    if (!currentUser) {
      navigate("/login", {
        replace: true,
      });
      return;
    }

    if (
      currentUser.accountType &&
      currentUser.accountType !==
        "organizer"
    ) {
      navigate("/discover", {
        replace: true,
      });
      return;
    }

    setUser(currentUser);
    setLoading(false);
  }, [navigate]);

  /* ===================================================
     LOAD DATA
  =================================================== */

  useEffect(() => {
    if (!user) return;

    const organizerEmail =
      getOrganizerEmail(user);

    const loadData = () => {
      setEvents(
        getArray(EVENTS_KEY)
      );

      setBookings(
        getBookings()
      );

      setQuotations(
        getQuotations()
      );

      if (organizerEmail) {
        setSavedItems(
          getArray(
            `${SAVED_ITEMS_PREFIX}${organizerEmail}`
          )
        );
        setNotifications(
          getOrganizerNotifications(organizerEmail)
        );
      } else {
        setSavedItems([]);
        setNotifications([]);
      }
    };

    loadData();

    const listeners = [
      "eventflow-bookings-updated",
      "eventflow-booking-updated",
      "eventflow-quotations-updated",
      "eventflow-events-updated",
      "eventflow-saved-items-updated",
      "eventflow-notifications-updated",
      "storage",
    ];

    listeners.forEach((eventName) => {
      window.addEventListener(
        eventName,
        loadData
      );
    });

    return () => {
      listeners.forEach((eventName) => {
        window.removeEventListener(
          eventName,
          loadData
        );
      });
    };
  }, [user]);

  /* ===================================================
     EVENTS
  =================================================== */

  const organizerEvents =
    useMemo(() => {
      if (!user) return [];

      const email =
        getOrganizerEmail(user);

      const id =
        getOrganizerId(user);

      return events
        .filter((event) => {
          const eventEmail =
            String(
              event?.organizerEmail ||
                ""
            ).toLowerCase();

          const eventId =
            String(
              event?.organizerId ??
                event?.organizerID ??
                ""
            );

          return (
            (email &&
              eventEmail &&
              email === eventEmail) ||
            (id &&
              eventId &&
              id === eventId)
          );
        })
        .sort(
          (a, b) =>
            new Date(
              b.createdAt || 0
            ) -
            new Date(
              a.createdAt || 0
            )
        );
    }, [events, user]);

  /* ===================================================
     BOOKINGS
  =================================================== */

  const organizerBookings =
    useMemo(() => {
      if (!user) return [];

      const mergedById = new Map();

      // Start with canonical bookings, then merge any matching quotation
      // records so quotation amounts/statuses are not lost between dashboards.
      [...bookings, ...quotations].forEach((record) => {
        if (!record || !isForOrganizer(record, user)) return;
        const id = itemId(record);
        if (!id) return;
        const previous = mergedById.get(id) || {};
        mergedById.set(id, { ...previous, ...record, id });
      });

      return Array.from(mergedById.values()).sort(
        (a, b) =>
          new Date(b.updatedAt || b.lastUpdatedAt || b.createdAt || 0) -
          new Date(a.updatedAt || a.lastUpdatedAt || a.createdAt || 0)
      );
    }, [bookings, quotations, user]);

  /* ===================================================
     BOOKING GROUPS
  =================================================== */

  const pendingBookings =
    organizerBookings.filter(
      (booking) =>
        getBookingStatus(
          booking
        ) === "pending"
    );

  const quotationBookings =
    organizerBookings.filter(
      (booking) =>
        hasProviderQuotation(
          booking
        )
    );

  const organizerCounterBookings =
    organizerBookings.filter(
      (booking) =>
        [
          "organizer_counter",
          "counter_sent",
        ].includes(
          getBookingStatus(
            booking
          )
        )
    );

  const acceptedBookings =
    organizerBookings.filter(
      (booking) =>
        getBookingStatus(
          booking
        ) === "accepted"
    );

  const activeBookings =
    organizerBookings.filter(
      (booking) =>
        ![
          "rejected",
          "declined",
          "cancelled",
          "canceled",
          "quotation_rejected",
        ].includes(
          getBookingStatus(
            booking
          )
        )
    );

  /* ===================================================
     UPCOMING EVENTS
  =================================================== */

  const upcomingEvents =
    organizerEvents.filter(
      (event) => {
        if (!event?.eventDate) {
          return true;
        }

        return (
          new Date(
            event.eventDate
          ) >= new Date()
        );
      }
    );

  /* ===================================================
     SAVED ITEMS
  =================================================== */

  const savedVenues =
    savedItems.filter(
      (item) =>
        String(
          item?.type ||
            item?.itemType ||
            item?.category ||
            ""
        ).toLowerCase() ===
        "venue"
    );

  const savedVendors =
    savedItems.filter((item) => {
      const type =
        String(
          item?.type ||
            item?.itemType ||
            ""
        ).toLowerCase();

      return (
        type === "vendor" ||
        type === "service"
      );
    });

  /* ===================================================
     BOOKING UPDATE
  =================================================== */

  const updateBooking = (
    bookingIdValue,
    updater
  ) => {
    const currentBookings =
      getBookings();

    const updatedBookings =
      currentBookings.map(
        (booking) => {
          if (
            itemId(booking) !==
            String(
              bookingIdValue
            )
          ) {
            return booking;
          }

          return updater(
            booking
          );
        }
      );

    saveBookings(
      updatedBookings
    );

    setBookings(
      updatedBookings
    );

    return updatedBookings.find(
      (booking) =>
        itemId(booking) ===
        String(
          bookingIdValue
        )
    );
  };

  /* ===================================================
     PROVIDER NOTIFICATION
  =================================================== */

  const addProviderNotification = (
    booking,
    message,
    type
  ) => {
    const email =
      getProviderEmail(
        booking
      );

    if (!email) return;

    const key = `eventflow${
      getProviderType(
        booking
      ) === "venue"
        ? "Venue"
        : "Vendor"
    }Notifications_${email}`;

    const notifications =
      getArray(key);

    const item = withDelivery({
      id: `${type}-${itemId(booking)}-${Date.now()}`,
      bookingId: itemId(booking),
      type,
      title: "Update from the organizer",
      message,
      createdAt: new Date().toISOString(),
      read: false,
    });

    notifications.unshift(item);
    sendExternalNotification(item, email);

    localStorage.setItem(
      key,
      JSON.stringify(
        notifications.slice(
          0,
          100
        )
      )
    );
  };

  /* ===================================================
     SYNC QUOTATION
  =================================================== */

  const syncQuotation = (
    booking
  ) => {
    const current =
      getQuotations();

    const id =
      itemId(booking);

    const existingIndex =
      current.findIndex(
        (quotation) =>
          itemId(
            quotation
          ) === id
      );

    const quotation = {
      ...booking,
      id,

      status:
        getBookingStatus(
          booking
        ),

      quotationStatus:
        getBookingStatus(
          booking
        ),

      providerType:
        getProviderType(
          booking
        ),

      providerName:
        getProviderName(
          booking
        ),

      price:
        getOriginalPrice(
          booking
        ),

      vendorQuotationPrice:
        booking?.vendorQuotationPrice,

      quotationPrice:
        booking?.quotationPrice,

      quotedPrice:
        booking?.quotedPrice,

      quotedAmount:
        booking?.quotedAmount,

      quoteAmount:
        booking?.quoteAmount,

      providerQuote:
        booking?.providerQuote,

      providerQuotationPrice:
        booking?.providerQuotationPrice,

      vendorQuote:
        booking?.vendorQuote,

      venueQuotationPrice:
        booking?.venueQuotationPrice,

      vendorCounterPrice:
        booking?.vendorCounterPrice,

      venueCounterPrice:
        booking?.venueCounterPrice,

      organizerCounterPrice:
        booking?.organizerCounterPrice,

      agreedPrice:
        booking?.agreedPrice,

      finalPrice:
        booking?.finalPrice,

      paymentStatus:
        booking?.paymentStatus,

      amountPaid:
        booking?.amountPaid,

      remainingBalance:
        booking?.remainingBalance,

      updatedAt:
        booking?.updatedAt,

      lastUpdatedAt:
        booking?.lastUpdatedAt,
    };

    let updated;

    if (existingIndex === -1) {
      updated = [
        ...current,
        quotation,
      ];
    } else {
      updated = [
        ...current,
      ];

      updated[
        existingIndex
      ] = {
        ...updated[
          existingIndex
        ],
        ...quotation,
      };
    }

    saveQuotations(
      updated
    );
  };

  /* ===================================================
     ACCEPT QUOTATION
  =================================================== */

  const acceptBookingPrice = (
    id
  ) => {
    const booking =
      organizerBookings.find(
        (item) =>
          itemId(item) ===
          String(id)
      );

    if (!booking) {
      alert(
        "Booking not found."
      );
      return;
    }

    const status =
      getBookingStatus(
        booking
      );

    if (
      isFinalStatus(
        status
      )
    ) {
      alert(
        "This booking can no longer be negotiated."
      );
      return;
    }

    let amount = 0;

    /*
      If a vendor/venue has sent a quotation,
      that quotation is the price the organizer
      is accepting.
    */

    if (
      hasProviderQuotation(
        booking
      )
    ) {
      amount =
        getProviderQuotationPrice(
          booking
        );
    } else if (
      [
        "vendor_counter",
        "vendor_countered",
      ].includes(status)
    ) {
      amount =
        getVendorCounterPrice(
          booking
        );
    } else if (
      [
        "venue_counter",
        "venue_countered",
      ].includes(status)
    ) {
      amount =
        getVenueCounterPrice(
          booking
        );
    } else {
      amount =
        getCurrentNegotiationPrice(
          booking
        );
    }

    if (
      !Number.isFinite(
        amount
      ) ||
      amount <= 0
    ) {
      alert(
        "There is no valid quotation to accept."
      );
      return;
    }

    const provider =
      getProviderName(
        booking
      );

    const confirmed =
      window.confirm(
        `Accept ${provider}'s quotation of GH₵${money(
          amount
        )}?`
      );

    if (!confirmed) {
      return;
    }

    const now =
      new Date().toISOString();

    const updatedBooking =
      updateBooking(
        id,
        (current) => ({
          ...current,

          status:
            "accepted",

          negotiationStatus:
            "accepted",

          quotationStatus:
            "accepted",

          agreedPrice:
            amount,

          finalPrice:
            amount,

          acceptedPrice:
            amount,

          acceptedAt:
            now,

          agreedAt:
            now,

          acceptedBy:
            "organizer",

          lastUpdatedBy:
            "organizer",

          lastUpdatedAt:
            now,

          updatedAt:
            now,

          paymentStatus:
            "unpaid",

          amountPaid:
            0,

          remainingBalance:
            amount,

          paymentOption:
            null,

          agreementLocked:
            true,

          locked:
            true,

          paymentHistory:
            Array.isArray(
              current.paymentHistory
            )
              ? current.paymentHistory
              : [],
        })
      );

    if (!updatedBooking) {
      return;
    }

    syncQuotation(
      updatedBooking
    );

    addProviderNotification(
      updatedBooking,
      `${updatedBooking.organizerName || "The organizer"} accepted your quotation of GH₵${money(
        amount
      )}. The booking is now confirmed.`,
      "booking-price-accepted"
    );

    alert(
      `Agreement reached at GH₵${money(
        amount
      )}. The agreed price is now locked.`
    );
  };

  /* ===================================================
     REJECT QUOTATION / BOOKING
  =================================================== */

  const rejectBooking = (
    id
  ) => {
    const booking =
      organizerBookings.find(
        (item) =>
          itemId(item) ===
          String(id)
      );

    if (!booking) {
      alert(
        "Booking not found."
      );
      return;
    }

    if (
      isFinalStatus(
        getBookingStatus(
          booking
        )
      )
    ) {
      alert(
        "This booking can no longer be changed."
      );
      return;
    }

    const provider =
      getProviderName(
        booking
      );

    const confirmed =
      window.confirm(
        `Reject this booking with ${provider}?`
      );

    if (!confirmed) {
      return;
    }

    const now =
      new Date().toISOString();

    const updatedBooking =
      updateBooking(
        id,
        (current) => ({
          ...current,

          status:
            "rejected",

          negotiationStatus:
            "rejected",

          quotationStatus:
            "rejected",

          rejectedBy:
            "organizer",

          rejectedAt:
            now,

          lastUpdatedBy:
            "organizer",

          lastUpdatedAt:
            now,

          updatedAt:
            now,
        })
      );

    if (!updatedBooking) {
      return;
    }

    syncQuotation(
      updatedBooking
    );

    addProviderNotification(
      updatedBooking,
      `${updatedBooking.organizerName || "The organizer"} rejected the booking request.`,
      "booking-rejected"
    );

    alert(
      "Booking request rejected."
    );
  };

  /* ===================================================
     COUNTER OFFER
  =================================================== */

  const sendBookingCounterOffer = (
    id
  ) => {
    const booking =
      organizerBookings.find(
        (item) =>
          itemId(item) ===
          String(id)
      );

    if (!booking) {
      alert(
        "Booking not found."
      );
      return;
    }

    if (
      isFinalStatus(
        getBookingStatus(
          booking
        )
      )
    ) {
      alert(
        "This booking can no longer be negotiated."
      );
      return;
    }

    const provider =
      getProviderName(
        booking
      );

    const currentAmount =
      getCurrentNegotiationPrice(
        booking
      ) || "";

    const counterAmount =
      window.prompt(
        `Enter your counter offer for ${provider}:`,
        currentAmount
      );

    if (
      counterAmount === null
    ) {
      return;
    }

    const numericAmount =
      Number(
        String(
          counterAmount
        ).replace(
          /,/g,
          ""
        )
      );

    if (
      !Number.isFinite(
        numericAmount
      ) ||
      numericAmount <= 0
    ) {
      alert(
        "Please enter a valid counter offer amount."
      );
      return;
    }

    const now =
      new Date().toISOString();

    const updatedBooking =
      updateBooking(
        id,
        (current) => ({
          ...current,

          status:
            "organizer_counter",

          negotiationStatus:
            "organizer_counter",

          organizerCounterPrice:
            numericAmount,

          counterOfferPrice:
            numericAmount,

          counterOffer:
            numericAmount,

          counterPrice:
            numericAmount,

          counterOfferBy:
            "organizer",

          organizerResponse:
            "counter",

          lastUpdatedBy:
            "organizer",

          lastUpdatedAt:
            now,

          updatedAt:
            now,

          organizerCounterSentAt:
            now,
        })
      );

    if (!updatedBooking) {
      return;
    }

    syncQuotation(
      updatedBooking
    );

    addProviderNotification(
      updatedBooking,
      `${updatedBooking.organizerName || "The organizer"} sent you a counter offer of GH₵${money(
        numericAmount
      )}.`,
      "organizer-counter-offer"
    );

    alert(
      `Counter offer of GH₵${money(
        numericAmount
      )} has been sent to ${provider}.`
    );
  };

  /* ===================================================
     ORGANIZER NOTIFICATION ACTIONS
  =================================================== */

  const markAllNotificationsRead = () => {
    const email = getOrganizerEmail(user);
    const updated = notifications.map((notification) => ({
      ...notification,
      read: true,
    }));
    saveOrganizerNotifications(email, updated);
    setNotifications(updated);
  };

  const openNotification = (notification) => {
    if (!notification) return;

    const email = getOrganizerEmail(user);
    const updated = notifications.map((item) =>
      String(item.id) === String(notification.id)
        ? { ...item, read: true }
        : item
    );

    saveOrganizerNotifications(email, updated);
    setNotifications(updated);
    setSelectedNotification({ ...notification, read: true });
  };

  const openRelatedBooking = (notification) => {
    setSelectedNotification(null);
    const bookingId = String(
      notification?.bookingId ?? notification?.booking?.id ?? notification?.booking?._id ?? ""
    );
    window.setTimeout(() => {
      const section = document.getElementById("organizer-provider-negotiations");
      section?.scrollIntoView({ behavior: "smooth", block: "start" });
      if (bookingId) {
        const bookingCard = document.getElementById(`organizer-booking-${bookingId}`);
        bookingCard?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 80);
  };

  /* ===================================================
     DELETE EVENT
  =================================================== */

  const deleteEvent = (
    eventId
  ) => {
    const confirmed =
      window.confirm(
        "Are you sure you want to delete this event?"
      );

    if (!confirmed) return;

    const updatedEvents =
      events.filter(
        (event) =>
          String(
            event?.id
          ) !==
          String(eventId)
      );

    setEvents(
      updatedEvents
    );

    saveArray(
      EVENTS_KEY,
      updatedEvents
    );

    window.dispatchEvent(
      new Event(
        "eventflow-events-updated"
      )
    );
  };

  if (
    loading ||
    !user
  ) {
    return null;
  }

  const organizerName =
    user.firstName ||
    user.name ||
    "Organizer";

  return (
    <div className="min-h-screen bg-paper text-mist">
      <Navbar />

      <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">

        {/* =================================================
            HERO
        ================================================= */}

        <section className="eventflow-hero overflow-hidden rounded-3xl border border-line bg-raised shadow-sm">

          <div className="relative px-6 py-8 sm:px-8 lg:px-10 lg:py-10">

            <div className="absolute right-0 top-0 h-48 w-48 rounded-full bg-gold/15/50 blur-3xl" />

            <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-center">

              <div className="max-w-3xl">

                <div className="inline-flex items-center gap-2 rounded-full border border-gold/20 bg-gold/10 px-3 py-1.5 text-xs font-bold text-gold">
                  <span className="h-1.5 w-1.5 rounded-full bg-gold" />
                  Organizer workspace
                </div>

                <h1 className="mt-5 text-3xl font-bold tracking-tight text-cream sm:text-4xl lg:text-5xl">
                  Welcome back, {organizerName}
                </h1>

                <p className="mt-4 max-w-2xl text-sm leading-7 text-mist sm:text-base">
                  Plan your events, manage provider
                  quotations, negotiate pricing and
                  keep your confirmed bookings in one
                  organized workspace.
                </p>

              </div>

              <div className="relative flex flex-wrap gap-3">

                <Link
                  to="/discover"
                  className="inline-flex items-center justify-center rounded-xl bg-gold px-5 py-3 text-sm font-bold text-raised transition hover:bg-gold-dim"
                >
                  Discover providers
                </Link>

                <Link
                  to="/create-event"
                  className="inline-flex items-center justify-center rounded-xl border border-line bg-raised px-5 py-3 text-sm font-bold text-mist transition hover:border-gold/30 hover:bg-gold/10 hover:text-gold"
                >
                  Create event
                </Link>

              </div>

            </div>

          </div>

          <div className="grid border-t border-line sm:grid-cols-2 lg:grid-cols-4">

            <HeroMetric
              label="Events"
              value={organizerEvents.length}
            />

            <HeroMetric
              label="Active bookings"
              value={activeBookings.length}
            />

            <HeroMetric
              label="Quotations"
              value={quotationBookings.length}
            />

            <HeroMetric
              label="Agreements"
              value={acceptedBookings.length}
            />

          </div>

        </section>

        {/* =================================================
            ORGANIZER NOTIFICATIONS
        ================================================= */}

        <section className="eventflow-notifications mt-6 overflow-hidden rounded-3xl border border-line bg-raised shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-line px-5 py-5 sm:flex-row sm:items-center sm:px-7">
            <div className="flex items-center gap-3">
              <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gold/10 text-xl text-gold">
                <Icon name="bell" />
                {notifications.some((item) => !item.read) && (
                  <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-rose/100" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-cream">Notifications</h2>
                  <span className="rounded-full bg-gold/10 px-2.5 py-1 text-[11px] font-extrabold text-gold">
                    {notifications.filter((item) => !item.read).length} unread
                  </span>
                </div>
                <p className="mt-1 text-sm text-mist">Updates about your bookings, quotations and counter offers.</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {notifications.length > 4 && (
                <button
                  type="button"
                  onClick={() => setShowAllNotifications((value) => !value)}
                  className="rounded-xl border border-line px-3 py-2 text-xs font-bold text-mist transition hover:bg-surface"
                >
                  {showAllNotifications ? "Show less" : "View all"}
                </button>
              )}
              {notifications.some((item) => !item.read) && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="rounded-xl bg-gold px-3 py-2 text-xs font-bold text-cream transition hover:bg-gold"
                >
                  Mark all read
                </button>
              )}
            </div>
          </div>

          {notifications.length === 0 ? (
            <div className="px-6 py-8 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-surface text-lg"><Icon name="check" /></div>
              <p className="mt-3 text-sm font-bold text-cream">You're all caught up</p>
              <p className="mt-1 text-xs text-mist">New provider responses and booking updates will appear here.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {(showAllNotifications ? notifications : notifications.slice(0, 4)).map((notification, index) => (
                <button
                  type="button"
                  key={notification.id || `${notification.createdAt || "notice"}-${index}`}
                  onClick={() => openNotification(notification)}
                  className={`flex w-full items-start gap-3 px-5 py-4 text-left transition hover:bg-surface sm:px-7 ${notification.read ? "bg-raised" : "bg-gold/10/50"}`}
                >
                  <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${notification.read ? "bg-elevated" : "bg-gold"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-6 text-cream">
                      {notification.message || notification.title || "Your booking has been updated."}
                    </span>
                    <span className="mt-1 block text-xs text-fog">
                      {notification.createdAt ? new Date(notification.createdAt).toLocaleString("en-GH") : "Recent update"}
                      {notification.bookingId ? `, Booking ${notification.bookingId}` : ""}
                    </span>
                  </span>
                  {!notification.read && <span className="shrink-0 rounded-full bg-gold/15 px-2 py-1 text-[10px] font-extrabold text-gold">NEW</span>}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* =================================================
            QUICK ACTIONS
        ================================================= */}

        <section className="eventflow-quick-actions mt-8">

          <div className="flex items-center justify-between">

            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold">
                Workspace
              </p>

              <h2 className="mt-1 text-xl font-bold text-cream">
                Quick actions
              </h2>
            </div>

          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">

            <QuickAction
              title="Discover providers"
              description="Find vendors and venues"
              to="/discover"
              icon="search"
            />

            <QuickAction
              title="Create an event"
              description="Start planning a new event"
              to="/create-event"
              icon="plus"
            />

            <QuickAction
              title="View saved venues"
              description={`${savedVenues.length} saved venues`}
              to="/venues"
              icon="building"
            />

            <QuickAction
              title="View saved vendors"
              description={`${savedVendors.length} saved vendors`}
              to="/discover"
              icon="heart"
            />

          </div>

        </section>

        {/* =================================================
            PROVIDER NEGOTIATIONS
        ================================================= */}

        <section id="organizer-provider-negotiations" className="eventflow-negotiations mt-12 scroll-mt-6 rounded-3xl border border-line bg-raised p-5 sm:p-7">

          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">

            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold">
                Booking management
              </p>

              <h2 className="mt-1 text-2xl font-bold tracking-tight text-cream">
                Provider negotiations
              </h2>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-mist">
                Review quotations, negotiate prices and
                confirm provider agreements.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">

              <StatusPill
                label="Waiting"
                value={
                  pendingBookings.length
                }
                tone="amber"
              />

              <StatusPill
                label="Quotations"
                value={
                  quotationBookings.length
                }
                tone="indigo"
              />

              <StatusPill
                label="Your counters"
                value={
                  organizerCounterBookings.length
                }
                tone="purple"
              />

              <StatusPill
                label="Agreed"
                value={
                  acceptedBookings.length
                }
                tone="green"
              />

            </div>

          </div>

          {organizerBookings.length === 0 ? (
            <EmptyState
              icon="clipboard"
              title="No booking activity yet"
              text="When you request a service or venue, the provider's response and quotation will appear here."
              action={
                <Link
                  to="/discover"
                  className="inline-flex rounded-xl bg-gold px-5 py-3 text-sm font-bold text-raised hover:bg-gold-dim"
                >
                  Explore providers
                </Link>
              }
            />
          ) : (
            <div className="mt-6 space-y-5">

              {organizerBookings.map(
                (booking) => (
                  <div id={`organizer-booking-${itemId(booking)}`} key={itemId(booking)} className="scroll-mt-6">
                  <BookingNegotiationCard
                    booking={booking}
                    onAccept={() =>
                      acceptBookingPrice(
                        itemId(
                          booking
                        )
                      )
                    }
                    onReject={() =>
                      rejectBooking(
                        itemId(
                          booking
                        )
                      )
                    }
                    onCounter={() =>
                      sendBookingCounterOffer(
                        itemId(
                          booking
                        )
                      )
                    }
                  />
                  </div>
                )
              )}

            </div>
          )}

        </section>

        {/* =================================================
            MY EVENTS
        ================================================= */}

        <section className="mt-14">

          <SectionHeading
            eyebrow="Event management"
            title="My events"
            description="Keep your event plans, dates and locations organized."
            action={
              <Link
                to="/create-event"
                className="text-sm font-bold text-gold hover:text-gold"
              >
                Create event <Icon name="arrow-right" />
              </Link>
            }
          />

          {organizerEvents.length === 0 ? (
            <EmptyState
              icon="calendar"
              title="No events created"
              text="Create your first event to start organizing providers and bookings."
              action={
                <Link
                  to="/create-event"
                  className="inline-flex rounded-xl bg-gold px-5 py-3 text-sm font-bold text-raised hover:bg-gold-dim"
                >
                  Create event
                </Link>
              }
            />
          ) : (
            <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">

              {organizerEvents.map(
                (event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    onDelete={() =>
                      deleteEvent(
                        event.id
                      )
                    }
                  />
                )
              )}

            </div>
          )}

        </section>

        {/* =================================================
            UPCOMING
        ================================================= */}

        <section className="mt-14">

          <SectionHeading
            eyebrow="Schedule"
            title="Upcoming events"
            description="A quick view of the events coming up next."
          />

          {upcomingEvents.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-line bg-raised p-7 text-sm text-mist">
              No upcoming events.
            </div>
          ) : (
            <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">

              {upcomingEvents
                .slice(0, 6)
                .map((event) => (
                  <UpcomingEvent
                    key={event.id}
                    event={event}
                  />
                ))}

            </div>
          )}

        </section>

        {/* =================================================
            CONFIRMED BOOKINGS
        ================================================= */}

        <section className="mt-14">

          <SectionHeading
            eyebrow="Confirmed"
            title="Agreed bookings"
            description="Bookings where you and the provider have agreed on a final price."
          />

          {acceptedBookings.length === 0 ? (
            <EmptyState
              icon="check"
              title="No confirmed bookings yet"
              text="Once you reach an agreement with a provider, the confirmed booking will appear here."
            />
          ) : (
            <div className="mt-6 space-y-4">

              {acceptedBookings.map(
                (booking) => (
                  <ConfirmedBookingRow
                    key={itemId(
                      booking
                    )}
                    booking={booking}
                  />
                )
              )}

            </div>
          )}

        </section>

        {/* =================================================
            SAVED PROVIDERS
        ================================================= */}

        <section className="mt-14">

          <SectionHeading
            eyebrow="Saved providers"
            title="Your shortlist"
            description="Keep your preferred venues and service providers close while planning."
          />

          <div className="mt-6 grid gap-5 lg:grid-cols-2">

            <SavedItemsSection
              title="Saved venues"
              items={savedVenues}
              emptyMessage="Save venues you like and they will appear here."
              type="venue"
            />

            <SavedItemsSection
              title="Saved vendors"
              items={savedVendors}
              emptyMessage="Save vendors you like and they will appear here."
              type="vendor"
            />

          </div>

        </section>

      </main>

      {/* =================================================
          FOOTER
      ================================================= */}

      <footer className="mt-16 border-t border-line bg-raised">

        <div className="mx-auto flex max-w-[1500px] flex-col justify-between gap-3 px-5 py-7 text-sm text-mist sm:flex-row sm:items-center sm:px-6 lg:px-8">

          <p className="font-semibold text-mist">
            EventFlow
          </p>

          <p>
            Plan your event with confidence.
          </p>

        </div>

      </footer>

      {/* =================================================
          NOTIFICATION DETAIL MODAL
      ================================================= */}

      {selectedNotification && (
        <NotificationDetailModal
          notification={selectedNotification}
          onClose={() => setSelectedNotification(null)}
          onViewBooking={() => openRelatedBooking(selectedNotification)}
        />
      )}

    </div>
  );
}

/* =====================================================
   BOOKING CARD
===================================================== */

function BookingNegotiationCard({
  booking,
  onAccept,
  onReject,
  onCounter,
}) {
  const status =
    getBookingStatus(
      booking
    );

  const providerType =
    getProviderType(
      booking
    );

  const providerLabel =
    getProviderLabel(
      booking
    );

  const providerName =
    getProviderName(
      booking
    );

  const originalPrice =
    getOriginalPrice(
      booking
    );

  const quotationPrice =
    getProviderQuotationPrice(
      booking
    );

  const vendorCounter =
    getVendorCounterPrice(
      booking
    );

  const venueCounter =
    getVenueCounterPrice(
      booking
    );

  const organizerCounter =
    getOrganizerCounterPrice(
      booking
    );

  const agreedPrice =
    getAgreedPrice(
      booking
    );

  const providerCounterPrice =
    providerType === "venue"
      ? venueCounter
      : vendorCounter;

  const hasQuotation =
    hasProviderQuotation(
      booking
    );

  const isProviderCounter =
    [
      "vendor_counter",
      "vendor_countered",
      "venue_counter",
      "venue_countered",
    ].includes(status);

  const waitingForProvider =
    [
      "organizer_counter",
      "counter_sent",
    ].includes(status);

  const canRespond =
    !isFinalStatus(status) &&
    !waitingForProvider;

  const hasNegotiableProviderPrice =
    quotationPrice > 0 ||
    vendorCounter > 0 ||
    venueCounter > 0;

  const showFallbackNegotiationActions =
    !hasQuotation &&
    !isProviderCounter &&
    !waitingForProvider &&
    !isFinalStatus(status) &&
    hasNegotiableProviderPrice;

  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-raised shadow-sm transition hover:shadow-md">

      {/* =================================================
          CARD HEADER
      ================================================= */}

      <div className="border-b border-line px-5 py-5 sm:px-7">

        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">

          <div className="flex min-w-0 items-start gap-4">

            <ProviderIcon
              type={
                providerType
              }
            />

            <div className="min-w-0">

              <div className="flex flex-wrap items-center gap-2">

                <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-fog">
                  {providerLabel}
                </span>

                <span
                  className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${getStatusClasses(
                    status
                  )}`}
                >
                  {getStatusText(
                    status,
                    providerType
                  )}
                </span>

                {status ===
                  "accepted" && (
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                    Confirmed
                  </span>
                )}

              </div>

              <h3 className="mt-2 truncate text-lg font-bold text-cream">
                {providerName}
              </h3>

              <p className="mt-1 text-sm text-mist">
                {booking?.serviceName ||
                  booking?.service ||
                  (providerType ===
                  "venue"
                    ? "Event venue"
                    : "Event service")}
              </p>

            </div>

          </div>

          <div className="rounded-xl bg-surface px-4 py-3 lg:text-right">

            <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-fog">
              Booking reference
            </p>

            <p className="mt-1 font-mono text-xs font-bold text-mist">
              {itemId(
                booking
              )}
            </p>

          </div>

        </div>

      </div>

      {/* =================================================
          EVENT DETAILS
      ================================================= */}

      <div className="px-5 py-6 sm:px-7">

        <div className="grid gap-4 rounded-2xl border border-line bg-surface/70 p-4 sm:grid-cols-2 lg:grid-cols-4">

          <Detail
            label="Event"
            value={
              booking?.eventName ||
              "Event"
            }
          />

          <Detail
            label="Date"
            value={
              booking?.eventDate ||
              "Not provided"
            }
          />

          <Detail
            label="Location"
            value={
              booking?.eventLocation ||
              booking?.location ||
              "Not provided"
            }
          />

          <Detail
            label="Guests"
            value={
              booking?.guestCount ||
              "Not provided"
            }
          />

        </div>

        {/* =================================================
            PRICE SNAPSHOT
        ================================================= */}

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">

          <PriceBox
            label="Starting price"
            value={
              originalPrice
            }
          />

          {hasQuotation && (
            <PriceBox
              label="Provider quotation"
              value={
                quotationPrice
              }
              highlight
            />
          )}

          {isProviderCounter && (
            <PriceBox
              label="Latest provider price"
              value={
                providerCounterPrice
              }
              highlight
            />
          )}

          {waitingForProvider && (
            <PriceBox
              label="Your counter offer"
              value={
                organizerCounter
              }
              purple
            />
          )}

          {status ===
            "accepted" && (
            <PriceBox
              label="Agreed price"
              value={
                agreedPrice
              }
              accepted
            />
          )}

        </div>

        {/* =================================================
            PROVIDER QUOTATION
        ================================================= */}

        {hasQuotation && (
          <div className="mt-6 overflow-hidden rounded-2xl border border-gold/30 bg-gold/10">

            <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">

              <div className="flex items-start gap-4">

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-raised text-sm font-extrabold text-gold shadow-sm">
                  GH
                </div>

                <div>

                  <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-gold">
                    Quotation received
                  </p>

                  <p className="mt-1 text-sm font-semibold text-charcoal">
                    {providerName} has submitted a quotation
                    for your booking.
                  </p>

                  <p className="mt-1 text-xs leading-5 text-gold">
                    Review the provider's price below.
                    You can accept it or make a counter offer.
                  </p>

                </div>

              </div>

              <div className="shrink-0 rounded-2xl border border-gold/20 bg-raised px-6 py-4 text-left shadow-sm sm:text-right">

                <p className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-fog">
                  Provider quotation
                </p>

                <p className="mt-1 text-2xl font-extrabold tracking-tight text-cream">
                  GH₵
                  {money(
                    quotationPrice
                  )}
                </p>

              </div>

            </div>

            {canRespond && (
              <div className="flex flex-col gap-2 border-t border-gold/30 bg-raised/70 p-4 sm:flex-row sm:justify-end">

                <button
                  onClick={
                    onReject
                  }
                  className="rounded-xl border border-line bg-raised px-5 py-2.5 text-xs font-bold text-rose transition hover:bg-rose/10"
                >
                  Reject
                </button>

                <button
                  onClick={
                    onCounter
                  }
                  className="rounded-xl border border-gold/30 bg-raised px-5 py-2.5 text-xs font-bold text-gold transition hover:bg-gold/10"
                >
                  Counter offer
                </button>

                <button
                  onClick={
                    onAccept
                  }
                  className="rounded-xl bg-gold px-5 py-2.5 text-xs font-bold text-raised transition hover:bg-gold-dim"
                >
                  Accept quotation
                </button>

              </div>
            )}

          </div>
        )}

        {/* =================================================
            PROVIDER COUNTER
        ================================================= */}

        {isProviderCounter && (
          <div className="mt-6 overflow-hidden rounded-2xl border border-blue-200 bg-gold/10">
            <div className="p-5">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-raised text-xs font-extrabold text-gold">
                  GH
                </div>

                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-gold">
                    New price received
                  </p>

                  <p className="mt-1 text-sm text-cream">
                    {providerName} has responded with a new price of{" "}
                    <strong>GH₵{money(providerCounterPrice)}</strong>.
                  </p>

                  <p className="mt-1 text-xs text-gold">
                    You can accept this price, reject the booking, or send a counter offer of your own.
                  </p>
                </div>
              </div>
            </div>

            {canRespond && (
              <div className="flex flex-col gap-2 border-t border-blue-200 bg-raised/70 p-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={onReject}
                  className="rounded-xl border border-line bg-raised px-5 py-2.5 text-xs font-bold text-rose transition hover:bg-rose/10"
                >
                  Reject
                </button>

                <button
                  type="button"
                  onClick={onCounter}
                  className="rounded-xl border border-gold/30 bg-raised px-5 py-2.5 text-xs font-bold text-gold transition hover:bg-gold/10"
                >
                  Counter offer
                </button>

                <button
                  type="button"
                  onClick={onAccept}
                  className="rounded-xl bg-gold px-5 py-2.5 text-xs font-bold text-raised transition hover:bg-gold-dim"
                >
                  Accept price
                </button>
              </div>
            )}
          </div>
        )}

        {/* =================================================
            FALLBACK NEGOTIATION ACTIONS
            Covers legacy records whose price/status fields differ.
        ================================================= */}

        {showFallbackNegotiationActions && (
          <div className="mt-6 overflow-hidden rounded-2xl border border-gold/30 bg-gold/10">
            <div className="p-5">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-gold">
                Provider price available
              </p>
              <p className="mt-2 text-sm text-cream">
                Review the price from {providerName} and choose how you want to proceed.
              </p>
              <p className="mt-3 text-2xl font-extrabold text-cream">
                GH₵{money(quotationPrice || providerCounterPrice || vendorCounter || venueCounter)}
              </p>
            </div>
            {canRespond && (
              <div className="flex flex-col gap-2 border-t border-gold/30 bg-raised p-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={onReject}
                  className="rounded-xl border border-rose/20 bg-raised px-5 py-3 text-sm font-bold text-rose hover:bg-rose/10"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={onCounter}
                  className="rounded-xl border border-gold/30 bg-raised px-5 py-3 text-sm font-bold text-gold hover:bg-gold/10"
                >
                  Counter Offer
                </button>
                <button
                  type="button"
                  onClick={onAccept}
                  className="rounded-xl bg-gold px-5 py-3 text-sm font-bold text-raised hover:bg-gold-dim"
                >
                  Accept Price
                </button>
              </div>
            )}
          </div>
        )}

        {/* =================================================
            ORGANIZER COUNTER
        ================================================= */}

        {waitingForProvider && (
          <div className="mt-6 rounded-2xl border border-gold/30 bg-gold/10 p-5">

            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-gold">
              Counter offer sent
            </p>

            <p className="mt-1 text-sm text-cream">
              You offered{" "}
              <strong>
                GH₵
                {money(
                  organizerCounter
                )}
              </strong>{" "}
              to {providerName}.
            </p>

            <p className="mt-1 text-xs text-gold">
              Waiting for the provider to accept or send
              another quotation.
            </p>

          </div>
        )}

        {/* =================================================
            PENDING
        ================================================= */}

        {status ===
          "pending" && (
          <div className="mt-6 rounded-2xl border border-amber/20 bg-amber/10 p-5">

            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-amber">
              Request submitted
            </p>

            <p className="mt-1 text-sm text-amber-950">
              Your booking request has been sent to{" "}
              <strong>
                {providerName}
              </strong>
              .
            </p>

            <p className="mt-1 text-xs text-amber">
              The provider will review your requirements and
              submit a quotation.
            </p>

          </div>
        )}

        {/* =================================================
            ACCEPTED
        ================================================= */}

        {status ===
          "accepted" && (
          <div className="mt-6 overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50">

            <div className="p-5 sm:p-6">

              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">

                <div>

                  <div className="flex items-center gap-2">

                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-sm font-bold text-cream">
                      <Icon name="check" />
                    </span>

                    <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-emerald-700">
                      Agreement confirmed
                    </p>

                  </div>

                  <p className="mt-3 text-3xl font-extrabold tracking-tight text-cream">
                    GH₵
                    {money(
                      agreedPrice
                    )}
                  </p>

                  <p className="mt-1 text-xs text-emerald-700">
                    The agreed price is locked.
                  </p>

                </div>

              </div>

            </div>

          </div>
        )}

        {/* =================================================
            REJECTED
        ================================================= */}

        {[
          "rejected",
          "declined",
          "quotation_rejected",
        ].includes(status) && (
          <div className="mt-6 rounded-2xl border border-rose/20 bg-rose/10 p-5">

            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-rose">
              Booking closed
            </p>

            <p className="mt-1 text-sm text-rose">
              This booking negotiation has been closed.
            </p>

          </div>
        )}

      </div>

      {/* =================================================
          ACTION FOOTER
      ================================================= */}

      <div className="flex flex-col justify-between gap-4 border-t border-line bg-surface/80 px-5 py-4 sm:flex-row sm:items-center sm:px-7">

        <div className="text-xs text-fog">

          {booking?.updatedAt
            ? `Last updated ${new Date(
                booking.updatedAt
              ).toLocaleDateString(
                "en-GH"
              )}`
            : "Booking request"}

        </div>

        <div className="flex flex-wrap gap-2">

          {!hasQuotation &&
            canRespond &&
            status ===
              "pending" && (
              <button
                onClick={
                  onReject
                }
                className="rounded-xl border border-line bg-raised px-4 py-2.5 text-xs font-bold text-rose transition hover:bg-rose/10"
              >
                Reject
              </button>
            )}

          {status ===
            "accepted" && (
            <span className="inline-flex items-center rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-2.5 text-xs font-bold text-emerald-700">
              Booking confirmed
            </span>
          )}

          {waitingForProvider && (
            <span className="inline-flex items-center rounded-xl border border-line bg-raised px-4 py-2.5 text-xs font-semibold text-mist">
              Waiting for provider response
            </span>
          )}

        </div>

      </div>

    </article>
  );
}

/* =====================================================
   NOTIFICATION DETAIL MODAL
===================================================== */

function NotificationDetailModal({ notification, onClose, onViewBooking }) {
  const message =
    notification?.message ||
    notification?.content ||
    notification?.body ||
    notification?.text ||
    "You have a new EventFlow update.";
  const type = String(notification?.type || "update").replace(/[_-]+/g, " ");
  const bookingId = notification?.bookingId ?? notification?.booking?.id ?? notification?.booking?._id;
  const isMessage = /message|chat|reply|inbox/i.test(`${notification?.type || ""} ${notification?.title || ""}`);

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-paper/60 p-4 backdrop-blur-xl" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="notification-detail-title" className="w-full max-w-lg overflow-hidden rounded-3xl border border-line bg-raised shadow-2xl">
        <div className="bg-gradient-to-r from-purple-700 to-indigo-700 px-6 py-6 text-cream sm:px-7">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-raised/15 text-xl"><Icon name={isMessage ? "mail" : "bell"} /></span>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-cream">{isMessage ? "Message" : "Notification details"}</p>
                <h2 id="notification-detail-title" className="mt-1 text-xl font-extrabold">{notification?.title || (isMessage ? "New message" : "EventFlow update")}</h2>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Close notification" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-raised/10 text-xl hover:bg-raised/20"><Icon name="x" /></button>
          </div>
        </div>
        <div className="px-6 py-6 sm:px-7">
          <div className="rounded-2xl border border-line bg-surface p-5">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-fog">{type}</p>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-cream">{message}</p>
            {notification?.createdAt && <p className="mt-4 border-t border-line pt-3 text-xs text-fog">{new Date(notification.createdAt).toLocaleString("en-GH")}</p>}
          </div>
          {bookingId && <div className="mt-4 rounded-xl border border-gold/20 bg-gold/10 px-4 py-3 text-xs leading-5 text-gold">Related booking: <strong>{bookingId}</strong></div>}
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="rounded-xl border border-line px-5 py-3 text-sm font-bold text-mist hover:bg-surface">Close</button>
            {bookingId && <button type="button" onClick={onViewBooking} className="rounded-xl bg-gold px-5 py-3 text-sm font-bold text-cream hover:bg-gold">View related booking</button>}
          </div>
        </div>
      </section>
    </div>
  );
}

/* =====================================================
   CONFIRMED BOOKING ROW
===================================================== */

function ConfirmedBookingRow({ booking }) {
  const providerType = getProviderType(booking);
  const providerName = getProviderName(booking);
  const agreedPrice = getAgreedPrice(booking);

  return (
    <div className="rounded-2xl border border-line bg-raised p-5 shadow-sm">

      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">

        <div className="flex items-start gap-4">

          <ProviderIcon type={providerType} />

          <div className="min-w-0">

            <div className="flex flex-wrap items-center gap-2">

              <h3 className="font-bold text-cream">
                {providerName}
              </h3>

              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                Agreement confirmed
              </span>

            </div>

            <p className="mt-1 text-sm text-mist">
              {booking?.eventName || "Event"},{" "}
              {booking?.serviceName || booking?.service || "Event service"}
            </p>

            <p className="mt-1 font-mono text-[10px] text-fog">
              {itemId(booking)}
            </p>

          </div>

        </div>

        <div className="flex flex-col gap-1 sm:items-end">

          <p className="text-[9px] font-extrabold uppercase tracking-wider text-fog">
            Agreed price
          </p>

          <p className="text-lg font-extrabold text-cream">
            GH₵{money(agreedPrice)}
          </p>

          <p className="text-[11px] font-semibold text-emerald-700">
            Price locked
          </p>

        </div>

      </div>

    </div>
  );
}

/* =====================================================
   SMALL COMPONENTS
===================================================== */

function HeroMetric({
  label,
  value,
}) {
  return (
    <div className="border-line px-6 py-5 sm:border-l sm:first:border-l-0">

      <p className="text-xs font-bold uppercase tracking-wider text-fog">
        {label}
      </p>

      <p className="mt-1 text-2xl font-extrabold tracking-tight text-cream">
        {value}
      </p>

    </div>
  );
}

function QuickAction({
  title,
  description,
  to,
  icon,
}) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-4 rounded-2xl border border-line bg-raised p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-gold/30 hover:shadow-md"
    >

      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-sm font-extrabold text-gold transition group-hover:bg-gold group-hover:text-cream">
        <Icon name={icon} />
      </div>

      <div className="min-w-0">

        <p className="font-bold text-cream">
          {title}
        </p>

        <p className="mt-1 truncate text-xs text-mist">
          {description}
        </p>

      </div>

    </Link>
  );
}

function StatusPill({
  label,
  value,
  tone,
}) {
  const styles = {
    amber:
      "border-amber/20 bg-amber/10 text-amber",
    indigo:
      "border-gold/20 bg-gold/10 text-gold",
    purple:
      "border-gold/20 bg-gold/10 text-gold",
    green:
      "border-emerald-100 bg-emerald-50 text-emerald-700",
  };

  return (
    <span
      className={`rounded-full border px-3 py-1.5 text-xs font-bold ${styles[tone]}`}
    >
      {value} {label}
    </span>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
  action,
}) {
  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">

      <div>

        <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold">
          {eyebrow}
        </p>

        <h2 className="mt-1 text-2xl font-bold tracking-tight text-cream">
          {title}
        </h2>

        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-6 text-mist">
            {description}
          </p>
        )}

      </div>

      {action}

    </div>
  );
}

function Detail({
  label,
  value,
}) {
  return (
    <div className="min-w-0">

      <p className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-fog">
        {label}
      </p>

      <p className="mt-1 truncate text-sm font-bold text-cream">
        {value}
      </p>

    </div>
  );
}

function PriceBox({
  label,
  value,
  highlight = false,
  purple = false,
  accepted = false,
}) {
  let classes =
    "border-line bg-surface";

  if (highlight) {
    classes =
      "border-gold/30 bg-gold/10";
  }

  if (purple) {
    classes =
      "border-gold/30 bg-gold/10";
  }

  if (accepted) {
    classes =
      "border-emerald-200 bg-emerald-50";
  }

  return (
    <div
      className={`rounded-2xl border p-4 ${classes}`}
    >

      <p className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-fog">
        {label}
      </p>

      <p className="mt-2 text-lg font-extrabold text-cream">
        GH₵
        {money(
          value
        )}
      </p>

    </div>
  );
}

function ProviderIcon({
  type,
}) {
  return (
    <div
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
        type === "venue"
          ? "bg-amber/10 text-amber"
          : "bg-gold/10 text-gold"
      }`}
    >
      {type === "venue"
        ? "V"
        : "S"}
    </div>
  );
}
/* =====================================================
   EVENT CARDS
===================================================== */

function EventCard({
  event,
  onDelete,
}) {
  return (
    <article className="rounded-2xl border border-line bg-raised p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">

      <div className="flex items-start justify-between gap-4">

        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold/10 text-sm font-extrabold text-gold">
          {event?.icon ||
            "E"}
        </div>

        <button
          onClick={
            onDelete
          }
          className="text-xs font-bold text-fog transition hover:text-rose"
        >
          Delete
        </button>

      </div>

      <h3 className="mt-5 truncate text-lg font-bold text-cream">
        {event?.name ||
          event?.eventName ||
          "Untitled Event"}
      </h3>

      <p className="mt-1 text-sm font-semibold text-gold">
        {event?.eventType ||
          "Event"}
      </p>

      <div className="mt-5 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">

        <Detail
          label="Date"
          value={
            event?.eventDate ||
            "Not set"
          }
        />

        <Detail
          label="Location"
          value={
            event?.location ||
            event?.eventLocation ||
            "Not set"
          }
        />

      </div>

    </article>
  );
}

function UpcomingEvent({
  event,
}) {
  return (
    <div className="rounded-2xl border border-line bg-raised p-5 shadow-sm">

      <div className="flex items-start gap-4">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-sm font-extrabold text-gold">
          {event?.icon ||
            "E"}
        </div>

        <div className="min-w-0">

          <h3 className="truncate font-bold text-cream">
            {event?.name ||
              event?.eventName ||
              "Event"}
          </h3>

          <p className="mt-1 text-xs font-semibold text-gold">
            {event?.eventType ||
              "Event"}
          </p>

        </div>

      </div>

      <div className="mt-5 space-y-3 border-t border-line pt-4">

        <Detail
          label="Date"
          value={
            event?.eventDate ||
            "Not set"
          }
        />

        <Detail
          label="Location"
          value={
            event?.location ||
            event?.eventLocation ||
            "Not set"
          }
        />

      </div>

    </div>
  );
}

/* =====================================================
   SAVED ITEMS
===================================================== */

function SavedItemsSection({
  title,
  items,
  emptyMessage,
  type,
}) {
  return (
    <div className="rounded-2xl border border-line bg-raised p-6 shadow-sm">

      <div className="flex items-center justify-between">

        <div>

          <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-fog">
            Shortlist
          </p>

          <h3 className="mt-1 text-lg font-bold text-cream">
            {title}
          </h3>

        </div>

        <span className="rounded-full bg-surface px-3 py-1 text-xs font-extrabold text-mist">
          {items.length}
        </span>

      </div>

      {items.length === 0 ? (
        <p className="mt-5 text-sm leading-6 text-mist">
          {emptyMessage}
        </p>
      ) : (
        <div className="mt-5 space-y-3">

          {items
            .slice(0, 5)
            .map(
              (
                item,
                index
              ) => (
                <div
                  key={
                    item?.id ||
                    item?._id ||
                    index
                  }
                  className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3"
                >

                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-raised text-xs font-extrabold text-gold shadow-sm">
                    {type ===
                    "venue"
                      ? "V"
                      : "S"}
                  </div>

                  <div className="min-w-0">

                    <p className="truncate text-sm font-bold text-cream">
                      {item?.name ||
                        item?.vendorName ||
                        item?.venueName ||
                        "Saved provider"}
                    </p>

                    <p className="mt-0.5 truncate text-xs text-mist">
                      {item?.category ||
                        item?.type ||
                        "Event service"}
                    </p>

                  </div>

                </div>
              )
            )}

        </div>
      )}

    </div>
  );
}

/* =====================================================
   EMPTY STATE
===================================================== */

function EmptyState({
  icon,
  title,
  text,
  action,
}) {
  return (
    <div className="mt-6 rounded-2xl border border-dashed border-line-bright bg-raised p-10 text-center">

      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-surface text-sm font-extrabold text-mist">
        <Icon name={icon} />
      </div>

      <h3 className="mt-5 text-lg font-bold text-cream">
        {title}
      </h3>

      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-mist">
        {text}
      </p>

      {action && (
        <div className="mt-5">
          {action}
        </div>
      )}

    </div>
  );
}
