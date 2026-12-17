// Home page: UTC clock, day/night (grey line) map and live solar conditions.

// ---- Clock ---------------------------------------------------------------------------------------
const pad = (n) => String(n).padStart(2, "0");
const utcTime = document.querySelector("[data-utc-time]");
const utcDate = document.querySelector("[data-utc-date]");
const localTime = document.querySelector("[data-local-time]");
const telemetry = document.querySelector("[data-telemetry]");

function tick() {
  const now = new Date();
  utcTime.textContent = `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())}`;
  utcDate.textContent = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  localTime.textContent = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (telemetry) telemetry.textContent = `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())} UTC`;
}

// ---- Grey line -----------------------------------------------------------------------------------
// Low-precision solar position (accurate to well under a degree), from the US Naval Observatory's approximation.
function subsolarPoint(date) {
  const r = Math.PI / 180;
  const d = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / 86400000;
  const g = (357.529 + 0.98560028 * d) * r;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * r;
  const e = (23.439 - 0.00000036 * d) * r;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / r;
  const decl = Math.asin(Math.sin(e) * Math.sin(L)) / r;
  let eqt = (q - ra) / 15; // equation of time, hours
  eqt = ((eqt + 12) % 24 + 24) % 24 - 12;
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  let lon = -15 * (hours - 12 + eqt);
  lon = ((lon + 180) % 360 + 360) % 360 - 180;
  return { lat: decl, lon };
}

const night = document.querySelector("[data-night]");
const sun = document.querySelector("[data-sun]");
const sunRing = document.querySelector("[data-sun-ring]");
const terminator = document.querySelector("[data-terminator]");

function drawGreyline() {
  const r = Math.PI / 180;
  const { lat: decl, lon: sunLon } = subsolarPoint(new Date());
  const tanDecl = Math.tan((Math.abs(decl) < 0.1 ? 0.1 * Math.sign(decl || 1) : decl) * r);
  const points = [];
  for (let lon = -180; lon <= 180; lon += 2) {
    const lat = Math.atan(-Math.cos((lon - sunLon) * r) / tanDecl) / r;
    points.push(`${(lon + 180).toFixed(1)} ${(90 - lat).toFixed(1)}`);
  }
  // Night covers the pole tilted away from the sun.
  const edge = decl > 0 ? "360 180 L0 180" : "360 0 L0 0";
  night.setAttribute("d", `M${points.join(" L")} L${edge} Z`);
  terminator?.setAttribute("d", `M${points.join(" L")}`);
  for (const el of [sun, sunRing]) {
    el?.setAttribute("cx", (sunLon + 180).toFixed(1));
    el?.setAttribute("cy", (90 - decl).toFixed(1));
  }
}

// ---- Sun times for London -------------------------------------------------------------------------
// Dawn and dusk are civil twilight (sun 6° below the horizon), roughly the grey-line window.
const LONDON = { lat: 51.5074, lon: -0.1278 };

function sunTimes(date, lat, lon) {
  const r = Math.PI / 180;
  const d = (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12) - Date.UTC(2000, 0, 1, 12)) / 86400000;
  const g = (357.529 + 0.98560028 * d) * r;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * r;
  const e = (23.439 - 0.00000036 * d) * r;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / r;
  const decl = Math.asin(Math.sin(e) * Math.sin(L));
  let eqt = (q - ra) / 15;
  eqt = ((eqt + 12) % 24 + 24) % 24 - 12;
  const noon = 12 - lon / 15 - eqt; // hours, UTC
  const at = (altitude) => {
    const cosH = (Math.sin(altitude * r) - Math.sin(lat * r) * Math.sin(decl)) / (Math.cos(lat * r) * Math.cos(decl));
    if (cosH < -1 || cosH > 1) return [null, null]; // sun never reaches that altitude today
    const H = Math.acos(cosH) / r / 15;
    return [noon - H, noon + H];
  };
  const [rise, set] = at(-0.833);
  const [dawn, dusk] = at(-6);
  return { dawn, rise, set, dusk };
}

function hhmm(hours) {
  if (hours == null) return "–";
  const mins = ((Math.round(hours * 60) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
}

function showSunTimes() {
  const times = sunTimes(new Date(), LONDON.lat, LONDON.lon);
  document.querySelectorAll("[data-sun-time]").forEach((el) => { el.textContent = hhmm(times[el.dataset.sunTime]); });
}

if (utcTime) {
  tick();
  showSunTimes();
  setInterval(showSunTimes, 3600000);
  drawGreyline();
  setInterval(tick, 1000);
  setInterval(drawGreyline, 60000);
}

// ---- Live conditions -----------------------------------------------------------------------------
// /api/solar is a Cloudflare Pages Function. If it is unavailable (for example on a local dev server)
// the HamQSL image stays visible instead.
const widget = document.querySelector("[data-solar]");

async function loadSolar() {
  try {
    const res = await fetch("/api/solar", { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    if (!data.solarFlux) throw new Error("no data");

    widget.querySelectorAll("[data-field]").forEach((el) => {
      el.textContent = data[el.dataset.field] || "–";
    });
    const rows = {};
    for (const b of data.bands) (rows[b.name] ??= {})[b.time] = b.condition;
    const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
    const badge = (c) => `<span class="cond cond-${esc(c).toLowerCase()}">${esc(c) || "–"}</span>`;
    widget.querySelector("[data-bands]").innerHTML = Object.entries(rows)
      .map(([name, t]) => `<tr><th scope="row">${esc(name).replace("-", " – ")}</th><td>${badge(t.day)}</td><td>${badge(t.night)}</td></tr>`)
      .join("");
    widget.querySelector(".solar-live").hidden = false;
    widget.querySelector(".solar-fallback").hidden = true;
  } catch {
    // Keep the image fallback.
  }
}
if (widget) loadSolar();
