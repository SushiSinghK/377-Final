import { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Scale,
  Heart,
  X,
  Menu,
  Compass,
  Info,
  CircleHelp,
  LoaderCircle,
  Check,
} from 'lucide-react';
import Explore, { start } from './Explore';
import Analysis from './Analysis';
import InfoPage from './Info';
import { api, Card, money, pct } from './shared';
import './style.css';

const routes = [
  ['/', 'Explore', Compass],
  ['/saved.html', 'Saved deals', Heart],
  ['/about.html', 'About', Info],
  ['/help.html', 'Help', CircleHelp],
];
const page = window.location.pathname;
function Header({ count, select, total }) {
  const [menu, setMenu] = useState(false);
  return (
    <header>
      <div className="wrap top">
        <a className="brand" href="/">
          <img src="/images/mark.svg" alt="" />
          DealScope
        </a>
        <nav className={menu ? 'open' : ''}>
          {routes.map(([path, name, Icon]) => (
            <a key={path} href={path} aria-current={page === path ? 'page' : undefined}>
              <Icon size={17} />
              {name}
              {path === '/saved.html' && total > 0 && <span>{total}</span>}
            </a>
          ))}
        </nav>
        <button className="compare secondary" onClick={select}>
          <Scale size={17} />
          Compare<span>{count}</span>
        </button>
        <button
          className="mobile-only"
          aria-label="Navigation"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
function Modal({ children, close }) {
  const dialog = useRef();
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog ref={dialog} onCancel={close} aria-labelledby="modal-title">
      <button className="close" onClick={close} aria-label="Close dialog">
        <X />
      </button>
      {children}
    </dialog>
  );
}
function Comparison({ rows, selected, toggle, open, close }) {
  const picked = rows.filter((d) => selected.includes(d.home.id));
  const data = [
    ['Asking price', (d) => money(d.home.price)],
    ['Purchase price', (d) => money(d.inputs.price)],
    ['Rent / month', (d) => money(d.inputs.rent)],
    ['Gross yield', (d) => pct(d.results.grossYield)],
    ['Rental cash flow / mo', (d) => money(d.results.cashFlow)],
    ['Cash-on-cash', (d) => pct(d.results.returnPct)],
    ['Wholesale max offer', (d) => money(d.results.offer)],
    ['Offer vs. price', (d) => money(d.results.margin)],
    ['Refinance proceeds', (d) => money(d.results.proceeds)],
    ['Cash left in', (d) => money(d.results.remaining)],
    ['BRRR cash flow / mo', (d) => money(d.results.refiFlow)],
  ];
  return (
    <Modal close={close}>
      <h2 id="modal-title">Compare properties</h2>
      <p>Choose two or three homes. Saved scenarios use your edited assumptions.</p>
      <div className="choices">
        {rows.map(({ home: h }) => (
          <button
            className="secondary"
            key={h.id}
            aria-pressed={selected.includes(h.id)}
            onClick={() => toggle(h.id)}
            disabled={picked.length >= 3 && !selected.includes(h.id)}
          >
            {selected.includes(h.id) && <Check size={15} />}
            {h.street}
          </button>
        ))}
      </div>
      {picked.length > 1 && (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                {picked.map((d) => (
                  <th key={d.home.id}>
                    <button className="link" onClick={() => open(d, d.strategy)}>
                      {d.home.street}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map(([title, value]) => (
                <tr key={title}>
                  <th>{title}</th>
                  {picked.map((d) => (
                    <td key={d.home.id}>{value(d)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}

function App() {
  const [config, setConfig] = useState(null);
  const [saved, setSaved] = useState([]);
  const [storageError, setStorageError] = useState('');
  const [fatal, setFatal] = useState('');
  const [writing, setWriting] = useState(false);
  const [message, notify] = useState('');
  const [modal, setModal] = useState(window.location.search === '?compare=1' ? 'compare' : null);
  const [selected, setSelected] = useState([]);
  const [state, setState] = useState(() => history.state?.explore || start);
  const [fresh, setFresh] = useState(null);
  const info = ['/help.html', '/about.html'].includes(page);
  const isSaved = page === '/saved.html';
  const isAnalysis = page === '/analyze.html';
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  useEffect(() => {
    if (info) return;
    // Refresh the shortlist on browser-back after an analysis was saved.
    const restore = (event) => {
      if (event.persisted)
        api('deals')
          .then(setSaved)
          .catch((e) => setStorageError(e.message));
    };
    window.addEventListener('pageshow', restore);
    Promise.all([
      api('properties'),
      api('deals').catch((e) => {
        setStorageError(e.message);
        return [];
      }),
    ])
      .then(([c, rows]) => {
        setConfig(c);
        setSaved(rows);
      })
      .catch((e) => setFatal(e.message));
    return () => window.removeEventListener('pageshow', restore);
  }, []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => notify(''), 5200);
    return () => clearTimeout(timer);
  }, [message]);
  function update(changes) {
    const next = { ...state, ...changes };
    history.replaceState({ explore: next }, '');
    setState(next);
    if ('liveRows' in changes) setSelected([]);
  }
  const defaults = config?.listings || [];
  const pool = isSaved ? saved : state.liveRows || defaults;
  const available = [
    ...new Map(
      [...defaults, ...pool, ...(history.state?.deal ? [history.state.deal] : []), ...saved].map(
        (d) => [d.home.id, d]
      )
    ).values(),
  ];
  const existing = saved.find((d) => d.home.id === id);
  const opened = existing || history.state?.deal || defaults.find((d) => d.home.id === id);
  const current = opened && {
    ...opened,
    home: fresh?.home || opened.home,
    strategy: ['Wholesale', 'BRRR', 'Rental'].includes(params.get('strategy'))
      ? params.get('strategy')
      : opened.strategy || 'Rental',
  };
  function open(deal, mode) {
    const url = new URL('/analyze.html', window.location.origin);
    url.searchParams.set('id', deal.home.id);
    if (mode && mode !== 'All strategies') url.searchParams.set('strategy', mode);
    // Carry only the selected listing across pages. Saved snapshots still come from Express.
    sessionStorage.setItem(
      'dealscope-selection',
      JSON.stringify({ home: deal.home, inputs: deal.inputs, results: deal.results })
    );
    window.location.assign(url);
  }
  function back() {
    if (document.referrer.startsWith(window.location.origin + '/') && history.length > 1)
      history.back();
    else window.location.assign('/');
  }
  back.label = document.referrer.includes('/saved.html') ? 'saved deals' : 'results';
  async function write(deal, remove = false) {
    if (writing) return;
    setWriting(true);
    try {
      const result = remove
        ? await api('deals/' + deal.home.id, null, 'DELETE')
        : await api('deals', deal);
      setSaved((prev) => [
        ...(remove ? [] : [result]),
        ...prev.filter((d) => d.home.id !== deal.home.id),
      ]);
      if (remove) setSelected((prev) => prev.filter((k) => k !== deal.home.id));
      notify(
        remove
          ? 'Removed from saved deals.'
          : 'Deal saved' + (config.storage === 'Local' ? ' on this server.' : '.')
      );
      setModal(null);
    } catch (error) {
      notify(error.message);
      setModal(null);
    } finally {
      setWriting(false);
    }
  }
  function toggle(key) {
    if (selected.includes(key)) setSelected(selected.filter((v) => v !== key));
    else if (selected.length < 3) setSelected([...selected, key]);
    else notify('Select up to three homes at a time.');
  }
  function cardProps(d) {
    return {
      saved: saved.some((s) => s.home.id === d.home.id),
      writing,
      onSave: write,
      open,
      remove: setModal,
      compare: toggle,
      checked: selected.includes(d.home.id),
    };
  }
  let main;
  if (info) main = <InfoPage help={page === '/help.html'} />;
  else if (fatal)
    main = (
      <main className="empty">
        <p>{fatal}</p>
        <button className="secondary" onClick={() => window.location.reload()}>
          Retry
        </button>
      </main>
    );
  else if (!config)
    main = (
      <main className="empty">
        <LoaderCircle className="spin" />
        Loading properties…
      </main>
    );
  else if (isSaved)
    main = (
      <main className="wrap saved">
        <h1>Saved deals</h1>
        <p>
          {storageError ||
            (config.storage === 'Local'
              ? 'Saved on this local server for this browser.'
              : 'Saved in Supabase for this browser.')}
        </p>
        {saved.length ? (
          <div className="cards">
            {saved.map((d) => (
              <Card key={d.home.id} deal={d} {...cardProps(d)} />
            ))}
          </div>
        ) : (
          <section className="empty panel">
            <Heart />
            <h2>{storageError ? 'Saved deals unavailable' : 'Your shortlist is empty'}</h2>
            <p>
              {storageError
                ? 'Check your database connection and reload.'
                : 'Select the heart on a listing to keep it here.'}
            </p>
            <a className="primary" href="/">
              Explore properties
            </a>
          </section>
        )}
      </main>
    );
  else if (isAnalysis)
    main = current ? (
      <Analysis
        deal={current}
        config={config}
        onSave={write}
        saved={!!existing}
        {...{ writing, notify, back }}
        refresh={setFresh}
      />
    ) : (
      <main className="empty">
        <h2>This listing isn’t in your results.</h2>
        <a className="primary" href="/">
          Explore properties
        </a>
      </main>
    );
  else main = <Explore {...{ state, update, config, cardProps, open, notify }} />;
  return (
    <>
      <Header
        total={saved.length}
        count={selected.length}
        select={() => {
          if (info) window.location.assign('/?compare=1');
          else setModal('compare');
        }}
      />
      {main}
      {modal === 'compare' && (
        <Comparison rows={available} {...{ selected, toggle, open }} close={() => setModal(null)} />
      )}
      {modal && modal !== 'compare' && (
        <Modal close={() => setModal(null)}>
          <h2 id="modal-title">Remove saved deal?</h2>
          <p>This will remove {modal.home.street} and its saved notes and assumptions.</p>
          <div className="choices">
            <button className="secondary" onClick={() => setModal(null)}>
              Cancel
            </button>
            <button className="primary" disabled={writing} onClick={() => write(modal, true)}>
              Remove deal
            </button>
          </div>
        </Modal>
      )}
      {message && (
        <div className="toast" role="status">
          {message}
          <button onClick={() => notify('')} aria-label="Dismiss">
            <X size={18} />
          </button>
        </div>
      )}
    </>
  );
}
if (page === '/analyze.html') {
  try {
    const deal = JSON.parse(sessionStorage.getItem('dealscope-selection'));
    if (deal?.home.id === new URLSearchParams(window.location.search).get('id'))
      history.replaceState({ deal }, '');
  } catch {}
}
createRoot(document.getElementById('root')).render(<App />);
