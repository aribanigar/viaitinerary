// Resources → open trips sync (lib/resourceSync.js) against a fake Prisma:
//   node web/scripts/resource-sync.test.mjs
import { register } from 'node:module'
register('./alias-loader.mjs', import.meta.url)
import assert from 'node:assert/strict'
const prisma = (await import('../lib/prisma.js')).default
const { syncHotelToTrips, syncVehicleToTrips, syncDestinationToTrips } = await import('../lib/resourceSync.js')

const trips = [
  { id: 1, userId: 7, status: 'pending', destinationId: 5, destination: 'Gulmarg' },
  { id: 2, userId: 7, status: 'Confirmed', destinationId: 5, destination: 'Gulmarg' },
  { id: 3, userId: 7, status: 'completed', destinationId: 5, destination: 'Gulmarg' },
]
const stays = [
  { id: 10, tripId: 1, hotelId: 9, name: 'Grand Mumtaz', city: 'Srinagar', imagePath: 'a.jpg', pricePerRoom: 5000, alternateOptions: [] },
  { id: 11, tripId: 1, hotelId: 9, name: 'My own name', city: 'Srinagar', imagePath: null, alternateOptions: [] },
  { id: 12, tripId: 1, hotelId: 3, name: 'Pine Spring', city: 'Pahalgam', alternateOptions: [{ hotel_id: 9, name: 'Grand Mumtaz', city: 'Srinagar', price: 9000 }, { hotel_id: 4, name: 'Other' }] },
  { id: 13, tripId: 2, hotelId: 9, name: 'Grand Mumtaz', city: 'Srinagar', alternateOptions: [] },
]
const cabs = [
  { id: 20, tripId: 1, vehicleId: 1, vehicleType: 'Tempo 12' },
  { id: 21, tripId: 1, vehicleId: 1, vehicleType: 'Renamed in trip' },
  { id: 22, tripId: 3, vehicleId: 1, vehicleType: 'Tempo 12' },
]
const days = [
  { id: 30, tripId: 1, location: 'Gulmarg', title: 'Gulmarg', description: 'Gondola (₹1,500)\nSnow walk', imagePath: 'g.jpg' },
  { id: 31, tripId: 1, location: 'Gulmarg', title: 'Arrival & Gulmarg', description: 'Edited by agent', imagePath: null },
  { id: 32, tripId: 2, location: 'Gulmarg', title: 'Gulmarg', description: 'Gondola (₹1,500)\nSnow walk' },
]
const inIds = (where) => where.tripId.in
prisma.trip.findMany = async ({ where }) => trips.filter((t) => t.userId === where.userId)
prisma.trip.updateMany = async ({ where, data }) => {
  const hit = trips.filter((t) => where.id.in.includes(t.id) && t.destinationId === where.destinationId && t.destination === where.destination)
  hit.forEach((t) => Object.assign(t, data)); return { count: hit.length }
}
prisma.accommodation.findMany = async ({ where }) => stays.filter((s) => inIds(where).includes(s.tripId))
prisma.accommodation.update = async ({ where, data }) => Object.assign(stays.find((s) => s.id === where.id), data)
prisma.transportation.updateMany = async ({ where, data }) => {
  const hit = cabs.filter((c) => inIds(where).includes(c.tripId) && c.vehicleId === where.vehicleId && c.vehicleType === where.vehicleType)
  hit.forEach((c) => Object.assign(c, data)); return { count: hit.length }
}
prisma.itinerary.findMany = async ({ where }) => days.filter((d) => inIds(where).includes(d.tripId) && d.location === where.location)
prisma.itinerary.update = async ({ where, data }) => Object.assign(days.find((d) => d.id === where.id), data)

// Hotel: name, city, photo follow; edited stay names, prices and locked trips don't.
await syncHotelToTrips(
  { id: 9, userId: 7, name: 'Grand Mumtaz', city: 'Srinagar', imagePath: 'a.jpg' },
  { id: 9, userId: 7, name: 'Hotel Grand Mumtaz', city: 'Srinagar City', imagePath: 'b.jpg' },
)
assert.equal(stays[0].name, 'Hotel Grand Mumtaz')
assert.equal(stays[0].city, 'Srinagar City')
assert.equal(stays[0].imagePath, 'b.jpg')
assert.equal(stays[0].pricePerRoom, 5000)
assert.equal(stays[1].name, 'My own name', 'agent edit kept')
assert.equal(stays[1].imagePath, null, 'no photo before → none forced')
assert.equal(stays[2].alternateOptions[0].name, 'Hotel Grand Mumtaz', 'optional hotel follows')
assert.equal(stays[2].alternateOptions[0].price, 9000)
assert.equal(stays[2].alternateOptions[1].name, 'Other')
assert.equal(stays[3].name, 'Grand Mumtaz', 'confirmed trip untouched')

// Vehicle: only rows still named the old way, only open trips.
await syncVehicleToTrips({ id: 1, userId: 7, name: 'Tempo 12' }, { id: 1, userId: 7, name: 'Tempo Traveller 12 Seater' })
assert.deepEqual(cabs.map((c) => c.vehicleType), ['Tempo Traveller 12 Seater', 'Renamed in trip', 'Tempo 12'])

// Destination: days filled from it + trip destination text.
await syncDestinationToTrips(
  { id: 5, userId: 7, name: 'Gulmarg', imagePath: 'g.jpg', activities: [{ name: 'Gondola', cost: 1500 }, 'Snow walk'] },
  { id: 5, userId: 7, name: 'Gulmarg Meadows', imagePath: 'g2.jpg', activities: [{ name: 'Gondola Phase 1', cost: 1800 }, 'Snow walk'] },
)
assert.equal(days[0].location, 'Gulmarg Meadows')
assert.equal(days[0].title, 'Gulmarg Meadows')
assert.equal(days[0].description, 'Gondola Phase 1 (₹1,800)\nSnow walk')
assert.equal(days[0].imagePath, 'g2.jpg')
assert.equal(days[1].title, 'Arrival & Gulmarg', 'custom title kept')
assert.equal(days[1].description, 'Edited by agent')
assert.equal(days[2].location, 'Gulmarg', 'confirmed trip untouched')
assert.equal(trips[0].destination, 'Gulmarg Meadows')
assert.equal(trips[1].destination, 'Gulmarg')

// A failing query never throws into the Resources edit.
prisma.trip.findMany = async () => { throw new Error('db down') }
assert.equal(await syncVehicleToTrips({ id: 1, userId: 7, name: 'a' }, { id: 1, userId: 7, name: 'b' }), null)
console.log('resource-sync: all passed')
