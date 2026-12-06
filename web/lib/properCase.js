// Display-only Proper Case for hotel / city / room type / meal plan / route /
// vehicle text in the itinerary templates: "super_deluxe" → "Super Deluxe",
// "map" → "MAP". Words the agent already capitalised ("McLeod", "AC") are left
// exactly as typed. Stored values are never changed.
// Client copy: frontend/src/utils/properCase.js — keep the two in step.
const UPPER = new Set(["ap", "cp", "ep", "map", "ac", "suv"]);

export const properCase = (value) =>
  String(value ?? "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\p{L}\p{N}'’]+/gu, (word) =>
      word !== word.toLowerCase()
        ? word
        : UPPER.has(word)
          ? word.toUpperCase()
          : word.charAt(0).toUpperCase() + word.slice(1),
    );

export default properCase;
