import { Navigate, useLocation } from "react-router-dom";
import AccountOnHold from "./billing/AccountOnHold";
import { isProviderRole, useAccess } from "../lib/access";

export default function ProtectedRoute({
  children,
  allowedRole,
}) {
  const location = useLocation();

  let user = null;

  try {
    const savedUser = localStorage.getItem("eventflowUser");

    if (savedUser) {
      user = JSON.parse(savedUser);
    }
  } catch (error) {
    console.error("Unable to read EventFlow user:", error);

    localStorage.removeItem("eventflowUser");
    localStorage.removeItem("eventflowLoggedIn");

    user = null;
  }

  const access = useAccess(user);

  /*
   * User is not logged in.
   */
  if (!user || !user.email) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location.pathname,
        }}
      />
    );
  }

  /*
   * Blacklisted: the login page ends the session and explains why.
   * (No storage writes here: render must stay side-effect free.)
   */
  if (access.blacklisted) {
    return <Navigate to="/login" replace state={{ suspended: true }} />;
  }

  /*
   * Get the user's account role.
   */
  const rawRole = String(user.accountType || user.role || "").toLowerCase();
  const userRole = ["venueowner", "venue_owner"].includes(rawRole)
    ? "venue"
    : rawRole;

  /*
   * User tried to access another role's dashboard.
   */
  if (allowedRole && userRole !== allowedRole) {
    if (userRole === "vendor") {
      return (
        <Navigate
          to="/dashboard/vendor"
          replace
        />
      );
    }

    if (userRole === "organizer") {
      return (
        <Navigate
          to="/dashboard/organizer"
          replace
        />
      );
    }

    if (userRole === "venue") {
      return (
        <Navigate
          to="/dashboard/venue"
          replace
        />
      );
    }

    return (
      <Navigate
        to="/discover"
        replace
      />
    );
  }

  /*
   * Vendors and venue owners with an overdue commission month can only
   * see what they owe until the admin confirms payment.
   */
  if (access.onHold && isProviderRole(userRole)) {
    return <AccountOnHold user={user} />;
  }

  return children;
}