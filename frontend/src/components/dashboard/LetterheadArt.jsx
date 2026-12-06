import React from "react";

// Draws letterhead shapes (utils/letterhead.js) as an inline SVG filling its
// box. Inline (not an <img>) so html2canvas captures it in the PDF export.

const LetterheadArt = ({ shapes, box, style }) => {
  if (!shapes?.length) return null;
  return (
    <svg
      viewBox={`0 0 ${box.w} ${box.h}`}
      preserveAspectRatio="none"
      width="100%"
      height="100%"
      style={{ position: "absolute", inset: 0, display: "block", ...style }}
      aria-hidden="true"
    >
      {shapes.map((s, i) => {
        const paint = { fill: s.fill || "none", stroke: s.stroke, strokeWidth: s.width };
        if (s.kind === "path") return <path key={i} d={s.d} {...paint} />;
        if (s.kind === "poly") return <polygon key={i} points={s.points.map((pt) => pt.join(",")).join(" ")} {...paint} />;
        if (s.kind === "circle") return <circle key={i} cx={s.x} cy={s.y} r={s.r} {...paint} />;
        if (s.kind === "rect") return <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} {...paint} />;
        return null;
      })}
    </svg>
  );
};

export default LetterheadArt;
