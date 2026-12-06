// Itinerary PDF file name: "Guest Name-TRP592618-Itinerary.pdf".
// Client copy: frontend/src/utils/pdfFileName.js — keep the two in step.
export const itineraryFileName = (clientName, tripId, kind = "Itinerary") => {
  const parts = [String(clientName || "").trim(), String(tripId || "").trim(), kind].filter(Boolean);
  const name = parts
    .join("-")
    .replace(/[^\p{L}\p{N} ._-]+/gu, "")
    .slice(0, 120)
    .replace(/\s+/g, " ")
    .trim();
  return `${name || "Itinerary"}.pdf`;
};

/** Content-Disposition with an ASCII fallback and the full UTF-8 name. */
export const contentDisposition = (type, filename) => {
  const ascii = filename.normalize("NFKD").replace(/[^\x20-\x7e]/g, "").replace(/["\\]/g, "");
  return `${type}; filename="${ascii || "Itinerary.pdf"}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
};
