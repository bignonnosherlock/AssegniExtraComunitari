/* entrate.js – pagina Entrate: stima degli autori del sito e altre stime pubblicate */
(function (App) {
  'use strict';
  var ui = App.ui;
  var $ = function (id) { return document.getElementById(id); };
  var state = { entrate: null };
  function renderEntrate() {
    var rows = state.entrate.rows;
    if (!rows.length) { ui.empty($('entrate-body'), ui.emptyMsg(state.entrate)); $('sel-anno-entrate').disabled = true; return; }
    var sel = $('sel-anno-entrate');
    var anno = sel.value ? Number(sel.value) : null;
    var rs = rows.filter(function (r) { return anno == null || r.anno === anno; })
      .sort(function (a, b) { return a.anno - b.anno || a.voce.localeCompare(b.voce) || a.ente_o_autore_stima.localeCompare(b.ente_o_autore_stima); });

    var labels = ui.uniq(rs.map(function (r) { return r.anno + ' · ' + r.voce; }));
    var autori = ui.uniq(rs.map(function (r) { return r.ente_o_autore_stima; }));
    var note = $('note-entrate');
    var canvas = $('chart-entrate');

    if (autori.length > 8) {
      ui.chart('chart-entrate', { type: 'bar', data: { labels: [], datasets: [] } });
      canvas.parentNode.style.display = 'none';
      note.textContent = 'Grafico non mostrato: più di 8 autori di stima nella selezione. Tutte le stime sono nella tabella.';
    } else {
      canvas.parentNode.style.display = '';
      note.textContent = 'Ogni colore corrisponde a un ente o autore di stima. Le stime di autori diversi non sono sommabili tra loro.';
      ui.chart('chart-entrate', {
        type: 'bar',
        data: {
          labels: labels,
          datasets: autori.map(function (a, i) {
            return ui.barDataset(a, labels.map(function (l) {
              var r = rs.find(function (x) { return x.anno + ' · ' + x.voce === l && x.ente_o_autore_stima === a; });
              return r ? r.importo_euro : null;
            }), ui.series(i));
          })
        },
        options: {
          scales: { x: ui.catAxis(), y: ui.euroAxis() },
          plugins: {
            legend: { position: 'top', align: 'start' },
            tooltip: {
              filter: function (i) { return i.raw != null; },
              callbacks: {
                label: function (c) { return c.dataset.label + ': ' + ui.euro(c.raw); },
                afterLabel: function (c) {
                  var r = rs.find(function (x) { return x.anno + ' · ' + x.voce === labels[c.dataIndex] && x.ente_o_autore_stima === c.dataset.label; });
                  return r ? 'Fonte: ' + r.fonte : '';
                }
              }
            }
          }
        }
      });
    }

    ui.table($('table-entrate'), [
      { key: 'anno', label: 'Anno' },
      { key: 'voce', label: 'Voce' },
      { key: 'ente_o_autore_stima', label: 'Ente o autore della stima' },
      { label: 'Importo', num: true, text: function (r) { return ui.euro(r.importo_euro); } },
      { key: 'metodologia', label: 'Metodologia' },
      { label: 'Fonte', html: function (r) { return ui.sourceHtml(r); } }
    ], rs, { caption: 'Stime affiancate per anno e voce' });
    ui.renderSources($('src-entrate'), rs);
  }



  function mld(v) { return v == null ? 'n.d.' : (v / 1e9).toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' mld €'; }

  function renderNostra(m) {
    var years = Object.keys(m.years).map(Number).filter(function (y) { return m.years[y].entTot > 0; }).sort(function (a, b) { return a - b; });
    var ch = ui.chart('chart-ent', {
      type: 'bar',
      data: { labels: years.map(String), datasets: App.model.ENT.map(function (e) {
        return ui.barDataset(e.label, years.map(function (y) { var v = m.years[y].ent[e.k]; return v == null ? null : v; }), ui.cssVar(e.color), { stack: 'e' });
      }) },
      options: {
        interaction: { mode: 'index', intersect: false },
        scales: { x: Object.assign(ui.catAxis(), { stacked: true }), y: Object.assign(ui.euroAxis(), { stacked: true }) },
        plugins: { legend: { display: false }, tooltip: { filter: function (i) { return i.raw != null; }, callbacks: {
          label: function (c) { return c.dataset.label + ': ' + mld(c.raw); },
          footer: function (it) { return 'Totale: ' + mld(m.years[years[it[0].dataIndex]].entTot); } } } }
      }
    });
    ui.legend(ch, $('lg-ent'));
    var rows = m.entrate.rows.filter(function (r) { return /\(extra-UE/.test(r.voce); }).sort(function (a, b) { return b.anno - a.anno || a.voce.localeCompare(b.voce); });
    ui.table($('table-ent'), [
      { key: 'anno', label: 'Anno' },
      { key: 'voce', label: 'Voce' },
      { label: 'Importo', num: true, text: function (r) { return ui.euro(r.importo_euro); } },
      { key: 'metodologia', label: 'Metodo' },
      { label: 'Fonte', html: function (r) { return ui.sourceHtml(r); } }
    ], rows, { caption: 'Stime di questo sito: solo cittadini extracomunitari' });
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.model.load().then(function (m) {
      state.entrate = { rows: m.entrate.rows.filter(function (r) { return !/\(extra-UE/.test(r.voce); }), total: m.entrate.total, file: m.entrate.file };
      renderNostra(m);
      var anniE = ui.uniq(state.entrate.rows.map(function (r) { return r.anno; })).sort(function (a, b) { return b - a; });
      ui.fillSelect($('sel-anno-entrate'), anniE.map(String), 'Tutti gli anni');
      renderEntrate();
      $('sel-anno-entrate').addEventListener('change', renderEntrate);
      ui.loadStatus($('load-status'), [m.entrate]);
    });
  });
})(window.App);
