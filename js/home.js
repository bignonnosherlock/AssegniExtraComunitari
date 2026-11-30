/* home.js – Home: numeri principali, spesa vs entrate, pro capite in evidenza, servizi pubblici */
(function (App) {
  'use strict';
  var ui = App.ui;
  var $ = function (id) { return document.getElementById(id); };
  var M;

  function mld(v) { return v == null ? 'n.d.' : (v / 1e9).toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' mld €'; }

  function renderHero() {
    var y = Number($('sel-anno-hero').value);
    var o = M.years[y];
    if (!o) return;
    var servizi = (o.spesa['Sanità'] || 0) + (o.spesa['Istruzione (scuola)'] || 0) + (o.spesa['Accoglienza e prima assistenza'] || 0);
    $('kpi-tot-label').textContent = 'Spesa pubblica stimata per cittadini extracomunitari nel ' + y;
    ui.countUp($('kpi-tot'), o.spesaTot, mld);
    $('kpi-tot-sub').textContent = 'di cui previdenziale ' + mld(o.spesa.previdenziale || 0) + ' / assistenziale ' + mld(o.spesa.assistenziale || 0) +
      ' / servizi pubblici (sanità, istruzione, accoglienza) ' + mld(servizi);
    ui.countUp($('kpi-day'), o.spesaTot / 365, function (v) { return (v / 1e6).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' mln €'; });
    var den = o.itaNasc || o.popIta;
    if (den) {
      ui.countUp($('kpi-ita'), o.spesaTot / den, function (v) { return ui.euro(v); });
      $('kpi-ita-sub').textContent = 'Spesa lorda, prima delle imposte e dei contributi versati dagli stessi immigrati: spesa stimata ÷ ' + ui.int(den) + (o.itaNasc ? ' italiani dalla nascita' : ' residenti con cittadinanza italiana') + '.';
    } else { $('kpi-ita').textContent = 'n.d.'; $('kpi-ita-sub').textContent = 'popolazione non disponibile per l’anno'; }
    if (o.popX) {
      ui.countUp($('kpi-pc'), o.spesaTot / o.popX, function (v) { return ui.euro(v); });
      $('kpi-pc-sub').textContent = ui.int(o.popX) + ' residenti extracomunitari (Istat, 1° gennaio ' + y + ')';
    } else { $('kpi-pc').textContent = 'n.d.'; $('kpi-pc-sub').textContent = 'residenti per cittadinanza disponibili dal 2019'; }
    ui.countUp($('kpi-ent'), o.entTot || null, mld);
    $('kpi-ent-sub').textContent = 'di cui contributi ' + mld(o.ent.contributi) + ' / IRPEF ' + mld(o.ent.irpef);
    var saldo = o.entTot - o.spesaTot;
    $('kpi-saldo').textContent = (saldo >= 0 ? '+' : '−') + mld(Math.abs(saldo));
    $('kpi-saldo-sub').textContent = saldo >= 0 ? 'le entrate stimate superano la spesa stimata' : 'la spesa stimata supera le entrate stimate';
    $('kpi-note').innerHTML = (o.completa ? '' : '<strong>Anno con voci mancanti:</strong> ' + ui.esc(o.mancanti.join(', ')) + '. ') +
      'Valori in gran parte stimati (' + ui.STIMA_BADGE + '): metodi nelle note dei CSV e in <a href="metodologia.html#stime">Metodologia</a>.';
    renderTop(y);
    renderServizi(y);
  }

  function renderConf() {
    var all = Object.keys(M.years).map(Number).filter(function (y) { return M.years[y].spesaTot > 0; }).sort(function (a, b) { return a - b; });
    var years = all.filter(function (y) { return M.years[y].completa; });
    var esclusi = all.filter(function (y) { return !M.years[y].completa; });
    var ds = App.model.VOCI.map(function (v) {
      return ui.barDataset(v.label, years.map(function (y) { var x = M.years[y].spesa[v.k]; return x == null ? null : x; }), ui.cssVar(v.color), { stack: 'spesa' });
    }).concat(App.model.ENT.map(function (e) {
      return ui.barDataset(e.label + ' (entrate)', years.map(function (y) { var x = M.years[y].ent[e.k]; return x == null ? null : x; }), ui.cssVar(e.color), { stack: 'entrate' });
    }));
    var ch = ui.chart('chart-conf', {
      type: 'bar',
      data: { labels: years.map(String), datasets: ds },
      options: {
        interaction: { mode: 'index', intersect: false },
        scales: { x: Object.assign(ui.catAxis(), { stacked: true }), y: Object.assign(ui.euroAxis(), { stacked: true }) },
        plugins: {
          legend: { display: false },
          tooltip: {
            filter: function (i) { return i.raw != null; },
            callbacks: {
              label: function (c) { return c.dataset.label + ': ' + mld(c.raw); },
              footer: function (items) {
                var o = M.years[years[items[0].dataIndex]];
                return 'Spesa totale: ' + mld(o.spesaTot) + '\nEntrate totali: ' + mld(o.entTot);
              }
            }
          }
        }
      }
    });
    ui.legend(ch, $('lg-conf'));
    $('note-conf').innerHTML = (esclusi.length ? 'Esclusi gli anni con voci mancanti: ' + esclusi.map(function (y) { return y + ' (' + ui.esc(M.years[y].mancanti.join(', ')) + ')'; }).join('; ') + '. ' : '') +
      'Spesa = di cui previdenziale / assistenziale / servizi pubblici, mostrate separatamente nelle barre. Clic sui bottoni per mostrare o nascondere una voce.';
    ui.table($('table-conf'), [
      { key: 'anno', label: 'Anno' },
      { label: 'Previdenziale', num: true, text: function (o) { return mld(o.spesa.previdenziale); } },
      { label: 'Assistenziale', num: true, text: function (o) { return mld(o.spesa.assistenziale); } },
      { label: 'Sanità', num: true, text: function (o) { return mld(o.spesa['Sanità']); } },
      { label: 'Istruzione', num: true, text: function (o) { return mld(o.spesa['Istruzione (scuola)']); } },
      { label: 'Accoglienza', num: true, text: function (o) { return mld(o.spesa['Accoglienza e prima assistenza']); } },
      { label: 'Spesa totale', num: true, text: function (o) { return mld(o.spesaTot); } },
      { label: 'Contributi', num: true, text: function (o) { return mld(o.ent.contributi); } },
      { label: 'IRPEF', num: true, text: function (o) { return mld(o.ent.irpef); } }
    ], years.map(function (y) { return M.years[y]; }));
    var src = [];
    years.forEach(function (y) { src = src.concat(M.years[y].src); });
    ui.renderSources($('src-conf'), src);
  }

  // Pro capite: le tre voci con il rapporto più alto
  function renderTop(y) {
    var pc = App.model.perCapita(M, y, 'tutti');
    var box = $('pc-top');
    if (!pc || pc.motivo) { ui.empty(box, 'Confronto con gli italiani dalla nascita disponibile dal 2022 (dati Istat sui naturalizzati).'); return; }
    var top = pc.rows.filter(function (r) { return r.ratio != null && r.ratio > 1.01; })
      .sort(function (a, b) { return b.ratio - a.ratio; }).slice(0, 3);
    if (!top.length) { ui.empty(box, 'Nessuna voce con spesa pro capite più alta per i residenti extracomunitari nel ' + y + '.'); return; }
    box.innerHTML = top.map(function (r) {
      return '<a class="card-link" href="procapite.html"><span class="sub">' + ui.esc(r.label) + ' – ' + y + '</span>' +
        '<span class="big">' + Math.round(r.ratio * 100).toLocaleString('it-IT') + ' €</span>' +
        '<span class="sub">spesi per un extracomunitario ogni 100 € spesi per un italiano dalla nascita (' + ui.euro(r.ex) + ' contro ' + ui.euro(r.rest) + ' a testa)</span>' +
        '<span class="go">Tutti i confronti pro capite →</span></a>';
    }).join('');
  }

  function renderServizi(y) {
    var o = M.years[y];
    var box = $('srv-cards');
    var voci = [['Sanità', 'Sanità'], ['Istruzione (scuola)', 'Istruzione (scuola)'], ['Accoglienza e prima assistenza', 'Accoglienza']];
    box.innerHTML = voci.map(function (v) {
      var val = o.spesa[v[0]];
      return '<a class="card-link" href="servizi.html#' + (v[1] === 'Accoglienza' ? 'accoglienza' : v[1] === 'Sanità' ? 'sanita' : 'istruzione') + '">' +
        '<span class="sub">' + ui.esc(v[1]) + ' – ' + y + '</span><span class="big">' + mld(val) + '</span>' +
        '<span class="sub">' + (val != null && o.popX ? ui.euro(val / o.popX) + ' per residente extracomunitario' : 'stima non disponibile per l’anno') + '</span>' +
        '<span class="go">Dettagli →</span></a>';
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.model.load().then(function (m) {
      M = m;
      var hy = Object.keys(m.years).map(Number).filter(function (y) { return m.years[y].spesaTot > 0; }).sort(function (a, b) { return b - a; });
      ui.fillSelect($('sel-anno-hero'), hy.map(String), null);
      var def = hy.find(function (y) { return m.years[y].completa; });
      if (def) $('sel-anno-hero').value = String(def);
      renderHero();
      renderConf();
      $('sel-anno-hero').addEventListener('change', renderHero);
      ui.loadStatus($('load-status'), m.results);
    });
  });
})(window.App);
