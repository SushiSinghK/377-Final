import { useState } from 'react';
import {
  SlidersHorizontal,
  Search,
  LayoutGrid,
  Map,
  ChevronDown,
  RefreshCw,
  MapPin,
  RotateCcw,
  ArrowDownUp,
  LoaderCircle,
  X,
} from 'lucide-react';
import { Card, Strategies, api, date } from './shared';
import MapView from './MapView';
const empty = { query: '', type: '', beds: 0, baths: 0, min: '', max: '' };
const types = {
  house: 'House',
  townhouse: 'Townhouse',
  multi_family: 'Multi-family',
  condo: 'Condo',
};
function FilterCount({ label, value, change }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="counts">
        {[0, 1, 2, 3, 4].map((n) => (
          <button type="button" key={n} aria-pressed={n === value} onClick={() => change(n)}>
            {n ? n + '+' : 'Any'}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
function Filters({ state, update, config, close, notify }) {
  const { filters: f, market } = state;
  const [loading, setLoading] = useState(false);
  const set = (obj) => update({ filters: { ...f, ...obj } });
  const bad = f.min !== '' && f.max !== '' && Number(f.min) > Number(f.max);
  async function live(e) {
    e.preventDefault();
    if (bad || loading) return;
    setLoading(true);
    try {
      const { listings } = await api('search', {
        market,
        type: f.type,
        beds: f.beds,
        baths: f.baths,
        min: Number(f.min) || 1,
        max: Number(f.max) || 100000000,
      });
      update({ liveRows: listings, current: market, filters: { ...f, query: '' } });
      close();
    } catch (error) {
      notify(error.message);
    } finally {
      setLoading(false);
    }
  }
  return (
    <form
      className="filters panel"
      onSubmit={live}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault();
      }}
    >
      <div className="filter-head">
        <h2>
          <SlidersHorizontal size={19} />
          Filters
        </h2>
        <button type="button" className="subtle" onClick={() => update({ filters: empty })}>
          <RotateCcw size={14} />
          Reset
        </button>
        <button type="button" aria-label="Close filters" className="mobile-only" onClick={close}>
          <X />
        </button>
      </div>
      <fieldset disabled={loading} className="filter-fields">
        <label>
          Search results
          <span className="field">
            <Search size={17} />
            <input
              type="search"
              value={f.query}
              onChange={(e) => set({ query: e.target.value })}
              placeholder="Address, city or ZIP"
            />
          </span>
        </label>
        <fieldset>
          <legend>Price range</legend>
          <div className="price-range">
            {['min', 'max'].map((k, i) => (
              <span className="field" key={k}>
                $
                <input
                  type="number"
                  min={i}
                  max="1000000000"
                  aria-label={i ? 'Maximum price' : 'Minimum price'}
                  value={f[k]}
                  onChange={(e) => set({ [k]: e.target.value })}
                  placeholder={i ? 'Max' : 'Min'}
                />
              </span>
            ))}
          </div>
          {bad && <small className="warn">Minimum price exceeds maximum.</small>}
        </fieldset>
        <label>
          Property type
          <span className="field">
            <select value={f.type} onChange={(e) => set({ type: e.target.value })}>
              <option value="">All property types</option>
              {Object.entries(types).map(([v, t]) => (
                <option value={v} key={v}>
                  {t}
                </option>
              ))}
            </select>
            <ChevronDown size={16} />
          </span>
        </label>
        <FilterCount label="Bedrooms" value={f.beds} change={(beds) => set({ beds })} />
        <FilterCount label="Bathrooms" value={f.baths} change={(baths) => set({ baths })} />
        <button type="button" className="mobile-only primary" onClick={close}>
          Show results
        </button>
        <div className="live">
          <label>
            Live search area
            <span className="field">
              <MapPin size={16} />
              <select value={market} onChange={(e) => update({ market: e.target.value })}>
                {config.markets.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              <ChevronDown size={16} />
            </span>
          </label>
          <button className="primary" disabled={loading || bad || !config.live}>
            {loading ? <LoaderCircle className="spin" /> : <RefreshCw size={16} />}
            {loading ? 'Searching…' : 'Search live'}
          </button>
          <small>
            {config.live
              ? 'Up to 3 new listings per search. Uses Zillapi credits.'
              : 'Live search needs a server API key.'}
          </small>
        </div>
      </fieldset>
    </form>
  );
}
export const start = {
  mode: 'All strategies',
  filters: empty,
  market: 'Baltimore, MD',
  current: 'Baltimore, MD',
  liveRows: null,
  sort: 'default',
  view: 'Grid',
};
export default function Explore({ state, update, config, cardProps, open, notify }) {
  const [expanded, setExpanded] = useState(false);
  const { filters: f, mode, liveRows, current, sort, view } = state;
  const rows = (liveRows || config.listings).filter(({ home: h }) => {
    return (
      (!f.type || types[f.type] === h.type) &&
      h.price >= Number(f.min) &&
      (!f.max || h.price <= Number(f.max)) &&
      h.beds >= f.beds &&
      h.baths >= f.baths &&
      [h.street, h.city, h.state, h.zip]
        .join(' ')
        .toLowerCase()
        .includes(f.query.trim().replaceAll(',', '').toLowerCase())
    );
  });
  const rank = {
    'All strategies': 'grossYield',
    Wholesale: 'margin',
    Rental: 'cashFlow',
    BRRR: 'refiFlow',
  }[mode];
  if (sort === 'best') rows.sort((a, b) => b.results[rank] - a.results[rank]);
  if (sort === 'asc' || sort === 'desc')
    rows.sort((a, b) => (a.home.price - b.home.price) * (sort === 'asc' ? 1 : -1));
  if (sort === 'size') rows.sort((a, b) => b.home.area - a.home.area);
  return (
    <main className="explore wrap">
      <aside className={expanded ? 'expanded' : ''}>
        <Filters {...{ state, update, config, notify }} close={() => setExpanded(false)} />
      </aside>
      <section className="workspace">
        <div className="banner">
          <h1>Find your next deal</h1>
          <p>Explore properties by investment strategy.</p>
          <Strategies value={mode} all onChange={(mode) => update({ mode })} />
        </div>
        <div className="results-bar">
          <div>
            <h2>
              {current}{' '}
              <span>
                {rows.length} {rows.length === 1 ? 'property' : 'properties'}
              </span>
            </h2>
            <p className="source">
              {liveRows ? (
                <>
                  <i /> Live search{' '}
                  <button className="link" onClick={() => update({ ...start, mode })}>
                    Back to snapshot
                  </button>
                </>
              ) : (
                <>Zillow snapshot · {date(config.listings[0].home.asOf)}</>
              )}
            </p>
          </div>
          <div className="tools">
            <button className="mobile-only secondary" onClick={() => setExpanded(true)}>
              <SlidersHorizontal size={16} />
              Filters
            </button>
            <span className="field sort">
              <ArrowDownUp size={15} />
              <select
                aria-label="Sort listings"
                value={sort}
                onChange={(e) => update({ sort: e.target.value })}
              >
                <option value="default">Sort by</option>
                <option value="asc">Price low to high</option>
                <option value="desc">Price high to low</option>
                <option value="size">Largest first</option>
                <option value="best">
                  {
                    {
                      'All strategies': 'Highest yield',
                      Wholesale: 'Best margin',
                      Rental: 'Most cash flow',
                      BRRR: 'Best refi flow',
                    }[mode]
                  }
                </option>
              </select>
              <ChevronDown size={15} />
            </span>
            <div className="views">
              {[LayoutGrid, Map].map((Icon, i) => (
                <button
                  key={i}
                  title={i ? 'Map view' : 'Grid view'}
                  aria-label={i ? 'Map view' : 'Grid view'}
                  aria-pressed={view === (i ? 'Map' : 'Grid')}
                  onClick={() => update({ view: i ? 'Map' : 'Grid' })}
                >
                  <Icon size={17} />
                </button>
              ))}
            </div>
          </div>
        </div>
        {!rows.length ? (
          <div className="panel empty">
            <Search />
            <h2>No matching properties</h2>
            <p>Try a wider price range or choose another market for a live search.</p>
            <button className="secondary" onClick={() => update({ ...start, mode })}>
              Reset to Baltimore snapshot
            </button>
          </div>
        ) : view === 'Map' ? (
          <MapView {...{ rows, open, mode }} />
        ) : (
          <div className="cards">
            {rows.map((d) => (
              <Card key={d.home.id} deal={d} mode={mode} {...cardProps(d)} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
