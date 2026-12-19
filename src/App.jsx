import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Routes, Route, useLocation } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";

/*
 * Every page is loaded on demand so visitors only download the page
 * they open instead of the whole app up front.
 */
const Home = lazy(() => import("./pages/Home"));
const Discover = lazy(() => import("./pages/Discover"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const CreateEvent = lazy(() => import("./pages/CreateEvent"));

const VendorRegistration = lazy(() => import("./pages/VendorRegistration"));
const VendorDashboard = lazy(() => import("./pages/VendorDashboard"));
const VendorServices = lazy(() => import("./pages/VendorServices"));
const VendorProfile = lazy(() => import("./pages/VendorProfile"));
const VendorBookings = lazy(() => import("./pages/VendorBookings"));

const VenueDashboard = lazy(() => import("./pages/VenueDashboard"));
const VenueRegistration = lazy(() => import("./pages/VenueRegistration"));
const VenueDetails = lazy(() => import("./pages/VenueDetails"));
const Venues = lazy(() => import("./pages/Venues"));
const Stays = lazy(() => import("./pages/Stays"));

const OrganizerDashboard = lazy(() => import("./pages/OrganizerDashboard"));
const Me = lazy(() => import("./pages/Me"));
const Messages = lazy(() => import("./pages/Messages"));
const ProfileSettings = lazy(() => import("./pages/ProfileSettings"));
const Terms = lazy(() => import("./pages/Terms"));

const ListingDetails = lazy(() => import("./pages/ListingDetails"));
const BookingRequest = lazy(() => import("./pages/BookingRequest"));
const BookingSuccess = lazy(() => import("./pages/BookingSuccess"));

const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminAnalytics = lazy(() => import("./pages/AdminAnalytics"));

/* Start each new page at the top, or at #section when the link has one. */
function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
    if (!hash) return undefined;
    // Pages load lazily, so wait briefly for the section to exist.
    let tries = 0;
    const timer = window.setInterval(() => {
      const target = document.getElementById(hash.slice(1));
      tries += 1;
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      if (target || tries > 20) window.clearInterval(timer);
    }, 100);
    return () => window.clearInterval(timer);
  }, [pathname, hash]);

  return null;
}

function PageLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen items-center justify-center bg-paper"
    >
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-gold motion-reduce:animate-none" />
      <span className="sr-only">Loading page</span>
    </div>
  );
}

const organizer = (page) => <ProtectedRoute allowedRole="organizer">{page}</ProtectedRoute>;
const vendor = (page) => <ProtectedRoute allowedRole="vendor">{page}</ProtectedRoute>;
const venue = (page) => <ProtectedRoute allowedRole="venue">{page}</ProtectedRoute>;
const signedIn = (page) => <ProtectedRoute>{page}</ProtectedRoute>;
const admin = (page) => <AdminRoute>{page}</AdminRoute>;

export default function App() {
  return (
    <BrowserRouter>
      <ScrollManager />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Public website */}
          <Route path="/" element={<Home />} />
          <Route path="/discover" element={<Discover />} />
          <Route path="/discover/venues" element={<Venues />} />
          <Route path="/discover/stays" element={<Stays />} />
          <Route path="/venues" element={<Navigate to="/discover/venues" replace />} />
          <Route path="/venues/:id" element={<VenueDetails />} />
          <Route path="/vendor/:id" element={<VendorProfile />} />
          <Route path="/listing/:id" element={<ListingDetails />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/register/:accountType" element={<Register />} />
          <Route path="/vendor-registration" element={<VendorRegistration />} />
          <Route path="/terms" element={<Terms />} />

          {/* Organizer: the dashboard is the organizer's home */}
          <Route path="/dashboard/organizer" element={organizer(<OrganizerDashboard />)} />
          <Route path="/organizer/me" element={organizer(<Me />)} />
          <Route path="/create-event" element={organizer(<CreateEvent />)} />
          <Route path="/booking-request" element={organizer(<BookingRequest />)} />
          <Route path="/booking-success/:id" element={organizer(<BookingSuccess />)} />

          {/* Vendor */}
          <Route path="/dashboard/vendor" element={vendor(<VendorDashboard />)} />
          <Route path="/dashboard/vendor/services" element={vendor(<VendorServices />)} />
          <Route path="/dashboard/vendor/bookings" element={vendor(<VendorBookings />)} />

          {/* Venue owner */}
          <Route path="/dashboard/venue" element={venue(<VenueDashboard />)} />
          <Route path="/venue-registration" element={venue(<VenueRegistration />)} />

          {/* Shared inbox: counter offers and notifications */}
          <Route path="/messages" element={signedIn(<Messages />)} />
          <Route path="/account/profile" element={signedIn(<ProfileSettings />)} />

          {/* Admin */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={admin(<AdminDashboard />)} />
          {/* Approvals were removed: providers publish their own listings. */}
          <Route path="/admin/approvals" element={<Navigate to="/admin" replace />} />
          <Route path="/admin/analytics" element={admin(<AdminAnalytics />)} />

          <Route path="*" element={<Home />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
