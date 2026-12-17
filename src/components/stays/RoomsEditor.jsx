import { OCCUPANCY_OPTIONS, ROOM_TYPES, newRoom, roomTypeById, sleepsLabel } from "../../lib/stays";

const field =
  "w-full rounded-lg border border-line-bright bg-raised px-3 py-2.5 text-sm text-cream outline-none focus:border-gold focus:ring-2 focus:ring-gold/20";

/* One row per kind of room: type, people per room, how many, price. */
export default function RoomsEditor({ rooms, onChange }) {
  const update = (id, patch) => onChange(rooms.map((room) => (room.id === id ? { ...room, ...patch } : room)));

  return (
    <div className="space-y-3">
      {rooms.map((room, index) => (
        <fieldset key={room.id} className="rounded-xl border border-line bg-surface p-3 sm:p-4">
          <legend className="sr-only">Room type {index + 1}</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="col-span-2 text-xs font-semibold text-mist sm:col-span-1">
              Room type
              <select
                value={room.type}
                onChange={(event) => update(room.id, { type: event.target.value, sleeps: roomTypeById(event.target.value).sleeps })}
                className={`${field} mt-1`}
              >
                {ROOM_TYPES.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-mist">
              People per room
              <select value={room.sleeps} onChange={(event) => update(room.id, { sleeps: Number(event.target.value) })} className={`${field} mt-1`}>
                {OCCUPANCY_OPTIONS.map((count) => (
                  <option key={count} value={count}>
                    {count === 1 ? "One in a room" : count === 2 ? "Two in a room" : `${count} in a room`}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-mist">
              How many rooms
              <input type="number" min="1" max="500" inputMode="numeric" value={room.count} onChange={(event) => update(room.id, { count: event.target.value })} className={`${field} mt-1`} />
            </label>
            <label className="col-span-2 text-xs font-semibold text-mist sm:col-span-1">
              Price per night (GH₵)
              <input type="number" min="1" inputMode="numeric" value={room.pricePerNight} onChange={(event) => update(room.id, { pricePerNight: event.target.value })} placeholder="e.g. 450" className={`${field} mt-1`} />
            </label>
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 text-xs text-fog">
            <span>
              {roomTypeById(room.type).beds}, sleeps {sleepsLabel(Number(room.sleeps))}
            </span>
            {rooms.length > 1 && (
              <button type="button" onClick={() => onChange(rooms.filter((item) => item.id !== room.id))} className="font-semibold text-rose hover:underline">
                Remove
              </button>
            )}
          </div>
        </fieldset>
      ))}

      <button
        type="button"
        onClick={() => onChange([...rooms, newRoom(rooms.some((room) => room.type === "double") ? "single" : "double")])}
        className="w-full rounded-xl border border-dashed border-line-bright px-4 py-3 text-sm font-semibold text-gold-dim hover:bg-gold/10"
      >
        + Add another room type
      </button>
    </div>
  );
}
