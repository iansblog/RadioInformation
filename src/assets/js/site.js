// Theme toggle, mobile menu and table filters. No dependencies.

// ---- Theme -------------------------------------------------------------
const root = document.documentElement;
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
const currentTheme = () => root.dataset.theme || (systemDark.matches ? "dark" : "light");

document.querySelector(".theme-toggle")?.addEventListener("click", () => {
  const next = currentTheme() === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch (e) {}
});

// ---- Mobile menu -------------------------------------------------------
const navToggle = document.querySelector(".nav-toggle");
const backdrop = document.querySelector(".nav-backdrop");

function setMenu(open) {
  document.body.classList.toggle("nav-open", open);
  navToggle.setAttribute("aria-expanded", String(open));
  navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  backdrop.hidden = !open;
}

navToggle?.addEventListener("click", () => setMenu(!document.body.classList.contains("nav-open")));
backdrop?.addEventListener("click", () => setMenu(false));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("nav-open")) {
    setMenu(false);
    navToggle.focus();
  }
});

// ---- Table filters -----------------------------------------------------
// A .filter-bar holds dropdowns (select[data-col]) that match a column's text exactly,
// plus a search box that matches anywhere in the row. data-filter-target selects the tables.
document.querySelectorAll(".filter-bar").forEach((bar) => {
  const tables = document.querySelectorAll(bar.dataset.filterTarget);
  const selects = [...bar.querySelectorAll("select[data-col]")];
  const search = bar.querySelector('input[type="search"]');
  const status = bar.querySelector(".filter-status");
  const totalRows = [...tables].reduce((n, t) => n + t.tBodies[0].rows.length, 0);

  function apply() {
    const query = search ? search.value.trim().toLowerCase() : "";
    let shown = 0;

    tables.forEach((table) => {
      let shownHere = 0;
      for (const row of table.tBodies[0].rows) {
        const match =
          selects.every((s) => !s.value || row.cells[s.dataset.col].textContent.trim() === s.value) &&
          (!query || row.textContent.toLowerCase().includes(query));
        row.hidden = !match;
        if (match) shownHere++;
      }
      const empty = table.closest(".table-section")?.querySelector(".empty");
      if (empty) empty.hidden = shownHere > 0;
      shown += shownHere;
    });

    status.textContent = shown === totalRows ? `${totalRows} rows` : `Showing ${shown} of ${totalRows} rows`;
  }

  bar.addEventListener("input", apply);
  bar.addEventListener("submit", (e) => e.preventDefault());
  bar.addEventListener("reset", () => setTimeout(apply));
  apply();
});

// ---- Offline support -----------------------------------------------------
// The service worker saves every page so the site keeps working without a connection.
if ("serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}

// ---- Print buttons -------------------------------------------------------
document.querySelectorAll("[data-print]").forEach((button) => button.addEventListener("click", () => window.print()));

// ---- Wall chart picker ---------------------------------------------------
document.querySelector(".chart-picker")?.addEventListener("change", (e) => {
  if (e.target.name !== "licence") return;
  document.querySelectorAll(".wall-chart").forEach((chart) => { chart.hidden = chart.id !== e.target.value; });
});

// ---- Scroll progress and reveal ------------------------------------------
// A hairline under the top bar shows how far down the page you are.
const progress = document.querySelector(".scroll-progress");
if (progress) {
  let queued = false;
  const update = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    queued = false;
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

// Sections marked .reveal fade in as they scroll into view. The CSS only hides them once this class is
// set, and only when the visitor hasn't asked for reduced motion, so nothing is lost without scripts.
const reveals = document.querySelectorAll(".reveal");
if (reveals.length && "IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
  }, { rootMargin: "0px 0px -8% 0px" });
  reveals.forEach((el) => {
    if (el.getBoundingClientRect().top < innerHeight) el.classList.add("is-in"); // already on screen
    io.observe(el);
  });
  root.classList.add("reveal-ready");
}
