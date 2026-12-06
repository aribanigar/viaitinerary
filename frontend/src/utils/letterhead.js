// Signature template letterheads (Settings → Branding → Letterhead style).
// Each style is a list of plain shapes in the agency's two brand colours,
// drawn by <LetterheadArt> (components/dashboard/LetterheadArt.jsx) behind the
// logo and contacts. Header box 794 × 104 px, footer box 794 × 84 px (A4
// width at 96 dpi). Pure data, so plain Node can test it
// (frontend/scripts/letterhead.test.mjs).

export const LETTERHEAD_STYLES = [
  { value: "wave", label: "Wave" },
  { value: "stripes", label: "Stripes" },
  { value: "bubbles", label: "Bubbles" },
  { value: "frame", label: "Frame" },
];

export const HEADER_BOX = { w: 794, h: 104 };
export const FOOTER_BOX = { w: 794, h: 84 };

/** Unknown / empty → "wave". */
export const letterheadOf = (value) =>
  LETTERHEAD_STYLES.some((s) => s.value === value) ? value : "wave";

/** A colour mixed toward white: lighten("#0D2D2D", 0.5) is half way. */
export const lighten = (hex, amount) => {
  const raw = String(hex || "").replace("#", "");
  const full = raw.length === 3 ? [...raw].map((c) => c + c).join("") : raw.padEnd(6, "0").slice(0, 6);
  const out = [0, 2, 4].map((at) => {
    const c = parseInt(full.slice(at, at + 2), 16);
    const v = Number.isNaN(c) ? 0 : c;
    return Math.round(v + (255 - v) * amount);
  });
  return `#${out.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
};

// Shapes: { kind: "path", d, fill?, stroke?, width? } | { kind: "poly", points: [[x,y],…], fill }
//         | { kind: "circle", x, y, r, fill?, stroke?, width? } | { kind: "rect", x, y, w, h, fill }
const poly = (fill, ...points) => ({ kind: "poly", points, fill });
const path = (d, style) => ({ kind: "path", d, ...style });
const dot = (x, y, r, style) => ({ kind: "circle", x, y, r, ...style });

/** A parallelogram band leaning right, from x on the top edge, `w` wide, between y0 and y1. */
const band = (x, w, y0, y1, lean, fill) =>
  poly(fill, [x, y0], [x + w, y0], [x + w - lean, y1], [x - lean, y1]);

const header = {
  // A dark sweep from the top edge down into the left corner, a lighter layer
  // inside it and a primary line along its lower edge.
  wave: (p, d) => [
    path("M0 0H794V18H330C190 18 70 44 0 104Z", { fill: d }),
    path("M0 0H794V10H330C190 10 70 34 0 92Z", { fill: lighten(d, 0.25) }),
    path("M0 0H794V4H330C190 4 70 26 0 80Z", { fill: d }),
    path("M2 104C72 44 192 18 330 18H794", { stroke: p, width: 4 }),
  ],
  // Leaning bars: a tall primary corner on the left, then a row of tints
  // along the top running from primary into dark.
  stripes: (p, d) => [
    poly(p, [0, 0], [86, 0], [14, 104], [0, 104]),
    poly(lighten(p, 0.45), [98, 0], [118, 0], [46, 104], [26, 104]),
    band(130, 84, 0, 34, 24, lighten(p, 0.55)),
    band(214, 76, 0, 34, 24, lighten(p, 0.25)),
    band(290, 76, 0, 34, 24, p),
    band(392, 108, 0, 34, 24, d),
    band(500, 100, 0, 34, 24, lighten(d, 0.35)),
    band(600, 100, 0, 34, 24, lighten(d, 0.6)),
    poly(lighten(d, 0.8), [700, 0], [794, 0], [794, 34], [676, 34]),
  ],
  // Plain white header: the logo and contacts carry it.
  bubbles: () => [],
  // A dark tab in the top-left corner for a white logo.
  frame: (p, d) => [path("M10 26H218Q238 26 238 46V78Q238 96 220 96H10Z", { fill: d })],
};

const footer = {
  // The header's sweep turned round: rising into the bottom-right corner.
  wave: (p, d) => [
    path("M0 60H500C620 60 730 44 794 0V84H0Z", { fill: d }),
    path("M0 70H500C624 70 734 54 794 12V84H0Z", { fill: lighten(d, 0.25) }),
    path("M0 78H500C626 78 736 64 794 26V84H0Z", { fill: d }),
    path("M0 60H500C620 60 730 44 792 2", { stroke: p, width: 4 }),
  ],
  stripes: (p, d) => [
    poly(lighten(d, 0.8), [0, 50], [112, 50], [88, 84], [0, 84]),
    band(112, 100, 50, 84, 24, lighten(d, 0.6)),
    band(212, 100, 50, 84, 24, lighten(d, 0.35)),
    band(312, 106, 50, 84, 24, d),
    band(444, 84, 50, 84, 24, p),
    band(528, 76, 50, 84, 24, lighten(p, 0.25)),
    band(604, 76, 50, 84, 24, lighten(p, 0.55)),
    poly(p, [794, 0], [794, 84], [708, 84]),
    poly(lighten(p, 0.45), [782, 0], [794, 0], [794, 4], [726, 84], [700, 84]),
  ],
  // Solid dark, ringed primary and small primary circles along the foot.
  bubbles: (p, d) => [
    ...[[60, 74, 10], [150, 94, 34], [330, 80, 9], [470, 96, 22], [610, 76, 9], [700, 94, 30]].map(([x, y, r]) =>
      dot(x, y, r, { fill: d }),
    ),
    ...[[20, 90, 26], [260, 72, 16], [400, 94, 20], [545, 62, 15], [772, 72, 18]].map(([x, y, r]) =>
      dot(x, y, r, { stroke: p, width: 4 }),
    ),
    dot(210, 44, 6, { fill: p }),
    dot(640, 34, 5, { fill: p }),
  ],
  // A dark bar with a primary strip (pointed at the right) laid over it.
  frame: (p, d) => [
    { kind: "rect", x: 10, y: 26, w: 774, h: 36, fill: d },
    poly(p, [40, 14], [736, 14], [756, 36], [736, 58], [40, 58]),
  ],
};

/** Header shapes for a style in the agency's primary / dark colours. */
export const headerShapes = (style, primary, dark) => header[letterheadOf(style)](primary, dark);

/** Footer shapes for a style in the agency's primary / dark colours. */
export const footerShapes = (style, primary, dark) => footer[letterheadOf(style)](primary, dark);

/**
 * A white copy of a (transparent) logo as a PNG data URL, for the Frame
 * style's dark tab. Drawn on a canvas so the PDF export keeps it (html2canvas
 * ignores CSS filters). Resolves null when the image can't be read.
 */
export const whiteLogo = (src) =>
  new Promise((resolve) => {
    if (!src || typeof Image === "undefined") return resolve(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        ctx.globalCompositeOperation = "source-in";
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
