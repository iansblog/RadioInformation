// Eleventy configuration: https://www.11ty.dev/docs/config/
// Build output goes to _site/, which Cloudflare Pages serves.

import { readFileSync } from "node:fs";
import { checkData } from "./scripts/check-data.js";

const UNIT_TO_METRES = { m: 1, cm: 0.01, mm: 0.001 };

// "160 m" -> 160, "70 cm" -> 0.7. Unknown labels sort last.
function wavelength(label) {
  const match = /^([\d.]+)\s*(m|cm|mm)$/.exec(label);
  return match ? parseFloat(match[1]) * UNIT_TO_METRES[match[2]] : -1;
}

const stripTags = (html) => String(html).replace(/<[^>]*>/g, "").trim();

export default function (eleventyConfig) {
  // Fail the build (locally and on Cloudflare) if any table data is malformed.
  eleventyConfig.on("eleventy.before", () => checkData());
  eleventyConfig.addWatchTarget("./scripts/");

  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });
  eleventyConfig.addPassthroughCopy({
    "src/static/_headers": "_headers",
    "src/static/_redirects": "_redirects",
    "src/static/robots.txt": "robots.txt",
    "src/static/favicon.svg": "favicon.svg",
    "src/static/icons": "icons",
  });
  // Pages Functions live in /functions at the repo root, not in the build output.

  // Distinct values of one column across one or more tables, used to build filter dropdowns.
  // sort: "band" (longest wavelength first), "alpha", or anything else for first-seen order.
  eleventyConfig.addFilter("uniqueColumn", (tables, col, sort) => {
    const values = [...new Set(tables.flatMap((t) => t.rows.map((r) => stripTags(r[col]))))];
    if (sort === "band") values.sort((a, b) => wavelength(b) - wavelength(a));
    if (sort === "alpha") values.sort((a, b) => a.localeCompare(b));
    return values;
  });

  // "2026-12-17" -> "17 December 2026"
  eleventyConfig.addFilter("longDate", (value) =>
    new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),
  );

  eleventyConfig.addFilter("urlencode", (value) => encodeURIComponent(String(value)));

  // Inline the world land outline so its colours follow the light/dark theme.
  const worldPath = /<path d="([^"]+)"/.exec(readFileSync("src/assets/img/world.svg", "utf8"))[1];
  eleventyConfig.addShortcode("worldLand", () => `<path class="land" d="${worldPath}"/>`);

  // Changes on every build so browsers and the service worker pick up new files.
  eleventyConfig.addGlobalData("build", { version: Date.now().toString(36) });

  return {
    dir: { input: "src", includes: "_includes", data: "_data", output: "_site" },
    templateFormats: ["njk", "md"],
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
  };
}
