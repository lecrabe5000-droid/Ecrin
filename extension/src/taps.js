// A tap belongs to the screen you were looking at when you made it. On a busy phone a second tap could arrive after the
// next page had opened, and press whatever was now under the finger (a coin in a list, another button): such a tap
// does nothing. This file only keeps the book of presses; popup.js says which screen is showing.
export function tapBook({ near = 16, keep = 10_000 } = {}) {
  let screen = "", since = 0; const downs = [];
  return {
    /** Another screen is being drawn. Until `shown` is called, nobody has seen it yet. */
    open(key) { if (key === screen) return false; screen = key; since = Infinity; return true; },
    shown(key, now) { if (key === screen && since === Infinity) since = now; },
    /** A finger lands at time t (when it touched), noticed at `now`. Nobody reacts to a new screen within 60 ms. */
    down(p, t, now) { downs.push({ ...p, now, key: t < since + 60 ? null : screen }); if (downs.length > 12) downs.shift(); },
    cancel(id) { const i = downs.findLastIndex((d) => d.id === id); if (i >= 0) downs.splice(i, 1); },
    /** Was the press behind this click made on another screen than the one showing? */
    late(x, y, now) {
      const i = downs.findLastIndex((d) => now - d.now < keep && Math.hypot(d.x - x, d.y - y) < near); if (i < 0) return false;
      const [d] = downs.splice(i, 1); return d.key !== screen;
    },
  };
}
