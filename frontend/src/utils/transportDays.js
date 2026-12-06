// Transport "Till Date": a cab row may cover several days in a row (date …
// endDate, both included). Shared by the Trip Builder (cost) and templates.
import { parseStayDate } from "./hotelOptions.js";

const DAY = 86400000;

/** Days the row covers: 1, or endDate − date + 1. */
export const transportDayCount = (item) => {
  const start = parseStayDate(item?.date);
  const end = parseStayDate(item?.endDate ?? item?.end_date);
  if (!start || !end) return 1;
  return Math.max(1, Math.round((end - start) / DAY) + 1);
};

const ordinal = (n) => {
  const v = n % 100;
  const s = ["th", "st", "nd", "rd"];
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};
const short = (d) => d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });

/**
 * "1st Day (25 Dec)" or, with a Till Date, "1st – 6th Day (25 Dec – 30 Dec)".
 * The day number counts from the trip's start (fallback: `fallbackDay`).
 */
export const transportDayLabel = (item, startDate, fallbackDay = 1) => {
  const start = parseStayDate(startDate);
  const date = parseStayDate(item?.date);
  const first = start && date ? Math.round((date - start) / DAY) + 1 : fallbackDay;
  const days = transportDayCount(item);
  const end = date && days > 1 ? new Date(date.getTime() + (days - 1) * DAY) : null;
  const dayText = days > 1 ? `${ordinal(first)} – ${ordinal(first + days - 1)} Day` : `${ordinal(first)} Day`;
  const dateText = date ? (end ? `${short(date)} – ${short(end)}` : short(date)) : "";
  return { dayText, dateText, days };
};
