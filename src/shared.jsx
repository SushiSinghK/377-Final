import { useEffect, useState } from 'react';
import {
  BedDouble,
  Bath,
  Maximize,
  ChevronLeft,
  ChevronRight,
  Heart,
  ArrowUpRight,
  House,
  LayoutGrid,
  KeyRound,
  HandCoins,
  RefreshCcw,
  Check,
} from 'lucide-react';

export const modes = {
  'All strategies': LayoutGrid,
  Wholesale: HandCoins,
  Rental: KeyRound,
  BRRR: RefreshCcw,
};
export const money = (n) =>
  n == null
    ? '—'
    : n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const pct = (n) => (n == null ? '—' : n.toFixed(2) + '%');
export const date = (d) =>
  new Date(d + 'T12:00:00').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
export const location = (h) => h.city + ', ' + h.state + ' ' + h.zip;
export function metrics(d, strategy) {
  const r = d.results;
  switch (strategy) {
    case 'Wholesale':
      return [
        ['Max offer', money(r.offer)],
        ['Offer vs. price', money(r.margin)],
      ];
    case 'Rental':
      return [
        ['Cash flow / mo', money(r.cashFlow)],
        ['Cash-on-cash', pct(r.returnPct)],
      ];
    case 'BRRR':
      return [
        ['Refinance', money(r.proceeds)],
        ['Cash left in', money(r.remaining)],
      ];
    default:
      return [
        ['Est. rent / mo', money(d.home.rent)],
        ['Gross yield', d.home.rent == null ? '—' : pct(r.grossYield)],
      ];
  }
}
export async function api(path, body, method = body ? 'POST' : 'GET') {
  const response = await fetch('/api/' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 204) return;
  const json = await response.json().catch(() => null);
  if (!response.ok || !json)
    throw new Error(
      json?.message || 'The server could not complete this request. Please try again.'
    );
  return json;
}
export function Strategies({ value, onChange, all = false }) {
  return (
    <div className="strategies" role="group" aria-label="Investment strategy">
      {Object.entries(modes)
        .slice(all ? 0 : 1)
        .map(([label, Icon]) => (
          <button key={label} aria-pressed={label === value} onClick={() => onChange(label)}>
            <Icon size={16} />
            {label}
          </button>
        ))}
    </div>
  );
}

export function Photo({ home, large = false, children }) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
    setIndex(0);
  }, [home.id]);
  function step(by) {
    setIndex((index + by + home.photos.length) % home.photos.length);
    setFailed(false);
  }
  return (
    <div className={'photo' + (large ? ' large' : '')}>
      {home.photos[index] && !failed ? (
        <img
          src={home.photos[index]}
          alt={home.street + ' listing photo ' + (index + 1)}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="missing">
          <House size={34} />
          Photo unavailable
        </div>
      )}
      {children}
      {large && home.photos.length > 1 && (
        <>
          <button className="circle prev" aria-label="Previous photo" onClick={() => step(-1)}>
            <ChevronLeft />
          </button>
          <button className="circle next" aria-label="Next photo" onClick={() => step(1)}>
            <ChevronRight />
          </button>
          <span className="photo-count">
            {index + 1} / {home.photos.length}
          </span>
        </>
      )}
    </div>
  );
}
export function Facts({ h }) {
  return (
    <div className="facts">
      <span>
        <BedDouble />
        {h.beds ?? '—'} bd
      </span>
      <span>
        <Bath />
        {h.baths ?? '—'} ba
      </span>
      <span>
        <Maximize />
        {h.area?.toLocaleString('en-US') ?? '—'} sqft
      </span>
    </div>
  );
}
export function Card({ deal, mode, saved, writing, onSave, open, remove, compare, checked }) {
  const h = deal.home;
  const m = mode || deal.strategy;
  return (
    <article className="card panel">
      <Photo home={h}>
        <button
          className="photo-link"
          aria-label={'View ' + h.street}
          onClick={() => open(deal, m)}
        />
        <button
          className="circle favorite"
          aria-label={(saved ? 'Remove ' : 'Save ') + h.street}
          aria-pressed={saved}
          disabled={writing}
          onClick={() =>
            saved
              ? remove(deal)
              : onSave({ ...deal, strategy: m === 'All strategies' ? 'Rental' : m })
          }
        >
          <Heart fill={saved ? 'currentColor' : 'none'} />
        </button>
        <span className="type">{mode ? h.type : deal.strategy}</span>
      </Photo>
      <div className="card-content">
        <div className="price">{money(h.price)}</div>
        <h3>
          <button onClick={() => open(deal, m)}>{h.street}</button>
        </h3>
        <p className="muted">{location(h)}</p>
        <Facts h={h} />
        <dl className="metrics">
          {metrics(deal, m).map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {!mode && deal.note && <p className="note">{deal.note}</p>}
        <div className="card-actions">
          <button className="compare-check" aria-pressed={checked} onClick={() => compare(h.id)}>
            <span>{checked && <Check size={13} />}</span>Compare
          </button>
          <button className="link" onClick={() => open(deal, m)}>
            {mode ? 'Analyze' : 'Open deal'}
            <ArrowUpRight size={16} />
          </button>
        </div>
      </div>
    </article>
  );
}
