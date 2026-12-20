# DealScope

**INST 377 Final Project · Aayushman Singh**

[Open DealScope on Vercel](https://dealscope-377-final.vercel.app) · [Developer manual](#developer-manual) · [Setup and deployment](docs/setup.md) · [Calculation guide](docs/calculations.md) · [GitHub repository](https://github.com/SushiSinghK/377-Final)

DealScope helps buyers, brokers and real estate investors compare residential properties. A listing tells you what the seller is asking. DealScope lets you change the price, repair budget, rent and financing to see how a deal would work.

| Strategy | Question the calculator answers |
| --- | --- |
| Wholesale | What is the maximum offer after repairs and an assignment fee? |
| Rental | How much cash is left each month, and what is the annual return on cash invested? |
| BRRR | After buying, renovating, renting and refinancing, how much cash remains in the property? |

## Explore the application

**Explore** opens with three Baltimore listings from the November 25, 2026 API test. Filter by street, city, ZIP, price, home type, bedrooms or bathrooms. Switch from grid to map, or select two or three homes to compare. **Search live** requests up to three listings from the selected area through [Zillapi](https://zillapi.com/api/search/), a third-party provider of Zillow data.

**Analyze** opens listing photos, property facts, available tax history and an interactive calculator. Choose a strategy and change an input to see revised figures and a chart. **Saved deals** keeps the latest scenario and note for each home in this browser. **About** explains the project. **Help** covers the search controls, formulas and limitations.

The starting snapshot is historical. A Zestimate is an estimate of current value, and renovations can change the outcome. Check actual listing availability, rents, repairs and financing independently before making an offer.

## Target browsers

The interface targets recent Chrome, Firefox, Edge and Safari on desktop, Safari on iOS 16 or later and Chrome on Android. JavaScript and cookies are required for the full experience. The automated browser suite uses Chrome at desktop and phone widths. Mobile emulation does not verify physical devices or other browser engines.

## Developer manual

### Install and run

Use Node.js 22 or 24 and npm. From a new checkout, run the following commands.

```sh
git clone https://github.com/SushiSinghK/377-Final.git
cd 377-Final
npm ci
cp .env.example .env
npm start
```

Open [localhost on port 3000](http://localhost:3000). In an existing checkout with a configured `.env`, skip the copy step. `npm run dev` rebuilds and restarts after source edits. `npm run build` generates the four other page shells and browser bundle under `public/`. Edit `src/` and `public/index.html`, since the build replaces generated files.

The app starts without credentials using the dated snapshot and local files in `.data/`. Live search requires `ZILLAPI_KEY`. For persistent Supabase storage, run [the database migration](docs/schema.sql) and set `SUPABASE_URL` and `SUPABASE_KEY` to the project URL and publishable key. Restart after editing the environment. The [setup guide](docs/setup.md) includes the Vercel procedure and troubleshooting.

### Architecture

The first commit starts from [Anmol Dash’s Week 13 sample](https://github.com/anmoldash98/inst377-week13-sampleapp-fa26/tree/0664cf2747bb722648109509bff168d6ef70b8cf). The root CommonJS `index.js` keeps Express, JSON parsing and static files under `public/`. Vercel uses the exported app. Local runs start a listener. npm installs dependencies from the lockfile.

- React renders the grid, dialogs and forms. Leaflet displays coordinates over OpenStreetMap tiles. Chart.js plots each strategy’s costs and proceeds. Lucide supplies controls and Geist supplies the typeface.
- `src/shared.jsx` sends all application data requests through the browser Fetch API to Express. The browser loads listing images and map tiles from their source hosts. Provider credentials stay on the server.
- `lib/listings.js` restricts live requests to supported markets, normalizes Zillapi responses and caches repeated calls for 15 minutes per process. `lib/baltimore.json` contains selected fields from the API assignment.
- `lib/analysis.js` validates the inputs and computes the figures. One formula implementation serves listing previews, edits and saves.
- `lib/store.js` reads and upserts snapshots using Supabase. Each row belongs to a random browser session and a Zillow property ID. A saved listing can reopen without consuming API credits.

### Tests and maintenance

| Command | Coverage |
| --- | --- |
| `npm test` | Node tests for arithmetic, validation, API normalization, caching, save/update/delete and session isolation. Uses an isolated local store and mock provider. |
| `npm run test:ui` | Playwright with installed Google Chrome. Launches an isolated server on port 3377. Exercises grid, filters, map, comparison, calculator, notes, reload, deletion and phone layout. |
| `npm run check:db` | Requires a configured Supabase instance. Creates a temporary session, verifies it can save, read, update and delete one test deal, and checks a second session cannot see it. |
| `npm run format` | Formats maintained source files with Prettier. |

### Server API

All POST requests use `application/json`. Deal requests must retain the `dealscope` cookie. The [API examples](docs/api.md) show request fields and how to exercise the routes locally.

| Method and path | Purpose and result |
| --- | --- |
| `GET /api/properties` | Return the three snapshot listings, input limits, market names, credential availability and storage mode. |
| `POST /api/search` | Validate a market and optional numeric filters, then request up to three for-sale homes from Zillapi. |
| `GET /api/properties/:id` | Get current property details and Zestimate data for a numeric Zillow ID. Return facts, photographs, available tax history, inputs and calculated results. |
| `POST /api/analyze` | Recalculate the three strategies from a full set of numeric assumptions. Does not save. |
| `GET /api/deals` | Read this browser’s saved deals, newest edit first. |
| `POST /api/deals` | Validate a home, strategy, inputs and optional note. Recalculate and insert or replace the matching saved scenario. Return the saved record with HTTP 201. |
| `DELETE /api/deals/:id` | Remove this browser’s saved scenario for the specified property and return HTTP 204. |

### Known limitations and roadmap

- Live searches cover six fixed map areas around Maryland and DC. A rectangle can include nearby towns. The text box narrows returned results only. Add geocoding, larger result sets and pagination after setting a credit budget.
- A provider can omit photos, rent, year built or taxes. The input form starts missing rent at zero and alerts the user. A refresh changes listing facts while leaving scenario inputs intact. Add data freshness indicators per field and a choice to use updated estimates.
- The session cookie expires after 180 days. Switching devices or losing the cookie loses access. One scenario per home is retained. Add account recovery, multiple versions per home and a retention policy for abandoned sessions.
- The cache and live rate limit are per server process. Add shared limits before scaling traffic. Vercel requires Supabase to save. Local files are for single-process development.
- Later testing should include Safari, Firefox, Edge and physical phones. See [the verification checklist](docs/setup.md#verify-the-deployment) before sharing a deployment.
