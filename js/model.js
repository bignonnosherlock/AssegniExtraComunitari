/* ==========================================================
   model.js – calcoli condivisi: spesa ed entrate per anno
   (solo cittadini extracomunitari), popolazioni, pro capite.
   Usato da Home, Pro capite e Simulatore.
   ========================================================== */
window.App = window.App || {};

(function (App) {
  'use strict';

  var VOCI = [
    { k: 'previdenziale', label: 'Prestazioni previdenziali (INPS)', color: '--series-1', gruppo: 'inps' },
    { k: 'assistenziale', label: 'Prestazioni assistenziali (INPS)', color: '--series-2', gruppo: 'inps' },
    { k: 'Sanità', label: 'Sanità', color: '--series-3', gruppo: 'servizi' },
    { k: 'Istruzione (scuola)', label: 'Istruzione (scuola)', color: '--series-4', gruppo: 'servizi' },
    { k: 'Accoglienza e prima assistenza', label: 'Accoglienza', color: '--series-5', gruppo: 'servizi' }
  ];
  var ENT = [
    { k: 'contributi', label: 'Contributi previdenziali', color: '--series-6', match: /^contributi previdenziali \(extra-UE/ },
    { k: 'irpef', label: 'IRPEF', color: '--series-7', match: /^IRPEF \(extra-UE/ }
  ];

  function load() {
    return Promise.all(['spesa_inps', 'entrate', 'spesa_servizi', 'riferimenti'].map(App.data.load)).then(function (res) {
      var m = { spesa: res[0], entrate: res[1], srv: res[2], ref: res[3], results: res };
      m.agg = App.data.aggregateSpesa(m.spesa.rows);
      m.ref.get = function (ind, anno) {
        var r = m.ref.rows.find(function (x) { return x.indicatore === ind && x.anno === anno; });
        return r ? r.valore : null;
      };
      m.ref.row = function (ind, anno) {
        return m.ref.rows.find(function (x) { return x.indicatore === ind && x.anno === anno; }) || null;
      };
      m.years = buildYears(m);
      return m;
    });
  }

  function buildYears(m) {
    var by = {};
    function get(y) { return by[y] || (by[y] = { anno: y, spesa: {}, tot: {}, ent: {}, src: [], inpsExtra: 0 }); }
    m.agg.records.forEach(function (r) {
      if (r.paese !== 'extra-UE' || r.importo_euro == null) return;
      var o = get(r.anno);
      o.spesa[r.natura] = (o.spesa[r.natura] || 0) + r.importo_euro;
      o.inpsExtra += r.importo_euro;
      o.src = o.src.concat(r.sources);
    });
    m.srv.rows.forEach(function (r) {
      var o = get(r.anno);
      o.spesa[r.voce] = (o.spesa[r.voce] || 0) + r.importo_euro;
      o.src.push(r);
    });
    m.entrate.rows.forEach(function (r) {
      ENT.forEach(function (e) {
        if (e.match.test(r.voce)) { var o = get(r.anno); o.ent[e.k] = (o.ent[e.k] || 0) + r.importo_euro; o.src.push(r); }
      });
    });
    Object.keys(by).forEach(function (y) {
      var o = by[y]; y = +y;
      o.spesaTot = VOCI.reduce(function (s, v) { return s + (o.spesa[v.k] || 0); }, 0);
      o.entTot = ENT.reduce(function (s, e) { return s + (o.ent[e.k] || 0); }, 0);
      o.completa = VOCI.every(function (v) { return o.spesa[v.k] != null; }) && ENT.every(function (e) { return o.ent[e.k] != null; });
      o.mancanti = VOCI.filter(function (v) { return o.spesa[v.k] == null; }).map(function (v) { return v.label; })
        .concat(ENT.filter(function (e) { return o.ent[e.k] == null; }).map(function (e) { return e.label + ' (entrate)'; }));
      o.popX = m.ref.get('residenti extra-UE', y);
      o.popT = m.ref.get('popolazione residente totale', y);
      o.popIta = m.ref.get('residenti con cittadinanza italiana', y);
      o.popX1564 = m.ref.get('residenti extra-UE 15-64 anni (stima)', y);
      o.popT1564 = m.ref.get('popolazione 15-64 anni totale', y);
      o.natX = m.ref.get('italiani per acquisizione di origine extra-UE (stima)', y);
      o.natTot = m.ref.get('italiani per acquisizione (totale)', y);
      o.itaNasc = m.ref.get('italiani dalla nascita', y);
      o.spesaPA = m.ref.get('spesa pubblica totale (amministrazioni pubbliche)', y);
      o.spesaINPS = m.ref.get('spesa INPS per prestazioni istituzionali', y);
    });
    return by;
  }

  /* Righe pro capite per un anno: extracomunitari contro italiani dalla nascita.
     vista: 'tutti' | 'senza_pensioni' | 'lavoro' (denominatore 15-64 anni, solo voci legate al lavoro).
     Gruppi:
       - extracomunitari residenti (dati per cittadinanza);
       - italiani per acquisizione di origine extra-UE (naturalizzati): esclusi dal confronto; le statistiche li contano
         come italiani, quindi la loro parte di spesa è stimata per ipotesi (stessa spesa pro capite degli extracomunitari)
         e sottratta dal resto;
       - italiani dalla nascita: resto della popolazione. I cittadini UE residenti (circa 2,3%) non sono separabili:
         restano nel denominatore con la spesa media, ipotesi che non modifica il valore pro capite. */
  var LAVORO = /^(NASpI|Cassa integrazione|ANF|Disoccupazione agricola)/;
  function perCapita(m, y, vista) {
    var o = m.years[y];
    if (!o || !o.popX || !o.popT) return null;
    if (o.natX == null) return { motivo: 'Naturalizzati per origine disponibili dal 2022 (censimento permanente Istat).' };
    var px = o.popX, nx = o.natX, pt = o.popT;
    if (vista === 'lavoro') {
      if (!o.popX1564 || !o.popT1564) return null;
      nx = o.natX * o.popX1564 / o.popX;
      px = o.popX1564; pt = o.popT1564;
    }
    var pr = pt - px - nx;
    var rows = [];
    function add(label, gruppo, natura, ex, tot, srcRows, nota, soloMigranti, ben) {
      var exPc = ex == null ? null : ex / px;
      var natSp = exPc == null ? 0 : exPc * nx;
      var rPc = soloMigranti ? 0 : ((tot == null || ex == null) ? null : Math.max(0, tot - ex - natSp) / pr);
      rows.push({ label: label, gruppo: gruppo, natura: natura, exTot: ex, ex: exPc, rest: rPc, natSp: natSp,
        ratio: (exPc != null && rPc) ? exPc / rPc : null, src: srcRows || [], nota: nota || '',
        ben: benefici(ben) });
    }
    // Beneficiari ogni 100.000 residenti dello stesso gruppo (stessa ipotesi sui naturalizzati)
    function benefici(b) {
      if (!b || b.n == null) return null;
      var ex = b.n / px * 1e5;
      var rest = b.tot == null ? null : Math.max(0, b.tot - b.n - b.n / px * nx) / pr * 1e5;
      return { n: b.n, tot: b.tot, ex: ex, rest: rest, ratio: rest ? ex / rest : null };
    }
    m.agg.records.filter(function (r) { return r.anno === y && r.paese === 'extra-UE' && r.importo_euro != null; })
      .forEach(function (r) {
        if (vista === 'senza_pensioni' && /^Pensioni IVS/.test(r.prestazione)) return;
        if (vista === 'lavoro' && !LAVORO.test(r.prestazione)) return;
        add(r.prestazione, 'prestazione', r.natura, r.importo_euro, r.spesa_totale_prestazione, r.sources, '', false,
          { n: r.n_beneficiari, tot: r.n_beneficiari_totale });
      });
    if (vista !== 'lavoro') {
      m.srv.rows.filter(function (r) { return r.anno === y; }).forEach(function (r) {
        var acc = /Accoglienza/.test(r.voce);
        add(r.voce, 'servizio', '', r.importo_euro, acc ? r.importo_euro : r.spesa_totale_voce, [r],
          acc ? 'spesa riferita solo a migranti' : 'stima basata sull’età (profilo di spesa RGS o popolazione in età scolare), non sull’uso effettivo', acc);
      });
    }
    var ct = m.ref.get('entrate contributive INPS totali', y), it = m.ref.get('gettito IRPEF totale', y);
    var entrate = [];
    function addE(label, ex, tot) {
      var exPc = ex / px;
      var rPc = tot ? (tot - ex - exPc * nx) / pr : null;
      entrate.push({ label: label, ex: exPc, rest: rPc, exTot: ex, ratio: rPc ? exPc / rPc : null, gruppo: 'entrata' });
    }
    if (o.ent.contributi != null) addE('Contributi previdenziali versati', o.ent.contributi, ct);
    if (o.ent.irpef != null) addE('IRPEF versata', o.ent.irpef, it);
    var spesaEx = rows.reduce(function (s, r) { return s + (r.exTot || 0); }, 0);
    var allRest = rows.every(function (r) { return r.rest != null; });
    var spesaRest = allRest ? rows.reduce(function (s, r) { return s + r.rest * pr; }, 0) : null;
    return {
      anno: y, vista: vista, px: px, pr: pr, nx: nx, rows: rows, entrate: entrate,
      totale: { ex: spesaEx / px, rest: spesaRest == null ? null : spesaRest / pr, ratio: spesaRest ? (spesaEx / px) / (spesaRest / pr) : null }
    };
  }

  App.model = { VOCI: VOCI, ENT: ENT, load: load, perCapita: perCapita };
})(window.App);
