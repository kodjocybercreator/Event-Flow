/*
 * Listing visibility. Vendors and venue owners no longer wait for admin
 * approval: each service or venue is either a private draft or published
 * to the public pages. The admin can see both but cannot change them.
 */

import { createAccessChecker } from "./access";

export const DRAFT = "draft";
export const PUBLISHED = "published";

// Older records that were explicitly taken down stay hidden.
const HIDDEN_LEGACY = new Set(["rejected", "suspended", "draft", "archived", "deleted"]);

export function visibilityOf(item) {
  const visibility = String(item?.visibility || "").toLowerCase();
  if (visibility === DRAFT || visibility === PUBLISHED) return visibility;

  // Records saved before drafts existed: "pending" or "approved" ones
  // were submitted to go public, so they count as published.
  const legacy = String(item?.status || item?.approvalStatus || "").toLowerCase();
  return HIDDEN_LEGACY.has(legacy) ? DRAFT : PUBLISHED;
}

export function isPublished(item) {
  return visibilityOf(item) === PUBLISHED;
}

/*
 * A vendor account is public unless it was taken down, blacklisted, or
 * is on hold for unpaid commission. Pass one checker when testing many.
 */
export function isVendorAccountPublic(account, check = createAccessChecker()) {
  const status = String(account?.status || "").toLowerCase();
  if (status === "rejected" || status === "suspended") return false;
  return check(account).allowed;
}

/* A venue shows publicly when published and its owner is in good standing. */
export function isVenueVisible(venue, check = createAccessChecker()) {
  return isPublished(venue) && check({ email: venue?.ownerEmail, phone: venue?.phone }).allowed;
}

export function visibilityLabel(item) {
  return isPublished(item) ? "Published" : "Draft";
}
