import { dayAfter, nightsBetween, sleepsLabel, staySummary, todayISO } from "../../lib/stays";

const money = (value) => `GH₵ ${Number(value || 0).toLocaleString("en-GH")}`;

/* Room list, times and amenities on a stay's page. */
export function StayRooms({ venue }) {
  const rooms = Array.isArray(venue?.rooms) ? venue.rooms : [];
  if (rooms.length === 0) return null;
  const { totalRooms, sleeps } = staySummary(rooms);

  return (
    <section className="rounded-2xl border border-line bg-raised p-5 shadow-sm sm:p-8">
      <h2 className="text-lg font-bold text-cream sm:text-xl">Rooms and prices</h2>
      <p className="mt-1 text-sm text-mist">
        {totalRooms} room{totalRooms === 1 ? "" : "s"}, sleeping up to {sleeps} people in total.
      </p>

      <ul className="mt-5 divide-y divide-line rounded-xl border border-line">
        {rooms.map((room) => (
          <li key={room.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="font-semibold text-cream">{room.label}</p>
              <p className="text-sm text-mist">
                Sleeps {sleepsLabel(room.sleeps)} · {room.count} available
              </p>
            </div>
            <p className="shrink-0 text-right">
              <span className="block font-bold text-cream">{money(room.pricePerNight)}</span>
              <span className="text-xs text-fog">per night</span>
            </p>
          </li>
        ))}
      </ul>

      <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-surface px-4 py-3">
          <dt className="text-xs text-fog">Check-in from</dt>
          <dd className="font-semibold text-cream">{venue.checkInTime || "14:00"}</dd>
        </div>
        <div className="rounded-xl bg-surface px-4 py-3">
          <dt className="text-xs text-fog">Check-out by</dt>
          <dd className="font-semibold text-cream">{venue.checkOutTime || "11:00"}</dd>
        </div>
      </dl>

      {Array.isArray(venue.amenities) && venue.amenities.length > 0 && (
        <ul className="mt-5 flex flex-wrap gap-2" aria-label="Amenities">
          {venue.amenities.map((name) => (
            <li key={name} className="rounded-full border border-line px-3 py-1 text-sm text-mist">
              {name}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* Booking fields for a stay: dates, room type, rooms and guests. */
export function StayRequestFields({ venue, formData, onChange }) {
  const rooms = Array.isArray(venue?.rooms) ? venue.rooms : [];
  const room = rooms.find((item) => String(item.id) === String(formData.roomId));
  const nights = nightsBetween(formData.checkIn, formData.checkOut);
  const today = todayISO();
  const roomCount = Math.max(1, Number(formData.roomCount) || 1);

  return (
    <>
      <label className="block text-sm font-semibold text-mist">
        Check-in <span className="text-gold">*</span>
        <input type="date" name="checkIn" min={today} value={formData.checkIn} onChange={onChange} className="form-input mt-2" />
      </label>
      <label className="block text-sm font-semibold text-mist">
        Check-out <span className="text-gold">*</span>
        <input type="date" name="checkOut" min={formData.checkIn ? dayAfter(formData.checkIn) : today} value={formData.checkOut} onChange={onChange} className="form-input mt-2" />
      </label>

      <label className="block text-sm font-semibold text-mist sm:col-span-2">
        Room type <span className="text-gold">*</span>
        <select name="roomId" value={formData.roomId} onChange={onChange} className="form-input mt-2">
          <option value="">Choose a room</option>
          {rooms.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label} (sleeps {item.sleeps}) · {money(item.pricePerNight)} a night
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm font-semibold text-mist">
        Number of rooms <span className="text-gold">*</span>
        <input type="number" name="roomCount" min="1" max={room?.count || undefined} inputMode="numeric" value={formData.roomCount} onChange={onChange} className="form-input mt-2" />
      </label>
      <label className="block text-sm font-semibold text-mist">
        People staying <span className="text-gold">*</span>
        <input type="number" name="guestCount" min="1" max={room ? room.sleeps * roomCount : undefined} inputMode="numeric" value={formData.guestCount} onChange={onChange} placeholder="e.g. 2" className="form-input mt-2" />
      </label>

      {room && nights > 0 && (
        <p className="rounded-xl bg-raised px-4 py-3 text-sm text-mist sm:col-span-2" aria-live="polite">
          Estimate: {roomCount} × {money(room.pricePerNight)} × {nights} night{nights === 1 ? "" : "s"} ={" "}
          <strong className="text-cream">{money(room.pricePerNight * roomCount * nights)}</strong>. The owner confirms the final price.
        </p>
      )}
    </>
  );
}
