# Setup and deployment

[Developer manual](../README.md#developer-manual) · [API examples](api.md) · [Formulas](calculations.md)

## Local development

Install Node.js 22 or 24 and Git. Run `npm ci` in the directory containing `index.js`. Copy `.env.example` to `.env` once, then enter the values below. Keep the file outside `public/` and out of Git. Restart `npm start` after changes.

| Variable | Value and behavior |
| --- | --- |
| `ZILLAPI_KEY` | The API key from the [Zillapi account](https://zillapi.com/). Express supplies the bearer header. Without it, snapshot browsing and calculation remain usable. |
| `SUPABASE_URL` | The HTTPS project URL from the Supabase Connect dialog. |
| `SUPABASE_KEY` | The matching publishable key. Apply the session policy in [schema.sql](schema.sql) before connecting. |
| `PORT` and `HOST` | Optional local listener settings. Defaults are `3000` and `127.0.0.1`. |

## Supabase

1. Create a dedicated project in [Supabase](https://supabase.com/dashboard). Enable the Data API. The SQL explicitly grants the table permissions it needs.
2. Paste [schema.sql](schema.sql) into the SQL editor for that project and run it. Check that `public.dealscope_deals` exists with row-level security enabled.
3. Enter the project URL and publishable key in the local environment. Use `npm run check:db` to verify actual reads and writes. The script requires a real Supabase connection and reports failure if it only finds local storage.
4. Start the app and open **Saved deals**. The page names the selected storage mode. Confirm that saving a deal produces a row and reloading restores its inputs and note.

The HTTP-only cookie carries a random 256-bit token. The server stores and transmits only its SHA-256 digest to Supabase as `owner` and the `X-DealScope-Owner` request header. The [row-level security policy](https://supabase.com/docs/guides/database/postgres/row-level-security) checks [the request header](https://supabase.com/docs/guides/api/securing-your-api) on reads and writes. The primary key is `(owner, zpid)`. The `deal` JSONB column holds the listing, strategy, numeric inputs, results and notes. `updated_at` controls ordering. Avoid storing sensitive information in notes.

The cookie is scoped to the browser and hostname. Local and deployed sites have separate sessions. Local file saves do not migrate automatically to Supabase. Supplying just one Supabase variable disables writes to prevent an accidental change of storage.

## Vercel

The [production app](https://dealscope-377-final.vercel.app) was deployed through the Vercel CLI. For an update, run `npm ci`, `npm test`, `npm run test:ui` and `npm run build` before deploying from the repository root. In an authenticated CLI, link the checkout with `vercel link --project dealscope-377-final` if it is not already linked. Confirm the target team, then run `vercel deploy --prod`. The production variables are already set in Vercel. A GitHub push alone does not update this CLI deployment unless a Git integration has been connected separately.

### Fresh deployment from GitHub

1. Import [SushiSinghK/377-Final](https://github.com/SushiSinghK/377-Final) from [Vercel’s new project screen](https://vercel.com/new). Choose the repository root and production branch `main`.
2. Use the [Express framework preset](https://vercel.com/docs/frameworks/backend/express). Keep the output directory at its framework default. The project runs `npm run build` to compile the React bundle and styles. Vercel serves `public/` and invokes the root Express app for the API.
3. Add the three provider variables above to the production environment. Keep the Zillapi key sensitive. Never paste provider credentials into the repository or prefix them for browser exposure.
4. Deploy. After changing environment variables, redeploy the production branch to apply them.

## Verify the deployment

- Open the production URL in a signed-out window. Verify that the grader can access it without joining a team. Check the map, card photos, Help, About and Saved deals.
- Open `/api/properties` and confirm `live` is true and `storage` says `Supabase`. These flags check configuration. Verify the actual connections in the following steps.
- Run a live Baltimore search and open a result. Refresh its listing and valuation. These actions use provider credits. Change one assumption and verify the figures and chart update.
- Save a test note, reload Saved deals and verify that it persists. Open a separate browser profile and check the note is absent. Remove the test deal from the original profile.
- Record the confirmed production URL alongside the GitHub link for submission. Check that every team member has contributed through their own GitHub account.

## Troubleshooting

A disabled live search indicates a missing key. HTTP 502 on a live request can indicate exhausted credits, provider failure or a timeout. HTTP 429 asks you to wait ten minutes. If saving fails, check the Supabase URL and publishable key, table name, SQL grants, RLS policy and cookies. Run `npm run check:db` again. If assets are missing, inspect the build log and verify that `public/build/app.js` and `public/build/app.css` were generated.
