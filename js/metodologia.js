/* metodologia.js – fonti citate, esclusioni e quadro normativo */
(function (App) {
  'use strict';
  var ui = App.ui;
  var $ = function (id) { return document.getElementById(id); };

  var FILES = ['spesa_inps', 'sentenze', 'entrate', 'accoglienza', 'normativa', 'spesa_servizi', 'riferimenti', 'sicurezza'];

  function linkEstremi(r) {
    var u = ui.safeUrl(r.link_fonte);
    return u ? '<a href="' + ui.esc(u) + '" target="_blank" rel="noopener">' + ui.esc(r.estremi) + '</a>' : ui.esc(r.estremi);
  }

  function renderNormativa(res) {
    var rows = res.rows;
    if (!rows.length) {
      ['norm-norme', 'norm-cgue', 'norm-cost'].forEach(function (id) { ui.empty($(id), ui.emptyMsg(res)); });
      return;
    }
    var byDate = function (a, b) { return String(a.data).localeCompare(String(b.data)); };

    ui.table($('norm-norme'), [
      { label: 'Atto', html: linkEstremi },
      { key: 'data', label: 'Data', nowrap: true },
      { key: 'oggetto', label: 'Oggetto' },
      { key: 'prestazione_interessata', label: 'Prestazione' }
    ], rows.filter(function (r) { return r.tipo === 'norma'; }).sort(byDate));

    var cols = [
      { label: 'Estremi', html: linkEstremi },
      { key: 'data', label: 'Data', nowrap: true },
      { key: 'oggetto', label: 'Oggetto' },
      { key: 'esito', label: 'Esito / dispositivo' },
      { key: 'prestazione_interessata', label: 'Prestazione' }
    ];
    ui.table($('norm-cgue'), cols, rows.filter(function (r) {
      return r.tipo === 'sentenza' && /giustizia/i.test(r.autorita);
    }).sort(byDate));
    ui.table($('norm-cost'), cols, rows.filter(function (r) {
      return r.tipo === 'sentenza' && /costituzionale/i.test(r.autorita);
    }).sort(byDate));
    var altre = rows.filter(function (r) {
      return r.tipo === 'sentenza' && !/giustizia|costituzionale/i.test(r.autorita);
    });
    if (altre.length) {
      var div = document.createElement('div');
      $('norm-cost').parentNode.appendChild(Object.assign(document.createElement('h3'), { textContent: 'Altre pronunce', style: 'margin-top:16px' }));
      $('norm-cost').parentNode.appendChild(div);
      ui.table(div, [{ key: 'autorita', label: 'Autorità' }].concat(cols), altre.sort(byDate));
    }
  }

  function renderFonti(results) {
    var seen = {};
    var items = [];
    results.forEach(function (res) {
      if (res.name === 'normativa' || res.name === 'sentenze') return;
      res.rows.forEach(function (r) {
        var label = r.fonte || r.link_fonte;
        var k = label + '|' + (r.link_fonte || '');
        if (seen[k]) return;
        seen[k] = true;
        items.push('<li>' + (r.fonte ? ui.sourceHtml(r) : ui.sourceHtml(r, 'link_fonte')) + ' <span class="badge">' + ui.esc(res.file) + '</span></li>');
      });
    });
    $('fonti-csv').innerHTML = items.length ? '<ul>' + items.join('') + '</ul>'
      : '<div class="empty">Nessuna fonte: i CSV di dati non contengono ancora righe pubblicabili.</div>';
  }

  function renderEsclusioni(results) {
    ui.table($('esclusioni'), [
      { key: 'file', label: 'File' },
      { label: 'Righe totali', num: true, text: function (r) { return ui.int(r.total); } },
      { label: 'Pubblicate', num: true, text: function (r) { return ui.int(r.rows.length); } },
      { label: 'Escluse', num: true, text: function (r) { return ui.int(r.excluded.length); } }
    ], results);
  }

  document.addEventListener('DOMContentLoaded', function () {
    Promise.all(FILES.map(App.data.load)).then(function (results) {
      renderFonti(results);
      renderEsclusioni(results);
      renderNormativa(results[FILES.indexOf('normativa')]);
    });
  });
})(window.App);
