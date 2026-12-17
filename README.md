# Amateur Radio Information

Quick-reference tables for UK radio amateurs: band plans, calling frequencies, propagation, digital modes, SDR and EMF guidance.

Live site: [amatureradio.26580.co.uk](https://amatureradio.26580.co.uk)

Band information is summarised from Ofcom's
[amateur radio licence terms](https://www.ofcom.org.uk/siteassets/resources/documents/spectrum/emf/emf-amateur-licence-terms-and-conditions.pdf?v=368354).

The site is built with [Eleventy](https://www.11ty.dev/) into plain static HTML, CSS and a little JavaScript.
It is hosted on Cloudflare Pages.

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
functions/api/solar.js Cloudflare Pages Function: live solar data from HamQSL as JSON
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

The dev server does not run the `/api/solar` function, so the home page shows the HamQSL image instead of live text.
To test the function too, build and run Cloudflare's local runtime: `npm run build && npx wrangler pages dev _site`.

## Deploying to Cloudflare Pages

The site is hosted on [Cloudflare Pages](https://developers.cloudflare.com/pages/), which builds it from this
GitHub repository on every push. The free plan is enough.

### What Cloudflare uses from this repository

| File or folder            | What it does on Cloudflare |
|---------------------------|----------------------------|
| `.nvmrc`                  | Node.js version for the build (22) |
| `package.json`            | Installs Eleventy before the build |
| `_site/`                  | The built site that gets published (created by the build, not committed) |
| `src/static/_headers`     | Security headers and caching rules, copied to `_site/_headers` |
| `src/static/_redirects`   | Permanent redirects from the old page addresses (for example `/bandPlan.html`) |
| `functions/api/solar.js`  | A Pages Function serving live solar data at `/api/solar`, found automatically |

### First-time setup

1. **Create a Cloudflare account** at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up) if you don't have one.
2. **Create the Pages project.** Go to **Workers & Pages**, choose **Create**, then the **Pages** tab, then
   **Import an existing Git repository**. Authorise Cloudflare's GitHub app and choose this repository.
   (Pick Pages, not Workers: Pages runs the `functions/` folder and reads `_headers` and `_redirects` automatically.)
3. **Choose the production branch:** `main`.
4. **Enter the build settings:**

   | Setting                | Value                |
   |------------------------|----------------------|
   | Framework preset       | None (or Eleventy)   |
   | Build command          | `npx @11ty/eleventy` |
   | Build output directory | `_site`              |
   | Root directory         | leave blank          |

   No environment variables are needed: the Node version comes from `.nvmrc`. If a build ever uses the wrong
   Node version, add an environment variable `NODE_VERSION` = `22` under **Settings → Variables and Secrets**.
5. **Save and deploy.** The first build takes a minute or two. The site appears at `https://<project-name>.pages.dev`.
6. **Check it:** open a few pages, try a band filter, and confirm the home page shows live conditions as text
   (this proves the `/api/solar` function is working). Visiting `/bandPlan.html` should redirect to `/band-plan/`.

### Using your own domain

In the project, go to **Custom domains → Set up a custom domain** and enter the domain, for example
`amatureradio.26580.co.uk`.

- **If the domain's DNS is managed by Cloudflare**, the record is added for you.
- **If the DNS is elsewhere**, add the `CNAME` record Cloudflare shows you (pointing at `<project-name>.pages.dev`)
  at your DNS provider, then wait for Cloudflare to confirm it. This can take from a few minutes to a few hours.

Cloudflare issues the HTTPS certificate automatically. HTTPS also enables "Use my location" on the calculators
page and offline mode, which browsers only allow on secure sites.

When the new site works on the custom domain, you can switch off any old server or container that used to host it.

### Day-to-day publishing

- **Push to `main`** and Cloudflare builds and publishes the live site automatically.
- **Push any other branch** (or open a pull request) and Cloudflare builds a **preview** at
  `https://<branch-name>.<project-name>.pages.dev`, without touching the live site. Use this to check changes first.
- **Roll back** under **Deployments**: open an earlier deployment and choose **Rollback to this deployment**.

### Deploying from your own computer (optional)

You can publish without GitHub using Cloudflare's command-line tool, Wrangler:

```sh
npx wrangler login                                        # once: opens a browser to sign in
npm run build
npx wrangler pages deploy _site --project-name <project-name>
```

Run this from the repository root so Wrangler also uploads the `functions/` folder.

### If something goes wrong

| Problem | What to check |
|---------|---------------|
| Build fails with "Data check failed" | A table in `src/_data/tables/` is malformed. The message names the file, row and problem. Run `npm test` locally to see it. |
| Build fails installing packages | Make sure `package-lock.json` is committed, and the Node version is 20 or later. |
| Home page shows the solar image instead of live text | `/api/solar` isn't working. Open `https://<your-site>/api/solar`; an error there usually means HamQSL is down, and the image fallback is expected. Check the function's logs under the deployment's **Functions** tab. |
| Old page links give "not found" | Check `_redirects` is in the deployment (it is copied from `src/static/`). Redirect rules are case-sensitive. |
| Changes don't appear | Hard-refresh the page. If the site is installed as an app or used offline, close and reopen it once so the service worker updates. |

## Corrections

Spotted an error? Contact [M7IBW on QRZ](https://www.qrz.com/db/M7IBW) or open an issue.
