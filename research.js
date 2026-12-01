/* ============================================================================
   research.js - Nexus PSX
   Market news (Home), sector summaries (Sector tab), corporate briefings (Company tab).
   Data comes from research-feed.json, pushed from the private Google Sheet by NexusExport.gs.
   Load AFTER app.js. If the feed is missing or fails to load, nothing is shown and nothing breaks.
   ========================================================================== */
(function () {
  'use strict';

  var FEED = null;
  var INDEX = null, INDEX_SIZE = -1;
  var BY_TICKER = null;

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

  /* ---------- styles ---------- */
  function injectCss() {
    if (document.getElementById('rsCss')) return;
    var st = document.createElement('style');
    st.id = 'rsCss';
    st.textContent = [
      '.rs-card{background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:14px 16px;margin-bottom:16px;}',
      '.rs-title{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--text);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;}',
      '.rs-sub{font-size:11px;font-weight:500;text-transform:none;letter-spacing:0;color:var(--text2);}',
      '.rs-warn{font-size:11px;color:var(--warn);margin-bottom:8px;}',
      '.rs-chip{display:inline-block;padding:2px 8px;border-radius:100px;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;white-space:nowrap;}',
      '.rs-pos{background:rgba(34,197,94,.12);color:var(--success);border:1px solid rgba(34,197,94,.25);}',
      '.rs-neg{background:rgba(239,68,68,.12);color:var(--danger);border:1px solid rgba(239,68,68,.25);}',
      '.rs-neu{background:rgba(245,158,11,.12);color:var(--warn);border:1px solid rgba(245,158,11,.25);}',
      '.rs-type{background:var(--surface2);color:var(--text2);border:1px solid var(--border);}',
      '.rs-news{font-size:13px;line-height:1.55;color:var(--text);word-break:break-word;}',
      '.rs-clamp{max-height:230px;overflow:hidden;position:relative;}',
      '.rs-clamp::after{content:"";position:absolute;left:0;right:0;bottom:0;height:60px;background:linear-gradient(transparent,var(--surface));pointer-events:none;}',
      '.rs-btn{background:var(--surface2);color:var(--text);border:1px solid var(--border);border-radius:8px;padding:6px 12px;font-size:12px;font-weight:600;cursor:pointer;}',
      '.rs-btn:hover{border-color:var(--accent);}',
      '.rs-actions{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;}',
      '.rs-group{border:1px solid var(--border);border-radius:10px;margin-bottom:8px;background:var(--surface);}',
      '.rs-group>summary{cursor:pointer;padding:10px 12px;font-size:13px;font-weight:600;color:var(--text);display:flex;align-items:center;gap:8px;flex-wrap:wrap;list-style:none;}',
      '.rs-group>summary::-webkit-details-marker{display:none;}',
      '.rs-group>summary::before{content:"\\25B8";color:var(--text2);font-size:11px;}',
      '.rs-group[open]>summary::before{content:"\\25BE";}',
      '.rs-gname{flex:1;min-width:140px;}',
      '.rs-gbody{padding:0 12px 12px;font-size:13px;line-height:1.55;color:var(--text);}',
      '.rs-h{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--text2);margin:12px 0 6px;}',
      '.rs-co{display:flex;gap:8px;align-items:flex-start;padding:5px 0;border-top:1px solid var(--border);font-size:12px;}',
      '.rs-co:first-of-type{border-top:none;}',
      '.rs-co b{min-width:0;}',
      '.rs-tk{color:var(--accent);font-weight:700;text-decoration:none;cursor:pointer;}',
      '.rs-tk:hover{text-decoration:underline;}',
      '.rs-covers{font-size:11px;color:var(--text2);}',
      '.rs-item{padding:10px 0;border-top:1px solid var(--border);}',
      '.rs-item:first-of-type{border-top:none;padding-top:0;}',
      '.rs-top{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:4px;}',
      '.rs-date{font-size:11px;color:var(--text2);margin-right:2px;}',
      '.rs-headline{font-size:13px;font-weight:700;color:var(--text);}',
      '.rs-note{font-size:12px;color:var(--text);margin-top:4px;line-height:1.5;}',
      '.rs-more>summary{cursor:pointer;font-size:12px;color:var(--accent);margin-top:6px;}',
      '.rs-more p{font-size:12px;line-height:1.55;margin:6px 0 0;color:var(--text);}',
      '.rs-quiet{font-size:12px;color:var(--text2);padding:6px 2px;}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---------- feed freshness ---------- */
  function staleNote() {
    if (!FEED || !FEED.generatedAt) return '';
    var age = Date.now() - new Date(FEED.generatedAt).getTime();
    return age > 72 * 3600 * 1000
      ? '<div class="rs-warn">Heads up: this news feed was last refreshed ' + esc(fmtDate(FEED.generatedAt.slice(0, 10))) + ' and may be out of date.</div>'
      : '';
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
    var old = document.getElementById('rsHomeNews');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    if (!FEED || !FEED.share) return;
    var first = host.querySelector('.home-section');
    if (!first) return;                       // Home not built yet - will be added after buildHomeTab runs
    injectCss();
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
    first.parentNode.insertBefore(card, first.nextSibling);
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
    injectCss();
    var ix = getIndex();
    var updated = (FEED.sectors[0] && FEED.sectors[0].updated) || '';
    var html = '<div class="rs-card"><div class="rs-title"><span>Sector News Summary</span>' +
      '<span class="rs-sub">' + (updated ? 'Updated ' + esc(updated) + ' \u00b7 ' : '') + 'tap a sector to expand</span></div>' + staleNote();

    FEED.sectors.forEach(function (g) {
      var covers = ix ? ix.sectors.filter(function (s) { return groupMatches(g.sector, s); }).sort() : [];
      var res = researchForSector(g.sector);
      var hasNews = !!(g.summary || '').replace(/\s+/g, '');
      html += '<details class="rs-group"><summary><span class="rs-gname">' + esc(titleCase(g.sector)) + '</span>' +
        (g.outlook ? chip(g.outlook) : '') +
        (g.topics ? '<span class="rs-sub">' + esc(g.topics) + ' stories</span>' : '') + '</summary><div class="rs-gbody">' +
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
      if (res.length) html += '<div class="rs-h">Research &amp; briefings (' + res.length + ')</div>' + researchList(res, ix);
      if (covers.length) html += '<div class="rs-h">Nexus sectors covered</div><div class="rs-covers">' + esc(covers.join(' \u00b7 ')) + '</div>';
      html += '</div></details>';
    });

    (FEED.quietSectors || []).forEach(function (q) {
      var res = researchForSector(q);
      html += '<details class="rs-group"><summary><span class="rs-gname">' + esc(titleCase(q)) + '</span>' +
        '<span class="rs-sub">no news in the last 7 days</span></summary><div class="rs-gbody">' +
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
    var items = map && ticker ? map[String(ticker).toUpperCase()] : null;
    if (!items || !items.length) return;
    injectCss();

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

    var html = '<div class="rs-card"><div class="rs-title"><span>Corporate Briefings &amp; Research</span>' +
      '<span class="rs-sub">' + items.length + (items.length === 1 ? ' item' : ' items') + '</span></div>' + staleNote();
    html += items.slice(0, 3).map(itemHtml).join('');
    if (items.length > 3) {
      html += '<details class="rs-more"><summary>Earlier (' + (items.length - 3) + ')</summary>' +
        items.slice(3).map(itemHtml).join('') + '</details>';
    }
    box.innerHTML = html + '</div>';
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

  /* ---------- hook into app.js without editing it ---------- */
  function wrap(name, after) {
    var orig = window[name];
    if (typeof orig !== 'function') return;
    window[name] = function () {
      var res = orig.apply(this, arguments);
      try { after.apply(null, arguments); } catch (err) { console.warn('[research.js]', name, err); }
      return res;
    };
  }
  wrap('buildHomeTab', renderHome);
  wrap('loadTicker', function (t) { renderCompany(t); });
  wrap('switchTab', function (name) { if (name === 'sector') renderSector(); });

  /* ---------- load the feed ---------- */
  fetch('./research-feed.json?t=' + Date.now())
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (d) {
      FEED = d; BY_TICKER = null;
      renderHome();
      renderSector();
      var t = (typeof currentTicker !== 'undefined') ? currentTicker : null;
      if (t) renderCompany(t);
    })
    .catch(function (err) { console.warn('[research.js] feed not loaded:', err.message || err); });
})();
