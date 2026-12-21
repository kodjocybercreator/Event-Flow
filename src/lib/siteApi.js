/* Calls api/site.js, which holds what every visitor shares: theme and blacklist. */
async function call(path, options) {
  let response;
  try {
    response = await fetch(`/api/site${path}`, options);
  } catch {
    throw new Error("Can't reach the server. Check your connection and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!data) throw new Error("The EventFlow server isn't available here.");
  if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}

const json = (method, body) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export const fetchSiteTheme = () => call("");
export const fetchAdminSite = () => call("?view=admin");
export const saveSiteTheme = (theme) => call("", json("PUT", { theme }));
export const addToBlacklist = (entry) => call("", json("PUT", { block: entry }));
export const removeFromBlacklist = (id) => call("", json("PUT", { unblock: id }));

export const checkPerson = ({ email, phone }) => call("", json("POST", { email, phone }));
