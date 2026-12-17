/*
 * =====================================================
 * NOTIFICATION HELPERS
 *
 * Every EventFlow notification is delivered in-app and
 * pushed out through Gmail (email) and SMS. Notifications
 * are stored per account in localStorage.
 * =====================================================
 */

export const DELIVERY_CHANNELS = ["gmail", "sms"];

/*
 * External delivery (Gmail + SMS) goes through the serverless
 * function in /api/notify. It is off until VITE_NOTIFICATIONS_ENABLED
 * is "true" and the server-side credentials are set (see .env.example),
 * so local development never sends real messages.
 */
const EXTERNAL_ENABLED =
  String(import.meta.env.VITE_NOTIFICATIONS_ENABLED || "").toLowerCase() ===
  "true";

export const externalDeliveryEnabled = EXTERNAL_ENABLED;

export function stripDelivery(notification) {
  if (!notification) return notification;
  const copy = { ...notification };
  delete copy.channels;
  delete copy.deliveredAt;
  return copy;
}

const NOTIFY_ENDPOINT =
  import.meta.env.VITE_NOTIFY_ENDPOINT || "/api/notify";

function lookupPhone(email) {
  if (!email) return "";

  try {
    const accounts = JSON.parse(
      localStorage.getItem("eventflowAccounts") || "[]"
    );
    const match = Array.isArray(accounts)
      ? accounts.find(
          (account) =>
            String(account?.email || "").toLowerCase() ===
            String(email).toLowerCase()
        )
      : null;

    return String(match?.phone || "").trim();
  } catch {
    return "";
  }
}

/*
 * Fire-and-forget: in-app delivery has already happened when this is
 * called, so a network failure is logged but never blocks the user.
 */
export function sendExternalNotification(notification, recipientEmail) {
  if (!EXTERNAL_ENABLED || !notification || !recipientEmail) return;

  const payload = {
    email: String(recipientEmail).trim().toLowerCase(),
    phone: lookupPhone(recipientEmail),
    subject: String(notification.title || "EventFlow update").slice(0, 120),
    message: String(
      notification.message || notification.title || "You have a new update on EventFlow."
    ).slice(0, 600),
    channels: getDeliveryChannels(notification),
  };

  fetch(NOTIFY_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
    .then((response) => {
      if (!response.ok) {
        console.warn(
          `EventFlow: email/SMS delivery failed with status ${response.status}. The in-app notification was still saved.`
        );
      }
    })
    .catch((error) => {
      console.warn(
        "EventFlow: could not reach the notification service. The in-app notification was still saved.",
        error
      );
    });
}

export function getNotificationKey(user) {
  const email = String(user?.email || "").toLowerCase();

  if (!email) return null;

  const accountType = String(
    user?.accountType || user?.role || ""
  ).toLowerCase();

  if (accountType === "vendor") {
    return `eventflowVendorNotifications_${email}`;
  }

  if (
    accountType === "venue" ||
    accountType === "venueowner" ||
    accountType === "venue_owner"
  ) {
    return `eventflowVenueNotifications_${email}`;
  }

  if (accountType === "organizer") {
    return `eventflowOrganizerNotifications_${email}`;
  }

  return `eventflowOrganizerNotifications_${email}`;
}

export function readNotifications(key) {
  if (!key) return [];

  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function saveNotifications(key, notifications) {
  if (!key) return;
  localStorage.setItem(key, JSON.stringify(notifications));
  window.dispatchEvent(new Event("eventflow-notifications-updated"));
}

/*
 * Stamp a notification with the channels it is pushed to.
 * Existing notifications without channels still render as
 * delivered through both channels.
 */
export function withDelivery(notification) {
  if (!notification) return notification;

  return {
    ...notification,
    channels: Array.isArray(notification.channels)
      ? notification.channels
      : DELIVERY_CHANNELS,
    deliveredAt: notification.deliveredAt || notification.createdAt || null,
  };
}

export function getDeliveryChannels(notification) {
  const channels = Array.isArray(notification?.channels)
    ? notification.channels
    : DELIVERY_CHANNELS;

  return channels;
}

const COUNTER_OFFER_PATTERN =
  /counter|vendor-counter|venue-counter|organizer-counter/i;

export function isCounterOffer(notification) {
  const haystack = `${notification?.type || ""} ${
    notification?.title || ""
  }`;

  return COUNTER_OFFER_PATTERN.test(haystack);
}

export function unreadCount(notifications) {
  return notifications.filter((item) => !item?.read).length;
}

export function formatRelativeTime(value) {
  if (!value) return "";

  const timestamp = new Date(value).getTime();

  if (!Number.isFinite(timestamp)) return "";

  const diff = Date.now() - timestamp;
  const minutes = Math.round(diff / 60000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.round(minutes / 60);

  if (hours < 24) return `${hours}h ago`;

  const days = Math.round(hours / 24);

  if (days < 7) return `${days}d ago`;

  return new Date(timestamp).toLocaleDateString("en-GH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
