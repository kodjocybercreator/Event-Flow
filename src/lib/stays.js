/*
 * Places to stay (hotels, guest houses, apartments). Listed by venue
 * owners next to event spaces, but described by rooms and booked by
 * nights instead of by event date and guest count.
 */

export const LISTING_KINDS = {
  event: { label: "Event space", hint: "Halls, gardens, beach spots and other places to hold an event." },
  stay: { label: "Place to stay", hint: "Hotel, guest house or apartment rooms for guests to sleep." },
};

export const STAY_TYPES = ["Hotel", "Guest house", "Apartment", "Lodge", "Hostel"];

export const EVENT_VENUE_TYPES = [
  "Event hall",
  "Wedding venue",
  "Conference centre",
  "Garden",
  "Outdoor venue",
  "Beach venue",
  "Hotel event hall",
  "Restaurant",
  "Church",
  "Community centre",
  "Other",
];

/* How many people sleep in one room of each type. */
export const ROOM_TYPES = [
  { id: "single", label: "Single room", sleeps: 1, beds: "1 single bed" },
  { id: "double", label: "Double room", sleeps: 2, beds: "1 double bed" },
  { id: "twin", label: "Twin room", sleeps: 2, beds: "2 single beds" },
  { id: "triple", label: "Triple room", sleeps: 3, beds: "3 beds" },
  { id: "family", label: "Family room", sleeps: 4, beds: "Beds for 4" },
  { id: "suite", label: "Suite", sleeps: 2, beds: "1 large bed and a sitting area" },
  { id: "apartment", label: "Whole apartment", sleeps: 4, beds: "Several rooms" },
  { id: "dorm", label: "Shared dorm bed", sleeps: 1, beds: "1 bed in a shared room" },
];

export const OCCUPANCY_OPTIONS = [1, 2, 3, 4, 5, 6];

export const AMENITIES = [
  "Wi-Fi",
  "Air conditioning",
  "Breakfast included",
  "Hot water",
  "Backup power",
  "Parking",
  "Swimming pool",
  "TV",
  "Kitchen",
  "24-hour security",
  "Airport pickup",
  "Event hall on site",
];

export function roomTypeById(id) {
  return ROOM_TYPES.find((room) => room.id === id) || ROOM_TYPES[1];
}

export function newRoom(type = "double") {
  const base = roomTypeById(type);
  return {
    id: `room_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    type: base.id,
    sleeps: base.sleeps,
    count: 1,
    pricePerNight: "",
  };
}

export function isStay(venue) {
  if (venue?.listingKind) return venue.listingKind === "stay";
  return STAY_TYPES.some((type) => type.toLowerCase() === String(venue?.venueType || "").toLowerCase());
}

/* Cleans the room rows from the form. Returns { rooms, error }. */
export function validateRooms(rows) {
  const rooms = [];
  for (const row of rows || []) {
    const type = roomTypeById(row.type);
    const count = Math.floor(Number(row.count));
    const sleeps = Math.floor(Number(row.sleeps));
    const price = Number(row.pricePerNight);
    if (!Number.isFinite(count) || count < 1 || count > 500) {
      return { rooms: [], error: `Enter how many ${type.label.toLowerCase()}s you have (1 to 500).` };
    }
    if (!OCCUPANCY_OPTIONS.includes(sleeps)) {
      return { rooms: [], error: `Choose how many people can sleep in each ${type.label.toLowerCase()}.` };
    }
    if (!Number.isFinite(price) || price <= 0 || price > 1_000_000) {
      return { rooms: [], error: `Enter a nightly price for the ${type.label.toLowerCase()}.` };
    }
    rooms.push({ id: String(row.id), type: type.id, label: type.label, sleeps, count, pricePerNight: Math.round(price) });
  }
  if (rooms.length === 0) return { rooms: [], error: "Add at least one type of room." };
  return { rooms, error: "" };
}

export function staySummary(rooms) {
  const list = Array.isArray(rooms) ? rooms : [];
  return {
    totalRooms: list.reduce((sum, room) => sum + (Number(room.count) || 0), 0),
    sleeps: list.reduce((sum, room) => sum + (Number(room.count) || 0) * (Number(room.sleeps) || 0), 0),
    fromPrice: list.length ? Math.min(...list.map((room) => Number(room.pricePerNight) || 0)) : 0,
  };
}

const isoDay = (date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, "0")).join("-");

export function todayISO() {
  return isoDay(new Date());
}

export function dayAfter(day) {
  const date = new Date(`${day}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  date.setDate(date.getDate() + 1);
  return isoDay(date);
}

/* Place search: every word must appear, and the rooms must sleep the group. */
export function matchesStaySearch(venue, { where = "", guests = "" } = {}) {
  const text = [venue?.name, venue?.businessName, venue?.location, venue?.city, venue?.region, venue?.venueType]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const words = where.toLowerCase().split(/[\s,]+/).filter(Boolean);
  return words.every((word) => text.includes(word)) && staySummary(venue?.rooms).sleeps >= (Number(guests) || 0);
}

/* "Sat, 13 Feb 2027 to Mon, 15 Feb 2027 (2 nights)", or "" for event bookings. */
export function stayDates(booking) {
  if (booking?.bookingKind !== "stay") return "";
  const day = (value) =>
    new Date(`${value}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  return `${day(booking.checkIn)} to ${day(booking.checkOut)} (${booking.nights} night${booking.nights === 1 ? "" : "s"})`;
}

export function nightsBetween(checkIn, checkOut) {
  const start = new Date(`${checkIn}T12:00:00`);
  const end = new Date(`${checkOut}T12:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  return Math.round((end - start) / 86_400_000);
}

export function sleepsLabel(sleeps) {
  return sleeps === 1 ? "1 person" : `${sleeps} people`;
}

/*
 * Checks a stay request from the venue page. Returns { error } or
 * { request } shaped like the event booking fields so the rest of the
 * booking flow (quotes, counters, commission) works unchanged.
 */
export function checkStayRequest(form, venue) {
  const rooms = Array.isArray(venue?.rooms) ? venue.rooms : [];
  const room = rooms.find((item) => String(item.id) === String(form.roomId));
  const today = todayISO();

  if (!form.checkIn || !form.checkOut) return { error: "Choose your check-in and check-out dates." };
  if (form.checkIn < today) return { error: "Check-in can't be in the past." };
  const nights = nightsBetween(form.checkIn, form.checkOut);
  if (nights < 1) return { error: "Check-out must be at least one night after check-in." };
  if (nights > 90) return { error: "For stays longer than 90 nights, message the owner first." };
  if (!room) return { error: "Choose a room type." };

  const roomCount = Math.floor(Number(form.roomCount));
  if (!Number.isFinite(roomCount) || roomCount < 1) return { error: "Choose how many rooms you need." };
  if (roomCount > room.count) {
    return { error: `This property lists ${room.count} ${room.label.toLowerCase()}${room.count === 1 ? "" : "s"}.` };
  }

  const guests = Math.floor(Number(form.guestCount));
  if (!Number.isFinite(guests) || guests < 1) return { error: "Enter how many people are staying." };
  if (guests > roomCount * room.sleeps) {
    return {
      error: `${roomCount} ${room.label.toLowerCase()}${roomCount === 1 ? "" : "s"} sleep${roomCount === 1 ? "s" : ""} up to ${roomCount * room.sleeps}. Add rooms or choose a bigger room.`,
    };
  }

  const estimate = room.pricePerNight * roomCount * nights;
  return {
    request: {
      eventName: `${roomCount} × ${room.label}, ${nights} night${nights === 1 ? "" : "s"}`,
      eventType: "Accommodation",
      eventDate: form.checkIn,
      eventTime: venue?.checkInTime || "14:00",
      guestCount: guests,
      price: estimate,
      pricingType: "Estimated total",
      stay: {
        bookingKind: "stay",
        checkIn: form.checkIn,
        checkOut: form.checkOut,
        nights,
        roomId: room.id,
        roomType: room.label,
        roomCount,
        sleepsPerRoom: room.sleeps,
        pricePerNight: room.pricePerNight,
      },
    },
  };
}
