// Checks the site's data files before every build. Run on its own with `npm test`.
// Any problem stops the build, so mistakes never reach the live site.

import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const TABLES = join(ROOT, "src/_data/tables");
const BAND_LABEL = /^\d+(\.\d+)? (m|cm|mm)$/; // "160 m", "70 cm", "1.2 mm"

export function checkData() {
  const problems = [];

  for (const file of readdirSync(TABLES).filter((f) => f.endsWith(".json"))) {
    let data;
    try {
      data = JSON.parse(readFileSync(join(TABLES, file), "utf8"));
    } catch (e) {
      problems.push(`${file}: not valid JSON (${e.message})`);
      continue;
    }
    if (!Array.isArray(data.tables) || data.tables.length === 0) {
      problems.push(`${file}: needs a non-empty "tables" list`);
      continue;
    }
    data.tables.forEach((table, t) => {
      const where = `${file} table ${t + 1}${table.title ? ` ("${table.title}")` : ""}`;
      const { headers, rows } = table;
      if (!Array.isArray(headers) || headers.some((h) => typeof h !== "string" || !h.trim())) {
        problems.push(`${where}: every header must be a non-empty string`);
        return;
      }
      if (!Array.isArray(rows) || rows.length === 0) {
        problems.push(`${where}: has no rows`);
        return;
      }
      const bandCols = headers.flatMap((h, i) => (h === "Band" ? [i] : []));
      rows.forEach((row, r) => {
        if (!Array.isArray(row) || row.length !== headers.length) {
          problems.push(`${where} row ${r + 1}: has ${row?.length ?? 0} cells, expected ${headers.length}`);
          return;
        }
        row.forEach((cell, c) => {
          if (typeof cell !== "string") problems.push(`${where} row ${r + 1} cell ${c + 1}: must be text`);
        });
        for (const c of bandCols) {
          if (!BAND_LABEL.test(row[c])) {
            problems.push(`${where} row ${r + 1}: band "${row[c]}" should look like "160 m", "70 cm" or "6 mm"`);
          }
        }
        if (!row[0].trim()) problems.push(`${where} row ${r + 1}: first cell is empty`);
      });
    });
  }

  const nav = JSON.parse(readFileSync(join(ROOT, "src/_data/nav.json"), "utf8"));
  for (const item of nav.flatMap((g) => g.items)) {
    const name = item.url.replace(/^\/|\/$/g, "");
    if (!["njk", "md"].some((ext) => existsSync(join(ROOT, "src", `${name}.${ext}`)))) {
      problems.push(`nav.json: "${item.title}" links to ${item.url} but src/${name}.njk does not exist`);
    }
    if (!item.description) problems.push(`nav.json: "${item.title}" needs a description`);
  }

  if (problems.length) {
    throw new Error(`Data check failed:\n  - ${problems.join("\n  - ")}`);
  }
}

// Allow `node scripts/check-data.js`
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    checkData();
    console.log("Data check passed.");
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
