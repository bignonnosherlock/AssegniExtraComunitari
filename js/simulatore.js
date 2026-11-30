/* simulatore.js – quanta parte delle tue imposte e dei tuoi contributi è andata a spesa per cittadini extracomunitari.
   Ripartizione proporzionale (le imposte non hanno destinazione specifica):
   - IRPEF × (spesa stimata per extracomunitari / spesa pubblica totale) dello stesso anno;
   - contributi × (spesa INPS stimata per extracomunitari / spesa INPS per prestazioni) dello stesso anno.
   Regole fiscali 2025 applicate a tutti gli anni; reddito costante negli anni (ipotesi dichiarate). */
(function (App) {
  'use strict';
  var ui = App.ui;
  var $ = function (id) { return document.getElementById(id); };
  var M;

  var CONTR_LAV = 0.0919;      // contributi IVS a carico del lavoratore dipendente
  var CONTR_DAT = 0.2381;      // contributi IVS a carico del datore di lavoro
  var ADDIZ = 0.023;           // addizionali regionale e comunale medie (stima)

  function irpefLorda(r) {
    var t = 0;
    t += Math.min(r, 28000) * 0.23;
    if (r > 28000) t += (Math.min(r, 50000) - 28000) * 0.35;
    if (r > 50000) t += (r - 50000) * 0.43;
    return t;
  }
  function detrLavoro(r) {
    var d;
    if (r <= 15000) d = 1955;
    else if (r <= 28000) d = 1910 + 1190 * (28000 - r) / 13000;
    else if (r <= 50000) d = 1910 * (50000 - r) / 22000;
    else d = 0;
    if (r > 25000 && r <= 35000) d += 65;
    return d;
  }
  // Taglio del cuneo fiscale 2025 (L. 207/2024): somma non imponibile fino a 20.000 €, ulteriore detrazione 20.000-40.000 €
  function cuneo(redditoLavoro) {
    var r = redditoLavoro;
    if (r <= 8500) return { esente: r * 0.071, detr: 0 };
    if (r <= 15000) return { esente: r * 0.053, detr: 0 };
    if (r <= 20000) return { esente: r * 0.048, detr: 0 };
    if (r <= 32000) return { esente: 0, detr: 1000 };
    if (r <= 40000) return { esente: 0, detr: 1000 * (40000 - r) / 8000 };
    return { esente: 0, detr: 0 };
  }
  function calcola(lordoAnnuo) {
    var contribLav = lordoAnnuo * CONTR_LAV;
    var imponibile = lordoAnnuo - contribLav;
    var c = cuneo(imponibile);
    var irpef = Math.max(0, irpefLorda(imponibile) - detrLavoro(imponibile) - c.detr);
    var addiz = imponibile * ADDIZ;
    var netto = lordoAnnuo - contribLav - irpef - addiz + c.esente;
    return { lordo: lordoAnnuo, contribLav: contribLav, contribDat: lordoAnnuo * CONTR_DAT, irpef: irpef, addiz: addiz, netto: netto };
  }
  function daNetto(nettoAnnuo) {
    var lo = 0, hi = nettoAnnuo * 3 + 10000;
    for (var i = 0; i < 60; i++) { var mid = (lo + hi) / 2; if (calcola(mid).netto < nettoAnnuo) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }

  // quote per anno; per gli anni senza dati si usa l'anno disponibile più vicino
  function quote() {
    var q = {};
    Object.keys(M.years).forEach(function (y) {
      var o = M.years[y];
      var spt = o.spesaPA || (M.years[+y - 1] && M.years[+y - 1].spesaPA);
      q[y] = {
        irpef: (o.completa && spt) ? o.spesaTot / spt : null,
        contrib: (+y >= 2016 && o.spesaINPS && o.inpsExtra) ? o.inpsExtra / o.spesaINPS : null  // 2015: importo NASpI non disponibile
      };
    });
    return q;
  }
  function nearest(q, y, k) {
    var ys = Object.keys(q).map(Number).filter(function (x) { return q[x][k] != null; });
    if (!ys.length) return null;
    var best = ys.reduce(function (a, b) { return Math.abs(b - y) < Math.abs(a - y) ? b : a; });
    return { anno: best, q: q[best][k] };
  }

  function run(e) {
    if (e) e.preventDefault();
    var eta = Number($('in-eta').value), mese = Number($('in-reddito').value), anni = Number($('in-anni').value);
    var tipo = $('in-tipo').value, mens = Number($('in-mens').value) || 13;
    var out = $('sim-out');
    if (!(eta > 14 && mese > 0 && anni > 0)) { ui.empty(out, 'Inserisci età, reddito mensile e anni di lavoro.'); return; }
    if (anni > eta - 14) { ui.empty(out, 'Gli anni di lavoro non possono superare l’età meno 14.'); return; }
    var lordo = tipo === 'lordo' ? mese * mens : daNetto(mese * mens);
    var c = calcola(lordo);
    var q = quote();
    var ultimo = Math.max.apply(null, Object.keys(M.years).map(Number).filter(function (y) { return q[y].irpef != null; }));
    var righe = [], totI = 0, totC = 0;
    var primo = ultimo - anni + 1, esclusi = [];
    for (var y = primo; y <= ultimo; y++) {
      var qi = q[y] && q[y].irpef != null ? q[y].irpef : null;
      var qc = q[y] && q[y].contrib != null ? q[y].contrib : null;
      if (qi == null && qc == null) { esclusi.push(y); continue; }
      var vi = qi == null ? null : c.irpef * qi, vc = qc == null ? null : (c.contribLav + c.contribDat) * qc;
      totI += vi || 0; totC += vc || 0;
      righe.push({ anno: y, eta: eta - (ultimo - y), qi: qi, qc: qc, vi: vi, vc: vc });
    }
    if (!righe.length) { ui.empty(out, 'Nessun anno con dati disponibili nel periodo indicato.'); return; }
    var annoCorr = righe[righe.length - 1]; annoCorr.vi = annoCorr.vi || 0; annoCorr.vc = annoCorr.vc || 0;
    out.innerHTML =
      '<div class="kpis">' +
      '<div class="kpi big"><span class="kpi-label">Dal ' + righe[0].anno + ' al ' + ultimo + ', delle tue imposte e dei tuoi contributi sono andati a spesa per cittadini extracomunitari</span><span class="kpi-value">' + ui.euro(totI + totC) + '</span><span class="kpi-sub">da IRPEF ' + ui.euro(totI) + ' + da contributi ' + ui.euro(totC) + '</span></div>' +
      '<div class="kpi"><span class="kpi-label">Nell’ultimo anno (' + ultimo + ')</span><span class="kpi-value">' + ui.euro(annoCorr.vi + annoCorr.vc) + '</span><span class="kpi-sub">' + ui.euro((annoCorr.vi + annoCorr.vc) / 12) + ' al mese</span></div>' +
      '<div class="kpi"><span class="kpi-label">Il tuo reddito stimato</span><span class="kpi-value">' + ui.euro(c.lordo) + '</span><span class="kpi-sub">lordo annuo; netto stimato ' + ui.euro(c.netto) + ' (' + ui.euro(c.netto / mens) + ' × ' + mens + ' mensilità)</span></div>' +
      '</div>' +
      '<p class="callout" style="margin-top:12px">Le imposte non sono destinate a voci specifiche: è una ripartizione proporzionale.' +
      (esclusi.length ? ' Anni non calcolati (' + esclusi[0] + (esclusi.length > 1 ? '–' + esclusi[esclusi.length - 1] : '') + '): mancano i dati di spesa per cittadini extracomunitari; usare quelli di anni recenti sopravvaluterebbe il risultato.' : '') +
      ' IRPEF calcolata dal 2019 (primo anno con tutte le voci di spesa), contributi dal 2016.</p>';
    if (false) ui.chart('chart-sim', {
      type: 'bar',
      data: { labels: righe.map(function (r) { return r.anno + ' (' + r.eta + ' anni)'; }), datasets: [
        ui.barDataset('Da IRPEF', righe.map(function (r) { return r.vi; }), ui.cssVar('--rosso'), { stack: 's' }),
        ui.barDataset('Da contributi', righe.map(function (r) { return r.vc; }), ui.cssVar('--verde'), { stack: 's' })
      ] },
      options: { scales: { x: Object.assign(ui.catAxis(), { stacked: true }), y: { stacked: true, beginAtZero: true, ticks: { callback: function (v) { return ui.euro(v); } } } },
        plugins: { legend: { position: 'top', align: 'start' }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + ui.euro(c.raw); } } } } }
    });
    ui.table($('sim-table'), [
      { key: 'anno', label: 'Anno' },
      { label: 'Età', num: true, text: function (r) { return r.eta; } },
      { label: 'Quota IRPEF', num: true, text: function (r) { return r.qi == null ? 'non disponibile' : ui.pct(r.qi); } },
      { label: 'Da IRPEF', num: true, text: function (r) { return r.vi == null ? 'non calcolato' : ui.euro(r.vi); } },
      { label: 'Quota contributi', num: true, text: function (r) { return r.qc == null ? 'non disponibile' : ui.pct(r.qc); } },
      { label: 'Da contributi', num: true, text: function (r) { return r.vc == null ? 'non calcolato' : ui.euro(r.vc); } }
    ], righe.slice().reverse(), { caption: 'IRPEF annua stimata ' + ui.euro(c.irpef) + '; contributi annui ' + ui.euro(c.contribLav + c.contribDat) + ' (lavoratore ' + ui.euro(c.contribLav) + ', datore di lavoro ' + ui.euro(c.contribDat) + ')' });
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.model.load().then(function (m) { M = m; $('sim-form').addEventListener('submit', run); run(); });
  });
})(window.App);
