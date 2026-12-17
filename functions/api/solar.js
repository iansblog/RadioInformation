// Cloudflare Pages Function: GET /api/solar
// Fetches HamQSL's solar XML (by N0NBH), converts it to JSON and caches it at the edge for 30 minutes,
// so the home page can show live conditions as text without hotlinking an image.
// Docs: https://developers.cloudflare.com/pages/functions/

const SOURCE = "https://www.hamqsl.com/solarxml.php";
const CACHE_SECONDS = 1800;

const text = (xml, tag) => {
  const m = new RegExp(`<${tag}>\\s*([^<]*?)\\s*</${tag}>`).exec(xml);
  return m ? m[1] : null;
};

export function parseSolar(xml) {
  const bands = [...xml.matchAll(/<band name="([^"]+)" time="(day|night)">\s*([^<]*?)\s*<\/band>/g)].map(
    ([, name, time, condition]) => ({ name, time, condition }),
  );
  const vhf = [...xml.matchAll(/<phenomenon name="([^"]+)" location="([^"]+)">\s*([^<]*?)\s*<\/phenomenon>/g)].map(
    ([, name, location, condition]) => ({ name, location, condition }),
  );
  return {
    updated: text(xml, "updated"),
    solarFlux: text(xml, "solarflux"),
    aIndex: text(xml, "aindex"),
    kIndex: text(xml, "kindex"),
    xray: text(xml, "xray"),
    sunspots: text(xml, "sunspots"),
    solarWind: text(xml, "solarwind"),
    magneticField: text(xml, "magneticfield"),
    geomagField: text(xml, "geomagfield"),
    signalNoise: text(xml, "signalnoise"),
    aurora: text(xml, "aurora"),
    bands,
    vhf,
    source: "HamQSL.com (N0NBH)",
  };
}

export async function onRequestGet() {
  try {
    const res = await fetch(SOURCE, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; amateur-radio-info-site)" },
      cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true },
    });
    if (!res.ok) throw new Error(`HamQSL returned ${res.status}`);
    const data = parseSolar(await res.text());
    if (!data.solarFlux) throw new Error("Unexpected response from HamQSL");
    return Response.json(data, {
      headers: { "Cache-Control": `public, max-age=${CACHE_SECONDS}` },
    });
  } catch (err) {
    return Response.json({ error: String(err.message || err) }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
