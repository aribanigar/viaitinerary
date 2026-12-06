import prisma from "@/lib/prisma";

// Edits to a hotel, vehicle or destination in Resources flow into that
// agency's trips that are not confirmed or completed. Only details move
// (names, city, photos, day text) — never prices — and a trip field changes
// only while it still holds the old Resources value, so edits made inside a
// trip are kept. A sync problem never fails the Resources edit itself.
// Test: node web/scripts/resource-sync.test.mjs

const LOCKED = ["confirmed", "completed"];

/** Ids of the agency's trips that are not confirmed / completed. */
async function openTripIds(adminId) {
  if (!adminId) return [];
  const trips = await prisma.trip.findMany({ where: { userId: adminId }, select: { id: true, status: true } });
  return trips.filter((t) => !LOCKED.includes(String(t.status || "").toLowerCase())).map((t) => t.id);
}

/** `next[field] = to` while `row[field]` still equals `from` (and something changed). */
function follow(row, next, field, from, to) {
  if (to == null || to === from) return;
  if ((row[field] ?? null) === (from ?? null)) next[field] = to;
}

async function safely(label, fn) {
  try {
    return await fn();
  } catch (err) {
    console.warn(`Resource sync (${label}) skipped: ${err.message}`);
    return null;
  }
}

/** Hotel name / city / photo → stays at this hotel and optional hotels naming it. */
export function syncHotelToTrips(before, after) {
  return safely("hotel", async () => {
    if (before.name === after.name && before.city === after.city && before.imagePath === after.imagePath) return 0;
    const tripIds = await openTripIds(after.userId);
    if (!tripIds.length) return 0;
    let changed = 0;
    const stays = await prisma.accommodation.findMany({ where: { tripId: { in: tripIds } } });
    for (const stay of stays) {
      const next = {};
      if (stay.hotelId === after.id) {
        follow(stay, next, "name", before.name, after.name);
        follow(stay, next, "city", before.city, after.city);
        follow(stay, next, "imagePath", before.imagePath, after.imagePath);
      }
      // Optional hotels (Premium / Option 3 packages) live in JSON on any stay.
      if (Array.isArray(stay.alternateOptions)) {
        let touched = false;
        const options = stay.alternateOptions.map((o) => {
          if (!o || String(o.hotel_id ?? "") !== String(after.id)) return o;
          const n = { ...o };
          follow(o, n, "name", before.name, after.name);
          follow(o, n, "city", before.city, after.city);
          follow(o, n, "photo", before.imagePath, after.imagePath);
          if (JSON.stringify(n) !== JSON.stringify(o)) touched = true;
          return n;
        });
        if (touched) next.alternateOptions = options;
      }
      if (Object.keys(next).length) {
        await prisma.accommodation.update({ where: { id: stay.id }, data: next });
        changed += 1;
      }
    }
    return changed;
  });
}

/** Vehicle name → cab rows booked with it that still show the old name. */
export function syncVehicleToTrips(before, after) {
  return safely("vehicle", async () => {
    if (!after.name || before.name === after.name) return 0;
    const tripIds = await openTripIds(after.userId);
    if (!tripIds.length) return 0;
    const r = await prisma.transportation.updateMany({
      where: { tripId: { in: tripIds }, vehicleId: after.id, vehicleType: before.name },
      data: { vehicleType: after.name },
    });
    return r?.count ?? 0;
  });
}

/** Same labels the Trip Builder writes into a day filled from a destination. */
export const activityText = (activities) =>
  (Array.isArray(activities) ? activities : [])
    .map((a) => {
      if (typeof a === "string") return a;
      if (!a?.name) return null;
      const cost = Number(a.cost) || 0;
      return cost > 0 ? `${a.name} (₹${cost.toLocaleString("en-IN")})` : a.name;
    })
    .filter(Boolean)
    .join("\n");

/** Destination name / activities / photo → days filled from it, and the trip's destination. */
export function syncDestinationToTrips(before, after) {
  return safely("destination", async () => {
    if (!before.name) return 0;
    const tripIds = await openTripIds(after.userId);
    if (!tripIds.length) return 0;
    const oldText = activityText(before.activities);
    const newText = activityText(after.activities);
    let changed = 0;
    // Days filled from this destination carry its name as their location.
    const days = await prisma.itinerary.findMany({ where: { tripId: { in: tripIds }, location: before.name } });
    for (const day of days) {
      const next = {};
      follow(day, next, "location", before.name, after.name);
      follow(day, next, "title", before.name, after.name);
      follow(day, next, "description", oldText, newText);
      follow(day, next, "imagePath", before.imagePath, after.imagePath);
      if (Object.keys(next).length) {
        await prisma.itinerary.update({ where: { id: day.id }, data: next });
        changed += 1;
      }
    }
    if (after.name !== before.name) {
      const r = await prisma.trip.updateMany({
        where: { id: { in: tripIds }, destinationId: after.id, destination: before.name },
        data: { destination: after.name },
      });
      changed += r?.count ?? 0;
    }
    return changed;
  });
}
