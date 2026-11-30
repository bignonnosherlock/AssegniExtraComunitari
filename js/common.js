/* ==========================================================
   common.js – funzioni condivise: formattazione, fonti,
   tabelle, filtri, stile dei grafici.
   ========================================================== */
window.App = window.App || {};

(function (App) {
  'use strict';

  var fmtEuroNum = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, useGrouping: 'always' });
  var fmtIntNum = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0, useGrouping: 'always' });
  var fmtPctNum = new Intl.NumberFormat('it-IT', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 2 });
  var NA = 'n.d.';

  function euro(v) { return v == null ? NA : fmtEuroNum.format(v); }
  function int(v) { return v == null ? NA : fmtIntNum.format(v); }
  function pct(v) { return v == null || !isFinite(v) ? NA : fmtPctNum.format(v); }

  function compactEuro(v) {
    if (v == null) return NA;
    var a = Math.abs(v);
    var f = function (x, d) { return x.toLocaleString('it-IT', { maximumFractionDigits: d }); };
    if (a >= 1e9) return f(v / 1e9, 2) + ' mld €';
    if (a >= 1e6) return f(v / 1e6, 2) + ' mln €';
    if (a >= 1e3) return f(v / 1e3, 1) + ' mila €';
    return f(v, 2) + ' €';
  }

  // Importo medio annuo calcolato = importo_euro / n_beneficiari
  function mediaAnnua(importo, beneficiari) {
    if (importo == null || beneficiari == null || beneficiari <= 0) return null;
    return importo / beneficiari;
  }
  // Quota % = importo_euro / spesa_totale_prestazione
  function quota(importo, totale) {
    if (importo == null || totale == null || totale <= 0) return null;
    return importo / totale;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function safeUrl(u) {
    var s = String(u || '').trim();
    return /^https?:\/\//i.test(s) ? s : '';
  }

  // Link alla fonte di una riga (testo da "fonte", URL da "link_fonte").
  // Riga marcata come stima: "Stima elaborata" nel campo fonte o note.
  function isStima(row) {
    return row.tipo_dato === 'stima' || /stima elaborata/i.test(String(row.fonte || '') + ' ' + String(row.note || ''));
  }
  // Etichetta del tipo di dato (colonna tipo_dato): dato contabile, dato statistico o stima.
  function tipoBadge(row) {
    if (isStima(row)) return STIMA_BADGE;
    if (!row.tipo_dato) return '';
    return '<span class="badge badge-tipo" title="Tipo di dato">' + esc(row.tipo_dato) + '</span>';
  }
  var STIMA_BADGE = '<span class="badge badge-stima" title="Valore stimato: metodo indicato nella colonna note">stima</span>';

  function sourceHtml(row, labelField) {
    var label = row[labelField || 'fonte'] || row.ente_fonte || 'Fonte';
    var url = safeUrl(row.link_fonte);
    var out = url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(label) + '</a>' : esc(label);
    var b = tipoBadge(row);
    return out + (b ? ' ' + b : '');
  }

  // Elenco delle fonti (uniche) usate in un grafico o in una sezione.
  function renderSources(container, rows, labelField) {
    var seen = {};
    var items = [];
    rows.forEach(function (r) {
      var key = (r[labelField || 'fonte'] || '') + '|' + (r.link_fonte || '');
      if (seen[key]) return;
      seen[key] = true;
      items.push('<li>' + sourceHtml(r, labelField) + '</li>');
    });
    container.innerHTML = items.length
      ? (items.length > 4
        ? '<details class="sources-box"><summary>Fonti dei dati mostrati (' + items.length + ')</summary><ul>' + items.join('') + '</ul></details>'
        : '<strong>Fonti dei dati mostrati:</strong><ul>' + items.join('') + '</ul>')
      : '';
  }

  function empty(container, msg) {
    container.innerHTML = '<div class="empty">' + esc(msg || 'Nessun dato pubblicabile disponibile.') + '</div>';
  }

  function emptyMsg(res) {
    if (res.error) return 'Impossibile caricare ' + res.file + ' (' + res.error + ').';
    if (!res.total) return 'Il file ' + res.file + ' non contiene righe di dati.';
    var esempio = res.excluded.filter(function (e) { return /esempio=true/.test(e.motivo); }).length;
    var howTo = ' Per pubblicare un dato: inserire una riga con valori reali, compilare la fonte e impostare esempio=false (istruzioni nel README).';
    if (esempio === res.excluded.length) {
      return 'Nessun dato ancora inserito: ' + res.file + ' contiene solo ' + esempio + ' righe di esempio (esempio=true), che non vengono pubblicate.' + howTo;
    }
    return 'Nessun dato pubblicabile in ' + res.file + ': ' + res.excluded.length + ' righe escluse (' + esempio +
      ' di esempio, ' + (res.excluded.length - esempio) + ' senza fonte o con valori non validi; motivi riga per riga nella console del browser).' + howTo;
  }

  function loadStatus(container, results) {
    if (!container) return;
    container.textContent = results.map(function (r) {
      return r.file + ': ' + r.rows.length + ' righe pubblicate su ' + r.total;
    }).join(' · ');
  }

  /* ---------- Tabelle ----------
     columns: [{ key, label, num:true, html:fn(row), text:fn(row) }]
     Nessuno scorrimento orizzontale: testi lunghi abbreviati con "mostra tutto";
     su schermi stretti ogni riga diventa una scheda (CSS, attributo data-label). */
  var LONG = 140;
  function cellText(v) {
    var t = String(v == null ? '' : v);
    if (t.length <= LONG) return esc(t);
    var cut = t.lastIndexOf(' ', 110); if (cut < 60) cut = 110;
    return '<details><summary>' + esc(t.slice(0, cut)) + '… <span class="more">mostra tutto</span></summary>' + esc(t.slice(cut)) + '</details>';
  }
  function table(container, columns, rows, opts) {
    opts = opts || {};
    if (!rows.length) { empty(container, opts.emptyText || 'Nessuna riga corrisponde ai filtri selezionati.'); return; }
    // valori già renderizzati; le colonne vuote in tutte le righe vengono nascoste
    var cells = rows.map(function (r) {
      return columns.map(function (c) {
        var v;
        if (c.html) v = c.html(r);
        else if (c.text) v = c.num ? esc(c.text(r)) : cellText(c.text(r));
        else v = c.num ? esc(r[c.key]) : cellText(r[c.key]);
        return v == null ? '' : String(v);
      });
    });
    var keep = columns.map(function (c, i) { return c.keep || cells.some(function (row) { return row[i] !== ''; }); });
    var h = '<div class="table-scroll"><table' + (opts.cls ? ' class="' + opts.cls + '"' : '') + '>';
    if (opts.caption) h += '<caption>' + esc(opts.caption) + '</caption>';
    h += '<thead><tr>' + columns.map(function (c, i) {
      var thCls = [c.num ? 'num' : '', c.grp ? 'g' + c.grp : ''].join(' ').trim();
      return keep[i] ? '<th scope="col"' + (thCls ? ' class="' + thCls + '"' : '') + '>' + esc(c.label) + '</th>' : '';
    }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r, ri) {
      var cls = opts.rowClass ? opts.rowClass(r) : '';
      h += '<tr' + (cls ? ' class="' + cls + '"' : '') + '>' + columns.map(function (c, i) {
        if (!keep[i]) return '';
        var tdCls = [c.num ? 'num' : (c.nowrap ? 'nowrap' : ''), c.cls || '', c.grp ? 'g' + c.grp : ''].join(' ').trim();
        return '<td data-label="' + esc(c.label) + '"' + (tdCls ? ' class="' + tdCls + '"' : '') + '>' + cells[ri][i] + '</td>';
      }).join('') + '</tr>';
    });
    h += '</tbody></table></div>';
    container.innerHTML = h;
  }

  /* ---------- Filtri ---------- */
  function uniq(values) {
    var out = [];
    values.forEach(function (v) { if (v !== '' && v != null && out.indexOf(v) === -1) out.push(v); });
    return out;
  }

  function fillSelect(select, values, allLabel, labelFn) {
    var current = select.value;
    var h = allLabel ? '<option value="">' + esc(allLabel) + '</option>' : '';
    values.forEach(function (v) {
      h += '<option value="' + esc(v) + '">' + esc(labelFn ? labelFn(v) : v) + '</option>';
    });
    select.innerHTML = h;
    if (current && values.map(String).indexOf(current) !== -1) select.value = current;
  }

  /* ---------- Stile grafici ---------- */
  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }
  function series(i) { return cssVar('--series-' + ((i % 8) + 1)); }
  function naturaColor(natura) { return natura === 'previdenziale' ? series(0) : series(1); }

  function applyChartDefaults() {
    if (!window.Chart) return;
    Chart.defaults.font.family = cssVar('--font') || 'system-ui, sans-serif';
    Chart.defaults.plugins.legend.labels.usePointStyle = true;
    Chart.defaults.font.size = 12;
    Chart.defaults.color = cssVar('--text-2');
    Chart.defaults.borderColor = cssVar('--grid');
    Chart.defaults.maintainAspectRatio = false;
    Chart.defaults.animation = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration: 900, easing: 'easeOutQuart' };
    Chart.defaults.plugins.legend.labels.boxWidth = 12;
    Chart.defaults.plugins.legend.labels.boxHeight = 12;
    Chart.defaults.plugins.legend.labels.color = cssVar('--text');
    Chart.defaults.plugins.tooltip.backgroundColor = cssVar('--surface');
    Chart.defaults.plugins.tooltip.titleColor = cssVar('--text');
    Chart.defaults.plugins.tooltip.bodyColor = cssVar('--text');
    Chart.defaults.plugins.tooltip.footerColor = cssVar('--text-2');
    Chart.defaults.plugins.tooltip.borderColor = cssVar('--axis');
    Chart.defaults.plugins.tooltip.borderWidth = 1;
    Chart.defaults.plugins.tooltip.padding = 10;
  }

  function barDataset(label, data, color, extra) {
    var ds = {
      label: label,
      data: data,
      backgroundColor: color,
      hoverBackgroundColor: color,
      borderRadius: 4,
      borderSkipped: 'start',
      maxBarThickness: 48,
      categoryPercentage: 0.8,
      barPercentage: 0.9
    };
    Object.keys(extra || {}).forEach(function (k) { ds[k] = extra[k]; });
    return ds;
  }

  function euroAxis(axis) {
    return {
      beginAtZero: true,
      grid: { color: cssVar('--grid') },
      border: { color: cssVar('--axis') },
      ticks: { callback: function (v) { return compactEuro(v); } },
      title: axis && axis.title ? { display: true, text: axis.title } : undefined
    };
  }
  function catAxis() {
    return { grid: { display: false }, border: { color: cssVar('--axis') } };
  }

  // Gestione istanze: distrugge il grafico precedente sullo stesso canvas.
  var charts = {};
  function chart(id, config) {
    if (charts[id]) charts[id].destroy();
    var canvas = document.getElementById(id);
    if (!canvas || !window.Chart) return null;
    charts[id] = new Chart(canvas, config);
    return charts[id];
  }

  /* Legenda HTML a bottoni (attiva/disattiva una serie; "Mostra tutto" ripristina). */
  function legend(ch, container) {
    if (!ch || !container) return;
    ch.options.plugins.legend.display = false;
    ch.update('none');
    function draw() {
      var items = ch.data.datasets.map(function (ds, i) {
        var on = ch.isDatasetVisible(i);
        return '<button type="button" class="lg-btn' + (on ? '' : ' off') + '" data-i="' + i + '" aria-pressed="' + on + '">' +
          '<span class="swatch" style="background:' + esc(ds.backgroundColor) + '"></span>' + esc(ds.label) + '</button>';
      });
      var anyOff = ch.data.datasets.some(function (d, i) { return !ch.isDatasetVisible(i); });
      container.innerHTML = items.join('') + (anyOff ? '<button type="button" class="lg-btn lg-all" data-all="1">Mostra tutto</button>' : '');
    }
    container.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.all) ch.data.datasets.forEach(function (d, i) { ch.setDatasetVisibility(i, true); });
      else { var i = +b.dataset.i; ch.setDatasetVisibility(i, !ch.isDatasetVisible(i)); }
      ch.update(); draw();
    };
    draw();
  }

  /* Plugin per una linea verticale di annotazione su un asse a categorie.
     options.plugins.markerLine = { index: <indice categoria>, label: 'testo' } */
  var markerLinePlugin = {
    id: 'markerLine',
    afterDatasetsDraw: function (c, args, opts) {
      if (!opts || opts.index == null || opts.index < 0) return;
      var x = c.scales.x;
      if (!x) return;
      var px = opts.index === 0 ? x.left : (x.getPixelForTick(opts.index - 1) + x.getPixelForTick(opts.index)) / 2;
      var ctx = c.ctx;
      ctx.save();
      ctx.strokeStyle = cssVar('--text-2');
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, c.chartArea.top);
      ctx.lineTo(px, c.chartArea.bottom);
      ctx.stroke();
      ctx.setLineDash([]);
      if (opts.label) {
        ctx.fillStyle = cssVar('--text');
        ctx.font = '12px ' + (cssVar('--font') || 'sans-serif');
        var tw = ctx.measureText(opts.label).width;
        var tx = px + 6;
        if (tx + tw > c.chartArea.right) tx = Math.max(c.chartArea.left, px - 6 - tw);
        ctx.fillText(opts.label, tx, c.chartArea.top + 12);
      }
      ctx.restore();
    }
  };

  function onThemeChange(cb) {
    if (!window.matchMedia) return;
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var handler = function () { applyChartDefaults(); cb(); };
    if (mq.addEventListener) mq.addEventListener('change', handler);
    else if (mq.addListener) mq.addListener(handler);
  }

  /* ---------- Schermata iniziale (solo alla prima visita della sessione) ---------- */
  function intro() {
    var el = document.getElementById('intro');
    if (!el) return;
    var seen = false;
    try { seen = !!sessionStorage.getItem('introVista'); sessionStorage.setItem('introVista', '1'); } catch (e) {}
    if (seen) { el.remove(); return; }
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var done = false;
    function out() {
      if (done) return; done = true;
      el.classList.add('intro-out');
      setTimeout(function () { if (el.parentNode) el.remove(); }, 800);
    }
    el.addEventListener('click', out);
    setTimeout(out, reduce ? 600 : 1900);
  }

  /* ---------- Comparsa delle sezioni allo scorrimento ---------- */
  function reveal() {
    var els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('visible'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('visible'); io.unobserve(en.target); } });
    }, { threshold: 0.05 });
    els.forEach(function (e) { io.observe(e); });
  }

  /* ---------- Contatore animato ---------- */
  function countUp(el, value, format) {
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (value == null || !isFinite(value)) { el.textContent = 'n.d.'; return; }
    if (reduce) { el.textContent = format(value); return; }
    var start = null, dur = 1200;
    function step(ts) {
      if (!start) start = ts;
      var k = Math.min(1, (ts - start) / dur);
      var e = 1 - Math.pow(1 - k, 3);
      el.textContent = format(value * e);
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // Menu a gruppi: apertura con clic/tocco, chiusura con Esc o clic fuori
  function navGroups() {
    var groups = document.querySelectorAll('.nav-group');
    function closeAll(except) {
      Array.prototype.forEach.call(groups, function (g) {
        if (g === except) return;
        g.classList.remove('open');
        var b = g.querySelector('.nav-toggle'); if (b) b.setAttribute('aria-expanded', 'false');
      });
    }
    Array.prototype.forEach.call(groups, function (g) {
      var b = g.querySelector('.nav-toggle');
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = !g.classList.contains('open');
        closeAll(g);
        g.classList.toggle('open', open);
        b.setAttribute('aria-expanded', String(open));
      });
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('.nav-group')) closeAll(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
  }

  /* Descrizioni: a capo dopo ogni frase. Agisce sui nodi di testo dei blocchi descrittivi,
     anche quando sono riempiti dopo il caricamento dei dati. Non spezza abbreviazioni comuni. */
  var DESCR = '.section-sub, .chart-note, .page-intro, .kpi-sub, .stat .s, .card-link .sub, .callout, .pc-note, .cmp-note, caption, .metodo-box li, .sources-note';
  var ABBR = /(?:^|[\s(])(?:es|ecc|n|nn|art|artt|pag|pp|p|cfr|tab|fig|ss|sez|dott|d\.lgs|d\.l|l|a\.s|c|ca|vs|mln|mld|rev)\.$/i;
  function breakText(node) {
    var t = node.nodeValue, re = /([.!?;])\s+(?=[A-ZÀ-ÖØ-Ý“"(«])/g, m, cuts = [];
    while ((m = re.exec(t))) {
      var before = t.slice(0, m.index + 1);
      if (ABBR.test(before) || /\b[A-Z]\.$/.test(before) || /\d\.$/.test(before) && /\d/.test(t.charAt(m.index + m[0].length))) continue;
      if (m[1] === ';') continue;
      cuts.push([m.index + 1, m.index + m[0].length]);
    }
    if (!cuts.length) return;
    var frag = document.createDocumentFragment(), last = 0;
    cuts.forEach(function (c) { frag.appendChild(document.createTextNode(t.slice(last, c[0]))); frag.appendChild(document.createElement('br')); last = c[1]; });
    frag.appendChild(document.createTextNode(t.slice(last)));
    node.parentNode.replaceChild(frag, node);
  }
  function breakIn(el) {
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), list = [], n;
    while ((n = w.nextNode())) { if (!n.parentNode.closest('a, code, select, option, button, .n, .badge')) list.push(n); }
    list.forEach(breakText);
  }
  function sentences(root) {
    var els = (root.matches && root.matches(DESCR)) ? [root] : [];
    if (root.querySelectorAll) els = els.concat(Array.prototype.slice.call(root.querySelectorAll(DESCR)));
    els.forEach(breakIn);
  }
  function watchSentences() {
    sentences(document.body);
    if (!window.MutationObserver) return;
    var busy = false;
    new MutationObserver(function (muts) {
      if (busy) return; busy = true;
      muts.forEach(function (m) {
        Array.prototype.forEach.call(m.addedNodes, function (nd) {
          if (nd.nodeType === 1) { sentences(nd); var p = nd.parentElement && nd.parentElement.closest(DESCR); if (p) breakIn(p); }
          else if (nd.nodeType === 3 && nd.parentElement && nd.parentElement.closest(DESCR)) breakIn(nd.parentElement.closest(DESCR));
        });
      });
      busy = false;
    }).observe(document.body, { childList: true, subtree: true });
  }

  // Confronto grande "ogni 100.000 residenti": gruppo straniero/extracomunitario (rosso) contro italiani (verde)
  function fmtRate(v) { return v == null ? null : v.toLocaleString('it-IT', { maximumFractionDigits: v < 10 ? 2 : (v < 100 ? 1 : 0), useGrouping: 'always' }); }
  function cmp(o) {
    var r = (o.x != null && o.i) ? o.x / o.i : null;
    var rs = r == null ? '' : r.toLocaleString('it-IT', { maximumFractionDigits: 1 });
    return '<div class="cmp' + (o.small ? ' small' : '') + '">' +
      '<p class="cmp-title">' + o.title + '</p>' +
      '<div class="cmp-row">' +
      '<div class="cmp-x"><span class="n">' + (o.x == null ? 'n.d.' : fmtRate(o.x)) + '</span><span class="l">' + o.lx + '</span></div>' +
      '<div class="cmp-vs">contro</div>' +
      '<div class="cmp-i"><span class="n">' + (o.i == null ? 'n.d.' : fmtRate(o.i)) + '</span><span class="l">' + o.li + '</span></div>' +
      (r == null ? '' : '<div class="cmp-r' + (r < 1 ? ' meno' : '') + '"><span class="n">' + rs + ' volte</span><span class="l">' + (r >= 1 ? 'il tasso degli italiani' : 'il tasso degli italiani (più basso)') + '</span></div>') +
      '</div>' + (o.note ? '<p class="cmp-note">' + o.note + '</p>' : '') + '</div>';
  }

  function init() {
    navGroups();
    watchSentences();
    intro();
    reveal();
    // il font arriva dopo il primo disegno: ridisegna i grafici per riallineare testi e aree cliccabili
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () {
      Object.keys(charts).forEach(function (k) { if (charts[k]) charts[k].resize(); });
    });
    if (window.Chart) {
      Chart.register(markerLinePlugin);
      applyChartDefaults();
    } else if (document.querySelector('[data-charts]')) {
      console.error('[grafici] Chart.js non caricato: verificare la connessione al CDN.');
    }
    var y = document.getElementById('year');
    if (y) y.textContent = new Date().getFullYear();
  }

  App.ui = {
    euro: euro, int: int, pct: pct, compactEuro: compactEuro,
    mediaAnnua: mediaAnnua, quota: quota,
    esc: esc, safeUrl: safeUrl, isStima: isStima, tipoBadge: tipoBadge, STIMA_BADGE: STIMA_BADGE, sourceHtml: sourceHtml, renderSources: renderSources,
    empty: empty, emptyMsg: emptyMsg, loadStatus: loadStatus,
    table: table, uniq: uniq, fillSelect: fillSelect,
    cssVar: cssVar, series: series, naturaColor: naturaColor,
    barDataset: barDataset, euroAxis: euroAxis, catAxis: catAxis,
    chart: chart, legend: legend, sentences: sentences, cmp: cmp, fmtRate: fmtRate, charts: charts, onThemeChange: onThemeChange, init: init, countUp: countUp, reveal: reveal
  };

  document.addEventListener('DOMContentLoaded', init);
})(window.App);
