// node frontend/scripts/letterhead.test.mjs
import assert from "node:assert/strict";
import { LETTERHEAD_STYLES, footerShapes, headerShapes, letterheadOf, lighten } from "../src/utils/letterhead.js";

const P = "#FAA61A";
const D = "#0D2D2D";

assert.deepEqual(LETTERHEAD_STYLES.map((s) => s.value), ["wave", "stripes", "bubbles", "frame"]);
assert.equal(letterheadOf("frame"), "frame");
assert.equal(letterheadOf(undefined), "wave");
assert.equal(letterheadOf("zigzag"), "wave");

assert.equal(lighten("#000000", 0.5), "#808080");
assert.equal(lighten("#fff", 0), "#ffffff");
assert.equal(lighten(D, 0), "#0d2d2d");
assert.equal(lighten(D, 1), "#ffffff");

const colours = (shapes) => new Set(shapes.flatMap((s) => [s.fill, s.stroke]).filter(Boolean).map((c) => c.toLowerCase()));
for (const { value } of LETTERHEAD_STYLES) {
  const head = headerShapes(value, P, D);
  const foot = footerShapes(value, P, D);
  assert.ok(Array.isArray(head) && foot.length > 0, `${value}: has a footer`);
  // Only the two brand colours and their tints.
  const all = colours([...head, ...foot]);
  assert.ok(all.has(P.toLowerCase()) && all.has(D.toLowerCase()), `${value}: uses both brand colours`);
  for (const s of [...head, ...foot]) {
    assert.ok(["path", "poly", "circle", "rect"].includes(s.kind), `${value}: known shape`);
    if (s.kind === "poly") s.points.forEach(([x, y]) => assert.ok(x >= 0 && x <= 794 && y >= 0 && y <= 104, `${value}: point inside the box`));
  }
}
assert.equal(headerShapes("bubbles", P, D).length, 0, "Bubbles has a plain white header");
// Brand colours flow through.
assert.ok(colours(headerShapes("wave", "#112233", "#445566")).has("#112233"));

console.log("letterhead tests passed");
