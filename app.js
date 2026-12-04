// Hoisted globals — must be defined before any inline HTML handlers fire.
var dataMenuOpen = false;


        // Toggle Scope / Signals / Display rows.
        // Desktop: starts visible. Mobile: starts collapsed.
        window._screenerControlsVisible = window.innerWidth > 768;

        function toggleScreenerControls() {
          window._screenerControlsVisible = !window._screenerControlsVisible;
          const show = window._screenerControlsVisible;
          const chips = document.getElementById('screenerFilterChips');
          const toggleChips = document.getElementById('screenerToggleChips');
          if (chips) chips.style.display = show ? '' : 'none';
          if (toggleChips) toggleChips.style.display = show ? '' : 'none';
          const label = document.getElementById('controlsToggleLabel');
          if (label) label.textContent = show ? 'Hide Controls' : 'Show Controls';
          const icon = document.getElementById('controlsToggleIcon');
          if (icon) icon.innerHTML = show
            ? '<line x1="4" y1="21" x2="4" y2="14"></line><line x1="4" y1="10" x2="4" y2="3"></line><line x1="12" y1="21" x2="12" y2="12"></line><line x1="12" y1="8" x2="12" y2="3"></line><line x1="20" y1="21" x2="20" y2="16"></line><line x1="20" y1="12" x2="20" y2="3"></line><line x1="1" y1="14" x2="7" y2="14"></line><line x1="9" y1="8" x2="15" y2="8"></line><line x1="17" y1="16" x2="23" y2="16"></line>'
            : '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"></path><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"></path><line x1="1" y1="1" x2="23" y2="23"></line>';
        }

        // Apply initial collapsed state on mobile
        if (window.innerWidth <= 768) {
          const chips = document.getElementById('screenerFilterChips');
          const toggleChips = document.getElementById('screenerToggleChips');
          if (chips) chips.style.display = 'none';
          if (toggleChips) toggleChips.style.display = 'none';
          const label = document.getElementById('controlsToggleLabel');
          if (label) label.textContent = 'Show Controls';
          const icon = document.getElementById('controlsToggleIcon');
          if (icon) icon.innerHTML = '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"></path><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"></path><line x1="1" y1="1" x2="23" y2="23"></line>';
        }
      


// ===== EMBEDDED DATA =====
const SOURCE_DATA = [];
// Explicitly aliased onto window: auth.js is a separate <script type="module">
// file, and module scripts cannot see a classic script's top-level const/let
// bindings as bare identifiers — only window properties (or var/function
// declarations, which auto-attach to window) are visible across that
// boundary. SOURCE_DATA is only ever mutated in place (.push/.length=0,
// never reassigned — it's const), so this single alias stays correct forever.
window.SOURCE_DATA = SOURCE_DATA;

let SECTOR_DATA = [];
// The trading day the currently-loaded price data actually represents (as
// a 'YYYY-MM-DD' string) — e.g. from data.json's updatedAt timestamp. This
// is deliberately NOT the same as "the device's current calendar date":
// markets don't trade on weekends/holidays, so if today is Saturday, the
// data on screen is still Friday's close, and anything bought on Friday is
// still "today's" purchase in trading-day terms even though the calendar
// date has since ticked over. Used by the Portfolio's Day P&L split (a lot
// bought on this date is treated as bought "today"; anything earlier is
// treated as already held through the prior close) — comparing against the
// raw device clock there would misclassify same-session buys as "held
// since before" the moment a weekend/holiday passes, which is exactly the
// bug this fixes.
let DATA_AS_OF_DATE = null;

// ── computeSectorDataFromSource ──────────────────────────────────────────────
// Builds SECTOR_DATA entirely from SOURCE_DATA averages — no external sheet needed.
// Called once after data load. Market Average for the current filter selection
// is computed dynamically inside filterSectorTable/sortSectorTable/buildSectorTable.
// Core helper: compute sector summary rows from an arbitrary array of company rows.
// Used by computeSectorDataFromSource (full dataset) and filterSectorTable (filtered subset).
function computeSectorRowsFromCompanies(companies) {
  const toN = v => { const n = parseFloat(v); return isNaN(n) ? null : n; };
  const avg = (arr, field) => {
    const vals = arr.map(d => toN(d[field])).filter(v => v !== null);
    return vals.length ? vals.reduce((a,b) => a+b, 0) / vals.length : null;
  };
  const bySector = {};
  companies.forEach(d => {
    const s = (d.Sector || '').trim();
    if (!s || s === '0') return;
    if (!bySector[s]) bySector[s] = [];
    bySector[s].push(d);
  });
  return Object.entries(bySector).map(([sector, rows]) => ({
    sector,
    companies:  rows.length,
    epsQ:       avg(rows, 'Latest EPS  Q'),
    epsQG:      avg(rows, 'EPS Q G%'),
    revQG:      avg(rows, 'REV Q G%'),
    epsTTM:     avg(rows, 'Latest TTM EPS Q'),
    opMargin:   avg(rows, 'Op Income-Q'),
    netMargin:  avg(rows, 'Net Income -Q'),
    roe:        avg(rows, 'ROE 2026-Q1'),
    de:         avg(rows, 'Debt/Equity 2026-Q1'),
    cfo:        avg(rows, 'CFO 2026-Q1'),
    divYield:   divYFrac(avg(rows, 'Latest Div Y Q')),
    totalScore: avg(rows, 'total improvement'),
    qtrScore:   null,
    ttmScore:   null,
    peRatio:    avg(rows, 'P/E Ratio'),
    pbRatio:    avg(rows, 'P/B Ratio'),
    relVol:     avg(rows, 'Relative Vol'),
    discRatio:  avg(rows, 'Discount Ratio'),
    p1d:        avg(rows, 'Day Change %'),
    p1w:        avg(rows, 'Current Week Return %'),
    p1m:        avg(rows, 'Current Month Return %'),
    p3m:        avg(rows, 'Past 3 Months Return %'),
    pYTD:       avg(rows, 'YTD Return %'),
    pRoll1m:    avg(rows, 'Rolling 1M%'),
    pRoll3m:    avg(rows, 'Rolling 3M%'),
    pRoll6m:    avg(rows, 'Rolling 6M%'),
    pRoll1y:    avg(rows, 'Rolling 1Y%'),
  }));
}

// Sector name → rotation category (used by the Sectors tab's Sector
// Rotation list, where the unit being classified genuinely is the sector).
const SECTOR_ROTATION_MAP = {};
// Tooltip text with the numbers behind a sector's arrow (the row's own
// 1M/3M Roll% and the KSE 100 values they were compared with).
function sectorRotationDetailText(r) {
  if (!r) return '';
  const f = v => v == null ? 'n/a' : v.toFixed(2) + '%';
  return ` — MTD ${f(r.mtd)} vs KSE ${f(r.benchMTD)} · 3M Roll ${f(r.roll3m)} vs KSE ${f(r.bench3M)}`;
}
// Ticker → rotation category (Leading / Improving / Defensive / Weakening /
// Lagging) for the Screener's per-ticker badges and the Relative Performance
// filter.
//
// SOURCE OF TRUTH: the status you define per stock in the SourceData sheet
// (column BZ). The app does NOT calculate it — it only reads and maps your
// label to the 5 internal categories. The column is located automatically by
// its CONTENT (the one column whose values are these status labels), so it
// keeps working if the header text is renamed or the column moves. To pin it
// explicitly instead, set ROTATION_COLUMN_NAME to the exact header text.
//
// Only if no such column exists in the data at all does it fall back to the
// same formula calculated from Rolling 1M% / 3M% vs KSE 100 (console warning).
const STOCK_ROTATION_MAP = {};
const ROTATION_COLUMN_NAME = '';   // e.g. 'Relative Performance' — leave '' for auto-detect
let ROTATION_COLUMN_KEY = null;    // resolved header key (for debugging: see console)

// Maps a sheet label to an internal category key. Strict on purpose (exact
// labels only, ignoring case/arrows/emoji) so no other column is mistaken for it.
const ROTATION_LABELS = {
  'leading': 'absoluteLeading',
  'absolute leading': 'absoluteLeading',
  'improving': 'improving',
  'defensive': 'defensiveOutperforming',
  'defensive outperforming': 'defensiveOutperforming',
  'weakening': 'weakening',
  'lagging': 'lagging',
};
function rotationKeyFromText(v) {
  if (v == null) return null;
  const t = String(v).toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  return ROTATION_LABELS[t] || null;
}

function findRotationColumnKey(rows) {
  if (ROTATION_COLUMN_NAME) {
    const k = col(ROTATION_COLUMN_NAME);
    if (rows.some(r => k in r)) return k;
  }
  const sample = rows.slice(0, 400);
  const keys = new Set();
  sample.slice(0, 30).forEach(r => Object.keys(r).forEach(k => keys.add(k)));
  let bestKey = null, bestHits = 0;
  keys.forEach(k => {
    let seen = 0, hits = 0;
    for (const r of sample) {
      const v = r[k];
      if (v == null || v === '') continue;
      seen++;
      if (rotationKeyFromText(v)) hits++;
    }
    if (seen >= 3 && hits / seen >= 0.9 && hits > bestHits) { bestKey = k; bestHits = hits; }
  });
  return bestKey;
}

function computeStockRotationMap() {
  Object.keys(STOCK_ROTATION_MAP).forEach(k => delete STOCK_ROTATION_MAP[k]);
  const rows = SOURCE_DATA.filter(d => d.Ticker && d.Ticker !== '0' && d.Ticker !== 0);
  if (!rows.length) return;

  ROTATION_COLUMN_KEY = findRotationColumnKey(rows);
  if (ROTATION_COLUMN_KEY) {
    // Use the sheet's own value as-is. A blank cell means "no status" — never guess.
    rows.forEach(d => { STOCK_ROTATION_MAP[d.Ticker] = rotationKeyFromText(d[ROTATION_COLUMN_KEY]); });
    return;
  }

  console.warn('[Nexus] No relative-performance status column found in SourceData — falling back to the same formula calculated from Rolling 1M% / 3M%.');
  const bench = getRotationBenchmark();
  if (!bench) return;
  rows.forEach(d => {
    const roll1m = parseFloat(dget(d, 'Current Month Return %'));   // MTD %
    const roll3m = parseFloat(dget(d, 'Rolling 3M%'));
    STOCK_ROTATION_MAP[d.Ticker] = classifySectorRotation(isNaN(roll1m) ? null : roll1m, isNaN(roll3m) ? null : roll3m, bench);
  });
}

function computeSectorDataFromSource() {
  const validRows = SOURCE_DATA.filter(d => d.Ticker && d.Ticker !== '0' && d.Ticker !== 0);
  SECTOR_DATA.length = 0;
  computeSectorRowsFromCompanies(validRows).forEach(s => SECTOR_DATA.push(s));
  // Market Average is computed dynamically at render time from the visible rows.

  Object.keys(SECTOR_ROTATION_MAP).forEach(k => delete SECTOR_ROTATION_MAP[k]);
  const rotationData = computeSectorRotationData();
  if (rotationData) rotationData.forEach(r => { SECTOR_ROTATION_MAP[r.sector] = r.category; });

  computeStockRotationMap();
}

// Build a Market Average row by averaging directly from the filtered company rows.
// sectorRows is passed only to get an accurate company count per visible sector.
function buildMarketAvgRowFromCompanies(companies, sectorRows) {
  const toN = v => { const n = parseFloat(v); return isNaN(n) ? null : n; };
  const avg = (field) => {
    const vals = companies.map(d => toN(d[field])).filter(v => v !== null);
    return vals.length ? vals.reduce((a,b) => a+b, 0) / vals.length : null;
  };
  return {
    sector:     'MARKET AVERAGE',
    companies:  companies.length,
    epsQ:       avg('Latest EPS  Q'),
    epsQG:      avg('EPS Q G%'),
    revQG:      avg('REV Q G%'),
    epsTTM:     avg('Latest TTM EPS Q'),
    opMargin:   avg('Op Income-Q'),
    netMargin:  avg('Net Income -Q'),
    roe:        avg('ROE 2026-Q1'),
    de:         avg('Debt/Equity 2026-Q1'),
    cfo:        avg('CFO 2026-Q1'),
    divYield:   divYFrac(avg('Latest Div Y Q')),
    totalScore: avg('total improvement'),
    qtrScore:   null,
    ttmScore:   null,
    peRatio:    avg('P/E Ratio'),
    pbRatio:    avg('P/B Ratio'),
    relVol:     avg('Relative Vol'),
    discRatio:  avg('Discount Ratio'),
    p1d:        avg('Day Change %'),
    p1w:        avg('Current Week Return %'),
    p1m:        avg('Current Month Return %'),
    p3m:        avg('Past 3 Months Return %'),
    pYTD:       avg('YTD Return %'),
    pRoll1m:    avg('Rolling 1M%'),
    pRoll3m:    avg('Rolling 3M%'),
    pRoll6m:    avg('Rolling 6M%'),
    pRoll1y:    avg('Rolling 1Y%'),
  };
}

// ===== CHART INSTANCES =====
let charts = {};
let allTickers = [];
let screenerData = [];
let screenerPage = 1;
const PAGE_SIZE = 100;
let screenerSort = {col: 15, dir: -1};   // default: Signal Date, newest first (col 15 = 'Signal date')
// Stack of previously-applied sorts, most recent first. Used as tiebreakers so that
// sorting by a new column (e.g. Sector) doesn't discard the order from the column
// sorted just before it (e.g. Financial Score) — rows that tie on the new column
// keep falling back to the previous sort's order instead of reverting to source order.
let screenerSortHistory = [{col: 14, dir: -1}];   // ties on Signal Date fall back to Financial Score (high → low)
let sectorSort = {col: 12, dir: -1};
// Restore sort state from previous session
try {
  const _ss = sessionStorage.getItem('psx_screener_sort');
  if (_ss) {
    const p = JSON.parse(_ss);
    screenerSort.col = p.col; screenerSort.dir = p.dir;
    if (Array.isArray(p.history)) screenerSortHistory = p.history;
  }
} catch(e) {}

// ===== INIT =====
// ===== ROLLING MARKET TICKER ====================================
// A scrolling ticker-tape that shows:
//   • KSE 100 avg 1D% / YTD%
//   • KSE 30  avg 1D%
//   • KMI 30  avg 1D%
//   • Top 20 KSE 100 gainers by 1D% (ticker + change)
// Data is computed from SOURCE_DATA so no external feed is needed.
function buildMarketTicker() {
  const track = document.getElementById('tickerTrack');
  if (!track) return;
  // If data isn't ready yet, retry after a short delay
  if (!SOURCE_DATA.length) {
    setTimeout(buildMarketTicker, 800);
    return;
  }

  // ── Compute index averages ─────────────────────────────────
  function indexAvg(names, field) {
    const members = SOURCE_DATA.filter(d => {
      const idx = String(d.Index || '');
      return names.some(n => idx.includes(n));
    });
    const vals = members.map(d => parseFloat(d[field])).filter(v => !isNaN(v));
    return vals.length ? vals.reduce((a,b)=>a+b,0)/vals.length : null;
  }
  function fmt(v) {
    if (v == null) return '—';
    return (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
  }
  function colorClass(v) {
    return v == null ? '' : v > 0 ? 'tk-pos' : v < 0 ? 'tk-neg' : 'tk-neu';
  }
  function indexItem(label, v1d, vYtd) {
    const cl = colorClass(v1d);
    const ytdStr = vYtd != null ? ` <span class="tk-ytd">${fmt(vYtd)} YTD</span>` : '';
    return `<span class="tk-item">
      <span class="tk-name">${label}</span>
      <span class="${cl}">${fmt(v1d)}</span>${ytdStr}
    </span><span class="tk-sep">·</span>`;
  }

  const _t100 = SOURCE_DATA.find(d => String(d.Ticker||'').toUpperCase() === 'KSE100');
  const _t30  = SOURCE_DATA.find(d => String(d.Ticker||'').toUpperCase() === 'KSE30');
  const _tkmi = SOURCE_DATA.find(d => String(d.Ticker||'').toUpperCase() === 'KMI30');
  const kse100_1d = _t100 ? parseFloat(_t100['Day Change %']||0) : null;
  const kse30_1d  = _t30  ? parseFloat(_t30['Day Change %']||0)  : null;
  const kmi30_1d  = _tkmi ? parseFloat(_tkmi['Day Change %']||0) : null;

  // ── Top 20 KSE 100 gainers & top 20 losers ───────────────────
  const kse100members = SOURCE_DATA.filter(d =>
    String(d.Index || '').includes('KSE 100') || String(d.Index || '').includes('KSE100')
  );
  const validMembers = [...kse100members]
    .filter(d => { const v = parseFloat(d['Day Change %']); return !isNaN(v); });
  const top20 = [...validMembers]
    .sort((a,b) => parseFloat(b['Day Change %']) - parseFloat(a['Day Change %']))
    .slice(0, 20);
  const bottom20 = [...validMembers]
    .sort((a,b) => parseFloat(a['Day Change %']) - parseFloat(b['Day Change %']))
    .slice(0, 20);

  // ── Build the scrolling content ────────────────────────────
  let html = '';
  html += indexItem('KSE 100', kse100_1d, null);
  html += indexItem('KSE 30',  kse30_1d,  null);
  html += indexItem('KMI 30',  kmi30_1d,  null);

  top20.forEach(d => {
    const v = parseFloat(d['Day Change %']);
    const price = parseFloat(d['Price']);
    const dayChg = parseFloat(d['Day Change']);
    const priceStr = !isNaN(price) ? price.toFixed(2) : '';
    const chgStr = !isNaN(dayChg) ? (dayChg >= 0 ? '+' : '') + dayChg.toFixed(2) : '';
    html += `<span class="tk-item">
      <span class="tk-ticker">${d.Ticker}</span>
      <span class="${colorClass(v)}">${priceStr}${priceStr ? ' ' : ''}(${chgStr}/${fmt(v)})</span>
    </span><span class="tk-sep">·</span>`;
  });

  bottom20.forEach(d => {
    const v = parseFloat(d['Day Change %']);
    const price = parseFloat(d['Price']);
    const dayChg = parseFloat(d['Day Change']);
    const priceStr = !isNaN(price) ? price.toFixed(2) : '';
    const chgStr = !isNaN(dayChg) ? (dayChg >= 0 ? '+' : '') + dayChg.toFixed(2) : '';
    html += `<span class="tk-item">
      <span class="tk-ticker">${d.Ticker}</span>
      <span class="${colorClass(v)}">${priceStr}${priceStr ? ' ' : ''}(${chgStr}/${fmt(v)})</span>
    </span><span class="tk-sep">·</span>`;
  });

  // Duplicate content so scroll loop is seamless
  const content = html + html;
  track.innerHTML = content;

  // Set animation duration based on content length
  const itemCount = 3 + top20.length + bottom20.length;
  const duration = Math.max(40, itemCount * 3.0);
  track.style.animationDuration = duration + 's';
}
window.buildMarketTicker = buildMarketTicker;

function init() {
  // Register chartjs-plugin-datalabels (used only by the Portfolio allocation
  // chart) globally-but-disabled-by-default, before ANY chart in the app gets
  // built — loadTicker() below builds the Company page's charts, which is
  // actually the very first chart built in the whole session, even before
  // the Sector chart. Registering a plugin makes it apply to every chart by
  // default, so this must run before that first chart exists, not reactively
  // whenever the Portfolio tab happens to be opened — otherwise every chart
  // built before a user's first Portfolio visit would show unwanted default
  // datalabels (this plugin defaults to display:true once registered).
  if (typeof Chart !== 'undefined' && typeof ChartDataLabels !== 'undefined' && !window._pfDatalabelsRegistered) {
    Chart.register(ChartDataLabels);
    Chart.defaults.set('plugins.datalabels', { display: false });
    window._pfDatalabelsRegistered = true;
  }

  buildColMap(SOURCE_DATA);
  // Build ticker list
  allTickers = SOURCE_DATA
    .filter(d => d.Ticker && d.Ticker !== '0' && d.Ticker !== 0)
    .map(d => ({ticker: String(d.Ticker), name: String(d.Name || ''), score: d['total improvement'] || 0, raw: d}))
    .sort((a,b) => b.score - a.score);

  // Populate sector & index filters (multi-select)
  allSectors = [...new Set(SOURCE_DATA.filter(d=>d.Sector && d.Sector!=='0').map(d=>d.Sector))].sort();
  // Build as [{value: ticker, label: ticker, name: company}] so Comparison
  // filter can search by both ticker symbol and company name.
  allTickersList = SOURCE_DATA
    .filter(d => d.Ticker && d.Ticker !== '0' && d.Ticker !== 0)
    .map(d => ({ value: String(d.Ticker), label: String(d.Ticker), name: String(d.Name || '') }))
    .sort((a, b) => a.value.localeCompare(b.value))
    .filter((t, i, arr) => i === 0 || arr[i-1].value !== t.value);
  const allIndicesSet = new Set();
  SOURCE_DATA.forEach(d => { if(d.Index) String(d.Index).split(',').forEach(i => allIndicesSet.add(i.trim())); });
  allIndicesList = [...allIndicesSet].filter(i=>i&&i!=='0').sort();
  resetMselFilters();

  // Load first ticker
  if (allTickers.length > 0) loadTicker(allTickers[0].ticker);

  // Build sector chart
  buildSectorChart();
  buildSectorTable();

  // Init screener
  screenerData = SOURCE_DATA
    .filter(d => d.Ticker && d.Ticker !== '0' && d.Ticker !== 0)
    .map(d => ({...d, Ticker: String(d.Ticker), Name: String(d.Name||''), Index: String(d.Index||'')}));
  renderScreener();
  initWatchlist();
  initPortfolio();
  buildMarketTicker();
  setTimeout(buildHomeTab, 0);
  if (typeof applyNemiVisibility === 'function') applyNemiVisibility(window._psxCurrentEmail || '');
}

let acIndex = -1;
let acFiltered = [];

function onTickerInput() {
  acIndex = -1;
  openAC();
}

function openAC() {
  const q = document.getElementById('tickerSearch').value.toLowerCase().trim();
  acFiltered = q
    ? allTickers.filter(t => t.ticker.toLowerCase().includes(q) || t.name.toLowerCase().includes(q)).slice(0, 50)
    : allTickers.slice(0, 50);
  renderAC();
  document.getElementById('acList').classList.add('open');
}

function renderAC() {
  const list = document.getElementById('acList');
  if (acFiltered.length === 0) {
    list.innerHTML = '<div class="ac-item"><span class="ac-name">No results found</span></div>';
    return;
  }
  list.innerHTML = acFiltered.map((t, i) => {
    const score = t.score;
    const sc = score >= 80 ? 'var(--success)' : score >= 40 ? 'var(--warn)' : 'var(--danger)';
    return `<div class="ac-item ${i===acIndex?'selected':''}" onmousedown="pickTicker('${t.ticker}')">
      <span class="ac-ticker">${t.ticker}${t.raw ? tickerBadges(t.raw) : ''}</span>
      <span class="ac-score" style="color:${sc}">${score || '—'}</span>
      <div class="ac-name">${t.name || ''}</div>
    </div>`;
  }).join('');
}

function onTickerKey(e) {
  const list = document.getElementById('acList');
  if (!list.classList.contains('open')) { openAC(); return; }
  if (e.key === 'ArrowDown') { e.preventDefault(); acIndex = Math.min(acIndex+1, acFiltered.length-1); renderAC(); scrollAC(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); acIndex = Math.max(acIndex-1, 0); renderAC(); scrollAC(); }
  else if (e.key === 'Enter') { e.preventDefault(); if (acIndex >= 0 && acFiltered[acIndex]) pickTicker(acFiltered[acIndex].ticker); else if (acFiltered.length > 0) pickTicker(acFiltered[0].ticker); }
  else if (e.key === 'Escape') { closeAC(); }
}

function scrollAC() {
  const list = document.getElementById('acList');
  const sel = list.querySelector('.selected');
  if (sel) sel.scrollIntoView({block:'nearest'});
}

// ===== COMPANY VIEW: note shown after opening a stock from the Home signals table =====
// Home shows only TODAY's signals, so when a row is opened we point to the Screener for
// earlier calls. The note is shown only for that route: any tab change or a fresh ticker
// search hides it again.
function renderCompanyHomeNote(show) {
  let n = document.getElementById('ciHomeNote');
  if (!n) {
    if (!show) return;
    const controls = document.querySelector('#tab-company .controls');
    if (!controls) return;
    n = document.createElement('div');
    n.id = 'ciHomeNote';
    n.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--accent-dim);border:1px solid var(--accent);border-radius:10px;padding:9px 12px;font-size:13px;color:var(--text);margin:0 0 12px;';
    n.innerHTML = '<span>ℹ️ To view previous calls, check the <a href="#" onclick="switchTab(\'screener\');return false;" style="color:var(--accent);font-weight:700;text-decoration:underline;">Screener</a> section.</span>'
      + '<button type="button" onclick="renderCompanyHomeNote(false)" aria-label="Dismiss" style="background:none;border:none;color:var(--text2);font-size:15px;cursor:pointer;padding:0 2px;">✕</button>';
    controls.insertAdjacentElement('beforebegin', n);
  }
  n.style.display = show ? 'flex' : 'none';
}
function openCompanyFromHome(ticker) {
  switchTab('company');
  pickTicker(ticker);
  renderCompanyHomeNote(true);       // after switchTab/pickTicker, which both hide it
}

function pickTicker(ticker) {
  renderCompanyHomeNote(false);
  currentTicker = ticker;
  document.getElementById('tickerSearch').value = ticker;
  document.getElementById('currentTickerLabel').innerHTML = 'Selected: <span>' + ticker + '</span>';
  closeAC();
  loadTicker(ticker);
}

function closeAC() {
  document.getElementById('acList').classList.remove('open');
}

// Close AC when clicking outside
document.addEventListener('click', e => {
  if (!e.target.closest('.ticker-selector')) closeAC();
});

// ===== COLUMN NAME NORMALIZER =====
// After SheetJS upload, column names are preserved exactly. But build a lookup map
// so we can find columns even if spacing differs slightly.
let COL_MAP = {};
function buildColMap(data) {
  COL_MAP = {};
  if (!data || data.length === 0) return;
  Object.keys(data[0]).forEach(k => {
    // key: normalized (collapsed spaces, trimmed) → original
    COL_MAP[k.trim().replace(/\s+/g,' ')] = k;
  });
}
function col(name) {
  // Return the actual column key in the data, falling back to the name itself
  return COL_MAP[name.trim().replace(/\s+/g,' ')] || name;
}
function dget(row, name) {
  return row[col(name)];
}

// ===== FINANCIAL SCORE CHANGE CHIP ====================================
// Reads the 'Financial Score Change' column (points vs. the previous report):
//   > 0 green ▲, < 0 red ▼, 0 muted ±0, blank → muted NEW.
// If the column doesn't exist in the data at all (not added to the Excel yet),
// nothing is shown, so every row doesn't get a misleading "NEW".
// ===== SIGNAL RETURN CHIP (beside Signal Price) ========================
// Return since the signal: ▲ green when the stock is above its signal price, ▼ red when below.
// Shown only when there IS an active signal (a signal date and a signal price above zero),
// so stocks with no signal get no chip. Uses the sheet's 'Signal Return %' (already in %),
// falling back to (Price − Signal Price) / Signal Price if that cell is blank.
// Return since the signal in PERCENT (e.g. 11.3), or null when the stock has no active signal.
// `p` is '' for the main signal or 'NEMI ' for the NEMI signal (columns 'NEMI Signal date' etc.).
function signalReturnPct(d, p = '') {
  const date = dget(d, p + 'Signal date');
  const sigPrice = toNum(dget(d, p + 'Signal Price'));
  const hasSignal = date != null && date !== '' && date !== '—' && Number(date) !== 0 && sigPrice != null && sigPrice > 0;
  if (!hasSignal) return null;
  const cur = toNum(dget(d, 'Price'));
  let pct = toNum(dget(d, p + 'Signal Return %'));
  if (pct == null && cur != null && cur > 0) pct = (cur - sigPrice) / sigPrice * 100;
  return (pct == null || !isFinite(pct)) ? null : pct;
}
function signalReturnChip(d, p = '') {
  const pct = signalReturnPct(d, p);
  if (pct == null) return '';
  const sigPrice = toNum(dget(d, p + 'Signal Price'));
  const cur = toNum(dget(d, 'Price'));
  const a = Math.abs(pct);
  const txt = (a < 10 ? a.toFixed(1) : String(Math.round(a))) + '%';
  const tip = `${p ? 'NEMI s' : 'S'}ignal price ${sigPrice.toFixed(2)}` + (cur != null ? ` → now ${cur.toFixed(2)}` : '') +
    ': ' + (a < 0.05 ? 'unchanged since signal' : `${txt} ${pct > 0 ? 'up' : 'down'} since signal`);
  if (a < 0.05) return `<span class="score-delta flat" title="${tip}">±0%</span>`;
  return pct > 0
    ? `<span class="score-delta up" title="${tip}">▲${txt}</span>`
    : `<span class="score-delta down" title="${tip}">▼${txt}</span>`;
}
// ===== DAY CHANGE CHIP (beside Price) ====================================
// Today's price change in rupees: ▲ green up, ▼ red down, ±0.00 muted when flat.
function dayChangeChip(d) {
  const n = toNum(dget(d, 'Day Change'));
  if (n == null) return '';
  const fmt2 = x => x.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const pct = toNum(dget(d, 'Day Change %'));
  const tip = `Day change ${n > 0 ? '+' : n < 0 ? '-' : ''}${fmt2(Math.abs(n))}` + (pct != null && pct !== 0 ? ` (${pct > 0 ? '+' : ''}${pct.toFixed(2)}%)` : '');
  if (n === 0) return `<span class="score-delta flat" title="${tip}">±0.00</span>`;
  return n > 0
    ? `<span class="score-delta up" title="${tip}">▲${fmt2(n)}</span>`
    : `<span class="score-delta down" title="${tip}">▼${fmt2(Math.abs(n))}</span>`;
}

// ===== RELATIVE VOLUME CHIP (beside Volume) ==============================
// Today's volume as a multiple of the average: green above 1.5x, red below 0.5x, muted in between.
function relVolValue(d) { return toNum(dget(d, 'Relative Vol') ?? dget(d, 'Rel Vol')); }
function relVolChip(d) {
  const n = relVolValue(d);
  if (n == null) return '';
  const cls = n > 1.5 ? 'up' : n < 0.5 ? 'down' : 'flat';
  return `<span class="score-delta ${cls}" title="Relative volume ${n.toFixed(2)}x the average (green above 1.5x, red below 0.5x)">${n.toFixed(2)}x</span>`;
}
// ===== FAIR VALUE vs PRICE CHIP ========================================
// Upside/downside to Fair Value relative to the current price:
//   (Fair Value − Price) / Price.  ▲ green = trading below fair value (upside),
//   ▼ red = trading above fair value (downside).
function fairValueChip(d) {
  const fv = toNum(dget(d, 'Fair Value'));
  const price = toNum(dget(d, 'Price'));
  if (fv == null || price == null || !(price > 0) || !(fv > 0)) return '';
  const pct = (fv - price) / price * 100;
  const a = Math.abs(pct);
  const txt = (a < 10 ? a.toFixed(1) : String(Math.round(a))) + '%';
  const tip = `Fair value ${fv.toFixed(2)} vs price ${price.toFixed(2)}: ` +
    (a < 0.05 ? 'at fair value' : `${txt} ${pct > 0 ? 'upside' : 'downside'}`);
  if (a < 0.05) return `<span class="score-delta flat" title="${tip}">±0%</span>`;
  return pct > 0
    ? `<span class="score-delta up" title="${tip}">▲${txt}</span>`
    : `<span class="score-delta down" title="${tip}">▼${txt}</span>`;
}
let _scoreChangeColPresent = null;
function scoreChangeColPresent() {
  if (_scoreChangeColPresent === null || (!_scoreChangeColPresent && typeof SOURCE_DATA !== 'undefined' && SOURCE_DATA.length)) {
    _scoreChangeColPresent = (typeof SOURCE_DATA !== 'undefined' && Array.isArray(SOURCE_DATA))
      ? SOURCE_DATA.some(r => { const v = r[col('Financial Score Change')]; return v !== undefined && v !== null && v !== ''; })
      : false;
  }
  return _scoreChangeColPresent;
}
function scoreDeltaChip(d) {
  if (!scoreChangeColPresent()) return '';
  const raw = d[col('Financial Score Change')];
  const n = (raw === undefined || raw === null || raw === '') ? null : parseFloat(raw);
  if (n == null || isNaN(n)) return '<span class="score-delta new" title="No previous score to compare with">NEW</span>';
  const fmtN = x => Number.isInteger(x) ? String(x) : x.toFixed(1);
  const score = parseFloat(d['total improvement']);
  const prevTxt = isNaN(score) ? '' : `Previous score ${fmtN(Math.round((score - n) * 10) / 10)} → now ${fmtN(score)}`;
  if (n > 0) return `<span class="score-delta up" title="${prevTxt}">▲${fmtN(n)}</span>`;
  if (n < 0) return `<span class="score-delta down" title="${prevTxt}">▼${fmtN(Math.abs(n))}</span>`;
  return `<span class="score-delta flat" title="${prevTxt || 'Score unchanged'}">±0</span>`;
}

// ===== COUNTER ANIMATION ===========================================
// Smoothly counts from previous value to new value in ~600ms.
// Works with any element that contains a formatted number string.
// Non-numeric values (—, n/a) are set instantly without animation.
function animateCount(el, newText, duration = 600) {
  if (!el) return;
  const oldText = el.textContent || '';
  // Extract raw numbers — strip %, commas, B/M/K suffixes for parsing
  const parse = s => parseFloat(String(s).replace(/[,%BKMBT₹$+]/gi, '')) || 0;
  const oldVal = parse(oldText);
  const newVal = parse(newText);
  if (isNaN(oldVal) || isNaN(newVal) || oldText === newText || !isFinite(newVal)) {
    el.textContent = newText;
    return;
  }
  const start = performance.now();
  // Determine decimal places from the target string
  const decimals = (newText.match(/\.(\d+)/) || ['', ''])[1].length;
  const suffix = newText.replace(/^[+\-]?[\d.,]+/, ''); // e.g. '%', 'B', 'M'
  const prefix = newText.match(/^[+\-](?=\d)/) ? newText[0] : '';
  const step = ts => {
    const elapsed = ts - start;
    const t = Math.min(elapsed / duration, 1);
    // Ease out cubic
    const eased = 1 - Math.pow(1 - t, 3);
    const curr = oldVal + (newVal - oldVal) * eased;
    el.textContent = prefix + curr.toFixed(decimals) + suffix;
    if (t < 1) requestAnimationFrame(step);
    else el.textContent = newText; // snap to exact final value
  };
  requestAnimationFrame(step);
}

// Wrap setEl so numeric KPI values animate instead of snapping
const _origSetEl = setEl;
function setEl(id, text) {
  const el = document.getElementById(id);
  if (!el) return;
  // Animate only known KPI value elements; everything else sets instantly
  const KPI_ANIMATE_IDS = new Set(['kpiEPS','kpiTTM','kpiRev','kpiROE','kpiDE','kpiCFO','kpiSig','kpiOpMgn']);
  if (KPI_ANIMATE_IDS.has(id) && el.textContent !== text) {
    animateCount(el, text, 600);
  } else {
    el.textContent = text;
  }
}
function excelSerialToDateStr(serial) {
  // Excel serial: days since 1900-01-01 (with leap year bug)
  const utc = (serial - 25569) * 86400 * 1000;
  const d = new Date(utc);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth()+1).padStart(2,'0');
  const dd = String(d.getUTCDate()).padStart(2,'0');
  return `${y}-${m}-${dd}`;
}

function getDateStr(val) {
  if (!val) return '';
  if (typeof val === 'number') return excelSerialToDateStr(val);
  return String(val).substring(0, 10);
}
// Converts an ISO "YYYY-MM-DD" string (or Excel serial) into a YYYYMMDD number
// for numeric comparison — used by the "Last Period End Date" column filter,
// which asks the user to type a YYYYMMDD value like Signal date's filter does.
function isoDateToYYYYMMDD(val) {
  const s = getDateStr(val);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return parseInt(m[1] + m[2] + m[3], 10);
}

// ===== QUARTER KEY HELPER =====
// Maps a company's Last Period End Date to the correct CFO/ROE/D/E column keys
// and derives the 4 quarter labels for charts
function getQuarterKeys(lastDate) {
  const dateStr = getDateStr(lastDate);

  // All available quarter columns in the data (in chronological order)
  const allQuarters = [
    { label: '2025-Q3', date: '2025-09-30', suffix: '2025-Q3' },
    { label: '2025-Q4', date: '2025-12-31', suffix: '2025-Q4' },
    { label: '2026-Q1', date: '2026-03-31', suffix: '2026-Q1' },
  ];

  // Map end date → which 3 hardcoded columns to use (Q-3 relative position, Q-2, latest)
  // The EPS/Rev/NI cols are already relative (Q-3, Q-2, Q-1, Latest) so we only need
  // to figure out which 3 of the fixed-name CFO/ROE/DE cols match Q-3, Q-2, Q-1(latest)
  // for this company's reporting cycle.
  //
  // Latest date       → Latest col     → Q-2 col       → Q-3 col
  // 2026-03-31 (Q1)   → 2026-Q1        → 2025-Q4       → 2025-Q3
  // 2025-12-31 (Q4)   → 2025-Q4        → 2025-Q3       → (no Q-5, use Q3 again)
  // 2025-09-30 (Q3)   → 2025-Q3        → (no earlier)  → (no earlier)
  // 2025-06-30 (Q2)   → 2025-Q3 best   → —             → —

  let idxLatest;
  if (dateStr >= '2026-03-01') idxLatest = 2;       // 2026-Q1
  else if (dateStr >= '2025-12-01') idxLatest = 1;  // 2025-Q4
  else idxLatest = 0;                               // 2025-Q3 or earlier

  // Pick 3 indices: [Q-3, Q-2, latest]
  const i2 = idxLatest;
  const i1 = Math.max(0, idxLatest - 1);
  const i0 = Math.max(0, idxLatest - 2);

  const qAt = (i) => allQuarters[i].suffix;

  // Chart labels: derive 4 quarters ending at lastDate
  const chartLabels = quartersBefore(dateStr, 4);

  return {
    cfo:    [`CFO ${qAt(i0)}`,          `CFO ${qAt(i1)}`,          `CFO ${qAt(i2)}`],
    roe:    [`ROE ${qAt(i0)}`,          `ROE ${qAt(i1)}`,          `ROE ${qAt(i2)}`],
    de:     [`Debt/Equity ${qAt(i0)}`,  `Debt/Equity ${qAt(i1)}`,  `Debt/Equity ${qAt(i2)}`],
    labels: chartLabels,
  };
}

// Single source of truth for the 9 KPI Summary rows — used by the Company
// View table (with sector averages) and by the Comparison tab charts
// (across up to 6 companies). Keeping this in one place means the two
// views can never drift out of sync with each other.
function computeKpiRows(d, qKeys) {
  qKeys = qKeys || getQuarterKeys(d['Last Period End Date']);
  return [
    {key:'epsQ',   label:'EPS (Q)',    sectorKey:'epsQ',     vals:[dget(d,'EPS  Q-3'),dget(d,'EPS  Q-2'),dget(d,'EPS  Q-1'),dget(d,'Latest EPS  Q')], pct:false},
    {key:'epsTTM', label:'EPS (TTM)',  sectorKey:'epsTTM',    vals:[dget(d,'TTM EPS Q-3'),dget(d,'TTM EPS Q-2'),dget(d,'TTM EPS Q-1'),dget(d,'Latest TTM EPS Q')], pct:false},
    {key:'rev',    label:'Revenue',    sectorKey:null,        vals:[dget(d,'Revenue - Q-3'),dget(d,'Revenue - Q-2'),dget(d,'Revenue - Q-1'),dget(d,'Revenue - Q')], pct:false, big:true},
    {key:'opMgn',  label:'Op Margin',  sectorKey:'opMargin',  vals:[dget(d,'Op Income-Q-3'),dget(d,'Op Income-Q-2'),dget(d,'Op Income-Q-1'),dget(d,'Op Income-Q')], pct:true},
    {key:'netMgn', label:'Net Margin', sectorKey:null,        vals:[dget(d,'Net Income -Q-3'),dget(d,'Net Income -Q-2'),dget(d,'Net Income -Q-1'),dget(d,'Net Income -Q')], pct:true},
    {key:'roe',    label:'ROE',        sectorKey:'roe',       vals:[null,dget(d,qKeys.roe[0]),dget(d,qKeys.roe[1]),dget(d,qKeys.roe[2])], pct:true},
    {key:'cfo',    label:'CFO',        sectorKey:'cfo',       vals:[null,dget(d,qKeys.cfo[0]),dget(d,qKeys.cfo[1]),dget(d,qKeys.cfo[2])], pct:false, big:true},
    {key:'de',     label:'D/E',        sectorKey:'de',        vals:[null,dget(d,qKeys.de[0]),dget(d,qKeys.de[1]),dget(d,qKeys.de[2])], pct:false},
    {key:'divY',   label:'Div Yield',  sectorKey:'divYield',  vals:[null,divYFrac(dget(d,'Div Y Q-2')),divYFrac(dget(d,'Div Y Q-1')),divYFrac(dget(d,'Latest Div Y Q'))], pct:true},
  ];
}
function kpiFmtFn(row) {
  return row.big ? fmtBig : (row.pct ? fmtPct : v => fmt(v, row.dec != null ? row.dec : 3));
}

function quartersBefore(endDateStr, n) {
  // Returns n quarter-end labels ending at endDateStr (YYYY-MM-DD)
  const qEnds = ['03-31','06-30','09-30','12-31'];
  const qLabels = ['Q1','Q2','Q3','Q4'];
  const d = new Date(endDateStr);
  const year = d.getFullYear();
  const month = d.getMonth() + 1; // 1-based
  // find which quarter index this is
  let qi = month <= 3 ? 0 : month <= 6 ? 1 : month <= 9 ? 2 : 3;
  let y = year;
  const result = [];
  for (let i = 0; i < n; i++) {
    result.unshift(`${y}-${qLabels[qi]}`);
    qi--;
    if (qi < 0) { qi = 3; y--; }
  }
  return result;
}

// ===== COMPANY TAB: score + fair value cards next to the search box =====
// Builds #ciTopStrip right after the ticker search box and moves the Financial
// Score box into it. Creates the Fair Value box if the page doesn't have one, so
// index.html and admin.html both work without markup changes. Element IDs stay the
// same, so share/screenshot code that reads #ciScore keeps working.
function ensureCompanyTopStrip() {
  let strip = document.getElementById('ciTopStrip');
  if (!strip) {
    const controls = document.querySelector('#tab-company .controls');
    const selector = controls && controls.querySelector('.ticker-selector');
    if (!selector) return null;
    strip = document.createElement('div');
    strip.id = 'ciTopStrip';
    strip.className = 'ci-top-strip';
    // Right NEXT TO the search box (same row on desktop; stacked under it on phones).
    // The company info card is made full-width in CSS so it can't be squeezed into
    // the search box's narrow column.
    selector.insertAdjacentElement('afterend', strip);
  }
  const scoreBox = document.getElementById('ciScore')?.closest('.score-box');
  if (scoreBox && scoreBox.parentElement !== strip) strip.appendChild(scoreBox);
  let fvEl = document.getElementById('ciFairValue');
  if (!fvEl) {
    const box = document.createElement('div');
    box.className = 'score-box ci-fv-box';
    box.innerHTML = '<div class="score-label">Fair Value (PKR)</div><div class="ci-fv-value" id="ciFairValue">—</div>';
    strip.appendChild(box);
  } else {
    const fvBox = fvEl.closest('.info-item') || fvEl.closest('.score-box');
    if (fvBox && fvBox.parentElement !== strip) {
      fvBox.classList.add('score-box', 'ci-fv-box');
      fvBox.classList.remove('info-item');
      fvBox.removeAttribute('style');
      strip.appendChild(fvBox);
    }
  }
  return strip;
}

// ===== LOAD TICKER =====
function loadTicker(ticker) {
  const d = SOURCE_DATA.find(r => String(r.Ticker) === String(ticker));
  if (!d) return;

  // Single source of truth for the "Selected: TICKER" label. Previously this
  // was only set inside pickTicker() (the manual search-selection path), so
  // the automatic first-ticker load in init() — which calls loadTicker()
  // directly — never updated it, leaving it stuck on its static HTML
  // placeholder forever. That stale value then fed into the EPS Trend / KPI
  // Summary header badges (which read from this label), showing the wrong
  // ticker even though the rest of Company View was correct.
  const tickerLabelEl = document.getElementById('currentTickerLabel');
  if (tickerLabelEl) tickerLabelEl.innerHTML = 'Selected: <span>' + ticker + '</span>';

  ensureCompanyTopStrip();

  // Same badges shown next to the ticker in the Stock Screener table
  setHTML('ciTickerBadges', tickerBadges(d));

  // Company info
  setEl('ciName',   d.Name   || '—');
  setEl('ciSector', d.Sector || '—');
  setEl('ciIndex',  d.Index  || '—');
  const rawDate = dget(d,'Last Period End Date');
  setEl('ciPeriod', getDateStr(rawDate) || '—');
  const peRatio = dget(d,'P/E Ratio');
  setEl('ciPE', peRatio != null ? fmt(peRatio, 2) : '—');
  const price = dget(d,'Price');
  setEl('ciPrice', price != null ? Number(price).toFixed(2) : '—');

  const score = dget(d,'total improvement');
  // Same coloured pill the Screener uses for Fin. Score (rounded to whole number)
  const scoreNum = toNum(score);
  const scorePillCls = scoreNum == null ? '' : (scoreNum >= 80 ? 'pill-good' : scoreNum >= 50 ? 'pill-neutral' : 'pill-bad');
  setHTML('ciScore', scoreNum == null ? '—' : `<span class="pill ${scorePillCls}" style="font-size:inherit;padding:2px 12px;">${scoreNum.toFixed(0)}</span>`);
  setClass('ciScore', 'score-value ' + scoreColor(score));
  setEl('ciScoreHint', scoreNum >= 80 ? '🟢 Strong' : scoreNum >= 40 ? '🟡 Moderate' : '🔴 Weak');
  // Fair Value with the same ▲/▼ upside chip as the Screener / Portfolio
  const fvRaw = dget(d,'Fair Value');
  const fvNum = toNum(fvRaw);
  const fvEl2 = document.getElementById('ciFairValue');
  if (fvNum == null) {
    setHTML('ciFairValue', '—');
    if (fvEl2) fvEl2.title = fvRaw == null || fvRaw === '' ? 'No Fair Value in the data for this stock' : `Fair Value in the data could not be read as a number: "${fvRaw}"`;
  } else {
    setHTML('ciFairValue', `${fvNum.toFixed(2)}${fairValueChip(d)}`);
    if (fvEl2) fvEl2.title = `Fair value ${fvNum.toFixed(2)}`;
  }
  // Score-change chip beside the score. Added as a separate element (not inside
  // #ciScore) because share/screenshot code reads #ciScore's text as the score.
  const ciScoreEl = document.getElementById('ciScore');
  if (ciScoreEl) {
    let chipEl = document.getElementById('ciScoreChange');
    if (!chipEl) {
      chipEl = document.createElement('span');
      chipEl.id = 'ciScoreChange';
      ciScoreEl.insertAdjacentElement('afterend', chipEl);
      ciScoreEl.style.display = 'inline-block';   // let the chip sit on the same line
    }
    chipEl.innerHTML = scoreDeltaChip(d);
  }

  // Signal info
  const sigDate = dget(d,'Signal date');
  const sigStatus = dget(d,'Signal Status');
  const sigReturn = dget(d,'Signal Return %');
  const sigDateStr = sigDate ? fmtSignalDate(sigDate) : '—';
  setEl('ciSignalDate', sigDateStr);
  const sigStatusStr = sigStatusLabel(sigStatus) || 'No trade';
  const sigCode = sigStatusCode(sigStatus);
  const sigPillClass = (sigCode === 0 || sigCode == null) ? '' : sigStatusPillClass(sigStatus);
  setHTML('ciSignalStatus', `<span class="pill ${sigPillClass}" style="font-size:12px;padding:3px 9px;">${sigStatusStr}</span>`);
  const sigRet = toNum(sigReturn);
  const sigRetStr = sigRet != null ? ((sigRet >= 0 ? '+' : '') + sigRet.toFixed(2) + '%') : '—';
  setEl('ciSignalReturn', sigRetStr);
  setClass('ciSignalReturn', 'info-value mono ' + (sigRet != null ? (sigRet >= 0 ? 'positive' : 'negative') : ''));

  // KPI Cards
  const epsQ  = dget(d,'Latest EPS  Q');
  const epsQ1 = dget(d,'EPS  Q-1');
  setEl('kpiEPS', fmt(epsQ, 3));
  setClass('kpiEPS', 'kpi-value mono ' + (toNum(epsQ) > 0 ? 'positive' : toNum(epsQ) < 0 ? 'negative' : ''));
  setHTML('kpiEPSTrend', trendIcon(epsQ, epsQ1) + ` vs prev: ${fmt(epsQ1, 3)}`);
  setEl('kpiTTM', fmt(dget(d,'Latest TTM EPS Q'), 3));

  const rev     = dget(d,'Revenue - Q');
  const revPrev = dget(d,'Revenue - Q-1');
  setEl('kpiRev', fmtBig(rev));
  setHTML('kpiRevTrend', trendIcon(rev, revPrev) + ` prev: ${fmtBig(revPrev)}`);
  setEl('kpiOpMgn', fmtPct(dget(d,'Op Income-Q')));

  // Dynamic quarter keys based on Last Period End Date
  const qKeys = getQuarterKeys(rawDate);

  const roe  = dget(d, qKeys.roe[2]);
  const roeP = dget(d, qKeys.roe[1]);
  setEl('kpiROE', fmtPct(roe));
  setClass('kpiROE', 'kpi-value mono ' + (toNum(roe) > 0 ? 'positive' : toNum(roe) < 0 ? 'negative' : ''));
  setHTML('kpiROETrend', trendIcon(roe, roeP) + ` prev: ${fmtPct(roeP)}`);
  setEl('kpiDE', fmt(dget(d, qKeys.de[2]), 3));

  const cfo  = dget(d, qKeys.cfo[2]);
  const cfoP = dget(d, qKeys.cfo[1]);
  setEl('kpiCFO', fmtBig(cfo));
  setClass('kpiCFO', 'kpi-value mono ' + (toNum(cfo) > 0 ? 'positive' : toNum(cfo) < 0 ? 'negative' : ''));
  setHTML('kpiCFOTrend', trendIcon(cfo, cfoP) + ` prev: ${fmtBig(cfoP)}`);

  const sig = toNum(dget(d,'Signal Return %'));
  setEl('kpiSig', sig != null ? (sig >= 0 ? '+' : '') + sig.toFixed(2) + '%' : '—');
  setClass('kpiSig', 'mono ' + (sig > 0 ? 'positive' : sig < 0 ? 'negative' : ''));

  const periods = qKeys.labels;

  buildLineChart('chartEPS', periods,
    [dget(d,'EPS  Q-3'), dget(d,'EPS  Q-2'), dget(d,'EPS  Q-1'), dget(d,'Latest EPS  Q')],
    [dget(d,'TTM EPS Q-3'), dget(d,'TTM EPS Q-2'), dget(d,'TTM EPS Q-1'), dget(d,'Latest TTM EPS Q')],
    'EPS (Q)', 'EPS (TTM)'
  );
  buildBarChart('chartRev', periods,
    [dget(d,'Revenue - Q-3'), dget(d,'Revenue - Q-2'), dget(d,'Revenue - Q-1'), dget(d,'Revenue - Q')],
    'var(--accent3)'
  );
  buildLineChart('chartMargins', periods,
    [dget(d,'Op Income-Q-3'), dget(d,'Op Income-Q-2'), dget(d,'Op Income-Q-1'), dget(d,'Op Income-Q')],
    [dget(d,'Net Income -Q-3'), dget(d,'Net Income -Q-2'), dget(d,'Net Income -Q-1'), dget(d,'Net Income -Q')],
    'Op Margin', 'Net Margin', true
  );

  const sectorInfo = SECTOR_DATA.find(s => s.sector === d.Sector);

  // KPI table header
  setHTML('kpiTableHead', `
    <th>Metric</th>
    <th>${periods[0]}</th><th>${periods[1]}</th><th>${periods[2]}</th>
    <th style="color:var(--accent)">${periods[3]} ★</th>
    <th style="color:var(--accent2)">Sector Avg</th>
  `);

  const tbody = document.getElementById('kpiTableBody');
  if (tbody) {
    tbody.innerHTML = '';
    const kpiRows = computeKpiRows(d, qKeys).map(row => ({ ...row, sectorVal: sectorInfo ? sectorInfo[row.sectorKey] : null }));
    kpiRows.forEach(row => {
      const tr = document.createElement('tr');
      const fmtFn = kpiFmtFn(row);
      tr.innerHTML = `
        <td class="metric-name">${row.label}</td>
        ${row.vals.slice(0,3).map(v => `<td class="q-val ${valColor(v)}">${fmtFn(v)}</td>`).join('')}
        <td class="q-val ${valColor(row.vals[3])}" style="font-weight:700">${fmtFn(row.vals[3])}</td>
        <td class="sector-val">${row.sectorVal != null ? fmtFn(row.sectorVal) : '—'}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  // Fin. Score Breakdown (hidden but still computed safely)
  const grid = document.getElementById('breakdownGrid');
  if (grid) grid.innerHTML = '';

  // YTD peer comparison chart
  buildPeerScoreChart(ticker, d.Sector);
  buildPeerYTDChart(ticker, d.Sector);

  // Sync the EPS Trend / KPI Summary header badges immediately rather than
  // waiting for their background poll (every 800ms-1000ms) to catch up —
  // that poll is now just a defensive fallback, not the primary mechanism.
  if (typeof updateKpiBadge === 'function') updateKpiBadge();
  if (typeof updateEPSHeader === 'function') updateEPSHeader();

  // Corporate briefings / research for this company (research-feed.json)
  if (window.RS) window.RS.renderCompany(ticker);
}

// ===== CHARTS =====

// Shared chart defaults
const CHART_FONT = "'IBM Plex Mono', 'Courier New', monospace";

// Read live CSS variable (resolves per active theme at call time)
function cssVar(name, fallback) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}
function getChartTheme() {
  const t = document.documentElement.getAttribute('data-theme') || 'dark';
  if (t === 'light') return {
    grid:    'rgba(0,0,0,0.07)',
    tick:    '#64748b',
    tooltip: { bg: '#ffffff', border: '#d3daea', title: '#0f172a', body: '#475569' },
    accent:  '#0d9e7e',
    accent2: '#ea6b10',
    accent3: '#2563eb',
    good:    '#16a34a',
    bad:     '#dc2626',
    warn:    '#d97706',
    zero:    'rgba(0,0,0,0.15)',
    barPos:  'rgba(37,99,235,0.65)',
    barNeg:  'rgba(234,107,16,0.65)',
    barLast: 'rgba(13,158,126,0.85)',
    barPosBorder: '#2563eb',
    barNegBorder: '#ea6b10',
    barLastBorder:'#0d9e7e',
    scoreHigh: 'rgba(22,163,74,0.70)',
    scoreMid:  'rgba(217,119,6,0.70)',
    scoreLow:  'rgba(220,38,38,0.70)',
    scoreHighBorder: '#16a34a',
    scoreMidBorder:  '#d97706',
    scoreLowBorder:  '#dc2626',
    selectedBar: 'rgba(13,158,126,0.90)',
    selectedBarBorder: '#0d9e7e',
    lineGrad1Top: 'rgba(13,158,126,0.28)', lineGrad1Bot: 'rgba(13,158,126,0)',
    lineGrad2Top: 'rgba(234,107,16,0.20)',  lineGrad2Bot: 'rgba(234,107,16,0)',
    line1Color: '#0d9e7e', line2Color: '#ea6b10',
    pt1Pos: '#0d9e7e', pt1Neg: '#dc2626',
    pt2Pos: '#ea6b10', pt2Neg: '#dc2626',
  };
  if (t === 'bloomberg') return {
    grid:    'rgba(255,102,0,0.08)',
    tick:    '#cc5500',
    tooltip: { bg: '#111111', border: '#ff6600', title: '#ff6600', body: '#cc5500' },
    accent:  '#ff6600',
    accent2: '#ffcc00',
    accent3: '#00aaff',
    good:    '#00cc44',
    bad:     '#ff3333',
    warn:    '#ffcc00',
    zero:    'rgba(255,102,0,0.25)',
    barPos:  'rgba(0,170,255,0.55)',
    barNeg:  'rgba(255,51,51,0.55)',
    barLast: 'rgba(255,102,0,0.90)',
    barPosBorder: '#00aaff',
    barNegBorder: '#ff3333',
    barLastBorder:'#ff6600',
    scoreHigh: 'rgba(0,204,68,0.65)',
    scoreMid:  'rgba(255,204,0,0.65)',
    scoreLow:  'rgba(255,51,51,0.65)',
    scoreHighBorder: '#00cc44',
    scoreMidBorder:  '#ffcc00',
    scoreLowBorder:  '#ff3333',
    selectedBar: 'rgba(255,102,0,0.90)',
    selectedBarBorder: '#ff6600',
    lineGrad1Top: 'rgba(255,102,0,0.30)', lineGrad1Bot: 'rgba(255,102,0,0)',
    lineGrad2Top: 'rgba(255,204,0,0.20)',  lineGrad2Bot: 'rgba(255,204,0,0)',
    line1Color: '#ff6600', line2Color: '#ffcc00',
    pt1Pos: '#ff6600', pt1Neg: '#ff3333',
    pt2Pos: '#ffcc00', pt2Neg: '#ff3333',
  };
  if (t === 'tradingview') return {
    grid:    'rgba(255,255,255,0.04)',
    tick:    '#787b86',
    tooltip: { bg: '#2a2e39', border: '#363a45', title: '#d1d4dc', body: '#787b86' },
    accent:  '#2962ff',
    accent2: '#ff9800',
    accent3: '#00bcd4',
    good:    '#089981',
    bad:     '#f23645',
    warn:    '#ff9800',
    zero:    'rgba(255,255,255,0.12)',
    barPos:  'rgba(8,153,129,0.65)',
    barNeg:  'rgba(242,54,69,0.65)',
    barLast: 'rgba(41,98,255,0.88)',
    barPosBorder: '#089981',
    barNegBorder: '#f23645',
    barLastBorder:'#2962ff',
    scoreHigh: 'rgba(8,153,129,0.60)',
    scoreMid:  'rgba(255,152,0,0.60)',
    scoreLow:  'rgba(242,54,69,0.55)',
    scoreHighBorder: '#089981',
    scoreMidBorder:  '#ff9800',
    scoreLowBorder:  '#f23645',
    selectedBar: 'rgba(41,98,255,0.90)',
    selectedBarBorder: '#2962ff',
    lineGrad1Top: 'rgba(41,98,255,0.28)', lineGrad1Bot: 'rgba(41,98,255,0)',
    lineGrad2Top: 'rgba(8,153,129,0.20)',  lineGrad2Bot: 'rgba(8,153,129,0)',
    line1Color: '#2962ff', line2Color: '#089981',
    pt1Pos: '#089981', pt1Neg: '#f23645',
    pt2Pos: '#2962ff', pt2Neg: '#f23645',
  };
  // dark (default)
  return {
    grid:    'rgba(255,255,255,0.05)',
    tick:    '#8a9bc0',
    tooltip: { bg: '#202c42', border: '#2e3a52', title: '#f0f4ff', body: '#8a9bc0' },
    accent:  '#00c49a',
    accent2: '#f97316',
    accent3: '#3b82f6',
    good:    '#22c55e',
    bad:     '#ef4444',
    warn:    '#f59e0b',
    zero:    'rgba(255,255,255,0.18)',
    barPos:  'rgba(59,130,246,0.68)',
    barNeg:  'rgba(249,115,22,0.68)',
    barLast: 'rgba(0,196,154,0.88)',
    barPosBorder: '#3b82f6',
    barNegBorder: '#f97316',
    barLastBorder:'#00c49a',
    scoreHigh: 'rgba(34,197,94,0.60)',
    scoreMid:  'rgba(245,158,11,0.60)',
    scoreLow:  'rgba(239,68,68,0.55)',
    scoreHighBorder: '#22c55e',
    scoreMidBorder:  '#f59e0b',
    scoreLowBorder:  '#ef4444',
    selectedBar: 'rgba(0,196,154,0.90)',
    selectedBarBorder: '#00c49a',
    lineGrad1Top: 'rgba(0,196,154,0.26)', lineGrad1Bot: 'rgba(0,196,154,0)',
    lineGrad2Top: 'rgba(249,115,22,0.18)',  lineGrad2Bot: 'rgba(249,115,22,0)',
    line1Color: '#00c49a', line2Color: '#f97316',
    pt1Pos: '#00c49a', pt1Neg: '#ef4444',
    pt2Pos: '#f97316', pt2Neg: '#ef4444',
  };
}

function makeGradient(ctx, canvas, hexTop, hexBot) {
  const gr = ctx.createLinearGradient(0, 0, 0, canvas.offsetHeight || 220);
  gr.addColorStop(0, hexTop);
  gr.addColorStop(1, hexBot);
  return gr;
}

function sharedScales(yFmt) {
  const th = getChartTheme();
  return {
    x: {
      grid: { color: th.grid, drawBorder: false },
      ticks: { color: th.tick, font: { size: 10, family: CHART_FONT }, maxRotation: 0 },
      border: { display: false }
    },
    y: {
      grid: { color: th.grid, drawBorder: false },
      ticks: { color: th.tick, font: { size: 10, family: CHART_FONT }, callback: yFmt || (v => v) },
      border: { display: false }
    }
  };
}

function sharedTooltip(valueFmt) {
  const th = getChartTheme();
  return {
    backgroundColor: th.tooltip.bg,
    borderColor: th.tooltip.border,
    borderWidth: 1,
    titleColor: th.tooltip.title,
    bodyColor: th.tooltip.body,
    padding: 10,
    cornerRadius: 6,
    titleFont: { size: 11, family: CHART_FONT },
    bodyFont:  { size: 11, family: CHART_FONT },
    callbacks: valueFmt ? { label: ctx => ` ${ctx.dataset.label}: ${valueFmt(ctx.raw)}` } : {}
  };
}

// Like sharedTooltip but appends a % change vs. the previous period.
// dataArrays is an array of the raw number arrays (one per dataset) so the
// callback can look up the prior value by index.
function sharedTooltipWithChange(valueFmt, dataArrays, isPercent) {
  const th = getChartTheme();
  return {
    backgroundColor: th.tooltip.bg,
    borderColor: th.tooltip.border,
    borderWidth: 1,
    titleColor: th.tooltip.title,
    bodyColor: th.tooltip.body,
    padding: 10,
    cornerRadius: 6,
    titleFont: { size: 11, family: CHART_FONT },
    bodyFont:  { size: 11, family: CHART_FONT },
    callbacks: {
      label: ctx => {
        const val = ctx.raw;
        const idx = ctx.dataIndex;
        const dsIdx = ctx.datasetIndex;
        const arr = dataArrays[dsIdx] || [];
        const formattedVal = valueFmt(val);

        // Find the nearest previous non-null value for % change
        let prevVal = null;
        for (let i = idx - 1; i >= 0; i--) {
          if (arr[i] != null && arr[i] !== 0) { prevVal = arr[i]; break; }
        }

        let changeSuffix = '';
        if (val != null && prevVal != null && prevVal !== 0) {
          const pct = ((val - prevVal) / Math.abs(prevVal)) * 100;
          const sign = pct >= 0 ? '+' : '';
          const arrow = pct >= 0 ? '▲' : '▼';
          changeSuffix = `  ${arrow} ${sign}${pct.toFixed(1)}%`;
        }
        return ` ${ctx.dataset.label}: ${formattedVal}${changeSuffix}`;
      }
    }
  };
}

function buildLineChart(id, labels, data1, data2, label1, label2, isPercent) {
  if (charts[id]) { charts[id].destroy(); }
  const canvas = document.getElementById(id);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const th = getChartTheme();

  // Gradient fills — resolved to real hex at render time
  const grad1 = ctx.createLinearGradient(0, 0, 0, 260);
  grad1.addColorStop(0,   th.lineGrad1Top);
  grad1.addColorStop(0.7, th.lineGrad1Bot);
  grad1.addColorStop(1,   th.lineGrad1Bot);

  const grad2 = ctx.createLinearGradient(0, 0, 0, 260);
  grad2.addColorStop(0,   th.lineGrad2Top);
  grad2.addColorStop(1,   th.lineGrad2Bot);

  const ptColor1 = (data1||[]).map(v => (v == null ? th.tick : v >= 0 ? th.pt1Pos : th.pt1Neg));
  const ptColor2 = (data2||[]).map(v => (v == null ? th.tick : v >= 0 ? th.pt2Pos : th.pt2Neg));

  charts[id] = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: label1,
          data: data1,
          borderColor: th.line1Color,
          backgroundColor: grad1,
          tension: 0.35,
          fill: true,
          borderWidth: 2.5,
          pointRadius: 5,
          pointHoverRadius: 8,
          pointBackgroundColor: ptColor1,
          pointBorderColor: th.tooltip.bg,
          pointBorderWidth: 2,
          pointHoverBorderWidth: 2,
          pointHoverBackgroundColor: th.line1Color,
        },
        {
          label: label2,
          data: data2,
          borderColor: th.line2Color,
          backgroundColor: grad2,
          tension: 0.35,
          fill: true,
          borderWidth: 2,
          borderDash: [5, 4],
          pointRadius: 4,
          pointHoverRadius: 7,
          pointBackgroundColor: ptColor2,
          pointBorderColor: th.tooltip.bg,
          pointBorderWidth: 2,
          pointHoverBackgroundColor: th.line2Color,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 400, easing: 'easeOutCubic' },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: {
            color: th.tick,
            font: { size: 10, family: CHART_FONT },
            usePointStyle: true,
            pointStyleWidth: 10,
            padding: 18,
            boxHeight: 2,
            generateLabels: chart => chart.data.datasets.map((ds, i) => ({
              text: ds.label,
              fillStyle: ds.borderColor,
              strokeStyle: ds.borderColor,
              fontColor: ds.borderColor,
              lineWidth: 2,
              pointStyle: 'line',
              datasetIndex: i,
              hidden: !chart.isDatasetVisible(i),
            })),
          }
        },
        tooltip: sharedTooltipWithChange(
          v => v == null ? '—' : (isPercent ? (v*100).toFixed(1) + '%' : fmt(v, 3)),
          [data1, data2],
          isPercent
        )
      },
      scales: {
        x: {
          grid: { color: th.grid, drawBorder: false },
          ticks: { color: th.tick, font: { size: 10, family: CHART_FONT }, maxRotation: 0 },
          border: { display: false }
        },
        y: {
          grid: { color: th.grid, drawBorder: false },
          border: { display: false },
          ticks: {
            color: th.tick, font: { size: 10, family: CHART_FONT },
            callback: v => isPercent ? (v*100).toFixed(0) + '%' : (v == null ? '' : parseFloat(v.toFixed(2)))
          },
          afterBuildTicks: axis => {
            if (!axis.ticks.find(t => t.value === 0)) axis.ticks.push({ value: 0 });
            axis.ticks.sort((a,b) => a.value - b.value);
          }
        }
      }
    }
  });

  // Zero-line plugin
  const zeroId = 'zeroLine_' + id;
  const zeroPlugin = {
    id: zeroId,
    afterDraw(chart) {
      const yScale = chart.scales.y;
      if (!yScale) return;
      const y0 = yScale.getPixelForValue(0);
      if (y0 < yScale.top || y0 > yScale.bottom) return;
      const c = chart.ctx;
      c.save();
      c.beginPath();
      c.moveTo(chart.chartArea.left, y0);
      c.lineTo(chart.chartArea.right, y0);
      c.strokeStyle = getChartTheme().zero;
      c.lineWidth = 1;
      c.setLineDash([4, 4]);
      c.stroke();
      c.restore();
    }
  };
  charts[id].options._zeroPlugin = zeroPlugin;
  Chart.register(zeroPlugin);
}

function buildBarChart(id, labels, data, color) {
  if (charts[id]) { charts[id].destroy(); }
  const canvas = document.getElementById(id);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const th = getChartTheme();

  const barColors = (data||[]).map(v =>
    v == null ? th.barPos : v >= 0 ? th.barPos : th.barNeg
  );
  const barBorders = (data||[]).map(v =>
    v == null ? th.barPosBorder : v >= 0 ? th.barPosBorder : th.barNegBorder
  );

  // Highlight the most recent bar with accent color
  if (data && data.length > 0) {
    const last = data[data.length - 1];
    barColors[data.length - 1]  = last >= 0 ? th.barLast : th.barNeg;
    barBorders[data.length - 1] = last >= 0 ? th.barLastBorder : th.barNegBorder;
  }

  charts[id] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Revenue',
        data: data,
        backgroundColor: barColors,
        borderColor: barBorders,
        borderWidth: 1.5,
        borderRadius: 5,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 400, easing: 'easeOutCubic' },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: sharedTooltipWithChange(v => v == null ? '—' : fmtBig(v), [data])
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: th.tick, font: { size: 10, family: CHART_FONT }, maxRotation: 0 },
          border: { display: false }
        },
        y: {
          grid: { color: th.grid, drawBorder: false },
          ticks: { color: th.tick, font: { size: 10, family: CHART_FONT }, callback: v => fmtBig(v) },
          border: { display: false }
        }
      }
    }
  });
}

// ===== COMPARISON TAB — multi-company chart =====
// Fixed palette so each selected company keeps the same color across all
// 9 KPI charts. Chosen to stay legible against every theme (dark, light,
// bloomberg, cream, tradingview) rather than pulling from theme vars.
const COMPARE_COLORS = ['#4f8fef', '#f2994a', '#27ae60', '#eb5757', '#9b59b6', '#17a2a2'];

function buildCompareChart(id, labels, series, isPercent, big, indexed) {
  if (charts[id]) { charts[id].destroy(); }
  const canvas = document.getElementById(id);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const th = getChartTheme();

  const valueFmt = v => v == null ? '—' : (indexed ? v.toFixed(1) : isPercent ? (v*100).toFixed(1) + '%' : big ? fmtBig(v) : fmt(v, 3));

  charts[id] = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: series.map(s => ({
        label: s.label,
        data: s.data,
        borderColor: s.color,
        backgroundColor: s.color,
        tension: 0.3,
        fill: false,
        borderWidth: 2.25,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: s.color,
        pointBorderColor: th.tooltip.bg,
        pointBorderWidth: 1.5,
        spanGaps: true,
      }))
    },
    plugins: indexed ? [{
      id: 'cmpBaseline',
      afterDraw: chart => {
        const { ctx: c, chartArea, scales } = chart;
        if (!chartArea || !scales.y) return;
        const y = scales.y.getPixelForValue(100);
        if (y < chartArea.top || y > chartArea.bottom) return;
        c.save();
        c.strokeStyle = th.grid;
        c.setLineDash([4,4]);
        c.beginPath();
        c.moveTo(chartArea.left, y);
        c.lineTo(chartArea.right, y);
        c.stroke();
        c.restore();
      }
    }] : [],
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 350, easing: 'easeOutCubic' },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: {
            color: th.tick,
            font: { size: 10, family: CHART_FONT },
            usePointStyle: true,
            pointStyleWidth: 10,
            padding: 14,
            boxHeight: 2,
          }
        },
        tooltip: {
          backgroundColor: th.tooltip.bg,
          titleColor: th.tooltip.title,
          bodyColor: th.tooltip.body,
          borderColor: th.tooltip.border,
          borderWidth: 1,
          padding: 10,
          titleFont: { family: CHART_FONT, size: 11 },
          bodyFont: { family: CHART_FONT, size: 11 },
          callbacks: {
            label: ctx2 => `${ctx2.dataset.label}: ${valueFmt(ctx2.parsed.y)}`
          }
        }
      },
      scales: {
        x: {
          grid: { color: th.grid, drawBorder: false },
          ticks: { color: th.tick, font: { size: 10, family: CHART_FONT }, maxRotation: 0 },
          border: { display: false }
        },
        y: {
          grid: { color: th.grid, drawBorder: false },
          border: { display: false },
          ticks: {
            color: th.tick, font: { size: 10, family: CHART_FONT },
            callback: v => indexed ? v.toFixed(0) : isPercent ? (v*100).toFixed(0) + '%' : (big ? fmtBig(v) : v)
          }
        }
      }
    }
  });
}

function buildPeerScoreChart(ticker, sector) {
  if (charts['peerScore']) { charts['peerScore'].destroy(); delete charts['peerScore']; }
  const canvas = document.getElementById('chartPeerScore');
  if (!canvas) return;

  const peers = SOURCE_DATA
    .filter(r => r.Sector === sector && r.Ticker && r.Ticker !== '0')
    .map(r => ({
      ticker: String(r.Ticker),
      name:   String(r.Name || r.Ticker),
      score:  toNum(dget(r, 'total improvement'))
    }))
    .filter(p => p.score != null)
    .sort((a, b) => b.score - a.score);

  const labelEl = document.getElementById('peerScoreLabel');
  if (labelEl) labelEl.textContent = `${peers.length} companies · ${sector}`;

  const card = document.getElementById('peerScoreCard');
  if (peers.length === 0) { if (card) card.style.display = 'none'; return; }
  if (card) card.style.display = '';

  const barH = Math.max(200, peers.length * 26);
  canvas.parentElement.style.height = barH + 'px';

  const selectedIdx = peers.findIndex(p => p.ticker === String(ticker));

  const th = getChartTheme();
  const bgColors = peers.map((p, i) => {
    if (i === selectedIdx) return th.selectedBar;
    return p.score >= 80 ? th.scoreHigh : p.score >= 40 ? th.scoreMid : th.scoreLow;
  });
  const borderColors = peers.map((p, i) => {
    if (i === selectedIdx) return th.selectedBarBorder;
    return p.score >= 80 ? th.scoreHighBorder : p.score >= 40 ? th.scoreMidBorder : th.scoreLowBorder;
  });
  const borderWidths = peers.map((_, i) => i === selectedIdx ? 2.5 : 1);

  const ctx = canvas.getContext('2d');
  charts['peerScore'] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: peers.map(p => p.ticker),
      datasets: [{
        label: 'Financial Score',
        data: peers.map(p => p.score),
        backgroundColor: bgColors,
        borderColor: borderColors,
        borderWidth: borderWidths,
        borderRadius: 4,
        borderSkipped: false,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 400, easing: 'easeOutCubic' },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...sharedTooltip(),
          callbacks: {
            label: ctx => ` Financial Score: ${ctx.parsed.x.toFixed(1)}`,
            title: ctx => {
              const p = peers[ctx[0].dataIndex];
              return `${p.ticker}  ${p.name.length > 32 ? p.name.substring(0,30)+'…' : p.name}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { color: th.grid, drawBorder: false },
          ticks: { color: th.tick, font: { size: 10, family: CHART_FONT }, callback: v => v.toFixed(0) },
          border: { display: false }
        },
        y: {
          grid: { display: false },
          ticks: {
            color: ctx => ctx.index === selectedIdx ? th.accent : th.tick,
            font: ctx => ({ size: 10, family: CHART_FONT, weight: ctx.index === selectedIdx ? '700' : '400' })
          },
          border: { display: false }
        }
      }
    }
  });
}

function buildPeerYTDChart(ticker, sector) {
  if (charts['peerYTD']) { charts['peerYTD'].destroy(); delete charts['peerYTD']; }
  const canvas = document.getElementById('chartPeerYTD');
  if (!canvas) return;

  // Gather all peers in the same sector with a valid YTD value
  const peers = SOURCE_DATA
    .filter(r => r.Sector === sector && r.Ticker && r.Ticker !== '0')
    .map(r => ({
      ticker: String(r.Ticker),
      name:   String(r.Name || r.Ticker),
      ytd:    toNum(dget(r, 'YTD Return %'))
    }))
    .filter(p => p.ytd != null)
    .sort((a, b) => b.ytd - a.ytd);

  // Update label
  const labelEl = document.getElementById('peerYTDLabel');
  if (labelEl) labelEl.textContent = `${peers.length} companies · ${sector}`;

  // Hide card if no data
  const card = document.getElementById('peerYTDCard');
  if (peers.length === 0) { if (card) card.style.display = 'none'; return; }
  if (card) card.style.display = '';

  // Dynamic height: 26px per bar, min 200px
  const barH = Math.max(200, peers.length * 26);
  canvas.parentElement.style.height = barH + 'px';

  const labels = peers.map(p => p.ticker);
  const values = peers.map(p => p.ytd);
  const selectedIdx = peers.findIndex(p => p.ticker === String(ticker));

  // Colour each bar using theme
  const th2 = getChartTheme();
  const bgColors = peers.map((p, i) => {
    if (i === selectedIdx) return th2.selectedBar;
    return p.ytd >= 0 ? th2.scoreHigh : th2.scoreLow;
  });
  const borderColors = peers.map((p, i) => {
    if (i === selectedIdx) return th2.selectedBarBorder;
    return p.ytd >= 0 ? th2.scoreHighBorder : th2.scoreLowBorder;
  });
  const borderWidths = peers.map((p, i) => i === selectedIdx ? 2.5 : 1);

  const ctx = canvas.getContext('2d');
  charts['peerYTD'] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'YTD Return %',
        data: values,
        backgroundColor: bgColors,
        borderColor: borderColors,
        borderWidth: borderWidths,
        borderRadius: 4,
        borderSkipped: false,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 400, easing: 'easeOutCubic' },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...sharedTooltip(),
          callbacks: {
            label: ctx => {
              const v = ctx.parsed.x;
              return ` ${v >= 0 ? '+' : ''}${v.toFixed(2)}%`;
            },
            title: ctx => {
              const p = peers[ctx[0].dataIndex];
              return `${p.ticker}  ${p.name.length > 32 ? p.name.substring(0,30)+'…' : p.name}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { color: th2.grid, drawBorder: false },
          ticks: {
            color: th2.tick,
            font: { size: 10, family: CHART_FONT },
            callback: v => (v >= 0 ? '+' : '') + v.toFixed(1) + '%'
          },
          border: { display: false }
        },
        y: {
          grid: { display: false },
          ticks: {
            color: (ctx) => ctx.index === selectedIdx ? th2.accent : th2.tick,
            font: (ctx) => ({
              size: 10,
              family: CHART_FONT,
              weight: ctx.index === selectedIdx ? '700' : '400'
            })
          },
          border: { display: false }
        }
      }
    }
  });
}

function buildSectorChart() {
  if (charts['sectors']) { charts['sectors'].destroy(); delete charts['sectors']; }
  const canvas = document.getElementById('chartSectors');
  if (!canvas) return;
  const sorted = [...SECTOR_DATA].sort((a,b) => b.totalScore - a.totalScore).slice(0, 20);
  const ctx = canvas.getContext('2d');
  const th = getChartTheme();

  const bgColors  = sorted.map(s => s.totalScore >= 80 ? th.scoreHigh  : s.totalScore >= 40 ? th.scoreMid  : th.scoreLow);
  const brdColors = sorted.map(s => s.totalScore >= 80 ? th.scoreHighBorder : s.totalScore >= 40 ? th.scoreMidBorder : th.scoreLowBorder);

  charts['sectors'] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: sorted.map(s => s.sector.length > 30 ? s.sector.substring(0,28)+'…' : s.sector),
      datasets: [{
        label: 'Financial Score',
        data: sorted.map(s => s.totalScore),
        backgroundColor: bgColors,
        borderColor: brdColors,
        borderWidth: 1.5,
        borderRadius: 4,
        borderSkipped: false,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 400, easing: 'easeOutCubic' },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...sharedTooltip(),
          callbacks: {
            label: ctx => ` Financial Score: ${ctx.parsed.x.toFixed(1)}`
          }
        }
      },
      scales: {
        x: {
          grid: { color: th.grid, drawBorder: false },
          ticks: { color: th.tick, font: { size: 10, family: CHART_FONT }, callback: v => v.toFixed(0) },
          border: { display: false },
          max: 110
        },
        y: {
          grid: { display: false },
          ticks: { color: th.tick, font: { size: 10, family: CHART_FONT } },
          border: { display: false }
        }
      }
    }
  });
}

// ===== SORT ARROW HELPER =====
function updateSortArrows(headRowId, activeCol, dir) {
  const headRow = document.getElementById(headRowId);
  if (!headRow) return;
  headRow.querySelectorAll('th').forEach((th, i) => {
    th.classList.remove('sort-asc', 'sort-desc');
    // Match by data-sort-col attribute if present (decouples key index from DOM position)
    // otherwise fall back to DOM index for backwards compatibility
    const colIdx = th.dataset.sortCol !== undefined ? parseInt(th.dataset.sortCol) : i;
    if (colIdx === activeCol) th.classList.add(dir === 1 ? 'sort-asc' : 'sort-desc');
  });
}

// Shared by both the sector-level rotation (Sectors tab) and the per-stock
// rotation (Screener badges/filter) below, so the benchmark lookup and the
// classification rule live in exactly one place each.
function getRotationBenchmark() {
  const toN = v => { const n = parseFloat(v); return isNaN(n) ? null : n; };
  // Same row the Excel formula uses — XLOOKUP("KSE 100 Index", Name column) —
  // found by Ticker first, then by that exact Name as a fallback.
  const kse100   = SOURCE_DATA.find(d => String(d.Ticker || '').toUpperCase().replace(/\s+/g, '') === 'KSE100')
                || SOURCE_DATA.find(d => String(d.Name || '').trim().toLowerCase() === 'kse 100 index')
                || null;
  const bench1D  = kse100 ? toN(kse100['Day Change %']) : null;
  const benchWTD = kse100 ? toN(kse100['Current Week Return %']) : null;
  const bench1M  = kse100 ? toN(kse100['Rolling 1M%']) : null;
  const benchMTD = kse100 ? toN(kse100['Current Month Return %']) : null;   // MTD % — first leg of the relative-performance rule
  const bench3M  = kse100 ? toN(kse100['Rolling 3M%']) : null;
  if (bench1D == null && benchWTD == null && bench1M == null && benchMTD == null && bench3M == null) return null;
  return { bench1D, benchWTD, bench1M, benchMTD, bench3M };
}

// RELATIVE PERFORMANCE — the same formula used in the SourceData sheet
// (MTD % = 'Current Month Return %', 3M Roll% = 'Rolling 3M%', benchmark = "KSE 100 Index" row):
//   =IF(MTD>KSE_MTD,
//        IF(R3M>KSE_R3M, IF(AND(MTD>0,R3M>0),"Leading","Defensive"), "Improving"),
//        IF(R3M>KSE_R3M, "Weakening", "Lagging"))
// (The first leg used to be Rolling 1M%; it is now month-to-date.)
// i.e.  MTD beats KSE?  3M beats KSE?   → result
//         yes            yes (and both > 0) → Leading
//         yes            yes (otherwise)    → Defensive
//         yes            no                 → Improving
//         no             yes                → Weakening
//         no             no                 → Lagging
// Used for every sector row (their own MTD % / Roll 3M% columns) and as the
// fallback for individual stocks if the sheet has no status column.
function classifySectorRotation(mtd, roll3m, bench) {
  if (mtd == null || roll3m == null || !bench || bench.benchMTD == null || bench.bench3M == null) return null;
  const k1 = bench.benchMTD, k3 = bench.bench3M;
  if (mtd > k1) {
    if (roll3m > k3) return (mtd > 0 && roll3m > 0) ? 'absoluteLeading' : 'defensiveOutperforming';
    return 'improving';
  }
  return (roll3m > k3) ? 'weakening' : 'lagging';
}

// Pure data step: classifies every sector into one of the 5 rotation
// categories. Shared by the list widget below (and reusable elsewhere if
// needed) so the classification logic lives in exactly one place.
function computeSectorRotationData() {
  const bench = getRotationBenchmark();
  if (!bench) return null;

  const companies  = SOURCE_DATA.filter(d => d.Ticker && d.Ticker !== '0' && d.Ticker !== 0);
  const sectorRows = computeSectorRowsFromCompanies(companies);

  return sectorRows.map(s => {
    const rel1D  = (s.p1d     != null && bench.bench1D  != null) ? s.p1d     - bench.bench1D  : null;
    const relWTD = (s.p1w     != null && bench.benchWTD != null) ? s.p1w     - bench.benchWTD : null;
    const relMTD = (s.p1m     != null && bench.benchMTD != null) ? s.p1m     - bench.benchMTD : null;
    const rel3M  = (s.pRoll3m != null && bench.bench3M  != null) ? s.pRoll3m - bench.bench3M  : null;
    const category = classifySectorRotation(s.p1m, s.pRoll3m, bench);   // MTD + 3M Roll vs KSE 100
    return { sector: s.sector, companies: s.companies, rel1D, relWTD, relMTD, rel3M, mtd: s.p1m, roll3m: s.pRoll3m, wtd: s.p1w, benchMTD: bench.benchMTD, bench3M: bench.bench3M, category };
  });
}

const SECTOR_ROTATION_CATEGORIES = [
  { key: 'absoluteLeading',        label: 'Absolute Leading',        color: 'var(--success)' },
  { key: 'defensiveOutperforming', label: 'Defensive Outperforming', color: 'var(--accent)' },
  { key: 'improving',              label: 'Improving',               color: 'var(--warn)' },
  { key: 'weakening',              label: 'Weakening',               color: 'var(--warn)' },
  { key: 'lagging',                label: 'Lagging',                 color: 'var(--danger)' },
];

// Glyph/color/tooltip for each rotation category's small badge — shared by
// tickerBadges() (Screener, per-stock) and the sector-name cell in
// renderSectorTable() (Sector Performance Summary, per-sector), so both
// places always render the exact same icon for the same category.
const ROTATION_BADGE_META = {
  absoluteLeading:        { glyph: '↑', cls: 'ticker-badge-rot-al', title: 'Relative Performance: Absolute Leading' },
  defensiveOutperforming: { glyph: '⬢', cls: 'ticker-badge-rot-do', title: 'Relative Performance: Defensive Outperforming' },
  improving:              { glyph: '↗', cls: 'ticker-badge-rot-im', title: 'Relative Performance: Improving' },
  weakening:              { glyph: '↘', cls: 'ticker-badge-rot-wk', title: 'Relative Performance: Weakening' },
  lagging:                { glyph: '↓', cls: 'ticker-badge-rot-lg', title: 'Relative Performance: Lagging' },
};

// ===== SECTOR TAB: Sector Rotation ranked list (replaces the old KSE 100
// vs Top 5 Sectors comparison cards, same slot above Sector Performance
// Summary) =====
// Classifies each sector into one of 5 rotation categories vs the KSE 100
// benchmark — see computeSectorRotationData() above for the exact rules —
// and lists them with a filter pill per category. List order is
// alphabetical by sector name; "Rank" is just that list position, not a
// performance ranking.
let sectorRotationFilter = 'all';
function setSectorRotationFilter(key) {
  sectorRotationFilter = key;
  renderSectorRotationList();
}
function buildSectorRotation() {
  // Computes + stores the data, then delegates to the renderer so the
  // filter pills can re-render instantly without recomputing.
  sectorRotationData = computeSectorRotationData();
  renderSectorRotationList();
}
let sectorRotationData = null;
function renderSectorRotationList() {
  const container = document.getElementById('sectorRotationList');
  if (!container) return;
  if (!sectorRotationData) {
    container.innerHTML = `<div style="padding:16px;color:var(--text2);font-size:12px;">Benchmark (KSE 100) data isn't available, so sector rotation can't be calculated right now.</div>`;
    return;
  }

  const catByKey = Object.fromEntries(SECTOR_ROTATION_CATEGORIES.map(c => [c.key, c]));
  const rows = [...sectorRotationData]
    .filter(r => sectorRotationFilter === 'all' || r.category === sectorRotationFilter)
    .sort((a, b) => a.sector.localeCompare(b.sector));

  const pill = (key, label) => `
    <button type="button" onclick="setSectorRotationFilter('${key}')"
      style="padding:6px 14px;border-radius:999px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;
        border:1px solid ${sectorRotationFilter===key?'var(--accent)':'var(--border)'};
        background:${sectorRotationFilter===key?'var(--accent-dim)':'var(--surface)'};
        color:${sectorRotationFilter===key?'var(--accent)':'var(--text2)'};">${label}</button>`;

  const pills = `
    <div style="display:flex;gap:8px;flex-wrap:wrap;padding:14px 14px 10px;">
      ${pill('all', 'All')}
      ${SECTOR_ROTATION_CATEGORIES.map(c => pill(c.key, c.label)).join('')}
    </div>`;

  const listRows = rows.length
    ? rows.map((r, i) => {
        const cat = r.category != null ? catByKey[r.category] : null;
        return `
        <div onclick="drillSectorToScreener('${r.sector.replace(/'/g,"\\'")}');switchTab('screener')"
          style="cursor:pointer;display:flex;align-items:center;gap:14px;padding:12px 14px;border-top:1px solid var(--border);">
          <div style="flex-shrink:0;width:26px;height:26px;border-radius:50%;background:var(--surface2);color:var(--text3);
            display:flex;align-items:center;justify-content:center;font-size:11px;font-family:'IBM Plex Mono',monospace;">${i + 1}</div>
          <div style="flex:1;min-width:0;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span style="font-size:13px;font-weight:700;color:var(--text);">${r.sector}</span>
            ${cat ? `<span style="display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;color:${cat.color};">
              <span style="width:6px;height:6px;border-radius:50%;background:${cat.color};display:inline-block;"></span>${cat.label}
            </span>` : `<span style="font-size:12px;color:var(--text3);">—</span>`}
          </div>
        </div>`;
      }).join('')
    : `<div style="padding:24px 14px;text-align:center;color:var(--text3);font-size:12px;">No sectors in this category</div>`;

  container.innerHTML = `
    ${pills}
    <div style="display:flex;align-items:center;gap:14px;padding:8px 14px;font-size:10px;font-weight:700;letter-spacing:0.04em;color:var(--text3);text-transform:uppercase;border-top:1px solid var(--border);">
      <div style="width:26px;flex-shrink:0;">Rank</div>
      <div>Sector</div>
    </div>
    ${listRows}`;
}

// ===== SECTOR TABLE =====
// Default ordering for the Sector Performance Summary: group sectors by
// their relative-performance category, strongest first, and rank by
// total improvement score within each group. Sectors with no category
// (e.g. missing Rolling 1M%/3M% data) sort to the end.
const ROTATION_SORT_RANK = {
  absoluteLeading: 0,
  defensiveOutperforming: 1,
  improving: 2,
  weakening: 3,
  lagging: 4,
};
// Category of a Sector-table row, decided from that row's OWN Roll 1M% and
// Roll 3M% (the same numbers shown in its columns) vs the KSE 100's — so the
// arrow, the arrow-sort and the Relative Performance filter always agree with
// the figures on screen, whatever filters are applied to the table.
function sectorRotCat(s) {
  return classifySectorRotation(s.p1m, s.pRoll3m, getRotationBenchmark());
}
function compareSectorsByRotation(a, b) {
  const ra = ROTATION_SORT_RANK[sectorRotCat(a)];
  const rb = ROTATION_SORT_RANK[sectorRotCat(b)];
  const na = ra == null ? 99 : ra;
  const nb = rb == null ? 99 : rb;
  if (na !== nb) return na - nb;
  return (b.totalScore || 0) - (a.totalScore || 0);
}
let sectorTableData = [];
function buildSectorTable() {
  const companies = SOURCE_DATA.filter(d => d.Ticker && d.Ticker !== '0' && d.Ticker !== 0);
  const regular = computeSectorRowsFromCompanies(companies)
    .sort(compareSectorsByRotation);
  sectorTableData = regular;
  updateSortArrows('sectorTableHead', sectorSort.col, sectorSort.dir);
  renderSectorTable([...regular, buildMarketAvgRowFromCompanies(companies, regular)]);
  buildSectorRotation();
}
function renderSectorTable(data) {
  const tbody = document.getElementById('sectorTableBody');
  tbody.innerHTML = '';
  const fmtChg = v => {
    if (v == null) return '<span style="color:var(--text3)">—</span>';
    const pct = Number(v).toFixed(2);
    const cls = v > 0 ? 'positive' : v < 0 ? 'negative' : '';
    const arrow = v > 0 ? '▲' : v < 0 ? '▼' : '';
    return `<span class="mono ${cls}">${arrow}${Math.abs(pct)}%</span>`;
  };

  // Separate Market Average row — always pinned to bottom, never sorted
  const isAvgRow = s => /market.?average|market.?avg|psx.?average|all.?sectors/i.test(s.sector);
  const regular = data.filter(s => !isAvgRow(s));
  const avgRows = data.filter(s => isAvgRow(s));

  const buildRow = (s, isPinned) => {
    const tr = document.createElement('tr');
    if (isPinned) {
      tr.style.cssText = 'border-top:2px solid var(--border);font-weight:600;background:var(--surface2);position:sticky;bottom:0;z-index:1;';
    }
    const rotBench = isPinned ? null : getRotationBenchmark();
    const rotBadge = rotBench ? ROTATION_BADGE_META[classifySectorRotation(s.p1m, s.pRoll3m, rotBench)] : null;
    const rotBadgeHtml = rotBadge ? `<span class="ticker-badge ${rotBadge.cls}" title="${rotBadge.title}${sectorRotationDetailText({ mtd: s.p1m, roll3m: s.pRoll3m, benchMTD: rotBench.benchMTD, bench3M: rotBench.bench3M })}">${rotBadge.glyph}</span>` : '';
    tr.innerHTML = `
      <td class="sector-name-cell" style="cursor:pointer;" title="Click to view companies in Screener" onclick="drillSectorToScreener('${s.sector.replace(/'/g, "\'")}')"><div class="sector-name-inner"><span class="sector-name-text">${s.sector}</span>${rotBadgeHtml}</div></td>
      <td class="sector-hide-mobile sector-fin-col mono" style="text-align:center">${s.companies != null ? (Number.isInteger(s.companies) ? s.companies : parseFloat(s.companies).toFixed(2)) : '—'}</td>
      <td class="sector-hide-mobile sector-fin-col mono ${valColor(s.epsQG)}">${s.epsQG!=null?fmtPct(s.epsQG,2):'—'}</td>
      <td class="sector-hide-mobile sector-fin-col mono ${valColor(s.revQG)}">${s.revQG!=null?fmtPct(s.revQG,2):'—'}</td>
      <td class="sector-hide-mobile sector-fin-col mono ${valColor(s.opMargin)}">${s.opMargin!=null?fmtPct(s.opMargin,2):'—'}</td>
      <td class="sector-hide-mobile sector-fin-col mono ${valColor(s.netMargin)}">${s.netMargin!=null?fmtPct(s.netMargin,2):'—'}</td>
      <td class="sector-hide-mobile sector-fin-col mono ${valColor(s.roe)}">${fmtPct(s.roe,2)}</td>
      <td class="sector-hide-mobile sector-fin-col mono">${s.de!=null?fmt(s.de,2):'—'}</td>
      <td class="sector-hide-mobile sector-fin-col mono ${s.cfo!=null&&s.cfo<0?'negative':s.cfo!=null&&s.cfo>0?'positive':''}">${fmtBig(s.cfo)}</td>
      <td class="sector-hide-mobile sector-fin-col mono ${valColor(s.divYield)}">${s.divYield!=null?fmtPct(s.divYield,2):'—'}</td>
      <td class="sector-hide-mobile sector-fin-col mono">${s.peRatio!=null?fmt(s.peRatio,2):'—'}</td>
      <td class="sector-hide-mobile sector-fin-col mono">${s.pbRatio!=null?fmt(s.pbRatio,2):'—'}</td>
      <td class="mono"><span class="${scoreColor(s.totalScore)}" style="font-weight:700">${fmt(s.totalScore,2)}</span>
        <div class="prog-bar"><div class="prog-fill" style="width:${Math.min(100,s.totalScore)}%; background:${s.totalScore>=60?'var(--success)':s.totalScore>=40?'var(--warn)':'var(--danger)'}"></div></div>
      </td>
      <td class="mono" style="text-align:center">${s.relVol!=null?fmt(s.relVol,2):'—'}</td>
      <td class="mono ${s.discRatio!=null?(s.discRatio>0?'positive':'negative'):''}" style="text-align:center">${s.discRatio!=null?fmt(s.discRatio,2)+'%':'—'}</td>
      <td class="sector-hide-mobile" style="text-align:center">${fmtChg(s.p1d)}</td>
      <td class="sector-hide-mobile" style="text-align:center">${fmtChg(s.p1w)}</td>
      <td style="text-align:center">${fmtChg(s.p1m)}</td>
      <td style="text-align:center">${fmtChg(s.p3m)}</td>
      <td style="text-align:center">${fmtChg(s.pYTD)}</td>
      <td style="text-align:center">${fmtChg(s.pRoll1m)}</td>
      <td style="text-align:center">${fmtChg(s.pRoll3m)}</td>
      <td style="text-align:center">${fmtChg(s.pRoll6m)}</td>
      <td style="text-align:center">${fmtChg(s.pRoll1y)}</td>
    `;
    tbody.appendChild(tr);
  };

  regular.forEach(s => buildRow(s, false));
  avgRows.forEach(s => buildRow(s, true));
}
// Tracks which tickers were auto-added to the Comparison filter by the
// "My Watchlist" Others filter, so we can remove only those if the user
// unchecks watchlist (leaving any tickers they manually added in place).
let _wlAutoAddedToComparison = new Set();

function syncWatchlistToComparison(active) {
  const wl = typeof wlList !== 'undefined' ? wlList : [];
  const tickerSel = mselRegistry.ticker.selected;
  if (active) {
    // Add watchlist tickers to Comparison and remember which ones we added
    _wlAutoAddedToComparison = new Set();
    wl.forEach(t => { tickerSel.add(t); _wlAutoAddedToComparison.add(t); });
  } else {
    // Remove only the ones we auto-added; keep anything the user picked manually
    _wlAutoAddedToComparison.forEach(t => tickerSel.delete(t));
    _wlAutoAddedToComparison = new Set();
  }
  mselRenderList('ticker');
  mselUpdateLabel('ticker');
}

function clearSectorFilters() {
  ['sectorFilter', 'sectorIndex', 'sectorPeriod', 'sectorRotation'].forEach(key => {
    if (mselRegistry[key]) {
      mselRegistry[key].selected.clear();
      mselUpdateLabel(key);
    }
  });
  filterSectorTable();
}

function updateSectorClearBtn() {
  const btn = document.getElementById('clearSectorFiltersBtn');
  if (!btn) return;
  const hasSector   = mselRegistry.sectorFilter   && mselRegistry.sectorFilter.selected.size   > 0;
  const hasIndex    = mselRegistry.sectorIndex    && mselRegistry.sectorIndex.selected.size    > 0;
  const hasPeriod   = mselRegistry.sectorPeriod   && mselRegistry.sectorPeriod.selected.size   > 0;
  const hasRotation = mselRegistry.sectorRotation && mselRegistry.sectorRotation.selected.size > 0;
  btn.style.display = (hasSector || hasIndex || hasPeriod || hasRotation) ? '' : 'none';
}

function filterSectorTable() {
  const selSector = mselRegistry.sectorFilter ? mselRegistry.sectorFilter.selected : new Set();
  const selIndex  = mselRegistry.sectorIndex  ? mselRegistry.sectorIndex.selected  : new Set();
  const selPeriod = mselRegistry.sectorPeriod ? mselRegistry.sectorPeriod.selected : new Set();

  // Start from the full company list, then narrow by index and/or sector filters.
  // This means averages are always recomputed from the actual matching companies —
  // not from pre-stored sector aggregates — so every column reflects only those firms.
  let companies = SOURCE_DATA.filter(d => d.Ticker && d.Ticker !== '0' && d.Ticker !== 0);

  if (selIndex.size > 0) {
    companies = companies.filter(d => {
      const dIdx = String(d.Index || '');
      for (const v of selIndex) { if (dIdx.includes(v)) return true; }
      return false;
    });
  }

  if (selSector.size > 0) {
    companies = companies.filter(d => selSector.has((d.Sector || '').trim()));
  }

  if (selPeriod.size > 0) {
    companies = companies.filter(d => selPeriod.has(String(dget(d,'Last Period End Date'))));
  }

  const selRotation = mselRegistry.sectorRotation ? mselRegistry.sectorRotation.selected : new Set();
  let regular = computeSectorRowsFromCompanies(companies)
    .sort(compareSectorsByRotation);
  // Applied after aggregation because it filters *sectors* by their own
  // relative-performance category, not individual companies.
  if (selRotation.size > 0) {
    regular = regular.filter(s => selRotation.has(sectorRotCat(s)));
  }

  // Market Average recomputed from the same filtered companies
  renderSectorTable([...regular, buildMarketAvgRowFromCompanies(companies, regular)]);
  updateSectorClearBtn();
}
function sortSectorTable(col) {
  const cols = ['sector','companies','epsQ','epsTTM','opMargin','netMargin','roe','de','cfo','divYield','peRatio','totalScore','relVol','discRatio','p1d','p1w','p1m','p3m','pYTD','pRoll1m','pRoll3m','pRoll6m','pRoll1y','epsQG','revQG','pbRatio'];
  const key = cols[col];
  if (sectorSort.col === col) sectorSort.dir *= -1; else { sectorSort.col = col; sectorSort.dir = -1; }
  updateSortArrows('sectorTableHead', sectorSort.col, sectorSort.dir);

  const selSector = mselRegistry.sectorFilter ? mselRegistry.sectorFilter.selected : new Set();
  const selIndex  = mselRegistry.sectorIndex  ? mselRegistry.sectorIndex.selected  : new Set();
  const selPeriod = mselRegistry.sectorPeriod ? mselRegistry.sectorPeriod.selected : new Set();

  // Recompute from the same filtered company pool as filterSectorTable
  let companies = SOURCE_DATA.filter(d => d.Ticker && d.Ticker !== '0' && d.Ticker !== 0);
  if (selIndex.size > 0) {
    companies = companies.filter(d => {
      const dIdx = String(d.Index || '');
      for (const v of selIndex) { if (dIdx.includes(v)) return true; }
      return false;
    });
  }
  if (selSector.size > 0) {
    companies = companies.filter(d => selSector.has((d.Sector || '').trim()));
  }
  if (selPeriod.size > 0) {
    companies = companies.filter(d => selPeriod.has(String(dget(d,'Last Period End Date'))));
  }

  const selRotation = mselRegistry.sectorRotation ? mselRegistry.sectorRotation.selected : new Set();
  let sectorRows = computeSectorRowsFromCompanies(companies);
  if (selRotation.size > 0) {
    sectorRows = sectorRows.filter(s => selRotation.has(sectorRotCat(s)));
  }
  const sorted = sectorRows.sort((a,b) => {
    const av = a[key], bv = b[key];
    if (av == null) return 1; if (bv == null) return -1;
    return typeof av === 'string' ? av.localeCompare(bv) * sectorSort.dir : (av - bv) * sectorSort.dir;
  });
  renderSectorTable([...sorted, buildMarketAvgRowFromCompanies(companies, sorted)]);
  updateSectorClearBtn();
}

// ===== SECTOR DRILL-THROUGH =====
// Always navigates to Screener using the Comparison (ticker) filter —
// populated with the exact companies visible in the current sector table view.
function drillSectorToScreener(sectorName) {
  const selIndex  = mselRegistry.sectorIndex  ? mselRegistry.sectorIndex.selected  : new Set();
  const selSector = mselRegistry.sectorFilter ? mselRegistry.sectorFilter.selected : new Set();
  const selPeriod = mselRegistry.sectorPeriod ? mselRegistry.sectorPeriod.selected : new Set();

  // Resolve the same company pool that is currently displayed in the sector table
  let companies = SOURCE_DATA.filter(d => d.Ticker && d.Ticker !== '0' && d.Ticker !== 0);

  if (selIndex.size > 0) {
    companies = companies.filter(d => {
      const dIdx = String(d.Index || '');
      for (const v of selIndex) { if (dIdx.includes(v)) return true; }
      return false;
    });
  }

  if (selPeriod.size > 0) {
    companies = companies.filter(d => selPeriod.has(String(dget(d,'Last Period End Date'))));
  }

  // Always narrow to the clicked sector
  companies = companies.filter(d => (d.Sector || '').trim() === sectorName);

  // Clear the Screener's OWN filters (not the Sector tab's) before loading the
  // drilled-down tickers into Comparison. Previously this cleared every key in
  // mselRegistry — including sectorFilter/sectorIndex/sectorPeriod — which wiped
  // out whatever the user had selected on the Sector tab the moment they drilled
  // through, so it looked "forgotten" when they navigated back.
  SCREENER_FILTER_KEYS.forEach(key => {
    if (mselRegistry[key]) {
      mselRegistry[key].selected.clear();
      mselUpdateLabel(key);
    }
  });

  const tickerReg = mselRegistry.ticker;
  companies.forEach(d => tickerReg.selected.add(String(d.Ticker)));
  mselUpdateLabel('ticker');

  switchTab('screener');
  filterScreener();
}

// ===== SCREENER =====
let currentTicker = null;
let filteredScreener = [];
let allSectors = [];
let allIndicesList = [];
let allTickersList = [];

const STATUS_OPTIONS = [
  {value:'1.7', label:'Continuation Buy Signal'},
  {value:'2.5', label:'Extended Buy Signal (Cautious)'},
  {value:'1.5', label:'Initial Buy Signal'},
  {value:'1', label:'Hold Trade'},
  {value:'3', label:'Take Some Profit'},
  {value:'4', label:'Be Cautious'},
  {value:'9', label:'Buy Call Closed'},
  {value:'0', label:'No Trade'}
];
const OTHERS_OPTIONS = [
  {value:'watchlist',  label:'⭐ My Watchlist'},
  {value:'portfolio',  label:'💼 My Portfolio'},
  {value:'turnaround', label:'🔁 Turnaround Candidates'},
  {value:'net_gt_op',  label:'📊 Net Inc > Op. Inc'}
];
const LIQUID_OPTIONS = [
  {value:'1',  label:'💧 Liquid Stock (+)'},
  {value:'-1', label:'🚱 Illiquid Stock (−)'}
];
const VOLPHASE_OPTIONS = [
  {value:'1',  label:'🟢 High Phase (+1)'},
  {value:'-1', label:'⚪ Normal Phase (-1)'}
];
// Same 5 categories/order as SECTOR_ROTATION_CATEGORIES (Sectors tab) and
// the glyphs used in tickerBadges() — kept as one static list here since a
// stock's rotation category is derived from its sector, not stored per-row.
// Divergence (sheet column CD) and fair value gap (column CE) filter options.
// The option values are the numbers in the sheet; the labels deliberately don't show them.
const DIVERGENCE_OPTIONS = [
  {value:'1',  label:'🟢 D · Bullish divergence'},
  {value:'-1', label:'🔴 D · Bearish divergence'}
];
const FVG_OPTIONS = [
  {value:'1',  label:'🟢 F · Bullish FVG'},
  {value:'-1', label:'🔴 F · Bearish FVG'},
  {value:'3',  label:'🟢 I · Bullish IFVG'},
  {value:'4',  label:'🔴 I · Bearish IFVG'}
];
const ROTATION_OPTIONS = [
  {value:'absoluteLeading',        label:'↑ Absolute Leading'},
  {value:'defensiveOutperforming', label:'⬢ Defensive Outperforming'},
  {value:'improving',              label:'↗ Improving'},
  {value:'weakening',              label:'↘ Weakening'},
  {value:'lagging',                label:'↓ Lagging'}
];

// Generic multi-select registry. Each entry: options() returns [{value,label}], selected: Set of values, ids + labels for the button.
// The Screener tab's own filter keys within mselRegistry (as opposed to the
// Sector tab's sectorFilter/sectorIndex/sectorPeriod/sectorRotation, which
// share the same registry but are a separate concern). Used both to clear
// just the Screener's filters without touching the Sector tab's, and by the
// Saved Filters feature to know exactly what to snapshot/restore.
const SCREENER_FILTER_KEYS = ['sector', 'index', 'ticker', 'status', 'nemi', 'others', 'liquid', 'volPhase', 'rotation', 'divergence', 'fvg', 'period'];

const mselRegistry = {
  sector: {
    options: () => allSectors.map(s => ({value:s, label:s})),
    selected: new Set(),
    searchable: true,
    allLabel: 'Sectors',
    oneLabel: v => v,
    manyLabel: n => `Sectors`,
  },
  index: {
    options: () => allIndicesList.map(s => ({value:s, label:s})),
    selected: new Set(),
    searchable: true,
    allLabel: 'Indices',
    oneLabel: v => v,
    manyLabel: n => `Indices`,
  },
  ticker: {
    options: () => allTickersList,
    selected: new Set(),
    searchable: true,
    allLabel: 'Comparison',
    oneLabel: v => v,
    manyLabel: n => `Comparison`,
  },
  status: {
    options: () => STATUS_OPTIONS,
    selected: new Set(),
    searchable: false,
    allLabel: 'Signals',
    oneLabel: v => (STATUS_OPTIONS.find(o=>o.value===v)||{}).label || v,
    manyLabel: n => `Signals`,
  },
  nemi: {
    options: () => STATUS_OPTIONS,
    selected: new Set(),
    searchable: false,
    allLabel: 'NEMI',
    oneLabel: v => (STATUS_OPTIONS.find(o=>o.value===v)||{}).label || v,
    manyLabel: n => `NEMI`,
    onChange: () => filterScreener(),
  },
  others: {
    options: () => OTHERS_OPTIONS,
    selected: new Set(),
    searchable: false,
    allLabel: 'Other Filters',
    oneLabel: v => (OTHERS_OPTIONS.find(o=>o.value===v)||{}).label || v,
    manyLabel: n => `Filters`,
  },
  liquid: {
    options: () => LIQUID_OPTIONS,
    selected: new Set(),
    searchable: false,
    allLabel: 'Liquidity',
    oneLabel: v => (LIQUID_OPTIONS.find(o=>o.value===v)||{}).label || v,
    manyLabel: n => `Liquidity`,
  },
  volPhase: {
    options: () => VOLPHASE_OPTIONS,
    selected: new Set(),
    searchable: false,
    allLabel: 'Volume Phase',
    oneLabel: v => (VOLPHASE_OPTIONS.find(o=>o.value===v)||{}).label || v,
    manyLabel: n => `Phases`,
  },
  rotation: {
    options: () => ROTATION_OPTIONS,
    selected: new Set(),
    searchable: false,
    allLabel: 'Relative Performance',
    oneLabel: v => (ROTATION_OPTIONS.find(o=>o.value===v)||{}).label || v,
    manyLabel: n => `Rel. Performance`,
  },
  divergence: {
    options: () => DIVERGENCE_OPTIONS,
    selected: new Set(),
    searchable: false,
    allLabel: 'Divergence',
    oneLabel: v => (DIVERGENCE_OPTIONS.find(o=>o.value===v)||{}).label || v,
    manyLabel: n => `Divergence`,
  },
  fvg: {
    options: () => FVG_OPTIONS,
    selected: new Set(),
    searchable: false,
    allLabel: 'Fair Value Gap',
    oneLabel: v => (FVG_OPTIONS.find(o=>o.value===v)||{}).label || v,
    manyLabel: n => `FVG`,
  },
  period: {
    // Distinct reporting period-end dates across all companies, newest first.
    options: () => {
      const set = new Set();
      SOURCE_DATA.forEach(d => { const v = dget(d,'Last Period End Date'); if (v) set.add(String(v)); });
      return [...set].sort().reverse().map(v => ({ value: v, label: fmtPeriodEndDate(v) }));
    },
    selected: new Set(),
    searchable: true,
    allLabel: 'Latest Period',
    oneLabel: v => fmtPeriodEndDate(v),
    manyLabel: n => `${n} Periods`,
  },
  sectorPeriod: {
    // Same underlying field as the Screener's 'period' filter (each company's
    // latest reported quarter-end date), but kept as its own independent
    // selection since the Sector tab and Screener tab shouldn't share filter
    // state with each other.
    options: () => {
      const set = new Set();
      SOURCE_DATA.forEach(d => { const v = dget(d,'Last Period End Date'); if (v) set.add(String(v)); });
      return [...set].sort().reverse().map(v => ({ value: v, label: fmtPeriodEndDate(v) }));
    },
    selected: new Set(),
    searchable: true,
    allLabel: 'Latest Period',
    oneLabel: v => fmtPeriodEndDate(v),
    manyLabel: n => `${n} Periods`,
    onChange: () => filterSectorTable(),
  },
  sectorFilter: {
    options: () => [...new Set(SECTOR_DATA.map(s => s.sector))].sort().map(s => ({value: s, label: s})),
    selected: new Set(),
    searchable: true,
    allLabel: 'All Sectors',
    oneLabel: v => v,
    manyLabel: n => `${n} Sectors`,
    onChange: () => filterSectorTable(),
  },
  sectorRotation: {
    // Same 5 categories/options as the Screener's 'rotation' filter, but
    // filters the Sector table's own rows by SECTOR_ROTATION_MAP (each
    // sector's own relative performance vs KSE 100) — kept as its own
    // independent selection/state from the Screener's per-ticker filter.
    options: () => ROTATION_OPTIONS,
    selected: new Set(),
    searchable: false,
    allLabel: 'Relative Performance',
    oneLabel: v => (ROTATION_OPTIONS.find(o=>o.value===v)||{}).label || v,
    manyLabel: n => `Rel. Performance`,
    onChange: () => filterSectorTable(),
  },
  sectorIndex: {
    // Options built dynamically from SOURCE_DATA index membership
    options: () => {
      const set = new Set();
      SOURCE_DATA.forEach(d => {
        if (d.Index) String(d.Index).split(',').forEach(i => { const t = i.trim(); if (t && t !== '0') set.add(t); });
      });
      return [...set].sort().map(v => ({value: v, label: v}));
    },
    selected: new Set(),
    searchable: true,
    allLabel: 'All Indices',
    oneLabel: v => v,
    manyLabel: n => `${n} Indices`,
    onChange: () => filterSectorTable(),
  }
};

function escapeHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function mselUpdateLabel(key) {
  const cfg = mselRegistry[key];
  const label = document.getElementById(key + 'MselLabel');
  const btn = document.getElementById(key + 'MselBtn');
  if (!label || !cfg) return;
  const sel = cfg.selected;
  if (sel.size === 0) {
    label.innerHTML = cfg.allLabel;
    btn.classList.remove('active');
  } else if (sel.size === 1) {
    label.innerHTML = escapeHtml(cfg.oneLabel([...sel][0]));
    btn.classList.add('active');
  } else {
    label.innerHTML = `${cfg.manyLabel(sel.size)} <span class="msel-count">${sel.size}</span>`;
    btn.classList.add('active');
  }
}

function mselRenderList(key) {
  const cfg = mselRegistry[key];
  const list = document.getElementById(key + 'MselList');
  if (!list || !cfg) return;
  const searchEl = document.getElementById(key + 'MselSearch');
  const q = (searchEl && searchEl.value || '').toLowerCase();
  let opts = cfg.options();
  if (q) opts = opts.filter(o =>
    String(o.label).toLowerCase().includes(q) ||
    String(o.name || '').toLowerCase().includes(q)
  );
  if (opts.length === 0) {
    list.innerHTML = '<div class="msel-empty">No matches found</div>';
    return;
  }
  list.innerHTML = opts.map(o => {
    const checked = cfg.selected.has(o.value) ? 'checked' : '';
    const safeVal = escapeHtml(o.value).replace(/'/g, "\\'");
    const safeLabel = escapeHtml(o.label);
    const safeName = o.name ? escapeHtml(String(o.name)) : '';
    const nameSpan = safeName
      ? `<span class="msel-item-name">${safeName.length > 28 ? safeName.slice(0,26)+'…' : safeName}</span>`
      : '';
    return `<label class="msel-item"><input type="checkbox" ${checked} onchange="mselToggleItem('${key}', '${safeVal}', this.checked)"><span class="msel-label" title="${safeLabel}${safeName ? ' — ' + safeName : ''}">${safeLabel}${nameSpan}</span></label>`;
  }).join('');
}

function mselToggleItem(key, value, checked) {
  const cfg = mselRegistry[key];
  if (!cfg) return;
  if (checked) cfg.selected.add(value); else cfg.selected.delete(value);
  mselUpdateLabel(key);
  // When the "My Watchlist" Others filter is toggled, mirror watchlist tickers
  // into the Comparison filter so the user can extend the selection freely.
  if (key === 'others' && value === 'watchlist') syncWatchlistToComparison(checked);
  (cfg.onChange || filterScreener)();
}

function mselSelectAll(key) {
  const cfg = mselRegistry[key];
  if (!cfg) return;
  const searchEl = document.getElementById(key + 'MselSearch');
  const q = (searchEl && searchEl.value || '').toLowerCase();
  let opts = cfg.options();
  if (q) opts = opts.filter(o => String(o.label).toLowerCase().includes(q));
  opts.forEach(o => cfg.selected.add(o.value));
  mselRenderList(key);
  mselUpdateLabel(key);
  (cfg.onChange || filterScreener)();
}

function mselClear(key) {
  const cfg = mselRegistry[key];
  if (!cfg) return;
  const searchEl = document.getElementById(key + 'MselSearch');
  const q = (searchEl && searchEl.value || '').toLowerCase();
  if (q) {
    let opts = cfg.options().filter(o => String(o.label).toLowerCase().includes(q));
    opts.forEach(o => cfg.selected.delete(o.value));
  } else {
    cfg.selected.clear();
  }
  mselRenderList(key);
  mselUpdateLabel(key);
  (cfg.onChange || filterScreener)();
}

let mselOpenedAt = 0;
function mselTogglePanel(key, e) {
  e.stopPropagation();
  const panel = document.getElementById(key + 'MselPanel');
  const btn = document.getElementById(key + 'MselBtn');
  if (!panel || !btn) return;
  const opening = !panel.classList.contains('open');
  // close all other panels first
  Object.keys(mselRegistry).forEach(k => {
    if (k !== key) {
      document.getElementById(k + 'MselPanel')?.classList.remove('open');
      document.getElementById(k + 'MselBtn')?.classList.remove('open');
    }
  });
  closeSavedFiltersPanel();
  panel.classList.toggle('open', opening);
  btn.classList.toggle('open', opening);
  if (opening) {
    // Panels with a search box (index/sector) autofocus it below, which pops
    // the mobile keyboard and makes the browser fire a scroll/resize event as
    // the viewport adjusts. That event would otherwise hit the listeners below
    // and close this panel the instant it opens. Stamp the open time so those
    // listeners can ignore scroll/resize for a brief moment right after opening.
    mselOpenedAt = Date.now();
    const search = document.getElementById(key + 'MselSearch');
    if (search) search.value = '';
    mselRenderList(key);
    positionMselPanel(key);
    if (search) setTimeout(() => search.focus(), 0);
  }
}

function positionMselPanel(key) {
  // The filter panels live inside .table-card, which has overflow:hidden
  // for rounded corners. If the table shrinks (e.g. a filter returns 0 rows),
  // a position:absolute panel extending below the filter bar gets clipped.
  // Using position:fixed (computed from the button's real screen position)
  // escapes that clipping entirely, regardless of table height.
  const panel = document.getElementById(key + 'MselPanel');
  const btn = document.getElementById(key + 'MselBtn');
  if (!panel || !btn) return;
  const rect = btn.getBoundingClientRect();
  const panelWidth = panel.offsetWidth || 240;
  // Prefer aligning with the button's own left edge, like a normal dropdown.
  // Only shift it left if that would push the panel off the right edge of
  // the screen — and never push it further left than the button itself
  // needs to go to stay on-screen.
  let left = rect.left;
  if (left + panelWidth > window.innerWidth - 8) {
    left = window.innerWidth - panelWidth - 8;
  }
  left = Math.max(8, left);
  const top = rect.bottom + 4;
  panel.style.position = 'fixed';
  panel.style.top = top + 'px';
  panel.style.left = left + 'px';
  panel.style.right = 'auto';
}

document.addEventListener('click', function(e) {
  Object.keys(mselRegistry).forEach(key => {
    const root = document.getElementById(key + 'Msel');
    if (!root) return;
    if (!root.contains(e.target)) {
      document.getElementById(key + 'MselPanel')?.classList.remove('open');
      document.getElementById(key + 'MselBtn')?.classList.remove('open');
    }
  });
});
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') {
    Object.keys(mselRegistry).forEach(key => {
      document.getElementById(key + 'MselPanel')?.classList.remove('open');
      document.getElementById(key + 'MselBtn')?.classList.remove('open');
    });
    closeSavedFiltersPanel();
  }
});
// Close any open filter panel on scroll/resize rather than letting it drift
// out of place now that it's positioned relative to the viewport.
// Exception: index/sector/ticker/sectorFilter panels have long scrollable
// checkbox lists for multi-selecting several items (common on mobile), so
// scrolling inside them must NOT close them. They still close via outside
// click, the toggle button, or Escape — just not from scroll/resize.
const NO_SCROLL_CLOSE = new Set(['index', 'sector', 'ticker', 'sectorFilter', 'sectorIndex', 'sectorPeriod', 'sectorRotation', 'period', 'status', 'nemi', 'others', 'volPhase', 'liquid', 'rotation', 'divergence', 'fvg']);
// Saved Filters panel: on phones, typing in its name box opens the keyboard and
// fires scroll/resize, scrolling its list fires scroll, and dismissing the keyboard
// when tapping Save fires resize — each of those used to close the panel before
// Save could register. Keep it open for those cases.
function savedPanelKeepOpen(e) {
  const input = document.getElementById('savedFilterNameInput');
  if (input && document.activeElement === input) return true;
  if (e && e.target && e.target.closest && e.target.closest('#savedFiltersMsel')) return true;
  return false;
}
window.addEventListener('scroll', function(e) {
  if (Date.now() - mselOpenedAt < 400) return;
  Object.keys(mselRegistry).forEach(key => {
    if (NO_SCROLL_CLOSE.has(key)) return;
    document.getElementById(key + 'MselPanel')?.classList.remove('open');
    document.getElementById(key + 'MselBtn')?.classList.remove('open');
  });
  if (!savedPanelKeepOpen(e)) closeSavedFiltersPanel();
}, true);
window.addEventListener('resize', function() {
  if (Date.now() - mselOpenedAt < 400) return;
  Object.keys(mselRegistry).forEach(key => {
    if (NO_SCROLL_CLOSE.has(key)) return;
    document.getElementById(key + 'MselPanel')?.classList.remove('open');
    document.getElementById(key + 'MselBtn')?.classList.remove('open');
  });
  // Resize is mostly the phone keyboard opening/closing: keep the panel open and re-align it.
  if (document.getElementById('savedFiltersMselPanel')?.classList.contains('open')) positionSavedFiltersPanel();
});

// On mobile, tapping a checkbox inside an msel panel fires a touchstart →
// touchend → click sequence. The synthetic click can bubble up to the
// document 'click' outside-handler above and close the panel before the
// checkbox state even settles. Stopping propagation on touchstart inside any
// open msel panel prevents this without affecting the checkbox interaction.
document.addEventListener('touchstart', function(e) {
  const openPanel = document.querySelector('.msel-panel.open');
  if (openPanel && openPanel.contains(e.target)) {
    e.stopPropagation();
  }
}, { passive: false });

function resetMselFilters() {
  Object.keys(mselRegistry).forEach(key => {
    mselRegistry[key].selected.clear();
    mselUpdateLabel(key);
  });
}

function clearAllFilters() {
  const searchEl = document.getElementById('screenerSearch');
  if (searchEl) searchEl.value = '';
  screenerColFilters = {};
  closeColFilter();
  updateColFilterIcons();
  resetMselFilters();
  filterScreener();
}

// ===== SCREENER: Saved Filters =====
// Lets the person capture their current combination of dropdown filters
// (Sector, Index, Ticker, Status, NEMI, Other Filters, Liquid, Volume Phase,
// Relative Performance, Period — i.e. everything in SCREENER_FILTER_KEYS)
// under a name, and re-apply that whole combination with one tap later,
// instead of re-picking every dropdown by hand each time. Stored in
// localStorage so it persists across sessions on this device.
const SAVED_SCREENER_FILTERS_KEY = 'psx_saved_screener_filters';

// Built-in set that's always listed (cannot be deleted). Sort: Sector A→Z (col 2, dir 1 = ascending).
// Fair Value uses the column filter's upside scale, so 0.19 = 19% upside to Fair Value.
const NEXUS_DEFAULT_FILTER_SET = {
  id: 'builtin_nexus_default',
  name: 'Nexus Default',
  builtin: true,
  filters: {
    liquid: ['1'],
    rotation: ['absoluteLeading', 'defensiveOutperforming', 'improving'],
  },
  colFilters: {
    'total improvement': { op: 'gte', val: 44 },
    'Fair Value': { op: 'gte', val: 0.19 },
  },
  sort: { col: 2, dir: 1, history: [] },
};

function getSavedScreenerFilterSets() {
  try { return JSON.parse(wlLocalGet(SAVED_SCREENER_FILTERS_KEY) || '[]'); } catch { return []; }
}
function setSavedScreenerFilterSets(list) {
  wlLocalSet(SAVED_SCREENER_FILTERS_KEY, JSON.stringify(list));
}

// Only the keys that actually have something selected are stored, so old
// saved sets keep working even if new filter dropdowns are added later —
// an absent key on apply just means "leave that filter untouched/empty".
function snapshotCurrentScreenerFilters() {
  const snap = {};
  SCREENER_FILTER_KEYS.forEach(key => {
    if (mselRegistry[key] && mselRegistry[key].selected.size > 0) {
      snap[key] = [...mselRegistry[key].selected];
    }
  });
  return snap;
}

function saveCurrentScreenerFilterSet() {
  const input = document.getElementById('savedFilterNameInput');
  const name = (input && input.value || '').trim();
  if (!name) { input && input.focus(); return; }
  const snap = snapshotCurrentScreenerFilters();
  const colSnap = JSON.parse(JSON.stringify(screenerColFilters || {}));
  if (Object.keys(snap).length === 0 && Object.keys(colSnap).length === 0) {
    showToast('No filters are currently selected — pick some filters above first, then save them.');
    return;
  }
  const list = getSavedScreenerFilterSets();
  list.push({ id: 'sf_' + Date.now(), name, filters: snap, colFilters: colSnap });
  setSavedScreenerFilterSets(list);
  if (input) input.value = '';
  renderSavedFiltersList();
  showToast(`Saved "${name}"`);
}

function applySavedScreenerFilterSet(id) {
  const item = id === NEXUS_DEFAULT_FILTER_SET.id
    ? NEXUS_DEFAULT_FILTER_SET
    : getSavedScreenerFilterSets().find(x => x.id === id);
  if (!item) return;
  SCREENER_FILTER_KEYS.forEach(key => {
    if (!mselRegistry[key]) return;
    mselRegistry[key].selected.clear();
    (item.filters[key] || []).forEach(v => mselRegistry[key].selected.add(v));
    mselUpdateLabel(key);
  });
  // Column numeric filters (Financial Score, Fair Value, …) — replace, not merge
  Object.keys(screenerColFilters).forEach(k => delete screenerColFilters[k]);
  Object.entries(item.colFilters || {}).forEach(([k, f]) => { screenerColFilters[k] = { op: f.op, val: f.val }; });
  updateColFilterIcons();
  if (item.sort) {
    screenerSort.col = item.sort.col;
    screenerSort.dir = item.sort.dir;
    screenerSortHistory = Array.isArray(item.sort.history) ? item.sort.history : [];
    try { sessionStorage.setItem('psx_screener_sort', JSON.stringify({ col: screenerSort.col, dir: screenerSort.dir, history: screenerSortHistory })); } catch (e) {}
  }
  filterScreener();
  closeSavedFiltersPanel();
}

function deleteSavedScreenerFilterSet(id, e) {
  if (e) e.stopPropagation();
  setSavedScreenerFilterSets(getSavedScreenerFilterSets().filter(x => x.id !== id));
  renderSavedFiltersList();
}

function renderSavedFiltersList() {
  const container = document.getElementById('savedFiltersList');
  if (!container) return;
  const list = getSavedScreenerFilterSets();
  const builtinHtml = `<div class="msel-item" style="cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px;" onclick="applySavedScreenerFilterSet('${NEXUS_DEFAULT_FILTER_SET.id}')">
      <span class="msel-label" title="Financial Score ≥ 44, Fair Value upside ≥ 19%, Liquid only, Leading / Defensive / Improving, sorted by Sector A→Z" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700;color:var(--accent);">⭐ ${NEXUS_DEFAULT_FILTER_SET.name}</span>
      <span style="font-size:10px;color:var(--text3);flex-shrink:0;">built-in</span>
    </div>`;
  if (!list.length) {
    container.innerHTML = builtinHtml + '<div class="msel-empty">No saved filters yet — choose your filters above, name them, and hit Save.</div>';
    return;
  }
  container.innerHTML = builtinHtml + list.map(item => {
    const count = Object.values(item.filters).reduce((s, arr) => s + arr.length, 0) + Object.keys(item.colFilters || {}).length;
    const safeName = item.name.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `<div class="msel-item" style="cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px;" onclick="applySavedScreenerFilterSet('${item.id}')">
      <span class="msel-label" title="${count} filter value(s)" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${safeName}</span>
      <button type="button" onclick="deleteSavedScreenerFilterSet('${item.id}', event)" title="Delete this saved filter set" style="background:none;border:none;color:var(--text3);cursor:pointer;font-size:15px;line-height:1;padding:2px 4px;flex-shrink:0;">&times;</button>
    </div>`;
  }).join('');
}

function closeSavedFiltersPanel() {
  document.getElementById('savedFiltersMselPanel')?.classList.remove('open');
  document.getElementById('savedFiltersMselBtn')?.classList.remove('open');
}

function positionSavedFiltersPanel() {
  const panel = document.getElementById('savedFiltersMselPanel');
  const btn = document.getElementById('savedFiltersMselBtn');
  if (!panel || !btn) return;
  const rect = btn.getBoundingClientRect();
  const panelWidth = panel.offsetWidth || 240;
  let left = rect.left;
  if (left + panelWidth > window.innerWidth - 8) left = window.innerWidth - panelWidth - 8;
  left = Math.max(8, left);
  panel.style.position = 'fixed';
  panel.style.top = (rect.bottom + 4) + 'px';
  panel.style.left = left + 'px';
  panel.style.right = 'auto';
}

function toggleSavedFiltersPanel(e) {
  e.stopPropagation();
  const panel = document.getElementById('savedFiltersMselPanel');
  const btn = document.getElementById('savedFiltersMselBtn');
  if (!panel || !btn) return;
  const opening = !panel.classList.contains('open');
  // Close every other filter dropdown first, same mutual-exclusivity as mselTogglePanel.
  Object.keys(mselRegistry).forEach(k => {
    document.getElementById(k + 'MselPanel')?.classList.remove('open');
    document.getElementById(k + 'MselBtn')?.classList.remove('open');
  });
  panel.classList.toggle('open', opening);
  btn.classList.toggle('open', opening);
  if (opening) {
    mselOpenedAt = Date.now();
    renderSavedFiltersList();
    positionSavedFiltersPanel();
  }
}

document.addEventListener('click', e => {
  const root = document.getElementById('savedFiltersMsel');
  if (root && !root.contains(e.target)) closeSavedFiltersPanel();
});

// ===== SCREENER PER-COLUMN NUMERIC FILTERS =====
// Clicking the small funnel icon next to a numeric header opens a shared
// popover where typing a value plus a > / < toggle filters that column.
// Covers every numeric column (financial, technical, daily, performance,
// NEMI) — Signal Status and NEMI Signal Status are excluded since they're
// categorical pills, not something a > / < comparison applies to.
// Multiple column filters combine with AND, alongside every other active
// screener filter (search, price, multi-selects, etc).
let screenerColFilters = {}; // { [dataKey]: {op:'gt'|'gte'|'lt'|'lte', val:number} } — val is always in the
                              // underlying data's own scale (see PERCENT_COL_FILTER_KEYS below)
let activeColFilterKey = null;
// Column-filter operators. Only ≥ and ≤ are offered; clicking the button toggles between them.
// ('gt'/'lt' are still understood so filters saved earlier keep working.)
const COL_FILTER_OPS = ['gte', 'lte'];
const COL_FILTER_SYMBOL = { gt: '>', gte: '≥', lt: '<', lte: '≤' };
const COL_FILTER_DIR_TITLE = 'Click to switch: ≥ greater than or equal, ≤ less than or equal';
function setColFilterDirButton(op) {
  const btn = document.getElementById('colFilterDir');
  if (!btn) return;
  if (op === 'gt') op = 'gte'; else if (op === 'lt') op = 'lte';   // older saved filters
  if (!COL_FILTER_OPS.includes(op)) op = 'gte';
  btn.dataset.dir = op;
  btn.textContent = COL_FILTER_SYMBOL[op];
  btn.title = COL_FILTER_DIR_TITLE;
}
// Columns whose underlying data is a raw fraction (e.g. 0.05) displayed as "5.00%".
// For these, the filter box accepts a plain percent number (e.g. "5") and we convert
// to/from the fraction under the hood, so typing "5" means 5% rather than 500%.
const PERCENT_COL_FILTER_KEYS = new Set(['EPS Q G%', 'Op Income-Q', 'Net Income -Q', 'ROE 2026-Q1', 'Latest Div Y Q', 'REV Q G%',
  'Signal Price', 'NEMI Signal Price', // the Signal Price filters compares RETURN % since the signal, not the price itself (see signalReturnPct)
  'Fair Value'   // the Fair Value filter compares UPSIDE % to price, not the raw fair value (see fairValueUpsideFrac)
]);
// Percent shown in the filter box without float noise (0.07*100 → 7, not 7.000000000000001)
const colFilterPctShown = frac => Math.round(frac * 100 * 1e6) / 1e6;
// Upside (+) / downside (−) of Fair Value vs current Price, as a fraction: (FV − Price) / Price
function fairValueUpsideFrac(d) {
  const fv = toNum(dget(d, 'Fair Value'));
  const price = toNum(dget(d, 'Price'));
  if (fv == null || price == null || !(price > 0) || !(fv > 0)) return null;
  return (fv - price) / price;
}
// Signal date / NEMI Signal date are stored as an 8-digit YYYYMMDD number — still
// perfectly comparable with > / <, but the filter box gets a format hint for these.
const DATE_COL_FILTER_KEYS = new Set(['Signal date', 'NEMI Signal date', 'Last Period End Date']);

function openColFilter(event, key, label) {
  event.stopPropagation();
  const popover = document.getElementById('colFilterPopover');
  if (!popover) return;
  // Re-clicking the same column's icon toggles the popover closed
  if (activeColFilterKey === key && !popover.classList.contains('hidden')) {
    closeColFilter();
    return;
  }
  activeColFilterKey = key;
  const titleEl = document.getElementById('colFilterPopoverTitle');
  if (titleEl) titleEl.textContent = key === 'Volume' ? 'Filter: relative volume (x)' : key === 'Fair Value' ? 'Filter: Fair Value upside %' : (key === 'Signal Price' || key === 'NEMI Signal Price') ? 'Filter: ' + (key.startsWith('NEMI') ? 'NEMI ' : '') + 'return since signal %' : 'Filter: ' + label;
  const isPct = PERCENT_COL_FILTER_KEYS.has(key);
  const existing = screenerColFilters[key];
  const dirBtn = document.getElementById('colFilterDir');
  const valInput = document.getElementById('colFilterVal');
  setColFilterDirButton(existing ? existing.op : 'gte');
  valInput.value = existing != null ? (isPct ? colFilterPctShown(existing.val) : existing.val) : '';
  valInput.placeholder = key === 'Volume' ? 'Rel. volume (e.g. 2)' : key === 'Fair Value' ? 'Upside % (e.g. 20)' : (key === 'Signal Price' || key === 'NEMI Signal Price') ? 'Return % (e.g. 10)' : isPct ? 'Value (%)' : (DATE_COL_FILTER_KEYS.has(key) ? 'YYYYMMDD' : 'Value');

  popover.classList.remove('hidden');
  // Position just below the clicked icon, clamped so it never spills off-screen
  const btn = event.currentTarget;
  const r = btn.getBoundingClientRect();
  const pw = 190;
  let left = r.left;
  if (left + pw > window.innerWidth - 8) left = window.innerWidth - pw - 8;
  if (left < 8) left = 8;
  popover.style.left = left + 'px';
  popover.style.top = (r.bottom + 6) + 'px';

  valInput.focus();
}

function closeColFilter() {
  const popover = document.getElementById('colFilterPopover');
  if (popover) popover.classList.add('hidden');
  activeColFilterKey = null;
}

function toggleColFilterDir() {
  const dirBtn = document.getElementById('colFilterDir');
  if (!dirBtn) return;
  const i = COL_FILTER_OPS.indexOf(dirBtn.dataset.dir);
  setColFilterDirButton(COL_FILTER_OPS[(i + 1) % COL_FILTER_OPS.length]);
  applyColFilterInput();
}

function applyColFilterInput() {
  if (!activeColFilterKey) return;
  const dirBtn = document.getElementById('colFilterDir');
  const valInput = document.getElementById('colFilterVal');
  const raw = parseFloat(valInput.value);
  if (isNaN(raw)) {
    delete screenerColFilters[activeColFilterKey];
  } else {
    const val = PERCENT_COL_FILTER_KEYS.has(activeColFilterKey) ? raw / 100 : raw;
    screenerColFilters[activeColFilterKey] = { op: dirBtn.dataset.dir || 'gte', val };
  }
  updateColFilterIcons();
  filterScreener();
}

function clearColFilterActive() {
  if (!activeColFilterKey) return;
  delete screenerColFilters[activeColFilterKey];
  const valInput = document.getElementById('colFilterVal');
  if (valInput) valInput.value = '';
  updateColFilterIcons();
  filterScreener();
  closeColFilter();
}

function updateColFilterIcons() {
  document.querySelectorAll('.col-filter-icon').forEach(icon => {
    const key = icon.dataset.filterKey;
    const f = screenerColFilters[key];
    icon.classList.toggle('active', !!f);
    if (f) {
      const isPct = PERCENT_COL_FILTER_KEYS.has(key);
      const shown = isPct ? colFilterPctShown(f.val) : f.val;
      icon.title = `Filtered: ${COL_FILTER_SYMBOL[f.op] || '>'} ${shown}${isPct ? '%' : ''}`;
    } else {
      icon.title = key === 'Volume' ? 'Filter by relative volume (x the average)' : key === 'Fair Value' ? 'Filter by upside % to Fair Value' : (key === 'Signal Price' || key === 'NEMI Signal Price') ? 'Filter by return % since the ' + (key.startsWith('NEMI') ? 'NEMI ' : '') + 'signal' : (icon.dataset.baseTitle || 'Filter this column');
    }
  });
}

// Close the popover on outside click or Escape
document.addEventListener('click', (e) => {
  const popover = document.getElementById('colFilterPopover');
  if (!popover || popover.classList.contains('hidden')) return;
  if (popover.contains(e.target)) return;
  if (e.target.closest && e.target.closest('.col-filter-icon')) return;
  closeColFilter();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeColFilter();
});

function updateClearAllBtn() {
  const btn = document.getElementById('clearAllFiltersBtn');
  if (!btn) return;
  const searchEl = document.getElementById('screenerSearch');
  const hasSearch = searchEl && searchEl.value.trim().length > 0;
  const hasMsel = Object.keys(mselRegistry).some(key => mselRegistry[key].selected.size > 0);
  const hasColFilters = Object.keys(screenerColFilters).length > 0;
  btn.style.display = (hasSearch || hasMsel || hasColFilters) ? '' : 'none';
}

function filterScreener() {
  const q = document.getElementById('screenerSearch').value.toLowerCase();
  const selLiquid = mselRegistry.liquid.selected;
  const selVolPhase = mselRegistry.volPhase.selected;
  const selRotation = mselRegistry.rotation.selected;
  const selDivergence = mselRegistry.divergence.selected;
  const selFvg = mselRegistry.fvg.selected;
  const selPeriod = mselRegistry.period.selected;
  const selSectors = mselRegistry.sector.selected;
  const selIndices = mselRegistry.index.selected;
  const selTickers = mselRegistry.ticker.selected;
  const selStatuses = mselRegistry.status.selected;
  const selOthers = mselRegistry.others.selected;

  const matchesOthers = (d, v) => {
    switch (v) {
      case 'watchlist':  return (typeof wlList !== 'undefined' ? wlList : []).includes(String(d.Ticker));
      case 'portfolio':  return (typeof pfOpen !== 'undefined' ? pfOpen : []).some(p => String(p.ticker) === String(d.Ticker));   // stocks currently held
      case 'turnaround': return (parseFloat(d['Loss narrow'])||0) > 0;
      case 'net_gt_op':  return (parseFloat(d['NI > OI'])||0) > 0;
      default: return false;
    }
  };

  filteredScreener = screenerData.filter(d => {
    if (q && !String(d.Ticker||'').toLowerCase().includes(q) && !String(d.Name||'').toLowerCase().includes(q)) return false;
    // Others + Comparison (ticker) are evaluated together when "My Watchlist"
    // is active, using OR logic: show the stock if it passes any Others filter
    // OR if it's manually selected in Comparison. This lets the user extend
    // the watchlist view with extra stocks rather than restricting it further.
    // When watchlist is NOT active, both filters apply independently (AND).
    // 'My Portfolio' behaves like 'My Watchlist': extra tickers picked in Comparison are added on top (OR), not ANDed.
    const wlActive = selOthers.has('watchlist') || selOthers.has('portfolio');
    if (selOthers.size > 0 || selTickers.size > 0) {
      const inComparison = selTickers.size > 0 && selTickers.has(String(d.Ticker));
      if (wlActive && inComparison) {
        // Stock is explicitly in Comparison — always pass regardless of Others
      } else if (selOthers.size > 0) {
        let othersMatched = false;
        for (const v of selOthers) { if (matchesOthers(d, v)) { othersMatched = true; break; } }
        if (!othersMatched) return false;
        // Passed Others — now check Comparison (AND logic when no extra union needed)
        if (!wlActive && selTickers.size > 0 && !inComparison) return false;
      } else if (selTickers.size > 0 && !inComparison) {
        return false;
      }
    }
    if (selSectors.size > 0 && !selSectors.has(d.Sector)) return false;
    if (selIndices.size > 0) {
      const dIdx = String(d.Index||'');
      let matched = false;
      for (const v of selIndices) { if (dIdx.includes(v)) { matched = true; break; } }
      if (!matched) return false;
    }
    if (selLiquid.size > 0) {
      let matched = false;
      for (const v of selLiquid) { if (d['Liquid Stock'] === Number(v)) { matched = true; break; } }
      if (!matched) return false;
    }
    if (selVolPhase.size > 0) {
      let matched = false;
      for (const v of selVolPhase) { if (Number(d['Accumulation']) === Number(v)) { matched = true; break; } }
      if (!matched) return false;
    }
    if (selRotation.size > 0 && !selRotation.has(STOCK_ROTATION_MAP[d.Ticker])) return false;
    if (selDivergence.size > 0) { const k = signalColumnKeys().div; if (!k || !selDivergence.has(String(Number(d[k])))) return false; }   // sheet column CD
    if (selFvg.size > 0)        { const k = signalColumnKeys().fvg; if (!k || !selFvg.has(String(Number(d[k])))) return false; }              // sheet column CE
    if (selPeriod.size > 0 && !selPeriod.has(String(dget(d,'Last Period End Date')))) return false;
    if (selStatuses.size > 0 && !selStatuses.has(String(sigStatusCode(d['Signal Status'])))) return false;
    const selNemi = mselRegistry.nemi.selected;
    if (selNemi.size > 0 && !selNemi.has(String(sigStatusCode(d['NEMI Signal Status'])))) return false;
    // Per-column numeric filters (EPS (Q) through Market Cap, and beyond) — set
    // via the funnel icon in each header. AND'd together with each other and
    // with every other active filter above.
    for (const fkey in screenerColFilters) {
      const f = screenerColFilters[fkey];
      // "Relative Vol" data is stored under either header depending on the sheet
      const rawVal = fkey === 'Relative Vol' ? (dget(d, 'Relative Vol') ?? dget(d, 'Rel Vol')) : dget(d, fkey);
      // "Last Period End Date" is an ISO "YYYY-MM-DD" string — toNum() on that
      // only grabs the leading year, so convert to a YYYYMMDD number first
      // (matches what the user types, same convention as Signal date's filter).
      const v = (fkey === 'Signal Price' || fkey === 'NEMI Signal Price') ? (() => { const r = signalReturnPct(d, fkey === 'NEMI Signal Price' ? 'NEMI ' : ''); return r == null ? null : r / 100; })()
              : fkey === 'Fair Value' ? fairValueUpsideFrac(d)
              : fkey === 'Latest Div Y Q' ? divYFrac(rawVal)
              : fkey === 'Volume' ? relVolValue(d)
              : fkey === 'Last Period End Date' ? isoDateToYYYYMMDD(rawVal) : toNum(rawVal);
      if (v == null) return false;
      if (f.op === 'gt'  && v <= f.val) return false;   // >
      if (f.op === 'gte' && v <  f.val) return false;   // ≥
      if (f.op === 'lt'  && v >= f.val) return false;   // <
      if (f.op === 'lte' && v >  f.val) return false;   // ≤
    }
    return true;
  });

  // Sort
  const sortKeys = ['Ticker','Name','Sector','Latest EPS  Q','Latest TTM EPS Q','Revenue - Q','Op Income-Q','Net Income -Q','ROE 2026-Q1','Debt/Equity 2026-Q1','CFO 2026-Q1','Latest Div Y Q','P/E Ratio','Market Cap','total improvement','Signal date','Signal Price','Signal Return %','Signal Status','Price','Day Change','Relative Vol','Volume','Day Change %','Current Week Return %','Current Month Return %','Past 3 Months Return %','YTD Return %','NEMI Signal date','NEMI Signal Price','NEMI Signal Return %','NEMI Signal Status','Rolling 1M%','Rolling 3M%','Rolling 6M%','Rolling 1Y%','EPS Q G%','Last Period End Date','REV Q G%','P/B Ratio','Fair Value'];
  const key = sortKeys[screenerSort.col];
  // Keys that must be compared numerically. Kept as a Set (built once per call is
  // cheap here) so the comparator below can do a single, fast lookup.
  // NOTE: "Last Period End Date" is deliberately NOT here — unlike Signal date
  // (a YYYYMMDD integer), it's stored as an ISO "YYYY-MM-DD" string, which the
  // default string comparison below already sorts correctly (chronologically).
  const NUMERIC_SORT_KEYS = new Set(['Signal date','Signal Price','Signal Return %','Latest EPS  Q','Latest TTM EPS Q','EPS Q G%','Revenue - Q','ROE 2026-Q1','Debt/Equity 2026-Q1','CFO 2026-Q1','Latest Div Y Q','P/E Ratio','Market Cap','total improvement','Price','Day Change','Relative Vol','Relative Volume','Rel Vol','Volume','Day Change %','Current Week Return %','Current Month Return %','Past 3 Months Return %','YTD Return %','NEMI Signal date','NEMI Signal Price','NEMI Signal Return %','Rolling 1M%','Rolling 3M%','Rolling 6M%','Rolling 1Y%','REV Q G%','P/B Ratio','Fair Value']);

  // Compares two rows on a single sort level ({col, dir}). Returns 0 when the rows
  // tie on that level's column, so the caller can fall through to the next level.
  function compareScreenerLevel(a, b, level) {
    const lKey = sortKeys[level.col];
    let av = a[lKey];
    let bv = b[lKey];

    // Signal date of 0 means "no date" — treat same as null so it sorts to the bottom
    if (lKey === 'Signal date') {
      if (av === 0 || av === '0' || av === '') av = null;
      if (bv === 0 || bv === '0' || bv === '') bv = null;
    }

    if (lKey === 'Signal Status' || lKey === 'NEMI Signal Status') {
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      return ((sigStatusCode(av) ?? -Infinity) - (sigStatusCode(bv) ?? -Infinity)) * level.dir;
    }

    // Numeric columns: use toNum() (not a raw Number() cast) so blanks, "-", "N/A"
    // and similar non-numeric placeholders never produce NaN — Array.sort()'s
    // ordering becomes unreliable the moment a comparator can return NaN, which
    // was corrupting the sort for any column with even one such value. Missing
    // values always sink to the bottom, regardless of sort direction.
    if (NUMERIC_SORT_KEYS.has(lKey)) {
      const an = toNum(av), bn = toNum(bv);
      if (an == null && bn == null) return 0;
      if (an == null) return 1;
      if (bn == null) return -1;
      return (an - bn) * level.dir;
    }

    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    // default string sort
    return String(av).localeCompare(String(bv)) * level.dir;
  }

  // Cascade: sort by the active column first; whenever two rows tie on it, fall
  // back to whichever column was sorted immediately before (then the one before
  // that, etc.) so a prior sort's order is preserved instead of reverting to
  // source order. Capped by screenerSortHistory's own length (see sortScreener).
  const sortLevels = [screenerSort, ...screenerSortHistory];
  filteredScreener.sort((a, b) => {
    for (const level of sortLevels) {
      const r = compareScreenerLevel(a, b, level);
      if (r !== 0) return r;
    }
    return 0;
  });


  screenerPage = 1;
  {
    const liquidCount = filteredScreener.filter(d => (parseFloat(d['Liquid Stock'])||0) > 0).length;
    // "Signal date" uses 0 (not null/blank) as its "no active signal" placeholder
    // in the source data — a plain null/empty/dash check missed that and counted
    // every row as having an active signal. !!v correctly excludes 0 along with
    // null/undefined/empty string in one go.
    const signalCount = filteredScreener.filter(d => { const v = d['Signal date']; return !!v && v !== '—'; }).length;
    document.getElementById('screenerCount').textContent = `${filteredScreener.length} companies · ${liquidCount} liquid · ${signalCount} active signals`;
  }
  updateSortArrows('screenerTableHead', screenerSort.col, screenerSort.dir);
  renderScreenerPage();
  updateScreenerAvgRow();
  alignScreenerToggles();
  updateClearAllBtn();
  // Re-enforce NEMI visibility after every render
  const _email = window._psxCurrentEmail || '';
  if (_email !== 'bilal1947@gmail.com') {
    document.querySelectorAll('.screener-nemi-col').forEach(el => { el.style.display = 'none'; });
  }
}

function alignScreenerToggles() {
  const toggles = document.querySelector('.table-toggles');
  if (!toggles) return;
  if (window.innerWidth <= 768) {
    toggles.style.paddingLeft = '16px';
    return;
  }
  // Align toggle row left edge to the Indices filter chip (first chip in filter row)
  const target = document.getElementById('indexMsel');
  const tableCard = toggles.closest('.table-card');
  if (!target || !tableCard) { toggles.style.paddingLeft = '16px'; return; }
  const cardRect = tableCard.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  if (cardRect.width === 0) return; // tab hidden, skip
  const offset = Math.max(16, Math.round(targetRect.left - cardRect.left));
  toggles.style.paddingLeft = offset + 'px';
}
window.addEventListener('resize', () => { if (typeof alignScreenerToggles === 'function') alignScreenerToggles(); });

function sortScreener(col) {
  if (screenerSort.col === col) {
    // Same column clicked again: just flip direction, history unchanged.
    screenerSort.dir *= -1;
  } else {
    // New column: the just-active sort becomes the first tiebreaker. Drop any
    // existing entry for this same column further back in history (it's about
    // to become stale/contradictory) and cap depth so ties don't chase an
    // unbounded chain of stale columns.
    screenerSortHistory = [{col: screenerSort.col, dir: screenerSort.dir}, ...screenerSortHistory.filter(h => h.col !== col)].slice(0, 4);
    screenerSort.col = col;
    screenerSort.dir = -1;
  }
  try {
    sessionStorage.setItem('psx_screener_sort', JSON.stringify({col: screenerSort.col, dir: screenerSort.dir, history: screenerSortHistory}));
  } catch(e) {}
  filterScreener();
}
function toggleFinancials() {
  const table = document.getElementById('screenerTable');
  const btn = document.getElementById('finToggleBtn');
  const hidden = table.classList.toggle('hide-financials');
  btn.classList.toggle('active', !hidden);
  document.getElementById('finToggleLabel').textContent = hidden ? 'Show Financials' : 'Hide Financials';
  resyncScreenerStickyColumn();
}

// Toggling a column group (Financials/Technical/Daily/Performance/NEMI)
// changes the table's total width dramatically — Show Financials alone
// adds/removes ~15 columns. On some Android/Chromium WebViews, changing a
// scrollable table's width while the frozen Ticker column is mid-scroll
// (position:sticky) leaves its rendering in a stale state: it can start
// showing the pixels of whatever column used to be under it (this is what
// showed up as things like "285B"/"156B" instead of a ticker in a bug
// report — those are Market Cap values from a column that had scrolled
// under that spot before the toggle). Snapping the scroll position back to
// the start whenever the columns change sidesteps the stale state entirely
// — there's no "was scrolled to X, now the layout changed" moment for the
// browser to get wrong. The forced reflow (reading offsetHeight) makes sure
// the browser recomputes the sticky cell's position immediately rather than
// leaving it until the next scroll/paint event.
// ── Top mirror scrollbar for the screener table ───────────────────────────
// Keeps a thin scrollbar strip above the table in sync with the table's own
// horizontal scroll, so columns can be panned from the top of the list
// instead of having to scroll down past every row first.
//
// The strip's inner div is sized to the table's real scrollWidth, which is
// what makes the browser draw a correctly-proportioned thumb. That width has
// to be refreshed whenever the table's width can change — column-group
// toggles, re-renders, window resize — hence syncScreenerTopScrollbar()
// being called from those paths too.
function syncScreenerTopScrollbar() {
  const bar = document.getElementById('screenerTopScroll');
  const scrollBox = document.querySelector('#tab-screener .scroll-table');
  const table = document.getElementById('screenerTable');
  if (!bar || !scrollBox || !table) return;
  const inner = bar.firstElementChild;
  if (inner) inner.style.width = table.scrollWidth + 'px';
  // Always visible — even when the table currently fits — so the strip doesn't
  // pop in and out as column groups (Show Financials etc.) are toggled.
  bar.style.display = '';
  bar.scrollLeft = scrollBox.scrollLeft;
}

document.addEventListener('DOMContentLoaded', () => {
  const bar = document.getElementById('screenerTopScroll');
  const scrollBox = document.querySelector('#tab-screener .scroll-table');
  if (!bar || !scrollBox) return;
  // Two-way sync. The previous version reset its "don't re-trigger" guard
  // synchronously right after writing scrollLeft — but the resulting
  // 'scroll' event on the *other* element usually fires asynchronously
  // (a browser-scheduled task, not immediately), so the guard was often
  // already cleared by the time it arrived. That let the two elements
  // volley scroll events back and forth during fast/momentum scrolling,
  // each write forcing a synchronous style recalculation — which is what
  // showed up as flickering. Fixed two ways: the lock is released on the
  // next animation frame instead of synchronously (so it actually covers
  // the induced event), and the mirrored write itself is also deferred to
  // rAF and only applied if the value actually changed, instead of writing
  // on every single native scroll event.
  let lock = false;
  let pending = null; // { source: 'bar'|'box' } — coalesces rapid-fire scroll events into one write per frame
  function flush() {
    if (!pending) return;
    const from = pending.source === 'bar' ? bar : scrollBox;
    const to   = pending.source === 'bar' ? scrollBox : bar;
    pending = null;
    if (to.scrollLeft !== from.scrollLeft) {
      lock = true;
      to.scrollLeft = from.scrollLeft;
      requestAnimationFrame(() => { lock = false; });
    }
  }
  function onScroll(source) {
    if (lock) return;
    if (!pending) requestAnimationFrame(flush);
    pending = { source };
  }
  bar.addEventListener('scroll', () => onScroll('bar'), { passive: true });
  scrollBox.addEventListener('scroll', () => onScroll('box'), { passive: true });
  window.addEventListener('resize', syncScreenerTopScrollbar);
  syncScreenerTopScrollbar();
});

function resyncScreenerStickyColumn() {
  const scrollBox = document.querySelector('#tab-screener .scroll-table');
  if (!scrollBox) return;
  scrollBox.scrollLeft = 0;
  void scrollBox.offsetHeight; // force a synchronous reflow
  syncScreenerTopScrollbar();  // table width just changed — resize the mirror bar
}

// Self-heal for the same underlying Chromium/Android-WebView bug as above,
// but for the case where the corruption shows up from plain scrolling (both
// vertical and horizontal — this table scrolls both ways) rather than from
// a column-group toggle. There's no reliable way to *prevent* the browser
// from mispainting a stale sticky cell mid-scroll in the first place — this
// is a browser rendering bug, not something one CSS rule can fully rule
// out — so instead this listens for scrolling to settle (120ms after the
// last scroll event) and forces a real repaint of just the sticky column's
// cells, so any corruption from the scroll that just happened self-corrects
// almost immediately.
//
// IMPORTANT: this previously toggled display:none/'' to force the repaint,
// which — because it briefly removes the cells from the table's layout —
// shrinks the table's total scrollable width for an instant. If you were
// scrolled near the right edge (e.g. trying to see the Volume/1D% columns),
// the browser clamps scrollLeft down to fit that temporarily-smaller width
// and does not restore it afterwards, which made the table feel like it
// "pushes back" and refused to reach the last couple of columns. Toggling
// visibility instead never removes the cells from layout (the space stays
// reserved), so the table's scrollable width — and therefore the user's
// scroll position — is never touched, while still forcing the same repaint.
// The explicit scrollLeft/scrollTop save+restore below is an extra safety
// net in case anything else could shift it.
(function () {
  let settleTimer = null;
  function repaintStickyColumn() {
    const table = document.getElementById('screenerTable');
    const scrollBox = document.querySelector('#tab-screener .scroll-table');
    if (!table) return;
    const savedLeft = scrollBox ? scrollBox.scrollLeft : null;
    const savedTop = scrollBox ? scrollBox.scrollTop : null;
    const cells = table.querySelectorAll('td:nth-child(1), th:nth-child(1)');
    cells.forEach(c => { c.style.visibility = 'hidden'; });
    void table.offsetHeight; // commit the state before restoring, forcing a real repaint
    cells.forEach(c => { c.style.visibility = ''; });
    if (scrollBox && savedLeft != null) { scrollBox.scrollLeft = savedLeft; scrollBox.scrollTop = savedTop; }
  }
  document.addEventListener('DOMContentLoaded', () => {
    const scrollBox = document.querySelector('#tab-screener .scroll-table');
    if (!scrollBox) return;
    scrollBox.addEventListener('scroll', () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(repaintStickyColumn, 120);
    }, { passive: true });
  });
})();

function toggleTechnical() {
  const table = document.getElementById('screenerTable');
  const btn = document.getElementById('techToggleBtn');
  const hidden = table.classList.toggle('hide-technical');
  btn.classList.toggle('active', !hidden);
  document.getElementById('techToggleLabel').textContent = hidden ? 'Show Technical' : 'Hide Technical';
  resyncScreenerStickyColumn();
}

function toggleDaily() {
  const table = document.getElementById('screenerTable');
  const btn = document.getElementById('dailyToggleBtn');
  const hidden = table.classList.toggle('hide-daily');
  btn.classList.toggle('active', !hidden);
  document.getElementById('dailyToggleLabel').textContent = hidden ? 'Show Daily Movement' : 'Hide Daily Movement';
  resyncScreenerStickyColumn();
}

// ===== WATCHLIST — three modes: localStorage (guest) + Firestore (signed-in account) + GitHub Gist (legacy sync option) =====
const WL_GIST_FILENAME = 'psx_watchlist.json';
const WL_LOCAL_KEY     = 'psx_watchlist_local';
let wlToken    = null;
let wlGistId   = null;
let wlUsername = null;
let wlList     = [];
let wlSaving   = false;
let wlMode     = 'local'; // 'local' | 'firestore' | 'github'
let wlUID      = null;
let wlEmail    = null;
// Resolves once the post-sign-in Firestore sync (wlOnSignIn) has finished, so
// that an add/remove/clear right after signing in doesn't race ahead of it
// and silently save to local storage instead of the user's account. Starts
// pre-resolved (guest state needs no waiting); reset to a fresh in-flight
// promise each time a sign-in sync begins.
let wlReadyPromise = Promise.resolve();

function wlLocalGet(k)    { try { return localStorage.getItem(k); }    catch { return null; } }
function wlLocalSet(k, v) { try { localStorage.setItem(k, v); }        catch {} }
function wlLocalDel(k)    { try { localStorage.removeItem(k); }        catch {} }

function wlReadLocal()       { try { return JSON.parse(wlLocalGet(WL_LOCAL_KEY) || '[]'); } catch { return []; } }
function wlWriteLocal(list)  { wlLocalSet(WL_LOCAL_KEY, JSON.stringify(list)); }

async function initWatchlist() {
  wlToken  = wlLocalGet('psx_gh_token');
  wlGistId = wlLocalGet('psx_gh_gist');
  if (wlToken) {
    try {
      const r = await fetch('https://api.github.com/user', {
        headers: { Authorization: `token ${wlToken}`, Accept: 'application/vnd.github+json' }
      });
      if (!r.ok) throw new Error('invalid');
      const u = await r.json();
      wlUsername = u.login;
      wlMode = 'github';
    } catch {
      wlToken = null; wlGistId = null; wlUsername = null;
      wlLocalDel('psx_gh_token'); wlLocalDel('psx_gh_gist');
      wlMode = 'local';
    }
  } else {
    wlMode = 'local';
  }
  if (wlMode === 'local') wlList = wlReadLocal();
  updateWatchlistBadge();
}

// Called from the Firebase Auth module script when a user signs in/out.
// Firestore takes over as the sync mode automatically — no token, no setup
// step. If the user already had a local/guest watchlist (e.g. items added
// before signing in), it's uploaded once so nothing is lost.
async function wlSaveFirestore() {
  if (!wlUID || typeof window.fsSaveWatchlist !== 'function') return false;
  return await window.fsSaveWatchlist(wlUID, wlList);
}

window.wlOnSignIn = function (uid, email) {
  wlReadyPromise = (async () => {
    wlUID = uid; wlEmail = email || '';
    if (typeof window.fsLoadWatchlist !== 'function') return; // Firestore bridge not ready yet
    const remote = await window.fsLoadWatchlist(uid);
    if (remote === undefined) {
      // Firestore read failed (offline, rules misconfigured, etc.) — fall back
      // to local storage rather than silently showing an empty watchlist.
      wlMode = 'local';
      wlList = wlReadLocal();
    } else if (remote === null) {
      // No Firestore watchlist yet for this account — migrate any existing
      // local/guest watchlist up so first-time sign-ins don't lose items.
      const localList = wlReadLocal();
      wlList = localList;
      wlMode = 'firestore';
      if (localList.length) await wlSaveFirestore();
    } else {
      wlList = remote;
      wlMode = 'firestore';
    }
    updateWatchlistBadge();
    if (document.getElementById('tab-watchlist')?.classList.contains('active')) showWatchlistPanel();
    // If the "only my watchlist" alert filter is on, the very first alert check
    // (fired synchronously on sign-in, before this async load finished) may
    // have used a stale/empty watchlist. Re-check now that it's loaded. Skipped
    // when the filter is off, since the result wouldn't change and would just
    // re-fire a duplicate toast/notification.
    if (document.getElementById('alertsWatchlistOnlyToggle')?.checked) {
      window.checkFreshSignalsToday?.();
    }
  })();
  return wlReadyPromise;
};

window.wlOnSignOut = function () {
  wlUID = null; wlEmail = null;
  wlMode = 'local';
  wlList = wlReadLocal();
  wlReadyPromise = Promise.resolve(); // nothing to wait for once signed out
  updateWatchlistBadge();
};

// Bridge for the Alerts panel (defined in the separate Firebase Auth module
// script, which can't see this script's `let`/`const` variables directly).
window.getWatchlistTickers = function () { return wlList.slice(); };

// ===== PORTFOLIO =====
// Unlike the Watchlist (things you're watching) or Screener (market-wide
// data), the Portfolio tracks what the user actually owns — one holding is
// just { ticker, qty, avgPrice, buyDate }. Everything else (current price,
// sector, signal, financial score) is looked up live from SOURCE_DATA rather
// than duplicated, so it's always current with zero extra data maintenance.
// Same local/firestore mode pattern as the Watchlist: works immediately via
// localStorage with no sign-in (so it's testable standalone, e.g. in
// admin.html), and upgrades to Firestore sync automatically the moment a
// user signs in — migrating any local holdings up on first sign-in so
// nothing testing pre-login gets lost.
//
// ARCHITECTURE: the transaction log (pfTransactions) is the single source of
// truth. pfCash / pfOpen / pfClosed are not stored independently — they are
// VALUES COMPUTED by replaying every transaction in chronological order
// (see pfApplyTxToState / pfTryReplay / pfRecomputeFromTransactions). This
// means editing or deleting any past Buy/Sell/Deposit/Withdraw just re-runs
// the replay from scratch — there's no special-case patch logic that could
// drift out of sync, and a sell can never end up "impossible" (selling more
// than was actually held at that point in your history) because every edit
// is validated by a full trial-replay before it's allowed to save.
// pfLegacyClosed holds closed positions that existed before this log-based
// model did (from early testing) — preserved as read-only history since
// reconstructing accurate buy+sell transaction pairs for them retroactively
// would risk double-counting cash already reflected in the stored balance.
const PF_LOCAL_KEY = 'psx_portfolio_local';
let pfCash = 0;
let pfOpen = [];              // COMPUTED by replay — [{ticker, qty, avgPrice, buyDate}]
let pfClosed = [];            // COMPUTED by replay — [{ticker, qty, avgPrice, buyDate, sellPrice, sellDate, realizedPnl, realizedPnlPct}]
let pfLots = {};              // COMPUTED by replay — {ticker: [{qty, price, date}, ...]} oldest-first FIFO lots still open. Used for Day P&L so shares bought today are measured from their own buy price, not from yesterday's close.
let pfDividends = {};         // COMPUTED by replay — {ticker: {net, gross, tax, count}} dividend income received (net of tax, already credited to cash)
let pfSubTab = 'positions';   // active Portfolio sub-tab: 'positions' | 'closed' | 'tx' | 'div'
let _pfPanels = {};           // rendered HTML of each sub-tab panel (swapped in without rebuilding the forms above)
let pfDivFormState = null;    // dividend form state — null (closed) or {ticker}
let pfRightFormState = null;  // right-shares form state — null (closed) or {ticker}
let pfLegacyClosed = [];      // Frozen pre-log-model closed positions — read-only, not part of the replay
let pfTransactions = [];      // SOURCE OF TRUTH — [{id, type:'buy'|'sell'|'deposit'|'withdraw'|'dividend'|'right', ticker?, qty?, price?, amount?, date, ts} — 'dividend' uses qty (shares eligible), dps (dividend per share) and taxPct; 'right' is a subscribed right-share purchase (qty, price = subscription price)]
let pfMode = 'local';         // 'local' | 'firestore'
let pfUID = null;
let pfRev = 0;                // revision of the cloud portfolio this device last loaded/saved (compare-and-set)
let pfBaseTx = new Map();     // id → JSON of each transaction as last known in the cloud (merge base)
let pfSaving = false;
let _pfLastCloudCheck = 0;
let pfSaveToastShown = false;
let pfReadyPromise = Promise.resolve();
let pfAcFiltered = [];
let pfAcIndex = -1;
let pfPendingTicker = null;   // ticker currently in the buy mini-form, if any
let pfPendingSellTicker = null; // ticker currently in the sell mini-form, if any
let pfEditingTxId = null;     // transaction id currently in the edit mini-form, if any
let pfRealizedPnlByTxId = new Map(); // populated by replay — realizedPnl for each 'sell' transaction, keyed by its id (this value isn't stored on the transaction itself, since it depends on the avgPrice at the time of sale, which is a product of replay order)
let pfCashFormOpen = false;
let pfAllocationBasis = 'value'; // 'value' (latest market value) | 'cost' (original cost basis)
let _pfLastRows = [];
let _pfLastHoldingsValue = 0;
let _pfTxIdCounter = 0;

function pfNewTxId() { return `tx_${Date.now()}_${_pfTxIdCounter++}_${Math.random().toString(36).slice(2,7)}`; }

function pfNormalizeState(raw) {
  if (!raw) return { cash: 0, open: [], closed: [], transactions: [], legacyClosed: [] };
  if (Array.isArray(raw)) return { cash: 0, open: raw, closed: [], transactions: [], legacyClosed: [] }; // legacy: bare holdings array from before cash/sell tracking existed
  return {
    cash: typeof raw.cash === 'number' ? raw.cash : 0,
    open: Array.isArray(raw.open) ? raw.open : (Array.isArray(raw.holdings) ? raw.holdings : []),
    closed: Array.isArray(raw.closed) ? raw.closed : [],
    transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
    legacyClosed: Array.isArray(raw.legacyClosed) ? raw.legacyClosed : [],
  };
}

function pfReadLocal()       { try { return pfNormalizeState(JSON.parse(wlLocalGet(PF_LOCAL_KEY) || 'null')); } catch { return { cash: 0, open: [], closed: [], transactions: [], legacyClosed: [] }; } }
function pfWriteLocal(state) { wlLocalSet(PF_LOCAL_KEY, JSON.stringify(state)); }

// Applies one transaction's effect to a working {cash, open, closed, lots}
// state object, in place. This is the ONLY place transaction effects are
// computed — both the live "do this action now" path and the "replay
// history from scratch" path (used after any edit/delete) call this exact
// same function, so they can never drift apart or disagree.
//
// Cost basis on sell follows FIFO: state.lots[ticker] holds each buy as its
// own lot (oldest first); a sell consumes lots from the front, splitting
// the oldest lot if it's larger than the sell. state.open stays a single
// aggregated row per ticker (qty + a blended avgPrice for display, buyDate
// = the oldest remaining lot's date) — re-derived from the lots after every
// buy/sell — so every other part of the app (open positions table, buy/sell
// forms, allocation chart) keeps working exactly as before; only the
// realized P&L on a sell is actually computed FIFO-style underneath.
// Dividend helpers — cash credited is the NET amount after tax withholding.
function pfDividendGross(t) { return (t.qty || 0) * (t.dps || 0); }
function pfDividendNet(t)   { return pfDividendGross(t) * (1 - (t.taxPct || 0) / 100); }

function pfApplyTxToState(state, t, pnlMap) {
  if (t.type === 'deposit') {
    state.cash += t.amount;
  } else if (t.type === 'withdraw') {
    state.cash -= t.amount;
  } else if (t.type === 'buy' || t.type === 'right') {
    // A subscribed right issue is economically a buy at the subscription price:
    // cash goes out, a new FIFO lot comes in, and the position's blended
    // avg price re-derives automatically (the dilution effect on cost basis).
    state.cash -= t.qty * t.price;
    if (!state.lots) state.lots = {};
    if (!state.lots[t.ticker]) state.lots[t.ticker] = [];
    state.lots[t.ticker].push({ qty: t.qty, price: t.price, date: t.date });
    pfSyncOpenFromLots(state, t.ticker);
  } else if (t.type === 'dividend') {
    // Income, not a change in position: credits net cash and is tracked per
    // ticker for the Dividends card. Does not touch lots, cost basis or P&L.
    const gross = pfDividendGross(t);
    const net = pfDividendNet(t);
    state.cash += net;
    if (!state.dividends) state.dividends = {};
    const d = state.dividends[t.ticker] || (state.dividends[t.ticker] = { net: 0, gross: 0, tax: 0, count: 0 });
    d.net += net; d.gross += gross; d.tax += (gross - net); d.count++;
  } else if (t.type === 'sell') {
    const lots = (state.lots && state.lots[t.ticker]) || [];
    const idxBefore = state.open.findIndex(h => h.ticker === t.ticker);
    const hBefore = state.open[idxBefore];
    const firstLotDate = lots.length ? lots[0].date : ((hBefore && hBefore.buyDate) || null);

    let remaining = t.qty;
    let costBasis = 0;
    while (remaining > 0 && lots.length) {
      const lot = lots[0];
      const take = Math.min(lot.qty, remaining);
      costBasis += take * lot.price;
      lot.qty -= take;
      remaining -= take;
      if (lot.qty <= 0) lots.shift(); // this lot fully consumed — move to the next-oldest
    }

    const proceeds = t.price * t.qty;
    const realizedPnl = proceeds - costBasis;
    const realizedPnlPct = costBasis ? (realizedPnl / costBasis) * 100 : null;
    const avgCostSold = t.qty ? costBasis / t.qty : 0; // blended cost of specifically the FIFO lots this sale consumed
    state.closed.push({ ticker: t.ticker, qty: t.qty, avgPrice: avgCostSold, buyDate: firstLotDate, sellPrice: t.price, sellDate: t.date, realizedPnl, realizedPnlPct });
    state.cash += proceeds;
    if (pnlMap && t.id) pnlMap.set(t.id, realizedPnl);
    pfSyncOpenFromLots(state, t.ticker);
  }
}

// Rebuilds the single aggregated open-position row for a ticker from its
// underlying FIFO lots (or removes the row if no lots remain).
function pfSyncOpenFromLots(state, ticker) {
  const lots = (state.lots && state.lots[ticker]) || [];
  const idx = state.open.findIndex(h => h.ticker === ticker);
  if (!lots.length) {
    if (idx >= 0) state.open.splice(idx, 1);
    return;
  }
  const qty = lots.reduce((s, l) => s + l.qty, 0);
  const avgPrice = lots.reduce((s, l) => s + l.qty * l.price, 0) / qty;
  const buyDate = lots[0].date; // oldest remaining lot
  if (idx >= 0) state.open[idx] = { ...state.open[idx], qty, avgPrice, buyDate };
  else state.open.push({ ticker, qty, avgPrice, buyDate });
}

// Replays a set of transactions in chronological order into a fresh state,
// validating as it goes — a sell is rejected if it would exceed what was
// actually held at that exact point in the sequence. This is what makes
// editing/deleting a past transaction safe: the candidate result is always
// checked before it's allowed to be saved, so a sell can never end up
// pointing at shares that (after the edit) were never bought.
function pfTryReplay(transactions) {
  const sorted = [...transactions].sort((a, b) => a.ts - b.ts);
  const state = { cash: 0, open: [], closed: [], lots: {}, dividends: {} };
  const pnlMap = new Map();
  for (const t of sorted) {
    if (t.type === 'sell') {
      const idx = state.open.findIndex(h => h.ticker === t.ticker);
      const held = idx >= 0 ? state.open[idx].qty : 0;
      if (t.qty > held) {
        return { ok: false, error: `Sell of ${t.qty} ${t.ticker} on ${t.date} would exceed the ${held} share(s) actually held at that point in your history.` };
      }
    }
    pfApplyTxToState(state, t, pnlMap);
  }
  return { ok: true, state, pnlMap };
}

// Copies a successful replay result into the live globals (single place, so
// recompute / edit / delete can't drift apart).
function pfCommitReplay(r) {
  pfCash = r.state.cash; pfOpen = r.state.open; pfClosed = r.state.closed;
  pfLots = r.state.lots || {}; pfDividends = r.state.dividends || {};
  pfRealizedPnlByTxId = r.pnlMap;
}

function pfRecomputeFromTransactions() {
  const result = pfTryReplay(pfTransactions);
  if (result.ok) pfCommitReplay(result);
  screenerRefreshIfPortfolioFilter();
  return result;
}
// Keep the Screener's "My Portfolio" filter in step with buys/sells and with the portfolio finishing loading.
function screenerRefreshIfPortfolioFilter() {
  try {
    if (mselRegistry.others && mselRegistry.others.selected.has('portfolio')) filterScreener();
  } catch (e) { /* screener not initialised yet */ }
}

// Reconstructs a synthetic transaction history for state that existed before
// the transaction-log model did (only runs once, the first time this code
// encounters such data). The math: an opening deposit sized exactly large
// enough to cover every open position's original cost AND still leave the
// currently-stored cash balance remaining, so replaying these synthetic
// transactions reproduces the stored snapshot exactly.
function pfSeedOpeningTransactions(s) {
  const today = new Date().toISOString().slice(0,10);
  const totalBuyCost = (s.open || []).reduce((sum,h) => sum + h.qty * h.avgPrice, 0);
  const openingAmount = s.cash + totalBuyCost;
  const txs = [];
  let t = Date.now() - ((s.open || []).length + 2) * 1000; // stagger timestamps, oldest first
  if (openingAmount !== 0) {
    txs.push({ id: pfNewTxId(), type: openingAmount >= 0 ? 'deposit' : 'withdraw', amount: Math.abs(openingAmount), date: today, ts: t++ });
  }
  (s.open || []).forEach(h => {
    txs.push({ id: pfNewTxId(), type: 'buy', ticker: h.ticker, qty: h.qty, price: h.avgPrice, date: h.buyDate || today, ts: t++ });
  });
  return txs;
}

function pfApplyState(s) {
  pfTransactions = (s.transactions || []).map(t => t.id ? t : { ...t, id: pfNewTxId() }); // backfill ids for entries logged before edit/delete existed
  pfLegacyClosed = s.legacyClosed || [];

  if (pfTransactions.length > 0) {
    const result = pfRecomputeFromTransactions();
    if (!result.ok) {
      // Shouldn't normally happen — fall back to the last-known-good stored
      // snapshot rather than showing broken/empty data.
      pfCash = s.cash; pfOpen = s.open; pfClosed = s.closed; pfLots = {}; pfDividends = {};
    }
  } else if ((s.open && s.open.length) || s.cash) {
    // Pre-existing data from before the transaction log existed. Seed
    // synthetic opening transactions so it has a consistent starting point
    // for future edits, and freeze any already-closed positions into
    // pfLegacyClosed (see the note above pfLegacyClosed's declaration).
    pfLegacyClosed = [...pfLegacyClosed, ...(s.closed || [])];
    pfTransactions = pfSeedOpeningTransactions(s);
    pfRecomputeFromTransactions();
    pfSave(); // persist the seeded log so this migration only ever runs once
  } else {
    pfCash = 0; pfOpen = []; pfClosed = []; pfLots = {}; pfDividends = {};
  }
}

function initPortfolio() {
  pfMode = 'local';
  pfApplyState(pfReadLocal());
}

// ----- Multi-device-safe cloud save -----
function pfTxMap(list) { const m = new Map(); (list || []).forEach(t => { if (t && t.id) m.set(t.id, JSON.stringify(t)); }); return m; }
function pfSnapshot() { return { cash: pfCash, open: pfOpen, closed: pfClosed, transactions: pfTransactions, legacyClosed: pfLegacyClosed }; }

// Three-way merge by transaction id.
//   base   = what this device last saw in the cloud
//   local  = this device now        remote = the cloud now (another device saved)
// New entries from either side are kept; a delete on either side stays deleted;
// if both sides edited the same entry, this device's edit wins.
function pfMergeTransactions(localList, remoteList, baseMap) {
  const localMap  = new Map(localList.map(t => [t.id, t]));
  const remoteMap = new Map(remoteList.map(t => [t.id, t]));
  const out = [];
  remoteMap.forEach((r, id) => {
    const l = localMap.get(id), b = baseMap.get(id);
    if (!l) { if (b === undefined) out.push(r); return; }            // gone here + known before = we deleted it
    if (b === undefined) { out.push(r); return; }
    out.push(JSON.stringify(l) !== b ? l : r);                       // we edited it → ours, else theirs
  });
  localMap.forEach((l, id) => { if (!remoteMap.has(id) && !baseMap.has(id)) out.push(l); });   // new on this device
  return out;
}

async function pfSaveFirestore() {
  if (!pfUID) return false;
  if (typeof window.fsSavePortfolioCas !== 'function') {            // older cached auth.js: plain overwrite
    return typeof window.fsSavePortfolio === 'function' ? await window.fsSavePortfolio(pfUID, pfSnapshot()) : false;
  }
  pfSaving = true;
  try {
    let merged = false;
    for (let attempt = 0; attempt < 4; attempt++) {
      const res = await window.fsSavePortfolioCas(pfUID, pfSnapshot(), pfRev);
      if (res && res.ok) {
        pfRev = res.rev; pfBaseTx = pfTxMap(pfTransactions);
        if (merged) showToast('🔄 Your change was combined with changes made on another device.');
        return true;
      }
      if (!res || !res.conflict) return false;                       // offline / rules / other error
      // Another device saved since this one loaded — merge instead of overwriting.
      const remote = pfNormalizeState(res.remote);
      const idsOk = remote.transactions.every(t => t && t.id);
      const mergedTx = idsOk ? pfMergeTransactions(pfTransactions, remote.transactions, pfBaseTx) : null;
      const replay = mergedTx ? pfTryReplay(mergedTx) : null;
      if (!replay || !replay.ok) {
        // Can't combine safely → take the cloud version and say so (never silently overwrite).
        pfApplyState(remote); pfRev = res.rev; pfBaseTx = pfTxMap(pfTransactions);
        pfSaveToastShown = true;
        showToast('⚠️ Your portfolio was changed on another device and your last change could not be combined. The latest saved version has been loaded — please re-enter your last change.');
        return false;
      }
      pfTransactions = mergedTx;
      if (remote.legacyClosed.length) pfLegacyClosed = remote.legacyClosed;
      pfCommitReplay(replay);
      pfRev = res.rev; pfBaseTx = pfTxMap(remote.transactions);
      merged = true;
    }
    return false;
  } finally { pfSaving = false; }
}

async function pfSave() {
  if (pfMode === 'firestore') {
    pfSaveToastShown = false;
    const ok = await pfSaveFirestore();
    if (!ok && !pfSaveToastShown) showToast('⚠️ Could not save to the cloud — this change is only on this screen and will be lost on reload. Check your connection and try again.');
    return ok;
  }
  pfWriteLocal(pfSnapshot());
  return true;
}

// A tab left open for a while can hold an old copy. When the user comes back to it,
// pick up newer saves from other devices so they are never built on top of.
async function pfRefreshFromCloud(force) {
  if (pfMode !== 'firestore' || !pfUID || pfSaving || typeof window.fsLoadPortfolioMeta !== 'function') return;
  const now = Date.now();
  if (!force && now - _pfLastCloudCheck < 15000) return;
  _pfLastCloudCheck = now;
  const meta = await window.fsLoadPortfolioMeta(pfUID);
  if (!meta || meta.rev <= pfRev || pfSaving) return;
  pfApplyState(pfNormalizeState(meta.holdings));
  pfRev = meta.rev; pfBaseTx = pfTxMap(pfTransactions);
  if (document.getElementById('tab-portfolio')?.classList.contains('active')) buildPortfolioTab();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pfRefreshFromCloud(); });
window.addEventListener('focus', () => pfRefreshFromCloud());

function pfExportBackup() {
  const data = { app: 'Nexus PSX portfolio backup', exportedAt: new Date().toISOString(), rev: pfRev, ...pfSnapshot() };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'nexus-portfolio-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

window.pfOnSignIn = function (uid, email) {
  pfReadyPromise = (async () => {
    pfUID = uid;
    if (typeof window.fsLoadPortfolio !== 'function') return; // Firestore bridge not ready yet
    let remote, rev = 0;
    if (typeof window.fsLoadPortfolioMeta === 'function') {
      const meta = await window.fsLoadPortfolioMeta(uid);
      remote = meta === undefined ? undefined : meta === null ? null : meta.holdings;
      rev = meta ? meta.rev : 0;
    } else {
      remote = await window.fsLoadPortfolio(uid);
    }
    pfRev = rev;
    if (remote === undefined) {
      // Firestore read failed (offline, rules misconfigured, etc.) — fall back
      // to local storage rather than silently showing an empty portfolio.
      pfMode = 'local';
      pfApplyState(pfReadLocal());
      showToast('⚠️ Could not read your cloud portfolio. Changes made now are saved on this device only — reload when your connection is back.');
    } else if (remote === null) {
      // No Firestore portfolio yet for this account — migrate any existing
      // local/guest state up so testing before sign-in isn't lost.
      const local = pfReadLocal();
      pfApplyState(local);
      pfMode = 'firestore';
      if (local.open.length || local.closed.length || local.cash || local.transactions.length || local.legacyClosed.length) await pfSaveFirestore();
    } else {
      pfApplyState(pfNormalizeState(remote));
      pfMode = 'firestore';
    }
    pfBaseTx = pfTxMap(pfTransactions);
    if (document.getElementById('tab-portfolio')?.classList.contains('active')) buildPortfolioTab();
  })();
  return pfReadyPromise;
};

window.pfOnSignOut = function () {
  pfUID = null;
  pfMode = 'local';
  pfApplyState(pfReadLocal());
  pfReadyPromise = Promise.resolve();
  if (document.getElementById('tab-portfolio')?.classList.contains('active')) buildPortfolioTab();
};

// ----- Cash management -----
function pfToggleCashForm() {
  pfCashFormOpen = !pfCashFormOpen;
  renderPfCashForm();
}

function renderPfCashForm() {
  const el = document.getElementById('pfCashForm');
  if (!el) return;
  if (!pfCashFormOpen) { el.innerHTML = ''; return; }
  el.innerHTML = `
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;background:var(--surface2);border:1px solid var(--border);border-radius:10px;padding:12px;margin:8px 0 16px;">
      <div><label style="font-size:11px;color:var(--text2);display:block;margin-bottom:4px;">Amount</label><input type="number" id="pfCashAmount" min="0" step="0.01" placeholder="0.00" style="width:140px;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);"></div>
      <button onclick="pfDeposit()" style="padding:9px 16px;border:none;border-radius:8px;background:var(--success);color:#fff;font-weight:600;cursor:pointer;">Deposit</button>
      <button onclick="pfWithdraw()" style="padding:9px 16px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);cursor:pointer;">Withdraw</button>
      <button onclick="pfToggleCashForm()" style="padding:9px 16px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text2);cursor:pointer;">Close</button>
    </div>`;
}

async function pfDeposit() {
  const amt = parseFloat(document.getElementById('pfCashAmount')?.value);
  if (!amt || amt <= 0) { alert('Enter a valid amount.'); return; }
  pfTransactions.push({ id: pfNewTxId(), type: 'deposit', amount: amt, date: new Date().toISOString().slice(0,10), ts: Date.now() });
  pfRecomputeFromTransactions();
  pfCashFormOpen = false;
  await pfSave();
  buildPortfolioTab();
}

async function pfWithdraw() {
  const amt = parseFloat(document.getElementById('pfCashAmount')?.value);
  if (!amt || amt <= 0) { alert('Enter a valid amount.'); return; }
  // Allowed to go negative, same as an over-spent buy — flagged red in the UI, not blocked
  pfTransactions.push({ id: pfNewTxId(), type: 'withdraw', amount: amt, date: new Date().toISOString().slice(0,10), ts: Date.now() });
  pfRecomputeFromTransactions();
  pfCashFormOpen = false;
  await pfSave();
  buildPortfolioTab();
}

// ----- Add-holding ticker search (same autocomplete pattern as the Compare tab) -----
function pfOnSearchInput() { pfAcIndex = -1; pfOpenAC(); }

function pfOpenAC() {
  const input = document.getElementById('pfTickerSearch');
  if (!input) return;
  const q = input.value.toLowerCase().trim();
  // Already-held tickers are intentionally NOT excluded here — searching one
  // you already hold and buying again is exactly how you add to a position
  // at a new price; pfConfirmAdd() below merges it into a weighted-average
  // cost automatically. pfRenderAC() flags held tickers so it's clear.
  pfAcFiltered = (q
    ? allTickers.filter(t => t.ticker.toLowerCase().includes(q) || t.name.toLowerCase().includes(q))
    : allTickers
  ).slice(0, 50);
  pfRenderAC();
  const list = document.getElementById('pfAcList');
  if (list) list.classList.add('open');
}

function pfRenderAC() {
  const list = document.getElementById('pfAcList');
  if (!list) return;
  if (pfAcFiltered.length === 0) {
    list.innerHTML = '<div class="ac-item"><span class="ac-name">No results found</span></div>';
    return;
  }
  const heldByTicker = new Map(pfOpen.map(h => [h.ticker, h]));
  list.innerHTML = pfAcFiltered.map((t, i) => {
    const score = t.score;
    const sc = score >= 80 ? 'var(--success)' : score >= 40 ? 'var(--warn)' : 'var(--danger)';
    const held = heldByTicker.get(t.ticker);
    const heldNote = held ? `<span style="color:var(--accent);font-size:11px;font-weight:600;margin-left:6px;">· holding ${held.qty} @ ${held.avgPrice.toFixed(2)}</span>` : '';
    return `<div class="ac-item ${i===pfAcIndex?'selected':''}" onmousedown="pfSelectTicker('${t.ticker}')">
      <span class="ac-ticker">${t.ticker}</span>${heldNote}
      <span class="ac-score" style="color:${sc}">${score || '—'}</span>
      <div class="ac-name">${t.name || ''}</div>
    </div>`;
  }).join('');
}

function pfOnSearchKey(e) {
  const list = document.getElementById('pfAcList');
  if (!list.classList.contains('open')) { pfOpenAC(); return; }
  if (e.key === 'ArrowDown') { e.preventDefault(); pfAcIndex = Math.min(pfAcIndex+1, pfAcFiltered.length-1); pfRenderAC(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); pfAcIndex = Math.max(pfAcIndex-1, 0); pfRenderAC(); }
  else if (e.key === 'Enter') { e.preventDefault(); if (pfAcIndex >= 0 && pfAcFiltered[pfAcIndex]) pfSelectTicker(pfAcFiltered[pfAcIndex].ticker); else if (pfAcFiltered.length > 0) pfSelectTicker(pfAcFiltered[0].ticker); }
  else if (e.key === 'Escape') { pfCloseAC(); }
}

function pfCloseAC() {
  const list = document.getElementById('pfAcList');
  if (list) list.classList.remove('open');
}

document.addEventListener('click', e => {
  if (!e.target.closest('#pfTickerSelector')) pfCloseAC();
});

// ----- Buy / edit / remove (open positions) -----
function pfSelectTicker(ticker) {
  pfPendingTicker = ticker;
  pfCloseAC();
  const input = document.getElementById('pfTickerSearch');
  if (input) input.value = '';
  renderPfPendingForm();
}

function pfCancelPending() {
  pfPendingTicker = null;
  const wrap = document.getElementById('pfPendingForm');
  if (wrap) wrap.innerHTML = '';
}

function renderPfPendingForm() {
  const wrap = document.getElementById('pfPendingForm');
  if (!wrap) return;
  if (!pfPendingTicker) { wrap.innerHTML = ''; return; }
  const held = pfOpen.find(h => h.ticker === pfPendingTicker);
  wrap.innerHTML = `
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;background:var(--surface2);border:1px solid var(--border);border-radius:10px;padding:12px;margin:8px 0 16px;">
      <div><div style="font-size:11px;color:var(--text2);margin-bottom:4px;">Ticker</div><div style="font-weight:700;font-size:14px;">${pfPendingTicker}</div></div>
      <div><label style="font-size:11px;color:var(--text2);display:block;margin-bottom:4px;">Quantity</label><input type="number" id="pfQtyInput" value="" min="1" step="1" style="width:100px;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);"></div>
      <div><label style="font-size:11px;color:var(--text2);display:block;margin-bottom:4px;">Buy Price</label><input type="number" id="pfPriceInput" value="" min="0" step="0.01" style="width:120px;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);"></div>
      <div><label style="font-size:11px;color:var(--text2);display:block;margin-bottom:4px;">Buy Date</label><input type="date" id="pfDateInput" value="${new Date().toISOString().slice(0,10)}" style="padding:7px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);"></div>
      <button onclick="pfConfirmAdd()" style="padding:9px 16px;border:none;border-radius:8px;background:var(--accent);color:#fff;font-weight:600;cursor:pointer;">Buy</button>
      <button onclick="pfCancelPending()" style="padding:9px 16px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text2);cursor:pointer;">Cancel</button>
    </div>
    ${held ? `<div style="font-size:11px;color:var(--accent);margin:-10px 0 16px;">You already hold ${held.qty} @ ${held.avgPrice.toFixed(2)} — this buy will merge into one position at a new weighted-average cost.</div>` : ''}
    <div style="font-size:11px;color:var(--text2);margin:-10px 0 16px;">Made a mistake later? You can edit or delete this buy from the Transactions tab.</div>`;
}

// Adding a ticker that's already held merges into a single row showing a
// quantity-weighted average cost (standard "average cost basis" display) —
// but internally each buy is still tracked as its own FIFO lot (see
// pfApplyTxToState/pfLots), used for sell cost-basis and Day P&L. Fixing
// a mistake now happens by editing the logged transaction in Transaction
// History (below), not by overwriting the position directly — since the
// position is a computed result of the log, not independently stored.
async function pfConfirmAdd() {
  const qtyEl = document.getElementById('pfQtyInput');
  const priceEl = document.getElementById('pfPriceInput');
  const dateEl = document.getElementById('pfDateInput');
  const qty = qtyEl ? parseFloat(qtyEl.value) : NaN;
  const price = priceEl ? parseFloat(priceEl.value) : NaN;
  const date = dateEl && dateEl.value ? dateEl.value : new Date().toISOString().slice(0,10);

  if (!qty || qty <= 0 || !price || price <= 0) { alert('Enter a valid quantity and buy price.'); return; }

  const cost = qty * price;
  if (cost > pfCash) {
    const short = cost - pfCash;
    alert(`Not enough cash for this buy.\n\nCost: ${cost.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}\nAvailable: ${pfCash.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}\nShort by: ${short.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}\n\nDeposit cash first, then try again.`);
    pfCashFormOpen = true;
    renderPfCashForm();
    document.getElementById('pfCashAmount')?.focus();
    return;
  }

  pfTransactions.push({ id: pfNewTxId(), type: 'buy', ticker: pfPendingTicker, qty, price, date, ts: Date.now() });
  pfRecomputeFromTransactions();

  pfPendingTicker = null;
  await pfSave();
  buildPortfolioTab();
}

// ----- Sell (open → closed, realized P&L, cash credited) -----
function pfSellHolding(ticker) {
  const h = pfOpen.find(x => x.ticker === ticker);
  if (!h) return;
  pfPendingSellTicker = ticker;
  renderPfSellForm(h);
}

function pfCancelSell() {
  pfPendingSellTicker = null;
  const wrap = document.getElementById('pfSellForm');
  if (wrap) wrap.innerHTML = '';
}

function renderPfSellForm(h) {
  const wrap = document.getElementById('pfSellForm');
  if (!wrap) return;
  if (!pfPendingSellTicker) { wrap.innerHTML = ''; return; }
  const row = findCompanyRow(h.ticker);
  const livePrice = row ? parseFloat(dget(row,'Price')) : NaN;
  const today = new Date().toISOString().slice(0,10);
  wrap.innerHTML = `
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;background:var(--surface2);border:1px solid var(--danger);border-radius:10px;padding:12px;margin:8px 0 16px;">
      <div><div style="font-size:11px;color:var(--text2);margin-bottom:4px;">Sell</div><div style="font-weight:700;font-size:14px;">${h.ticker}</div></div>
      <div><label style="font-size:11px;color:var(--text2);display:block;margin-bottom:4px;">Quantity (max ${h.qty})</label><input type="number" id="pfSellQty" value="${h.qty}" min="1" max="${h.qty}" step="1" style="width:100px;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);"></div>
      <div><label style="font-size:11px;color:var(--text2);display:block;margin-bottom:4px;">Sell Price</label><input type="number" id="pfSellPrice" value="${!isNaN(livePrice) ? livePrice : ''}" min="0" step="0.01" style="width:120px;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);"></div>
      <div><label style="font-size:11px;color:var(--text2);display:block;margin-bottom:4px;">Sell Date</label><input type="date" id="pfSellDate" value="${today}" style="padding:7px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);"></div>
      <button onclick="pfConfirmSell()" style="padding:9px 16px;border:none;border-radius:8px;background:var(--danger);color:#fff;font-weight:600;cursor:pointer;">Confirm Sell</button>
      <button onclick="pfCancelSell()" style="padding:9px 16px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text2);cursor:pointer;">Cancel</button>
    </div>`;
}

async function pfConfirmSell() {
  const h = pfOpen.find(x => x.ticker === pfPendingSellTicker);
  if (!h) { pfCancelSell(); return; }

  const sellQty = parseFloat(document.getElementById('pfSellQty')?.value);
  const sellPrice = parseFloat(document.getElementById('pfSellPrice')?.value);
  const sellDate = document.getElementById('pfSellDate')?.value || new Date().toISOString().slice(0,10);

  if (!sellQty || sellQty <= 0 || sellQty > h.qty) { alert(`Enter a quantity between 1 and ${h.qty}.`); return; }
  if (!sellPrice || sellPrice <= 0) { alert('Enter a valid sell price.'); return; }

  pfTransactions.push({ id: pfNewTxId(), type: 'sell', ticker: h.ticker, qty: sellQty, price: sellPrice, date: sellDate, ts: Date.now() });
  pfRecomputeFromTransactions();

  pfPendingSellTicker = null;
  await pfSave();
  buildPortfolioTab();
}

// ----- Edit / delete a past transaction (fixes a buy/sell mistake) -----
// This is the actual mechanism for correcting mistakes now: Open/Closed
// positions are computed from the log, not independently editable, so
// fixing a wrong quantity or price means editing the transaction that
// caused it — everything downstream (cash, positions, realized P&L)
// recalculates automatically via a fresh replay.
function pfEditTransaction(id) {
  pfEditingTxId = id;
  renderPfTxEditForm();
  document.getElementById('pfTxEditForm')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function pfCancelTxEdit() {
  pfEditingTxId = null;
  const wrap = document.getElementById('pfTxEditForm');
  if (wrap) wrap.innerHTML = '';
}

function renderPfTxEditForm() {
  const wrap = document.getElementById('pfTxEditForm');
  if (!wrap) return;
  if (!pfEditingTxId) { wrap.innerHTML = ''; return; }
  const t = pfTransactions.find(x => x.id === pfEditingTxId);
  if (!t) { pfEditingTxId = null; wrap.innerHTML = ''; return; }

  const isCash = t.type === 'deposit' || t.type === 'withdraw';
  const isDiv = t.type === 'dividend';
  const _in = 'padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);';
  wrap.innerHTML = `
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;background:var(--surface2);border:1px solid var(--accent);border-radius:10px;padding:12px;margin:8px 0 16px;">
      <div><div style="font-size:11px;color:var(--text2);margin-bottom:4px;">Editing ${t.type.toUpperCase()}</div><div style="font-weight:700;font-size:14px;">${t.ticker || 'Cash'}</div></div>
      ${isDiv ? `
        <div><label style="font-size:11px;color:var(--text2);display:block;margin-bottom:4px;">Shares</label><input type="number" id="pfTxQty" value="${t.qty}" min="1" step="1" style="width:100px;${_in}"></div>
        <div><label style="font-size:11px;color:var(--text2);display:block;margin-bottom:4px;">Dividend / Share</label><input type="number" id="pfTxDps" value="${t.dps}" min="0" step="0.01" style="width:120px;${_in}"></div>
        <div><label style="font-size:11px;color:var(--text2);display:block;margin-bottom:4px;">Tax %</label><input type="number" id="pfTxTax" value="${t.taxPct || 0}" min="0" max="100" step="0.01" style="width:80px;${_in}"></div>
      ` : isCash ? `
        <div><label style="font-size:11px;color:var(--text2);display:block;margin-bottom:4px;">Amount</label><input type="number" id="pfTxAmount" value="${t.amount}" min="0" step="0.01" style="width:140px;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);"></div>
      ` : `
        <div><label style="font-size:11px;color:var(--text2);display:block;margin-bottom:4px;">Quantity</label><input type="number" id="pfTxQty" value="${t.qty}" min="1" step="1" style="width:100px;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);"></div>
        <div><label style="font-size:11px;color:var(--text2);display:block;margin-bottom:4px;">Price</label><input type="number" id="pfTxPrice" value="${t.price}" min="0" step="0.01" style="width:120px;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);"></div>
      `}
      <div><label style="font-size:11px;color:var(--text2);display:block;margin-bottom:4px;">Date</label><input type="date" id="pfTxDate" value="${t.date||''}" style="padding:7px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);"></div>
      <button onclick="pfConfirmTxEdit()" style="padding:9px 16px;border:none;border-radius:8px;background:var(--accent);color:#fff;font-weight:600;cursor:pointer;">Save</button>
      <button onclick="pfCancelTxEdit()" style="padding:9px 16px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text2);cursor:pointer;">Cancel</button>
    </div>
    <div style="font-size:11px;color:var(--text2);margin:-10px 0 16px;">Saving replays your full history with this change — cash and positions recalculate automatically. Ticker can't be changed here; delete and re-add instead if it's wrong.</div>`;
}

async function pfConfirmTxEdit() {
  const t = pfTransactions.find(x => x.id === pfEditingTxId);
  if (!t) { pfCancelTxEdit(); return; }
  const isCash = t.type === 'deposit' || t.type === 'withdraw';
  const dateEl = document.getElementById('pfTxDate');
  const date = dateEl && dateEl.value ? dateEl.value : t.date;

  let updated;
  if (t.type === 'dividend') {
    const qty = parseFloat(document.getElementById('pfTxQty')?.value);
    const dps = parseFloat(document.getElementById('pfTxDps')?.value);
    const taxPct = parseFloat(document.getElementById('pfTxTax')?.value) || 0;
    if (!qty || qty <= 0 || !dps || dps <= 0 || taxPct < 0 || taxPct > 100) { alert('Enter valid shares, dividend per share, and a tax % between 0 and 100.'); return; }
    updated = { ...t, qty, dps, taxPct, date };
  } else if (isCash) {
    const amt = parseFloat(document.getElementById('pfTxAmount')?.value);
    if (!amt || amt <= 0) { alert('Enter a valid amount.'); return; }
    updated = { ...t, amount: amt, date };
  } else {
    const qty = parseFloat(document.getElementById('pfTxQty')?.value);
    const price = parseFloat(document.getElementById('pfTxPrice')?.value);
    if (!qty || qty <= 0 || !price || price <= 0) { alert('Enter a valid quantity and price.'); return; }
    updated = { ...t, qty, price, date };
  }

  // Trial-replay the WOULD-BE result before committing — this is what makes
  // editing safe. If reducing a buy's quantity (or its date moving it later)
  // would mean a subsequent sell now exceeds what was actually available,
  // the edit is refused with a clear explanation instead of silently
  // producing inconsistent numbers.
  const candidate = pfTransactions.map(x => x.id === pfEditingTxId ? updated : x);
  const check = pfTryReplay(candidate);
  if (!check.ok) {
    alert(`Can't save this edit:\n\n${check.error}\n\nTry editing or removing that later sell first.`);
    return;
  }

  pfTransactions = candidate;
  pfCommitReplay(check);
  pfEditingTxId = null;
  await pfSave();
  buildPortfolioTab();
}

async function pfDeleteTransaction(id) {
  const t = pfTransactions.find(x => x.id === id);
  if (!t) return;
  if (!confirm(`Delete this ${t.type}${t.ticker ? ' for ' + t.ticker : ''}? This can't be undone.`)) return;

  const candidate = pfTransactions.filter(x => x.id !== id);
  const check = pfTryReplay(candidate);
  if (!check.ok) {
    alert(`Can't delete this:\n\n${check.error}\n\nA later sell depends on it. Remove or edit that sell first.`);
    return;
  }

  pfTransactions = candidate;
  pfCommitReplay(check);
  if (pfEditingTxId === id) pfEditingTxId = null;
  await pfSave();
  buildPortfolioTab();
}


// ----- Dividend received -----
// Records a cash dividend: shares eligible × dividend per share, less tax
// withheld. The NET amount is credited to cash; it is income, so it does not
// affect positions, cost basis or realized/unrealized P&L (shown on its own
// "Dividends Received" card instead).
const PF_INPUT_STYLE = 'padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);';
const PF_LABEL_STYLE = 'font-size:11px;color:var(--text2);display:block;margin-bottom:4px;';
const PF_DEFAULT_DIV_TAX = 15; // % withheld — editable per entry in the form

function pfTickerDatalist(id) {
  const heldSet = new Set(pfOpen.map(h => h.ticker));
  const opts = [...pfOpen.map(h => h.ticker), ...allTickers.map(t => t.ticker).filter(t => !heldSet.has(t))];
  return `<datalist id="${id}">${opts.map(t => `<option value="${t}"></option>`).join('')}</datalist>`;
}
function pfIsKnownTicker(tk) { return allTickers.some(t => t.ticker === tk); }
function pfFmt2(v) { return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

function pfOpenDividendForm(ticker) {
  pfDivFormState = { ticker: ticker || '' };
  renderPfDividendForm();
  document.getElementById('pfDivForm')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function pfCancelDividend() { pfDivFormState = null; renderPfDividendForm(); }

function renderPfDividendForm() {
  const wrap = document.getElementById('pfDivForm');
  if (!wrap) return;
  if (!pfDivFormState) { wrap.innerHTML = ''; return; }
  const tk = pfDivFormState.ticker;
  const held = pfOpen.find(h => h.ticker === tk);
  wrap.innerHTML = `
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;background:var(--surface2);border:1px solid var(--success);border-radius:10px;padding:12px;margin:8px 0 6px;">
      <div><label style="${PF_LABEL_STYLE}">Ticker</label><input type="text" id="pfDivTicker" list="pfDivTickers" value="${tk}" placeholder="e.g. OGDC" autocomplete="off" oninput="pfDivOnTicker()" style="width:110px;text-transform:uppercase;${PF_INPUT_STYLE}">${pfTickerDatalist('pfDivTickers')}</div>
      <div><label style="${PF_LABEL_STYLE}">Shares</label><input type="number" id="pfDivQty" value="${held ? held.qty : ''}" min="1" step="1" oninput="pfDivPreview()" style="width:100px;${PF_INPUT_STYLE}"></div>
      <div><label style="${PF_LABEL_STYLE}">Dividend / Share</label><input type="number" id="pfDivDps" value="" min="0" step="0.01" placeholder="0.00" oninput="pfDivPreview()" style="width:120px;${PF_INPUT_STYLE}"></div>
      <div><label style="${PF_LABEL_STYLE}">Tax Withheld %</label><input type="number" id="pfDivTax" value="${PF_DEFAULT_DIV_TAX}" min="0" max="100" step="0.01" oninput="pfDivPreview()" style="width:90px;${PF_INPUT_STYLE}"></div>
      <div><label style="${PF_LABEL_STYLE}">Date Received</label><input type="date" id="pfDivDate" value="${new Date().toISOString().slice(0,10)}" style="padding:7px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);"></div>
      <button onclick="pfConfirmDividend()" style="padding:9px 16px;border:none;border-radius:8px;background:var(--success);color:#fff;font-weight:600;cursor:pointer;">Add Dividend</button>
      <button onclick="pfCancelDividend()" style="padding:9px 16px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text2);cursor:pointer;">Cancel</button>
    </div>
    <div id="pfDivPreview" style="font-size:11px;color:var(--text2);margin:0 0 4px;"></div>
    <div style="font-size:11px;color:var(--text2);margin:0 0 16px;">Tip: PSX dividends are quoted as a % of face value — e.g. 25% on a Rs 10 share = Rs 2.50 per share. The net amount (after tax) is added to your cash.</div>`;
  pfDivPreview();
}

function pfDivOnTicker() {
  const tk = (document.getElementById('pfDivTicker')?.value || '').trim().toUpperCase();
  const held = pfOpen.find(h => h.ticker === tk);
  const q = document.getElementById('pfDivQty');
  if (held && q) q.value = held.qty;
  pfDivPreview();
}

function pfDivPreview() {
  const el = document.getElementById('pfDivPreview');
  if (!el) return;
  const qty = parseFloat(document.getElementById('pfDivQty')?.value);
  const dps = parseFloat(document.getElementById('pfDivDps')?.value);
  const tax = parseFloat(document.getElementById('pfDivTax')?.value) || 0;
  if (!qty || !dps) { el.textContent = ''; return; }
  const gross = qty * dps, net = gross * (1 - tax / 100);
  el.innerHTML = `Gross <b>${pfFmt2(gross)}</b> − tax <b>${pfFmt2(gross - net)}</b> = <b style="color:var(--success);">${pfFmt2(net)}</b> credited to cash`;
}

async function pfConfirmDividend() {
  const ticker = (document.getElementById('pfDivTicker')?.value || '').trim().toUpperCase();
  const qty = parseFloat(document.getElementById('pfDivQty')?.value);
  const dps = parseFloat(document.getElementById('pfDivDps')?.value);
  const taxPct = parseFloat(document.getElementById('pfDivTax')?.value) || 0;
  const date = document.getElementById('pfDivDate')?.value || new Date().toISOString().slice(0,10);
  if (!ticker || !pfIsKnownTicker(ticker)) { alert('Pick a valid ticker.'); return; }
  if (!qty || qty <= 0 || !dps || dps <= 0) { alert('Enter the number of shares and a dividend per share.'); return; }
  if (taxPct < 0 || taxPct > 100) { alert('Tax % must be between 0 and 100.'); return; }

  pfTransactions.push({ id: pfNewTxId(), type: 'dividend', ticker, qty, dps, taxPct, date, ts: Date.now() });
  pfRecomputeFromTransactions();
  pfDivFormState = null;
  await pfSave();
  buildPortfolioTab();
}

// ----- Right shares -----
// A subscribed right issue: you pay (qty × subscription price) in cash and
// receive new shares at that price. Logged as its own transaction type so it
// is labelled correctly in history, but it creates a FIFO lot exactly like a
// buy — so the position's weighted-average cost updates automatically.
function pfOpenRightForm(ticker) {
  pfRightFormState = { ticker: ticker || '' };
  renderPfRightForm();
  document.getElementById('pfRightForm')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function pfCancelRight() { pfRightFormState = null; renderPfRightForm(); }

function renderPfRightForm() {
  const wrap = document.getElementById('pfRightForm');
  if (!wrap) return;
  if (!pfRightFormState) { wrap.innerHTML = ''; return; }
  const tk = pfRightFormState.ticker;
  wrap.innerHTML = `
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;background:var(--surface2);border:1px solid var(--accent);border-radius:10px;padding:12px;margin:8px 0 6px;">
      <div><label style="${PF_LABEL_STYLE}">Ticker</label><input type="text" id="pfRightTicker" list="pfRightTickers" value="${tk}" placeholder="e.g. OGDC" autocomplete="off" oninput="pfRightOnTicker()" style="width:110px;text-transform:uppercase;${PF_INPUT_STYLE}">${pfTickerDatalist('pfRightTickers')}</div>
      <div><label style="${PF_LABEL_STYLE}">Right % <span style="opacity:.7;">(optional)</span></label><input type="number" id="pfRightPct" value="" min="0" step="0.01" placeholder="e.g. 25" oninput="pfRightOnPct()" style="width:100px;${PF_INPUT_STYLE}"></div>
      <div><label style="${PF_LABEL_STYLE}">Right Shares</label><input type="number" id="pfRightQty" value="" min="1" step="1" oninput="pfRightPreview()" style="width:100px;${PF_INPUT_STYLE}"></div>
      <div><label style="${PF_LABEL_STYLE}">Subscription Price</label><input type="number" id="pfRightPrice" value="" min="0" step="0.01" placeholder="0.00" oninput="pfRightPreview()" style="width:120px;${PF_INPUT_STYLE}"></div>
      <div><label style="${PF_LABEL_STYLE}">Date</label><input type="date" id="pfRightDate" value="${new Date().toISOString().slice(0,10)}" style="padding:7px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);"></div>
      <button onclick="pfConfirmRight()" style="padding:9px 16px;border:none;border-radius:8px;background:var(--accent);color:#fff;font-weight:600;cursor:pointer;">Add Right Shares</button>
      <button onclick="pfCancelRight()" style="padding:9px 16px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text2);cursor:pointer;">Cancel</button>
    </div>
    <div id="pfRightPreview" style="font-size:11px;color:var(--text2);margin:0 0 4px;"></div>
    <div style="font-size:11px;color:var(--text2);margin:0 0 16px;">Enter the Right % (25 = 25 new shares per 100 held) to auto-fill the share count, or type the count directly. Cost is deducted from cash and the new shares merge into your position at a new weighted-average cost.</div>`;
  pfRightOnTicker();
}

function pfRightOnTicker() {
  pfRightOnPct();
}

function pfRightOnPct() {
  const tk = (document.getElementById('pfRightTicker')?.value || '').trim().toUpperCase();
  const held = pfOpen.find(h => h.ticker === tk);
  const pct = parseFloat(document.getElementById('pfRightPct')?.value);
  const q = document.getElementById('pfRightQty');
  if (held && pct > 0 && q) q.value = Math.floor(held.qty * pct / 100);
  pfRightPreview(held);
}

function pfRightPreview(heldArg) {
  const el = document.getElementById('pfRightPreview');
  if (!el) return;
  const tk = (document.getElementById('pfRightTicker')?.value || '').trim().toUpperCase();
  const held = heldArg || pfOpen.find(h => h.ticker === tk);
  const qty = parseFloat(document.getElementById('pfRightQty')?.value);
  const price = parseFloat(document.getElementById('pfRightPrice')?.value);
  const parts = [];
  if (held) parts.push(`You hold <b>${held.qty.toLocaleString('en-US')}</b> @ ${pfFmt2(held.avgPrice)}`);
  if (qty && price) {
    const cost = qty * price;
    parts.push(`Cost <b>${pfFmt2(cost)}</b>`);
    if (held) {
      const newQty = held.qty + qty;
      const newAvg = (held.qty * held.avgPrice + cost) / newQty;
      parts.push(`new position <b>${newQty.toLocaleString('en-US')}</b> @ <b>${pfFmt2(newAvg)}</b>`);
    }
    if (cost > pfCash) parts.push(`<span style="color:var(--danger);">cash short by ${pfFmt2(cost - pfCash)}</span>`);
  }
  el.innerHTML = parts.join(' · ');
}

async function pfConfirmRight() {
  const ticker = (document.getElementById('pfRightTicker')?.value || '').trim().toUpperCase();
  const qty = parseFloat(document.getElementById('pfRightQty')?.value);
  const price = parseFloat(document.getElementById('pfRightPrice')?.value);
  const date = document.getElementById('pfRightDate')?.value || new Date().toISOString().slice(0,10);
  if (!ticker || !pfIsKnownTicker(ticker)) { alert('Pick a valid ticker.'); return; }
  if (!qty || qty <= 0 || !price || price <= 0) { alert('Enter the number of right shares and the subscription price.'); return; }
  if (!pfOpen.some(h => h.ticker === ticker) && !confirm(`You don't currently hold ${ticker}. Right shares normally come from an existing holding — add them anyway?`)) return;

  const cost = qty * price;
  if (cost > pfCash) {
    alert(`Not enough cash to subscribe.\n\nCost: ${pfFmt2(cost)}\nAvailable: ${pfFmt2(pfCash)}\nShort by: ${pfFmt2(cost - pfCash)}\n\nDeposit cash first, then try again.`);
    pfCashFormOpen = true;
    renderPfCashForm();
    document.getElementById('pfCashAmount')?.focus();
    return;
  }

  pfTransactions.push({ id: pfNewTxId(), type: 'right', ticker, qty, price, date, ts: Date.now() });
  pfRecomputeFromTransactions();
  pfRightFormState = null;
  await pfSave();
  buildPortfolioTab();
}


// ----- Main render -----
// ----- Hide / show amounts & shares -----
// Default every page load: amounts (PKR values) and share counts are masked, and only
// percentages show. The button in the Portfolio tab reveals them for the current
// session; reloading hides them again. Per-share prices, scores, weights and % are
// never masked.
let pfHideAmounts = true;
const PF_MASK = '<span class="pf-masked" title="Hidden — use the Show amounts button" style="letter-spacing:1px;color:var(--text2);user-select:none;">••••</span>';
function pfM(html) { return pfHideAmounts ? PF_MASK : html; }
// "Rs 1,200 (+3.1%)" when shown, just "+3.1%" when hidden
function pfAmtPct(amountHtml, pctHtml) { return pfHideAmounts ? pctHtml : `${amountHtml} (${pctHtml})`; }
function pfToggleAmounts() { pfHideAmounts = !pfHideAmounts; buildPortfolioTab(); }

// ----- Import from a broker statement (CSV / Excel) -----
// Reads a statement, matches its columns, shows every row for review, and writes
// nothing until the user confirms. Two kinds of file:
//   holdings     (Symbol, Quantity, Avg price [, Cash])  -> opening buys + an opening deposit
//   transactions (Date, Buy/Sell/Dividend/Deposit, Symbol, Qty, Price, Amount) -> real history
// PDF and screenshot statements are not supported (they need OCR / AI on a server).
let pfImportState = null;

function pfImpNorm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, ''); }
function pfImpNum(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  let t = String(v).trim(); if (!t) return null;
  let neg = false;
  if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
  if (/-$/.test(t)) { neg = true; t = t.slice(0, -1); }
  t = t.replace(/rs\.?|pkr|\s/gi, '');
  if (/^\d{1,3}(\.\d{3})+,\d+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');   // 1.234,56 (decimal comma)
  else if (/^\d+,\d{1,2}$/.test(t)) t = t.replace(',', '.');                           // 200,50 — thousands groups always have 3 digits
  else t = t.replace(/,/g, '');
  if (!/^[-+]?\d*\.?\d+$/.test(t)) return null;
  const n = parseFloat(t); return neg ? -n : n;
}
const PF_IMP_MON = { jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12 };
function pfImpDate(v) {
  if (v == null || v === '') return null;
  const iso = (y, m, d) => {
    if (!(y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
    const dt = new Date(Date.UTC(y, m - 1, d));                       // rejects 31/02 etc.
    return (dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d) ? `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}` : null;
  };
  if (v instanceof Date) { const x = new Date(v.getTime() + 12 * 3600 * 1000); return iso(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()); }
  if (typeof v === 'number') { if (v > 30000 && v < 80000) { const x = new Date(Math.round((v - 25569) * 86400 * 1000)); return iso(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()); } return null; }
  const t = String(v).trim(); let m;
  if ((m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(t))) return iso(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})[-\/. ](\d{1,2})[-\/. ](\d{2,4})/.exec(t))) { let y = +m[3]; if (y < 100) y += 2000; return iso(y, +m[2], +m[1]); }          // day first (Pakistan)
  if ((m = /^(\d{1,2})[-\/. ]([A-Za-z]{3})[a-z]*[-\/. ,]*(\d{2,4})/.exec(t))) { let y = +m[3]; if (y < 100) y += 2000; return iso(y, PF_IMP_MON[m[2].toLowerCase()], +m[1]); }
  return null;
}
function pfImpParseCsv(text) {
  text = String(text).replace(/^\uFEFF/, '');
  const head = text.split(/\r?\n/).slice(0, 12).join('\n');
  let best = ',', bc = -1;
  [',', ';', '\t', '|'].forEach(d => { const c = head.split(d).length; if (c > bc) { bc = c; best = d; } });
  const rows = []; let row = [], cur = '', q = false;
  const push = () => { row.push(cur); cur = ''; };
  const end = () => { push(); if (row.some(c => String(c).trim() !== '')) rows.push(row); row = []; };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === best) push();
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; end(); }
    else cur += ch;
  }
  end();
  return rows;
}
const PF_IMP_SYN = {
  symbol: ['symbol','ticker','scrip','script','scripname','stocksymbol','securitysymbol','code','securitycode','scripcode'],
  symbolWeak: ['security','stock','company','companyname','instrument','name','securityname','stockname'],
  side:   ['side','type','transactiontype','txntype','buysell','tradetype','action','trade','transaction','particulars','narration','description','remarks'],
  date:   ['date','tradedate','transactiondate','settlementdate','txndate','buydate','purchasedate','valuedate','postingdate'],
  qty:    ['quantity','qty','shares','noofshares','units','holding','holdingqty','balanceqty','balance','totalqty','qtyheld','position','volume'],
  price:  ['avgprice','averageprice','avgcost','averagecost','avgrate','averagerate','buyprice','purchaseprice','costprice','unitcost','price','rate','tradeprice'],
  amount: ['amount','netamount','grossamount','value','totalvalue','totalcost','marketvalue','consideration','netvalue','debit','credit']
};
function pfImpFindHeader(grid) {
  let best = 0, bi = 0;
  grid.slice(0, 40).forEach((row, i) => {
    const keys = row.map(pfImpNorm); let sc = 0;
    Object.values(PF_IMP_SYN).forEach(list => { if (keys.some(k => k && list.includes(k))) sc++; });
    if (sc > best) { best = sc; bi = i; }
  });
  return bi;
}
function pfImpGuess(headers) {
  const keys = headers.map(pfImpNorm), used = new Set(), map = {};
  const pick = (field, list) => { for (const syn of list) { const i = keys.findIndex((k, ix) => !used.has(ix) && k === syn); if (i >= 0) { used.add(i); map[field] = i; return; } } map[field] = -1; };
  pick('symbol', PF_IMP_SYN.symbol); pick('date', PF_IMP_SYN.date); pick('qty', PF_IMP_SYN.qty);
  pick('price', PF_IMP_SYN.price); pick('side', PF_IMP_SYN.side); pick('amount', PF_IMP_SYN.amount);
  if (map.symbol < 0) pick('symbol', PF_IMP_SYN.symbolWeak);
  pick('name', PF_IMP_SYN.symbolWeak);          // company-name column, used if the symbol cell is blank / unknown
  return map;
}
function pfImpNormName(s) {
  return String(s || '').toLowerCase().replace(/&/g, 'and').replace(/\b(limited|ltd|company|co|corporation|corp|pakistan|pak|pvt|private)\b/g, '').replace(/[^a-z0-9]/g, '');
}
function pfImpLookup() {
  const set = new Set(allTickers.map(t => t.ticker)), byName = new Map();
  (SOURCE_DATA || []).forEach(d => { const tk = dget(d, 'Ticker'), n = pfImpNormName(d.Name); if (tk && n && !byName.has(n)) byName.set(n, tk); });
  return { set, byName };
}
function pfImpResolve(raw, L) {
  let t = String(raw == null ? '' : raw).toUpperCase().trim().replace(/^PSX[:\-\s]+/, '').replace(/\.(KA|PK|KSE)$/, '').replace(/\s+/g, '');
  if (L.set.has(t)) return t;
  const head = t.split(/[\(\-\/,]/)[0];
  if (head && L.set.has(head)) return head;
  const n = pfImpNormName(raw);
  return (n && L.byName.has(n)) ? L.byName.get(n) : null;
}
function pfImpSide(txt) {
  const t = String(txt == null ? '' : txt).toLowerCase();
  if (/bonus/.test(t)) return 'bonus';
  if (/\bright/.test(t)) return 'right';
  if (/div/.test(t)) return 'dividend';
  if (/\b(buy|bought|purchase|bgt|b)\b/.test(t) || /^buy|purchase/.test(t)) return 'buy';
  if (/\b(sell|sold|sale|sld|s)\b/.test(t) || /^sell|^sale/.test(t)) return 'sell';
  if (/deposit|receipt|fund.?in|cash.?in|top.?up|credit/.test(t)) return 'deposit';
  if (/withdraw|payment|cash.?out|fund.?out|debit/.test(t)) return 'withdraw';
  return null;
}
function pfImpBuildRows(st) {
  const L = pfImpLookup(), today = new Date().toISOString().slice(0, 10), out = [];
  const { grid, headerRow, map } = st;
  const existing = new Set(pfTransactions.map(t => [t.type, t.ticker || '', t.qty || '', t.price || t.dps || '', t.amount || '', t.date].join('|')));
  for (let r = headerRow + 1; r < grid.length; r++) {
    const g = grid[r]; if (!g || g.every(c => String(c == null ? '' : c).trim() === '')) continue;
    const cell = k => (map[k] >= 0 && map[k] < g.length) ? g[map[k]] : '';
    let symRaw = String(cell('symbol') == null ? '' : cell('symbol')).trim();
    const nameRaw = String(cell('name') == null ? '' : cell('name')).trim();
    if (/^(grand\s*)?(sub\s*)?total/i.test(symRaw || nameRaw)) continue;
    const row = { src: r + 1, type: null, ticker: null, symRaw, qty: pfImpNum(cell('qty')), price: pfImpNum(cell('price')), amount: pfImpNum(cell('amount')), date: pfImpDate(cell('date')), msg: [], include: true };
    if (st.mode === 'holdings') {
      row.type = 'buy'; row.date = st.asOf;
      if (!symRaw && !nameRaw) continue;
    } else {
      row.type = pfImpSide(cell('side'));
      if (!row.type && row.qty != null && row.qty < 0) { row.type = 'sell'; row.qty = Math.abs(row.qty); }
      if (!row.type) { if (!symRaw && !nameRaw && row.amount == null) continue; row.msg.push('Could not tell if this is a buy, sell, dividend or cash row'); }
      if (row.type === 'bonus') row.msg.push('Bonus shares are not supported here — add them manually');
      if (row.type === 'sell' && row.qty != null) row.qty = Math.abs(row.qty);
      if (row.type === 'buy' && row.qty != null) row.qty = Math.abs(row.qty);
      if (row.price == null && row.qty && row.amount && (row.type === 'buy' || row.type === 'sell' || row.type === 'right')) row.price = Math.abs(row.amount) / Math.abs(row.qty);
    }
    const isCash = row.type === 'deposit' || row.type === 'withdraw';
    if (!isCash) {
      row.ticker = pfImpResolve(symRaw, L) || (nameRaw ? pfImpResolve(nameRaw, L) : null);
      if (!row.symRaw) row.symRaw = nameRaw;
      if (!row.ticker) row.msg.push((symRaw || nameRaw) ? `Unknown ticker "${symRaw || nameRaw}" — type the right one` : 'Missing ticker');
    } else if (row.amount == null || row.amount === 0) row.msg.push('Missing amount');
    else row.amount = Math.abs(row.amount);
    if (row.type === 'dividend') {
      if (row.amount == null || row.amount <= 0) row.msg.push('Dividend needs an amount');
      else row.amount = Math.abs(row.amount);
      if (!row.qty || row.qty <= 0) row.qty = 1;
    } else if (!isCash && row.type !== 'bonus') {
      if (!row.qty || row.qty <= 0) row.msg.push('Quantity must be above 0');
      if (!row.price || row.price <= 0) row.msg.push('Needs a price');
    }
    if (!row.date) row.msg.push('Missing or unreadable date'); else if (row.date > today) row.msg.push('Date is in the future');
    if (row.type === 'bonus' || !row.type) row.include = false;
    const dpsKey = row.type === 'dividend' && row.amount && row.qty ? +(row.amount / row.qty).toFixed(6) : (row.price || '');
    const key = [row.type, row.ticker || '', row.qty || '', dpsKey, isCash ? row.amount : '', row.date].join('|');
    row.dup = existing.has(key);
    if (row.dup) { row.include = false; row.msg.push('Already in your portfolio'); }
    row.ok = !row.msg.some(m => !/Already in your portfolio/.test(m));
    if (!row.ok) row.include = false;
    out.push(row);
  }
  return out;
}
function pfImpRevalidate(i) {   // after the user edits ticker / qty / price in the review table
  const st = pfImportState, row = st.rows[i], L = pfImpLookup();
  row.ticker = pfImpResolve(row.symRaw, L);
  const isCash = row.type === 'deposit' || row.type === 'withdraw';
  const bad = [];
  if (!isCash && !row.ticker) bad.push('Unknown ticker');
  if (row.type === 'dividend') { if (!row.amount || row.amount <= 0) bad.push('Dividend needs an amount'); if (!row.qty || row.qty <= 0) bad.push('Quantity must be above 0'); }
  else if (!isCash) { if (!row.qty || row.qty <= 0) bad.push('Quantity must be above 0'); if (!row.price || row.price <= 0) bad.push('Needs a price'); }
  if (!row.date) bad.push('Missing date');
  row.msg = bad; row.ok = bad.length === 0; row.include = row.ok;
}
function pfImpRebuild() { const st = pfImportState; st.rows = pfImpBuildRows(st); }
function pfImpOpen() { pfImportState = { stage: 'pick' }; renderPfImportForm(); document.getElementById('pfImportForm')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
function pfImpClose() { pfImportState = null; renderPfImportForm(); }
function pfImpPicked() { const b = document.getElementById('pfImpReadBtn'); if (b) b.disabled = !(document.getElementById('pfImpFile')?.files?.length); }
async function pfImpEnsureXlsx() {
  if (typeof XLSX !== 'undefined') return true;
  return await new Promise(res => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; sc.onload = () => res(true); sc.onerror = () => res(false); document.head.appendChild(sc); });
}
async function pfImpRead() {
  const f = document.getElementById('pfImpFile')?.files?.[0]; if (!f) return;
  const st = { stage: 'pick', error: '' };
  try {
    let grid;
    if (/\.(xlsx|xls)$/i.test(f.name)) {
      if (!(await pfImpEnsureXlsx())) throw new Error('Could not load the Excel reader (check your connection) — or save the file as CSV and try again.');
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: true });
      let best = null;
      wb.SheetNames.forEach(n => { const g = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '', blankrows: false }); if (!best || g.length > best.length) best = g; });
      grid = best || [];
    } else if (/\.(csv|txt|tsv)$/i.test(f.name)) {
      grid = pfImpParseCsv(await f.text());
    } else {
      throw new Error('Only CSV and Excel (.xlsx / .xls) statements can be read. PDF and screenshot statements are not supported yet.');
    }
    if (grid.length < 2) throw new Error('No rows found in this file.');
    const headerRow = pfImpFindHeader(grid), headers = grid[headerRow];
    const map = pfImpGuess(headers);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    pfImportState = { stage: 'review', fileName: f.name, grid, headerRow, headers, map, mode: (map.side >= 0 && map.date >= 0) ? 'transactions' : 'holdings', asOf: yesterday, cash: '', addDeposit: true, error: '' };
    pfImpRebuild();
    const st2 = pfImportState; st2.addDeposit = st2.mode === 'holdings' ? true : !st2.rows.some(r => r.type === 'deposit');
  } catch (e) { pfImportState = Object.assign(st, { error: String(e.message || e) }); }
  renderPfImportForm();
}
function pfImpSetMode(v) { pfImportState.mode = v; pfImportState.addDeposit = v === 'holdings' ? true : !pfImportState.rows.some(r => r.type === 'deposit'); pfImpRebuild(); renderPfImportForm(); }
function pfImpSetMap(field, v) { pfImportState.map[field] = parseInt(v, 10); pfImpRebuild(); renderPfImportForm(); }
function pfImpSetOpt(k, v) { pfImportState[k] = v; if (k === 'asOf') pfImpRebuild(); renderPfImportForm(); }
function pfImpEdit(i, field, v) {
  const row = pfImportState.rows[i];
  if (field === 'ticker') row.symRaw = String(v).trim();
  else if (field === 'qty' || field === 'price') row[field] = pfImpNum(v);
  pfImpRevalidate(i); renderPfImportForm();
}
function pfImpToggle(i, on) { pfImportState.rows[i].include = !!on; renderPfImportForm(); }

function renderPfImportForm() {
  const wrap = document.getElementById('pfImportForm'); if (!wrap) return;
  const st = pfImportState;
  if (!st) { wrap.innerHTML = ''; return; }
  const box = 'border:1px solid var(--border);border-radius:12px;background:var(--surface2);padding:14px;margin:10px 0 14px;';
  const btn = (c) => `padding:8px 14px;border-radius:8px;font-size:12px;font-weight:600;cursor:pointer;${c}`;
  const head = (sub) => `<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;margin-bottom:10px;"><div><div style="font-size:14px;font-weight:700;">Import from a broker statement</div><div style="font-size:12px;color:var(--text2);">${sub}</div></div><button onclick="pfImpClose()" style="${btn('border:1px solid var(--border);background:var(--surface);color:var(--text2);')}">Close</button></div>`;
  if (st.stage === 'pick') {
    wrap.innerHTML = `<div style="${box}">${head('Read a CSV or Excel statement, review it, then add it. Nothing is saved until you confirm.')}
      <div style="border:1.5px dashed var(--border);border-radius:10px;padding:16px;text-align:center;background:var(--surface);">
        <input type="file" id="pfImpFile" accept=".csv,.txt,.tsv,.xlsx,.xls" onchange="pfImpPicked()" style="max-width:100%;">
        <div style="font-size:11px;color:var(--text2);margin-top:8px;">Spreadsheet: CSV, XLSX, XLS</div></div>
      <div style="margin-top:10px;"><button id="pfImpReadBtn" onclick="pfImpRead()" disabled style="${btn('border:none;background:var(--accent);color:#fff;')}">Read rows</button></div>
      ${st.error ? `<div style="color:var(--danger);font-size:12px;margin-top:8px;">${String(st.error).replace(/</g, '&lt;')}</div>` : ''}
      <div style="font-size:11px;color:var(--text2);margin-top:10px;">Works with a list of holdings (symbol, quantity, average price) or a transaction history (date, buy/sell/dividend/deposit, symbol, quantity, price). PDF statements and screenshots can't be read yet — export CSV or Excel from your broker's portal if you can.</div></div>`;
    return;
  }
  const rows = st.rows, sel = rows.filter(r => r.include && r.ok);
  const fields = [['symbol', 'Symbol'], ['qty', 'Quantity'], ['price', st.mode === 'holdings' ? 'Avg price' : 'Price'], ['date', 'Date'], ['side', 'Buy/Sell type'], ['amount', 'Amount']].filter(([k]) => !(st.mode === 'holdings' && (k === 'date' || k === 'side' || k === 'amount')));
  const opts = k => `<option value="-1">— none —</option>` + st.headers.map((h, i) => `<option value="${i}" ${st.map[k] === i ? 'selected' : ''}>${String(h || ('Column ' + (i + 1))).replace(/</g, '&lt;')}</option>`).join('');
  const sel1 = 'padding:6px 8px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);font-size:12px;max-width:150px;';
  const cost = sel.filter(r => r.type === 'buy' || r.type === 'right').reduce((s, r) => s + r.qty * r.price, 0);
  const numIn = (i, f, v) => `<input type="number" value="${v == null ? '' : v}" step="any" onchange="pfImpEdit(${i},'${f}',this.value)" style="width:90px;${sel1}">`;
  const body = rows.map((r, i) => `<tr style="${r.ok ? '' : 'opacity:.9;'}">
      <td><input type="checkbox" ${r.include ? 'checked' : ''} ${r.ok ? '' : 'disabled'} onchange="pfImpToggle(${i},this.checked)"></td>
      <td>${r.type === 'buy' && st.mode === 'holdings' ? 'holding' : (r.type || '?')}</td>
      <td>${(r.type === 'deposit' || r.type === 'withdraw') ? '—' : `<input type="text" value="${String(r.ticker || r.symRaw || '').replace(/"/g, '&quot;')}" list="pfImpTickers" onchange="pfImpEdit(${i},'ticker',this.value)" style="width:90px;text-transform:uppercase;${sel1}">`}</td>
      <td>${(r.type === 'deposit' || r.type === 'withdraw') ? '—' : numIn(i, 'qty', r.qty)}</td>
      <td>${(r.type === 'deposit' || r.type === 'withdraw') ? '—' : (r.type === 'dividend' ? (r.amount != null ? +(r.amount / (r.qty || 1)).toFixed(4) + '/sh' : '—') : numIn(i, 'price', r.price))}</td>
      <td class="mono">${(r.type === 'deposit' || r.type === 'withdraw' || r.type === 'dividend') ? (r.amount != null ? Math.round(r.amount).toLocaleString('en-US') : '—') : (r.qty && r.price ? Math.round(r.qty * r.price).toLocaleString('en-US') : '—')}</td>
      <td class="mono">${r.date || '—'}</td>
      <td style="white-space:normal;min-width:150px;font-size:11px;color:${r.ok ? (r.dup ? 'var(--text2)' : 'var(--success)') : 'var(--danger)'};">${r.ok ? (r.dup ? 'Already in your portfolio' : 'Ready') : r.msg.join('; ')}</td></tr>`).join('');
  wrap.innerHTML = `<div style="${box}">${head(`${String(st.fileName).replace(/</g, '&lt;')} — review, then add. Nothing is saved until you press the green button.`)}
    <datalist id="pfImpTickers">${allTickers.map(t => `<option value="${t.ticker}">`).join('')}</datalist>
    <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;margin-bottom:10px;">
      <div><label style="${PF_LABEL_STYLE}">This file is</label><select onchange="pfImpSetMode(this.value)" style="${sel1}max-width:230px;"><option value="holdings" ${st.mode === 'holdings' ? 'selected' : ''}>A list of current holdings</option><option value="transactions" ${st.mode === 'transactions' ? 'selected' : ''}>A transaction history</option></select></div>
      ${st.mode === 'holdings' ? `<div><label style="${PF_LABEL_STYLE}">Holdings as of</label><input type="date" value="${st.asOf}" onchange="pfImpSetOpt('asOf',this.value)" style="${sel1}"></div>
      <div><label style="${PF_LABEL_STYLE}">Cash balance (optional)</label><input type="number" value="${st.cash}" step="any" onchange="pfImpSetOpt('cash',this.value)" style="width:120px;${sel1}"></div>` : ''}
      <label style="font-size:12px;display:flex;gap:6px;align-items:center;color:var(--text);"><input type="checkbox" ${st.addDeposit ? 'checked' : ''} onchange="pfImpSetOpt('addDeposit',this.checked)"> Add an opening deposit that covers these purchases</label>
    </div>
    <details style="margin-bottom:10px;"><summary style="font-size:12px;cursor:pointer;color:var(--accent);">Columns matched (tap to change)</summary>
      <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:8px;">${fields.map(([k, label]) => `<div><label style="${PF_LABEL_STYLE}">${label}</label><select onchange="pfImpSetMap('${k}',this.value)" style="${sel1}">${opts(k)}</select></div>`).join('')}</div></details>
    <div style="font-size:12px;color:var(--text2);margin-bottom:6px;"><b style="color:var(--text);">${sel.length}</b> of ${rows.length} rows will be added · cost of purchases ${Math.round(cost).toLocaleString('en-US')}${st.mode === 'holdings' && st.asOf >= new Date().toISOString().slice(0, 10) ? ' · <span style="color:var(--danger);">pick a date before today, or today\'s change will be measured from your average price</span>' : ''}</div>
    <div class="scroll-table" style="max-height:340px;overflow:auto;"><table class="data-table"><thead><tr><th></th><th>Type</th><th>Ticker</th><th>Qty</th><th>Price</th><th>Value</th><th>Date</th><th>Check</th></tr></thead><tbody>${body}</tbody></table></div>
    ${st.error ? `<div style="color:var(--danger);font-size:12px;margin-top:8px;">${String(st.error).replace(/</g, '&lt;')}</div>` : ''}
    <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;"><button onclick="pfImpConfirm()" ${sel.length ? '' : 'disabled'} style="${btn('border:none;background:var(--success);color:#fff;' + (sel.length ? '' : 'opacity:.45;'))}">Add ${sel.length} row${sel.length === 1 ? '' : 's'} to my portfolio</button><button onclick="pfImpOpen()" style="${btn('border:1px solid var(--border);background:var(--surface);color:var(--text);')}">Choose another file</button></div></div>`;
}

// Builds the transactions for the selected rows, checks they replay cleanly together with
// the existing history, and only then writes.
function pfImpBuildTx(st) {
  const sel = st.rows.filter(r => r.include && r.ok), out = [];
  const tsOf = (d, k) => Date.parse(d + 'T12:00:00Z') + k;
  let k = 1;
  sel.forEach(r => {
    const base = { id: pfNewTxId(), type: r.type, date: r.date, ts: tsOf(r.date, k++) };
    if (r.type === 'deposit' || r.type === 'withdraw') out.push({ ...base, amount: r.amount });
    else if (r.type === 'dividend') out.push({ ...base, ticker: r.ticker, qty: r.qty, dps: +(r.amount / r.qty).toFixed(6), taxPct: 0 });
    else out.push({ ...base, ticker: r.ticker, qty: r.qty, price: r.price });
  });
  const cost = out.filter(t => t.type === 'buy' || t.type === 'right').reduce((s, t) => s + t.qty * t.price, 0);
  const cash = st.mode === 'holdings' ? (pfImpNum(st.cash) || 0) : 0;
  const opening = (st.addDeposit ? cost : 0) + cash;
  if (opening > 0 && out.length) {
    const first = out.reduce((m, t) => Math.min(m, t.ts), Infinity), d = new Date(first).toISOString().slice(0, 10);
    out.unshift({ id: pfNewTxId(), type: 'deposit', amount: Math.round(opening * 100) / 100, date: d, ts: first - 1000 });
  }
  return out;
}
async function pfImpConfirm() {
  const st = pfImportState; if (!st || st.stage !== 'review') return;
  const newTx = pfImpBuildTx(st);
  if (!newTx.length) return;
  const check = pfTryReplay([...pfTransactions, ...newTx]);
  if (!check.ok) { st.error = 'Not added — ' + check.error; renderPfImportForm(); return; }
  pfTransactions = [...pfTransactions, ...newTx];
  pfRecomputeFromTransactions();
  pfImportState = null;
  const ok = await pfSave();
  buildPortfolioTab();
  if (ok !== false) showToast(`✅ Added ${newTx.length} transaction${newTx.length === 1 ? '' : 's'} from the statement.`);
}

// ----- Portfolio table sorting -----
// Click a column header to sort (click again to reverse). One independent sort
// state per table; with no column chosen each table keeps its natural order.
const pfSorts = {
  open:   { key: null, dir: 'desc' },
  closed: { key: null, dir: 'desc' },
  tx:     { key: null, dir: 'desc' },
  divt:   { key: null, dir: 'desc' },   // dividends: by-ticker table
  divh:   { key: null, dir: 'desc' },   // dividends: every-payment table
};
const PF_TEXT_COLS = new Set(['ticker', 'sector', 'signal', 'type', 'date', 'buyDate', 'sellDate']); // first click = A→Z / oldest first

function pfSortBy(tbl, key) {
  const st = pfSorts[tbl];
  if (!st) return;
  if (st.key === key) st.dir = st.dir === 'asc' ? 'desc' : 'asc';
  else { st.key = key; st.dir = PF_TEXT_COLS.has(key) ? 'asc' : 'desc'; }
  buildPortfolioTab();
}
function pfTh(tbl, key, label) {
  const st = pfSorts[tbl];
  const cls = st.key === key ? (st.dir === 'asc' ? ' class="sort-asc"' : ' class="sort-desc"') : '';
  return `<th${cls} onclick="pfSortBy('${tbl}','${key}')" style="cursor:pointer;user-select:none;">${label}</th>`;
}
// Empty values always sink to the bottom, whichever direction is chosen.
function pfCompare(a, b, dir) {
  const an = a == null || (typeof a === 'number' && isNaN(a));
  const bn = b == null || (typeof b === 'number' && isNaN(b));
  if (an && bn) return 0;
  if (an) return 1;
  if (bn) return -1;
  const c = (typeof a === 'string' || typeof b === 'string')
    ? String(a).localeCompare(String(b), undefined, { sensitivity: 'base' })
    : a - b;
  return dir === 'asc' ? c : -c;
}
function pfSortRows(list, tbl, getters) {
  const st = pfSorts[tbl];
  const g = st && st.key && getters[st.key];
  return g ? list.slice().sort((x, y) => pfCompare(g(x), g(y), st.dir)) : list;
}
function pfTxAmount(t) {
  return (t.type === 'deposit' || t.type === 'withdraw') ? t.amount : t.type === 'dividend' ? pfDividendNet(t) : (t.qty * t.price);
}

// Same ticker badges the Screener shows (KMI member, N, T, 💧 liquid, V, and the
// relative-performance arrow) — looked up from the ticker's SourceData row.
function pfTickerBadges(ticker) {
  const row = findCompanyRow(ticker);
  return row ? tickerBadges(row) : '';
}

// ----- Portfolio sub-tabs (Positions / Closed Positions / Transactions / Dividends) -----
function pfSubTabBtnCss(active) {
  return `padding:10px 14px;border:none;background:none;cursor:pointer;white-space:nowrap;font-size:13px;font-weight:600;margin-bottom:-1px;border-bottom:2px solid ${active ? 'var(--accent)' : 'transparent'};color:${active ? 'var(--accent)' : 'var(--text2)'};`;
}
function pfSubTabBarHtml(counts) {
  const tabs = [['positions','Positions'], ['closed','Closed Positions'], ['tx','Transactions'], ['div','Dividends']];
  return `<div id="pfSubTabs" style="display:flex;gap:4px;overflow-x:auto;-webkit-overflow-scrolling:touch;border-bottom:1px solid var(--border);margin:18px 0 16px;">${
    tabs.map(([k, label]) => `<button data-pftab="${k}" onclick="pfSetSubTab('${k}')" style="${pfSubTabBtnCss(pfSubTab === k)}">${label}<span style="opacity:.65;font-weight:500;margin-left:5px;font-size:11px;">${counts[k]}</span></button>`).join('')
  }</div>`;
}
// Swaps only the panel below the tab bar — the entry forms above are left
// untouched, so half-typed dividend/right/sell forms survive switching tabs.
function pfSetSubTab(tab) {
  pfSubTab = tab;
  const body = document.getElementById('pfPanelBody');
  if (body && _pfPanels[tab] != null) body.innerHTML = _pfPanels[tab];
  document.querySelectorAll('#pfSubTabs [data-pftab]').forEach(b => { b.style.cssText = pfSubTabBtnCss(b.dataset.pftab === tab); });
  if (tab === 'positions') buildPortfolioAllocationChart(_pfLastRows, _pfLastHoldingsValue, pfCash, pfAllocationBasis);
  else if (charts['portfolioSector']) { charts['portfolioSector'].destroy(); delete charts['portfolioSector']; }
}

function buildPortfolioTab() {
  const wrap = document.getElementById('portfolioContent');
  if (!wrap) return;

  const toN = v => { const n = parseFloat(v); return isNaN(n) ? null : n; };
  const fmtPct = v => v == null ? '—' : (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
  const fmtPKR   = v => v == null ? '—' : v.toLocaleString('en-US', {minimumFractionDigits:0, maximumFractionDigits:0});
  const fmtPrice = v => v == null ? '—' : v.toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
  const fmtQty = v => v == null ? '—' : v.toLocaleString('en-US');
  const clr = v => v == null ? 'var(--text2)' : v > 0 ? 'var(--success)' : v < 0 ? 'var(--danger)' : 'var(--text2)';

  const rows = pfOpen.map(h => {
    const row = findCompanyRow(h.ticker);
    const price = row ? toN(dget(row,'Price')) : null;
    const dayChangeAbs = row ? toN(dget(row,'Day Change')) : null;
    const sector = row ? row.Sector : '—';
    const score = row ? toN(row['total improvement']) : null;
    const signalStatus = row ? dget(row,'Signal Status') : null;
    const marketValue = price != null ? price * h.qty : null;
    const costBasis = h.avgPrice * h.qty;
    const pnl = marketValue != null ? marketValue - costBasis : null;
    const pnlPct = (marketValue != null && costBasis) ? (pnl / costBasis) * 100 : null;
    // Day P&L needs to treat shares differently depending on when they were
    // bought, or it either overstates or understates today's real gain:
    //  - Shares already held at yesterday's close experienced the full
    //    "Day Change" move (current price − previous close), so that figure
    //    applies to them directly.
    //  - Shares bought TODAY (a fresh position, or averaging more into an
    //    existing one) never existed at yesterday's close — they only
    //    existed from their own buy price onward, so their day gain is
    //    (current price − their own buy price), not the market's Day Change.
    // pfLots[ticker] holds the FIFO lots still open, each tagged with its
    // buy date, which is exactly what's needed to split the current
    // quantity into "bought today" vs "held from before" and price each
    // portion correctly.
    const todayStr = DATA_AS_OF_DATE || new Date().toISOString().slice(0,10);
    const lots = pfLots[h.ticker] || [];
    const lotsToday = lots.filter(l => l.date === todayStr);
    const qtyToday = lotsToday.reduce((s,l) => s + l.qty, 0);
    const costToday = lotsToday.reduce((s,l) => s + l.qty * l.price, 0);
    const qtyBefore = h.qty - qtyToday;
    const previousClose = (price != null && dayChangeAbs != null) ? price - dayChangeAbs : null;

    let dayPnlPKR = null, dayPnlPct = null;
    if (price != null) {
      const gainBefore = (qtyBefore > 0 && dayChangeAbs != null) ? dayChangeAbs * qtyBefore : (qtyBefore > 0 ? null : 0);
      const gainToday  = qtyToday > 0 ? (price * qtyToday - costToday) : 0;
      dayPnlPKR = (gainBefore == null) ? null : gainBefore + gainToday;
      // Baseline for the % figure: yesterday's close value for the
      // "held before" portion, plus what was actually paid for today's
      // portion — i.e. the position's value at the start of today.
      const baseline = (qtyBefore > 0 && previousClose != null ? previousClose * qtyBefore : 0) + costToday;
      dayPnlPct = (dayPnlPKR != null && baseline > 0) ? (dayPnlPKR / baseline) * 100 : null;
    }
    return { ...h, row, price, sector, score, signalStatus, marketValue, costBasis, pnl, pnlPct, dayPnlPKR, dayPnlPct };
  });

  const holdingsValue = rows.reduce((s,r) => s + (r.marketValue||0), 0);
  const totalCost      = rows.reduce((s,r) => s + (r.costBasis||0), 0);
  const unrealizedPnl   = holdingsValue - totalCost;
  const unrealizedPnlPct = totalCost ? (unrealizedPnl/totalCost)*100 : null;
  const totalDayPnl    = rows.reduce((s,r) => s + (r.dayPnlPKR||0), 0);
  const netWorth        = pfCash + holdingsValue;
  const realizedPnl     = pfClosed.reduce((s,c) => s + (c.realizedPnl||0), 0);
  const divEntries      = Object.values(pfDividends);
  const divTotal        = divEntries.reduce((s,d) => s + d.net, 0);
  const divTax          = divEntries.reduce((s,d) => s + d.tax, 0);
  const divCount        = divEntries.reduce((s,d) => s + d.count, 0);
  // Today's % uses the implied start-of-day value (today's move backed out),
  // same convention as a per-stock Day Change % relative to its previous close.
  const startOfDayValue = holdingsValue - totalDayPnl;
  const totalDayPnlPct  = startOfDayValue ? (totalDayPnl/startOfDayValue)*100 : null;
  const cashWeightPct   = netWorth ? (pfCash/netWorth)*100 : null;

  const summaryHtml = `
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;">
      <div style="flex:1;min-width:150px;background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:14px;">
        <div style="font-size:11px;color:var(--text2);margin-bottom:4px;">Net Worth</div>
        <div style="font-size:18px;font-weight:700;">${pfM(fmtPKR(netWorth))}</div>
      </div>
      <div style="flex:1;min-width:150px;background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:14px;${pfCash<0?`border-left:4px solid var(--danger);`:''}">
        <div style="font-size:11px;color:var(--text2);margin-bottom:4px;display:flex;justify-content:space-between;align-items:center;">Cash <button onclick="pfToggleCashForm()" style="background:none;border:none;color:var(--accent);cursor:pointer;font-size:11px;font-weight:600;padding:0;">Manage</button></div>
        <div style="font-size:18px;font-weight:700;color:${pfCash<0?'var(--danger)':'var(--text)'};">${pfM(fmtPKR(pfCash))}</div>
        <div style="font-size:11px;color:var(--text2);margin-top:2px;">${cashWeightPct != null ? fmtPct(cashWeightPct).replace('+','') + ' of portfolio' : '—'}</div>
      </div>
      <div style="flex:1;min-width:150px;background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:14px;">
        <div style="font-size:11px;color:var(--text2);margin-bottom:4px;">Stock Value</div>
        <div style="font-size:18px;font-weight:700;">${pfM(fmtPKR(holdingsValue))}</div>
        <div style="font-size:11px;color:var(--text2);margin-top:2px;">${netWorth ? fmtPct((holdingsValue/netWorth)*100).replace('+','') + ' of portfolio' : '—'}</div>
      </div>
      <div style="flex:1;min-width:150px;background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:14px;border-left:4px solid ${clr(realizedPnl)};">
        <div style="font-size:11px;color:var(--text2);margin-bottom:4px;">Realized P&amp;L</div>
        <div style="font-size:18px;font-weight:700;color:${clr(realizedPnl)};">${pfM(fmtPKR(realizedPnl))}</div>
      </div>
      <div style="flex:1;min-width:150px;background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:14px;border-left:4px solid ${divTotal>0?'var(--success)':'var(--border)'};">
        <div style="font-size:11px;color:var(--text2);margin-bottom:4px;">Dividends Received</div>
        <div style="font-size:18px;font-weight:700;color:${divTotal>0?'var(--success)':'var(--text)'};">${pfM(fmtPKR(divTotal))}</div>
        <div style="font-size:11px;color:var(--text2);margin-top:2px;">${divCount ? `${divCount} payment${divCount===1?'':'s'} · after ${pfM(fmtPKR(divTax))} tax` : 'none recorded yet'}</div>
      </div>
      <div style="flex:1;min-width:150px;background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:14px;border-left:4px solid ${clr(unrealizedPnl)};">
        <div style="font-size:11px;color:var(--text2);margin-bottom:4px;">Unrealized P&amp;L</div>
        <div style="font-size:18px;font-weight:700;color:${clr(unrealizedPnl)};">${pfAmtPct(fmtPKR(unrealizedPnl), fmtPct(unrealizedPnlPct))}</div>
      </div>
      <div style="flex:1;min-width:150px;background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:14px;border-left:4px solid ${clr(totalDayPnl)};">
        <div style="font-size:11px;color:var(--text2);margin-bottom:4px;">Today's Change</div>
        <div style="font-size:18px;font-weight:700;color:${clr(totalDayPnl)};">${pfAmtPct(fmtPKR(totalDayPnl), fmtPct(totalDayPnlPct))}</div>
      </div>
    </div>`;

  const openRowsSorted = pfSortRows(rows, 'open', {
    ticker: r => r.ticker, sector: r => (r.sector && r.sector !== '—') ? r.sector : null,
    qty: r => r.qty, avgPrice: r => r.avgPrice, price: r => r.price,
    marketValue: r => r.marketValue, pnl: r => r.pnl, pnlPct: r => r.pnlPct,
    dayPnl: r => r.dayPnlPKR, dayPnlPct: r => r.dayPnlPct, weight: r => r.marketValue,
    score: r => r.score, fv: r => r.row ? toNum(dget(r.row, 'Fair Value')) : null,
    signal: r => { const l = sigStatusLabel(r.signalStatus); return l == null ? null : String(l); },
  });
  const openTableHtml = rows.length === 0 ? `<div style="text-align:center;padding:40px;color:var(--text2);font-size:13px;">No open positions — search a ticker above to buy your first position.</div>` : `
    <div class="scroll-table">
      <table class="data-table" id="pfOpenTable">
        <thead><tr>
          ${pfTh('open','ticker','Ticker')}${pfTh('open','sector','Sector')}${pfTh('open','qty','Qty')}${pfTh('open','avgPrice','Avg Price')}${pfTh('open','price','Current Price')}
          ${pfTh('open','marketValue','Market Value')}${pfTh('open','pnl','P&amp;L')}${pfTh('open','pnlPct','P&amp;L %')}${pfTh('open','dayPnl','Day P&amp;L')}${pfTh('open','dayPnlPct','Day P&amp;L %')}${pfTh('open','weight','Weight')}${pfTh('open','score','Fin. Score')}${pfTh('open','fv','Fair Value')}${pfTh('open','signal','Signal')}<th></th>
        </tr></thead>
        <tbody>
          ${openRowsSorted.map(r => `
            <tr>
              <td class="ticker-link" onclick="switchTab('company');pickTicker('${r.ticker}')">${r.ticker}${r.row ? tickerBadges(r.row) : ''}</td>
              <td>${r.sector || '—'}</td>
              <td class="mono">${pfM(fmtQty(r.qty))}</td>
              <td class="mono">${fmtPrice(r.avgPrice)}</td>
              <td class="mono">${r.price != null ? fmtPrice(r.price) : '—'}</td>
              <td class="mono">${r.marketValue != null ? pfM(fmtPKR(r.marketValue)) : '—'}</td>
              <td class="mono" style="color:${clr(r.pnl)}">${r.pnl != null ? pfM(fmtPKR(r.pnl)) : '—'}</td>
              <td class="mono" style="color:${clr(r.pnl)}">${fmtPct(r.pnlPct)}</td>
              <td class="mono" style="color:${clr(r.dayPnlPKR)}">${r.dayPnlPKR != null ? pfM(fmtPKR(r.dayPnlPKR)) : '—'}</td>
              <td class="mono" style="color:${clr(r.dayPnlPct)}">${fmtPct(r.dayPnlPct)}</td>
              <td class="mono">${netWorth ? ((r.marketValue/netWorth)*100).toFixed(1)+'%' : '—'}</td>
              <td class="mono"><span class="pill ${r.score>=80?'pill-good':r.score>=50?'pill-neutral':'pill-bad'}">${r.score != null ? r.score.toFixed(0) : '—'}</span>${r.row ? scoreDeltaChip(r.row) : ''}</td>
              <td class="mono">${(()=>{const n=r.row?toNum(dget(r.row,'Fair Value')):null;return n!=null?n.toFixed(2):'—';})()}${r.row ? fairValueChip(r.row) : ''}</td>
              <td class="mono sig-status-cell" style="white-space:nowrap;">${(()=>{const raw=r.signalStatus;const s=sigStatusLabel(raw);if(s==null)return '—';const pc=sigStatusPillClass(raw);return `<span class="pill ${pc}" title="${s}" style="font-size:10px;padding:2px 7px;text-transform:none;"><span class="sig-full">${s}</span><span class="sig-short">${sigStatusShortLabel(raw)}</span></span>`;})()}</td>
              <td style="white-space:nowrap;">
                <button onclick="pfOpenDividendForm('${r.ticker}')" title="Record a dividend received" style="background:none;border:none;cursor:pointer;color:var(--success);padding:4px;font-size:11px;font-weight:700;">DIV</button>
                <button onclick="pfOpenRightForm('${r.ticker}')" title="Subscribe to right shares" style="background:none;border:none;cursor:pointer;color:var(--accent);padding:4px;font-size:11px;font-weight:700;">RIGHT</button>
                <button onclick="pfSellHolding('${r.ticker}')" title="Sell" style="background:none;border:none;cursor:pointer;color:var(--danger);padding:4px;font-size:11px;font-weight:700;">SELL</button>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;

  const closedSorted = [...pfClosed, ...pfLegacyClosed].sort((a,b) => new Date(b.sellDate||0) - new Date(a.sellDate||0));
  const closedRowsSorted = pfSortRows(closedSorted, 'closed', {
    ticker: c => c.ticker, qty: c => c.qty, buy: c => c.avgPrice, sell: c => c.sellPrice,
    buyDate: c => c.buyDate || null, sellDate: c => c.sellDate || null,
    pnl: c => c.realizedPnl, pnlPct: c => c.realizedPnlPct,
  });
  const closedTableHtml = closedSorted.length === 0 ? `<div style="text-align:center;padding:24px;color:var(--text2);font-size:13px;">No closed positions yet — sold trades will show up here with their realized P&amp;L.</div>` : `
    <div class="scroll-table">
      <table class="data-table" id="pfClosedTable">
        <thead><tr>
          ${pfTh('closed','ticker','Ticker')}${pfTh('closed','qty','Qty')}${pfTh('closed','buy','Buy Price')}${pfTh('closed','sell','Sell Price')}${pfTh('closed','buyDate','Buy Date')}${pfTh('closed','sellDate','Sell Date')}${pfTh('closed','pnl','Realized P&amp;L')}${pfTh('closed','pnlPct','Realized P&amp;L %')}
        </tr></thead>
        <tbody>
          ${closedRowsSorted.map((c) => `
            <tr>
              <td class="ticker-link" onclick="switchTab('company');pickTicker('${c.ticker}')">${c.ticker}${pfTickerBadges(c.ticker)}</td>
              <td class="mono">${pfM(fmtQty(c.qty))}</td>
              <td class="mono">${fmtPrice(c.avgPrice)}</td>
              <td class="mono">${fmtPrice(c.sellPrice)}</td>
              <td class="mono">${c.buyDate || '—'}</td>
              <td class="mono">${c.sellDate || '—'}</td>
              <td class="mono" style="color:${clr(c.realizedPnl)}">${pfM(fmtPKR(c.realizedPnl))}</td>
              <td class="mono" style="color:${clr(c.realizedPnl)}">${fmtPct(c.realizedPnlPct)}</td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;

  const txSortedBase = [...pfTransactions].sort((a,b) => b.ts - a.ts);
  const txSorted = pfSortRows(txSortedBase, 'tx', {
    type: t => t.type, ticker: t => t.ticker || null, qty: t => t.qty,
    price: t => t.type === 'dividend' ? t.dps : t.price, amount: t => pfTxAmount(t),
    date: t => t.date || null, pnl: t => t.type === 'sell' ? pfRealizedPnlByTxId.get(t.id) : null,
  });
  const TX_BADGE = {
    buy:      { label: 'BUY',      color: 'var(--accent)' },
    sell:     { label: 'SELL',     color: 'var(--danger)' },
    deposit:  { label: 'DEPOSIT',  color: 'var(--success)' },
    withdraw: { label: 'WITHDRAW', color: 'var(--text2)' },
    dividend: { label: 'DIVIDEND', color: '#0d9488' },
    right:    { label: 'RIGHT',    color: '#7c5cff' },
  };
  const txHistoryHtml = txSorted.length === 0 ? `<div style="text-align:center;padding:24px;color:var(--text2);font-size:13px;">No transactions logged yet — buys, sells, dividends, right shares, deposits and withdrawals will show up here as you make them.</div>` : `
    <div class="scroll-table">
      <table class="data-table" id="pfTxTable">
        <thead><tr>
          ${pfTh('tx','type','Type')}${pfTh('tx','ticker','Ticker')}${pfTh('tx','qty','Qty')}${pfTh('tx','price','Price')}${pfTh('tx','amount','Amount')}${pfTh('tx','date','Date')}${pfTh('tx','pnl','Realized P&amp;L')}<th></th>
        </tr></thead>
        <tbody>
          ${txSorted.map(t => {
            const badge = TX_BADGE[t.type] || { label: t.type, color: 'var(--text2)' };
            const isDivTx = t.type === 'dividend';
            const amount = t.type === 'deposit' || t.type === 'withdraw' ? t.amount : isDivTx ? pfDividendNet(t) : (t.qty * t.price);
            const unitPx = isDivTx ? t.dps : t.price;
            const amtTitle = isDivTx ? `Gross ${pfFmt2(pfDividendGross(t))} − ${t.taxPct || 0}% tax` : '';
            const pnl = t.type === 'sell' ? pfRealizedPnlByTxId.get(t.id) : null;
            return `
            <tr>
              <td><span style="font-size:10px;font-weight:700;padding:3px 7px;border-radius:6px;background:${badge.color};color:#fff;">${badge.label}</span></td>
              <td>${t.ticker ? `<span class="ticker-link" onclick="switchTab('company');pickTicker('${t.ticker}')">${t.ticker}</span>${pfTickerBadges(t.ticker)}` : '—'}</td>
              <td class="mono">${t.qty != null ? pfM(fmtQty(t.qty)) : '—'}</td>
              <td class="mono">${unitPx != null ? fmtPrice(unitPx) : '—'}</td>
              <td class="mono" title="${pfHideAmounts ? '' : amtTitle}">${pfM(fmtPKR(amount))}</td>
              <td class="mono">${t.date || '—'}</td>
              <td class="mono" style="color:${pnl!=null?clr(pnl):'var(--text2)'}">${pnl != null ? pfM(fmtPKR(pnl)) : '—'}</td>
              <td style="white-space:nowrap;">
                <button onclick="pfEditTransaction('${t.id}')" title="Edit" style="background:none;border:none;cursor:pointer;color:var(--text2);padding:4px;">✎</button>
                <button onclick="pfDeleteTransaction('${t.id}')" title="Delete" style="background:none;border:none;cursor:pointer;color:var(--text2);padding:4px;">✕</button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;

  const modeNote = pfMode === 'firestore'
    ? `<div style="font-size:11px;color:var(--text2);margin-bottom:12px;">✓ Signed in — synced to your account</div>`
    : `<div style="font-size:11px;color:var(--text2);margin-bottom:12px;">Stored locally on this device. Sign in to sync across devices.</div>`;

  // ----- Dividend history (sub-tab) -----
  const divTxs = pfTransactions.filter(t => t.type === 'dividend')
    .sort((a,b) => String(b.date || '').localeCompare(String(a.date || '')) || (b.ts - a.ts));
  const divGross = divEntries.reduce((sum, d) => sum + d.gross, 0);
  const divByTicker = Object.entries(pfDividends).sort((a,b) => b[1].net - a[1].net);
  const divByTickerSorted = pfSortRows(divByTicker, 'divt', {
    ticker: e => e[0], count: e => e[1].count, gross: e => e[1].gross, tax: e => e[1].tax, net: e => e[1].net,
  });
  const divTxsSorted = pfSortRows(divTxs, 'divh', {
    date: t => t.date || null, ticker: t => t.ticker, qty: t => t.qty, dps: t => t.dps,
    gross: t => pfDividendGross(t), tax: t => pfDividendGross(t) - pfDividendNet(t), net: t => pfDividendNet(t),
  });
  const statCard = (label, value, color) => `<div style="flex:1;min-width:130px;background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:12px 14px;"><div style="font-size:11px;color:var(--text2);margin-bottom:4px;">${label}</div><div style="font-size:16px;font-weight:700;color:${color || 'var(--text)'};">${value}</div></div>`;
  const dividendBody = divTxs.length === 0
    ? `<div style="text-align:center;padding:24px;color:var(--text2);font-size:13px;">No dividends recorded yet — use <b>+ Dividend Received</b> to log one, and it will be listed here and credited to your cash.</div>`
    : `
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;">
        ${statCard('Net Received', pfM(pfFmt2(divTotal)), 'var(--success)')}
        ${statCard('Gross Dividends', pfM(pfFmt2(divGross)))}
        ${statCard('Tax Withheld', pfM(pfFmt2(divTax)))}
        ${statCard('Payments', divCount)}
      </div>
      <div style="font-size:12px;font-weight:700;color:var(--text2);margin:0 0 6px;">By ticker</div>
      <div class="scroll-table" style="margin-bottom:18px;">
        <table class="data-table">
          <thead><tr>${pfTh('divt','ticker','Ticker')}${pfTh('divt','count','Payments')}${pfTh('divt','gross','Gross')}${pfTh('divt','tax','Tax')}${pfTh('divt','net','Net Received')}</tr></thead>
          <tbody>
            ${divByTickerSorted.map(([tk, d]) => `
              <tr>
                <td class="ticker-link" onclick="switchTab('company');pickTicker('${tk}')">${tk}${pfTickerBadges(tk)}</td>
                <td class="mono">${d.count}</td>
                <td class="mono">${pfM(pfFmt2(d.gross))}</td>
                <td class="mono">${pfM(pfFmt2(d.tax))}</td>
                <td class="mono" style="color:var(--success);">${pfM(pfFmt2(d.net))}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div style="font-size:12px;font-weight:700;color:var(--text2);margin:0 0 6px;">Every payment</div>
      <div class="scroll-table">
        <table class="data-table" id="pfDivTable">
          <thead><tr>${pfTh('divh','date','Date')}${pfTh('divh','ticker','Ticker')}${pfTh('divh','qty','Shares')}${pfTh('divh','dps','Dividend / Share')}${pfTh('divh','gross','Gross')}${pfTh('divh','tax','Tax')}${pfTh('divh','net','Net Received')}<th></th></tr></thead>
          <tbody>
            ${divTxsSorted.map(t => {
              const gross = pfDividendGross(t), net = pfDividendNet(t);
              return `
              <tr>
                <td class="mono">${t.date || '—'}</td>
                <td class="ticker-link" onclick="switchTab('company');pickTicker('${t.ticker}')">${t.ticker}${pfTickerBadges(t.ticker)}</td>
                <td class="mono">${pfM(fmtQty(t.qty))}</td>
                <td class="mono">${fmtPrice(t.dps)}</td>
                <td class="mono">${pfM(pfFmt2(gross))}</td>
                <td class="mono">${pfM(pfFmt2(gross - net))} <span style="color:var(--text2);font-size:11px;">(${t.taxPct || 0}%)</span></td>
                <td class="mono" style="color:var(--success);">${pfM(pfFmt2(net))}</td>
                <td style="white-space:nowrap;">
                  <button onclick="pfEditTransaction('${t.id}')" title="Edit" style="background:none;border:none;cursor:pointer;color:var(--text2);padding:4px;">✎</button>
                  <button onclick="pfDeleteTransaction('${t.id}')" title="Delete" style="background:none;border:none;cursor:pointer;color:var(--text2);padding:4px;">✕</button>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  const dividendPanelHtml = `
    <div class="home-section">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <div class="home-section-label" style="margin-bottom:0;">Dividend History<span class="home-section-sub">— cash dividends received, net of tax</span></div>
        <button onclick="pfOpenDividendForm()" style="padding:7px 14px;border:1px solid var(--success);border-radius:8px;background:var(--surface);color:var(--success);font-size:12px;font-weight:600;cursor:pointer;">+ Dividend Received</button>
      </div>
      ${dividendBody}
    </div>`;

  const closedRealized = closedSorted.reduce((sum, c) => sum + (c.realizedPnl || 0), 0);
  const closedTotalsHtml = closedSorted.length === 0 ? '' : `<div style="font-size:12px;color:var(--text2);margin:0 0 10px;">${closedSorted.length} closed trade${closedSorted.length === 1 ? '' : 's'} · Total realized P&amp;L <b style="color:${clr(closedRealized)};">${pfM(fmtPKR(closedRealized))}</b></div>`;

  _pfPanels = {
    positions: `
    <div class="home-section">
      <div class="home-section-label">Open Positions<span class="home-section-sub">— current holdings, market value, and unrealized P&amp;L</span></div>
      ${openTableHtml}
    </div>
    <div class="home-section-divider"></div>
    <div class="home-section">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <div class="home-section-label" style="margin-bottom:0;">Portfolio Allocation<span class="home-section-sub">— weight by ticker</span></div>
        <div style="display:flex;border:1px solid var(--border);border-radius:8px;overflow:hidden;">
          <button onclick="pfSetAllocationBasis('value')" style="padding:6px 12px;border:none;cursor:pointer;font-size:11px;font-weight:600;background:${pfAllocationBasis==='value'?'var(--accent)':'var(--surface)'};color:${pfAllocationBasis==='value'?'#fff':'var(--text2)'};">Latest Value</button>
          <button onclick="pfSetAllocationBasis('cost')" style="padding:6px 12px;border:none;cursor:pointer;font-size:11px;font-weight:600;background:${pfAllocationBasis==='cost'?'var(--accent)':'var(--surface)'};color:${pfAllocationBasis==='cost'?'#fff':'var(--text2)'};">Cost Basis</button>
        </div>
      </div>
      <div class="chart-wrap pf-alloc-chart"><canvas id="chartPortfolioSector"></canvas></div>
    </div>
    `,
    closed: `
    <div class="home-section">
      <div class="home-section-label">Closed Positions<span class="home-section-sub">— sold trades and realized P&amp;L</span></div>
      ${closedTotalsHtml}
      ${closedTableHtml}
    </div>
    `,
    tx: `
    <div class="home-section">
      <div class="home-section-label">Transaction History<span class="home-section-sub">— every buy, sell, dividend, right issue, deposit, and withdrawal, FIFO cost basis</span></div>
      ${txHistoryHtml}
    </div>
    `,
    div: dividendPanelHtml,
  };
  const pfSubCounts = { positions: pfOpen.length, closed: closedSorted.length, tx: pfTransactions.length, div: divTxs.length };

  wrap.innerHTML = `
    <div id="pfTickerSelector" style="position:relative;max-width:420px;margin-bottom:4px;">
      <input type="text" class="ticker-search" id="pfTickerSearch" placeholder="Search ticker or company name to buy…" autocomplete="off" oninput="pfOnSearchInput()" onkeydown="pfOnSearchKey(event)" onfocus="pfOpenAC()">
      <div class="ticker-autocomplete" id="pfAcList"></div>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 4px;">
      <button onclick="pfOpenDividendForm()" style="padding:7px 14px;border:1px solid var(--success);border-radius:8px;background:var(--surface);color:var(--success);font-size:12px;font-weight:600;cursor:pointer;">+ Dividend Received</button>
      <button onclick="pfOpenRightForm()" style="padding:7px 14px;border:1px solid var(--accent);border-radius:8px;background:var(--surface);color:var(--accent);font-size:12px;font-weight:600;cursor:pointer;">+ Right Shares</button>
      <button onclick="pfToggleAmounts()" title="${pfHideAmounts ? 'Amounts and share counts are hidden — tap to show them' : 'Tap to hide amounts and share counts'}" style="margin-left:auto;padding:7px 14px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);font-size:12px;font-weight:600;cursor:pointer;">${pfHideAmounts ? '👁 Show amounts &amp; shares' : '🙈 Hide amounts &amp; shares'}</button>
      <button onclick="pfImpOpen()" title="Import holdings or transactions from a broker statement (CSV or Excel)" style="padding:7px 14px;border:1px solid var(--accent);border-radius:8px;background:var(--surface);color:var(--accent);font-size:12px;font-weight:600;cursor:pointer;">⬆ Import statement</button>
      <button onclick="pfExportBackup()" title="Download a copy of your portfolio as a file" style="padding:7px 14px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text2);font-size:12px;font-weight:600;cursor:pointer;">💾 Backup</button>
    </div>
    <div id="pfPendingForm"></div>
    <div id="pfDivForm"></div>
    <div id="pfRightForm"></div>
    <div id="pfImportForm"></div>
    <div id="pfSellForm"></div>
    <div id="pfCashForm"></div>
    ${modeNote}
    ${summaryHtml}
    ${pfSubTabBarHtml(pfSubCounts)}
    <div id="pfTxEditForm"></div>
    <div id="pfPanelBody">${_pfPanels[pfSubTab] || _pfPanels.positions}</div>
  `;

  renderPfPendingForm();
  if (pfPendingSellTicker) { const h = pfOpen.find(x=>x.ticker===pfPendingSellTicker); if (h) renderPfSellForm(h); else pfPendingSellTicker = null; }
  renderPfCashForm();
  renderPfDividendForm();
  renderPfRightForm();
  renderPfImportForm();
  renderPfTxEditForm();
  _pfLastRows = rows;
  _pfLastHoldingsValue = holdingsValue;
  buildPortfolioAllocationChart(rows, holdingsValue, pfCash, pfAllocationBasis);
}

function pfSetAllocationBasis(basis) {
  pfAllocationBasis = basis;
  // Re-render just the toggle buttons + chart, not the whole tab, so this feels instant
  const wrap = document.getElementById('portfolioContent');
  if (wrap) {
    const btnValue = wrap.querySelector('button[onclick="pfSetAllocationBasis(\'value\')"]');
    const btnCost = wrap.querySelector('button[onclick="pfSetAllocationBasis(\'cost\')"]');
    if (btnValue && btnCost) {
      btnValue.style.background = basis === 'value' ? 'var(--accent)' : 'var(--surface)';
      btnValue.style.color = basis === 'value' ? '#fff' : 'var(--text2)';
      btnCost.style.background = basis === 'cost' ? 'var(--accent)' : 'var(--surface)';
      btnCost.style.color = basis === 'cost' ? '#fff' : 'var(--text2)';
    }
  }
  buildPortfolioAllocationChart(_pfLastRows, _pfLastHoldingsValue, pfCash, pfAllocationBasis);
}

// Draws "{count} STOCKS" in the empty center of the doughnut — a small,
// self-contained plugin passed only to this chart instance (not globally
// registered), so it can never affect any other chart.
function pfCenterTextPlugin(count) {
  return {
    id: 'pfCenterText',
    afterDatasetsDraw(chart) {
      const { ctx, chartArea: { left, right, top, bottom } } = chart;
      const cx = (left + right) / 2;
      const cy = (top + bottom) / 2;
      // Scale relative to the actual rendered chart area rather than a fixed
      // pixel size, so this stays proportionate whether the chart renders at
      // mobile height (~240px) or desktop height (~300px).
      const size = Math.min(right - left, bottom - top);
      const bigFont = Math.max(16, Math.min(26, size * 0.16));
      const subFont = Math.max(8, Math.min(11, size * 0.065));
      const textColor = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#000';
      const text2Color = getComputedStyle(document.documentElement).getPropertyValue('--text2').trim() || '#888';
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = textColor;
      ctx.font = `700 ${bigFont}px ${CHART_FONT}`;
      ctx.fillText(String(count), cx, cy - bigFont * 0.45);
      ctx.fillStyle = text2Color;
      ctx.font = `600 ${subFont}px ${CHART_FONT}`;
      ctx.fillText(count === 1 ? 'STOCK' : 'STOCKS', cx, cy + subFont * 1.1);
      ctx.restore();
    }
  };
}

// Draws the ticker + weight% label next to each donut slice, like the
// built-in chartjs-plugin-datalabels config it replaces — but with actual
// overlap avoidance. datalabels placed every label at the same fixed
// radius, so slices that sit close together in angle (e.g. several small
// positions bunched near the top of the ring) had their labels collide.
// This walks the slices in angular order and, whenever two neighboring
// labels would be closer together than `minGap` radians, pushes the
// second one further out along its own radial line and draws a thin
// "leader line" back to its slice — a standard callout-label treatment.
// Well-spaced/large slices are untouched (no line, same position as before).
function pfCalloutLabelsPlugin(weightPct) {
  return {
    id: 'pfCalloutLabels',
    // afterDatasetsDraw (not afterDraw) is deliberate: Chart.js's built-in
    // tooltip plugin paints the hover popup in its own afterDraw hook, which
    // always runs after afterDatasetsDraw in the chart's draw lifecycle.
    // These labels are drawn every frame regardless of hover state, so if
    // they were also in afterDraw they could end up painted on top of the
    // tooltip (depending on plugin registration order) — making the popup
    // unreadable wherever it happened to land near another slice's label.
    // Drawing here instead means the tooltip is always painted after (and
    // therefore on top of) these labels, guaranteed.
    afterDatasetsDraw(chart) {
      const meta = chart.getDatasetMeta(0);
      const labels = chart.data.labels;
      const colors = chart.data.datasets[0].backgroundColor;
      const th = getChartTheme();
      const ctx = chart.ctx;

      const items = meta.data.map((arc, i) => {
        if (weightPct[i] < 2) return null; // same "too thin to label" threshold as before
        const p = arc.getProps(['x', 'y', 'startAngle', 'endAngle', 'outerRadius'], true);
        let mid = (p.startAngle + p.endAngle) / 2;
        mid = ((mid % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); // normalize to [0, 2π)
        return { i, mid, x: p.x, y: p.y, outerRadius: p.outerRadius };
      }).filter(Boolean).sort((a, b) => a.mid - b.mid);

      if (!items.length) return;

      // The tooltip has no awareness of where our custom labels sit, so it
      // can still land right on/next to a *different* slice's label (e.g.
      // hovering NETSOL popped a tooltip that clipped straight through
      // AKBL's label). Rather than try to reposition the tooltip, just hide
      // any callout whose bounding box would collide with it while it's
      // showing — the tooltip already conveys that slice's info anyway.
      const tt = chart.tooltip;
      const ttRect = (tt && tt.opacity > 0.05 && tt.width && tt.height)
        ? { left: tt.x, top: tt.y, right: tt.x + tt.width, bottom: tt.y + tt.height }
        : null;

      const baseOffset = 18;   // default label distance from the slice edge — every slice gets a visible connector now, not just crowded ones
      const stepOffset = 14;   // extra distance added per collision, fanning crowded labels out further
      const minGap = 0.33;     // ~19° — closer than this counts as "crowded"
      const textGap = 7;       // gap kept between the leader line's tip and where the text starts, so the line never touches a letter

      let lastMid = null, lastRadius = null;
      items.forEach(it => {
        let radius = it.outerRadius + baseOffset;
        if (lastMid != null && (it.mid - lastMid) < minGap) radius = lastRadius + stepOffset;
        it.radius = radius;
        lastMid = it.mid;
        lastRadius = radius;
      });
      // The ring wraps around (0 and 2π are adjacent) — check the last vs first too.
      if (items.length > 1) {
        const first = items[0], last = items[items.length - 1];
        if ((first.mid + Math.PI * 2 - last.mid) < minGap && last.radius <= first.radius) {
          last.radius = first.radius + stepOffset;
        }
      }

      ctx.save();
      ctx.font = `700 9px ${CHART_FONT}`;
      items.forEach(it => {
        const cosA = Math.cos(it.mid), sinA = Math.sin(it.mid);
        const arcX = it.x + it.outerRadius * cosA, arcY = it.y + it.outerRadius * sinA;
        const labelX = it.x + it.radius * cosA, labelY = it.y + it.radius * sinA;
        // Stop the line textGap px short of the label point, along the same
        // radial direction, so there's always a visible gap before the text
        // starts — regardless of how close together labels get.
        const lineEndX = it.x + (it.radius - textGap) * cosA;
        const lineEndY = it.y + (it.radius - textGap) * sinA;

        const align = cosA > 0.15 ? 'left' : cosA < -0.15 ? 'right' : 'center';
        const tx = labelX + (cosA > 0.15 ? 3 : cosA < -0.15 ? -3 : 0);

        // Check this label's own bounding box against the tooltip's before
        // drawing anything for this slice.
        if (ttRect) {
          const w = Math.max(
            ctx.measureText(labels[it.i]).width,
            ctx.measureText(`${weightPct[it.i].toFixed(1)}%`).width
          );
          const boxLeft = align === 'left' ? tx : align === 'right' ? tx - w : tx - w / 2;
          const labelRect = { left: boxLeft - 3, right: boxLeft + w + 3, top: labelY - 12, bottom: labelY + 12 };
          const collides = !(labelRect.right < ttRect.left || labelRect.left > ttRect.right ||
                              labelRect.bottom < ttRect.top || labelRect.top > ttRect.bottom);
          if (collides) return; // skip the dot, line, and text for this slice this frame
        }

        // Small dot at the slice edge, colored to match the slice — makes
        // the connector read as "this line belongs to this slice" at a
        // glance, and looks nicer than a bare line.
        ctx.beginPath();
        ctx.arc(arcX, arcY, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = colors[it.i] || th.tick;
        ctx.fill();

        ctx.save();
        ctx.strokeStyle = th.tick;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(arcX, arcY);
        ctx.lineTo(lineEndX, lineEndY);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = th.tick;
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        ctx.fillText(labels[it.i], tx, labelY - 5);
        ctx.fillText(`${weightPct[it.i].toFixed(1)}%`, tx, labelY + 5);
      });
      ctx.restore();
    }
  };
}

function buildPortfolioAllocationChart(rows, holdingsValue, cash, basis) {
  // Plugin registration happens once in init() — before any chart in the app
  // is built — not here, since this function only runs when the user
  // actually opens the Portfolio tab, which could be well after other charts
  // (Company page, Sector, Home) already exist.
  if (charts['portfolioSector']) { charts['portfolioSector'].destroy(); delete charts['portfolioSector']; }
  const canvas = document.getElementById('chartPortfolioSector');
  if (!canvas) return;

  // "Latest Value" shows how your money is distributed today; "Cost Basis"
  // shows how it was originally allocated when you bought — different totals
  // (unrealized gains/losses shift the value-basis total away from cost), so
  // percentages are computed against whichever total matches the selected basis.
  const valueOf = r => basis === 'cost' ? r.costBasis : r.marketValue;
  const cashSlice = cash > 0 ? cash : 0; // negative cash isn't a meaningful pie slice — omit rather than show a "negative" wedge
  const positionsTotal = rows.reduce((s,r) => s + (valueOf(r) || 0), 0);
  const total = positionsTotal + cashSlice;
  if (!total) { canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height); return; }

  const th = getChartTheme();
  const surfaceColor = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim() || '#0000';
  const CASH_COLOR = '#94a3b8'; // fixed neutral slate, distinct from the ticker palette regardless of how many positions exist
  const palette = ['#6366f1','#22c55e','#f59e0b','#ef4444','#06b6d4','#a855f7','#eab308','#ec4899','#14b8a6','#f97316'];

  const sliceRows = rows
    .map(r => ({ ticker: r.ticker, value: valueOf(r) || 0, pnlPct: r.pnlPct }))
    .filter(s => s.value > 0)
    .sort((a,b) => b.value - a.value);

  const rawLabels = sliceRows.map(s => s.ticker);
  const data = sliceRows.map(s => s.value);
  const backgroundColor = rawLabels.map((_,i) => palette[i % palette.length]);

  if (cashSlice > 0) {
    rawLabels.push('Cash');
    data.push(cashSlice);
    backgroundColor.push(CASH_COLOR);
  }

  const weightPct = data.map(v => (v/total)*100);
  // P&L% per slice (same order as `data`); Cash has none.
  const pnlPctArr = sliceRows.map(s => s.pnlPct);
  if (cashSlice > 0) pnlPctArr.push(null);

  charts['portfolioSector'] = new Chart(canvas.getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: rawLabels,
      datasets: [{
        data,
        backgroundColor,
        borderColor: surfaceColor,
        borderWidth: 3,
        borderRadius: 4,
        hoverOffset: 8,
        hoverBorderWidth: 3,
      }]
    },
    // pfCenterTextPlugin and pfCalloutLabelsPlugin are passed per-instance
    // (not globally registered), so they only ever affect this chart.
    plugins: [pfCenterTextPlugin(rows.length), pfCalloutLabelsPlugin(weightPct)],
    options: {
      responsive: true,
      maintainAspectRatio: false,
      // A thick ring reads much better than a thin one at this size — 70%
      // cutout left a hairline band that was hard to associate with its
      // color/label at a glance. 50% gives a substantially bolder ring
      // while still leaving clear room for the centered stock count.
      cutout: '50%',
      // Shrinking the ring itself (not just adding canvas padding) is what
      // actually fixes label clipping on narrow screens — a fixed pixel
      // padding doesn't scale down with a small mobile canvas, but a radius
      // percentage does, so labels keep proportional room on any screen size.
      radius: '68%',
      layout: { padding: 22 },
      animation: { duration: 400, easing: 'easeOutCubic' },
      plugins: {
        // The built-in legend (a separate list off to the side) is what put
        // tickers "far from the chart" — replaced by pfCalloutLabelsPlugin
        // above, which draws the ticker + weight% directly next to each
        // slice, connected back to it with a small leader line.
        legend: { display: false },
        // Canvas tooltips can only use one colour per line, so this chart uses a
        // small HTML tooltip instead — lets the "(P&L %)" bracket be green/red
        // while the ticker and weight stay in the normal tooltip colour.
        tooltip: {
          enabled: false,
          external: ctx => pfRenderAllocTooltip(ctx, { value: data, weight: weightPct, pnl: pnlPctArr, colors: backgroundColor })
        }
      }
    }
  });
}

// HTML tooltip for the Portfolio allocation donut: "TICKER: value (weight%) (P&L +x.xx%)"
function pfRenderAllocTooltip(context, info) {
  const { chart, tooltip } = context;
  const parent = chart.canvas.parentNode;
  if (!parent) return;
  if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
  let el = parent.querySelector('.pf-alloc-tip');
  if (!el) {
    el = document.createElement('div');
    el.className = 'pf-alloc-tip';
    parent.appendChild(el);
  }
  const dp = tooltip.dataPoints && tooltip.dataPoints[0];
  if (tooltip.opacity === 0 || !dp) { el.style.opacity = 0; return; }

  const th = getChartTheme();
  const css = getComputedStyle(document.documentElement);
  const good = css.getPropertyValue('--success').trim() || '#22c55e';
  const bad  = css.getPropertyValue('--danger').trim()  || '#ef4444';
  const idx = dp.dataIndex;
  const label = chart.data.labels[idx];
  const swatch = (tooltip.labelColors && tooltip.labelColors[0] && tooltip.labelColors[0].backgroundColor) || info.colors[idx];
  const pnl = info.pnl[idx];
  let pnlHtml = '';
  if (pnl != null && isFinite(pnl)) {
    const col = pnl > 0 ? good : pnl < 0 ? bad : th.tooltip.body;
    const txt = (pnl > 0 ? '+' : '') + pnl.toFixed(2) + '%';
    pnlHtml = ` <span style="font-size:9.5px;font-weight:600;color:${col};">(P&amp;L ${txt})</span>`;
  }

  el.style.cssText = `position:absolute;pointer-events:none;z-index:5;white-space:nowrap;opacity:1;` +
    `padding:8px 10px;border-radius:6px;border:1px solid ${th.tooltip.border};background:${th.tooltip.bg};` +
    `color:${th.tooltip.body};font:11px ${CHART_FONT};box-shadow:0 4px 14px rgba(0,0,0,.18);transition:opacity .1s;`;
  el.innerHTML =
    `<span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${swatch};margin-right:6px;"></span>` +
    (pfHideAmounts ? `${label}: ${info.weight[idx].toFixed(1)}%` : `${label}: ${info.value[idx].toLocaleString('en-US',{maximumFractionDigits:0})} (${info.weight[idx].toFixed(1)}%)`) + pnlHtml;

  // Position above the touched slice, clamped inside the chart area.
  const w = el.offsetWidth, h = el.offsetHeight, pw = parent.clientWidth;
  let left = chart.canvas.offsetLeft + tooltip.caretX - w / 2;
  left = Math.max(4, Math.min(left, pw - w - 4));
  let top = chart.canvas.offsetTop + tooltip.caretY - h - 12;
  if (top < 4) top = chart.canvas.offsetTop + tooltip.caretY + 14;
  el.style.left = left + 'px';
  el.style.top = top + 'px';
}

function showWatchlistPanel() {
  const setup   = document.getElementById('wlSetupPanel');
  const github  = document.getElementById('wlConnectedPanel');
  const guest   = document.getElementById('wlGuestPanel');
  const syncNote = document.getElementById('wlSyncNote');
  if (wlMode === 'github') {
    setup.style.display  = 'none';
    github.style.display = 'block';
    guest.style.display  = 'none';
    document.getElementById('wlUserLabel').textContent = '@' + (wlUsername || '');
    loadWatchlistFromGist();
    return;
  }
  setup.style.display  = 'none';
  github.style.display = 'none';
  guest.style.display  = 'block';
  if (wlMode === 'local') wlList = wlReadLocal();
  updateWatchlistBadge();
  renderWatchlist('guest');
  if (syncNote) {
    if (wlMode === 'firestore') {
      syncNote.innerHTML = `✓ Synced to your account${wlEmail ? ' (' + wlEmail + ')' : ''}`;
    } else {
      syncNote.innerHTML = 'Saved in this browser only — <span onclick="wlShowConnect()" style="color:var(--accent3); cursor:pointer; text-decoration:underline;">Connect GitHub to sync across devices →</span>';
    }
  }
}

function wlShowConnect() {
  document.getElementById('wlGuestPanel').style.display = 'none';
  document.getElementById('wlSetupPanel').style.display = 'block';
}

async function connectGitHub() {
  const token = document.getElementById('wlTokenInput').value.trim();
  const errEl = document.getElementById('wlTokenError');
  const btn   = document.getElementById('wlConnectBtn');
  errEl.style.display = 'none';
  if (!token) { errEl.textContent = 'Please paste your token first.'; errEl.style.display = 'block'; return; }
  btn.textContent = 'Connecting…'; btn.disabled = true;
  try {
    const ur = await fetch('https://api.github.com/user', {
      headers: { Authorization: `token ${token}`, Accept: 'application/vnd.github+json' }
    });
    if (!ur.ok) throw new Error('Invalid token — check it was copied correctly.');
    const user   = await ur.json();
    const scopes = ur.headers.get('x-oauth-scopes') || '';
    if (!scopes.includes('gist')) throw new Error('Token is missing "gist" scope. Please regenerate with gist access.');
    wlToken = token; wlUsername = user.login; wlMode = 'github';
    wlLocalSet('psx_gh_token', token);
    await findOrCreateGist();
    // Migrate local stocks into Gist
    const local = wlReadLocal();
    if (local.length > 0) {
      await loadWatchlistFromGist(true);
      wlList = [...new Set([...wlList, ...local])];
      await saveWatchlistToGist();
      wlWriteLocal([]);
      showToast(`✓ ${local.length} local stock(s) migrated to GitHub`);
    }
    document.getElementById('wlTokenInput').value = '';
    showWatchlistPanel();
  } catch(e) {
    errEl.textContent = '❌ ' + e.message;
    errEl.style.display = 'block';
  }
  btn.textContent = 'Connect to GitHub'; btn.disabled = false;
}

async function findOrCreateGist() {
  if (wlGistId) {
    try {
      const r = await fetch(`https://api.github.com/gists/${wlGistId}`, { headers: { Authorization: `token ${wlToken}` } });
      if (r.ok) return;
    } catch {}
    wlGistId = null; wlLocalDel('psx_gh_gist');
  }
  const r     = await fetch('https://api.github.com/gists?per_page=100', { headers: { Authorization: `token ${wlToken}`, Accept: 'application/vnd.github+json' } });
  const gists = await r.json();
  const found = gists.find(g => g.files && g.files[WL_GIST_FILENAME]);
  if (found) {
    wlGistId = found.id;
  } else {
    const cr = await fetch('https://api.github.com/gists', {
      method: 'POST',
      headers: { Authorization: `token ${wlToken}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: 'Nexus PSX Watchlist', public: false, files: { [WL_GIST_FILENAME]: { content: '[]' } } })
    });
    const g = await cr.json();
    wlGistId = g.id;
  }
  wlLocalSet('psx_gh_gist', wlGistId);
}

async function loadWatchlistFromGist(silent = false) {
  if (!silent) {
    document.getElementById('wlLoading').style.display        = 'block';
    document.getElementById('watchlistEmptyGH').style.display = 'none';
    document.getElementById('watchlistTableGH').style.display = 'none';
    setSyncStatus('⏳ Syncing…', '#f5a623');
  }
  try {
    if (!wlGistId) await findOrCreateGist();
    const r = await fetch(`https://api.github.com/gists/${wlGistId}`, {
      headers: { Authorization: `token ${wlToken}`, Accept: 'application/vnd.github+json' }, cache: 'no-store'
    });
    if (!r.ok) throw new Error('Could not load gist');
    const g = await r.json();
    wlList = JSON.parse(g.files[WL_GIST_FILENAME]?.content || '[]');
    if (!silent) { setSyncStatus('✓ Synced', 'var(--positive)'); updateWatchlistBadge(); renderWatchlist('github'); }
  } catch(e) {
    if (!silent) { setSyncStatus('⚠ Sync failed', 'var(--danger)'); showToast('Could not load: ' + e.message); }
  }
  if (!silent) document.getElementById('wlLoading').style.display = 'none';
}

async function saveWatchlistToGist() {
  if (!wlToken || !wlGistId || wlSaving) return;
  wlSaving = true;
  setSyncStatus('⏳ Saving…', '#f5a623');
  try {
    const r = await fetch(`https://api.github.com/gists/${wlGistId}`, {
      method: 'PATCH',
      headers: { Authorization: `token ${wlToken}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ files: { [WL_GIST_FILENAME]: { content: JSON.stringify(wlList) } } })
    });
    if (!r.ok) throw new Error('Save failed');
    setSyncStatus('✓ Saved', 'var(--positive)');
  } catch(e) {
    setSyncStatus('⚠ Save failed', 'var(--danger)'); showToast('Could not save: ' + e.message);
  }
  wlSaving = false;
}

function setSyncStatus(msg, color) {
  const el = document.getElementById('wlSyncStatus');
  if (el) { el.textContent = msg; el.style.color = color; }
}

function disconnectGitHub() {
  if (!confirm('Disconnect from GitHub? Your watchlist stays in the Gist for next time.')) return;
  wlWriteLocal(wlList); // copy to local so nothing is lost
  wlToken = null; wlGistId = null; wlUsername = null;
  wlLocalDel('psx_gh_token'); wlLocalDel('psx_gh_gist');
  wlMode = 'local';
  updateWatchlistBadge();
  showWatchlistPanel();
  showToast('Disconnected — watchlist copied to browser storage');
}

// ── Screener "+" button popup: Add to Watchlist / Add to Portfolio ─────────
// One shared menu element, repositioned per click, rather than one popup per
// row — the screener can have hundreds of rows, so a per-row popup would be
// wasteful. Lazily created on first use.
let _screenerAddMenuTicker = null;

function openScreenerAddMenu(event, ticker) {
  event.stopPropagation();
  _screenerAddMenuTicker = ticker;

  let menu = document.getElementById('screenerAddMenu');
  if (!menu) {
    menu = document.createElement('div');
    menu.id = 'screenerAddMenu';
    menu.className = 'screener-add-menu';
    menu.innerHTML = `
      <button onclick="screenerAddMenuAction('watchlist')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
        Add to Watchlist
      </button>
      <button onclick="screenerAddMenuAction('portfolio')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4"></path><path d="M4 6v12c0 1.1.9 2 2 2h14v-4"></path><path d="M18 12a2 2 0 0 0-2 2c0 1.1.9 2 2 2h4v-4h-4z"></path></svg>
        Add to Portfolio
      </button>`;
    document.body.appendChild(menu);
  }

  const rect = event.currentTarget.getBoundingClientRect();
  menu.style.top = (rect.bottom + 4) + 'px';
  // Keep it on-screen if the button is near the right edge (e.g. sticky column on a narrow phone)
  const menuWidth = 190;
  menu.style.left = Math.min(rect.left, window.innerWidth - menuWidth - 8) + 'px';
  menu.classList.add('open');
}

function closeScreenerAddMenu() {
  const menu = document.getElementById('screenerAddMenu');
  if (menu) menu.classList.remove('open');
}

function screenerAddMenuAction(action) {
  const ticker = _screenerAddMenuTicker;
  closeScreenerAddMenu();
  if (!ticker) return;
  if (action === 'watchlist') {
    addToWatchlist(ticker);
  } else if (action === 'portfolio') {
    switchTab('portfolio');
    // switchTab rebuilds the Portfolio tab's DOM synchronously, so the buy
    // form's container already exists by the time this runs — no need to
    // wait a tick.
    pfSelectTicker(ticker);
  }
}

document.addEventListener('click', e => {
  const menu = document.getElementById('screenerAddMenu');
  if (menu && menu.classList.contains('open') && !e.target.closest('#screenerAddMenu') && !e.target.closest('.screener-add-btn')) {
    closeScreenerAddMenu();
  }
});

async function addToWatchlist(ticker) {
  await wlReadyPromise;
  ticker = String(ticker);
  if (wlList.includes(ticker)) { showToast(`${ticker} already in watchlist`); return; }
  wlList.push(ticker);
  updateWatchlistBadge();
  showToast(`⭐ ${ticker} added to watchlist`);
  if (wlMode === 'github') { renderWatchlist('github'); await saveWatchlistToGist(); }
  else if (wlMode === 'firestore') { renderWatchlist('guest'); await wlSaveFirestore(); }
  else { wlWriteLocal(wlList); renderWatchlist('guest'); }
  // Re-filter screener so "My Watchlist" filter reflects the new state immediately
  if (mselRegistry.others.selected.has('watchlist')) filterScreener();
}

async function removeFromWatchlist(ticker) {
  await wlReadyPromise;
  wlList = wlList.filter(t => t !== String(ticker));
  updateWatchlistBadge();
  if (wlMode === 'github') { renderWatchlist('github'); await saveWatchlistToGist(); }
  else if (wlMode === 'firestore') { renderWatchlist('guest'); await wlSaveFirestore(); }
  else { wlWriteLocal(wlList); renderWatchlist('guest'); }
  if (mselRegistry.others.selected.has('watchlist')) filterScreener();
}

async function clearWatchlist() {
  await wlReadyPromise;
  if (!wlList.length) return;
  if (!confirm('Clear your entire watchlist?')) return;
  wlList = [];
  updateWatchlistBadge();
  if (wlMode === 'github') { renderWatchlist('github'); await saveWatchlistToGist(); }
  else if (wlMode === 'firestore') { renderWatchlist('guest'); await wlSaveFirestore(); }
  else { wlWriteLocal(wlList); renderWatchlist('guest'); }
  if (mselRegistry.others.selected.has('watchlist')) filterScreener();
}

function updateWatchlistBadge() {
  const badge = document.getElementById('watchlistCountBadge');
  if (badge) {
    badge.style.display = wlList.length > 0 ? 'inline' : 'none';
    badge.textContent   = wlList.length;
  }
  // sync mobile nav watchlist badge
  const mbadge = document.getElementById('mnavWlBadge');
  if (mbadge) {
    mbadge.style.display = wlList.length > 0 ? 'inline' : 'none';
    mbadge.textContent   = wlList.length;
  }
}

// Watchlist sort state: { col: 0-6, dir: 1 | -1 }
const wlSort = { col: null, dir: 1 };

function sortWatchlist(col, mode) {
  if (wlSort.col === col) wlSort.dir *= -1;
  else { wlSort.col = col; wlSort.dir = 1; }
  renderWatchlist(mode);
}

function renderWatchlist(mode) {
  const emptyId = mode === 'github' ? 'watchlistEmptyGH'    : 'watchlistEmptyGuest';
  const tableId = mode === 'github' ? 'watchlistTableGH'    : 'watchlistTableGuest';
  const tbodyId = mode === 'github' ? 'watchlistBodyGH'     : 'watchlistBodyGuest';
  const headId  = mode === 'github' ? 'wlHeadGH'            : 'wlHeadGuest';
  const empty = document.getElementById(emptyId);
  const table = document.getElementById(tableId);
  const tbody = document.getElementById(tbodyId);
  if (!tbody) return;
  if (wlList.length === 0) { empty.style.display = 'block'; table.style.display = 'none'; tbody.innerHTML = ''; return; }
  empty.style.display = 'none'; table.style.display = '';

  // Update sort indicators on headers
  const headRow = document.getElementById(headId);
  if (headRow) {
    headRow.querySelectorAll('th').forEach((th, i) => {
      th.classList.remove('sort-asc','sort-desc');
      if (i === wlSort.col) th.classList.add(wlSort.dir === 1 ? 'sort-asc' : 'sort-desc');
    });
  }

  // Build row objects for sorting
  let rows = wlList.map(ticker => {
    const d = SOURCE_DATA.find(r => String(r.Ticker) === ticker);
    return { ticker, d };
  });

  // Sort
  if (wlSort.col !== null) {
    rows.sort((a, b) => {
      const da = a.d, db = b.d;
      let va, vb;
      switch (wlSort.col) {
        case 0: va = a.ticker; vb = b.ticker; break;
        case 1: va = da?.Name||''; vb = db?.Name||''; break;
        case 2: va = da?.Sector||''; vb = db?.Sector||''; break;
        case 3: va = da ? (da['total improvement'] ?? -Infinity) : -Infinity;
                vb = db ? (db['total improvement'] ?? -Infinity) : -Infinity; break;
        case 4: va = da ? (toNum(dget(da,'Fair Value')) ?? -Infinity) : -Infinity;
                vb = db ? (toNum(dget(db,'Fair Value')) ?? -Infinity) : -Infinity; break;
        case 5: va = da ? (dget(da,'Signal date')||'') : '';
                vb = db ? (dget(db,'Signal date')||'') : ''; break;
        case 6: va = da ? (toNum(dget(da,'Signal Price')) ?? -Infinity) : -Infinity;
                vb = db ? (toNum(dget(db,'Signal Price')) ?? -Infinity) : -Infinity; break;
        case 7: va = da ? (sigStatusCode(dget(da,'Signal Status')) ?? -Infinity) : -Infinity;
                vb = db ? (sigStatusCode(dget(db,'Signal Status')) ?? -Infinity) : -Infinity; break;
        case 8: va = da ? (toNum(dget(da,'Signal Return %')) ?? -Infinity) : -Infinity;
                vb = db ? (toNum(dget(db,'Signal Return %')) ?? -Infinity) : -Infinity; break;
        default: return 0;
      }
      if (va < vb) return -wlSort.dir;
      if (va > vb) return wlSort.dir;
      return 0;
    });
  }

  tbody.innerHTML = '';
  rows.forEach(({ ticker, d }) => {
    const tr = document.createElement('tr');
    if (!d) {
      tr.innerHTML = `<td class="ticker-link" onclick="switchTab('company');pickTicker('${ticker}')">${ticker}</td><td colspan="9" style="color:var(--text2);font-size:12px;">Data not available</td><td><button onclick="removeFromWatchlist('${ticker}')" style="background:rgba(255,80,80,0.1);border:1px solid rgba(255,80,80,0.25);border-radius:4px;color:#ff6b6b;width:26px;height:26px;cursor:pointer;font-size:14px;line-height:1;padding:0;">✕</button></td>`;
    } else {
      const score  = d['total improvement'];
      const ret    = toNum(dget(d, 'Signal Return %'));
      const retStr = ret != null ? (ret >= 0 ? '+' : '') + ret.toFixed(1) + '%' : '—';
      const sigRaw = dget(d, 'Signal Status');
      const sig    = sigStatusLabel(sigRaw);
      const sigPill = sig != null ? sigStatusPillClass(sigRaw) : '';
      const sigHtml = sig != null
        ? `<span class="pill ${sigPill}" style="font-size:10px;padding:2px 7px;text-transform:none;">${sig}</span>`
        : '<span style="color:var(--text3)">—</span>';
      tr.innerHTML = `
        <td class="ticker-link" onclick="switchTab('company');pickTicker('${ticker}')">${ticker}${tickerBadges(d)}</td>
        <td style="max-width:180px;overflow:hidden;text-overflow:ellipsis">${d.Name||'—'}</td>
        <td class="screener-hide-mobile" style="max-width:140px;overflow:hidden;text-overflow:ellipsis;color:var(--text2)">${d.Sector||'—'}</td>
        <td class="mono"><span class="pill ${score>=80?'pill-good':score>=50?'pill-neutral':'pill-bad'}">${score!=null?score:'—'}</span>${scoreDeltaChip(d)}</td>
        <td class="mono">${(()=>{const n=toNum(dget(d,'Fair Value'));return n!=null?n.toFixed(2):'—';})()}${fairValueChip(d)}</td>
        <td class="mono">${fmtSignalDate(dget(d,'Signal date'))}</td>
        <td class="mono">${(()=>{const n=toNum(dget(d,'Signal Price'));return n!=null?n.toFixed(2):'—';})()}</td>
        <td class="mono">${sigHtml}</td>
        <td class="mono ${valColor(ret)}">${retStr}</td>
        <td><button onclick="removeFromWatchlist('${ticker}')" title="Remove" style="background:rgba(255,80,80,0.1);border:1px solid rgba(255,80,80,0.25);border-radius:4px;color:#ff6b6b;width:26px;height:26px;cursor:pointer;font-size:14px;line-height:1;padding:0;">✕</button></td>
      `;
    }
    tbody.appendChild(tr);
  });
}

function showToast(msg) {
  let t = document.getElementById('wlToast');
  if (!t) {
    t = document.createElement('div'); t.id = 'wlToast';
    t.className = 'wl-toast';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  // Force reflow so transition fires even if called immediately after previous
  t.style.transition = 'none';
  t.style.opacity = '0';
  requestAnimationFrame(() => {
    t.style.transition = 'opacity 0.3s';
    t.style.opacity = '1';
  });
  clearTimeout(t._timeout);
  t._timeout = setTimeout(() => { t.style.opacity = '0'; }, 2800);
}
// ===== DIVERGENCE (sheet column CD) and FVG (sheet column CE) =====
// CD: 1 = bullish divergence (green D), -1 = bearish divergence (red D).
// CE: 1 = green F, -1 = red F, 3 = green I (bullish IFVG), 4 = red I (bearish IFVG).
// All three markers (D, F, I) are round filled badges, the same shape as V and N.
// The columns are found by header name (anything containing "diverg" / "FVG" / "fair value gap", or a header that is exactly "DIV");
// if the headers are blank or named differently the app falls back to the sheet POSITION —
// CD / CE are the 82nd / 83rd columns — and only accepts a column whose values fit
// (CD: -1/0/1, CE: -1/0/1/3/4). To pin a column explicitly, put its exact header below.
const DIVERGENCE_COLUMN_NAME = '';
const FVG_COLUMN_NAME = '';
let _sigColsCache = { ref: null, n: -1, div: null, fvg: null };
function signalColumnKeys() {
  const data = (typeof SOURCE_DATA !== 'undefined' && Array.isArray(SOURCE_DATA)) ? SOURCE_DATA : [];
  if (_sigColsCache.ref === data && _sigColsCache.n === data.length) return _sigColsCache;
  const first = data.find(r => r && typeof r === 'object') || {};
  const keys = Object.keys(first);
  const norm = x => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
  const byName = (explicit, re) => explicit ? (keys.find(k => norm(k) === norm(explicit)) || null) : (keys.find(k => re.test(norm(k))) || null);
  const fits = (k, allowed) => data.every(r => { const v = r[k]; if (v == null || v === '') return true; const n = Number(v); return Number.isFinite(n) && allowed.has(n); });
  let div = byName(DIVERGENCE_COLUMN_NAME, /diverg|^div$/);   // 'DIV' is the data.json column name (exact match only, so 'Div Y Q-1' etc. are not picked up)
  let fvg = byName(FVG_COLUMN_NAME, /fvg|fairvaluegap/);
  if (!div && keys[81] && fits(keys[81], new Set([-1, 0, 1]))) div = keys[81];                 // column CD
  if (!fvg && keys[82] && fits(keys[82], new Set([-1, 0, 1, 3, 4]))) fvg = keys[82];           // column CE
  _sigColsCache = { ref: data, n: data.length, div, fvg };
  return _sigColsCache;
}

function tickerBadges(d) {
  let badges = '';
  if (String(d.Index||'').includes('KMI')) {
    badges += '<span class="ticker-badge ticker-badge-kmi" title="KMI Index member"><svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M12 2c-1.1 0-2 .9-2 2 0 .74.4 1.38 1 1.72V7H9a3 3 0 0 0-3 3v1H4v9h16v-9h-2v-1a3 3 0 0 0-3-3h-2V5.72c.6-.34 1-.98 1-1.72 0-1.1-.9-2-2-2zM7 11a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v1H7v-1zM5 13h2v6H5v-6zm12 0h2v6h-2v-6zM9 14h6v5H9v-5z"></path></svg></span>';
  }
  if ((parseFloat(d['NI > OI'])||0) > 0) {
    badges += '<span class="ticker-badge ticker-badge-ni" title="Net Inc > Op Inc">N</span>';
  }
  if ((parseFloat(d['Loss narrow'])||0) > 0) {
    badges += '<span class="ticker-badge ticker-badge-turn" title="Turnaround Candidate">T</span>';
  }
  if ((parseFloat(d['Liquid Stock'])||0) > 0) {
    badges += '<span class="ticker-badge ticker-badge-liquid" title="Liquid Stock">💧</span>';
  }
  if ((parseFloat(d['Accumulation'])||0) > 0) {
    badges += '<span class="ticker-badge ticker-badge-vol" title="High Volume Accumulation Phase">V</span>';
  }
  const rot = STOCK_ROTATION_MAP[d.Ticker];
  const ROT_BADGE = ROTATION_BADGE_META[rot];
  if (ROT_BADGE) {
    badges += `<span class="ticker-badge ${ROT_BADGE.cls}" title="${ROT_BADGE.title}">${ROT_BADGE.glyph}</span>`;
  }
  // Divergence (D) and fair value gap (F) markers from the sheet
  const sc = signalColumnKeys();
  if (sc.div) {
    const v = Number(d[sc.div]);
    if (v === 1)  badges += '<span class="ticker-badge ticker-badge-mk-bull" title="Bullish divergence">D</span>';
    else if (v === -1) badges += '<span class="ticker-badge ticker-badge-mk-bear" title="Bearish divergence">D</span>';
  }
  if (sc.fvg) {
    const v = Number(d[sc.fvg]);
    if (v === 1)  badges += '<span class="ticker-badge ticker-badge-mk-bull" title="Bullish fair value gap (FVG)">F</span>';
    else if (v === -1) badges += '<span class="ticker-badge ticker-badge-mk-bear" title="Bearish fair value gap (FVG)">F</span>';
    else if (v === 3)  badges += '<span class="ticker-badge ticker-badge-mk-bull" title="Bullish IFVG">I</span>';
    else if (v === 4)  badges += '<span class="ticker-badge ticker-badge-mk-bear" title="Bearish IFVG">I</span>';
  }
  return badges;
}

function renderScreenerPage() {
  const start = (screenerPage - 1) * PAGE_SIZE;
  const page = filteredScreener.slice(start, start + PAGE_SIZE);
  const tbody = document.getElementById('screenerBody');
  tbody.innerHTML = '';
  tbody.classList.remove('pre-render');
  page.forEach(d => {
    const score = d['total improvement'];
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="ticker-link"><button class="screener-add-btn" onclick="event.stopPropagation();openScreenerAddMenu(event,'${String(d.Ticker)}')" title="Add to Watchlist or Portfolio"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg></button><span onclick="switchTab('company');pickTicker('${String(d.Ticker)}')">${d.Ticker}${tickerBadges(d)}</span></td>
      <td style="max-width:180px; overflow:hidden; text-overflow:ellipsis; color:var(--text); font-weight:500">${d.Name||'—'}</td>
      <td class="screener-sector-cell" style="max-width:140px; overflow:hidden; text-overflow:ellipsis">${d.Sector||'—'}</td>
      <td class="screener-hide-mobile screener-fin-col mono">${fmtPeriodEndDate(dget(d,'Last Period End Date'))}</td>
      <td class="screener-fin-col mono ${valColor(dget(d,'Latest EPS  Q'))}">${fmt(dget(d,'Latest EPS  Q'),2)}</td>
      <td class="screener-hide-mobile screener-fin-col mono ${valColor(dget(d,'EPS Q G%'))}">${dget(d,'EPS Q G%')!=null?fmtPct(dget(d,'EPS Q G%'),2):'—'}</td>
      <td class="screener-fin-col mono">${fmt(dget(d,'P/E Ratio'),2)}</td>
      <td class="screener-fin-col mono">${fmt(dget(d,'P/B Ratio'),2)}</td>
      <td class="screener-hide-mobile screener-fin-col mono">${fmtBig(dget(d,'Revenue - Q'))}</td>
      <td class="screener-hide-mobile screener-fin-col mono ${valColor(dget(d,'REV Q G%'))}">${dget(d,'REV Q G%')!=null?fmtPct(dget(d,'REV Q G%'),2):'—'}</td>
      <td class="screener-hide-mobile screener-fin-col mono ${valColor(dget(d,'Latest TTM EPS Q'))}">${fmt(dget(d,'Latest TTM EPS Q'),2)}</td>
      <td class="screener-hide-mobile screener-fin-col mono ${valColor(dget(d,'Op Income-Q'))}">${fmtPct(dget(d,'Op Income-Q'),2)}</td>
      <td class="screener-hide-mobile screener-fin-col mono ${valColor(dget(d,'Net Income -Q'))}">${fmtPct(dget(d,'Net Income -Q'),2)}</td>
      <td class="screener-fin-col mono ${valColor(dget(d,'ROE 2026-Q1'))}">${fmtPct(dget(d,'ROE 2026-Q1'),2)}</td>
      <td class="screener-hide-mobile screener-fin-col mono">${fmt(dget(d,'Debt/Equity 2026-Q1'),2)}</td>
      <td class="screener-hide-mobile screener-fin-col mono ${valColor(dget(d,'CFO 2026-Q1'))}">${fmtBig(dget(d,'CFO 2026-Q1'))}</td>
      <td class="screener-fin-col mono ${valColor(dget(d,'Latest Div Y Q'))}">${fmtPct(divYFrac(dget(d,'Latest Div Y Q')),2)}</td>
      <td class="screener-fin-col mono">${fmtMarketCap(dget(d,'Market Cap'))}</td>
      <td class="mono"><span class="pill ${score>=80?'pill-good':score>=50?'pill-neutral':'pill-bad'}">${score!=null?score:'—'}</span>${scoreDeltaChip(d)}</td>
      <td class="mono">${(()=>{const n=toNum(dget(d,'Fair Value'));return n!=null?n.toFixed(2):'—';})()}${fairValueChip(d)}</td>
      <td class="mono screener-tech-col">${fmtSignalDate(dget(d,'Signal date'))}</td>   
      <td class="mono screener-tech-col">${(()=>{const n=toNum(dget(d,'Signal Price'));return n!=null?n.toFixed(2):'—';})()}${signalReturnChip(d)}</td>
      <td class="mono screener-tech-col sig-status-cell">${(()=>{const raw=dget(d,'Signal Status');const s=sigStatusLabel(raw);if(s==null)return '—';const pc=sigStatusPillClass(raw);return `<span class="pill ${pc}" title="${s}" style="font-size:10px;padding:2px 7px;text-transform:none;"><span class="sig-full">${s}</span><span class="sig-short">${sigStatusShortLabel(raw)}</span></span>`;})()}</td>
      <td class="mono screener-daily-col">${(()=>{const n=toNum(dget(d,'Price'));return n!=null?n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';})()}${dayChangeChip(d)}</td>
      <td class="mono screener-daily-col ${(()=>{const n=toNum(dget(d,'Volume'));return n==null?'':n>0?'positive':n<0?'negative':'';})()}">${(()=>{const n=toNum(dget(d,'Volume'));return n!=null?Math.round(n).toLocaleString():'—';})()}${relVolChip(d)}</td>
      <td class="mono screener-daily-col ${(()=>{const n=toNum(dget(d,'Day Change %'));return n==null||n===0?'':n>0?'positive':'negative';})()}">${(()=>{const n=toNum(dget(d,'Day Change %'));return n!=null&&n!==0?(n>0?'+':'')+n.toFixed(2)+'%':'—';})()}</td>
      <td class="mono screener-perf-col ${(()=>{const n=toNum(dget(d,'Current Week Return %'));return n==null?'':n>0?'positive':'negative';})()}">${(()=>{const n=toNum(dget(d,'Current Week Return %'));return n!=null?(n>=0?'+':'')+n.toFixed(2)+'%':'—';})()}</td>
      <td class="mono screener-perf-col ${(()=>{const n=toNum(dget(d,'Current Month Return %'));return n==null?'':n>0?'positive':'negative';})()}">${(()=>{const n=toNum(dget(d,'Current Month Return %'));return n!=null?(n>=0?'+':'')+n.toFixed(2)+'%':'—';})()}</td>
      <td class="mono screener-perf-col ${(()=>{const n=toNum(dget(d,'Past 3 Months Return %'));return n==null?'':n>0?'positive':'negative';})()}">${(()=>{const n=toNum(dget(d,'Past 3 Months Return %'));return n!=null?(n>=0?'+':'')+n.toFixed(2)+'%':'—';})()}</td>
      <td class="mono screener-perf-col ${(()=>{const n=toNum(dget(d,'YTD Return %'));return n==null?'':n>0?'positive':'negative';})()}">${(()=>{const n=toNum(dget(d,'YTD Return %'));return n!=null?(n>=0?'+':'')+n.toFixed(2)+'%':'—';})()}</td>
      <td class="mono screener-perf-col ${(()=>{const n=toNum(dget(d,'Rolling 1M%'));return n==null?'':n>0?'positive':'negative';})()}">${(()=>{const n=toNum(dget(d,'Rolling 1M%'));return n!=null?(n>=0?'+':'')+n.toFixed(2)+'%':'—';})()}</td>
      <td class="mono screener-perf-col ${(()=>{const n=toNum(dget(d,'Rolling 3M%'));return n==null?'':n>0?'positive':'negative';})()}">${(()=>{const n=toNum(dget(d,'Rolling 3M%'));return n!=null?(n>=0?'+':'')+n.toFixed(2)+'%':'—';})()}</td>
      <td class="mono screener-perf-col ${(()=>{const n=toNum(dget(d,'Rolling 6M%'));return n==null?'':n>0?'positive':'negative';})()}">${(()=>{const n=toNum(dget(d,'Rolling 6M%'));return n!=null?(n>=0?'+':'')+n.toFixed(2)+'%':'—';})()}</td>
      <td class="mono screener-perf-col ${(()=>{const n=toNum(dget(d,'Rolling 1Y%'));return n==null?'':n>0?'positive':'negative';})()}">${(()=>{const n=toNum(dget(d,'Rolling 1Y%'));return n!=null?(n>=0?'+':'')+n.toFixed(2)+'%':'—';})()}</td>
      <td class="mono screener-nemi-col">${fmtSignalDate(dget(d,'NEMI Signal date'))}</td>
      <td class="mono screener-nemi-col">${(()=>{const n=toNum(dget(d,'NEMI Signal Price'));return n!=null?n.toFixed(2):'—'})()}${signalReturnChip(d,'NEMI ')}</td>
      <td class="mono screener-nemi-col sig-status-cell">${(()=>{const raw=dget(d,'NEMI Signal Status');const s=sigStatusLabel(raw);if(s==null)return '\u2014';const pc=sigStatusPillClass(raw);return `<span class="pill ${pc}" title="${s}" style="font-size:10px;padding:2px 7px;text-transform:none;"><span class="sig-full">${s}</span><span class="sig-short">${sigStatusShortLabel(raw)}</span></span>`;})()}</td>
    `;
    tbody.appendChild(tr);
  });
  renderPagination();
  syncScreenerTopScrollbar();
}

// ── Market Average row in the Screener tfoot ───────────────────────────────
// Recomputes averages from the *full* filteredScreener array (all pages) and
// stamps them into a sticky tfoot row so the user always sees where the
// current filter set stands vs the visible stocks while scrolling.
function updateScreenerAvgRow() {
  const table = document.getElementById('screenerTable');
  if (!table) return;

  // Lazily create <tfoot> once; from then on just update innerHTML
  let tfoot = table.querySelector('tfoot');
  if (!tfoot) {
    tfoot = document.createElement('tfoot');
    tfoot.id = 'screenerAvgFoot';
    table.appendChild(tfoot);
  }

  const rows = filteredScreener;
  const n = rows.length;

  // Average of a numeric field across all filtered rows
  const avg = field => {
    const vals = rows.map(d => toNum(dget(d, field))).filter(v => v !== null);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };

  // Relative Vol uses two possible column names
  const avgRelVol = () => {
    const vals = rows.map(d => toNum(dget(d,'Relative Vol') ?? dget(d,'Rel Vol'))).filter(v => v !== null);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };

  // Cell builders — mirror the exact formatting used in renderScreenerPage
  const pctRetCell = (field, extraClass = '') => {
    const v = avg(field);
    const color = v == null ? '' : v > 0 ? 'positive' : v < 0 ? 'negative' : '';
    const txt   = v != null ? (v >= 0 ? '+' : '') + v.toFixed(2) + '%' : '—';
    return `<td class="mono ${extraClass} ${color}">${txt}</td>`;
  };

  const score = avg('total improvement');
  const scoreHtml = score != null
    ? `<span class="pill ${score >= 80 ? 'pill-good' : score >= 50 ? 'pill-neutral' : 'pill-bad'}">${score.toFixed(1)}</span>`
    : '—';

  const rvol    = avgRelVol();
  const rvolCls = rvol == null ? '' : rvol > 1.5 ? 'positive' : rvol < 0.5 ? 'negative' : '';

  const volAvg  = (() => {
    const vals = rows.map(d => toNum(dget(d,'Volume'))).filter(v => v !== null);
    return vals.length ? vals.reduce((a,b) => a+b, 0) / vals.length : null;
  })();

  const dayChg  = avg('Day Change %');

  tfoot.innerHTML = `<tr id="screenerAvgRow">
    <td class="screener-avg-label">Mkt Avg</td>
    <td></td>
    <td class="screener-avg-count">${n} co.</td>
    <td class="mono screener-hide-mobile screener-fin-col">—</td>
    <td class="mono screener-fin-col ${valColor(avg('Latest EPS  Q'))}">${fmt(avg('Latest EPS  Q'),2)}</td>
    <td class="mono screener-hide-mobile screener-fin-col">${avg('EPS Q G%') != null ? fmtPct(avg('EPS Q G%'),2) : '—'}</td>
    <td class="mono screener-fin-col">${fmt(avg('P/E Ratio'),2)}</td>
    <td class="mono screener-fin-col">${fmt(avg('P/B Ratio'),2)}</td>
    <td class="mono screener-hide-mobile screener-fin-col">${fmtBig(avg('Revenue - Q'))}</td>
    <td class="mono screener-hide-mobile screener-fin-col">${avg('REV Q G%') != null ? fmtPct(avg('REV Q G%'),2) : '—'}</td>
    <td class="mono screener-hide-mobile screener-fin-col">${fmt(avg('Latest TTM EPS Q'),2)}</td>
    <td class="mono screener-hide-mobile screener-fin-col ${valColor(avg('Op Income-Q'))}">${fmtPct(avg('Op Income-Q'),2)}</td>
    <td class="mono screener-hide-mobile screener-fin-col ${valColor(avg('Net Income -Q'))}">${fmtPct(avg('Net Income -Q'),2)}</td>
    <td class="mono screener-fin-col ${valColor(avg('ROE 2026-Q1'))}">${fmtPct(avg('ROE 2026-Q1'),2)}</td>
    <td class="mono screener-hide-mobile screener-fin-col">${fmt(avg('Debt/Equity 2026-Q1'),2)}</td>
    <td class="mono screener-hide-mobile screener-fin-col ${valColor(avg('CFO 2026-Q1'))}">${fmtBig(avg('CFO 2026-Q1'))}</td>
    <td class="mono screener-fin-col ${valColor(avg('Latest Div Y Q'))}">${fmtPct(divYFrac(avg('Latest Div Y Q')),2)}</td>
    <td class="mono screener-fin-col">${fmtMarketCap(avg('Market Cap'))}</td>
    <td class="mono">${scoreHtml}</td>
    <td class="mono">${fmt(avg('Fair Value'),2)}</td>
    <td class="mono screener-tech-col">—</td>
    <td class="mono screener-tech-col">${fmt(avg('Signal Price'),2)}</td>
    <td class="mono screener-tech-col">—</td>
    <td class="mono screener-daily-col">${avg('Price') != null ? avg('Price').toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}) : '—'}</td>
    <td class="mono screener-daily-col">${volAvg != null ? Math.round(volAvg).toLocaleString() : '—'}</td>
    <td class="mono screener-daily-col ${dayChg != null && dayChg !== 0 ? dayChg > 0 ? 'positive' : 'negative' : ''}">${dayChg != null && dayChg !== 0 ? (dayChg > 0 ? '+' : '') + dayChg.toFixed(2) + '%' : '—'}</td>
    ${pctRetCell('Current Week Return %',  'screener-perf-col')}
    ${pctRetCell('Current Month Return %', 'screener-perf-col')}
    ${pctRetCell('Past 3 Months Return %', 'screener-perf-col')}
    ${pctRetCell('YTD Return %',           'screener-perf-col')}
    ${pctRetCell('Rolling 1M%',            'screener-perf-col')}
    ${pctRetCell('Rolling 3M%',            'screener-perf-col')}
    ${pctRetCell('Rolling 6M%',            'screener-perf-col')}
    ${pctRetCell('Rolling 1Y%',            'screener-perf-col')}
    <td class="mono screener-nemi-col">—</td>
    <td class="mono screener-nemi-col">${fmt(avg('NEMI Signal Price'),2)}</td>
    <td class="mono screener-nemi-col">—</td>
  </tr>`;
}

function togglePerformance() {
  const tbl=document.getElementById('screenerTable');
  const btn=document.getElementById('perfToggleBtn');
  const hidden = tbl.classList.toggle('hide-performance');
  btn.classList.toggle('active', !hidden);
  document.getElementById('perfToggleLabel').textContent = hidden ? 'Show Performance' : 'Hide Performance';
  resyncScreenerStickyColumn();
}


function applyNemiVisibility(email) {
  const allowed = email === 'bilal1947@gmail.com';

  // 1. Body class — drives CSS-based column visibility
  document.body.classList.toggle('nemi-allowed', allowed);

  // 2. Filter chip + toggle button
  const nemiMsel = document.getElementById('nemiMsel');
  if (nemiMsel) nemiMsel.style.display = allowed ? '' : 'none';
  const nemiBtn = document.getElementById('nemiToggleBtn');
  if (nemiBtn) nemiBtn.style.display = allowed ? '' : 'none';

  // 3. Directly hide/show all nemi column cells — belt-and-suspenders
  //    in case the updated styles.css hasn't been deployed yet
  const cells = document.querySelectorAll('.screener-nemi-col');
  cells.forEach(el => {
    el.style.display = allowed ? '' : 'none';
  });

  // 4. Ensure screenerTable has hide-nemi when not allowed
  const tbl = document.getElementById('screenerTable');
  if (tbl) {
    if (!allowed) {
      tbl.classList.add('hide-nemi');
    }
    // Note: when allowed, hide-nemi stays — user must click Show NEMI to reveal
  }

  // 5. Clear nemi filter for non-allowed users
  if (!allowed && window.mselRegistry && mselRegistry.nemi) {
    mselRegistry.nemi.selected.clear();
  }
}
window.applyNemiVisibility = applyNemiVisibility;


function toggleSectorFinancials() {
  const tbl = document.getElementById('sectorTable');
  const btn = document.getElementById('sectorFinToggleBtn');
  if (!tbl || !btn) return;
  const hidden = tbl.classList.toggle('hide-sector-fin');
  btn.classList.toggle('active', !hidden);
  const lbl = document.getElementById('sectorFinToggleLabel');
  if (lbl) lbl.textContent = hidden ? 'Show Financials' : 'Hide Financials';
}

function toggleNemi() {
  const tbl = document.getElementById('screenerTable');
  const btn = document.getElementById('nemiToggleBtn');
  const hidden = tbl.classList.toggle('hide-nemi');
  btn.classList.toggle('active', !hidden);
  document.getElementById('nemiToggleLabel').textContent = hidden ? 'Show NEMI' : 'Hide NEMI';
  resyncScreenerStickyColumn();
}
function renderPagination() {
  const total = filteredScreener.length;
  const pages = Math.ceil(total / PAGE_SIZE);
  const pag = document.getElementById('screenerPagination');
  let html = '';
  const start = Math.max(1, screenerPage - 2);
  const end = Math.min(pages, screenerPage + 2);
  if (screenerPage > 1) html += `<button class="page-btn" onclick="goPage(${screenerPage-1})">←</button>`;
  if (start > 1) html += `<button class="page-btn" onclick="goPage(1)">1</button>`;
  for (let i = start; i <= end; i++) html += `<button class="page-btn ${i===screenerPage?'active':''}" onclick="goPage(${i})">${i}</button>`;
  if (end < pages) html += `<button class="page-btn" onclick="goPage(${pages})">${pages}</button>`;
  if (screenerPage < pages) html += `<button class="page-btn" onclick="goPage(${screenerPage+1})">→</button>`;
  html += `<span class="page-info">Showing ${(screenerPage-1)*PAGE_SIZE+1}–${Math.min(screenerPage*PAGE_SIZE,total)} of ${total}</span>`;
  pag.innerHTML = html;
}
function goPage(p) { screenerPage = p; renderScreenerPage(); }
function renderScreener() { filteredScreener = [...screenerData]; filterScreener(); }

// ===== TABS =====
function switchTab(name) {
  renderCompanyHomeNote(false);
  const tabNames = ['home','company','sector','screener','compare','watchlist','portfolio','top','faq'];
  document.querySelectorAll('.tab').forEach(t => {
    const match = tabNames.find(n => t.getAttribute('onclick') && t.getAttribute('onclick').includes("'" + n + "'"));
    if (match !== undefined) t.classList.toggle('active', match === name);
  });
  // Build tab content FIRST, then show
  if (name === 'watchlist') showWatchlistPanel();
  if (name === 'top') buildTopTab();
  if (name === 'home') buildHomeTab();
  if (name === 'faq') buildFaqTab();
  if (name === 'sector' && window.RS) window.RS.renderSector();
  if (name === 'compare') buildCompareTab();
  if (name === 'portfolio') buildPortfolioTab();
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  const el = document.getElementById('tab-'+name);
  if (el) el.classList.add('active');
  if (name === 'screener') setTimeout(alignScreenerToggles, 0);
  // sync mobile nav
  tabNames.forEach(t => {
    const btn = document.getElementById('mnav-'+t);
    if (btn) btn.classList.toggle('active', t === name);
  });
  // scroll to top on mobile tab switch
  if (window.innerWidth <= 768) window.scrollTo({top: 0, behavior: 'smooth'});
}

// ===== COMPARISON TAB =====
// Lets the user manually add up to 6 companies and compare all 9 KPI
// Summary rows (the same rows/fields shown in Company View) as small
// multiples — one chart per KPI, each with one line per selected company.
// Individual KPI charts can be toggled off to reduce clutter.
let compareSelected = [];              // array of up to 6 tickers
let compareHiddenKpis = new Set();     // KPI keys the user has hidden
let compareIndexed = false;            // rebase absolute-scale KPIs to Q-3 = 100
let cmpAcFiltered = [];
let cmpAcIndex = -1;

// Rebase a company's own 4-quarter series to its first available value = 100,
// so companies of very different sizes (e.g. Revenue, CFO) can be read as
// "% change from Q-3" on the same axis instead of one flattening the other.
function rebaseToIndex(vals) {
  const base = vals.find(v => v != null && v !== 0);
  if (base == null) return vals.map(() => null);
  return vals.map(v => v == null ? null : (v / base) * 100);
}

function cmpToggleIndexed() {
  compareIndexed = !compareIndexed;
  const btn = document.getElementById('cmpIndexToggle');
  if (btn) btn.classList.toggle('off', !compareIndexed);
  renderCompareCharts();
}

function findCompanyRow(ticker) {
  return SOURCE_DATA.find(r => dget(r,'Ticker') === ticker);
}

function buildCompareTab() {
  cmpRenderKpiToggles();
  cmpRenderChips();
  cmpRenderSectorOptions();
  renderCompareCharts();
  renderCompareHeatmap();
}

function cmpRenderSectorOptions() {
  const sel = document.getElementById('cmpSectorPicker');
  if (!sel || sel.options.length > 1) return; // populate once; sector list doesn't change during a session
  allSectors.forEach(s => {
    const opt = document.createElement('option');
    opt.value = s;
    opt.textContent = s;
    sel.appendChild(opt);
  });
}

// Replaces the current selection with the top 6 companies in the chosen
// sector, ranked by Financial Score. A quick "give me a sensible starting
// point" alternative to manually searching one company at a time.
function cmpPickSector(sector) {
  if (!sector) return;
  const top6 = SOURCE_DATA
    .filter(d => d.Sector === sector)
    .slice()
    .sort((a, b) => (toNum(b['total improvement']) ?? -Infinity) - (toNum(a['total improvement']) ?? -Infinity))
    .slice(0, 6)
    .map(d => String(d.Ticker));

  compareSelected = top6;
  const sel = document.getElementById('cmpSectorPicker');
  if (sel) sel.value = '';
  cmpRenderChips();
  renderCompareCharts();
  renderCompareHeatmap();
}

// Group-relative scorecard: each row ranks only the companies you've
// selected against each other (not sector averages) — best value leads
// left to right, shaded from strongest green (best) to strongest red
// (worst) based on rank position within the row.
const COMPARE_LOWER_IS_BETTER = new Set(['de', 'peRatio']); // Debt/Equity, P/E: lower = safer/cheaper

function renderCompareHeatmap() {
  const wrap = document.getElementById('cmpHeatmapWrap');
  if (!wrap) return;
  if (compareSelected.length === 0) { wrap.innerHTML = ''; return; }

  const companies = compareSelected.map(t => ({ ticker: t, row: findCompanyRow(t) })).filter(c => c.row);
  const visibleDefs = COMPARE_KPI_DEFS.filter(k => !compareHiddenKpis.has(k.key));
  const colCount = companies.length;

  // Header just marks rank position — which company sits in which column
  // changes per row below, since each KPI row is sorted independently.
  const headHtml = `<th>KPI</th>` + Array.from({length: colCount}, (_, i) => `<th style="text-align:center;">#${i+1}</th>`).join('');

  const bodyHtml = visibleDefs.map(k => {
    const cellData = companies.map(c => {
      const row = computeCompareRow(c.row, k.key);
      const latest = toNum(row ? row.vals[3] : null);
      const fmtFn = row ? kpiFmtFn(row) : (v => fmt(v,3));
      return { ticker: c.ticker, latest, text: latest != null ? fmtFn(latest) : '—' };
    });

    // Best value leads (leftmost); lower is best for D/E. Nulls always sort
    // to the end rather than being treated as zero.
    const dir = COMPARE_LOWER_IS_BETTER.has(k.key) ? 1 : -1;
    cellData.sort((a, b) => {
      if (a.latest == null && b.latest == null) return 0;
      if (a.latest == null) return 1;
      if (b.latest == null) return -1;
      return (a.latest - b.latest) * dir;
    });

    const withData = cellData.filter(c => c.latest != null).length;
    const cells = cellData.map((cell, idx) => {
      let bg = 'transparent';
      // Shade purely by rank position among the companies that actually
      // have data for this KPI — needs at least 2 to mean anything.
      if (cell.latest != null && withData > 1) {
        const frac = idx / (withData - 1); // 0 = best, 1 = worst
        const opacity = 0.30;
        bg = frac <= 0.5
          ? `rgba(34,197,94,${(opacity * (1 - frac / 0.5)).toFixed(2)})`
          : `rgba(239,68,68,${(opacity * ((frac - 0.5) / 0.5)).toFixed(2)})`;
      }
      return `<td class="q-val" style="text-align:center;background:${bg};">
        <div style="font-family:'IBM Plex Mono',monospace;font-size:10px;color:var(--text2);">${cell.ticker}</div>
        <div>${cell.text}</div>
      </td>`;
    }).join('');
    return `<tr><td class="metric-name">${k.label}</td>${cells}</tr>`;
  }).join('');

  wrap.innerHTML = `
    <div class="scroll-table">
      <table class="kpi-table">
        <thead><tr>${headHtml}</tr></thead>
        <tbody>${bodyHtml}</tbody>
      </table>
    </div>
    <div style="font-size:11px;color:var(--text2);margin-top:8px;">
      Each row is sorted and shaded best (green) → worst (red) among just your selected companies — lower is best for D/E. Companies with no data for a KPI are pushed to the end and left unshaded.
    </div>
  `;
}

function cmpOnSearchInput() { cmpAcIndex = -1; cmpOpenAC(); }

function cmpOpenAC() {
  const input = document.getElementById('cmpTickerSearch');
  if (!input) return;
  const q = input.value.toLowerCase().trim();
  cmpAcFiltered = (q
    ? allTickers.filter(t => t.ticker.toLowerCase().includes(q) || t.name.toLowerCase().includes(q))
    : allTickers
  ).filter(t => !compareSelected.includes(t.ticker)).slice(0, 50);
  cmpRenderAC();
  const list = document.getElementById('cmpAcList');
  if (list) list.classList.add('open');
}

function cmpRenderAC() {
  const list = document.getElementById('cmpAcList');
  if (!list) return;
  if (compareSelected.length >= 6) {
    list.innerHTML = '<div class="ac-item"><span class="ac-name">Limit of 6 companies reached — remove one to add another</span></div>';
    return;
  }
  if (cmpAcFiltered.length === 0) {
    list.innerHTML = '<div class="ac-item"><span class="ac-name">No results found</span></div>';
    return;
  }
  list.innerHTML = cmpAcFiltered.map((t, i) => {
    const score = t.score;
    const sc = score >= 80 ? 'var(--success)' : score >= 40 ? 'var(--warn)' : 'var(--danger)';
    return `<div class="ac-item ${i===cmpAcIndex?'selected':''}" onmousedown="cmpAddCompany('${t.ticker}')">
      <span class="ac-ticker">${t.ticker}</span>
      <span class="ac-score" style="color:${sc}">${score || '—'}</span>
      <div class="ac-name">${t.name || ''}</div>
    </div>`;
  }).join('');
}

function cmpOnSearchKey(e) {
  const list = document.getElementById('cmpAcList');
  if (!list.classList.contains('open')) { cmpOpenAC(); return; }
  if (e.key === 'ArrowDown') { e.preventDefault(); cmpAcIndex = Math.min(cmpAcIndex+1, cmpAcFiltered.length-1); cmpRenderAC(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); cmpAcIndex = Math.max(cmpAcIndex-1, 0); cmpRenderAC(); }
  else if (e.key === 'Enter') { e.preventDefault(); if (cmpAcIndex >= 0 && cmpAcFiltered[cmpAcIndex]) cmpAddCompany(cmpAcFiltered[cmpAcIndex].ticker); else if (cmpAcFiltered.length > 0) cmpAddCompany(cmpAcFiltered[0].ticker); }
  else if (e.key === 'Escape') { cmpCloseAC(); }
}

function cmpCloseAC() {
  const list = document.getElementById('cmpAcList');
  if (list) list.classList.remove('open');
}

document.addEventListener('click', e => {
  if (!e.target.closest('#cmpTickerSelector')) cmpCloseAC();
});

function cmpAddCompany(ticker) {
  if (compareSelected.includes(ticker) || compareSelected.length >= 6) return;
  compareSelected.push(ticker);
  const input = document.getElementById('cmpTickerSearch');
  if (input) input.value = '';
  cmpCloseAC();
  cmpRenderChips();
  renderCompareCharts();
  renderCompareHeatmap();
}

function cmpRemoveCompany(ticker) {
  compareSelected = compareSelected.filter(t => t !== ticker);
  cmpRenderChips();
  renderCompareCharts();
  renderCompareHeatmap();
}

function cmpRenderChips() {
  const wrap = document.getElementById('cmpChips');
  if (!wrap) return;
  if (compareSelected.length === 0) {
    wrap.innerHTML = '<span style="font-size:12px;color:var(--text2);">No companies selected yet — search above to add up to 6.</span>';
    return;
  }
  wrap.innerHTML = compareSelected.map((t, i) => `
    <span class="cmp-chip" style="border-color:${COMPARE_COLORS[i]};">
      <span class="cmp-chip-dot" style="background:${COMPARE_COLORS[i]};"></span>${t}
      <button type="button" onclick="cmpRemoveCompany('${t}')" aria-label="Remove ${t}">✕</button>
    </span>
  `).join('');
}

// The 9 KPI Summary rows, in display order — matches computeKpiRows() key-for-key.
const COMPARE_KPI_DEFS = [
  {key:'epsQ',   label:'EPS (Q)'},
  {key:'epsTTM', label:'EPS (TTM)'},
  {key:'rev',    label:'Revenue'},
  {key:'opMgn',  label:'Op Margin'},
  {key:'netMgn', label:'Net Margin'},
  {key:'roe',    label:'ROE'},
  {key:'cfo',    label:'CFO'},
  {key:'de',     label:'D/E'},
  {key:'divY',   label:'Div Yield'},
  {key:'peRatio',   label:'P/E Ratio'},
  {key:'finScore',  label:'Financial Score'},
];

// P/E Ratio and Financial Score are single current-value fields, not
// quarterly series like the 9 KPI Summary rows — kept separate from
// computeKpiRows() so Company View's table (which does share that
// function) isn't affected. Stored as a one-point "vals" array (only the
// Latest slot filled) so they slot into the same chart/scorecard code as
// everything else with no further special-casing.
function computeCompareRow(d, key) {
  // Negative P/E (from negative/loss earnings) isn't a meaningful valuation
  // multiple, so it's excluded here rather than compared as a real value —
  // it'll show as "—" and sort to the end, same as any other missing data.
  if (key === 'peRatio') {
    const v = toNum(dget(d,'P/E Ratio'));
    return { key, vals: [null,null,null, (v != null && v > 0) ? v : null], pct:false, big:false, dec:2 };
  }
  if (key === 'finScore') return { key, vals: [null,null,null, toNum(dget(d,'total improvement'))], pct:false, big:false, dec:0 };
  return computeKpiRows(d).find(r => r.key === key);
}

function cmpRenderKpiToggles() {
  const wrap = document.getElementById('cmpKpiToggles');
  if (!wrap) return;
  wrap.innerHTML = COMPARE_KPI_DEFS.map(k => `
    <button type="button" class="cmp-kpi-toggle ${compareHiddenKpis.has(k.key) ? 'off' : ''}" onclick="cmpToggleKpi('${k.key}')">${k.label}</button>
  `).join('');
}

function cmpToggleKpi(key) {
  if (compareHiddenKpis.has(key)) compareHiddenKpis.delete(key); else compareHiddenKpis.add(key);
  cmpRenderKpiToggles();
  renderCompareCharts();
  renderCompareHeatmap();
}

function renderCompareCharts() {
  const grid = document.getElementById('cmpChartsGrid');
  if (!grid) return;

  const empty = document.getElementById('cmpEmptyState');
  if (empty) empty.style.display = compareSelected.length === 0 ? 'block' : 'none';
  grid.style.display = compareSelected.length === 0 ? 'none' : 'grid';
  if (compareSelected.length === 0) return;

  const companies = compareSelected.map(t => ({ ticker: t, row: findCompanyRow(t) })).filter(c => c.row);

  // Build/refresh only the visible KPI chart-cards; hidden ones are removed
  // from the DOM entirely (not just display:none) so the grid reflows cleanly.
  const visibleDefs = COMPARE_KPI_DEFS.filter(k => !compareHiddenKpis.has(k.key));
  grid.innerHTML = visibleDefs.map(k => {
    const def0 = computeCompareRow(companies[0].row, k.key);
    const willIndex = compareIndexed && def0 && !def0.pct;
    return `
    <div class="chart-card">
      <div class="chart-title">${k.label}${willIndex ? ' <span style="font-size:10px;font-weight:400;color:var(--text3);">(Indexed, Q-3 = 100)</span>' : ''}</div>
      <div class="chart-wrap"><canvas id="cmpChart_${k.key}"></canvas></div>
    </div>
  `;
  }).join('');

  // All selected companies share the same relative quarter positions
  // (Q-3, Q-2, Q-1, Latest) even if their exact calendar quarters differ —
  // this mirrors how each company's own KPI Summary table already labels them.
  const labels = ['Q-3', 'Q-2', 'Q-1', 'Latest'];

  visibleDefs.forEach(k => {
    const def0 = computeCompareRow(companies[0].row, k.key);
    const isPercent = def0 ? def0.pct : false;
    // Percent-based KPIs (margins, ROE, D/E, Div Yield) are already on a
    // comparable scale across companies — indexing only applies to the
    // absolute-scale ones (EPS, Revenue, CFO), and only when toggled on.
    const doIndex = compareIndexed && !isPercent;
    const isBig = def0 ? def0.big && !doIndex : false;
    const series = companies.map((c, i) => {
      const row = computeCompareRow(c.row, k.key);
      const vals = row ? row.vals : [null,null,null,null];
      return { label: c.ticker, data: doIndex ? rebaseToIndex(vals) : vals, color: COMPARE_COLORS[i] };
    });
    buildCompareChart('cmpChart_' + k.key, labels, series, isPercent && !doIndex, isBig, doIndex);
  });
}

// ===== SAFE DOM HELPERS =====
function setEl(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}
function setHTML(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}
function setClass(id, cls) {
  const el = document.getElementById(id);
  if (el) el.className = cls;
}
function setStyle(id, prop, val) {
  const el = document.getElementById(id);
  if (el) el.style[prop] = val;
}

// ===== FORMATTING HELPERS =====
function toNum(v) {
  if (v == null) return null;
  const n = parseFloat(v);
  return isNaN(n) ? null : n;
}
function fmt(v, dec=2) {
  const n = toNum(v);
  if (n == null) return '—';
  return n.toFixed(dec);
}
// Signal date is stored as an 8-digit YYYYMMDD number (e.g. 20260511 → 11 May 2026).
// Shared by the Stock Screener table and Company View so both read it identically.
function fmtSignalDate(v) {
  if (v == null || v === 0 || v === '0' || v === '') return '—';
  const sd = String(v);
  if (sd.length !== 8) return sd || '—';
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const yr = sd.slice(0,4), mo = parseInt(sd.slice(4,6),10)-1, dy = sd.slice(6,8);
  if (mo < 0 || mo > 11) return sd;
  return `${parseInt(dy,10)} ${months[mo]} ${yr}`;
}
// "Last Period End Date" is stored as an ISO "YYYY-MM-DD" string (see
// handleExcelUpload's date-serial conversion), NOT the YYYYMMDD integer that
// Signal date/NEMI Signal date use — needs its own formatter, same output style.
function fmtPeriodEndDate(v) {
  if (v == null || v === '') return '—';
  const s = getDateStr(v);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return s || '—';
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const mo = parseInt(m[2],10)-1;
  if (mo < 0 || mo > 11) return s;
  return `${parseInt(m[3],10)} ${months[mo]} ${m[1]}`;
}
// Signal Status is now encoded as a numeric score in the source data.
// Some rows may still carry the older text labels — map those to the same codes too.
const SIGNAL_STATUS_MAP = {
  9: 'Buy call closed',
  4: 'Be cautious',
  3: 'Take some profit',
  2.5: 'Extended buy signal (cautious)',
  1.7: 'Continuation buy signal',
  1.5: 'Initial buy signal',
  1: 'Hold trade',
  0: 'No trade'
};
const LEGACY_SIGNAL_STATUS_TO_CODE = {
  'Buy call closed': 9,
  'Be cautious': 4,
  'Take some profit': 3,
  'Hold trade': 1,
  'No trade': 0,
  // code 1.5 — Initial buy signal
  'Initial buy signal': 1.5,
  // code 2 — has gone by several names; map them all
  'Fresh buy signal': 2,
  'Fresh signal in an initial buy call': 1.7,
  'Continuation buy signal': 1.7,
  // code 2.5 — cautious variant of the above
  'Fresh buy signal (cautious)': 2.5,
  'Fresh signal in an initial buy call (cautious)': 2.5,
  'Extended buy signal (cautious)': 2.5
};
function sigStatusCode(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'number') return raw;
  const s = String(raw).trim();
  if (LEGACY_SIGNAL_STATUS_TO_CODE.hasOwnProperty(s)) return LEGACY_SIGNAL_STATUS_TO_CODE[s];
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}
function sigStatusLabel(code) {
  const v = sigStatusCode(code);
  if (v == null) return (code == null || code === '') ? null : String(code);
  return SIGNAL_STATUS_MAP.hasOwnProperty(v) ? SIGNAL_STATUS_MAP[v] : String(code);
}
// Short status text for narrow screens (the full label is still used on desktop and in the tooltip).
const SIGNAL_STATUS_SHORT = { 9: 'Closed', 4: 'Cautious', 3: 'Take profit', 2.5: 'Extended Buy', 1.7: 'Continue Buy', 1.5: 'Initial Buy', 1: 'Hold Trade', 0: 'No trade' };
function sigStatusShortLabel(raw) {
  const v = sigStatusCode(raw);
  return (v != null && SIGNAL_STATUS_SHORT.hasOwnProperty(v)) ? SIGNAL_STATUS_SHORT[v] : sigStatusLabel(raw);
}
function sigStatusPillClass(code) {
  const v = sigStatusCode(code);
  if (v === 1.5 || v === 1.7 || v === 1) return 'pill-good';   // Initial buy, Continuation buy, Hold trade
  if (v === 2.5 || v === 4 || v === 9) return 'pill-bad';     // Extended buy (cautious), Be cautious, Buy call closed
  return 'pill-neutral'; // 0 (No trade), 3 (Take some profit), and unrecognized values — orange
}
function fmtMarketCap(v) {
  const n = toNum(v);
  if (n == null) return '—';
  if (n >= 1e9) return Math.round(n/1e9).toLocaleString() + 'B';
  if (n >= 1e6) return Math.round(n/1e6).toLocaleString() + 'M';
  if (n >= 1e3) return Math.round(n/1e3).toLocaleString() + 'K';
  return Math.round(n).toLocaleString();
}
function fmtBig(v) {
  const n = toNum(v);
  if (n == null) return '—';
  const abs = Math.abs(n);
  if (abs >= 1e12) return (n/1e12).toFixed(2) + 'T';
  if (abs >= 1e9)  return (n/1e9).toFixed(2)  + 'B';
  if (abs >= 1e6)  return (n/1e6).toFixed(2)  + 'M';
  if (abs >= 1e3)  return (n/1e3).toFixed(1)  + 'K';
  return n.toFixed(0);
}
// ===== DIVIDEND YIELD SCALE =====
// Every other % column in SourceData is a fraction (0.12 = 12%) and fmtPct multiplies
// it by 100. The Div Y columns are stored as percent points (5.2 = 5.2%), so running
// them through fmtPct showed 520%. divYFrac() converts to the fraction scale the rest
// of the code expects, so the screen shows exactly what the sheet shows. The scale is
// worked out from the data itself (once per load): if no yield in the Latest Div Y Q
// column is above 1, the column is fractions (divide by 1); otherwise it is percent
// points (divide by 100).
let _divyScale = { ref: null, n: -1, div: 1 };
function divYDivisor() {
  const data = (typeof SOURCE_DATA !== 'undefined' && Array.isArray(SOURCE_DATA)) ? SOURCE_DATA : [];
  if (_divyScale.ref === data && _divyScale.n === data.length) return _divyScale.div;
  let max = 0;
  data.forEach(d => { const n = toNum(dget(d, 'Latest Div Y Q')); if (n != null && isFinite(n)) max = Math.max(max, Math.abs(n)); });
  _divyScale = { ref: data, n: data.length, div: max > 1 ? 100 : 1 };
  return _divyScale.div;
}
function divYFrac(v) { const n = toNum(v); return n == null ? null : n / divYDivisor(); }

function fmtPct(v, dec=1) {
  const n = toNum(v);
  if (n == null) return '—';
  return (n * 100).toFixed(dec) + '%';
}
function valColor(v) {
  const n = toNum(v);
  if (n == null) return '';
  return n > 0 ? 'positive' : n < 0 ? 'negative' : '';
}
function scoreColor(s) {
  const n = toNum(s);
  if (n == null) return '';
  return n >= 80 ? 'score-high' : n >= 40 ? 'score-mid' : 'score-low';
}
function trendIcon(curr, prev) {
  const a = toNum(curr), b = toNum(prev);
  if (a == null || b == null) return '';
  return a > b ? '<span class="up">▲</span>' : a < b ? '<span class="down">▼</span>' : '→';
}

/* ===================== PWA INSTALL (Add to Home Screen) ===================== */
let deferredInstallPrompt = null;
// Defer icon URI lookup until DOM is ready — querySelector fails mid-parse
let APP_ICON_DATAURI = '';

function isIOSDevice() {
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua);
  const isIPadOS13Up = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return isIOS || isIPadOS13Up;
}
function isStandaloneMode() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}
function isSafariBrowser() {
  const ua = navigator.userAgent || '';
  return /^((?!chrome|android|crios|fxios|edgios).)*safari/i.test(ua);
}
function isAndroidChrome() {
  const ua = navigator.userAgent || '';
  return /android/i.test(ua) && /chrome/i.test(ua) && !/edg/i.test(ua);
}

function showInstallButton() {
  const btn = document.getElementById('installAppBtn');
  if (btn && !isStandaloneMode()) btn.classList.add('show');
}
function hideInstallButton() {
  const btn = document.getElementById('installAppBtn');
  if (btn) btn.classList.remove('show');
}

// Capture beforeinstallprompt as early as possible — before app.js fully loads
// by also registering on window at module level AND storing on window immediately
if (typeof window._deferredInstallPrompt !== 'undefined') {
  // Event was captured by the early listener in index.html before app.js loaded
  deferredInstallPrompt = window._deferredInstallPrompt;
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  window._deferredInstallPrompt = e;
  showInstallButton();
});
window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  window._deferredInstallPrompt = null;
  hideInstallButton();
});

document.addEventListener('DOMContentLoaded', () => {
  // Resolve icon URI now that DOM is ready
  const iconEl = document.querySelector('link[rel="apple-touch-icon"]');
  if (iconEl) APP_ICON_DATAURI = iconEl.href;

  // Register service worker first — must be active before beforeinstallprompt fires
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./firebase-messaging-sw.js').then(() => {
      // After SW registered, check if prompt already captured
      if (!deferredInstallPrompt && window._deferredInstallPrompt) {
        deferredInstallPrompt = window._deferredInstallPrompt;
        showInstallButton();
      }
    }).catch(() => {});
  }

  if (isStandaloneMode()) { hideInstallButton(); return; }

  // iOS Safari — never fires beforeinstallprompt, show manual instructions button
  if (isIOSDevice() && isSafariBrowser()) { showInstallButton(); return; }

  // Android Chrome — show button; prompt will fire after SW is active
  if (isAndroidChrome()) { showInstallButton(); return; }

  // Desktop — show if prompt already captured
  if (window._deferredInstallPrompt) {
    deferredInstallPrompt = window._deferredInstallPrompt;
    showInstallButton();
  }
});

function handleInstallClick() {
  // Sync from window-level capture
  if (!deferredInstallPrompt && window._deferredInstallPrompt) {
    deferredInstallPrompt = window._deferredInstallPrompt;
  }

  // Android Chrome with prompt ready — fire directly, no modal
  if (isAndroidChrome() && deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.then(choice => {
      if (choice.outcome === 'accepted') {
        deferredInstallPrompt = null;
        window._deferredInstallPrompt = null;
        hideInstallButton();
      }
    });
    return;
  }

  // Android Chrome but prompt not yet ready — show instructions
  if (isAndroidChrome()) {
    const title = document.getElementById('installModalTitle');
    const body = document.getElementById('installModalBody');
    const steps = document.getElementById('installSteps');
    const cancelBtn = document.getElementById('installCancelBtn');
    const confirmBtn = document.getElementById('installConfirmBtn');
    title.textContent = 'Install Nexus PSX';
    body.textContent = 'Tap the menu button in Chrome and select:';
    steps.style.display = 'block';
    steps.innerHTML = '➊ Tap the <b>⋮ three-dot menu</b> in Chrome<br>'
      + '➋ Tap <b>"Install app"</b> or <b>"Add to Home screen"</b><br><br>'
      + 'The Nexus PSX icon will appear on your home screen and open full-screen.';
    cancelBtn.style.display = 'none';
    confirmBtn.textContent = 'Got it';
    confirmBtn.onclick = closeInstallModal;
    document.getElementById('installModal').classList.add('show');
    return;
  }

  const iconImg = document.getElementById('installIconPreview');
  if (iconImg) iconImg.src = APP_ICON_DATAURI;
  const title = document.getElementById('installModalTitle');
  const body = document.getElementById('installModalBody');
  const steps = document.getElementById('installSteps');
  const cancelBtn = document.getElementById('installCancelBtn');
  const confirmBtn = document.getElementById('installConfirmBtn');

  if (isIOSDevice()) {
    title.textContent = 'Add Nexus PSX to Home Screen';
    body.textContent = "Follow these steps in Safari:";
    steps.style.display = 'block';
    steps.innerHTML = '➊ Tap the <b>Share</b> icon (square with arrow) in Safari toolbar<br>'
      + '➋ Scroll and tap <b>"Add to Home Screen"</b><br>'
      + '➌ Tap <b>"Add"</b> in the top-right corner';
    cancelBtn.style.display = 'none';
    confirmBtn.textContent = 'Got it';
    confirmBtn.onclick = closeInstallModal;
  } else if (deferredInstallPrompt) {
    title.textContent = 'Install Nexus PSX?';
    body.textContent = 'Add to your home screen for quick, full-screen access.';
    steps.style.display = 'none';
    cancelBtn.style.display = '';
    confirmBtn.textContent = 'Install';
    confirmBtn.onclick = confirmInstall;
  } else {
    title.textContent = 'Install Nexus PSX';
    body.textContent = "Use your browser's built-in install option:";
    steps.style.display = 'block';
    steps.innerHTML = '<b>Desktop Chrome/Edge:</b> click the install icon (⊕) in the address bar.';
    cancelBtn.style.display = 'none';
    confirmBtn.textContent = 'Got it';
    confirmBtn.onclick = closeInstallModal;
  }
  document.getElementById('installModal').classList.add('show');
}

function closeInstallModal() {
  document.getElementById('installModal').classList.remove('show');
}

async function confirmInstall() {
  closeInstallModal();
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  const choice = await deferredInstallPrompt.userChoice;
  if (choice && choice.outcome === 'accepted') {
    hideInstallButton();
  }
  deferredInstallPrompt = null;
}




// ===== Ticker column repair for Excel uploads =====
const TICKER_HEADER_NAMES = new Set(['ticker', 'tickers', 'tickersymbol', 'symbol', 'symbols', 'code', 'scrip', 'scripcode', 'stockcode']);
const tickerHeaderKey = k => String(k).replace(/[\u200B-\u200D\uFEFF\u00A0\s_.\-]/g, '').toLowerCase();

// Returns rows whose ticker column is named exactly "Ticker" (renaming a near-miss header such as
// "Symbol", "TICKER " or one with hidden characters), or null if no ticker column can be identified.
function ensureTickerColumn(rows) {
  if (!rows || !rows.length) return rows;
  const keys = Object.keys(rows[0]);
  if (keys.includes('Ticker')) return rows;
  let key = keys.find(k => TICKER_HEADER_NAMES.has(tickerHeaderKey(k)));
  if (!key) {
    // Last resort: the first column, if its values look like PSX tickers (HUBC, FCCL, KSE100 …)
    const first = keys[0];
    const vals = rows.map(r => r[first]).filter(v => v != null && v !== '');
    const looksLikeTicker = v => typeof v === 'string' && /^[A-Za-z0-9&.\-]{2,12}$/.test(v.trim());
    if (vals.length && vals.filter(looksLikeTicker).length / vals.length >= 0.8) key = first;
  }
  if (!key) return null;
  return rows.map(r => {
    const o = {};
    for (const [k, v] of Object.entries(r)) o[k === key ? 'Ticker' : k] = (k === key && typeof v === 'string') ? v.trim() : v;
    return o;
  });
}

function handleExcelUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';
  showOverlay('Reading Excel file...');

  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      showOverlay('Parsing SourceData sheet...');
      const wb = XLSX.read(e.target.result, {type: 'binary'});

      // Match the sheet forgivingly: "SourceData", "Source Data", "source_data", "SourceData " …
      const normName = n => String(n).toLowerCase().replace(/[^a-z0-9]/g, '');
      const sheetName =
           wb.SheetNames.find(n => normName(n) === 'sourcedata')
        || wb.SheetNames.find(n => normName(n).includes('source') && normName(n).includes('data'))
        || (wb.SheetNames.length === 1 ? wb.SheetNames[0] : null);
      if (!sheetName) {
        hideOverlay();
        showModalError('Sheet Not Found', `Could not find a sheet named "SourceData" in this file.`,
          `Sheets found: ${wb.SheetNames.join(', ')}`);
        return;
      }

      showOverlay('Processing ' + sheetName + '...');
      const ws = wb.Sheets[sheetName];

      // raw:true keeps numbers as numbers, dates as Date objects
      let rows = XLSX.utils.sheet_to_json(ws, {raw: true, defval: null});

      // The app needs a column called exactly "Ticker". Repair near-misses ("Symbol", "TICKER ",
      // hidden characters …); if the table doesn't start in row 1, find the real header row first.
      let fixed = rows.length ? ensureTickerColumn(rows) : rows;
      if (!rows.length || !fixed) {
        const grid = XLSX.utils.sheet_to_json(ws, {header: 1, raw: true, defval: null});
        const headerIdx = grid.slice(0, 30).findIndex(r => (r || []).some(c => typeof c === 'string' && TICKER_HEADER_NAMES.has(tickerHeaderKey(c))));
        if (headerIdx > 0) {
          rows = XLSX.utils.sheet_to_json(ws, {raw: true, defval: null, range: headerIdx});
          fixed = rows.length ? ensureTickerColumn(rows) : rows;
        }
      }
      if (rows.length && !fixed) {
        hideOverlay();
        showModalError('Ticker Column Not Found', `The sheet "${sheetName}" has no column the app can use as "Ticker".`,
          `First columns found: ${Object.keys(rows[0]).slice(0, 12).join(' | ')}`);
        return;
      }
      rows = fixed || rows;

      if (!rows || rows.length === 0) {
        hideOverlay();
        showModalError('Empty Sheet', 'The SourceData sheet appears to be empty.', '');
        return;
      }

      showOverlay('Updating dashboard...');

      // Normalize values: convert Date objects to YYYY-MM-DD strings, keep numbers as-is
      const cleaned = rows.map(row => {
        const r = {};
        for (const [k, v] of Object.entries(row)) {
          if (v === null || v === undefined || v === '') { r[k] = null; continue; }
          if (v instanceof Date) {
            // Format as YYYY-MM-DD
            const y = v.getFullYear();
            const m = String(v.getMonth()+1).padStart(2,'0');
            const d2 = String(v.getDate()).padStart(2,'0');
            r[k] = `${y}-${m}-${d2}`;
            continue;
          }
          // SheetJS date serial numbers for date columns (e.g. Last Period End Date).
          // "Signal date" stores YYYYMMDD integers, NOT Excel serials — skip it.
          // For real serial columns, serial 0 = blank cell → null, not "1900-01-00".
          if (typeof v === 'number' && k.toLowerCase().includes('date') && !k.toLowerCase().includes('signal')) {
            if (v === 0) { r[k] = null; continue; }
            try {
              const d2 = XLSX.SSF.parse_date_code(v);
              r[k] = `${d2.y}-${String(d2.m).padStart(2,'0')}-${String(d2.d).padStart(2,'0')}`;
            } catch(e) { r[k] = v; }
            continue;
          }
          r[k] = v;
        }
        return r;
      });

      SOURCE_DATA.length = 0;
      cleaned.forEach(r => {
        delete r['Addon Signal'];
        SOURCE_DATA.push(r);
      });

      computeSectorDataFromSource();
      DATA_AS_OF_DATE = new Date().toISOString().slice(0,10);

      reinitDashboard(file.name);
      hideOverlay();

      // Show Save button
      document.getElementById('saveBtn').style.display = 'inline-flex';

      // Gather stats for confirmation modal
      const companies = cleaned.filter(d => d.Ticker && d.Ticker !== '0' && d.Ticker !== 0).length;
      const sectors = new Set(cleaned.map(d => d.Sector).filter(Boolean)).size;
      const cols = Object.keys(cleaned[0] || {}).length;
      const periods = cleaned.map(d => d['Last Period End Date']).filter(Boolean);
      const latestPeriod = periods.sort().reverse()[0] || '—';
      const periodShort = String(latestPeriod).substring(0,10);

      showModalSuccess(
        `${file.name}`,
        companies, sectors, cols, periodShort
      );

    } catch(err) {
      hideOverlay();
      showModalError('Upload Failed', 'An error occurred while reading the file.', err.message);
      console.error(err);
    }
  };
  reader.onerror = () => { hideOverlay(); showModalError('Read Error', 'Could not read the file.', ''); };
  reader.readAsBinaryString(file);
}

function updateDataBadges(timestampMs) {
  const tickerCount = SOURCE_DATA.filter(d => d.Ticker && d.Ticker !== '0' && d.Ticker !== 0).length;
  setEl('lastUpdated', `DATA: ${tickerCount} COMPANIES`);

  const now = timestampMs ? new Date(timestampMs) : new Date();
  const pad = n => String(n).padStart(2,'0');
  const months2 = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const dateStr = `${pad(now.getDate())} ${months2[now.getMonth()]} ${now.getFullYear()}`;
  const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const badge = document.getElementById('lastUploadedBadge');
  if (badge) { badge.textContent = `🕐 Updated: ${dateStr} ${timeStr}`; badge.style.display = ''; }
}

function reinitDashboard(filename) {
  // Switch to company tab first so all DOM elements exist and are visible
  switchTab('company');

  buildColMap(SOURCE_DATA);
  allTickers = SOURCE_DATA
    .filter(d => d.Ticker && d.Ticker !== '0' && d.Ticker !== 0)
    .map(d => ({ticker: String(d.Ticker), name: String(d.Name || ''), score: d['total improvement'] || 0, raw: d}))
    .sort((a,b) => b.score - a.score);

  updateDataBadges();
  // Admin just uploaded fresh data — re-check for any stocks that changed
  // into a buy signal as of this update.
  if (typeof window.checkFreshSignalsToday === 'function') window.checkFreshSignalsToday();

  const match = (filename||'').match(/(\d{4})(\d{2})(\d{2})/);
  if (match) {
    const months = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
    setEl('dataDateBadge', `PSX · ${months[parseInt(match[2])-1]} ${match[1]}`);
  }

  screenerData = SOURCE_DATA
    .filter(d => d.Ticker && d.Ticker !== '0' && d.Ticker !== 0)
    .map(d => {
      const row = {...d, Ticker: String(d.Ticker), Name: String(d.Name||''), Index: String(d.Index||'')};
      delete row['Addon Signal'];
      return row;
    });

  allSectors = [...new Set(SOURCE_DATA.filter(d=>d.Sector && d.Sector!=='0').map(d=>d.Sector))].sort();
  // Build as [{value: ticker, label: ticker, name: company}] so Comparison
  // filter can search by both ticker symbol and company name.
  allTickersList = SOURCE_DATA
    .filter(d => d.Ticker && d.Ticker !== '0' && d.Ticker !== 0)
    .map(d => ({ value: String(d.Ticker), label: String(d.Ticker), name: String(d.Name || '') }))
    .sort((a, b) => a.value.localeCompare(b.value))
    .filter((t, i, arr) => i === 0 || arr[i-1].value !== t.value);
  const allIdx = new Set();
  SOURCE_DATA.forEach(d => { if(d.Index) String(d.Index).split(',').forEach(i => allIdx.add(i.trim())); });
  allIndicesList = [...allIdx].filter(i=>i&&i!=='0').sort();
  resetMselFilters();

  const ts = document.getElementById('tickerSearch');
  if (ts) ts.value = '';
  const cl = document.getElementById('currentTickerLabel');
  if (cl) cl.innerHTML = 'Selected: <span>—</span>';

  if (allTickers.length > 0) pickTicker(allTickers[0].ticker);

  filterScreener();

  if (charts['sectors']) { charts['sectors'].destroy(); delete charts['sectors']; }
  buildSectorChart();
  buildSectorTable();
  buildMarketTicker();
  buildTopTab();
  setTimeout(buildHomeTab, 0);
  if (typeof applyNemiVisibility === 'function') applyNemiVisibility(window._psxCurrentEmail || '');
}

function showOverlay(msg) {
  document.getElementById('uploadMsg').textContent = msg;
  document.getElementById('uploadOverlay').classList.add('show');
}
function hideOverlay() {
  document.getElementById('uploadOverlay').classList.remove('show');
}

function showModalSuccess(filename, companies, sectors, cols, latestPeriod) {
  document.getElementById('modalIcon').textContent = '✅';
  document.getElementById('modalTitle').className = 'modal-title success';
  document.getElementById('modalTitle').textContent = 'Data Loaded Successfully';
  document.getElementById('modalBody').textContent = `File "${filename}" has been parsed and the dashboard is now showing the latest data.`;
  document.getElementById('statCompanies').textContent = companies;
  document.getElementById('statSectors').textContent = sectors;
  document.getElementById('statColumns').textContent = cols;
  document.getElementById('statLatestPeriod').textContent = latestPeriod;
  document.getElementById('modalStats').style.display = 'grid';
  document.getElementById('modalErrorDetail').style.display = 'none';
  document.getElementById('confirmModal').classList.add('show');
}

function showModalError(title, body, detail) {
  document.getElementById('modalIcon').textContent = '❌';
  document.getElementById('modalTitle').className = 'modal-title error';
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').textContent = body;
  document.getElementById('modalStats').style.display = 'none';
  if (detail) {
    document.getElementById('modalErrorDetail').textContent = detail;
    document.getElementById('modalErrorDetail').style.display = 'block';
  } else {
    document.getElementById('modalErrorDetail').style.display = 'none';
  }
  document.getElementById('confirmModal').classList.add('show');
}

// ===== DATA MENU =====

function positionDataMenuMobile(menu, btn) {
  // On narrow screens the header wraps, so the menu's normal CSS
  // (position:absolute; right:0 relative to the button) can end up
  // partially off-screen. Switch to position:fixed and clamp it
  // within the viewport instead.
  if (window.innerWidth > 768) {
    menu.style.position = '';
    menu.style.top = '';
    menu.style.left = '';
    menu.style.right = '';
    menu.style.width = '';
    menu.style.minWidth = '';
    return;
  }
  const rect = btn.getBoundingClientRect();
  const menuWidth = Math.min(240, window.innerWidth - 24);
  let left = rect.right - menuWidth;
  left = Math.max(12, Math.min(left, window.innerWidth - menuWidth - 12));
  let top = rect.bottom + 8;
  const maxTop = window.innerHeight - 16;
  menu.style.position = 'fixed';
  menu.style.width = menuWidth + 'px';
  menu.style.minWidth = 'unset';
  menu.style.left = left + 'px';
  menu.style.right = 'auto';
  menu.style.top = Math.min(top, maxTop) + 'px';
}

function toggleDataMenu() {
  dataMenuOpen = !dataMenuOpen;
  const menu = document.getElementById('dataMenu');
  const chevron = document.getElementById('dataMenuChevron');
  const btn = document.getElementById('dataMenuBtn');
  if (dataMenuOpen) {
    menu.style.display = 'block';
    positionDataMenuMobile(menu, btn);
    chevron.style.transform = 'rotate(180deg)';
    btn.style.borderColor = 'var(--accent)';
    btn.style.color = 'var(--accent)';
  } else {
    menu.style.display = 'none';
    chevron.style.transform = '';
    btn.style.borderColor = 'var(--border)';
    btn.style.color = 'var(--text2)';
  }
}

function closeDataMenu() {
  dataMenuOpen = false;
  const menu = document.getElementById('dataMenu');
  const chevron = document.getElementById('dataMenuChevron');
  const btn = document.getElementById('dataMenuBtn');
  if (menu) menu.style.display = 'none';
  if (chevron) chevron.style.transform = '';
  if (btn) { btn.style.borderColor = 'var(--border)'; btn.style.color = 'var(--text2)'; }
}

window.addEventListener('resize', () => {
  if (dataMenuOpen) {
    const menu = document.getElementById('dataMenu');
    const btn = document.getElementById('dataMenuBtn');
    if (menu && btn) positionDataMenuMobile(menu, btn);
  }
});

// Close menu when clicking outside
document.addEventListener('click', function(e) {
  const btn = document.getElementById('dataMenuBtn');
  const menu = document.getElementById('dataMenu');
  if (dataMenuOpen && btn && menu && !btn.contains(e.target) && !menu.contains(e.target)) {
    closeDataMenu();
  }
});

// Smart default for the price-data date prompt below: if today is a
// weekend, the most recent trading day was Friday, not today. This is only
// a starting guess — the admin can (and for a stale/delayed data pull,
// should) override it, since there's no way to reliably auto-detect the
// true date of the embedded prices from the data itself.
function computeDefaultPriceDate() {
  const d = new Date();
  const day = d.getUTCDay(); // 0=Sun ... 6=Sat
  if (day === 0) d.setUTCDate(d.getUTCDate() - 2);      // Sunday → Friday
  else if (day === 6) d.setUTCDate(d.getUTCDate() - 1); // Saturday → Friday
  return d.toISOString().slice(0,10);
}

function saveDataJson() {
  // Primary, lightweight save: just the data, not the whole app shell.
  // Push the resulting data.json to replace the one your live site fetches —
  // the HTML itself never needs to change for a routine data update.
  closeDataMenu();
  // priceDate is what the Portfolio's Day P&L calc uses to decide whether a
  // lot was bought "today" (same trading session as this price data) or
  // earlier. It's deliberately asked for explicitly rather than derived
  // from updatedAt (= merely when this file happened to be saved) — those
  // two can easily diverge, e.g. saving on a weekend, saving a slightly
  // delayed data pull, or re-saving without fresh prices — and getting it
  // wrong there is exactly what caused Day P&L to silently fall back to the
  // raw market Day Change% instead of a same-day-purchase-aware figure.
  const guess = computeDefaultPriceDate();
  const input = prompt(
    'What trading day do these prices represent? (YYYY-MM-DD)\n\n' +
    'This does not have to be today — e.g. if you\'re saving on a weekend/holiday, or the data pull is a day or two behind, enter the actual last trading day the prices reflect. Used for accurate Day P&L in Portfolio.',
    guess
  );
  const priceDate = (input && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) ? input.trim() : guess;
  const payload = JSON.stringify({ source: SOURCE_DATA, sector: SECTOR_DATA, updatedAt: Date.now(), priceDate });
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'data.json';
  a.click();
  URL.revokeObjectURL(url);
}

function saveHtmlFile() {
  // Close the data menu before capturing HTML so it doesn't stay open on reopen
  closeDataMenu();

  // Get the current page HTML
  const html = document.documentElement.outerHTML;

  // Find the SOURCE_DATA placeholder and replace with current data
  const dataJson = JSON.stringify(SOURCE_DATA, null, 0);
  let updated = html.replace(
    /const SOURCE_DATA\s*=\s*\[[\s\S]*?\];/,
    `const SOURCE_DATA = ${dataJson};`
  );

  // Also embed SECTOR_DATA so it persists across reopens
  const sectorJson = JSON.stringify(SECTOR_DATA, null, 0);
  updated = updated.replace(
    /let SECTOR_DATA\s*=\s*\[[\s\S]*?\];/,
    `let SECTOR_DATA = ${sectorJson};`
  );

  // Trigger download
  const blob = new Blob([updated], {type: 'text/html'});
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  const badge = (document.getElementById('dataDateBadge')?.textContent || '').replace('PSX · ','').replace(' ','').toLowerCase();
  a.href     = url;
  a.download = `FS_Dashboard_${badge || 'updated'}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

function closeModal() {
  document.getElementById('confirmModal').classList.remove('show');
}

// ===== STARTUP =====
(function() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  fetch('./data.json?t=' + Date.now(), { signal: controller.signal })
    .then(r => r.json())
    .then(data => {
      clearTimeout(timeout);
      SOURCE_DATA.length = 0;
      (data.source || []).forEach(d => SOURCE_DATA.push(d));
      // priceDate (explicitly confirmed by the admin at save time — see
      // saveDataJson()) is preferred over updatedAt, which only records when
      // the file was saved, not which trading day's prices it contains —
      // those can diverge (weekend saves, delayed data pulls, re-saves).
      // Falls back to updatedAt, then the device clock, for older data.json
      // files saved before priceDate existed.
      DATA_AS_OF_DATE = data.priceDate || (data.updatedAt ? new Date(data.updatedAt).toISOString().slice(0,10) : new Date().toISOString().slice(0,10));
      computeSectorDataFromSource();
      init();
      updateDataBadges(data.updatedAt);
      if (window.RS) window.RS.refresh();   // news/briefings need SOURCE_DATA for ticker matching
      if (typeof window.checkFreshSignalsToday === 'function') window.checkFreshSignalsToday();
    })
    .catch(err => {
      clearTimeout(timeout);
      const msg = err.name === 'AbortError'
        ? 'Data load timed out — please refresh the page.'
        : 'Failed to load data — please refresh the page.';
      console.error(msg, err);
      const el = document.getElementById('screenerCount');
      if (el) el.textContent = msg;
      init();
      updateDataBadges();
    });
})();
// ===== SHARE FUNCTIONALITY =====
const PORTAL_URL = 'https://Nexus-PSX.github.io/Nexus-PSX/';

function getShareText() {
  const ticker = (document.getElementById('currentTickerLabel')?.querySelector('span')?.textContent || '').trim();
  const score  = document.getElementById('ciScore')?.textContent?.trim() || '';
  const name   = document.getElementById('ciName')?.textContent?.trim() || '';
  const sector = document.getElementById('ciSector')?.textContent?.trim() || '';
  const period = document.getElementById('ciPeriod')?.textContent?.trim() || '';
  const hint   = document.getElementById('ciScoreHint')?.textContent?.trim() || '';
  return { ticker, score, name, sector, period, hint };
}

function toggleShareMenu() {
  const menu = document.getElementById('shareMenu');
  const isOpen = menu.style.display !== 'none';
  if (isOpen) { menu.style.display = 'none'; return; }

  // Refresh share menu header
  const { ticker, score } = getShareText();
  const sc = parseFloat(score) >= 70 ? 'var(--success)' : parseFloat(score) >= 40 ? 'var(--warn)' : 'var(--danger)';
  document.getElementById('shareMenuTitle').innerHTML =
    `Share <span style="color:var(--accent3)">${ticker}</span> · Financial Score <span style="color:${sc}">${score}</span>`;
  menu.style.display = 'block';

  // Close on outside click
  setTimeout(() => {
    document.addEventListener('click', function _close(e) {
      if (!e.target.closest('#shareMenu') && !e.target.closest('#shareBtn')) {
        menu.style.display = 'none';
        document.removeEventListener('click', _close);
      }
    });
  }, 10);
}

function buildShareMessage() {
  const { ticker, score, name, sector, period, hint } = getShareText();
  return `📊 ${ticker} — ${name}\n🏭 ${sector}\n📅 Period: ${period}\n⭐ Financial Score: ${score} ${hint}\n\nFull analysis: ${PORTAL_URL}`;
}

// ===== SCREENSHOT ENGINE =====
// Captures the live #tab-company element directly so canvas charts render correctly.
// Returns a Promise<dataURL string>.
async function captureCompanyScreenshot() {
  const target = document.getElementById('tab-company');
  if (!target) throw new Error('Company tab not found');

  const { ticker, score, name, sector, period, hint } = getShareText();
  const sc = parseFloat(score) >= 70 ? '#2ed573' : parseFloat(score) >= 40 ? '#f5a623' : '#ff4757';

  // --- Prep: temporarily make the full tab visible and remove scroll clamps ---
  const prevDisplay  = target.style.display;
  const prevOverflow = target.style.overflow;
  target.style.display  = 'block';
  target.style.overflow = 'visible';

  // Expand any scroll-clipped children
  const scrollEls = target.querySelectorAll('[style*="overflow"]');
  const scrollSaved = [];
  scrollEls.forEach(el => {
    scrollSaved.push({ el, ov: el.style.overflow, mh: el.style.maxHeight, oy: el.style.overflowY });
    el.style.overflow  = 'visible';
    el.style.maxHeight = 'none';
    el.style.overflowY = 'visible';
  });

  // Hide the share dropdown while capturing
  const shareMenu = document.getElementById('shareMenu');
  shareMenu.style.display = 'none';

  // Inject a temporary footer watermark inside the tab
  const footer = document.createElement('div');
  footer.id = '_ssFooter';
  footer.style.cssText = `
    display:flex; justify-content:space-between; align-items:center;
    padding:10px 4px 6px; margin-top:12px;
    border-top:1px solid #21262d;
    font-family:'IBM Plex Mono',monospace; font-size:11px;
  `;
  footer.innerHTML = `
    <span style="color:#484f58;">PSX Corporate Financial Performance Dashboard · ${ticker} · Financial Score <span style="color:${sc}">${score}</span> ${hint}</span>
    <span style="color:#4d94ff;">${PORTAL_URL}</span>
  `;
  target.appendChild(footer);

  // Give browser a frame to settle layout
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

  let dataUrl;
  try {
    const canvas = await html2canvas(target, {
      backgroundColor: '#0d1117',
      scale: 1.5,
      useCORS: true,
      allowTaint: true,
      logging: false,
      scrollX: 0,
      scrollY: 0,
      windowWidth:  target.scrollWidth  + 48,
      windowHeight: target.scrollHeight + 48,
    });
    dataUrl = canvas.toDataURL('image/png');
  } finally {
    // --- Restore everything regardless of success/failure ---
    target.style.display  = prevDisplay;
    target.style.overflow = prevOverflow;
    scrollEls.forEach((el, i) => {
      el.style.overflow  = scrollSaved[i].ov;
      el.style.maxHeight = scrollSaved[i].mh;
      el.style.overflowY = scrollSaved[i].oy;
    });
    target.removeChild(footer);
  }

  return dataUrl;
}

// Shared loading state helper
function setShareBtnLoading(id, loading) {
  const btn = document.getElementById(id);
  if (!btn) return;
  if (loading) {
    btn._origHtml = btn.innerHTML;
    btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--warn)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> Capturing…`;
    btn.disabled = true;
  } else {
    if (btn._origHtml) btn.innerHTML = btn._origHtml;
    btn.disabled = false;
  }
}

async function shareScreenshot() {
  document.getElementById('shareMenu').style.display = 'none';
  setShareBtnLoading('screenshotBtn', true);
  try {
    const { ticker, period } = getShareText();
    const dataUrl = await captureCompanyScreenshot();
    const link = document.createElement('a');
    link.download = `PSX_${ticker}_${period || 'analysis'}.png`;
    link.href = dataUrl;
    link.click();
    const btn = document.getElementById('screenshotBtn');
    if (btn) {
      btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--success)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg> Saved!`;
      setTimeout(() => setShareBtnLoading('screenshotBtn', false), 2000);
    }
  } catch(err) {
    console.error('Screenshot error:', err);
    setShareBtnLoading('screenshotBtn', false);
    showToast('Screenshot failed — try in Chrome/Edge');
  }
}

async function shareToWhatsApp() {
  document.getElementById('shareMenu').style.display = 'none';
  setShareBtnLoading('whatsappBtn', true);
  try {
    const { ticker, score, name, sector, period, hint } = getShareText();
    const dataUrl = await captureCompanyScreenshot();
    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], `PSX_${ticker}.png`, { type: 'image/png' });
    const msg  = `📊 ${ticker} — ${name}\n🏭 ${sector}\n📅 ${period} · Financial Score ${score} ${hint}\n🔗 ${PORTAL_URL}`;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], text: msg });
    } else {
      // Fallback: download image + open WhatsApp with text
      const a = document.createElement('a');
      a.href = dataUrl; a.download = `PSX_${ticker}.png`; a.click();
      setTimeout(() => window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank'), 600);
    }
  } catch(err) {
    if (err.name !== 'AbortError') showToast('WhatsApp share failed');
  } finally {
    setShareBtnLoading('whatsappBtn', false);
  }
}

async function shareToTwitter() {
  document.getElementById('shareMenu').style.display = 'none';
  setShareBtnLoading('twitterBtn', true);
  try {
    const { ticker, score, hint } = getShareText();
    const dataUrl = await captureCompanyScreenshot();
    // Download screenshot then open Twitter compose
    const a = document.createElement('a');
    a.href = dataUrl; a.download = `PSX_${ticker}.png`; a.click();
    const text = `📊 ${ticker} · Financial Score ${score} ${hint}\n${PORTAL_URL}`;
    setTimeout(() => window.open('https://twitter.com/intent/tweet?text=' + encodeURIComponent(text), '_blank'), 700);
  } catch(err) {
    showToast('Screenshot failed');
  } finally {
    setShareBtnLoading('twitterBtn', false);
  }
}

async function shareToLinkedIn() {
  document.getElementById('shareMenu').style.display = 'none';
  setShareBtnLoading('linkedinBtn', true);
  try {
    const { ticker, score, name, sector, period, hint } = getShareText();
    const dataUrl = await captureCompanyScreenshot();
    const a = document.createElement('a');
    a.href = dataUrl; a.download = `PSX_${ticker}.png`; a.click();
    setTimeout(() => window.open('https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(PORTAL_URL), '_blank'), 700);
  } catch(err) {
    showToast('Screenshot failed');
  } finally {
    setShareBtnLoading('linkedinBtn', false);
  }
}

async function copyShareLink() {
  document.getElementById('shareMenu').style.display = 'none';
  setShareBtnLoading('copyLinkBtn', true);
  try {
    const { ticker, score, name, sector, period, hint } = getShareText();
    const dataUrl = await captureCompanyScreenshot();
    // Try clipboard write with image
    try {
      const blob = await (await fetch(dataUrl)).blob();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showToast('📋 Screenshot copied to clipboard!');
    } catch {
      // Fallback: copy text + download image
      const msg = `📊 ${ticker} — ${name}\n🏭 ${sector}\n📅 ${period} · Financial Score ${score} ${hint}\n🔗 ${PORTAL_URL}`;
      await navigator.clipboard.writeText(msg);
      const a = document.createElement('a');
      a.href = dataUrl; a.download = `PSX_${ticker}.png`; a.click();
      showToast('Link copied · Screenshot saved');
    }
  } catch(err) {
    showToast('Copy failed');
  } finally {
    setShareBtnLoading('copyLinkBtn', false);
  }
}

// ===== KPI SUMMARY TICKER + SCORE BADGE =====
function updateKpiBadge() {
  try {
    const ticker = (document.getElementById('currentTickerLabel')?.querySelector('span')?.textContent || '').trim();
    const score  = parseFloat(document.getElementById('ciScore')?.textContent) || 0;
    const tickerEl = document.getElementById('kpiTickerBadge');
    const scoreEl  = document.getElementById('kpiScoreBadge');
    if (!tickerEl || !scoreEl) return;
    tickerEl.textContent = ticker;
    const sc = score >= 80 ? 'var(--success)' : score >= 40 ? 'var(--warn)' : 'var(--danger)';
    scoreEl.innerHTML = `• <span style="color:${sc};font-weight:700">Fin. Score ${score}</span>`;

    // Also sync share menu button ticker badge
    const shareMenuTitle = document.getElementById('shareMenuTitle');
    if (shareMenuTitle && document.getElementById('shareMenu').style.display === 'none') {
      shareMenuTitle.innerHTML = `Share <span style="color:var(--accent3)">${ticker}</span> · Fin. Score <span style="color:${sc}">${score}</span>`;
    }
  } catch(e) {}
}
updateKpiBadge();
setInterval(updateKpiBadge, 800);
window.addEventListener('load', updateKpiBadge);









// ===== HOME TAB =====
// ===== HOME TAB =====
function buildHomeTab() {
  const el = document.getElementById('tab-home');
  if (!el) return;
  if (!SOURCE_DATA || !SOURCE_DATA.length) {
    el.innerHTML = '<div style="padding:40px;text-align:center;color:var(--text2);">Loading data…</div>';
    return;
  }

  const toN = v => { const n = parseFloat(v); return isNaN(n) ? null : n; };
  const fmtPct  = v => v == null ? '—' : (v>=0?'+':'') + v.toFixed(2) + '%';
  const fmtChgA = v => v == null ? '—' : (v>=0?'+':'') + v.toFixed(2);
  const fmtPx   = v => v == null ? '—' : Number(v.toFixed(2)).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
  const clr     = v => v == null ? 'var(--text2)' : v > 0 ? 'var(--success)' : v < 0 ? 'var(--danger)' : 'var(--text2)';
  const mono    = "font-family:'IBM Plex Mono',monospace;";
  const avg = (arr, field) => {
    const vals = arr.map(d => toN(d[field])).filter(v => v !== null);
    return vals.length ? vals.reduce((a,b)=>a+b,0)/vals.length : null;
  };
  // Look up index tickers directly from SOURCE_DATA rows
  function getIdx(ticker) {
    return SOURCE_DATA.find(d => String(d.Ticker||'').toUpperCase() === ticker.toUpperCase()) || null;
  }
  const valid = SOURCE_DATA.filter(d => d.Ticker && d.Ticker !== '0' && d.Ticker !== 0);

  // ── Row 1: Market Pulse ───────────────────────────────────────────────────
  const _kse100 = getIdx('KSE100');
  const _kse30  = getIdx('KSE30');
  const _kmi30  = getIdx('KMI30');
  const _psxdiv = getIdx('PSXDIV20');

  const kse100_px  = toN(_kse100?.['Price']);
  const kse100_chg = toN(_kse100?.['Day Change']);
  const kse100_1d  = toN(_kse100?.['Day Change %']);

  const kse30_px   = toN(_kse30?.['Price']);
  const kse30_chg  = toN(_kse30?.['Day Change']);
  const kse30_1d   = toN(_kse30?.['Day Change %']);

  const kmi30_px   = toN(_kmi30?.['Price']);
  const kmi30_chg  = toN(_kmi30?.['Day Change']);
  const kmi30_1d   = toN(_kmi30?.['Day Change %']);

  const psxdiv_px  = toN(_psxdiv?.['Price']);
  const psxdiv_chg = toN(_psxdiv?.['Day Change']);
  const psxdiv_1d  = toN(_psxdiv?.['Day Change %']);
  const advances   = valid.filter(d => toN(d['Day Change %']) > 0).length;
  const declines   = valid.filter(d => toN(d['Day Change %']) < 0).length;

  const idxCard = (label, px, chg, pct, sub) => `
    <div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:14px 16px;flex:1;min-width:160px;">
      <div style="font-size:11px;color:var(--text2);font-weight:700;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;">${label}</div>
      <div style="font-size:20px;font-weight:700;color:var(--text);${mono}margin-bottom:4px;">${px}</div>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
        <span style="font-size:13px;font-weight:600;color:${clr(pct)};${mono}">${fmtChgA(chg)}</span>
        <span style="font-size:13px;font-weight:700;color:${clr(pct)};${mono}">${fmtPct(pct)}</span>
      </div>
      <div style="font-size:10px;color:var(--text3);margin-top:3px;">${sub}</div>
    </div>`;

  const pulseCard = (label, val, color, sub='') => `
    <div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:14px 16px;min-width:110px;flex:1;">
      <div style="font-size:11px;color:var(--text2);font-weight:600;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:4px;">${label}</div>
      <div style="font-size:22px;font-weight:700;color:${color};${mono}">${val}</div>
      ${sub ? `<div style="font-size:11px;color:var(--text3);margin-top:2px;">${sub}</div>` : ''}
    </div>`;

  const pulseRow = `
    <div class="home-section">
      <div class="home-section-label">Market Pulse<span class="home-section-sub">— major indices and today's advance/decline count</span></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
      ${idxCard('KSE 100',   fmtPx(kse100_px),  kse100_chg,  kse100_1d,  'KSE 100 Index')}
      ${idxCard('KSE 30',    fmtPx(kse30_px),   kse30_chg,   kse30_1d,   'KSE 30 Index')}
      ${idxCard('KMI 30',    fmtPx(kmi30_px),   kmi30_chg,   kmi30_1d,   'Shariah Index')}
      ${idxCard('PSX DIV 20',fmtPx(psxdiv_px),  psxdiv_chg,  psxdiv_1d,  'Dividend Index')}
      ${pulseCard('Advances', advances, 'var(--success)', 'Stocks up today')}
      ${pulseCard('Declines', declines, 'var(--danger)',  'Stocks down today')}
      </div>
    </div>
    <div class="home-section-divider"></div>`;

  // ── Row 2: Sector Bar Chart + Top 5 cards ────────────────────────────────
  const companies = SOURCE_DATA.filter(d => d.Ticker && d.Ticker !== '0' && d.Ticker !== 0);
  const bySector = {};
  companies.forEach(d => {
    const s = (d.Sector||'').trim();
    if (!s) return;
    if (!bySector[s]) bySector[s] = [];
    bySector[s].push(d);
  });
  const sectorData = Object.entries(bySector).map(([s, rows]) => ({
    name: s,
    day:   avg(rows, 'Day Change %'),
    score: avg(rows, 'total improvement'),
    cos:   rows.length,
    ytd:   avg(rows, 'YTD Return %'),
  })).sort((a,b) => (b.day||0) - (a.day||0));

  const top5 = sectorData.slice(0, 5);
  const top5Cards = top5.map(s => `
    <div onclick="drillSectorToScreener('${s.name.replace(/'/g,"\\'")}');switchTab('screener')"
      style="cursor:pointer;background:var(--surface);border:1px solid var(--border);border-left:4px solid ${s.day>=0?'var(--success)':'var(--danger)'};border-radius:10px;padding:12px 14px;flex:1;min-width:130px;">
      <div style="font-size:11px;font-weight:700;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:4px;">${s.name}</div>
      <div style="font-size:17px;font-weight:700;color:${clr(s.day)};${mono}">${fmtPct(s.day)}</div>
      <div style="font-size:10px;color:var(--text3);margin-top:2px;">Score ${s.score!=null?s.score.toFixed(0):'—'} · ${s.cos} cos</div>
    </div>`).join('');


  const sectorRow = `
    <div class="home-section">
      <div class="home-section-label">Top 5 Sectors<span class="home-section-sub">— ranked by average Day Change %</span></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">${top5Cards}</div>
    </div>
    <div class="home-section-divider"></div>`;


  // ── Row 3: Active Signals table (Initial Buy, Continuation, Extended) ─────
  // Sort state for the home signals table.
  // Default: group by signal type (Initial Buy → Continuation → Extended),
  // then by Financial Score descending within each group.
  if (!window._homeSignalSort) window._homeSignalSort = { col: null, dir: -1 };

  // Active signals: Initial Buy (1.5), Continuation Buy (1.7), Extended Cautious (2.5)
  const activeSignals = [...valid]
    .filter(d => {
      const s = sigStatusCode(d['Signal Status']);
      return s === 1.5 || s === 1.7 || s === 2.5;
    });

  // Signal-type display order: 1.5 → 1.7 → 2.5
  const STATUS_ORDER = { 1.5: 0, 1.7: 1, 2.5: 2 };

  function sortHomeSignals(col) {
    if (window._homeSignalSort.col === col) window._homeSignalSort.dir *= -1;
    else { window._homeSignalSort.col = col; window._homeSignalSort.dir = -1; }
    buildHomeTab();
  }
  window.sortHomeSignals = sortHomeSignals;

  const sortCol = window._homeSignalSort.col;
  const sortDir = window._homeSignalSort.dir;
  const sortedSignals = [...activeSignals].sort((a, b) => {
    // Primary: always group by signal type order (Initial → Continuation → Extended)
    // unless the user explicitly clicked the Status column header
    if (sortCol !== 'status') {
      const ao = STATUS_ORDER[sigStatusCode(a['Signal Status'])] ?? 99;
      const bo = STATUS_ORDER[sigStatusCode(b['Signal Status'])] ?? 99;
      if (ao !== bo) return ao - bo;
    }

    // Secondary (or primary when Status column clicked): user-chosen column
    let av, bv;
    if (sortCol === 'ticker')  { return String(a.Ticker||'').localeCompare(String(b.Ticker||'')) * sortDir; }
    if (sortCol === 'name')    { return String(a.Name||'').localeCompare(String(b.Name||'')) * sortDir; }
    if (sortCol === 'sector')  { return String(a.Sector||'').localeCompare(String(b.Sector||'')) * sortDir; }
    if (sortCol === 'status')  { av = STATUS_ORDER[sigStatusCode(a['Signal Status'])] ?? 99;
                                  bv = STATUS_ORDER[sigStatusCode(b['Signal Status'])] ?? 99; }
    else if (sortCol === 'score') { av = toN(a['total improvement']) ?? -Infinity; bv = toN(b['total improvement']) ?? -Infinity; }
    else if (sortCol === 'fv')    { av = toNum(dget(a, 'Fair Value')) ?? -Infinity;   bv = toNum(dget(b, 'Fair Value')) ?? -Infinity; }
    else if (sortCol === 'date')  { av = toN(a['Signal date'])       ?? -Infinity; bv = toN(b['Signal date'])       ?? -Infinity; }
    else if (sortCol === 'price') { av = toN(a['Signal Price'])      ?? -Infinity; bv = toN(b['Signal Price'])      ?? -Infinity; }
    else if (sortCol === 'ret')   { av = toN(a['Signal Return %'])   ?? -Infinity; bv = toN(b['Signal Return %'])   ?? -Infinity; }
    else if (sortCol === 'day')   { av = toN(a['Day Change %'])      ?? -Infinity; bv = toN(b['Day Change %'])      ?? -Infinity; }
    // Default secondary sort within each group: Financial Score descending
    else { av = toN(a['total improvement']) ?? -Infinity; bv = toN(b['total improvement']) ?? -Infinity; return (bv - av); }
    return (av - bv) * sortDir;
  });

  const arrow = col => col === sortCol ? (sortDir === -1 ? ' ↓' : ' ↑') : '';

  const thStyle = "padding:8px 12px;font-size:11px;font-weight:600;letter-spacing:0.07em;color:var(--text2);border-bottom:1px solid var(--border);cursor:pointer;user-select:none;white-space:nowrap;";
  const thR = col => `style="${thStyle}text-align:right;" onclick="sortHomeSignals('${col}')"`;
  const thL = col => `style="${thStyle}text-align:left;"  onclick="sortHomeSignals('${col}')"`;

  const pillMap = {
    1.5: ['Initial Buy',          'rgba(34,197,94,0.15)',  'var(--success)', 'rgba(34,197,94,0.3)'],
    1.7: ['Continuation Buy',     'rgba(59,130,246,0.15)', 'var(--accent)',  'rgba(59,130,246,0.3)'],
    2.5: ['Extended (Cautious)',  'rgba(245,158,11,0.15)', 'var(--warn)',    'rgba(245,158,11,0.3)'],
  };
  const pill = raw => {
    const code = sigStatusCode(raw);
    const p = pillMap[code];
    if (!p) return sigStatusLabel(raw)||'';
    return `<span style="background:${p[1]};color:${p[2]};border:1px solid ${p[3]};border-radius:4px;padding:2px 8px;font-size:10px;font-weight:700;white-space:nowrap;">${p[0]}</span>`;
  };

  const signalsSection = `
    <div class="home-section">
      <div class="home-section-label">Today's Signals<span class="home-section-sub">— ${sortedSignals.length} stocks · Initial Buy, Continuation Buy, Extended (Cautious) · click row to open Company View</span></div>
      <div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;overflow:hidden;">
        <div style="overflow-x:auto;max-height:480px;overflow-y:auto;">
          <table id="homeSignalsTable" style="width:100%;border-collapse:separate;border-spacing:0;min-width:800px;">
            <thead style="background:var(--surface2);position:sticky;top:0;z-index:2;">
              <tr>
                <th ${thL('ticker')}>TICKER${arrow('ticker')}</th>
                <th ${thL('name')}>NAME${arrow('name')}</th>
                <th ${thL('sector')}>SECTOR${arrow('sector')}</th>
                <th ${thR('score')}>FINANCIAL SCORE${arrow('score')}</th>
                <th ${thR('fv')}>FAIR VALUE${arrow('fv')}</th>
                <th ${thR('date')}>SIGNAL DATE${arrow('date')}</th>
                <th ${thR('price')}>SIGNAL PRICE${arrow('price')}</th>
                <th ${thR('ret')}>SIGNAL RETURN%${arrow('ret')}</th>
                <th ${thL('status')}>SIGNAL STATUS${arrow('status')}</th>
              </tr>
            </thead>
            <tbody>
              ${sortedSignals.map((d,i) => {
                const ret = toN(d['Signal Return %']);
                const bg  = i%2===0 ? 'transparent' : 'var(--surface2)';
                return `<tr onclick="openCompanyFromHome('${String(d.Ticker||'').replace(/'/g,"\\'")}');"
                  style="cursor:pointer;background:${bg};"
                  onmouseenter="this.style.background='var(--surface3)'" onmouseleave="this.style.background='${bg}'">
                  <td style="padding:8px 12px;font-size:13px;font-weight:700;color:var(--accent3);border-bottom:1px solid var(--border);white-space:nowrap;">${d.Ticker||'—'}${tickerBadges(d)}</td>
                  <td style="padding:8px 12px;font-size:13px;color:var(--text2);border-bottom:1px solid var(--border);max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${(d.Name||'').substring(0,28)}</td>
                  <td style="padding:8px 12px;font-size:13px;color:var(--accent3);border-bottom:1px solid var(--border);white-space:nowrap;text-transform:uppercase;font-weight:600;">${(d.Sector||'—').substring(0,18)}</td>
                  <td style="padding:8px 12px;text-align:right;border-bottom:1px solid var(--border);white-space:nowrap;${mono}"><span class="pill ${d['total improvement']>=80?'pill-good':d['total improvement']>=50?'pill-neutral':'pill-bad'}">${d['total improvement']!=null?d['total improvement']:'—'}</span>${scoreDeltaChip(d)}</td>
                  <td style="padding:8px 12px;text-align:right;font-size:13px;color:var(--text);border-bottom:1px solid var(--border);white-space:nowrap;${mono}">${(()=>{const n=toNum(dget(d,'Fair Value'));return n!=null?n.toFixed(2):'—';})()}${fairValueChip(d)}</td>
                  <td style="padding:8px 12px;text-align:right;font-size:13px;color:var(--text);border-bottom:1px solid var(--border);white-space:nowrap;${mono}">${fmtSignalDate(d['Signal date'])}</td>
                  <td style="padding:8px 12px;text-align:right;font-size:13px;color:var(--text);border-bottom:1px solid var(--border);${mono}">${toN(d['Signal Price'])!=null?toN(d['Signal Price']).toFixed(2):'—'}</td>
                  <td style="padding:8px 12px;text-align:right;font-size:13px;font-weight:700;border-bottom:1px solid var(--border);${mono}color:${clr(ret)};">${ret!=null?(ret>=0?'+':'')+ret.toFixed(1)+'%':'—'}</td>
                  <td style="padding:8px 12px;border-bottom:1px solid var(--border);">${pill(d['Signal Status'])}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>`;

  // ── Assemble ──────────────────────────────────────────────────────────────
  el.innerHTML = `
    <div style="padding:20px;max-width:1400px;">
      ${pulseRow}
      ${sectorRow}
      ${signalsSection}
    </div>`;

  // Market news card (research-feed.json)
  if (window.RS) window.RS.renderHome();

  // Rebuild chart after innerHTML
}

// ===== END HOME TAB =====


// ===== FAQ TAB =====
const FAQ_DATA = [
  {
    section: '🏠 Getting Started',
    items: [
      {
        q: 'What is Nexus PSX?',
        a: 'Nexus PSX is a browser-based market intelligence portal built specifically for Pakistan Stock Exchange (PSX) investors. It covers 500+ listed companies across 44+ sectors and transforms raw financial and price data into actionable intelligence.\n\nFundamental/Financial Score: To understand the health of each company, Nexus studies the financial statements to find out the health and growth based on revenue growth, earnings quarter on quarter and trailing twelve months, operating and net margin growth, turnaround companies, loss recovery stage, liquidity status, volume phases — and summarises it with the Financial Score to save your valuable time.\n\nTechnicals: Nexus takes the burden off your shoulders to learn Technical Analysis — without even seeing a chart, EMAs, Support/Resistance, trend lines or Fibonacci. Nexus not only finds companies with financial health but also guides you on when to act with Buy Signals.'
      },
      {
        q: 'How do I access the portal?',
        a: 'Open your browser and go to nexus-psx.github.io/Nexus-PSX. No installation required. Works on Chrome, Edge, Safari and Firefox on both desktop and mobile. You can also install it as a desktop or mobile app with a tap on the Install App button in the header.'
      },
      {
        q: 'How do I sign in?',
        a: 'Click the Sign In button and use your Google account. Once signed in your session persists — you will not need to sign in again on the same device. Only authorised Google accounts can access the portal.'
      },
      {
        q: 'How often is the data updated?',
        a: 'The technical data is updated on a daily basis while the latest financial data is updated on a weekly basis. The portal header always displays the most recently uploaded dataset for quick reference.'
      },
    ]
  },
  {
    section: '📊 Stock Screener',
    items: [
      {
        q: 'What is the Stock Screener?',
        a: 'The Screener is the core of Nexus PSX. It shows all 500+ PSX-listed companies in a sortable, filterable table with financial scores, signal data, price performance and technical columns side by side. It is the fastest way to find investment candidates matching your criteria.'
      },
      {
        q: 'How do I use the filters?',
        a: 'Click the Filters button to expand the filter panel. You can filter by: Index (KSE100, KSE30, KMI30), Sector (44+ sectors), Comparison (specific tickers), Financial Score band, Signal Status, Liquidity, Volume Phase, Price, and Other special criteria. All filters work together instantly — results update as you select. Click Clear All to reset.'
      },
      {
        q: 'What is the Financial Score (0-100)?',
        a: "A proprietary composite score measuring a company's financial health, profitability trend and momentum. It combines EPS trend, revenue growth, operating income, ROE, debt levels, cash flow and other factors. Higher is better: >80 = high quality, >60 = good, >40 = average, <40 = weak. Use it to quickly rank companies within a sector."
      },
      {
        q: 'How do I sort columns?',
        a: 'Click any column header to sort ascending. Click again to sort descending. An up or down arrow shows the active sort column. The screener remembers your sort preference for the session. You can sort by Financial Score, Signal Return, Price, Volume, and all performance columns.'
      },
      {
        q: 'What do the toggle buttons above the table do?',
        a: 'They show/hide column groups to manage screen space: Show Financials (EPS, Revenue, ROE, D/E, CFO, P/E), Hide Technical (Signal Date, Return, Status), Show Daily Movement (Price, RVOL, Volume, Day Change%), Show Performance (WTD%, MTD%, QTD%, YTD%, Rolling returns), Show NEMI (restricted users only).'
      },
    ]
  },
  {
    section: '🔖 Ticker Badges',
    items: [
      {
        q: 'What do the small badges next to tickers mean?',
        a: 'Badges give instant context about a stock. Five badge types exist: KMI (teal mosque icon) = Shariah-compliant KMI Index member. N (green) = Net Income exceeds Operating Income. T (amber) = Turnaround Candidate — losses are narrowing. Drop icon (blue) = Liquid Stock — where the average volume is greater than 10k per day. V (indigo) = the company is in High Volume Accumulation Phase.'
      },
    ]
  },
  {
    section: '📡 Signal Status',
    items: [
      {
        q: 'What are Signal Statuses and what do they mean?',
        a: 'Signal Status reflects the current buy/hold/exit recommendation. Values: Initial Buy = fresh entry signal. Continuation Buy = trend confirmed, adding to position is valid. Hold Trade = keep existing position. Extended/Cautious = stock has moved significantly, caution on new entries. Take Some Profit = consider partial exit. Be Cautious = deteriorating conditions. Buy Call Closed = exit signal. No Trade = no active coverage.'
      },
      {
        q: 'What is Signal Return %?',
        a: 'The percentage gain or loss from the Signal Date price to the current price. For example, if a stock had an Initial Buy signal at price 50 and is now at 65, Signal Return % = +30%. This shows how much profit has been made since the signal was issued. In the Stock Screener it appears as a green ▲ or red ▼ chip beside the Signal Price (no chip when a stock has no signal).'
      },
    ]
  },
  {
    section: '🏭 Sector Analysis',
    items: [
      {
        q: 'What does the Sector Analysis tab show?',
        a: 'Sector-level averages computed from all companies in each sector: average EPS, Revenue, Op Margin, Net Margin, ROE, D/E, CFO, Dividend Yield, P/E Ratio, Financial Score, Relative Volume, Discount Ratio, and all performance returns (WTD% through Rolling 1Y%). Use it to identify which sectors are leading or lagging the market.'
      },
      {
        q: 'What is the Market Average row?',
        a: 'Always pinned at the bottom of the sector table. Shows the average across all currently visible sectors. It updates dynamically — filter to KSE 100 and the Market Average reflects only KSE 100 companies. This gives you a true benchmark for comparing any sector against the broader market.'
      },
      {
        q: 'How does the sector drill-through work?',
        a: 'Click any sector name in the Sector Analysis table to instantly switch to the Screener tab pre-filtered to show only companies in that sector. If you also have an Index filter active, the drill-through loads only those companies — giving you precisely the stocks you were analysing.'
      },
    ]
  },
  {
    section: '🏆 Top Tab',
    items: [
      {
        q: 'What is the Top tab?',
        a: 'Pre-built ranked lists that update automatically after every data upload. Tables include: Daily Upper/Lower Circuit Breakers, Top Relative Volume (RVOL >1), Top Volume >1M shares, Turnaround Candidates, Top 10 Most Discounted stocks, Weekly Top Gainers and Losers, and Top scoring stock per sector.'
      },
      {
        q: 'What is Relative Volume (RVOL)?',
        a: "RVOL = today's volume divided by the 10-day average volume. RVOL >1 means above-average activity today. RVOL >2 signals significantly elevated institutional interest and is often a precursor to a price move. The Top tab shows all stocks with RVOL >1, ranked highest first."
      },
      {
        q: 'What are Circuit Breakers?',
        a: 'PSX imposes daily price move limits (circuit breakers). Stocks hitting the Upper Cap have reached the maximum allowed gain for the day — extreme buying pressure. Stocks hitting the Lower Cap have reached the maximum allowed loss — extreme selling pressure.'
      },
    ]
  },
  {
    section: '⭐ Watchlist',
    items: [
      {
        q: 'How do I add a stock to my Watchlist?',
        a: 'Two ways: (1) Click the + button on any row in the Screener — the stock is added immediately. (2) Go to the Watchlist tab and use the search box to find and add stocks. When adding, enter your purchase price to track your return % from entry.'
      },
    ]
  },
  {
    section: '📖 Glossary',
    items: [
      { q: 'WTD% / MTD% / QTD% / YTD%', a: 'Week-to-Date, Month-to-Date, Quarter-to-Date, Year-to-Date return percentages. Measures price change from the start of the respective period to the current price.' },
      { q: 'Rolling 1M% / 3M% / 6M% / 1Y%', a: 'Rolling return over the past 1, 3, 6 or 12 months from today — unlike MTD/QTD which reset at calendar boundaries, rolling periods always look back a fixed number of months.' },
      { q: 'Discount Ratio', a: 'Discount Ratio is calculated based on the Financial Score divided by the performance of each stock. For example, a company with a high score but still showing little or negative performance (say -15%) means it still has a good chance of performing — it is undervalued relative to its financial quality.' },
      { q: 'CFO (Cash Flow from Operations)', a: 'Actual cash generated by the business from its core operations. Positive and growing CFO is one of the strongest signs of financial health. Shown in B (billions), M (millions), K (thousands).' },
      { q: 'ROE (Return on Equity)', a: "Net profit as a percentage of shareholders' equity. Higher ROE = better use of equity capital. Compare within the same sector for meaningful analysis." },
      { q: 'D/E (Debt to Equity)', a: 'Total debt divided by shareholders equity. Measures financial leverage. Lower is generally more conservative. A D/E >2 means the company has more than twice as much debt as equity.' },
      { q: 'P/E Ratio (Price to Earnings)', a: 'Current stock price divided by annual earnings per share. A lower P/E vs sector peers may indicate undervaluation. Compare within the same sector only.' },
      { q: 'Market Cap', a: 'Total market value of all shares outstanding = share price x number of shares. Shown in B (billions) or M (millions).' },
      { q: 'NI > OI (Net Income > Operating Income)', a: "When a company's Net Income exceeds its Operating Income, it means significant non-operating income is boosting the bottom line. Flagged with the N badge." },
      { q: 'Loss Narrow (Turnaround)', a: "A positive Loss Narrow score means a company's losses are shrinking quarter-over-quarter — an early-stage recovery signal. Flagged with the T badge." },
      { q: 'KMI (Karachi Meezan Index)', a: 'Shariah-compliant index of PSX stocks screened and certified by Meezan Bank. KMI members are free of interest-based transactions and prohibited business activities. Flagged with the teal mosque icon badge.' },
    ]
  },
];

function buildFaqTab() {
  const el = document.getElementById('tab-faq');
  if (!el) return;

  let html = `
    <div style="max-width:860px;margin:0 auto;padding:20px 16px 40px;">
      <div style="margin-bottom:24px;">
        <h2 style="font-size:20px;font-weight:700;color:var(--text);margin:0 0 6px;">Frequently Asked Questions</h2>
        <p style="font-size:13px;color:var(--text2);margin:0;">Everything you need to know about Nexus PSX. Click any question to expand.</p>
      </div>`;

  FAQ_DATA.forEach((section, si) => {
    html += `
      <div style="margin-bottom:24px;">
        <div style="font-size:14px;font-weight:700;color:var(--accent);margin-bottom:10px;padding-bottom:6px;border-bottom:2px solid var(--border);">${section.section}</div>`;
    section.items.forEach((item, ii) => {
      const key = `faq-${si}-${ii}`;
      html += `
        <div style="border:1px solid var(--border);border-radius:8px;margin-bottom:6px;overflow:hidden;">
          <button onclick="toggleFaq('${key}')" style="width:100%;text-align:left;padding:12px 16px;background:var(--surface);border:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:12px;"
            onmouseenter="this.style.background='var(--surface2)'" onmouseleave="this.style.background='var(--surface)'">
            <span style="font-size:13px;font-weight:600;color:var(--text);flex:1;">${item.q}</span>
            <span id="${key}-icon" style="font-size:16px;color:var(--text3);flex-shrink:0;transition:transform 0.2s;">▾</span>
          </button>
          <div id="${key}" style="display:none;padding:0 16px 14px;background:var(--surface);">
            <p style="font-size:13px;color:var(--text2);line-height:1.7;margin:8px 0 0;">${item.a}</p>
          </div>
        </div>`;
    });
    html += `</div>`;
  });

  html += `
      <div style="margin-top:32px;padding:16px;background:var(--surface2);border-radius:10px;border:1px solid var(--border);text-align:center;">
        <p style="font-size:12px;color:var(--text2);margin:0;">Have a question not listed here? Contact the administrator to suggest additions to this FAQ.</p>
      </div>
    </div>`;

  el.innerHTML = html;
}

window.toggleFaq = function(key) {
  const panel = document.getElementById(key);
  const icon  = document.getElementById(key + '-icon');
  if (!panel || !icon) return;
  const open = panel.style.display !== 'none';
  panel.style.display = open ? 'none' : 'block';
  icon.style.transform = open ? '' : 'rotate(-180deg)';
};
// ===== END FAQ TAB =====

// ===== THEME TOGGLE =====
(function() {
  const saved = localStorage.getItem('psx_theme') || 'light';
  applyTheme(saved);
  // Sync label on load
  const label = document.getElementById('themeLabel');
  const labelMap = { light: 'LIGHT', bloomberg: 'BBG', tradingview: 'TV', dark: 'DARK', cream: 'CREAM' };
  if (label) label.textContent = labelMap[saved] || 'DARK';
})();

// ===== MOBILE NAV INIT — set screener active on load =====
(function() {
  const btn = document.getElementById('mnav-screener');
  if (btn) btn.classList.add('active');
})();

function applyTheme(theme) {
  const attrMap = { light: 'light', bloomberg: 'bloomberg', tradingview: 'tradingview', cream: 'cream' };
  document.documentElement.setAttribute('data-theme', attrMap[theme] || '');
  const icon = document.getElementById('themeIcon');
  const label = document.getElementById('themeLabel');
  const iconMap = { light: '🌙', bloomberg: '📟', tradingview: '📈', cream: '🌿' };
  const labelMap = { light: 'LIGHT', bloomberg: 'BBG', tradingview: 'TV', cream: 'CREAM' };
  if (icon) icon.textContent = iconMap[theme] || '☀️';
  if (label) label.textContent = labelMap[theme] || 'DARK';
  const mobileThemeLabel = document.getElementById('authThemeItemLabel');
  if (mobileThemeLabel) mobileThemeLabel.textContent = labelMap[theme] || 'Dark';
  try { localStorage.setItem('psx_theme', theme); } catch(e) {}
  // Rebuild all charts with new theme colors
  setTimeout(() => {
    if (typeof buildSectorChart === 'function') buildSectorChart();
    // Rebuild company charts if a ticker is loaded
    const cur = document.getElementById('infoName');
    if (cur && cur.textContent && currentTicker) {
      if (typeof showTicker === 'function') {
        const d = SOURCE_DATA && SOURCE_DATA.find(r => String(r.Ticker) === String(currentTicker));
        if (d) {
          const qKeys = buildQuarterKeys(d);
          const periods = qKeys.labels;
          buildLineChart('chartEPS', periods,
            [dget(d,'EPS  Q-3'), dget(d,'EPS  Q-2'), dget(d,'EPS  Q-1'), dget(d,'Latest EPS  Q')],
            [dget(d,'TTM EPS Q-3'), dget(d,'TTM EPS Q-2'), dget(d,'TTM EPS Q-1'), dget(d,'Latest TTM EPS Q')],
            'EPS (Q)', 'EPS (TTM)'
          );
          buildBarChart('chartRev', periods,
            [dget(d,'Revenue - Q-3'), dget(d,'Revenue - Q-2'), dget(d,'Revenue - Q-1'), dget(d,'Revenue - Q')],
            null
          );
          buildLineChart('chartMargins', periods,
            [dget(d,'Op Income-Q-3'), dget(d,'Op Income-Q-2'), dget(d,'Op Income-Q-1'), dget(d,'Op Income-Q')],
            [dget(d,'Net Income -Q-3'), dget(d,'Net Income -Q-2'), dget(d,'Net Income -Q-1'), dget(d,'Net Income -Q')],
            'Op Margin', 'Net Margin', true
          );
          buildPeerScoreChart(currentTicker, d.Sector);
          buildPeerYTDChart(currentTicker, d.Sector);
        }
      }
    }
  }, 50);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || '';
  // Cycle: dark → light → bloomberg → tradingview → cream → dark
  const next = current === '' ? 'light' : current === 'light' ? 'bloomberg' : current === 'bloomberg' ? 'tradingview' : current === 'tradingview' ? 'cream' : 'dark';
  applyTheme(next);
}



function updateEPSHeader() {
  try{
    const ticker = (document.getElementById('currentTickerLabel')?.querySelector('span')?.textContent || '').trim();
    const scoreEl = document.getElementById('ciScore');
    const labelEl = document.getElementById('chartEPSLabel');
    if(!labelEl || !scoreEl) return;

    const score = parseFloat(scoreEl.textContent) || 0;
    let color = '#ff4757';
    if(score >= 80) color = '#2ed573';
    else if(score >= 40) color = '#f5a623';

    labelEl.innerHTML =
      `<span style="color:#4d94ff">${ticker}</span> • <span style="color:${color};font-weight:700">Fin. Score ${score}</span>`;
  }catch(e){}
}
updateEPSHeader();
setInterval(updateEPSHeader, 1000);
window.addEventListener('load', updateEPSHeader);



// ===== TOP & COMPARE TAB — all helpers at module scope =====

// ── Shared formatting helpers ────────────────────────────────────────────
function topFmtPct(v) {
  if (v == null) return '—';
  const n = parseFloat(v);
  if (isNaN(n)) return '—';
  return (n >= 0 ? '+' : '') + n.toFixed(2) + '%';
}
function topFmtNum(v) {
  if (v == null) return '—';
  const n = parseFloat(v);
  if (isNaN(n)) return '—';
  if (Math.abs(n) >= 1e9) return (n/1e9).toFixed(2) + 'B';
  if (Math.abs(n) >= 1e6) return (n/1e6).toFixed(2) + 'M';
  if (Math.abs(n) >= 1e3) return (n/1e3).toFixed(1) + 'K';
  return n.toFixed(2);
}
function topScoreColor(sc) {
  const n = parseFloat(sc);
  return n >= 80 ? 'var(--success)' : n >= 40 ? 'var(--warn)' : 'var(--danger)';
}
function topPctColor(v) {
  return parseFloat(v) >= 0 ? 'var(--success)' : 'var(--danger)';
}

// ── Sortable table registry ──────────────────────────────────────────────
window._topTables = {};

function topTableHTML(tableId, rows, cols) {
  window._topTables[tableId] = { rows: rows.slice(), cols: cols, sortCol: null, sortDir: -1 };
  return topTableRender(tableId);
}

function topTableRender(tableId) {
  const st = window._topTables[tableId];
  if (!st) return '<em>no data</em>';
  const { rows, cols, sortCol, sortDir } = st;

  const sorted = rows.slice();
  if (sortCol === 'ticker') {
    sorted.sort((a,b) => String(a.Ticker||'').localeCompare(String(b.Ticker||'')) * sortDir);
  } else if (sortCol === 'name') {
    sorted.sort((a,b) => String(a.Name||'').localeCompare(String(b.Name||'')) * sortDir);
  } else if (sortCol !== null && sortCol !== 'rank') {
    const key = cols[sortCol].key;
    sorted.sort((a,b) => {
      const av = parseFloat(a[key]), bv = parseFloat(b[key]);
      if (!isNaN(av) && !isNaN(bv)) return (av - bv) * sortDir;
      return String(a[key]||'').localeCompare(String(b[key]||'')) * sortDir;
    });
  }

  const ths = `padding:7px 11px;background:var(--surface2);font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.07em;cursor:pointer;user-select:none;white-space:nowrap;border-bottom:2px solid var(--border2);box-shadow:0 2px 0 var(--border2);color:var(--text2);position:sticky;top:0;z-index:10;`;
  const thA = `padding:7px 11px;background-image:linear-gradient(var(--accent-dim),var(--accent-dim)),linear-gradient(var(--surface2),var(--surface2));font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.07em;cursor:pointer;user-select:none;white-space:nowrap;border-bottom:2px solid var(--accent);box-shadow:0 2px 0 var(--accent);color:var(--accent);position:sticky;top:0;z-index:10;`;
  const arr = col => sortCol===col ? (sortDir===-1?'▼':'▲') : '<span style="opacity:.3">⇅</span>';

  let html = `<table class="top-mini-table" id="${tableId}" style="width:100%;border-collapse:separate;border-spacing:0;">
    <thead><tr>
      <th style="${sortCol==='ticker'?thA:ths}" onclick="sortTopTable('${tableId}','ticker')">Ticker ${arr('ticker')}</th>
      <th style="${sortCol==='name'?thA:ths}" onclick="sortTopTable('${tableId}','name')">Name ${arr('name')}</th>
      ${cols.map((c,i)=>`<th style="${sortCol===i?thA:ths}text-align:${c.key==='Sector'?'left':'right'};" onclick="sortTopTable('${tableId}',${i})">${c.label} ${arr(i)}</th>`).join('')}
    </tr></thead><tbody>`;

  sorted.forEach((d,i) => {
    html += `<tr>
      <td class="tk" style="cursor:pointer;padding:7px 11px;" onclick="switchTab('company');pickTicker('${String(d.Ticker||'').replace(/'/g,"\\'")}');">${d.Ticker||'—'}${tickerBadges(d)}</td>
      <td class="nm" style="padding:7px 11px;" title="${(d.Name||'').replace(/"/g,'&quot;')}">${(d.Name||'').substring(0,26)}${(d.Name||'').length>26?'…':''}</td>
      ${cols.map((c,ci)=>{
        const raw = d[c.key];
        const val = c.fmt ? c.fmt(raw) : (raw!=null?raw:'—');
        const color = c.colorFn ? c.colorFn(raw) : 'var(--text)';
        return `<td class="vl" style="padding:7px 11px;text-align:${c.key==='Sector'?'left':'right'};${sortCol===ci?'background:var(--accent-dim);':''}color:${color};">${val}</td>`;
      }).join('')}
    </tr>`;
  });
  html += `</tbody></table>`;
  return html;
}

function sortTopTable(tableId, colIdx) {
  const st = window._topTables && window._topTables[tableId];
  if (!st) return;
  st.sortDir = (st.sortCol === colIdx) ? (st.sortDir === -1 ? 1 : -1) : -1;
  st.sortCol = colIdx;
  const tbl = document.getElementById(tableId);
  if (!tbl) return;
  const wrap = tbl.parentElement;
  if (!wrap) return;
  wrap.innerHTML = topTableRender(tableId);
}

// ── buildTopTab ──────────────────────────────────────────────────────────
function buildTopTab() {
  const el = document.getElementById('tab-top');
  if (!el) return;
  if (!SOURCE_DATA || !SOURCE_DATA.length) {
    el.innerHTML = '<div style="padding:40px;text-align:center;color:var(--text2);">No data loaded yet. Please upload your data file.</div>';
    return;
  }
  el.innerHTML = '';
  el.style.display = '';

  const liquid = SOURCE_DATA.filter(d => parseFloat(d['Price']) > 0 && parseFloat(d['Volume']) > 0);

  // 1. Top per sector by score
  const sectorScoreMap = {};
  SOURCE_DATA.forEach(d => {
    const s = d['Sector']; if (!s) return;
    const sc = parseFloat(d['total improvement']) || 0;
    if (!sectorScoreMap[s] || sc > (parseFloat(sectorScoreMap[s]['total improvement'])||0)) sectorScoreMap[s] = d;
  });
  const topByScoreFiltered = Object.values(sectorScoreMap)
    .filter(d => (parseFloat(d['total improvement'])||0) > 80)
    .sort((a,b) => (parseFloat(b['total improvement'])||0) - (parseFloat(a['total improvement'])||0));

  // 2. Top per sector by YTD
  const sectorYTDMap = {};
  liquid.forEach(d => {
    const s = d['Sector']; if (!s) return;
    const ytd = parseFloat(d['YTD Return %']) || 0;
    if (!sectorYTDMap[s] || ytd > (parseFloat(sectorYTDMap[s]['YTD Return %'])||0)) sectorYTDMap[s] = d;
  });
  const topByYTDFiltered = Object.values(sectorYTDMap)
    .filter(d => (parseFloat(d['YTD Return %'])||0) > 10)
    .sort((a,b) => (parseFloat(b['YTD Return %'])||0) - (parseFloat(a['YTD Return %'])||0));

  // 3. Daily upper/lower caps — use full SOURCE_DATA (not liquid) because PSX
  // stocks can hit the ±10% circuit breaker even with zero volume (offered at
  // limit with no trades clearing), so the Volume > 0 liquid filter would
  // incorrectly drop them.
  const dayGainers = SOURCE_DATA.filter(d => {
    const v = parseFloat(d['Day Change %']);
    return !isNaN(v) && v >= 9.9;  // 9.9 threshold catches PSX ±10% circuit breaker stocks
  }).sort((a,b)=>(parseFloat(b['Day Change %'])||0)-(parseFloat(a['Day Change %'])||0));   // even if stored as 9.999... due to floating point
  const dayLosers = SOURCE_DATA.filter(d => {
    const v = parseFloat(d['Day Change %']);
    return !isNaN(v) && v <= -9.9;
  }).sort((a,b)=>(parseFloat(a['Day Change %'])||0)-(parseFloat(b['Day Change %'])||0));

  // 4. Weekly gainers/losers — same ±9.9% cutoff as the daily caps, scrollable.
  const weekGainers = SOURCE_DATA.filter(d => {
    const v = parseFloat(d['Current Week Return %']);
    return !isNaN(v) && v >= 9.9;
  }).sort((a,b)=>(parseFloat(b['Current Week Return %'])||0)-(parseFloat(a['Current Week Return %'])||0));
  const weekLosers = SOURCE_DATA.filter(d => {
    const v = parseFloat(d['Current Week Return %']);
    return !isNaN(v) && v <= -9.9;
  }).sort((a,b)=>(parseFloat(a['Current Week Return %'])||0)-(parseFloat(b['Current Week Return %'])||0));

  // 5. Top RVOL — all with RVOL > 1, scrollable
  const topRVOL = [...liquid].filter(d=>(parseFloat(d['Relative Vol'])||0)>1)
    .sort((a,b)=>(parseFloat(b['Relative Vol'])||0)-(parseFloat(a['Relative Vol'])||0));

  // 5b. Top Volume > 1M — scrollable
  const topVolMillion = [...liquid].filter(d=>(parseFloat(d['Volume'])||0)>=1000000)
    .sort((a,b)=>(parseFloat(b['Volume'])||0)-(parseFloat(a['Volume'])||0));

  // 6. Top discount (most negative)
  const topDisc = [...liquid].filter(d=>d['Discount Ratio']!=null && (parseFloat(d['Discount Ratio'])||0)<0)
    .sort((a,b)=>(parseFloat(a['Discount Ratio'])||0)-(parseFloat(b['Discount Ratio'])||0)).slice(0,10);

  // 7. Turnaround candidates — Loss narrow > 0, ranked by total score
  const turnaroundList = [...SOURCE_DATA].filter(d=>(parseFloat(d['Loss narrow'])||0)>0)
    .sort((a,b)=>(parseFloat(b['total improvement'])||0)-(parseFloat(a['total improvement'])||0));

  // col definitions
  const scoreColsDef = [
    {key:'Sector',            label:'Sector',  fmt:v=>(v||'').substring(0,20), colorFn:()=>'var(--text2)'},
    {key:'total improvement', label:'Fin. Score',   fmt:v=>parseFloat(v||0).toFixed(0), colorFn:v=>topScoreColor(v)},
    {key:'Price',             label:'Price',   fmt:v=>'PKR '+(parseFloat(v||0).toFixed(2)), colorFn:()=>'var(--text)'},
    {key:'YTD Return %',      label:'YTD %',   fmt:topFmtPct, colorFn:v=>topPctColor(v)}
  ];
  const ytdColsDef = [
    {key:'Sector',            label:'Sector',  fmt:v=>(v||'').substring(0,20), colorFn:()=>'var(--text2)'},
    {key:'YTD Return %',      label:'YTD %',   fmt:topFmtPct, colorFn:v=>topPctColor(v)},
    {key:'Price',             label:'Price',   fmt:v=>'PKR '+(parseFloat(v||0).toFixed(2)), colorFn:()=>'var(--text)'},
    {key:'total improvement', label:'Fin. Score',   fmt:v=>parseFloat(v||0).toFixed(0), colorFn:v=>topScoreColor(v)}
  ];
  const dayColsDef = [
    {key:'Day Change %',      label:'Day %',      fmt:topFmtPct, colorFn:v=>topPctColor(v)},
    {key:'Price',             label:'Price',       fmt:v=>parseFloat(v||0).toFixed(2), colorFn:()=>'var(--text)'},
    {key:'Day Change',        label:'Day Chg',     fmt:v=>{const n=parseFloat(v||0);return (n>=0?'+':'')+n.toFixed(2);}, colorFn:v=>topPctColor(parseFloat(v||0))}
  ];
  const weekColsDef = [
    {key:'Current Week Return %', label:'WTD %', fmt:topFmtPct, colorFn:v=>topPctColor(v)},
    {key:'Price',                 label:'Price',  fmt:v=>parseFloat(v||0).toFixed(2), colorFn:()=>'var(--text)'},
    {key:'total improvement',     label:'Fin. Score',  fmt:v=>parseFloat(v||0).toFixed(0), colorFn:v=>topScoreColor(v)}
  ];
  const rvolColsDef = [
    {key:'Relative Vol',  label:'RVOL',   fmt:v=>parseFloat(v||0).toFixed(2)+'x', colorFn:v=>parseFloat(v||0)>=2?'var(--warn)':'var(--text)'},
    {key:'Volume',        label:'Volume', fmt:topFmtNum, colorFn:()=>'var(--text2)'},
    {key:'Day Change %',  label:'Day %',  fmt:topFmtPct, colorFn:v=>topPctColor(v)}
  ];
  const volMillionColsDef = [
    {key:'Volume',        label:'Volume', fmt:topFmtNum, colorFn:()=>'var(--text)'},
    {key:'Relative Vol',  label:'RVOL',   fmt:v=>parseFloat(v||0).toFixed(2)+'x', colorFn:v=>parseFloat(v||0)>=2?'var(--warn)':'var(--text2)'},
    {key:'Day Change %',  label:'Day %',  fmt:topFmtPct, colorFn:v=>topPctColor(v)}
  ];
  const discColsDef = [
    {key:'Discount Ratio',    label:'Disc %', fmt:topFmtPct, colorFn:()=>'var(--danger)'},
    {key:'Price',             label:'Price',  fmt:v=>parseFloat(v||0).toFixed(2), colorFn:()=>'var(--text)'},
    {key:'total improvement', label:'Fin. Score',  fmt:v=>parseFloat(v||0).toFixed(0), colorFn:v=>topScoreColor(v)}
  ];
  const turnColsDef = [
    {key:'total improvement', label:'Fin. Score', fmt:v=>parseFloat(v||0).toFixed(0), colorFn:v=>topScoreColor(v)},
    {key:'YTD Return %',      label:'YTD %',       fmt:topFmtPct, colorFn:v=>topPctColor(v)}
  ];

  const row2 = (card1, card2) => `<div class="top-grid-2" style="margin-bottom:16px;">${card1}${card2}</div>`;
  const row3 = (card1, card2, card3) => `<div class="top-grid-3" style="margin-bottom:16px;">${card1}${card2}${card3}</div>`;
  const card = (icon, title, tableId, rows, cols) => `
    <div class="top-table-card">
      <div class="top-table-head"><span class="th-icon">${icon}</span>${title}</div>
      <div style="overflow-x:auto;" id="wrap-${tableId}">${topTableHTML(tableId, rows, cols)}</div>
    </div>`;
  const cardScroll = (icon, title, tableId, rows, cols) => `
    <div class="top-table-card">
      <div class="top-table-head"><span class="th-icon">${icon}</span>${title} <span style="margin-left:auto;font-weight:600;color:var(--text3);">${rows.length}</span></div>
      <div style="overflow-x:auto;max-height:360px;overflow-y:auto;" id="wrap-${tableId}">${topTableHTML(tableId, rows, cols)}</div>
    </div>`;

  el.innerHTML = `<div style="padding-bottom:32px;">
    ${row2(
      cardScroll('🟢','Daily Upper Caps','dayGain',dayGainers,dayColsDef),
      cardScroll('🔴','Daily Lower Caps','dayLoss',dayLosers,dayColsDef)
    )}
    ${row2(
      cardScroll('🔊','Top Relative Volume (RVOL &gt; 1)','rvol',topRVOL,rvolColsDef),
      cardScroll('💹','Top Volume &gt; 1M','volMillion',topVolMillion,volMillionColsDef)
    )}
    ${row2(
      cardScroll('🔁','Turnaround Candidates (Loss Narrowing)','turn',turnaroundList,turnColsDef),
      card('💰','Top 10 Discount (Most Undervalued)','disc',topDisc,discColsDef)
    )}
    ${row2(
      cardScroll('🚀','Weekly Top Gainers','weekGain',weekGainers,weekColsDef),
      cardScroll('📉','Weekly Top Losers','weekLoss',weekLosers,weekColsDef)
    )}
    ${row2(
      cardScroll('🏅','Top per Sector — Fin. Score &gt; 80','score',topByScoreFiltered,scoreColsDef),
      cardScroll('📈','Top per Sector — YTD &gt; 10%','ytd',topByYTDFiltered,ytdColsDef)
    )}
  </div>`;
}


// ===== DISCLAIMER MODAL =====
function showDisclaimer(callback) {
  const overlay = document.getElementById('disclaimerOverlay');
  overlay._callback = callback || null;
  overlay.classList.add('open');
  document.getElementById('disclaimerModal').querySelector('.disclaimer-ok').focus();
}
function closeDisclaimer() {
  const overlay = document.getElementById('disclaimerOverlay');
  overlay.classList.remove('open');
  if (typeof overlay._callback === 'function') {
    overlay._callback();
    overlay._callback = null;
  }
}
// Close on overlay click (outside modal)
document.addEventListener('DOMContentLoaded', function() {
  document.getElementById('disclaimerOverlay').addEventListener('click', function(e) {
    if (e.target === this) closeDisclaimer();
  });
});

// Wrap toggleTechnical to show disclaimer first (only when revealing)
const _origToggleTechnical = toggleTechnical;
(function() {
  const origFn = toggleTechnical;
  window.toggleTechnical = function() {
    const table = document.getElementById('screenerTable');
    const isCurrentlyHidden = table.classList.contains('hide-technical');
    if (isCurrentlyHidden) {
      // About to SHOW technical — show disclaimer first, then toggle
      showDisclaimer(function() { origFn(); });
    } else {
      // About to HIDE — no disclaimer needed
      origFn();
    }
  };
})();



// ── Mobile chart tooltip dismiss ─────────────────────────────────────────────
// On touch devices, Chart.js tooltips appear on tap but have no built-in
// "tap elsewhere to dismiss" behaviour — they stay stuck on screen until
// the user taps the exact same spot again. This listener fires on every
// touchstart: if the touch lands outside all Company View chart canvases,
// it hides the active tooltip on every chart in the registry.
(function () {
  const COMPANY_CHART_IDS = ['chartEPS', 'chartRev', 'chartMargins',
                              'chartPeerScore', 'chartPeerYTD'];

  function dismissChartTooltips(touchedEl) {
    if (typeof charts === 'undefined') return;
    COMPANY_CHART_IDS.forEach(id => {
      const instance = charts[id];
      if (!instance) return;
      const canvas = document.getElementById(id);
      // Only dismiss if the touch was outside this specific canvas
      if (canvas && canvas.contains(touchedEl)) return;
      instance.tooltip.setActiveElements([], {x:0, y:0});
      instance.update('none');
    });
  }

  document.addEventListener('touchstart', function (e) {
    dismissChartTooltips(e.target);
  }, { passive: true });
})();

// Auto-fire ticker on page load — picks up inline baked-in SOURCE_DATA
// in saved admin.html without needing to wait for Excel upload.
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => setTimeout(buildMarketTicker, 200));
} else {
  setTimeout(buildMarketTicker, 200);
}

// ===== MOBILE: mirror the avatar initial + alert badge onto the bottom
// nav's Account button =====
// Only runs on pages that actually have the auth menu (index.html) —
// admin.html has no auth system at all, so this quietly no-ops there.
// Re-queries both source elements fresh on every mutation rather than
// holding onto element references, since auth.js replaces #authAvatarBtn's
// entire textContent (including its nested #authAlertBadge child) on every
// auth state change — the badge node itself gets swapped out, not just its
// text, so a stale reference to it would silently stop updating.
(function initMobileAvatarSync() {
  const userMenu = document.getElementById('authUserMenu');
  if (!userMenu) return;

  function syncMobileAvatar() {
    const circle = document.getElementById('mnavAvatarCircle');
    const badge = document.getElementById('mnavAvatarBadge');
    if (!circle) return;
    const avatarBtn = document.getElementById('authAvatarBtn');
    const initial = avatarBtn ? (avatarBtn.textContent || '').trim().charAt(0) : '';
    circle.textContent = initial || '?';

    if (!badge) return;
    const srcBadge = document.getElementById('authAlertBadge');
    if (srcBadge && !srcBadge.classList.contains('hidden') && srcBadge.textContent.trim() !== '0') {
      badge.textContent = srcBadge.textContent.trim();
      badge.style.display = 'flex';
    } else {
      badge.style.display = 'none';
    }
  }

  syncMobileAvatar();
  new MutationObserver(syncMobileAvatar).observe(userMenu, {
    subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class']
  });
})();

/* ===== Research feed: market news (Home), sector summaries (Sector tab), corporate briefings (Company tab) =====
   Data comes from research-feed.json, pushed from the private Google Sheet by NexusExport.gs.
   If the feed is missing or fails to load, nothing is shown and nothing breaks. */
(function () {
  'use strict';

  var FEED = null;
  var INDEX = null, INDEX_SIZE = -1;
  var BY_TICKER = null;
  var IMP = null, IMP_DIR = 'all', IMP_THEME = '', IMP_SHOW = 8;

  /* ---------- small helpers ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDate(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? (parseInt(m[3], 10) + ' ' + MONTHS[parseInt(m[2], 10) - 1] + ' ' + m[1]) : '';
  }
  function titleCase(s) {
    return String(s || '').toLowerCase().replace(/(^|[\s(\/-])([a-z])/g, function (_, a, b) { return a + b.toUpperCase(); })
      .replace(/\s*\/\s*/g, ' \u00b7 ').replace(/\b(And|Of)\b/g, function (w) { return w.toLowerCase(); });
  }
  function chip(view) {
    if (!view) return '';
    var cls = view === 'Positive' ? 'rs-pos' : view === 'Negative' ? 'rs-neg' : 'rs-neu';
    return '<span class="rs-chip ' + cls + '">' + esc(view) + '</span>';
  }
  function normName(s) {
    // drop ticker-style brackets "(GVGL)" but keep words in brackets, e.g. "Nishat (Chunian) Limited"
    return String(s || '').replace(/\([A-Z0-9]{2,8}\)/g, ' ').toLowerCase().replace(/&/g, ' and ').replace(/[()]/g, ' ')
      .replace(/\b(limited|ltd|company|co|corporation|corp|pakistan|pak|private|pvt|the|inc)\b/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ').replace(/^\s+|\s+$/g, '');
  }

  /* ---------- ticker / sector matching against SOURCE_DATA ---------- */
  function getIndex() {
    if (typeof SOURCE_DATA === 'undefined' || !SOURCE_DATA || !SOURCE_DATA.length) return null;
    if (INDEX && INDEX_SIZE === SOURCE_DATA.length) return INDEX;
    var tick = {}, names = {}, sectors = {};
    SOURCE_DATA.forEach(function (d) {
      var t = String(d.Ticker == null ? '' : d.Ticker).trim().toUpperCase();
      if (!t || t === '0') return;
      tick[t] = d;
      var n = normName(d.Name);
      if (n) (names[n] = names[n] || []).push(t);
      var sec = String(d.Sector || '').trim();
      if (sec && sec !== '0') sectors[sec] = 1;
    });
    INDEX = { tick: tick, names: names, sectors: Object.keys(sectors) };
    INDEX_SIZE = SOURCE_DATA.length;
    BY_TICKER = null;
    IMP = null;
    return INDEX;
  }

  // "Ghani Value Glass Limited (GVGL)" / "FFC" / "Nishat Mills Ltd" -> ['GVGL'] / ['FFC'] / ['NML']
  function resolve(text, ix) {
    var out = [], t = String(text || '').trim();
    if (!t) return out;
    var m, re = /\(([A-Z0-9]{2,8})\)/g;
    while ((m = re.exec(t)) !== null) if (ix.tick[m[1]]) out.push(m[1]);
    if (!out.length) {
      if (t === t.toUpperCase() && ix.tick[t]) out.push(t);
      else {
        var n = normName(t);
        if (n && ix.names[n] && ix.names[n].length === 1) out.push(ix.names[n][0]);
      }
    }
    return out;
  }

  // Which companies is this research item about?
  // 1) companies with a sentiment line, 2) the ticker in the headline ("ASTL: ...", "(MSOT)"),
  // 3) only when the headline names no company: tickers written in capitals in the Companies list.
  // Competitors that are merely mentioned (e.g. Buxly in the Berger note) are NOT matched.
  function matchItem(r, ix) {
    var views = {}, set = {};
    (r.impact || []).forEach(function (e) {
      resolve(e.name, ix).forEach(function (t) { set[t] = 1; if (!views[t]) views[t] = e; });
    });
    var h = String(r.headline || ''), prim = [], m = h.match(/^([A-Z0-9]{2,8})\s*[:\-\u2013\u2014]/);
    if (m && ix.tick[m[1]]) prim.push(m[1]);
    var re = /\(([A-Z0-9]{2,8})\)/g, mm;
    while ((mm = re.exec(h)) !== null) if (ix.tick[mm[1]]) prim.push(mm[1]);
    if (prim.length) {
      prim.forEach(function (t) { set[t] = 1; });
    } else {
      var cos = r.companies || [];
      cos.forEach(function (c) { c = String(c).trim(); if (c === c.toUpperCase() && ix.tick[c]) set[c] = 1; });
      if (!Object.keys(set).length && cos.length <= 2) {
        cos.forEach(function (c) { resolve(c, ix).forEach(function (t) { set[t] = 1; }); });
      }
    }
    return { tickers: Object.keys(set), views: views };
  }

  function byTicker() {
    var ix = getIndex();
    if (!ix || !FEED) return null;
    if (BY_TICKER) return BY_TICKER;
    var map = {};
    (FEED.research || []).forEach(function (r) {
      var mt = matchItem(r, ix);
      mt.tickers.forEach(function (t) { (map[t] = map[t] || []).push({ r: r, view: mt.views[t] || null }); });
    });
    BY_TICKER = map;
    return map;
  }

  function groupMatches(group, sectorName) {
    var toks = String(group).toUpperCase().split(/\s*\/\s*/), s = String(sectorName).toUpperCase();
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i].replace(/^\s+|\s+$/g, '');
      if (t && s.indexOf(t) === 0) return true;
    }
    return false;
  }

  /* ---------- feed freshness ---------- */
  function staleNote() {
    if (!FEED || !FEED.generatedAt) return '';
    var age = Date.now() - new Date(FEED.generatedAt).getTime();
    return age > 72 * 3600 * 1000
      ? '<div class="rs-warn">Heads up: this news feed was last refreshed ' + esc(fmtDate(FEED.generatedAt.slice(0, 10))) + ' and may be out of date.</div>'
      : '';
  }

  /* ---------- company impact news: tailwinds / headwinds that may move profits ---------- */
  function dirChip(d) {
    if (d === 'tailwind') return '<span class="rs-chip rs-pos">Tailwind</span>';
    if (d === 'headwind') return '<span class="rs-chip rs-neg">Headwind</span>';
    if (d === 'watch') return '<span class="rs-chip rs-neu">Neutral</span>';
    return '<span class="rs-chip rs-neu">Mixed</span>';
  }
  function themeChips(arr) {
    return (arr || []).map(function (t) { return '<span class="rs-chip rs-theme">' + esc(t) + '</span>'; }).join('');
  }
  function tkLink(t) { return '<a class="rs-tk" data-t="' + esc(t) + '">' + esc(t) + '</a>'; }

  // Only stories about companies Nexus covers, where at least one of them has a clear positive or negative effect.
  function getImpacts() {
    var ix = getIndex();
    if (!ix || !FEED) return null;
    if (IMP) return IMP;
    IMP = [];
    (FEED.impacts || []).forEach(function (it) {
      var tickers = [], pos = 0, neg = 0;
      var ents = (it.entries || []).map(function (e) {
        var tk = resolve(e.name, ix);
        tk.forEach(function (t) { if (tickers.indexOf(t) < 0) tickers.push(t); });
        if (tk.length) { if (e.view === 'Positive') pos++; else if (e.view === 'Negative') neg++; }
        return { name: e.name, view: e.view, note: e.note, tk: tk };
      });
      if (!tickers.length || (!pos && !neg)) return;
      IMP.push({ it: it, ents: ents, tickers: tickers, dir: pos && !neg ? 'tailwind' : (neg && !pos ? 'headwind' : 'mixed') });
    });
    return IMP;
  }

  function impactItemHtml(x, only) {
    var it = x.it, dir = x.dir;
    if (only) {                                     // company page: judge by this company's own line
      var p = 0, n = 0;
      x.ents.forEach(function (e) { if (e.tk.indexOf(only) >= 0) { if (e.view === 'Positive') p++; else if (e.view === 'Negative') n++; } });
      dir = (p || n) ? (p && !n ? 'tailwind' : (n && !p ? 'headwind' : 'mixed')) : 'watch';
    }
    var notes = x.ents.filter(function (e) { return e.tk.length && (!only || e.tk.indexOf(only) >= 0); }).map(function (e) {
      return '<div class="rs-note"><b>' + esc(e.tk[0]) + '</b> ' + chip(e.view) + ' ' + esc(e.note) + '</div>';
    }).join('');
    var url = /^https?:\/\//i.test(it.url || '') ? it.url : '';
    var more = (it.summary || url)
      ? '<details class="rs-more"><summary>Details &amp; source</summary>' +
        (it.summary ? '<p>' + esc(it.summary) + '</p>' : '') +
        (url ? '<p><a class="rs-src" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(it.src || 'Source') + ' \u2197</a></p>' : '') +
        '</details>' : '';
    return '<div class="rs-item"><div class="rs-top"><span class="rs-date">' + esc(fmtDate(it.date)) + '</span>' + dirChip(dir) + themeChips(it.themes) + '</div>' +
      '<div class="rs-headline">' + esc(it.headline) + '</div>' +
      (only ? '' : '<div class="rs-tks">' + x.tickers.slice(0, 4).map(tkLink).join(' ') + '</div>') + notes + more + '</div>';
  }

  function impactLineHtml(x) {
    var it = x.it;
    return '<div class="rs-co"><div style="flex:1;min-width:0;">' + dirChip(x.dir) + themeChips(it.themes) + ' ' +
      x.tickers.slice(0, 3).map(tkLink).join(', ') + ' <span class="rs-date">' + esc(fmtDate(it.date)) + '</span>' +
      '<div>' + esc(it.headline) + '</div></div></div>';
  }

  function impactsForGroup(g, ix) {
    var all = getImpacts();
    if (!all || !ix) return [];
    return all.filter(function (x) {
      return x.tickers.some(function (t) { var sec = ix.tick[t] && ix.tick[t].Sector; return sec && groupMatches(g.sector, sec); });
    });
  }
  function impactBadges(gi) {
    var t = 0, h = 0;
    gi.forEach(function (x) { if (x.dir === 'tailwind') t++; else if (x.dir === 'headwind') h++; });
    return (t ? '<span class="rs-chip rs-pos">\u25B2 ' + t + '</span>' : '') + (h ? '<span class="rs-chip rs-neg">\u25BC ' + h + '</span>' : '');
  }
  function profitDrivers(gi) {
    var html = '<div class="rs-h">Profit drivers \u2014 tailwinds &amp; headwinds (last ' + esc(FEED.impactDays || 7) + ' days)</div>';
    html += gi.slice(0, 5).map(impactLineHtml).join('');
    if (gi.length > 5) html += '<details class="rs-more"><summary>More (' + (gi.length - 5) + ')</summary>' + gi.slice(5).map(impactLineHtml).join('') + '</details>';
    return html;
  }

  function impactHomeInner() {
    var all = getImpacts();
    if (!all || !all.length) return '';
    var nT = 0, nH = 0, themes = {};
    all.forEach(function (x) {
      if (x.dir === 'tailwind') nT++; else if (x.dir === 'headwind') nH++;
      (x.it.themes || []).forEach(function (t) { themes[t] = (themes[t] || 0) + 1; });
    });
    var list = all.filter(function (x) {
      return (IMP_DIR === 'all' || x.dir === IMP_DIR) && (!IMP_THEME || (x.it.themes || []).indexOf(IMP_THEME) >= 0);
    });
    function fb(act, v, label, on) {
      return '<button type="button" class="rs-fbtn' + (on ? ' rs-on' : '') + '" data-rs="' + act + '" data-v="' + esc(v) + '">' + esc(label) + '</button>';
    }
    var html = '<div class="home-section-label">Company Impact Watch<span class="home-section-sub">\u2014 tailwinds &amp; headwinds that may move profits (last ' + esc(FEED.impactDays || 7) + ' days)</span></div>' +
      '<div class="rs-card">' + staleNote() +
      '<div class="rs-filters">' + fb('imp-dir', 'all', 'All (' + all.length + ')', IMP_DIR === 'all') +
      fb('imp-dir', 'tailwind', 'Tailwinds (' + nT + ')', IMP_DIR === 'tailwind') +
      fb('imp-dir', 'headwind', 'Headwinds (' + nH + ')', IMP_DIR === 'headwind') + '</div>';
    var tn = Object.keys(themes).sort(function (a, b) { return themes[b] - themes[a]; });
    if (tn.length) {
      html += '<div class="rs-filters">' + fb('imp-theme', '', 'All themes', !IMP_THEME) +
        tn.map(function (t) { return fb('imp-theme', t, t + ' (' + themes[t] + ')', IMP_THEME === t); }).join('') + '</div>';
    }
    if (!list.length) html += '<div class="rs-quiet">Nothing matches this filter.</div>';
    else {
      html += list.slice(0, IMP_SHOW).map(function (x) { return impactItemHtml(x, ''); }).join('');
      if (list.length > IMP_SHOW) html += '<div class="rs-actions"><button type="button" class="rs-btn" data-rs="imp-more">Show more (' + (list.length - IMP_SHOW) + ')</button></div>';
    }
    return html + '</div>';
  }

  /* ---------- HOME: market news (WhatsApp-style text) ---------- */
  function fmtShare(text) {
    var h = esc(text);
    h = h.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, '$1<strong>$2</strong>');
    h = h.replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
    return h.replace(/\n/g, '<br>');
  }

  function renderHome() {
    var host = document.getElementById('tab-home');
    if (!host) return;
    ['rsHomeImpact', 'rsHomeNews'].forEach(function (id) {
      var o = document.getElementById(id);
      if (o && o.parentNode) o.parentNode.removeChild(o);
    });
    if (!FEED) return;
    var first = host.querySelector('.home-section');
    if (!first) return;                       // Home not built yet - will be added after buildHomeTab runs
    var anchor = first, inner = impactHomeInner();
    if (inner) {
      var ic = document.createElement('div');
      ic.className = 'home-section';
      ic.id = 'rsHomeImpact';
      ic.innerHTML = inner;
      anchor.parentNode.insertBefore(ic, anchor.nextSibling);
      anchor = ic;
    }
    if (FEED.share) {
      var card = document.createElement('div');
      card.className = 'home-section';
      card.id = 'rsHomeNews';
      card.innerHTML =
        '<div class="home-section-label">Market News<span class="home-section-sub">\u2014 daily digest, AI-generated, not investment advice</span></div>' +
        '<div class="rs-card">' + staleNote() +
        '<div id="rsNewsText" class="rs-news rs-clamp">' + fmtShare(FEED.share) + '</div>' +
        '<div class="rs-actions">' +
        '<button type="button" class="rs-btn" data-rs="toggle-news">Show full briefing</button>' +
        '<button type="button" class="rs-btn" data-rs="copy-news">Copy for WhatsApp</button>' +
        '</div></div>';
      anchor.parentNode.insertBefore(card, anchor.nextSibling);
    }
  }

  /* ---------- SECTOR tab: sector news summary ---------- */
  function researchForSector(groupName) {
    return (FEED.research || []).filter(function (r) { return String(r.sector || '').toUpperCase() === String(groupName).toUpperCase(); });
  }

  function tickerLinks(r, ix) {
    if (!ix) return '';
    var mt = matchItem(r, ix);
    return mt.tickers.slice(0, 4).map(function (t) {
      return '<a class="rs-tk" data-t="' + esc(t) + '">' + esc(t) + '</a>';
    }).join(', ');
  }

  function researchList(items, ix) {
    return items.map(function (r) {
      var tl = tickerLinks(r, ix);
      return '<div class="rs-co"><div><span class="rs-date">' + esc(fmtDate(r.date)) + '</span> ' +
        esc(r.headline) + (tl ? ' \u00b7 ' + tl : '') + '</div></div>';
    }).join('');
  }

  function renderSector() {
    var host = document.getElementById('tab-sector');
    if (!host) return;
    var box = document.getElementById('rsSectorNews');
    if (!box) {
      box = document.createElement('div');
      box.id = 'rsSectorNews';
      host.insertBefore(box, host.firstChild);
    }
    if (!FEED || !(FEED.sectors || []).length) { box.innerHTML = ''; return; }
    var ix = getIndex();
    var updated = (FEED.sectors[0] && FEED.sectors[0].updated) || '';
    var html = '<div class="rs-card"><div class="rs-title"><span>Sector News Summary</span>' +
      '<span class="rs-sub">' + (updated ? 'Updated ' + esc(updated) + ' \u00b7 ' : '') + 'tap a sector to expand</span></div>' + staleNote();

    FEED.sectors.forEach(function (g) {
      var covers = ix ? ix.sectors.filter(function (s) { return groupMatches(g.sector, s); }).sort() : [];
      var res = researchForSector(g.sector);
      var hasNews = !!(g.summary || '').replace(/\s+/g, '');
      var gi = impactsForGroup(g, ix);
      html += '<details class="rs-group"><summary><span class="rs-gname">' + esc(titleCase(g.sector)) + '</span>' +
        (g.outlook ? chip(g.outlook) : '') +
        (g.topics ? '<span class="rs-sub">' + esc(g.topics) + ' stories</span>' : '') + impactBadges(gi) + '</summary><div class="rs-gbody">' +
        (hasNews ? '<div>' + esc(g.summary).replace(/\n/g, '<br>') + '</div>' : '<div class="rs-quiet">No summary available for this period.</div>');
      if ((g.companies || []).length) {
        html += '<div class="rs-h">Key companies affected</div>';
        g.companies.forEach(function (c) {
          var tk = ix && c.name ? resolve(c.name, ix) : [];
          var nm = tk.length === 1
            ? '<a class="rs-tk" data-t="' + esc(tk[0]) + '">' + esc(c.name) + '</a>'
            : esc(c.name || '');
          html += '<div class="rs-co"><div style="flex:1;min-width:0;"><b>' + nm + '</b> ' + chip(c.view) +
            (c.note ? '<div style="color:var(--text2);margin-top:2px;">' + esc(c.note) + '</div>' : '') + '</div></div>';
        });
      }
      if (gi.length) html += profitDrivers(gi);
      if (res.length) html += '<div class="rs-h">Research &amp; briefings (' + res.length + ')</div>' + researchList(res, ix);
      if (covers.length) html += '<div class="rs-h">Nexus sectors covered</div><div class="rs-covers">' + esc(covers.join(' \u00b7 ')) + '</div>';
      html += '</div></details>';
    });

    (FEED.quietSectors || []).forEach(function (q) {
      var res = researchForSector(q);
      var gi = impactsForGroup({ sector: q }, ix);
      html += '<details class="rs-group"><summary><span class="rs-gname">' + esc(titleCase(q)) + '</span>' +
        '<span class="rs-sub">no sector summary this period</span>' + impactBadges(gi) + '</summary><div class="rs-gbody">' + (gi.length ? profitDrivers(gi) : '') +
        (res.length ? '<div class="rs-h" style="margin-top:0;">Research &amp; briefings (' + res.length + ')</div>' + researchList(res, ix)
          : '<div class="rs-quiet">No news or research for this sector right now.</div>') +
        '</div></details>';
    });
    box.innerHTML = html + '</div>';
  }

  /* ---------- COMPANY tab: corporate briefings ---------- */
  function renderCompany(ticker) {
    var anchor = document.getElementById('chartsAndKpi');
    if (!anchor || !anchor.parentNode) return;
    var box = document.getElementById('rsCompanyBriefings');
    if (!box) {
      box = document.createElement('div');
      box.id = 'rsCompanyBriefings';
      anchor.parentNode.insertBefore(box, anchor);
    }
    box.innerHTML = '';
    var map = byTicker();
    var tkr = ticker ? String(ticker).toUpperCase() : '';
    var items = map && tkr ? (map[tkr] || []) : [];
    var imps = (getImpacts() || []).filter(function (x) { return x.tickers.indexOf(tkr) >= 0; });
    if (!items.length && !imps.length) return;

    function itemHtml(it) {
      var r = it.r;
      var note = it.view && it.view.note ? it.view.note : '';
      var more = (r.summary || r.figures)
        ? '<details class="rs-more"><summary>Full summary &amp; key figures</summary>' +
          (r.summary ? '<p>' + esc(r.summary).replace(/\n/g, '<br>') + '</p>' : '') +
          (r.figures ? '<p><strong>Key figures:</strong> ' + esc(r.figures).replace(/\n/g, '<br>') + '</p>' : '') +
          '</details>' : '';
      return '<div class="rs-item"><div class="rs-top"><span class="rs-date">' + esc(fmtDate(r.date)) + '</span>' +
        (r.type ? '<span class="rs-chip rs-type">' + esc(r.type) + '</span>' : '') +
        (it.view ? chip(it.view.view) : '') + '</div>' +
        '<div class="rs-headline">' + esc(r.headline) + '</div>' +
        (note ? '<div class="rs-note">' + esc(note) + '</div>' : '') + more + '</div>';
    }

    var html = '';
    if (items.length) {
      html += '<div class="rs-card"><div class="rs-title"><span>Corporate Briefings &amp; Research</span>' +
        '<span class="rs-sub">' + items.length + (items.length === 1 ? ' item' : ' items') + '</span></div>' + staleNote();
      html += items.slice(0, 3).map(itemHtml).join('');
      if (items.length > 3) {
        html += '<details class="rs-more"><summary>Earlier (' + (items.length - 3) + ')</summary>' +
          items.slice(3).map(itemHtml).join('') + '</details>';
      }
      html += '</div>';
    }
    if (imps.length) {
      html += '<div class="rs-card"><div class="rs-title"><span>Tailwinds &amp; Headwinds</span>' +
        '<span class="rs-sub">news that may affect profits \u00b7 last ' + esc(FEED.impactDays || 7) + ' days</span></div>' +
        imps.slice(0, 4).map(function (x) { return impactItemHtml(x, tkr); }).join('');
      if (imps.length > 4) {
        html += '<details class="rs-more"><summary>More (' + (imps.length - 4) + ')</summary>' +
          imps.slice(4).map(function (x) { return impactItemHtml(x, tkr); }).join('') + '</details>';
      }
      html += '</div>';
    }
    box.innerHTML = html;
  }

  /* ---------- events (delegated) ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('.rs-tk') : null;
    if (a) {
      e.preventDefault();
      var t = a.getAttribute('data-t');
      if (t && typeof window.openCompanyFromHome === 'function') window.openCompanyFromHome(t);
      return;
    }
    var b = e.target.closest ? e.target.closest('[data-rs]') : null;
    if (!b) return;
    var act = b.getAttribute('data-rs');
    if (act === 'imp-dir' || act === 'imp-theme' || act === 'imp-more') {
      if (act === 'imp-dir') { IMP_DIR = b.getAttribute('data-v') || 'all'; IMP_SHOW = 8; }
      else if (act === 'imp-theme') { IMP_THEME = b.getAttribute('data-v') || ''; IMP_SHOW = 8; }
      else IMP_SHOW += 10;
      var hc = document.getElementById('rsHomeImpact');
      if (hc) hc.innerHTML = impactHomeInner();
      return;
    }
    if (act === 'toggle-news') {
      var el = document.getElementById('rsNewsText');
      if (!el) return;
      var open = el.classList.toggle('rs-clamp');
      b.textContent = open ? 'Show full briefing' : 'Show less';
    } else if (act === 'copy-news' && FEED && FEED.share) {
      var done = function () { b.textContent = 'Copied \u2713'; setTimeout(function () { b.textContent = 'Copy for WhatsApp'; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(FEED.share).then(done, function () { b.textContent = 'Copy failed'; });
      } else {
        var ta = document.createElement('textarea');
        ta.value = FEED.share; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (err) { b.textContent = 'Copy failed'; }
        document.body.removeChild(ta);
      }
    }
  });

  /* ---------- public hooks (called from buildHomeTab / loadTicker / switchTab / startup in app.js) ---------- */
  function refresh() {
    renderHome();
    renderSector();
    var t = (typeof currentTicker !== 'undefined') ? currentTicker : null;
    if (t) renderCompany(t);
  }
  window.RS = { renderHome: renderHome, renderSector: renderSector, renderCompany: renderCompany, refresh: refresh };

  /* ---------- load the feed (skipped when opened as a local file, e.g. admin.html) ---------- */
  if (location.protocol !== 'file:') {
    fetch('./research-feed.json?t=' + Date.now())
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) { FEED = d; BY_TICKER = null; IMP = null; refresh(); })
      .catch(function (err) { console.warn('[research] feed not loaded:', err.message || err); });
  }
})();
