// Signature template: the trip's hotel packages (Standard / Premium / Option 3)
// as hotel cards, and the transport rows by trip day. Pure, no React — so it
// can be tested with plain Node (frontend/scripts/signature.test.mjs).

import { properCase } from "./properCase.js";
import { hotelOptionsOf, hotelPackages, optionStay, packageNamesOf, parseStayDate, stayNights } from "./hotelOptions.js";

const DAY = 86400000;
const dayDiff = (a, b) => Math.round((b - a) / DAY);
const pkgOf = (o) => (parseInt(o?.package, 10) > 0 ? parseInt(o.package, 10) : 0);
const isStay = (a) => a && !a.cancelled && !a.cancelledAt && a.id !== "booked-by-guest";

/** 1 → "1st", 22 → "22nd". */
export const ordinal = (n) => {
  const v = n % 100;
  const s = ["th", "st", "nd", "rd"];
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

/** "17 Pax + 3 Extra Beds + 1 Child without Bed" for one stay. */
export const paxLine = (stay, pax) => {
  const beds = (Number(stay?.extraBedsAbove12Count) || 0) + (Number(stay?.extraBeds5To12Count) || 0);
  const noBed = Number(stay?.cnbCount) || 0;
  return [
    pax > 0 && `${pax} Pax`,
    beds > 0 && `${beds} Extra Bed${beds > 1 ? "s" : ""}`,
    noBed > 0 && `${noBed} Child${noBed > 1 ? "ren" : ""} without Bed`,
  ]
    .filter(Boolean)
    .join(" + ");
};

/**
 * Stays at the same hotel (same city, category, room type, meal plan, rooms,
 * beds and "/ Similar") share one card: "1st 2nd 5th Nights", with every
 * check-in date.
 */
export const mergeSameHotel = (cards) => {
  const merged = [];
  for (const card of cards) {
    const key = [card.name, card.city, card.category, card.roomType, card.mealPlan, card.rooms, card.paxText, card.showSimilar]
      .map((v) => String(v ?? "").trim().toLowerCase())
      .join("|");
    const same = merged.find((m) => m.mergeKey === key);
    if (!same) {
      merged.push({ ...card, mergeKey: key, checkIns: card.checkIn ? [card.checkIn] : [] });
      continue;
    }
    same.nights = [...same.nights, ...card.nights].sort((a, b) => a - b);
    same.count += card.count;
    if (card.checkIn) same.checkIns.push(card.checkIn);
    same.photo = same.photo || card.photo;
    same.others = [...same.others, ...card.others.filter((o) => !same.others.includes(o))];
  }
  return merged;
};

/**
 * Up to three package options for the Signature template. Option 1 is the
 * trip as quoted (each stay's main hotel); options 2 and 3 are the agency's
 * second / third package (a stay without a hotel in that package keeps its
 * main one). An option shows only when some stay has a hotel in it.
 *
 * → [{ index, name, cost (null = on request), cards: [{ key, nights, count,
 *      checkIn, checkIns, city, name, category, roomType, mealPlan, rooms,
 *      paxText, photo, showSimilar, others: ["Hotel B"] }] }]
 */
export const signatureOptions = (accommodations, { startDate, cost, names, pax = 0 } = {}) => {
  const start = parseStayDate(startDate);
  const stays = (accommodations || [])
    .filter(isStay)
    .map((a) => ({ a, at: parseStayDate(a.checkIn)?.getTime() ?? Infinity }))
    .sort((x, y) => x.at - y.at)
    .map((x) => x.a);
  const pkgNames = packageNamesOf(names);
  const totals = hotelPackages(stays, { basePrice: cost, names });
  const options = [];
  for (let k = 0; k < 3; k++) {
    let used = k === 0;
    const cards = stays.map((stay) => {
      const inPkg = k === 0 ? [] : hotelOptionsOf(stay).filter((o) => pkgOf(o) === k);
      const opt = inPkg[0] || null;
      used = used || Boolean(opt);
      const booked = opt ? optionStay(stay, opt) : stay;
      const checkIn = parseStayDate(stay.checkIn);
      const count = stayNights(stay.checkIn, stay.checkOut);
      const first = start && checkIn ? Math.max(1, dayDiff(start, checkIn) + 1) : null;
      // Other hotels in the same package: "Or Hotel B".
      const others = (k === 0 ? hotelOptionsOf(stay).filter((o) => pkgOf(o) === 0) : inPkg.slice(1)).map((o) => properCase(o.name));
      return {
        key: `${k}-${stay.id}`,
        nights: first ? Array.from({ length: count }, (_, i) => first + i) : [],
        count,
        checkIn,
        // Display-only Proper Case ("super_deluxe" → "Super Deluxe", "map" → "MAP").
        city: properCase((opt && opt.city) || stay.city),
        name: properCase(opt ? opt.name : stay.name),
        category: opt ? opt.category || stay.category : stay.category,
        roomType: properCase(opt ? opt.room_type || stay.roomType : stay.roomType),
        mealPlan: properCase(opt ? opt.meal_plan || stay.mealPlan : stay.mealPlan),
        rooms: booked.rooms || 1,
        paxText: paxLine(booked, pax),
        photo: opt ? opt.photo || "" : stay.photo,
        showSimilar: opt ? opt.show_similar === true : stay.showSimilar === true,
        others,
      };
    });
    if (!used) continue;
    const total =
      k === 0
        ? Number(cost) || 0
        : totals?.packages.find((p) => p.index === k)?.total ?? null;
    options.push({ index: k, name: pkgNames[k], cost: total, cards: mergeSameHotel(cards) });
  }
  return options;
};

/**
 * Transport rows grouped by trip day. A row with an end date ("Till Date")
 * covers the whole range: "1st – 6th Day".
 * → [{ day, lastDay, date, endDate, items }] in day order.
 */
export const transportByDay = (transportation, startDate) => {
  const start = parseStayDate(startDate);
  const rows = [...(transportation || [])].sort(
    (a, b) => (parseStayDate(a.date)?.getTime() ?? Infinity) - (parseStayDate(b.date)?.getTime() ?? Infinity),
  );
  const days = new Map();
  rows.forEach((t, i) => {
    const d = parseStayDate(t.date);
    const n = start && d && dayDiff(start, d) >= 0 ? dayDiff(start, d) + 1 : i + 1;
    const row = days.get(n) || { day: n, lastDay: null, date: d, endDate: null, items: [] };
    row.items.push(t);
    const end = parseStayDate(t.endDate);
    if (d && end && dayDiff(d, end) > 0 && n + dayDiff(d, end) > (row.lastDay || n)) {
      row.lastDay = n + dayDiff(d, end);
      row.endDate = end;
    }
    days.set(n, row);
  });
  return [...days.values()].sort((a, b) => a.day - b.day);
};

/** Text, an array of lines, or [{content}] → trimmed lines without bullet marks. */
export const toLines = (value) =>
  (Array.isArray(value) ? value : String(value || "").split("\n"))
    .map((item) =>
      (typeof item === "object" && item !== null ? item.content || item.text || "" : String(item))
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .trim()
        .replace(/^[•\-*]\s*/, ""),
    )
    .filter(Boolean);
