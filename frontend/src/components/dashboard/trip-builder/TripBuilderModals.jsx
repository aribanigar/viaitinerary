import React, { useEffect, useState } from "react";
import { shiftDateString } from "../../../utils/dateShift";
import { Minus, Plus, AlertTriangle, Ban, X, Trash2, Layers } from "lucide-react";
import Modal from "../../common/Modal";
import { packageNamesOf } from "../../../utils/hotelOptions";
import DatePicker from "../../common/DatePicker";
import { getHotelBlackouts } from "../../../api/hotels";
import { getActivityBlackouts } from "../../../api/activities";
import {
  activityRateOptions,
  findActivityRate,
  dateForDay,
  dayForDate,
} from "../../../utils/activityRates";
import {
  normalizeRoomTypeValue,
  hotelCategoryLabel,
  hotelRoomTypes,
  stayRateFor,
  bedPricesFromSection,
  MEAL_PLAN_LABEL,
  mealPlanLabelOf,
} from "../../../utils/hotelRates";

// "4", "4 Star", 4 → 4; unrated → 0.
const starsOf = (hotel) => Number(String(hotel?.category ?? "").match(/[1-5]/)?.[0]) || 0;

const expandDateRange = (startStr, endStr) => {
  const dates = [];
  const start = new Date(startStr);
  const end = new Date(endStr);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return dates;
  const cursor = new Date(start);
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
};

const formatRoomTypeLabel = (value) => {
  const normalized = normalizeRoomTypeValue(value);
  if (!normalized) return "";
  const isFlatCase =
    normalized === normalized.toLowerCase() ||
    normalized === normalized.toUpperCase();

  if (!isFlatCase) {
    return normalized;
  }

  return normalized
    .replace(/[_\s]+/g, " ")
    .replace(/\b\w/g, (match) => match.toUpperCase());
};

export const HotelModal = ({
  isOpen,
  onClose,
  isEditing,
  onSubmit,
  hotelForm,
  setHotelForm,
  uniqueCities,
  hotelsInCity,
  masterHotels,
  tripInfo,
  urlTripId,
  reservedAccommodationDates = [],
  token,
  tripMarginPercentage,
}) => {
  const selectedHotel = masterHotels.find(
    (hotel) => hotel.id === hotelForm.hotelId,
  );

  // Star rating filter (the rating saved on each hotel in Accommodation).
  // Kept per city: picking another city starts from "Any star" again.
  const [starPick, setStarPick] = useState({ city: "", value: "" });
  const starFilter = starPick.city === hotelForm.city ? starPick.value : "";
  const setStarFilter = (value) => setStarPick({ city: hotelForm.city, value });
  const starCounts = hotelsInCity.reduce((acc, h) => {
    const n = starsOf(h);
    acc[n] = (acc[n] || 0) + 1;
    return acc;
  }, {});
  const visibleHotels = hotelsInCity.filter(
    (h) => !starFilter || String(starsOf(h)) === starFilter || h.id === hotelForm.hotelId,
  );

  const roomTypeOptions = (selectedHotel?.price_sections || [])
    .map((section) => normalizeRoomTypeValue(section.room_type))
    .filter(Boolean)
    .filter((value, index, self) => self.indexOf(value) === index);

  const resolvedRoomType = roomTypeOptions.includes(hotelForm.roomType)
    ? hotelForm.roomType
    : roomTypeOptions[0] || "";

  const [blackouts, setBlackouts] = useState([]);
  useEffect(() => {
    if (!hotelForm.hotelId || !token) {
      setBlackouts([]);
      return;
    }
    let cancelled = false;
    getHotelBlackouts(hotelForm.hotelId, token)
      .then((resp) => {
        if (!cancelled) setBlackouts(resp.data || []);
      })
      .catch(() => setBlackouts([]));
    return () => {
      cancelled = true;
    };
  }, [hotelForm.hotelId, token]);

  const stopSaleDates = blackouts
    .filter((b) => b.type === "stop_sale" && (!b.room_type || b.room_type === hotelForm.roomType))
    .flatMap((b) => expandDateRange(b.start_date, b.end_date));
  const blackoutWarnDates = blackouts
    .filter((b) => b.type === "blackout" && (!b.room_type || b.room_type === hotelForm.roomType))
    .flatMap((b) => expandDateRange(b.start_date, b.end_date));

  const checkInBlocked = hotelForm.checkIn && stopSaleDates.includes(hotelForm.checkIn);
  const checkOutBlocked = hotelForm.checkOut && stopSaleDates.includes(hotelForm.checkOut);
  const checkInWarn = hotelForm.checkIn && blackoutWarnDates.includes(hotelForm.checkIn);
  const checkOutWarn = hotelForm.checkOut && blackoutWarnDates.includes(hotelForm.checkOut);

  // Re-price the stay and its catalog-linked optional hotels from their rate
  // sheets after the date or meal plan changes. Hand-typed prices (no
  // catalog hotel, or no matching rate row) are left alone.
  const repriceForm = (form) => {
    let next = form;
    const primary = masterHotels.find((h) => h.id === form.hotelId);
    if (primary) {
      const roomTypes = hotelRoomTypes(primary);
      const roomType = roomTypes.includes(form.roomType) ? form.roomType : roomTypes[0];
      if (roomType) {
        // No rate on the sheet for this room + meal plan + date: no price
        // (the window says so) rather than keeping the previous plan's price.
        const section = stayRateFor(primary, roomType, form.checkIn, form.checkOut, form.mealPlan);
        next = {
          ...next,
          pricePerRoom: section.price || 0,
          bedPrices: section.price ? bedPricesFromSection(section) : [],
          mealPlan: next.mealPlan || mealPlanLabelOf(section),
        };
      }
    }
    const alternateOptions = (form.alternateOptions || []).map((opt) => {
      const altHotel = masterHotels.find((h) => String(h.id) === String(opt.hotel_id));
      if (!altHotel || !opt.room_type) return opt;
      const section = stayRateFor(altHotel, opt.room_type, form.checkIn, form.checkOut, opt.meal_plan || form.mealPlan);
      return section.price ? { ...opt, price: section.price, bed_prices: bedPricesFromSection(section) } : opt;
    });
    return { ...next, alternateOptions };
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Accommodation"
      isEditing={isEditing}
      onSubmit={onSubmit}
    >
      <div className="space-y-6 flex flex-col">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5">
              City
            </label>
            <select
              className="w-full bg-[#f3f3f4] border border-black/5 rounded-xl py-2.5 px-4 text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all appearance-none cursor-pointer"
              value={hotelForm.city}
              onChange={(e) =>
                setHotelForm({ ...hotelForm, city: e.target.value, name: "" })
              }
            >
              <option value="">Select City</option>
              {uniqueCities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5">
              Star Rating
            </label>
            {/* Narrows the hotel list to the star rating saved on each hotel
                (Accommodation → Star Category). Picking a hotel sets the
                booking's category from that same rating. */}
            <select
              className="w-full bg-[#f3f3f4] border border-black/5 rounded-xl py-2.5 px-4 text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all appearance-none cursor-pointer"
              value={starFilter}
              onChange={(e) => {
                const next = e.target.value;
                setStarFilter(next);
                if (selectedHotel && next && String(starsOf(selectedHotel)) !== next) {
                  setHotelForm({ ...hotelForm, hotelId: null, name: "", category: next === "0" ? hotelForm.category : `${next} Star` });
                } else if (!selectedHotel && next && next !== "0") {
                  setHotelForm({ ...hotelForm, category: `${next} Star` });
                }
              }}
              disabled={!hotelForm.city}
            >
              <option value="">Any star ({hotelsInCity.length})</option>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={String(n)} disabled={!starCounts[n]}>
                  {n} Star ({starCounts[n] || 0})
                </option>
              ))}
              {starCounts[0] ? <option value="0">Not rated ({starCounts[0]})</option> : null}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5">
              Hotel Name
            </label>
            <select
              className="w-full bg-[#f3f3f4] border border-black/5 rounded-xl py-2.5 px-4 text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all appearance-none cursor-pointer"
              value={hotelForm.hotelId || ""}
              onChange={(e) => {
                const selectedHotel = masterHotels.find(
                  (h) => String(h.id) === e.target.value,
                );
                if (selectedHotel) {
                  const availableRoomTypes = (
                    selectedHotel.price_sections || []
                  )
                    .map((section) => normalizeRoomTypeValue(section.room_type))
                    .filter(Boolean)
                    .filter(
                      (value, index, self) => self.indexOf(value) === index,
                    );

                  const initialRoomType = availableRoomTypes.includes(
                    hotelForm.roomType,
                  )
                    ? hotelForm.roomType
                    : availableRoomTypes[0] || "";

                  const section = stayRateFor(selectedHotel, initialRoomType, hotelForm.checkIn, hotelForm.checkOut, hotelForm.mealPlan);

                  const initialPrice = section.price || 0;

                  const allBedPrices = [
                    { category: "cnb", price: section.cnb || 0 },
                    { category: "5_to_12", price: section.upto_5 || 0 },
                    { category: "above_12", price: section.above_12 || 0 },
                    { category: "extra_adult", price: section.extra_adult || 0 },
                  ].filter((bp) => bp.price > 0);

                  setHotelForm({
                    ...hotelForm,
                    hotelId: selectedHotel.id,
                    name: selectedHotel.name,
                    category:
                      hotelCategoryLabel(selectedHotel.category) ||
                      (starFilter && starFilter !== "0" ? `${starFilter} Star` : hotelForm.category),
                    roomType: initialRoomType,
                    pricePerRoom: initialPrice,
                    bedPrices: allBedPrices,
                    // No plan picked yet: the plan this price is for.
                    mealPlan: hotelForm.mealPlan || mealPlanLabelOf(section),
                    photo: selectedHotel.image_url || selectedHotel.image_path,
                  });
                }
              }}
              disabled={!hotelForm.city}
            >
              <option value="">Select Hotel</option>
              {visibleHotels.map((hotel) => (
                <option key={hotel.id} value={hotel.id}>
                  {hotel.name}
                  {starsOf(hotel) ? ` · ${starsOf(hotel)}★` : ""}
                  {hotel.is_available === false ? " (Unavailable)" : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5 leading-none">
              Room Type
            </label>
            <select
              className="w-full bg-[#f3f3f4] border border-black/5 rounded-xl py-2.5 px-4 text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all appearance-none cursor-pointer"
              value={resolvedRoomType}
              onChange={(e) => {
                const newRoomType = e.target.value;
                let updatedPrice = hotelForm.pricePerRoom;
                let updatedBedPrices = hotelForm.bedPrices;
                let updatedMealPlan = hotelForm.mealPlan;

                if (hotelForm.hotelId) {
                  const selectedHotel = masterHotels.find(
                    (h) => h.id === hotelForm.hotelId,
                  );
                  if (selectedHotel) {
                    const section = stayRateFor(selectedHotel, newRoomType, hotelForm.checkIn, hotelForm.checkOut, hotelForm.mealPlan);

                    updatedPrice = section.price || 0;
                    updatedMealPlan = hotelForm.mealPlan || mealPlanLabelOf(section);

                    updatedBedPrices = [
                      { category: "cnb", price: section.cnb || 0 },
                      { category: "5_to_12", price: section.upto_5 || 0 },
                      { category: "above_12", price: section.above_12 || 0 },
                      { category: "extra_adult", price: section.extra_adult || 0 },
                    ].filter((bp) => bp.price > 0);
                  }
                }

                setHotelForm({
                  ...hotelForm,
                  roomType: newRoomType,
                  pricePerRoom: updatedPrice,
                  bedPrices: updatedBedPrices,
                  mealPlan: updatedMealPlan,
                });
              }}
            >
              <option value="" disabled>
                {hotelForm.hotelId ? "Select Room Type" : "Select Hotel First"}
              </option>
              {roomTypeOptions.map((roomType) => (
                <option key={roomType} value={roomType}>
                  {formatRoomTypeLabel(roomType)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5 leading-none">
              Rooms
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const current = parseInt(hotelForm.rooms || 1);
                  setHotelForm({
                    ...hotelForm,
                    rooms: Math.max(1, current - 1).toString(),
                  });
                }}
                className="w-8 h-8 rounded-lg bg-[#eef0f1] flex items-center justify-center hover:bg-[#e6e8eb] transition-colors"
              >
                <Minus className="w-3 h-3 text-[#5b6472]" />
              </button>
              <span className="font-semibold text-ink w-4 text-center text-sm">
                {hotelForm.rooms || 1}
              </span>
              <button
                type="button"
                onClick={() => {
                  const current = parseInt(hotelForm.rooms || 1);
                  setHotelForm({
                    ...hotelForm,
                    rooms: (current + 1).toString(),
                  });
                }}
                className="w-8 h-8 rounded-lg bg-[#eef0f1] flex items-center justify-center hover:bg-[#e6e8eb] transition-colors"
              >
                <Plus className="w-3 h-3 text-[#5b6472]" />
              </button>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5 leading-none">
              CNB
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const current = parseInt(hotelForm.cnbCount || 0);
                  setHotelForm({
                    ...hotelForm,
                    cnbCount: Math.max(0, current - 1).toString(),
                  });
                }}
                className="w-8 h-8 rounded-lg bg-[#eef0f1] flex items-center justify-center hover:bg-[#e6e8eb] transition-colors"
              >
                <Minus className="w-3 h-3 text-[#5b6472]" />
              </button>
              <span className="font-semibold text-ink w-4 text-center text-sm">
                {hotelForm.cnbCount || 0}
              </span>
              <button
                type="button"
                onClick={() => {
                  const current = parseInt(hotelForm.cnbCount || 0);
                  setHotelForm({
                    ...hotelForm,
                    cnbCount: (current + 1).toString(),
                  });
                }}
                className="w-8 h-8 rounded-lg bg-[#eef0f1] flex items-center justify-center hover:bg-[#e6e8eb] transition-colors"
              >
                <Plus className="w-3 h-3 text-[#5b6472]" />
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5 leading-none">
              Extra Beds (5 to 12)
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const current = parseInt(hotelForm.extraBeds5To12Count || 0);
                  setHotelForm({
                    ...hotelForm,
                    extraBeds5To12Count: Math.max(0, current - 1).toString(),
                  });
                }}
                className="w-8 h-8 rounded-lg bg-[#eef0f1] flex items-center justify-center hover:bg-[#e6e8eb] transition-colors"
              >
                <Minus className="w-3 h-3 text-[#5b6472]" />
              </button>
              <span className="font-semibold text-ink w-4 text-center text-sm">
                {hotelForm.extraBeds5To12Count || 0}
              </span>
              <button
                type="button"
                onClick={() => {
                  const current = parseInt(hotelForm.extraBeds5To12Count || 0);
                  setHotelForm({
                    ...hotelForm,
                    extraBeds5To12Count: (current + 1).toString(),
                  });
                }}
                className="w-8 h-8 rounded-lg bg-[#eef0f1] flex items-center justify-center hover:bg-[#e6e8eb] transition-colors"
              >
                <Plus className="w-3 h-3 text-[#5b6472]" />
              </button>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5 leading-none">
              Extra Beds (Above 12 Years)
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const current = parseInt(
                    hotelForm.extraBedsAbove12Count || 0,
                  );
                  setHotelForm({
                    ...hotelForm,
                    extraBedsAbove12Count: Math.max(0, current - 1).toString(),
                  });
                }}
                className="w-8 h-8 rounded-lg bg-[#eef0f1] flex items-center justify-center hover:bg-[#e6e8eb] transition-colors"
              >
                <Minus className="w-3 h-3 text-[#5b6472]" />
              </button>
              <span className="font-semibold text-ink w-4 text-center text-sm">
                {hotelForm.extraBedsAbove12Count || 0}
              </span>
              <button
                type="button"
                onClick={() => {
                  const current = parseInt(
                    hotelForm.extraBedsAbove12Count || 0,
                  );
                  setHotelForm({
                    ...hotelForm,
                    extraBedsAbove12Count: (current + 1).toString(),
                  });
                }}
                className="w-8 h-8 rounded-lg bg-[#eef0f1] flex items-center justify-center hover:bg-[#e6e8eb] transition-colors"
              >
                <Plus className="w-3 h-3 text-[#5b6472]" />
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5 leading-none">
              Extra Adult (AWEB)
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const current = parseInt(hotelForm.extraAdultCount || 0);
                  setHotelForm({
                    ...hotelForm,
                    extraAdultCount: Math.max(0, current - 1).toString(),
                  });
                }}
                className="w-8 h-8 rounded-lg bg-[#eef0f1] flex items-center justify-center hover:bg-[#e6e8eb] transition-colors"
              >
                <Minus className="w-3 h-3 text-[#5b6472]" />
              </button>
              <span className="font-semibold text-ink w-4 text-center text-sm">
                {hotelForm.extraAdultCount || 0}
              </span>
              <button
                type="button"
                onClick={() => {
                  const current = parseInt(hotelForm.extraAdultCount || 0);
                  setHotelForm({
                    ...hotelForm,
                    extraAdultCount: (current + 1).toString(),
                  });
                }}
                className="w-8 h-8 rounded-lg bg-[#eef0f1] flex items-center justify-center hover:bg-[#e6e8eb] transition-colors"
              >
                <Plus className="w-3 h-3 text-[#5b6472]" />
              </button>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5 leading-none">
            Meal Plan
          </label>
          <select
            className="w-full bg-[#f3f3f4] border border-black/5 rounded-xl py-2.5 px-3 text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all appearance-none cursor-pointer"
            value={hotelForm.mealPlan}
            onChange={(e) =>
              // The meal plan changes the rate (room only vs. breakfast +
              // dinner are different rows on the rate sheet).
              setHotelForm(repriceForm({ ...hotelForm, mealPlan: e.target.value }))
            }
          >
            <option value="">Select Plan</option>
            <option value="Only Room">Only Room</option>
            <option value="Only Room + Breakfast">Only Room + Breakfast</option>
            <option value="Breakfast + Dinner">Breakfast + Dinner</option>
            <option value="Breakfast + Lunch + Dinner">
              Breakfast + Lunch + Dinner
            </option>
          </select>
          {selectedHotel && resolvedRoomType && (() => {
            const rate = stayRateFor(selectedHotel, resolvedRoomType, hotelForm.checkIn, hotelForm.checkOut, hotelForm.mealPlan);
            const plan = hotelForm.mealPlan || mealPlanLabelOf(rate) || "any meal plan";
            const inr = (n) => `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
            const dmy = (iso) => iso.split("-").reverse().join("-");
            if (rate.price) {
              // Nights grouped by rate, in order: "2 nights × ₹5,000 + 1 night × ₹4,000".
              const groups = [];
              for (const n of rate.nights || []) {
                const last = groups[groups.length - 1];
                if (last && last.price === n.price) last.count += 1;
                else groups.push({ price: n.price, count: 1 });
              }
              return (
                <p className="mt-1.5 text-[11px] font-semibold text-ink/55">
                  Sheet rate ({formatRoomTypeLabel(resolvedRoomType)}, {plan}):{" "}
                  {rate.mixed ? (
                    <>
                      {groups.map((g) => `${g.count} night${g.count > 1 ? "s" : ""} × ${inr(g.price)}`).join(" + ")}
                      {" "}= {inr(rate.price)} / room / night on average (the stay crosses seasons)
                    </>
                  ) : (
                    <>
                      {inr(rate.price)} / room / night
                      {rate.valid_from || rate.valid_to
                        ? `, season ${String(rate.valid_from || "").slice(0, 10) || "…"} to ${String(rate.valid_to || "").slice(0, 10) || "…"}`
                        : ""}
                    </>
                  )}
                </p>
              );
            }
            const gaps = rate.missing || [];
            return (
              <p className="mt-1.5 flex items-start gap-1.5 text-[11px] font-bold text-amber-600">
                <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
                No rate on {selectedHotel.name}'s sheet for {formatRoomTypeLabel(resolvedRoomType)}, {plan}
                {gaps.length
                  ? ` on ${gaps.slice(0, 4).map(dmy).join(", ")}${gaps.length > 4 ? ` and ${gaps.length - 4} more` : ""}`
                  : hotelForm.checkIn ? ` on ${hotelForm.checkIn}` : ""}
                . The room price is ₹0 until it is added to the hotel's rates (Hotels) or another room type / meal plan is picked.
              </p>
            );
          })()}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5">
              Check-in
            </label>
            <DatePicker
              value={hotelForm.checkIn}
              onChange={(dateString) => {
                // Re-resolve prices against the new date so season-based
                // rate sheets (valid_from/valid_to) apply — optional hotels too.
                setHotelForm(repriceForm({ ...hotelForm, checkIn: dateString }));
              }}
              className="w-full"
              options={{
                dateFormat: "d-m-Y",
                minDate: urlTripId ? null : tripInfo.startDate || "today",
                highlightRangeStart: hotelForm.checkIn,
                highlightRangeEnd: hotelForm.checkOut,
                reservedDates: reservedAccommodationDates,
                excludeDates: stopSaleDates,
                blackoutDates: blackoutWarnDates,
              }}
            />
            {checkInBlocked && (
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold text-red-600">
                <Ban className="w-3 h-3" /> Hotel is stop-sale on this date — pick another.
              </p>
            )}
            {!checkInBlocked && checkInWarn && (
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold text-amber-600">
                <AlertTriangle className="w-3 h-3" /> Blackout date — confirm with the hotel before booking.
              </p>
            )}
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5">
              Check-out
            </label>
            <DatePicker
              value={hotelForm.checkOut}
              onChange={(dateString) => {
                // Nights are priced one by one (a stay can cross seasons).
                setHotelForm(repriceForm({ ...hotelForm, checkOut: dateString }));
              }}
              className="w-full"
              options={{
                dateFormat: "d-m-Y",
                minDate: urlTripId
                  ? null
                  : hotelForm.checkIn || tripInfo.startDate || "today",
                highlightRangeStart: hotelForm.checkIn,
                highlightRangeEnd: hotelForm.checkOut,
                reservedDates: reservedAccommodationDates,
                excludeDates: stopSaleDates,
                blackoutDates: blackoutWarnDates,
              }}
            />
            {checkOutBlocked && (
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold text-red-600">
                <Ban className="w-3 h-3" /> Hotel is stop-sale on this date — pick another.
              </p>
            )}
            {!checkOutBlocked && checkOutWarn && (
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold text-amber-600">
                <AlertTriangle className="w-3 h-3" /> Blackout date — confirm with the hotel before booking.
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5 leading-none">
            Markup Override %
          </label>
          <input
            type="number"
            step="0.01"
            className="w-full bg-[#f3f3f4] border border-black/5 rounded-xl py-2.5 px-3 text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all"
            placeholder={`Trip default: ${tripMarginPercentage || 0}%`}
            value={hotelForm.markupPercentage}
            onChange={(e) =>
              setHotelForm({ ...hotelForm, markupPercentage: e.target.value })
            }
          />
          <p className="mt-1.5 text-[10px] text-ink/40 font-medium">
            Leave blank to use the trip's overall margin for this hotel.
          </p>
        </div>

        <div className="pt-2 border-t border-black/5">
          <div className="flex items-center justify-between mb-2">
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-ink/70 uppercase tracking-[0.12em]">
              <Layers className="w-3.5 h-3.5" /> Other Hotels &amp; Packages
            </label>
            <button
              type="button"
              onClick={() =>
                setHotelForm({
                  ...hotelForm,
                  alternateOptions: [
                    ...(hotelForm.alternateOptions || []),
                    { hotel_id: null, name: "", category: "", room_type: "", meal_plan: "", price: "", photo: "", package: 0, show_similar: false },
                  ],
                })
              }
              className="flex items-center gap-1 text-[11px] font-bold text-blue-600"
            >
              <Plus className="w-3 h-3" /> Add Hotel Choice
            </button>
          </div>
          <p className="text-[10px] text-ink/40 font-medium mb-2">
            The main hotel above is the first {packageNamesOf(tripInfo.hotelPackageNames)[0]} hotel
            and sets the quoted price. Add more hotels and pick their package: a
            package's first hotel sets that package's price, and any other hotel in
            the same package is shown to the client as "+₹ difference". The client
            sees a package table with a total for each package.
          </p>
          {(hotelForm.alternateOptions || []).map((opt, idx) => {
            const updateAlt = (patch) => {
              const next = [...hotelForm.alternateOptions];
              next[idx] = { ...next[idx], ...patch };
              setHotelForm({ ...hotelForm, alternateOptions: next });
            };
            const altHotel = masterHotels.find((h) => String(h.id) === String(opt.hotel_id));
            const altRoomTypes = hotelRoomTypes(altHotel);
            const altOptions = hotelsInCity.filter((h) => h.id !== hotelForm.hotelId);
            return (
              <div key={idx} className="mb-3 p-3 rounded-xl bg-[#f8f8f9] border border-black/5 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-blue-600">
                    Package
                    <select
                      value={parseInt(opt.package, 10) || 0}
                      onChange={(e) => updateAlt({ package: parseInt(e.target.value, 10) || 0 })}
                      className="bg-white border border-black/10 rounded-md py-1 px-2 text-[11px] font-bold text-ink normal-case tracking-normal cursor-pointer"
                    >
                      {packageNamesOf(tripInfo.hotelPackageNames).map((name, i) => (
                        <option key={i} value={i}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const next = hotelForm.alternateOptions.filter((_, i) => i !== idx);
                      setHotelForm({ ...hotelForm, alternateOptions: next });
                    }}
                    className="text-slate-300 hover:text-red-500 shrink-0"
                    aria-label="Remove optional hotel"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {altOptions.length > 0 && (
                  <select
                    value={opt.hotel_id || ""}
                    onChange={(e) => {
                      const picked = masterHotels.find((h) => String(h.id) === e.target.value);
                      if (!picked) {
                        updateAlt({ hotel_id: null });
                        return;
                      }
                      const roomTypes = hotelRoomTypes(picked);
                      const roomType = roomTypes.includes(hotelForm.roomType)
                        ? hotelForm.roomType
                        : roomTypes[0] || "";
                      const section = stayRateFor(picked, roomType, hotelForm.checkIn, hotelForm.checkOut, opt.meal_plan || hotelForm.mealPlan);
                      updateAlt({
                        hotel_id: picked.id,
                        name: picked.name,
                        city: picked.city || hotelForm.city || "",
                        category: hotelCategoryLabel(picked.category),
                        room_type: roomType,
                        price: section.price || "",
                        bed_prices: section.price ? bedPricesFromSection(section) : undefined,
                        photo: picked.image_url || picked.image_path || "",
                      });
                    }}
                    className="w-full bg-[#f3f3f4] border border-black/5 rounded-lg py-2 px-3 text-xs font-bold text-ink appearance-none cursor-pointer"
                  >
                    <option value="">Pick from {hotelForm.city} hotels (or type below)</option>
                    {altOptions.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}
                        {starsOf(h) ? ` · ${starsOf(h)}★` : ""}
                      </option>
                    ))}
                  </select>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                  <input
                    type="text"
                    value={opt.name || ""}
                    onChange={(e) => updateAlt({ name: e.target.value })}
                    placeholder="Hotel name"
                    className="sm:col-span-2 bg-[#f3f3f4] border border-black/5 rounded-lg py-2 px-3 text-xs font-bold text-ink"
                  />
                  {altRoomTypes.length > 0 ? (
                    <select
                      value={altRoomTypes.includes(opt.room_type) ? opt.room_type : ""}
                      onChange={(e) => {
                        const roomType = e.target.value;
                        const section = stayRateFor(altHotel, roomType, hotelForm.checkIn, hotelForm.checkOut, opt.meal_plan || hotelForm.mealPlan);
                        updateAlt({
                          room_type: roomType,
                          ...(section.price ? { price: section.price, bed_prices: bedPricesFromSection(section) } : {}),
                        });
                      }}
                      className="bg-[#f3f3f4] border border-black/5 rounded-lg py-2 px-3 text-xs font-bold text-ink appearance-none cursor-pointer"
                    >
                      {!altRoomTypes.includes(opt.room_type) && (
                        <option value="">Room type</option>
                      )}
                      {altRoomTypes.map((rt) => (
                        <option key={rt} value={rt}>
                          {formatRoomTypeLabel(rt)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={opt.room_type || ""}
                      onChange={(e) => updateAlt({ room_type: e.target.value })}
                      placeholder="Room type"
                      className="bg-[#f3f3f4] border border-black/5 rounded-lg py-2 px-3 text-xs font-bold text-ink"
                    />
                  )}
                  <input
                    type="number"
                    value={opt.price ?? ""}
                    onChange={(e) => updateAlt({ price: e.target.value })}
                    placeholder="Price / room"
                    className="w-full bg-[#f3f3f4] border border-black/5 rounded-lg py-2 px-3 text-xs font-bold text-ink"
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-end">
                  <label className="col-span-2 sm:col-span-1 text-[9px] font-bold uppercase tracking-wider text-ink/40">
                    Meal plan
                    <select
                      value={opt.meal_plan || ""}
                      onChange={(e) => {
                        const meal_plan = e.target.value;
                        const section = altHotel && opt.room_type
                          ? stayRateFor(altHotel, opt.room_type, hotelForm.checkIn, hotelForm.checkOut, meal_plan || hotelForm.mealPlan)
                          : {};
                        updateAlt({
                          meal_plan,
                          ...(section.price ? { price: section.price, bed_prices: bedPricesFromSection(section) } : {}),
                        });
                      }}
                      className="mt-1 w-full bg-[#f3f3f4] border border-black/5 rounded-lg py-2 px-2 text-xs font-bold text-ink normal-case tracking-normal cursor-pointer"
                    >
                      <option value="">Same as stay</option>
                      {Object.values(MEAL_PLAN_LABEL).map((label) => (
                        <option key={label} value={label}>{label}</option>
                      ))}
                    </select>
                  </label>
                  {[
                    ["rooms", "Rooms"],
                    ["cnb_count", "CNB"],
                    ["extra_beds_5_to_12_count", "Bed 5–12"],
                    ["extra_beds_above_12_count", "Bed 12+"],
                  ].map(([key, label]) => (
                    <label key={key} className="text-[9px] font-bold uppercase tracking-wider text-ink/40">
                      {label}
                      <input
                        type="number"
                        min="0"
                        value={opt[key] ?? ""}
                        onChange={(e) => updateAlt({ [key]: e.target.value === "" ? null : Math.max(0, parseInt(e.target.value, 10) || 0) })}
                        placeholder="Same"
                        className="mt-1 w-full bg-[#f3f3f4] border border-black/5 rounded-lg py-2 px-2 text-xs font-bold text-ink"
                      />
                    </label>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-[10px] font-semibold text-ink/60 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={opt.show_similar === true}
                    onChange={(e) => updateAlt({ show_similar: e.target.checked })}
                    className="w-3.5 h-3.5 rounded accent-accent"
                  />
                  Show &quot;/ Similar&quot; (Signature)
                </label>
              </div>
            );
          })}
        </div>

        <label className="flex items-center gap-2 text-[11px] font-semibold text-ink/70 cursor-pointer">
          <input
            type="checkbox"
            checked={hotelForm.showSimilar === true}
            onChange={(e) => setHotelForm({ ...hotelForm, showSimilar: e.target.checked })}
            className="w-4 h-4 rounded accent-accent"
          />
          Show &quot;/ Similar&quot; after the hotel name
          <span className="font-medium text-ink/40">(Signature template)</span>
        </label>

        {isEditing && (
          <div className="pt-2 border-t border-black/5">
            <label className="flex items-center gap-2 text-[11px] font-semibold text-ink/70 uppercase tracking-[0.12em] cursor-pointer">
              <input
                type="checkbox"
                checked={!!hotelForm.cancelled}
                onChange={(e) => {
                  const cancelled = e.target.checked;
                  setHotelForm({
                    ...hotelForm,
                    cancelled,
                    cancellationCharge: cancelled ? hotelForm.cancellationCharge : "",
                    cancellationNote: cancelled ? hotelForm.cancellationNote : "",
                  });
                }}
                className="w-4 h-4 rounded accent-red-500"
              />
              Mark this booking as cancelled
            </label>
            {hotelForm.cancelled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
                <div>
                  <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5">
                    Cancellation Charge
                  </label>
                  <input
                    type="number"
                    value={hotelForm.cancellationCharge}
                    onChange={(e) =>
                      setHotelForm({ ...hotelForm, cancellationCharge: e.target.value })
                    }
                    placeholder="0.00"
                    className="w-full bg-[#f3f3f4] border border-black/5 rounded-xl py-2.5 px-4 text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5">
                    Note
                  </label>
                  <input
                    type="text"
                    value={hotelForm.cancellationNote}
                    onChange={(e) =>
                      setHotelForm({ ...hotelForm, cancellationNote: e.target.value })
                    }
                    placeholder="Reason / reference"
                    className="w-full bg-[#f3f3f4] border border-black/5 rounded-xl py-2.5 px-4 text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};

export const TransportModal = ({
  isOpen,
  onClose,
  isEditing,
  onSubmit,
  transportForm,
  setTransportForm,
  availableVehicles,
  tripInfo,
  urlTripId,
  tripMarginPercentage,
  reservedTransportDates = [],
}) => {
  const tripNights = parseInt(tripInfo?.duration, 10);
  const tripEnd =
    tripInfo?.startDate && Number.isFinite(tripNights)
      ? shiftDateString(tripInfo.startDate, tripNights)
      : null;
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Transport"
      isEditing={isEditing}
      onSubmit={onSubmit}
    >
      <div className="space-y-6 flex flex-col">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5">
              Trip Type
            </label>
            <select
              className="w-full bg-[#f3f3f4] border border-black/5 rounded-xl py-2.5 px-4 text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all appearance-none cursor-pointer"
              value={transportForm.tripType}
              onChange={(e) =>
                setTransportForm({
                  ...transportForm,
                  tripType: e.target.value,
                })
              }
            >
              <option value="Transfer">Transfer</option>
              <option value="Sightseeing">Sightseeing</option>
              <option value="Day Trip">Day Trip</option>
              <option value="Stay">Stay</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5">
              Route (e.g. Airport - Hotel)
            </label>
            <input
              type="text"
              placeholder="e.g. Airport -> Hotel"
              className="w-full bg-[#f3f3f4] border border-black/5 rounded-xl py-2.5 px-4 text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all placeholder:text-[#c9ced6]"
              value={transportForm.route}
              onChange={(e) =>
                setTransportForm({
                  ...transportForm,
                  route: e.target.value,
                })
              }
            />
          </div>
        </div>

        <div className="hidden">
          <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5">
            Destination
          </label>
          <input
            type="text"
            placeholder="e.g. Manali"
            className="w-full bg-[#f3f3f4] border border-black/5 rounded-xl py-2.5 px-4 text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all placeholder:text-[#c9ced6]"
            value={transportForm.destination || ""}
            onChange={(e) =>
              setTransportForm({
                ...transportForm,
                destination: e.target.value,
              })
            }
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5">
              Date
            </label>
            <DatePicker
              value={transportForm.date}
              onChange={(dateString) => {
                setTransportForm({
                  ...transportForm,
                  date: dateString,
                });
              }}
              className="w-full"
              options={{
                dateFormat: "d-m-Y",
                minDate: urlTripId ? null : tripInfo.startDate || "today",
                // Same as the hotel picker: the trip's dates as a range, days
                // that already have a cab marked as booked.
                highlightRangeStart: tripInfo.startDate,
                highlightRangeEnd: tripEnd,
                reservedDates: reservedTransportDates,
              }}
            />
            {reservedTransportDates.length > 0 && (
              <p className="mt-1.5 ml-1 text-[10px] font-medium text-[#9aa3b2]">
                Marked days already have a cab booked.
              </p>
            )}
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5">
              Till Date <span className="normal-case tracking-normal font-medium text-ink/35">(optional)</span>
            </label>
            <DatePicker
              value={transportForm.endDate || ""}
              onChange={(dateString) => setTransportForm({ ...transportForm, endDate: dateString })}
              className="w-full"
              options={{
                dateFormat: "d-m-Y",
                minDate: transportForm.date || tripInfo.startDate || null,
                highlightRangeStart: tripInfo.startDate,
                highlightRangeEnd: tripEnd,
              }}
            />
            {transportForm.endDate && (
              <p className="mt-1.5 ml-1 text-[10px] font-medium text-[#9aa3b2]">
                One row for every day till then, priced per day.{" "}
                <button type="button" className="underline" onClick={() => setTransportForm({ ...transportForm, endDate: "" })}>
                  Clear
                </button>
              </p>
            )}
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5">
              Vehicle
            </label>
            <select
              className="w-full bg-[#f3f3f4] border border-black/5 rounded-xl py-3 px-4 text-xs font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all appearance-none cursor-pointer"
              value={transportForm.vehicleId || ""}
              onChange={(e) => {
                const selectedVehicle = availableVehicles.find(
                  (v) => String(v.id) === e.target.value,
                );
                if (selectedVehicle) {
                  setTransportForm({
                    ...transportForm,
                    vehicleId: selectedVehicle.id,
                    vehicleType: selectedVehicle.name,
                  });
                }
              }}
            >
              <option value="">Select a Vehicle</option>
              {availableVehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
            {(() => {
              const v = availableVehicles.find((x) => String(x.id) === String(transportForm.vehicleId));
              if (!v) return null;
              const rate = Number(v.price || 0);
              const inr = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
              if (v.rate_type === "per_km") {
                const km = Number(v.min_km_per_day) || 0;
                return km ? (
                  <p className="mt-1.5 text-[11px] font-semibold text-ink/55">
                    Per km: {inr(rate)} × {km} km minimum = {inr(rate * km)} per cab for this booking.
                  </p>
                ) : (
                  <p className="mt-1.5 flex items-start gap-1.5 text-[11px] font-bold text-amber-600">
                    <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
                    Per-km cab with no minimum km per day set, so only one km ({inr(rate)}) is counted.
                    Set "Minimum KM / Day" on this cab in Vehicles.
                  </p>
                );
              }
              if (v.rate_type === "per_trip") {
                return (
                  <p className="mt-1.5 text-[11px] font-semibold text-ink/55">
                    Full-trip rate {inr(rate)} per cab: add it on one day only, or it is charged again for each day.
                  </p>
                );
              }
              return (
                <p className="mt-1.5 text-[11px] font-semibold text-ink/55">
                  {inr(rate)} per cab for this booking.
                </p>
              );
            })()}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5">
              Number of Vehicles
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const current = parseInt(transportForm.quantity || 1);
                  setTransportForm({
                    ...transportForm,
                    quantity: Math.max(1, current - 1),
                  });
                }}
                className="w-8 h-8 rounded-lg bg-[#eef0f1] flex items-center justify-center hover:bg-[#e6e8eb] transition-colors"
              >
                <Minus className="w-3 h-3 text-[#5b6472]" />
              </button>
              <span className="font-semibold text-ink w-4 text-center text-sm">
                {transportForm.quantity || 1}
              </span>
              <button
                type="button"
                onClick={() => {
                  const current = parseInt(transportForm.quantity || 1);
                  setTransportForm({
                    ...transportForm,
                    quantity: current + 1,
                  });
                }}
                className="w-8 h-8 rounded-lg bg-[#eef0f1] flex items-center justify-center hover:bg-[#e6e8eb] transition-colors"
              >
                <Plus className="w-3 h-3 text-[#5b6472]" />
              </button>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5">
              Markup Override %
            </label>
            <input
              type="number"
              step="0.01"
              className="w-full bg-[#f3f3f4] border border-black/5 rounded-xl py-2.5 px-4 text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all placeholder:text-[#c9ced6]"
              placeholder={`Trip default: ${tripMarginPercentage || 0}%`}
              value={transportForm.markupPercentage}
              onChange={(e) =>
                setTransportForm({
                  ...transportForm,
                  markupPercentage: e.target.value,
                })
              }
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5">
            Any remarks?
          </label>
          <textarea
            placeholder="e.g. Private Transfer, Meet & Greet"
            className="w-full bg-[#f3f3f4] border border-black/5 rounded-xl py-2.5 px-4 text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all placeholder:text-[#c9ced6] min-h-20 resize-none"
            value={transportForm.remarks}
            onChange={(e) =>
              setTransportForm({
                ...transportForm,
                remarks: e.target.value,
              })
            }
          />
        </div>
      </div>
    </Modal>
  );
};

// Activities are filtered to ones tagged to the trip's own destination, plus
// any not tied to a specific destination (agency-wide, e.g. a generic
// photography add-on) — mirrors how Vehicles aren't destination-pinned.
// The city an activity belongs to: its own city, else its destination's name.
const activityCityOf = (activity, destinations) =>
  (activity?.city ||
    destinations.find((d) => d.id === activity?.destination_id)?.name ||
    "").trim();

const fieldLabel =
  "block text-[11px] font-semibold text-ink/45 uppercase tracking-[0.12em] mb-1.5 leading-none";
const selectCls =
  "w-full bg-[#f3f3f4] border border-black/5 rounded-xl py-2.5 px-4 text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all appearance-none cursor-pointer";
const inputCls =
  "w-full bg-[#f3f3f4] border border-black/5 rounded-xl py-2.5 px-4 text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all placeholder:text-[#c9ced6]";

const Counter = ({ value, min, onChange }) => (
  <div className="flex items-center gap-3">
    <button
      type="button"
      onClick={() => onChange(Math.max(min, (parseInt(value, 10) || 0) - 1))}
      className="w-8 h-8 rounded-lg bg-[#eef0f1] flex items-center justify-center hover:bg-[#e6e8eb] transition-colors"
    >
      <Minus className="w-3 h-3 text-[#5b6472]" />
    </button>
    <span className="font-semibold text-ink w-4 text-center text-sm">
      {parseInt(value, 10) || min}
    </span>
    <button
      type="button"
      onClick={() => onChange((parseInt(value, 10) || 0) + 1)}
      className="w-8 h-8 rounded-lg bg-[#eef0f1] flex items-center justify-center hover:bg-[#e6e8eb] transition-colors"
    >
      <Plus className="w-3 h-3 text-[#5b6472]" />
    </button>
  </div>
);

export const ActivityModal = ({
  isOpen,
  onClose,
  isEditing,
  onSubmit,
  activityForm,
  setActivityForm,
  availableActivities,
  availableDestinations = [],
  tripInfo,
  token,
  urlTripId,
  tripMarginPercentage,
}) => {
  const cities = availableActivities
    .map((a) => activityCityOf(a, availableDestinations))
    .filter((c, i, all) => c && all.indexOf(c) === i)
    .sort((a, b) => a.localeCompare(b));

  const activitiesInCity = availableActivities.filter(
    (a) => !activityForm.city || activityCityOf(a, availableDestinations) === activityForm.city,
  );
  const selected = availableActivities.find((a) => a.id === activityForm.activityId);
  const rateOptions = activityRateOptions(selected);
  const date = activityForm.date || dateForDay(tripInfo.startDate, activityForm.dayNumber);

  // Re-price from the catalog's rate sheet (option + the date's season).
  const withRate = (form, activity, { option, date: when } = {}) => {
    if (!activity) return form;
    const rate = findActivityRate(activity, {
      option: option ?? form.rateOption ?? "",
      date: when ?? form.date ?? "",
    });
    return {
      ...form,
      rateOption: rate.option,
      pricePerTicket: rate.price || "",
      // No child rate on the sheet → children pay the adult rate.
      childPrice: rate.childPrice || rate.price || "",
      costPerTicket: rate.cost || "",
      childCost: rate.childCost || rate.cost || "",
    };
  };

  // Fetched blackouts, keyed by the activity they belong to.
  const [fetchedBlackouts, setFetchedBlackouts] = useState({ id: null, rows: [] });
  useEffect(() => {
    const id = activityForm.activityId;
    if (!id || !token) return undefined;
    let cancelled = false;
    getActivityBlackouts(id, token)
      .then((resp) => {
        if (!cancelled) setFetchedBlackouts({ id, rows: resp.data || [] });
      })
      .catch(() => {
        if (!cancelled) setFetchedBlackouts({ id, rows: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [activityForm.activityId, token]);
  const blackouts =
    fetchedBlackouts.id === activityForm.activityId ? fetchedBlackouts.rows : [];

  const stopSaleDates = blackouts
    .filter((b) => b.type === "stop_sale")
    .flatMap((b) => expandDateRange(b.start_date, b.end_date));
  const blackoutWarnDates = blackouts
    .filter((b) => b.type === "blackout")
    .flatMap((b) => expandDateRange(b.start_date, b.end_date));
  const dateBlocked = date && stopSaleDates.includes(date);
  const dateWarn = date && blackoutWarnDates.includes(date);

  const adults = parseInt(activityForm.ticketCount, 10) || 1;
  const children = parseInt(activityForm.childCount, 10) || 0;
  const adultPrice = Number(activityForm.pricePerTicket || 0);
  const childPrice = Number(activityForm.childPrice || 0);
  const total = adults * adultPrice + children * childPrice;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Activity"
      isEditing={isEditing}
      onSubmit={onSubmit}
    >
      <div className="space-y-6 flex flex-col">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={fieldLabel}>City</label>
            <select
              className={selectCls}
              value={activityForm.city || ""}
              onChange={(e) =>
                setActivityForm({ ...activityForm, city: e.target.value })
              }
            >
              <option value="">All Cities</option>
              {cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={fieldLabel}>Activity</label>
            <select
              className={selectCls}
              value={activityForm.activityId || ""}
              onChange={(e) => {
                const activity = availableActivities.find(
                  (a) => String(a.id) === e.target.value,
                );
                if (!activity) return;
                const city = activityCityOf(activity, availableDestinations);
                setActivityForm(
                  withRate(
                    {
                      ...activityForm,
                      activityId: activity.id,
                      name: activity.name,
                      city: activityForm.city || city,
                      location: city || activityForm.location,
                      photo: activity.image_url || null,
                    },
                    activity,
                    { option: activityRateOptions(activity)[0] || "", date },
                  ),
                );
              }}
            >
              <option value="">Select Activity</option>
              {activitiesInCity.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={fieldLabel}>Date</label>
            <DatePicker
              value={date}
              onChange={(dateString) => {
                const next = {
                  ...activityForm,
                  date: dateString,
                  dayNumber: dayForDate(tripInfo.startDate, dateString),
                };
                setActivityForm(
                  selected ? withRate(next, selected, { date: dateString }) : next,
                );
              }}
              className="w-full"
              options={{
                dateFormat: "d-m-Y",
                // Only the trip's own days: day 1 … day nights + 1.
                minDate: tripInfo.startDate || (urlTripId ? null : "today"),
                maxDate:
                  dateForDay(tripInfo.startDate, (parseInt(tripInfo.duration, 10) || 0) + 1) || null,
                excludeDates: stopSaleDates,
              }}
            />
            {activityForm.dayNumber && (
              <p className="mt-1.5 text-[11px] font-bold text-[#5b6472]">
                Day {activityForm.dayNumber} of the trip
              </p>
            )}
            {dateBlocked && (
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold text-red-600">
                <Ban className="w-3 h-3" /> Activity is stop-sale on this date — pick another.
              </p>
            )}
            {!dateBlocked && dateWarn && (
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold text-amber-600">
                <AlertTriangle className="w-3 h-3" /> Blackout date — confirm with the supplier before booking.
              </p>
            )}
          </div>
          <div>
            <label className={fieldLabel}>Rate Option</label>
            <select
              className={selectCls}
              value={activityForm.rateOption || ""}
              disabled={!selected}
              onChange={(e) =>
                setActivityForm(
                  withRate(activityForm, selected, { option: e.target.value, date }),
                )
              }
            >
              <option value="">
                {selected ? "Standard rate" : "Select Activity First"}
              </option>
              {rateOptions.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={fieldLabel}>Adults</label>
            <Counter
              value={activityForm.ticketCount}
              min={1}
              onChange={(v) => setActivityForm({ ...activityForm, ticketCount: String(v) })}
            />
          </div>
          <div>
            <label className={fieldLabel}>Children</label>
            <Counter
              value={activityForm.childCount}
              min={0}
              onChange={(v) => setActivityForm({ ...activityForm, childCount: String(v) })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={fieldLabel}>Price per Adult (₹)</label>
            <input
              type="number"
              step="0.01"
              className={inputCls}
              value={activityForm.pricePerTicket}
              onChange={(e) =>
                setActivityForm({ ...activityForm, pricePerTicket: e.target.value })
              }
            />
          </div>
          <div>
            <label className={fieldLabel}>Price per Child (₹)</label>
            <input
              type="number"
              step="0.01"
              className={inputCls}
              value={activityForm.childPrice ?? ""}
              onChange={(e) =>
                setActivityForm({ ...activityForm, childPrice: e.target.value })
              }
            />
          </div>
        </div>

        <p className="text-xs font-semibold text-[#5b6472] bg-[#f3f3f4] rounded-xl px-4 py-2.5">
          {adults} × ₹{adultPrice.toLocaleString("en-IN")}
          {children > 0 && ` + ${children} × ₹${childPrice.toLocaleString("en-IN")}`} ={" "}
          <span className="text-ink font-bold">
            ₹{total.toLocaleString("en-IN")}
          </span>{" "}
          added to the trip cost
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={fieldLabel}>Activity Name</label>
            <input
              type="text"
              placeholder="e.g. Gondola Ride"
              className={inputCls}
              value={activityForm.name}
              onChange={(e) =>
                setActivityForm({ ...activityForm, name: e.target.value })
              }
            />
          </div>
          <div>
            <label className={fieldLabel}>Location</label>
            <input
              type="text"
              placeholder="e.g. Gulmarg"
              className={inputCls}
              value={activityForm.location}
              onChange={(e) =>
                setActivityForm({ ...activityForm, location: e.target.value })
              }
            />
          </div>
        </div>

        <div>
          <label className={fieldLabel}>Markup Override %</label>
          <input
            type="number"
            step="0.01"
            className={inputCls}
            placeholder={`Trip default: ${tripMarginPercentage || 0}%`}
            value={activityForm.markupPercentage}
            onChange={(e) =>
              setActivityForm({ ...activityForm, markupPercentage: e.target.value })
            }
          />
        </div>

        <div>
          <label className={fieldLabel}>Notes</label>
          <textarea
            placeholder="e.g. Weather-dependent, min age 8"
            className={`${inputCls} min-h-20 resize-none`}
            value={activityForm.notes}
            onChange={(e) =>
              setActivityForm({ ...activityForm, notes: e.target.value })
            }
          />
        </div>
      </div>
    </Modal>
  );
};
