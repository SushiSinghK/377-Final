# API examples

[Developer manual](../README.md#server-api)

With `npm start` running, use this example from Node.js 22 or later. It requests a snapshot, edits one assumption and exercises the calculator. It makes no external API calls.

```js
const url = 'http://127.0.0.1:3000/api/';
const { listings } = await fetch(url + 'properties').then(r => r.json());
const { home, inputs } = listings[0];
inputs.rent = 2400;
const post = (path, body, cookie = '') => fetch(url + path, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', cookie },
  body: JSON.stringify(body)
});
console.log(await (await post('analyze', inputs)).json());
```

## Save, retrieve and delete

Continue in the same Node session. Browser Fetch sends same-origin cookies automatically. These Node examples explicitly retain the new cookie and delete only the temporary session's sample.

```js
const session = await fetch(url + 'deals');
const cookie = session.headers.get('set-cookie').split(';')[0];
const deal = { home, inputs, strategy: 'Rental', note: 'Verify roof age.' };
console.log(await (await post('deals', deal, cookie)).json());
console.log(await (await fetch(url + 'deals', { headers: { cookie } })).json());
await fetch(url + 'deals/' + home.id, { method: 'DELETE', headers: { cookie } });
```

An input record contains the numeric fields `price`, `arv`, `repairs`, `fee`, `rule`, `rent`, `expenses`, `down`, `interest`, `years`, `ltv` and `closing`. See `limits` in `GET /api/properties` for accepted ranges. Rates are percentages, years are whole numbers, and dollar amounts are in USD. Use the normalized `home` object from a listing response. Valid strategies are `Rental`, `Wholesale` and `BRRR`. Notes allow up to 2,000 characters.

## Live provider calls

These requests use Zillapi credits. Search uses a selected market plus optional `min` and `max` price, minimum `beds` and `baths`, and `type`. The type is empty for all supported types or one of `house`, `townhouse`, `condo` and `multi_family`.

```js
const result = await post('search', {
  market: 'Baltimore, MD', min: 50000, max: 500000, beds: 2, baths: 1
});
const data = await result.json();
if (data.listings?.length) {
  const zpid = data.listings[0].home.id;
  console.log(await (await fetch(url + 'properties/' + zpid)).json());
}
```

Express calls `POST /v1/search` with the stored geographic bounds and `maxItems: 3`. The detail route calls `GET /v1/properties/{zpid}` and `GET /v1/properties/{zpid}/zestimate` together. It uses tax history embedded in the detail response to avoid a separate charge.

All application errors return a JSON `message`. Codes include 400 for invalid inputs, 403 for cross-site requests, 404 for unknown routes, 413 for bodies over 32 KB, 415 for non-JSON posts, 429 for the live request limit, 502 for provider failures and 503 for unavailable configuration or storage.
