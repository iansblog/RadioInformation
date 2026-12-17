// Cloudflare Worker entry point.
// The built site in _site/ is served as static assets (see wrangler.jsonc), including _headers and
// _redirects. Cloudflare only runs this code for requests that don't match a file, which here means
// the live solar data API; everything else is handed back to the static assets, so unknown paths get
// the site's 404 page.
// Docs: https://developers.cloudflare.com/workers/static-assets/

import { solarResponse } from "./solar.js";

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname === "/api/solar") {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
      }
      return solarResponse();
    }

    return env.ASSETS.fetch(request);
  },
};
