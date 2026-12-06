// Plain-Node checks for the Signature template's data (package options, merged
// hotel cards, pax line, transport days). Run: node frontend/scripts/signature.test.mjs
import assert from "node:assert/strict";
import { ordinal, paxLine, signatureOptions, transportByDay, toLines } from "../src/utils/signatureOptions.js";

assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map(ordinal), ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd"]);
assert.equal(paxLine({ extraBedsAbove12Count: 2, extraBeds5To12Count: 1, cnbCount: 1 }, 17), "17 Pax + 3 Extra Beds + 1 Child without Bed");
assert.equal(paxLine({}, 2), "2 Pax");

const base = { rooms: "2", roomType: "Deluxe", mealPlan: "Breakfast + Dinner", category: "4 Star", pricePerRoom: 5000 };
const deluxeOpt = { name: "Hotel P", hotel_id: 9, package: 1, price: 7000, room_type: "Suite", supplement: 4000, rooms: 3 };
const accs = [
  { ...base, id: 1, name: "Hotel A", city: "Srinagar", checkIn: "03-05-2026", checkOut: "05-05-2026", alternateOptions: [deluxeOpt] },
  { ...base, id: 2, name: "Hotel B", city: "Pahalgam", checkIn: "05-05-2026", checkOut: "06-05-2026", alternateOptions: [] },
  { ...base, id: 3, name: "Hotel A", city: "Srinagar", checkIn: "07-05-2026", checkOut: "08-05-2026", alternateOptions: [{ ...deluxeOpt, supplement: 1500 }] },
];
const opts = signatureOptions(accs, { startDate: "2026-05-03", cost: 50000, names: ["Standard", "Premium"], pax: 4 });
assert.equal(opts.length, 2);
assert.equal(opts[0].name, "Standard");
assert.equal(opts[0].cost, 50000);
// Same hotel on nights 1, 2 and 5 → one card, two check-ins.
const a = opts[0].cards.find((c) => c.name === "Hotel A");
assert.deepEqual(a.nights, [1, 2, 5]);
assert.equal(a.checkIns.length, 2);
assert.equal(opts[0].cards.length, 2);
// Premium: total = quote + both stays' differences; own rooms; stay without an option keeps its hotel.
assert.equal(opts[1].name, "Premium");
assert.equal(opts[1].cost, 55500);
const p = opts[1].cards.find((c) => c.name === "Hotel P");
assert.equal(p.rooms, "3");
assert.equal(p.roomType, "Suite");
assert.equal(p.mealPlan, "Breakfast + Dinner");
assert.equal(p.showSimilar, false);
assert.ok(opts[1].cards.some((c) => c.name === "Hotel B"));
// No option hotels → one option only.
assert.equal(signatureOptions([accs[1]], { cost: 1 }).length, 1);

// Till Date: one row covering days 1–6.
const t = transportByDay([{ date: "25-12-2026", endDate: "30-12-2026", route: "Local" }, { date: "31-12-2026", route: "Drop" }], "2026-12-25");
assert.equal(t[0].day, 1);
assert.equal(t[0].lastDay, 6);
assert.equal(t[1].day, 7);
assert.deepEqual(toLines("• one\n\n- two\n<p>three</p>"), ["one", "two", "three"]);
assert.deepEqual(toLines([{ content: "x" }, "y"]), ["x", "y"]);
console.log("signature: all passed");

// Till Date helpers (cost × days, one-row label).
const { transportDayCount, transportDayLabel } = await import("../src/utils/transportDays.js");
assert.equal(transportDayCount({ date: "25-12-2026", endDate: "30-12-2026" }), 6);
assert.equal(transportDayCount({ date: "25-12-2026" }), 1);
assert.equal(transportDayCount({ date: "25-12-2026", end_date: "2026-12-25" }), 1);
const lbl = transportDayLabel({ date: "25-12-2026", endDate: "30-12-2026" }, "2026-12-25");
assert.equal(`${lbl.dayText} (${lbl.dateText})`, "1st – 6th Day (25 Dec – 30 Dec)");
console.log("transport days: all passed");

// Proper Case (display only).
const { properCase } = await import("../src/utils/properCase.js");
assert.equal(properCase("super_deluxe"), "Super Deluxe");
assert.equal(properCase("map"), "MAP");
assert.equal(properCase("hotel grand mumtaz"), "Hotel Grand Mumtaz");
assert.equal(properCase("McLeod ganj"), "McLeod Ganj");
assert.equal(properCase("srinagar - gulmarg - srinagar"), "Srinagar - Gulmarg - Srinagar");
assert.equal(properCase("tempo traveller (ac)"), "Tempo Traveller (AC)");
assert.equal(properCase(null), "");
const pcOpts = signatureOptions([{ id: 1, name: "pine spring", city: "pahalgam", roomType: "super_deluxe", mealPlan: "map", checkIn: "01-05-2026", checkOut: "02-05-2026" }], { cost: 1 });
assert.deepEqual([pcOpts[0].cards[0].name, pcOpts[0].cards[0].city, pcOpts[0].cards[0].roomType, pcOpts[0].cards[0].mealPlan], ["Pine Spring", "Pahalgam", "Super Deluxe", "MAP"]);
console.log("proper case: all passed");

// PDF file names.
const { itineraryFileName } = await import("../src/utils/pdfFileName.js");
const { tierFileName } = await import("../src/utils/tierExport.js");
assert.equal(itineraryFileName("Rahul Sharma", "TRP817372"), "Rahul Sharma-TRP817372-Itinerary.pdf");
assert.equal(itineraryFileName("Ms. Haniya / Khan", "TRP777555"), "Ms. Haniya  Khan-TRP777555-Itinerary.pdf".replace("  ", " "));
assert.equal(itineraryFileName("", "TRP1"), "TRP1-Itinerary.pdf");
assert.equal(tierFileName("C", "TRP555111", "Budget"), "C-TRP555111-Budgeted.pdf");
assert.equal(tierFileName("C", "TRP555111", "Premium"), "C-TRP555111-Premium.pdf");
console.log("file names: all passed");
