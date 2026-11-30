/* accoglienza.js – dati di sistema su accoglienza / protezione internazionale */
(function (App) {
  'use strict';
  var ui = App.ui;
  var $ = function (id) { return document.getElementById(id); };

  var state = { res: null };

  function key(r) { return r.voce + ' (' + r.unita + ')'; }

  function fmtValue(v, unita) {
    if (v == null) return 'n.d.';
    return /euro/i.test(unita) ? ui.euro(v) + (/euro$/i.test(unita) ? '' : ' (' + unita + ')') : ui.int(v) + ' ' + unita;
  }

  function render() {
    var rows = state.res.rows;
    if (!rows.length) { ui.empty($('acc-body'), ui.emptyMsg(state.res)); return; }

    var voce = $('f-voce').value;
    var sistema = $('f-sistema').value;
    var rs = rows.filter(function (r) { return key(r) === voce && (!sistema || r.sistema === sistema); })
      .sort(function (a, b) { return a.anno - b.anno || String(a.sistema).localeCompare(String(b.sistema)); });

    var anni = ui.uniq(rs.map(function (r) { return r.anno; })).sort(function (a, b) { return a - b; });
    var sistemi = ui.uniq(rs.map(function (r) { return r.sistema || '—'; }));
    var unita = rs.length ? rs[0].unita : '';
    var isEuro = /euro/i.test(unita);

    var canvas = $('chart-acc');
    if (sistemi.length > 8) {
      canvas.parentNode.style.display = 'none';
      $('note-acc').textContent = 'Grafico non mostrato: più di 8 sistemi nella selezione. Tutti i valori sono nella tabella.';
    } else {
      canvas.parentNode.style.display = '';
      $('note-acc').textContent = 'Unità di misura: ' + unita + '. Barre affiancate per sistema; i valori di sistemi diversi non sono sommati.';
      ui.chart('chart-acc', {
        type: 'bar',
        data: {
          labels: anni.map(String),
          datasets: sistemi.map(function (s, i) {
            return ui.barDataset(s, anni.map(function (a) {
              var r = rs.find(function (x) { return x.anno === a && (x.sistema || '—') === s; });
              return r ? r.valore : null;
            }), ui.series(i));
          })
        },
        options: {
          scales: {
            x: ui.catAxis(),
            y: isEuro ? ui.euroAxis() : { beginAtZero: true, grid: { color: ui.cssVar('--grid') }, ticks: { callback: function (v) { return ui.int(v); } } }
          },
          plugins: {
            legend: { display: sistemi.length > 1, position: 'top', align: 'start' },
            tooltip: {
              filter: function (i) { return i.raw != null; },
              callbacks: {
                label: function (c) { return c.dataset.label + ': ' + fmtValue(c.raw, unita); },
                afterLabel: function (c) {
                  var r = rs.find(function (x) { return String(x.anno) === c.label && (x.sistema || '—') === c.dataset.label; });
                  return r ? 'Fonte: ' + r.fonte : '';
                }
              }
            }
          }
        }
      });
    }

    ui.table($('table-acc'), [
      { key: 'anno', label: 'Anno' },
      { key: 'voce', label: 'Voce' },
      { key: 'sistema', label: 'Sistema' },
      { label: 'Valore', num: true, text: function (r) { return fmtValue(r.valore, r.unita); } },
      { key: 'ente_fonte', label: 'Ente' },
      { label: 'Fonte', html: function (r) { return ui.sourceHtml(r); } },
      { key: 'note', label: 'Note' }
    ], rs, { caption: 'Righe di data/accoglienza.csv' });
    ui.renderSources($('src-acc'), rs);
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.data.load('accoglienza').then(function (res) {
      state.res = res;
      var rows = res.rows;
      ui.fillSelect($('f-voce'), ui.uniq(rows.map(key)).sort(), null);
      var pref = Array.prototype.find.call($('f-voce').options, function (o) { return /^presenze in accoglienza/.test(o.value); });
      if (pref) $('f-voce').value = pref.value;
      ui.fillSelect($('f-sistema'), ui.uniq(rows.map(function (r) { return r.sistema; })).sort(), 'Tutti');
      if (!rows.length) { $('f-voce').disabled = true; $('f-sistema').disabled = true; }
      ui.loadStatus($('load-status'), [res]);
      render();
      $('f-voce').addEventListener('change', render);
      $('f-sistema').addEventListener('change', render);
      ui.onThemeChange(render);
    });
  });
})(window.App);
