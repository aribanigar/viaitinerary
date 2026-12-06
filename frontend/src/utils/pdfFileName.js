// Itinerary PDF file name: "Guest Name-TRP592618-Itinerary.pdf" (or -Budgeted /
// -Premium for the tier exports). Characters a file system or a download
// header would choke on are dropped. Server copy: web/lib/pdfFileName.js.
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

export default itineraryFileName;
