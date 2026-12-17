// Halftone artwork, generated at build time so visitors get small static SVGs and no runtime graphics code.
//  - cloudsSvg(): a dot-matrix cloudscape that tiles seamlessly left-to-right (so CSS can drift it)
//  - worldDots(): land as a grid of dots, from the Natural Earth outline in src/assets/img/world.svg

import { readFileSync } from "node:fs";

const PALETTE = { ivory: "#EFECE0", silver: "#A4AAB8", cobalt: "#2B4168", mist: "#5B606B" };

// ---- Periodic value noise --------------------------------------------------------------------
function hash(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const smooth = (t) => t * t * (3 - 2 * t);

// Value noise that repeats every `period` lattice cells horizontally.
function noise(x, y, period, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = smooth(x - xi), yf = smooth(y - yi);
  const wrap = (v) => ((v % period) + period) % period;
  const a = hash(wrap(xi), yi, seed), b = hash(wrap(xi + 1), yi, seed);
  const c = hash(wrap(xi), yi + 1, seed), d = hash(wrap(xi + 1), yi + 1, seed);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}

// 5-octave fractal noise; u in [0,1) wraps horizontally.
function fbm(u, v, baseCells, seed) {
  let sum = 0, amp = 0.5, norm = 0;
  for (let o = 0; o < 5; o++) {
    const cells = baseCells * 2 ** o;
    sum += amp * noise(u * cells, v * cells, cells, seed + o * 17);
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);

/**
 * Halftone cloud band.
 * options: width, height, pitch (dot spacing), seed, rise (0 = clouds fill the band, 1 = clouds bloom from the bottom),
 *          tone: "dark" (ivory/silver/cobalt dots for obsidian panels) or "light" (cobalt/slate dots for paper)
 */
export function cloudsSvg({ width = 1200, height = 320, pitch = 10, seed = 7, rise = 0.85, tone = "dark" } = {}) {
  const cols = Math.round(width / pitch), rows = Math.round(height / pitch);
  const groups = tone === "dark"
    ? { hi: { fill: PALETTE.ivory, d: [] }, mid: { fill: PALETTE.silver, d: [] }, lo: { fill: PALETTE.cobalt, d: [] } }
    : { hi: { fill: PALETTE.cobalt, d: [] }, mid: { fill: PALETTE.cobalt, d: [], opacity: 0.55 }, lo: { fill: PALETTE.mist, d: [], opacity: 0.35 } };

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const u = i / cols, v = j / rows;
      // Domain warp: displace the lookup by another noise field for billowing shapes.
      const aspect = (height / width) * 2;
      const wu = u + 0.12 * (fbm(u, v * aspect + 3.1, 2, seed + 101) - 0.5);
      const wv = v + 0.45 * (fbm(u, v * aspect + 7.7, 2, seed + 202) - 0.5);
      const n = fbm(((wu % 1) + 1) % 1, wv * aspect, 3, seed);
      const lift = rise ? Math.min(1, Math.max(0, (v - (1 - rise)) / rise)) ** 1.4 : 0.55; // denser towards the bottom
      let b = (n - 0.5) * 2.2 + lift * 1.1 - 0.35;
      b = Math.min(1, Math.max(0, b));
      if (b < 0.04 + BAYER[(j % 4) * 4 + (i % 4)] * 0.3) continue; // ordered dither in the faint midtones
      const r = Math.max(0.6, (pitch / 2) * 0.92 * Math.sqrt(b));
      const g = b > 0.66 ? groups.hi : b > 0.36 ? groups.mid : groups.lo;
      const cx = (i + 0.5) * pitch, cy = (j + 0.5) * pitch;
      g.d.push(`M${(cx - r).toFixed(1)} ${cy.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0`);
    }
  }
  const paths = Object.values(groups)
    .filter((g) => g.d.length)
    .map((g) => `<path fill="${g.fill}"${g.opacity ? ` fill-opacity="${g.opacity}"` : ""} d="${g.d.join("")}"/>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols * pitch} ${rows * pitch}" width="${cols * pitch}" height="${rows * pitch}" preserveAspectRatio="xMidYMax slice">${paths}</svg>\n`;
}

// ---- Dotted world map ------------------------------------------------------------------------
function parseRings(svgPath) {
  return svgPath.split("M").filter(Boolean).map((ring) =>
    ring.replace(/Z$/, "").split("L").map((pt) => pt.trim().split(/\s+/).map(Number)),
  );
}

function inside(x, y, rings) {
  let isIn = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) isIn = !isIn;
    }
  }
  return isIn;
}

/** Path data for land dots on a 360 x 180 equirectangular grid (draw with round caps and a stroke width). */
export function worldDots(worldSvgFile, step = 2.5) {
  const d = /<path d="([^"]+)"/.exec(readFileSync(worldSvgFile, "utf8"))[1];
  const rings = parseRings(d);
  const out = [];
  for (let y = step / 2; y < 180; y += step) {
    for (let x = step / 2; x < 360; x += step) {
      if (inside(x, y, rings)) out.push(`M${+x.toFixed(2)} ${+y.toFixed(2)}h0`);
    }
  }
  return out.join("");
}
