// Plain-Node checks for the hotel package helpers (Premium / Option 3 rooms,
// beds and meal plans). Run: node frontend/scripts/package-options.test.mjs
import assert from "node:assert/strict";
import { optionStay, optionSupplement, stayHotelCost, hasOwnRooms } from "../src/utils/hotelOptions.js";

const stay = {
  checkIn: "01-05-2026", checkOut: "03-05-2026", rooms: "2", pricePerRoom: 5000, mealPlan: "Breakfast + Dinner",
  extraBedsAbove12Count: 1, bedPrices: [{ category: "above_12", price: 1000 }],
};
// 2 nights × (2 rooms × 5000 + 1 bed × 1000)
assert.equal(stayHotelCost(stay), 22000);

// Old-style option: only a rate → room difference × rooms × nights.
assert.equal(optionSupplement(stay, { name: "B", price: 6000 }), 4000);

// Own rooms + beds + bed prices.
const opt = { name: "C", price: 8000, rooms: 3, extra_beds_above_12_count: 0, bed_prices: [{ category: "above_12", price: 1500 }], meal_plan: "Only Room" };
assert.equal(hasOwnRooms(opt), true);
assert.equal(hasOwnRooms({ price: 1, rooms: "" }), false);
const os = optionStay(stay, opt);
assert.equal(os.rooms, "3");
assert.equal(os.extraBedsAbove12Count, 0);
assert.equal(os.mealPlan, "Only Room");
// 2 × 3 × 8000 = 48000 − 22000 = 26000, +10% margin, +5% GST
assert.equal(optionSupplement(stay, opt, { markupPct: 10, gstPct: 5 }), Math.round(26000 * 1.1 * 1.05));
// Missing rate → unknown.
assert.equal(optionSupplement(stay, { name: "D" }), null);
console.log("package-options: all passed");
