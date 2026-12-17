# Amateur Radio Information

Quick-reference tables for UK radio amateurs: band plans, calling frequencies, propagation, digital modes, SDR and EMF guidance.

Live site: [amatureradio.26580.co.uk](https://amatureradio.26580.co.uk)

Band information is summarised from Ofcom's
[amateur radio licence terms](https://www.ofcom.org.uk/siteassets/resources/documents/spectrum/emf/emf-amateur-licence-terms-and-conditions.pdf?v=368354).

The site is built with [Eleventy](https://www.11ty.dev/) into plain static HTML, CSS and a little JavaScript.
It is hosted on Cloudflare Workers, which serves the built pages and runs one small API for live solar data.

## Project layout

```
src/
  _data/
    site.json          Site name, URLs, contact details
    nav.json           Menu sections and page descriptions (also used for the home page list)
    liveTools.json     Links on the Live Tools page
    tables/*.json      Table data for each page; edit these to correct or add rows
  _includes/
    layouts/base.njk   Shared page layout: header, menu, sources box, footer
    macros/tables.njk  Table, filter bar and solar widget components
    partials/mark.njk  The dotted logo
  assets/css/site.css  All styles (light and dark themes, print and wall charts)
  assets/js/           Theme, menu, filters, calculators, home page clock/map/live data
  assets/img/world.svg World map for the grey line (Natural Earth, public domain)
  assets/fonts/        Self-hosted fonts (SIL Open Font Licence, see LICENSES.txt)
  static/              Copied as-is: _headers, _redirects, robots.txt, favicon, app icons
  sw.njk               Service worker, so the site works offline
  manifest.njk         Web app manifest (install to home screen)
  *.njk                One file per page
worker/index.js        Worker entry point: answers /api/solar, hands everything else to the static site
worker/solar.js        Fetches HamQSL's solar data, converts it to JSON and caches it for 30 minutes
wrangler.jsonc         Cloudflare Workers configuration (Worker name, entry point, static assets folder)
scripts/check-data.js  Checks all table data; runs before every build
scripts/halftone.js    Draws the halftone cloud artwork (into _site/img/) and the dotted world map at build time
eleventy.config.js     Eleventy configuration
```

### Editing content

Each table lives in `src/_data/tables/<page>.json` as a list of headers and rows. Cells may contain HTML links.
Filter dropdowns are built from the data automatically. Columns headed `Band` must use labels like `160 m`, `70 cm` or `6 mm`;
the build fails with a clear message if they don't (run `npm test` to check without building).

Each page's front matter can list `sources` (name and URL) and a `reviewed` date. These appear in a box at the
bottom of the page with a "Suggest a correction" link that opens a GitHub issue. Update `reviewed` when you recheck a page.

To add a page, create `src/<page-name>.njk` with `title`, `description` and `lede` front matter, then add it to `src/_data/nav.json`.

## Local development

Requires Node.js 20 or later.

```sh
npm install
npm start          # dev server with live reload at http://localhost:8080
npm test           # check the table data
npm run build      # build into _site/
```

The dev server does not run the Worker, so the home page shows the HamQSL image instead of live text.
To test everything as Cloudflare will run it, including `/api/solar`, headers and redirects:

```sh
npm run preview    # builds, then runs the Worker locally at http://localhost:8787
```

## Deploying to Cloudflare Workers

The site is a Cloudflare [Worker with static assets](https://developers.cloudflare.com/workers/static-assets/).
Cloudflare builds it from this GitHub repository on every push, and the free plan is enough.
The live Worker is called `radioinformation` and is served at `https://radioinformation.iansblog.workers.dev`.

### How it fits together

| File or folder          | What it does on Cloudflare |
|-------------------------|----------------------------|
| `wrangler.jsonc`        | Names the Worker, points at its code, and says the built site is in `_site/` |
| `_site/`                | The built site, served as static files (created by the build, not committed) |
| `worker/`               | Code that runs only for requests that don't match a file: in practice, `/api/solar` |
| `src/static/_headers`   | Security headers and caching rules, copied to `_site/_headers` |
| `src/static/_redirects` | Permanent redirects from the old page addresses (for example `/bandPlan.html`) |
| `.nvmrc`                | Node.js version for the build (22) |

Missing pages get the site's own 404 page, and addresses without a trailing slash redirect to the version with one.

### First-time setup

1. **Create a Cloudflare account** at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up) if you don't have one.
2. **Create the Worker from Git.** Go to **Workers & Pages → Create → Workers → Import a repository**.
   Authorise Cloudflare's GitHub app and choose this repository.
3. **Name the project `radioinformation`.** It must match `name` in `wrangler.jsonc`, or the deploy is refused.
   To use a different name, change it in both places.
4. **Enter the build settings:**

   | Setting           | Value                |
   |-------------------|----------------------|
   | Build command     | `npx @11ty/eleventy` |
   | Deploy command    | `npx wrangler deploy` |
   | Root directory    | leave blank (`/`)    |
   | Production branch | `main`               |

   No environment variables or secrets are needed. Wrangler reads everything else from `wrangler.jsonc`.
5. **Save and deploy.** The site appears at `https://radioinformation.<your-subdomain>.workers.dev`.
6. **Check it:** the home page should show live conditions as text (proving `/api/solar` works),
   and `/bandPlan.html` should redirect to `/band-plan/`.

If you already have the Worker, check these settings under **Settings → Build**. The production branch in particular must be `main`.

### Using your own domain

In the Worker, go to **Settings → Domains & Routes → Add → Custom domain** and enter the domain, for example
`amatureradio.26580.co.uk`. The domain's DNS must be managed by Cloudflare: if it's elsewhere, add the domain
to Cloudflare first (**Add a domain** on the dashboard home) and change its nameservers as instructed.
Cloudflare adds the DNS record and HTTPS certificate automatically.

HTTPS also enables "Use my location" on the calculators page and offline mode, which browsers only allow on secure sites.

### Day-to-day publishing

- **Push to `main`** and Cloudflare builds and deploys the live site automatically.
- **Push any other branch** and Cloudflare builds it and uploads a preview version without changing the live site.
  The preview link appears in the build's details (and on the pull request, if the GitHub app has access).
- **Roll back** under **Deployments**: choose an earlier version and deploy it.

### Deploying from your own computer (optional)

```sh
npx wrangler login     # once: opens a browser to sign in
npm run deploy         # builds the site, then deploys the Worker and its static files
```

### If something goes wrong

| Problem | What to check |
|---------|---------------|
| Site doesn't update after a push | Open the Worker's **Deployments** (or **Settings → Build**) and look at the latest build. Check the production branch is `main`. |
| Build fails with "Data check failed" | A table in `src/_data/tables/` is malformed. The message names the file, row and problem. Run `npm test` locally to see it. |
| Deploy fails mentioning the Worker name | The project name in Cloudflare and `name` in `wrangler.jsonc` must match. |
| Deploy fails saying `_site` doesn't exist | The build command is missing: it must be `npx @11ty/eleventy`. |
| Home page shows the solar image instead of live text | Open `https://<your-site>/api/solar`. An error there usually means HamQSL is down, and the image fallback is expected. The Worker's **Logs** tab shows details. |
| Changes don't appear | Hard-refresh the page. If the site is installed as an app or used offline, close and reopen it once so the service worker updates. |

## Corrections

Spotted an error? Contact [M7IBW on QRZ](https://www.qrz.com/db/M7IBW) or open an issue.
