/* sentenze.js – tabella filtrabile delle sentenze */
(function (App) {
  'use strict';
  var ui = App.ui;
  var $ = function (id) { return document.getElementById(id); };

  var GRADI = {
    merito: 'Merito', appello: 'Appello', cassazione: 'Cassazione',
    corte_costituzionale: 'Corte costituzionale', cgue: 'Corte di giustizia UE'
  };
  var ESITI = { accolto: 'Accolto', respinto: 'Respinto', parziale: 'Parziale' };

  var state = { sent: null, norm: null };

  function f() {
    return {
      tribunale: $('f-tribunale').value,
      anno: $('f-anno').value ? Number($('f-anno').value) : null,
      grado: $('f-grado').value,
      esito: $('f-esito').value,
      prestazione: $('f-prestazione').value,
      cambio: $('f-cambio').checked
    };
  }

  function matchPrest(value, wanted) {
    if (!wanted) return true;
    return String(value).split(';').map(function (s) { return s.trim().toLowerCase(); })
      .some(function (s) { return s === wanted.toLowerCase() || s.indexOf(wanted.toLowerCase()) === 0; });
  }

  function render() {
    var flt = f();
    var rows = state.sent.rows;

    if (!rows.length) {
      ui.empty($('table-sent'), ui.emptyMsg(state.sent));
      $('counts').innerHTML = '';
    } else {
      var rs = rows.filter(function (r) {
        return (!flt.tribunale || r.tribunale === flt.tribunale) &&
          (flt.anno == null || r.anno === flt.anno) &&
          (!flt.grado || r.grado === flt.grado) &&
          (!flt.esito || r.esito === flt.esito) &&
          (!flt.prestazione || r.prestazione_interessata === flt.prestazione) &&
          (!flt.cambio || r.cambio_orientamento);
      }).sort(function (a, b) { return b.anno - a.anno || a.tribunale.localeCompare(b.tribunale); });

      var c = { accolto: 0, respinto: 0, parziale: 0 };
      rs.forEach(function (r) { c[r.esito]++; });
      $('counts').innerHTML =
        '<li><span class="n">' + rs.length + '</span><span class="l">Totale selezione</span></li>' +
        Object.keys(ESITI).map(function (k) {
          return '<li><span class="n">' + c[k] + '</span><span class="l">' + ESITI[k] + '</span></li>';
        }).join('');

      ui.table($('table-sent'), [
        { key: 'anno', label: 'Anno' },
        { key: 'tribunale', label: 'Tribunale / corte' },
        { label: 'Grado', text: function (r) { return GRADI[r.grado] || r.grado; } },
        { label: 'Esito', text: function (r) { return ESITI[r.esito] || r.esito; } },
        { key: 'prestazione_interessata', label: 'Prestazione' },
        { key: 'paese_familiari', label: 'Paese familiari' },
        { label: 'N. familiari', num: true, text: function (r) { return r.n_familiari == null ? '' : ui.int(r.n_familiari); } },
        { label: 'Importo indicato', num: true, text: function (r) { return r.importo_se_indicato == null ? '' : ui.euro(r.importo_se_indicato); } },
        { key: 'estremi', label: 'Estremi' },
        { label: 'Cambio di orientamento', html: function (r) { return r.cambio_orientamento ? '<span class="badge">Cambio di orientamento</span>' : ''; } },
        { label: 'Fonte', html: function (r) {
          var u = ui.safeUrl(r.link_fonte);
          return u ? '<a href="' + ui.esc(u) + '" target="_blank" rel="noopener">Testo</a>' : ui.esc(r.link_fonte);
        } },
        { key: 'note', label: 'Note' }
      ], rs, {
        caption: 'Righe di data/sentenze.csv',
        rowClass: function (r) { return r.cambio_orientamento ? 'highlight' : ''; }
      });
    }

    renderRiferimenti(flt);
  }

  function renderRiferimenti(flt) {
    var box = $('table-rif');
    var rows = state.norm.rows.filter(function (r) { return r.tipo === 'sentenza'; })
      .filter(function (r) { return matchPrest(r.prestazione_interessata, flt.prestazione); })
      .sort(function (a, b) { return String(a.data).localeCompare(String(b.data)); });
    if (!state.norm.rows.length) { ui.empty(box, ui.emptyMsg(state.norm)); return; }
    ui.table(box, [
      { key: 'data', label: 'Data', nowrap: true },
      { key: 'autorita', label: 'Corte' },
      { label: 'Estremi', html: function (r) {
        var u = ui.safeUrl(r.link_fonte);
        return u ? '<a href="' + ui.esc(u) + '" target="_blank" rel="noopener">' + ui.esc(r.estremi) + '</a>' : ui.esc(r.estremi);
      } },
      { key: 'prestazione_interessata', label: 'Prestazione' },
      { key: 'oggetto', label: 'Oggetto' },
      { key: 'esito', label: 'Esito / dispositivo' }
    ], rows, { emptyText: 'Nessuna pronuncia di riferimento per la prestazione selezionata.' });
  }

  document.addEventListener('DOMContentLoaded', function () {
    Promise.all([App.data.load('sentenze'), App.data.load('normativa')]).then(function (res) {
      state.sent = res[0];
      state.norm = res[1];
      var rows = state.sent.rows;
      ui.fillSelect($('f-tribunale'), ui.uniq(rows.map(function (r) { return r.tribunale; })).sort(), 'Tutti');
      ui.fillSelect($('f-anno'), ui.uniq(rows.map(function (r) { return r.anno; })).sort(function (a, b) { return b - a; }).map(String), 'Tutti');
      ui.fillSelect($('f-grado'), Object.keys(GRADI), 'Tutti', function (k) { return GRADI[k]; });
      ui.fillSelect($('f-esito'), Object.keys(ESITI), 'Tutti', function (k) { return ESITI[k]; });
      var prest = ui.uniq(rows.map(function (r) { return r.prestazione_interessata; }));
      ui.fillSelect($('f-prestazione'), prest.sort(), 'Tutte');
      ui.loadStatus($('load-status'), [state.sent]);
      render();
      ['f-tribunale', 'f-anno', 'f-grado', 'f-esito', 'f-prestazione', 'f-cambio'].forEach(function (id) {
        $(id).addEventListener('change', render);
      });
    });
  });
})(window.App);
