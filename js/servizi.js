/* servizi.js – Servizi pubblici: sanità, istruzione, accoglienza (spesa stimata per cittadini extracomunitari) */
(function (App) {
  'use strict';
  var ui = App.ui;
  var $ = function (id) { return document.getElementById(id); };

  function mld(v) { return v == null ? 'n.d.' : (v / 1e9).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' mld €'; }

  var VOCI = [
    { id: 'sanita', voce: 'Sanità', color: '--series-3' },
    { id: 'istruzione', voce: 'Istruzione (scuola)', color: '--series-4' },
    { id: 'accoglienza', voce: 'Accoglienza e prima assistenza', color: '--series-5' }
  ];

  function renderVoce(m, v) {
    var rows = m.srv.rows.filter(function (r) { return r.voce === v.voce; }).sort(function (a, b) { return a.anno - b.anno; });
    if (!rows.length) { ui.empty($('body-' + v.id), 'Nessun dato.'); return; }
    var last = rows[rows.length - 1];
    var o = m.years[last.anno];
    $('kpi-' + v.id).innerHTML =
      '<div class="kpi"><span class="kpi-label">Spesa stimata ' + last.anno + '</span><span class="kpi-value">' + mld(last.importo_euro) + '</span><span class="kpi-sub">' + (ui.isStima(last) ? ui.STIMA_BADGE : '') + '</span></div>' +
      '<div class="kpi"><span class="kpi-label">Al giorno</span><span class="kpi-value">' + (last.importo_euro / 365 / 1e6).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' mln €</span></div>' +
      '<div class="kpi"><span class="kpi-label">Per residente extracomunitario</span><span class="kpi-value">' + (o && o.popX ? ui.euro(last.importo_euro / o.popX) : 'n.d.') + '</span></div>';
    var ch = ui.chart('chart-' + v.id, {
      type: 'bar',
      data: { labels: rows.map(function (r) { return String(r.anno); }), datasets: [ui.barDataset(v.voce, rows.map(function (r) { return r.importo_euro; }), ui.cssVar(v.color))] },
      options: {
        scales: { x: ui.catAxis(), y: ui.euroAxis() },
        plugins: { legend: { display: false }, tooltip: { callbacks: {
          label: function (c) { return mld(c.raw); },
          footer: function (it) { var r = rows[it[0].dataIndex]; return 'Fonte: ' + r.fonte + (ui.isStima(r) ? ' (stima)' : ''); } } } }
      }
    });
    ui.table($('table-' + v.id), [
      { key: 'anno', label: 'Anno' },
      { label: 'Spesa stimata', num: true, text: function (r) { return ui.euro(r.importo_euro); } },
      { label: 'Spesa totale nazionale', num: true, text: function (r) { return r.spesa_totale_voce == null ? '' : ui.euro(r.spesa_totale_voce); } },
      { key: 'note', label: 'Metodo e note' },
      { label: 'Fonte', html: function (r) { return ui.sourceHtml(r); } }
    ], rows.slice().reverse());
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.model.load().then(function (m) {
      VOCI.forEach(function (v) { renderVoce(m, v); });
    });
  });
})(window.App);
