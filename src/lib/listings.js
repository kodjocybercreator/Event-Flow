/*
 * Listing visibility. Vendors and venue owners no longer wait for admin
 * approval: each service or venue is either a private draft or published
 * to the public pages. The admin can see both but cannot change them.
 */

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

/* A vendor account is public unless it was explicitly taken down. */
export function isVendorAccountPublic(account) {
  const status = String(account?.status || "").toLowerCase();
  return status !== "rejected" && status !== "suspended";
}

export function visibilityLabel(item) {
  return isPublished(item) ? "Published" : "Draft";
}
