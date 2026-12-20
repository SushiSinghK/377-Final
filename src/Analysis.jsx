import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, ExternalLink, RefreshCw, Bookmark, MapPin, ChevronDown } from 'lucide-react';
import { Chart, BarController, BarElement, CategoryScale, LinearScale, Tooltip } from 'chart.js';
import { Photo, Facts, Strategies, money, pct, date, location, api } from './shared';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

const labels = {
  price: 'Purchase price',
  arv: 'After-repair value',
  repairs: 'Repair budget',
  rule: 'Offer rule (%)',
  fee: 'Assignment fee',
  rent: 'Monthly rent',
  expenses: 'Monthly expenses',
  down: 'Down payment (%)',
  interest: 'Annual interest (%)',
  years: 'Loan term (years)',
  ltv: 'Refinance LTV (%)',
  closing: 'Closing costs',
};
const fields = {
  Wholesale: ['price', 'arv', 'repairs', 'rule', 'fee'],
  Rental: ['price', 'rent', 'expenses', 'repairs', 'down', 'interest', 'years', 'closing'],
  BRRR: ['price', 'arv', 'repairs', 'ltv', 'rent', 'expenses', 'interest', 'years', 'closing'],
};
function graph(strategy, r, inputs) {
  if (strategy === 'Wholesale')
    return [
      'Offer breakdown',
      ['Max offer', 'Repairs', 'Assignment fee', 'ARV reserve'],
      [r.offer, inputs.repairs, inputs.fee, inputs.arv * (1 - inputs.rule / 100)],
    ];
  if (strategy === 'BRRR')
    return [
      'Refinance comparison',
      ['Total cost', 'New loan', 'Cash left in'],
      [r.total, r.proceeds, r.remaining],
    ];
  return [
    'Monthly rental breakdown',
    ['Rent', 'Mortgage', 'Expenses', 'Cash flow'],
    [inputs.rent, r.mortgage, inputs.expenses, r.cashFlow],
  ];
}
function Breakdown({ strategy, r, inputs }) {
  const ref = useRef(null);
  const chart = useRef(null);
  const [title, labels, values] = graph(strategy, r, inputs);
  useEffect(() => {
    chart.current = new Chart(ref.current, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            data: values,
            backgroundColor: values.map((v, i) =>
              v < 0 ? '#fb958d' : ['#55e4af', '#719fec', '#9f95dc', '#50bcac'][i]
            ),
            borderRadius: 4,
            barThickness: 16,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        maintainAspectRatio: false,
        responsive: true,
        animation: false,
        scales: {
          x: {
            grid: { color: '#28363e' },
            ticks: { color: '#a2b2bd', callback: money, maxTicksLimit: 5 },
          },
          y: { grid: { display: false }, ticks: { color: '#d4dfe6' } },
        },
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (item) => money(item.raw) } },
        },
      },
    });
    return () => {
      chart.current.destroy();
      chart.current = null;
    };
  }, []);
  useEffect(() => {
    if (!chart.current) return;
    chart.current.data.labels = labels;
    chart.current.data.datasets[0].data = values;
    chart.current.data.datasets[0].backgroundColor = values.map((v, i) =>
      v < 0 ? '#fb958d' : ['#55e4af', '#719fec', '#9f95dc', '#50bcac'][i]
    );
    chart.current.update('none');
  }, [labels, values]);
  return (
    <section className="panel section">
      <h2>{title}</h2>
      <div className="chart">
        <canvas
          ref={ref}
          role="img"
          aria-label={labels.map((l, i) => l + ' ' + money(values[i])).join(', ')}
        />
      </div>
    </section>
  );
}
function Results({ strategy, r }) {
  const rows = {
    Rental: [
      ['Cash flow / mo', money(r.cashFlow)],
      ['Cash-on-cash', pct(r.returnPct)],
      ['Cash invested', money(r.invested)],
      ['Mortgage / mo', money(r.mortgage)],
    ],
    Wholesale: [
      ['Maximum offer', money(r.offer)],
      ['Offer vs. price', money(r.margin)],
      ['After-repair value', money(r.arv)],
      ['Purchase price', money(r.price)],
    ],
    BRRR: [
      ['Refinance proceeds', money(r.proceeds)],
      ['Cash left in', money(r.remaining)],
      ['Equity after refi', money(r.equity)],
      ['Cash flow / mo', money(r.refiFlow)],
    ],
  }[strategy];
  const reason = {
    Rental:
      r.cashFlow >= 0
        ? 'Rent covers the modeled monthly costs.'
        : 'Rent falls short of modeled costs by ' + money(-r.cashFlow) + ' a month.',
    Wholesale:
      r.offer < 0
        ? 'Repairs and fees exceed your offer limit.'
        : r.margin >= 0
          ? 'The purchase price fits the offer rule.'
          : 'The purchase price is ' + money(-r.margin) + ' above the maximum offer.',
    BRRR:
      (r.remaining > 0
        ? money(r.remaining) + ' would stay invested.'
        : money(-r.remaining) + ' would come out above total costs.') +
      (r.refiFlow < 0
        ? ' Rent falls short after refinancing.'
        : ' Rent covers modeled costs after refinancing.'),
  }[strategy];
  return (
    <>
      <dl className="metrics big">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd className={v.startsWith('-') ? 'negative' : ''}>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="reason">{reason}</p>
    </>
  );
}
export default function Analysis({ deal, config, onSave, saved, writing, notify, back, refresh }) {
  const [strategy, setStrategy] = useState(deal.strategy || 'Rental');
  const [values, setValues] = useState(deal.inputs);
  const [note, setNote] = useState(deal.note || '');
  const [result, setResult] = useState({ inputs: deal.inputs, r: deal.results });
  const [issue, setIssue] = useState('');
  const [busy, setBusy] = useState(false);
  const h = deal.home;
  const invalid = Object.keys(config.limits).some(
    (k) =>
      values[k] === '' ||
      values[k] < config.limits[k][0] ||
      values[k] > config.limits[k][1] ||
      (k === 'years' && !Number.isInteger(values[k]))
  );
  const ready = !invalid && result.inputs === values;
  useEffect(() => {
    if (invalid || ready) return;
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        const r = await api('analyze', values);
        if (!stale) setResult({ inputs: values, r });
      } catch (e) {
        if (!stale) setIssue(e.message);
      }
    }, 220);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [values, invalid, ready]);
  async function updateFacts() {
    setBusy(true);
    try {
      const fresh = await api('properties/' + h.id);
      refresh(fresh);
      notify('Listing refreshed. Your scenario inputs are unchanged.');
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="wrap analysis">
      <button className="back" onClick={back}>
        <ArrowLeft size={17} />
        Back to {back.label}
      </button>
      <div className="columns">
        <div className="stack">
          <article className="panel property">
            <Photo home={h} large />
            <div className="section">
              <h1>{h.street}</h1>
              <p className="muted">{location(h)}</p>
              <div className="price">{money(h.price)}</div>
              <Facts h={h} />
              <p className="muted">
                {h.type} {h.built ? ' · Built ' + h.built : ''} ·{' '}
                {h.status.replaceAll('_', ' ').toLowerCase()} on {date(h.asOf)}
              </p>
              <dl className="metrics">
                <div>
                  <dt>Zestimate</dt>
                  <dd>{money(h.value)}</dd>
                </div>
                <div>
                  <dt>Rent estimate / mo</dt>
                  <dd>{money(h.rent)}</dd>
                </div>
              </dl>
              {h.broker && <p className="muted">Listed by {h.broker}</p>}
              <div className="property-links">
                <a
                  href={'https://www.zillow.com/homedetails/' + h.id + '_zpid/'}
                  target="_blank"
                  rel="noreferrer"
                >
                  Zillow
                  <ExternalLink size={14} />
                </a>
                <a
                  href={
                    'https://www.google.com/maps/search/?api=1&query=' +
                    encodeURIComponent(h.street + ' ' + location(h))
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  <MapPin size={14} />
                  Map
                </a>
              </div>
              <details>
                <summary>
                  Tax history <ChevronDown size={16} />
                </summary>
                {h.history.length ? (
                  h.history.map((t) => (
                    <div className="line" key={t.year}>
                      <span>{t.year}</span>
                      <b>{money(t.paid)}</b>
                    </div>
                  ))
                ) : (
                  <p>No tax history in this listing.</p>
                )}
              </details>
              {config.live && (
                <>
                  <button className="secondary wide" disabled={busy} onClick={updateFacts}>
                    <RefreshCw size={16} />
                    {busy ? 'Loading…' : 'Refresh listing & valuation'}
                  </button>
                  <small>Uses Zillapi credits. Your inputs stay as entered.</small>
                </>
              )}
            </div>
          </article>
        </div>
        <div className="stack">
          <section className="section panel">
            <h2>Deal analysis</h2>
            <Strategies
              value={strategy}
              onChange={(next) => {
                if (invalid) {
                  setValues(result.inputs);
                  setIssue('');
                  notify('Incomplete edits were reset to the last valid inputs.');
                }
                setStrategy(next);
              }}
            />
            <div aria-live="polite">
              {ready ? (
                <Results strategy={strategy} r={result.r} />
              ) : (
                <p className="warn">
                  {invalid ? 'Check the highlighted inputs.' : issue || 'Calculating…'}
                </p>
              )}
            </div>
          </section>
          <form
            className="panel section"
            onSubmit={(e) => {
              e.preventDefault();
              if (ready) onSave({ home: h, inputs: values, strategy, note });
            }}
          >
            <div className="spread">
              <h2>Assumptions</h2>
              <button
                type="button"
                className="link"
                onClick={() => {
                  setValues(deal.inputs);
                  setIssue('');
                }}
              >
                Reset inputs
              </button>
            </div>
            <p className="muted">
              Amounts are in USD.{' '}
              {strategy === 'Rental'
                ? 'Monthly expenses include tax and other operating costs, excluding the mortgage.'
                : strategy === 'Wholesale'
                  ? 'The offer rule sets the share of after-repair value available before repairs and fees.'
                  : 'Assumes an all-cash purchase before refinancing. LTV is the loan as a share of after-repair value.'}
            </p>
            {strategy !== 'Rental' && (
              <small>
                Check the after-repair value independently. The initial estimate uses the current
                valuation or asking price.
              </small>
            )}
            {strategy !== 'Wholesale' && h.rent == null && (
              <p className="warn">No rent estimate available. Enter your own monthly rent.</p>
            )}
            <div className="form-grid">
              {fields[strategy].map((k) => (
                <label key={k}>
                  {labels[k]}
                  <input
                    type="number"
                    required
                    min={config.limits[k][0]}
                    max={config.limits[k][1]}
                    step={k === 'years' ? 1 : 'any'}
                    value={values[k]}
                    onChange={(e) => {
                      setIssue('');
                      setValues({
                        ...values,
                        [k]: e.target.value === '' ? '' : Number(e.target.value),
                      });
                    }}
                  />
                </label>
              ))}
            </div>
            <label>
              Deal notes
              <textarea
                rows={3}
                maxLength={2000}
                placeholder="Repairs to check, questions for the agent…"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <button className="primary wide" disabled={writing || !ready}>
              <Bookmark size={17} />
              {writing ? 'Saving…' : saved ? 'Update saved deal' : 'Save deal'}
            </button>
          </form>
          {ready && <Breakdown strategy={strategy} inputs={values} r={result.r} />}
        </div>
      </div>
    </main>
  );
}
