// Calculators page. Each <section data-calc="name"> recalculates whenever one of its inputs changes.

const fmt = (n, dp = 2) => (Number.isFinite(n) ? n.toLocaleString("en-GB", { maximumFractionDigits: dp, minimumFractionDigits: dp }) : "–");
const num = (form, name) => parseFloat(form.querySelector(`[name="${name}"]`)?.value);
const out = (form, name, text) => { const el = form.querySelector(`[data-out="${name}"]`); if (el) el.textContent = text; };

function length(m) {
  if (!Number.isFinite(m) || m <= 0) return "–";
  const feet = m * 3.28084;
  return m >= 1 ? `${fmt(m)} m (${fmt(feet, 1)} ft)` : `${fmt(m * 100, 1)} cm (${fmt(feet * 12, 1)} in)`;
}
const watts = (w) => (w >= 1 ? `${fmt(w, w >= 100 ? 0 : 1)} W` : `${fmt(w * 1000, 0)} mW`);

// ---- Coax: matched loss in dB per 100 m = a·√f + b·f (f in MHz) -------------------------------
// LMR figures use Times Microwave's published coefficients; the others are fitted to typical datasheet values.
const CABLES = {
  rg58: { a: 1.369, b: 0.0173 },
  rg213: { a: 0.622, b: 0.00355 },
  ecoflex10: { a: 0.381, b: 0.00225 },
  lmr240: { a: 0.7943, b: 0.00108 },
  lmr400: { a: 0.4012, b: 0.000853 },
};

// ---- Maidenhead ------------------------------------------------------------------------------
function toLocator(lat, lon) {
  if (!(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180)) return null;
  let x = lon + 180, y = Math.min(lat + 90, 179.9999999);
  const A = "ABCDEFGHIJKLMNOPQR", a = "abcdefghijklmnopqrstuvwx";
  const f1 = A[Math.floor(x / 20)] + A[Math.floor(y / 10)];
  x %= 20; y %= 10;
  const f2 = `${Math.floor(x / 2)}${Math.floor(y)}`;
  x %= 2; y %= 1;
  const f3 = a[Math.floor(x * 12)] + a[Math.floor(y * 24)];
  return f1 + f2 + f3;
}

// Centre of a 4, 6 or 8 character locator, as [lat, lon].
function fromLocator(loc) {
  const s = loc.trim().toUpperCase();
  if (!/^[A-R]{2}\d{2}([A-X]{2}(\d{2})?)?$/.test(s)) return null;
  let lon = (s.charCodeAt(0) - 65) * 20 - 180 + Number(s[2]) * 2;
  let lat = (s.charCodeAt(1) - 65) * 10 - 90 + Number(s[3]);
  let w = 2, h = 1;
  if (s.length >= 6) {
    w = 2 / 24; h = 1 / 24;
    lon += (s.charCodeAt(4) - 65) * w;
    lat += (s.charCodeAt(5) - 65) * h;
  }
  if (s.length === 8) {
    w /= 10; h /= 10;
    lon += Number(s[6]) * w;
    lat += Number(s[7]) * h;
  }
  return [lat + h / 2, lon + w / 2];
}

function distanceBearing([lat1, lon1], [lat2, lon2]) {
  const r = Math.PI / 180, R = 6371;
  const φ1 = lat1 * r, φ2 = lat2 * r, Δφ = (lat2 - lat1) * r, Δλ = (lon2 - lon1) * r;
  const h = Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  const km = 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return { km, bearing: ((Math.atan2(y, x) / r) + 360) % 360 };
}

// ---- Calculators -----------------------------------------------------------------------------
const calcs = {
  antenna(form) {
    const f = num(form, "f");
    const ok = f > 0;
    out(form, "dipole", ok ? length(143 / f) : "–");
    out(form, "leg", ok ? length(71.5 / f) : "–");
    out(form, "vertical", ok ? length(71.5 / f) : "–");
    out(form, "efhw", ok ? length(143 / f) : "–");
    out(form, "loop", ok ? length(306 / f) : "–");
  },

  power(form) {
    const w = num(form, "w"), loss = num(form, "loss") || 0, gain = num(form, "gain") || 0;
    if (!(w > 0)) {
      ["dbw", "eirp", "erp", "emf"].forEach((k) => out(form, k, k === "emf" ? "" : "–"));
      return;
    }
    const dbw = 10 * Math.log10(w);
    const eirpDbw = dbw - loss + gain;
    const eirp = 10 ** (eirpDbw / 10), erp = 10 ** ((eirpDbw - 2.15) / 10);
    out(form, "dbw", `${fmt(dbw, 1)} dBW · ${fmt(dbw + 30, 1)} dBm`);
    out(form, "eirp", `${watts(eirp)} (${fmt(eirpDbw, 1)} dBW)`);
    out(form, "erp", `${watts(erp)} (${fmt(eirpDbw - 2.15, 1)} dBW)`);
    out(form, "emf", eirp > 10
      ? "Above 10 W EIRP: your licence requires an EMF assessment for this setup."
      : "At or below 10 W EIRP: below the licence threshold for EMF assessment.");
    form.querySelector('[data-out="emf"]').classList.toggle("is-warning", eirp > 10);
  },

  swr(form) {
    const s = num(form, "swr");
    if (s >= 1) {
      const g = (s - 1) / (s + 1);
      out(form, "rl", g === 0 ? "∞ dB (perfect match)" : `${fmt(-20 * Math.log10(g), 1)} dB`);
      out(form, "refl", `${fmt(g * g * 100, 1)} %`);
      out(form, "ml", `${fmt(-10 * Math.log10(1 - g * g), 2)} dB`);
    } else ["rl", "refl", "ml"].forEach((k) => out(form, k, "–"));
    const fwd = num(form, "fwd"), rev = num(form, "rev");
    if (fwd > 0 && rev >= 0 && rev < fwd) {
      const g = Math.sqrt(rev / fwd);
      out(form, "swrFromPower", `${fmt((1 + g) / (1 - g), 2)} : 1`);
    } else out(form, "swrFromPower", fwd > 0 && rev >= fwd ? "Reflected must be less than forward" : "Enter both powers");
  },

  coax(form) {
    const c = CABLES[form.querySelector('[name="cable"]').value];
    const f = num(form, "f"), len = num(form, "len");
    if (!(f > 0 && len >= 0)) return ["loss", "pct"].forEach((k) => out(form, k, "–"));
    const db = (c.a * Math.sqrt(f) + c.b * f) * (len / 100);
    out(form, "loss", `${fmt(db, 2)} dB`);
    out(form, "pct", `${fmt(100 * 10 ** (-db / 10), 0)} %`);
  },

  locator(form) {
    const loc = toLocator(num(form, "lat"), num(form, "lon"));
    out(form, "loc", loc || "Check latitude and longitude");
    const a = fromLocator(form.querySelector('[name="from"]').value);
    const b = fromLocator(form.querySelector('[name="to"]').value);
    if (a && b) {
      const { km, bearing } = distanceBearing(a, b);
      out(form, "dist", `${fmt(km, 0)} km (${fmt(km * 0.621371, 0)} miles)`);
      out(form, "brg", `${fmt(bearing, 0)}°`);
    } else {
      out(form, "dist", "Enter two locators, e.g. IO91 or IO91wm");
      out(form, "brg", "–");
    }
  },
};

document.querySelectorAll("[data-calc]").forEach((section) => {
  const run = () => calcs[section.dataset.calc](section);
  section.addEventListener("input", run);
  section.addEventListener("change", run);
  run();
});

// "Use my location": needs HTTPS (fine on Cloudflare) or localhost.
document.querySelector("[data-geolocate]")?.addEventListener("click", () => {
  const form = document.querySelector('[data-calc="locator"]');
  if (!("geolocation" in navigator) || !window.isSecureContext) {
    out(form, "geoStatus", "Location is only available over HTTPS. Enter latitude and longitude instead.");
    return;
  }
  out(form, "geoStatus", "Finding your location…");
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      form.querySelector('[name="lat"]').value = coords.latitude.toFixed(5);
      form.querySelector('[name="lon"]').value = coords.longitude.toFixed(5);
      out(form, "geoStatus", `Located to within about ${Math.round(coords.accuracy)} m.`);
      const loc = toLocator(coords.latitude, coords.longitude);
      if (loc) form.querySelector('[name="from"]').value = loc;
      calcs.locator(form);
    },
    () => out(form, "geoStatus", "Could not get your location. Check the browser's permission, or enter it by hand."),
    { enableHighAccuracy: false, timeout: 10000 },
  );
});
