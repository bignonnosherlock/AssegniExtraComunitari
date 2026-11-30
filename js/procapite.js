/* procapite.js – confronti pro capite e stima per ipotesi sui naturalizzati */
(function (App) {
  'use strict';
  var ui = App.ui;
  var $ = function (id) { return document.getElementById(id); };
  var M, vista = 'tutti';

  var VISTE = {
    tutti: 'Tutti i residenti',
    senza_pensioni: 'Senza pensioni da lavoro',
    lavoro: 'Solo 15-64 anni (voci legate al lavoro)'
  };

  function mld(v) { return v == null ? 'n.d.' : (v / 1e9).toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' mld €'; }
  function cento(r) { return Math.round(r * 100).toLocaleString('it-IT'); }

  function card(r, tipo) {
    // tipo: 'spesa' | 'entrata'
    var cls = '', frase;
    if (r.ratio == null) {
      frase = r.rest === 0 ? 'Spesa riferita solo a migranti: per un italiano dalla nascita la spesa è zero.' : 'Confronto non disponibile.';
    } else if (Math.abs(r.ratio - 1) < 0.01) {
      frase = '<strong>Uguale</strong> per costruzione: stimata in proporzione ai residenti.';
    } else if (tipo === 'entrata') {
      cls = r.ratio < 1 ? 'piu' : 'meno';
      frase = 'Ogni 100 € versati da un italiano dalla nascita, un extracomunitario ne versa <strong>' + cento(r.ratio) + ' €</strong>.';
    } else {
      cls = r.ratio > 1 ? 'piu' : 'meno';
      frase = 'Ogni 100 € spesi per un italiano dalla nascita, per un extracomunitario se ne spendono <strong>' + cento(r.ratio) + ' €</strong>.';
    }
    var max = Math.max(r.ex || 0, r.rest || 0) || 1;
    function bar(lbl, v, c) {
      return '<div class="pc-bar"><span class="lbl">' + lbl + '</span><span class="track"><span class="fill ' + c + '" style="width:' + (v == null ? 0 : Math.max(2, v / max * 100)) + '%"></span></span><span class="val">' + ui.euro(v) + '</span></div>';
    }
    var stima = (r.src || []).some(ui.isStima);
    return '<article class="pc-card ' + cls + '">' +
      '<h3>' + ui.esc(r.label) + '</h3><span class="pc-tag">' + (tipo === 'entrata' ? 'entrata' : (r.natura || 'servizio pubblico')) + (stima ? ' · ' + ui.STIMA_BADGE : '') + '</span>' +
      '<p class="pc-sentence">' + frase + '</p>' +
      bar('Extracomunitario', r.ex, 'x') + bar('Italiano dalla nascita', r.rest, 'r') +
      (r.nota ? '<p class="pc-note">' + ui.esc(r.nota) + '</p>' : '') +
      '</article>';
  }

  function render() {
    var y = Number($('sel-anno').value);
    var pc = App.model.perCapita(M, y, vista);
    var box = $('pc-spesa');
    if (!pc || pc.motivo) { ui.empty(box, pc && pc.motivo ? pc.motivo : 'Dati di popolazione non disponibili per questa vista e questo anno.'); $('pc-entrate').innerHTML = ''; $('pc-totale').innerHTML = ''; $('pc-head').textContent = ''; return; }
    var ordinate = pc.rows.slice().sort(function (a, b) { return (b.ratio == null ? -1 : b.ratio) - (a.ratio == null ? -1 : a.ratio); });
    box.innerHTML = ordinate.map(function (r) { return card(r, 'spesa'); }).join('');
    var tot = { label: 'Totale spesa considerata', ex: pc.totale.ex, rest: pc.totale.rest, ratio: pc.totale.ratio, natura: 'somma delle voci sopra', src: [] };
    $('pc-totale').innerHTML = card(tot, 'spesa');
    $('pc-entrate').innerHTML = pc.entrate.map(function (r) { return card(r, 'entrata'); }).join('') || '<div class="empty">Entrate non disponibili per l’anno.</div>';
    var eta = vista === 'lavoro' ? ' di 15-64 anni' : '';
    $('pc-head').innerHTML = 'Anno ' + y + ' · ' + VISTE[vista] + ' · ' + ui.int(pc.px) + ' extracomunitari' + eta + ' · ' + ui.int(pc.pr) + ' italiani dalla nascita' + eta + ' (con i cittadini UE, non separabili) · ' + ui.int(pc.nx) + ' naturalizzati di origine extra-UE esclusi dal confronto.';
    renderNat(y);
    renderMedie(y);
  }

  // Spesa complessiva divisa per giorni e per residenti extracomunitari (spostati dalla Home)
  function renderMedie(y) {
    var o = M.years[y];
    $('kpi-day-label').textContent = 'Al giorno, nel ' + y;
    $('kpi-day').textContent = (o.spesaTot / 365 / 1e6).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' mln €';
    if (o.popX) {
      $('kpi-pc').textContent = ui.euro(o.spesaTot / o.popX);
      $('kpi-pc-sub').textContent = 'spesa stimata ÷ ' + ui.int(o.popX) + ' residenti extracomunitari (Istat, 1° gennaio ' + y + '). Comprende la spesa per pensioni pagate all’estero.';
    } else { $('kpi-pc').textContent = 'non disponibile'; $('kpi-pc-sub').textContent = 'residenti per cittadinanza disponibili dal 2019'; }
  }

  function renderNat(y) {
    var o = M.years[y], box = $('nat-body');
    var pc = App.model.perCapita(M, y, 'tutti');
    if (!o || !o.natX || !pc || pc.motivo) { ui.empty(box, 'Stima disponibile dal 2022 (dati del censimento permanente Istat).'); return; }
    var spesa = o.natX * pc.totale.ex;
    var entPc = pc.entrate.reduce(function (s, e) { return s + (e.ex || 0); }, 0);
    var entr = o.natX * entPc;
    var row = M.ref.row('italiani per acquisizione di origine extra-UE (stima)', y);
    box.innerHTML =
      '<div class="kpis">' +
      '<div class="kpi"><span class="kpi-label">Italiani per acquisizione di origine extra-UE (1° gennaio ' + y + ')</span><span class="kpi-value">' + ui.int(o.natX) + '</span><span class="kpi-sub">' + ui.STIMA_BADGE + ' ' + ui.esc(row ? row.note : '') + '</span></div>' +
      '<div class="kpi"><span class="kpi-label">Spesa stimata per ipotesi</span><span class="kpi-value">' + mld(spesa) + '</span><span class="kpi-sub">' + ui.int(o.natX) + ' × ' + ui.euro(pc.totale.ex) + ' (spesa pro capite dei residenti extracomunitari)</span></div>' +
      '<div class="kpi"><span class="kpi-label">Extracomunitari + naturalizzati di origine extra-UE</span><span class="kpi-value">' + mld(o.spesaTot + spesa) + '</span><span class="kpi-sub">spesa stimata complessiva nel ' + y + '</span></div>' +
      '<div class="kpi entrate"><span class="kpi-label">Contributi e IRPEF, stessa ipotesi</span><span class="kpi-value">' + mld(entr) + '</span><span class="kpi-sub">' + ui.int(o.natX) + ' × ' + ui.euro(entPc) + '</span></div>' +
      '</div>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.model.load().then(function (m) {
      M = m;
      var anni = Object.keys(m.years).map(Number).filter(function (y) { return m.years[y].popX && m.years[y].natX && m.years[y].spesaTot > 0; }).sort(function (a, b) { return b - a; });
      ui.fillSelect($('sel-anno'), anni.map(String), null);
      var def = anni.find(function (y) { return m.years[y].completa; });
      if (def) $('sel-anno').value = String(def);
      $('sel-anno').addEventListener('change', render);
      $('seg-vista').addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        vista = b.dataset.v;
        Array.prototype.forEach.call($('seg-vista').querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        render();
      });
      render();
      ui.loadStatus($('load-status'), m.results);
    });
  });
})(window.App);
