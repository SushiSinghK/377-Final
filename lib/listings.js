const { invalid } = require('./analysis');
const areas = {
  'Baltimore, MD': [-76.72, 39.2, -76.52, 39.38],
  'College Park, MD': [-76.962, 38.965, -76.895, 39.033],
  'Washington, DC': [-77.12, 38.81, -76.91, 39.0],
  'Silver Spring, MD': [-77.068, 38.98, -76.972, 39.06],
  'Towson, MD': [-76.65, 39.35, -76.54, 39.43],
  'Annapolis, MD': [-76.56, 38.94, -76.46, 39.0],
};
const number = (v) => (Number.isFinite(v) ? v : null);
const types = {
  TOWNHOUSE: 'Townhouse',
  SINGLE_FAMILY: 'House',
  HOUSE: 'House',
  CONDO: 'Condo',
  MULTI_FAMILY: 'Multi-family',
  APARTMENT: 'Apartment',
  MANUFACTURED: 'Manufactured',
};
const cleanText = (v) => (typeof v === 'string' ? v.slice(0, 150) : '');
function photo(url) {
  return (
    typeof url === 'string' &&
    /^https:\/\/photos\.zillowstatic\.com\/fp\/[A-Za-z0-9_.-]+$/.test(url)
  );
}

function normalize(row, valuation = {}) {
  const addr = row.listingAddress || row.address;
  const photos = [row.mainImage, row.imgSrc, ...(row.listingPhotos || []).map((p) => p.url)].filter(
    photo
  );
  const sales = row.taxHistory || row.listingTaxHistory || [];
  const history = sales
    .filter((t) => Number.isInteger(t.year) && number(t.taxPaid) !== null)
    .map((t) => ({ year: t.year, paid: t.taxPaid }))
    .sort((a, b) => b.year - a.year)
    .slice(0, 6);
  return {
    id: String(row.zpid),
    street: cleanText(
      addr?.street || addr?.streetAddress || row.streetAddress || row.addressStreet
    ),
    city: cleanText(addr?.city || row.city),
    state: cleanText(addr?.state || row.state),
    zip: cleanText(String(addr?.zipCode || addr?.zipcode || row.zipcode || '')),
    price: number(row.listingPrice?.amount ?? row.unformattedPrice ?? row.price),
    beds: number(row.bedrooms ?? row.beds),
    baths: number(row.bathrooms ?? row.baths),
    area: number(row.livingArea ?? row.area),
    built: number(row.yearBuilt),
    lat: number(row.coordinates?.latitude ?? row.latitude ?? row.latLong?.latitude),
    lng: number(row.coordinates?.longitude ?? row.longitude ?? row.latLong?.longitude),
    type: types[row.homeType] || 'Residential',
    photos: [...new Set(photos)].slice(0, 8),
    value: number(valuation.zestimate ?? row.zestimate),
    rent: number(valuation.rent_zestimate ?? row.rentZestimate),
    taxAnnual: number(row.taxAnnualAmount ?? history[0]?.paid),
    history,
    broker: cleanText(row.broker?.name || row.attributionInfo?.brokerName),
    asOf: cleanText(row.scrapedAt || new Date().toISOString()).slice(0, 10),
    status: cleanText(row.homeStatus || row.statusType || row.listingStatus || 'Unknown'),
  };
}

function validId(id) {
  return /^\d{1,16}$/.test(id);
}
function validHome(home) {
  return home && validId(home.id) && home.street && home.price > 0 && home.price <= 1e9;
}
function searchBody(filters) {
  if (!Object.hasOwn(areas, filters?.market)) invalid('Select a supported market.');
  const [west, south, east, north] = areas[filters.market];
  const { min = 1, max = 100000000, beds = 0, baths = 0, type = '' } = filters;
  if (
    ![min, max, beds, baths].every(Number.isInteger) ||
    min < 0 ||
    max > 1e9 ||
    max < 1 ||
    min > max ||
    beds < 0 ||
    baths < 0 ||
    beds > 10 ||
    baths > 10 ||
    !['', 'house', 'townhouse', 'multi_family', 'condo'].includes(type)
  ) {
    invalid('Check your price range, property type, beds and baths.');
  }
  return {
    filters: {
      status: 'for_sale',
      bbox: { west, south, east, north },
      price: { min, max },
      ...(beds && { beds: { min: beds } }),
      ...(baths && { baths: { min: baths } }),
      homeTypes: type ? [type] : ['house', 'townhouse', 'multi_family', 'condo'],
    },
    extractionMethod: 'PAGINATION',
    maxItems: 3,
    async: false,
  };
}
function provider(key, fetchImpl = fetch) {
  const cache = new Map();
  async function request(path, body) {
    if (!key)
      throw Object.assign(
        new Error('Live search needs a Zillapi key. The Baltimore snapshot is still available.'),
        { status: 503 }
      );
    const id = path + JSON.stringify(body);
    if (cache.get(id)?.until > Date.now()) return cache.get(id).promise;
    async function load() {
      const response = await fetchImpl('https://api.zillapi.com/v1/' + path, {
        method: body ? 'POST' : 'GET',
        redirect: 'error',
        signal: AbortSignal.timeout(30000),
        headers: {
          Authorization: 'Bearer ' + key,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      if (!response.ok || response.status === 202) {
        const message =
          response.status === 402
            ? 'Zillapi credits are exhausted.'
            : response.status === 429
              ? 'Zillapi is busy. Try again later.'
              : 'Zillapi could not complete this request.';
        throw Object.assign(new Error(message), { status: 502 });
      }
      const payload = await response.json();
      if (!payload.data) throw new Error('Missing provider data');
      return payload.data;
    }
    if (cache.size >= 100) cache.delete(cache.keys().next().value);
    const promise = load().catch((e) => {
      cache.delete(id);
      if (e.status) throw e;
      throw Object.assign(
        new Error('Could not reach Zillapi. Try again or use the Baltimore snapshot.'),
        { status: 502 }
      );
    });
    cache.set(id, { promise, until: Date.now() + 900000 });
    return promise;
  }
  return {
    async search(filters) {
      const rows = await request('search', searchBody(filters));
      if (!Array.isArray(rows))
        throw Object.assign(new Error('Unexpected listings response.'), { status: 502 });
      return rows.map((row) => normalize(row)).filter(validHome);
    },
    async detail(id) {
      if (!validId(id)) invalid('Use a numeric Zillow property ID.');
      const path = 'properties/' + id;
      const [home, valuation] = await Promise.all([request(path), request(path + '/zestimate')]);
      const result = normalize(home, valuation);
      if (!validHome(result) || result.id !== id)
        throw Object.assign(new Error('Incomplete property details.'), { status: 502 });
      return result;
    },
  };
}
module.exports = { areas, normalize, provider, validId, validHome, photo };
