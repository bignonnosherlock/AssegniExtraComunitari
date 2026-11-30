/* beneficiari.js – Beneficiari ogni 100.000 residenti: per prestazione (extracomunitari contro italiani dalla nascita),
   reddito di cittadinanza e ADI (extracomunitari contro cittadini italiani), per nazionalità dove la fonte la pubblica. */
(function (App) {
  'use strict';
  var ui = App.ui;
  var $ = function (id) { return document.getElementById(id); };
  var f = ui.fmtRate;

  function bar(label, v, max, cls, extra) {
    return '<div class="rate-row"><span class="lbl">' + ui.esc(label) + '</span><span class="track"><span class="fill ' + (cls || '') + '" style="width:' + (v == null ? 0 : Math.max(1.5, v / max * 100)) + '%"></span></span>' +
      '<span class="val">' + (v == null ? 'non disponibile' : f(v)) + (extra ? ' <small>' + extra + '</small>' : '') + '</span></div>';
  }

  // 1. Per prestazione: dal modello (stessa ipotesi sui naturalizzati della pagina Pro capite)
  function renderPrestazioni(m) {
    var anni = Object.keys(m.years).map(Number).filter(function (y) { return m.years[y].natX; }).sort(function (a, b) { return b - a; });
    var y = anni[0];
    var pc = App.model.perCapita(m, y, 'tutti');
    var rows = (pc && pc.rows || []).filter(function (r) { return r.ben && r.ben.ex != null && r.ben.rest != null; })
      .sort(function (a, b) { return (b.ben.ratio || 0) - (a.ben.ratio || 0); });
    $('ben-anno').textContent = y;
    $('ben-prest').innerHTML = rows.length ? rows.map(function (r) {
      var pens = /Pensioni/.test(r.label);
      return ui.cmp({ small: true, title: ui.esc(r.label), x: r.ben.ex, i: r.ben.rest,
        lx: 'extracomunitari ogni 100.000', li: 'italiani dalla nascita ogni 100.000',
        note: 'In numeri assoluti: ' + ui.int(r.ben.n) + ' extracomunitari su ' + ui.int(r.ben.tot) + (pens ? ' prestazioni (una persona può riceverne più di una; comprese quelle pagate all’estero).' : ' beneficiari.') });
    }).join('') : '<div class="empty">Nessuna prestazione con beneficiari totali disponibili per il ' + y + '.</div>';
    var src = [];
    rows.forEach(function (r) { src = src.concat(r.src || []); });
    ui.renderSources($('ben-prest-src'), src);
  }

  // 2. Reddito di cittadinanza e ADI
  function renderReddito(D) {
    var rows = D.filter(function (r) { return r.sottosezione === 'reddito minimo'; });
    var anni = ui.uniq(rows.map(function (r) { return r.anno; })).sort();
    function get(y, c) { return rows.find(function (r) { return r.anno === y && r.cittadinanza === c; }); }
    var last = anni[anni.length - 1], lx = get(last, 'extracomunitari'), li = get(last, 'cittadini italiani');
    var serie = anni.map(function (y) { return { anno: y, x: get(y, 'extracomunitari'), i: get(y, 'cittadini italiani') }; });
    var max = Math.max.apply(null, serie.map(function (s) { return Math.max(s.x.valore_pro_capite, s.i.valore_pro_capite); }));
    $('ben-red').innerHTML =
      ui.cmp({ title: ui.esc(lx.voce.replace(/^persone con /, 'Persone con ')) + ', dicembre ' + last + ': ogni 100.000 residenti',
        x: lx.valore_pro_capite, i: li.valore_pro_capite, lx: 'extracomunitari', li: 'cittadini italiani',
        note: 'In numeri assoluti: ' + ui.int(lx.valore) + ' extracomunitari e ' + ui.int(li.valore) + ' cittadini italiani. I cittadini italiani comprendono i naturalizzati, che INPS non distingue.' }) +
      '<h3 style="margin-top:16px">Serie storica: persone ogni 100.000 residenti della stessa cittadinanza</h3>' +
      '<div class="legend-inline"><span>Extracomunitari</span><span class="ita">Cittadini italiani</span></div>' +
      serie.map(function (s) {
        var r = s.x.valore_pro_capite / s.i.valore_pro_capite;
        return '<div class="duo-row"><span class="lbl">' + s.anno + ' · ' + (/ADI/.test(s.x.voce) ? 'ADI' : 'RdC/PdC') + '</span><span class="duo-bars">' +
          '<span class="b"><span class="t"><span class="f" style="width:' + (s.x.valore_pro_capite / max * 100) + '%"></span></span><span>' + f(s.x.valore_pro_capite) + '</span></span>' +
          '<span class="b"><span class="t"><span class="f ita" style="width:' + (s.i.valore_pro_capite / max * 100) + '%"></span></span><span>' + f(s.i.valore_pro_capite) + '</span></span>' +
          '</span><span class="ratio">× ' + r.toLocaleString('it-IT', { maximumFractionDigits: 1 }) + '</span></div>';
      }).join('') +
      '<p class="chart-note">Il Reddito di cittadinanza è terminato nel 2023; dal 2024 c’è l’Assegno di inclusione, con requisiti diversi (tra cui 5 anni di residenza). Extracomunitari = richiedente con permesso di soggiorno UE per soggiornanti di lungo periodo.</p>';
    ui.table($('ben-red-table'), [
      { key: 'anno', label: 'Anno', cls: 'lead' },
      { label: 'Extracomunitari (ogni 100.000)', num: true, grp: 'x', text: function (s) { return f(s.x.valore_pro_capite); } },
      { label: 'Cittadini italiani (ogni 100.000)', num: true, grp: 'i', text: function (s) { return f(s.i.valore_pro_capite); } },
      { label: 'Extracomunitari (persone)', num: true, grp: 'x', text: function (s) { return ui.int(s.x.valore); } },
      { label: 'Cittadini italiani (persone)', num: true, grp: 'i', text: function (s) { return ui.int(s.i.valore); } }
    ], serie.slice().reverse(), { cls: 'big-table' });
    ui.renderSources($('ben-red-src'), rows);
  }

  // 3. Per nazionalità
  function renderNazioni(D) {
    var rows = D.filter(function (r) { return r.sottosezione === 'per nazionalità'; });
    var voci = ui.uniq(rows.filter(function (r) { return r.valore != null; }).map(function (r) { return r.voce; }));
    $('ben-naz').innerHTML = voci.map(function (v) {
      var rr = rows.filter(function (r) { return r.voce === v; });
      var paesi = rr.filter(function (r) { return !/^(extracomunitari|italiani)/.test(r.cittadinanza); }).sort(function (a, b) { return b.valore_pro_capite - a.valore_pro_capite; });
      var tutti = rr.find(function (r) { return /^extracomunitari/.test(r.cittadinanza); }), ita = rr.find(function (r) { return /^italiani/.test(r.cittadinanza); });
      var max = Math.max.apply(null, rr.map(function (r) { return r.valore_pro_capite || 0; }));
      var unita = rr[0].unita === 'prestazioni' ? 'prestazioni' : 'beneficiari';
      return '<div class="cmp small" style="margin-bottom:12px"><p class="cmp-title">' + ui.esc(v.charAt(0).toUpperCase() + v.slice(1)) + ', ' + rr[0].anno + ': ' + unita + ' ogni 100.000 residenti della stessa cittadinanza</p>' +
        paesi.map(function (r) { return bar(r.cittadinanza, r.valore_pro_capite, max, '', ui.int(r.valore) + ' ' + unita); }).join('') +
        '<hr style="border:0;border-top:1px solid var(--border);margin:8px 0">' +
        bar('Extracomunitari (tutti)', tutti && tutti.valore_pro_capite, max, '', tutti ? ui.int(tutti.valore) + ' ' + unita : '') +
        bar('Italiani dalla nascita', ita && ita.valore_pro_capite, max, 'ita', ita ? ui.STIMA_BADGE : '') +
        '<p class="cmp-note">' + ui.esc(tutti ? tutti.nota_metodologica.replace(/^Tutti i cittadini extracomunitari\. /, '').replace(/ Denominatore:.*$/, '') : '') + ' Denominatore: residenti della stessa cittadinanza al 1° gennaio 2025 (Istat). ' + ui.esc(ita ? ita.nota_metodologica.replace(/^Stima elaborata = .*?\)\. ?/, '') : '') + '</p></div>';
    }).join('');
    var nd = rows.filter(function (r) { return r.valore == null; });
    $('ben-naz-nd').innerHTML = nd.length ? '<ul>' + nd.map(function (r) { return '<li><strong>' + ui.esc(r.voce) + '</strong> per singolo paese: ' + ui.esc(r.nota_metodologica.replace(/^Non disponibile: /, 'non disponibile, ')) + '</li>'; }).join('') + '</ul>' : '';
    ui.renderSources($('ben-naz-src'), rows.filter(function (r) { return r.link_fonte; }));
  }

  document.addEventListener('DOMContentLoaded', function () {
    Promise.all([App.model.load(), App.data.load('beneficiari')]).then(function (res) {
      renderPrestazioni(res[0]);
      var D = res[1].rows;
      if (!D.length) { ui.empty($('ben-red'), ui.emptyMsg(res[1])); return; }
      renderReddito(D);
      renderNazioni(D);
      ui.loadStatus($('load-status'), res[0].results.concat([res[1]]));
    });
  });
})(window.App);
