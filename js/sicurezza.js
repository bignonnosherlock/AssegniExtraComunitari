/* sicurezza.js – Sicurezza e giustizia: persone segnalate, detenuti, vittime (data/sicurezza.csv).
   Regole: persone segnalate ≠ reati commessi ≠ condanne; tassi grezzi per 100.000 residenti della stessa
   cittadinanza, mai presentati come tassi di criminalità; numeri assoluti sempre accanto ai tassi. */
(function (App) {
  'use strict';
  var ui = App.ui;
  var $ = function (id) { return document.getElementById(id); };
  var D = [];

  var ND = '<span class="nd">non disponibile</span>';
  function n1(v) { return v == null ? null : v.toLocaleString('it-IT', { maximumFractionDigits: v < 10 ? 2 : 1 }); }
  function tasso(v) { return v == null ? null : n1(v) + ' ogni 100.000'; }
  function volte(a, b) { return (a == null || !b) ? null : (a / b).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' volte'; }
  function sel(f) { return D.filter(f); }
  function cell(row, f) { return (!row || row.valore == null) ? ND : ui.esc(f(row)); }
  function cellPc(row) { return (!row || row.valore_pro_capite == null) ? ND : ui.esc(tasso(row.valore_pro_capite)); }
  function one(sez, voce, citt, anno) {
    return D.find(function (r) { return r.sottosezione === sez && r.voce === voce && r.cittadinanza === citt && r.anno === anno; }) || null;
  }
  function anni(sez, prefix) {
    return ui.uniq(sel(function (r) { return r.sottosezione === sez && r.voce.indexOf(prefix) === 0; }).map(function (r) { return r.anno; })).sort(function (a, b) { return b - a; });
  }
  function rateBar(label, v, max, cls, extra) {
    return '<div class="rate-row"><span class="lbl">' + ui.esc(label) + '</span><span class="track"><span class="fill ' + (cls || '') + '" style="width:' + (v == null ? 0 : Math.max(1.5, v / max * 100)) + '%"></span></span>' +
      '<span class="val">' + (v == null ? 'non disponibile' : n1(v)) + (extra ? ' <small>' + extra + '</small>' : '') + '</span></div>';
  }

  /* ---------- Schede ---------- */
  var TABS = ['denunce', 'detenuti', 'vittime'];
  function showTab(scroll) {
    var h = (location.hash || '').replace('#', '');
    if (TABS.indexOf(h) === -1) h = 'denunce';
    TABS.forEach(function (t) {
      $(t).hidden = t !== h;
      $('tab-' + t).setAttribute('aria-selected', String(t === h));
    });
    Object.keys(ui.charts).forEach(function (k) { if (ui.charts[k]) ui.charts[k].resize(); });
    if (scroll) { var top = document.querySelector('.tabs').getBoundingClientRect().top + window.scrollY - 90; window.scrollTo(0, Math.max(0, top)); }
  }

  /* ---------- Denunce ---------- */
  function crimeName(voce) { return voce.replace(/^.* - /, ''); }
  function renderDenunce() {
    var y = Number($('sel-den').value);
    var voci = ui.uniq(sel(function (r) { return r.sottosezione === 'denunce' && r.anno === y && /^persone segnalate/.test(r.voce); }).map(function (r) { return r.voce; }));
    var rows = voci.map(function (v) {
      var s = one('denunce', v, 'stranieri', y), i = one('denunce', v, 'italiani', y), t = one('denunce', v, 'totale', y);
      var k = one('denunce', 'delitti con autore identificato - ' + crimeName(v), 'tutti', y);
      return { voce: crimeName(v), s: s, i: i, t: t, k: k };
    });
    var tot = rows.find(function (r) { return r.voce === 'totale delitti'; });
    var ign = tot && tot.k ? tot.k.valore : null;
    var serie = anni('denunce', 'persone segnalate').slice().reverse().map(function (a) {
      return { anno: a, s: one('denunce', 'persone segnalate - totale delitti', 'stranieri', a), i: one('denunce', 'persone segnalate - totale delitti', 'italiani', a), t: one('denunce', 'persone segnalate - totale delitti', 'totale', a) };
    }).filter(function (r) { return r.s && r.i; });
    // totale delitti: anno scelto se disponibile, altrimenti ultimo anno pubblicato (dichiarato)
    var disp = serie.filter(function (r) { return r.s.valore != null; });
    var tY = (tot && tot.s && tot.s.valore != null) ? { anno: y, s: tot.s, i: tot.i, t: tot.t } : disp[disp.length - 1];
    var avviso = tY && tY.anno !== y ? '<p class="callout">Totale dei delitti per cittadinanza <strong>non disponibile per il ' + y + '</strong>: ' + ui.esc(tot.s.nota_metodologica.replace(/^Non disponibile: /, '')) + ' Sotto: ultimo anno pubblicato, ' + tY.anno + '. Nella tabella, i singoli delitti del ' + y + '.</p>' : '';
    var max = tY ? Math.max(tY.s.valore_pro_capite || 0, tY.i.valore_pro_capite || 0) : 1;
    $('den-totale').innerHTML = avviso +
      '<div class="kpis">' +
      (tY ? '<div class="kpi"><span class="kpi-label">Persone straniere segnalate nel ' + tY.anno + ', totale delitti</span><span class="kpi-value">' + ui.int(tY.s.valore) + '</span><span class="kpi-sub">' + ui.pct(tY.s.valore / tY.t.valore) + ' del totale (' + ui.int(tY.t.valore) + ')</span></div>' +
      '<div class="kpi"><span class="kpi-label">Persone italiane segnalate nel ' + tY.anno + ', totale delitti</span><span class="kpi-value">' + ui.int(tY.i.valore) + '</span><span class="kpi-sub">' + ui.pct(tY.i.valore / tY.t.valore) + ' del totale</span></div>' : '') +
      '<div class="kpi"><span class="kpi-label">Delitti denunciati nel ' + y + ' con autore identificato</span><span class="kpi-value">' + (ign == null ? 'non disponibile' : n1(ign) + '%') + '</span><span class="kpi-sub">' + (ign == null ? 'dato Istat disponibile per il 2024 e il 2025' : 'il ' + n1(100 - ign) + '% ha autore ignoto') + '</span></div>' +
      '</div>' +
      (tY ? '<h3 style="margin-top:16px">Tasso grezzo: persone segnalate ogni 100.000 residenti della stessa cittadinanza, totale delitti, ' + tY.anno + '</h3>' +
      rateBar('Stranieri', tY.s.valore_pro_capite, max, '') + rateBar('Italiani', tY.i.valore_pro_capite, max, 'ita') : '') +
      '<p class="chart-note">Non è un tasso di criminalità: popolazione straniera più giovane e più maschile, numeratore che comprende non residenti, una persona può essere segnalata più volte. Denominatore: media dei residenti al 1° gennaio dell’anno e del successivo.</p>' +
      '<details class="data-table"><summary>Serie storica, totale delitti</summary><div id="den-serie"></div></details>';
    ui.table($('den-serie'), [
      { key: 'anno', label: 'Anno' },
      { label: 'Stranieri segnalati', num: true, html: function (r) { return cell(r.s, function (x) { return ui.int(x.valore); }); } },
      { label: 'Italiani segnalati', num: true, html: function (r) { return cell(r.i, function (x) { return ui.int(x.valore); }); } },
      { label: 'Tasso stranieri', num: true, html: function (r) { return cellPc(r.s); } },
      { label: 'Tasso italiani', num: true, html: function (r) { return cellPc(r.i); } }
    ], serie);
    ui.table($('den-table'), [
      { label: 'Delitto', text: function (r) { return r.voce; } },
      { label: 'Stranieri segnalati', num: true, html: function (r) { return cell(r.s, function (x) { return ui.int(x.valore); }); } },
      { label: 'Italiani segnalati', num: true, html: function (r) { return cell(r.i, function (x) { return ui.int(x.valore); }); } },
      { label: 'Quota stranieri', num: true, html: function (r) { return cell(r.s, function (x) { return ui.pct(x.valore / r.t.valore); }); } },
      { label: 'Tasso stranieri', num: true, html: function (r) { return cellPc(r.s); } },
      { label: 'Tasso italiani', num: true, html: function (r) { return cellPc(r.i); } },
      { label: 'Rapporto tra i tassi', num: true, html: function (r) { var v = volte(r.s.valore_pro_capite, r.i.valore_pro_capite); return v == null ? ND : ui.esc(v); } },
      { label: 'Autore identificato', num: true, keep: true, html: function (r) { return r.k ? n1(r.k.valore) + '%' : ND; } }
    ], rows, { caption: 'Anno ' + y + '. Quota stranieri calcolata sul totale delle persone segnalate (comprese quelle senza cittadinanza indicata). Tassi grezzi per 100.000 residenti.' });
    var src = [];
    rows.forEach(function (r) { src.push(r.s); if (r.k) src.push(r.k); });
    ui.renderSources($('den-src'), src);
  }
  function renderIgnoto() {
    var rows = sel(function (r) { return r.sottosezione === 'denunce' && /^delitti con autore identificato/.test(r.voce); });
    var ys = ui.uniq(rows.map(function (r) { return r.anno; })).sort();
    var voci = ui.uniq(rows.map(function (r) { return crimeName(r.voce); }));
    ui.table($('ign-table'), [{ label: 'Delitto', nowrap: true, text: function (v) { return v; } }].concat(ys.map(function (y) {
      return { label: String(y), num: true, html: function (v) { var r = one('denunce', 'delitti con autore identificato - ' + v, 'tutti', y); return r ? n1(r.valore) + '%' : ND; } };
    })), voci);
    ui.renderSources($('ign-src'), rows.slice(0, 1));
    var last = ys[ys.length - 1], t = one('denunce', 'delitti con autore identificato - totale delitti', 'tutti', last);
    if (t) $('mb-ignoto').textContent = 'La maggioranza dei delitti denunciati ha autore ignoto: nel ' + last + ' l’autore è stato identificato nel ' + n1(t.valore) + '% dei casi (Istat).';
  }

  /* ---------- Detenuti ---------- */
  function renderDetenuti() {
    var ys = anni('detenuti', 'detenuti presenti').filter(function (y) { return one('detenuti', 'detenuti presenti', 'totale', y); }).reverse();
    var serie = ys.map(function (y) {
      return { anno: y, t: one('detenuti', 'detenuti presenti', 'totale', y), s: one('detenuti', 'detenuti presenti', 'stranieri', y), i: one('detenuti', 'detenuti presenti', 'italiani', y) };
    });
    var ch = ui.chart('chart-det', {
      type: 'bar',
      data: { labels: ys.map(String), datasets: [
        ui.barDataset('Italiani', serie.map(function (r) { return r.i.valore; }), ui.cssVar('--verde'), { stack: 'd' }),
        ui.barDataset('Stranieri', serie.map(function (r) { return r.s.valore; }), ui.cssVar('--rosso'), { stack: 'd' })
      ] },
      options: {
        interaction: { mode: 'index', intersect: false },
        scales: { x: Object.assign(ui.catAxis(), { stacked: true }), y: { stacked: true, beginAtZero: true, ticks: { callback: function (v) { return ui.int(v); } } } },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + ui.int(c.raw); } } } }
      }
    });
    ui.legend(ch, $('lg-det'));
    ui.table($('det-table'), [
      { key: 'anno', label: 'Anno' },
      { label: 'Detenuti', num: true, text: function (r) { return ui.int(r.t.valore); } },
      { label: 'Stranieri', num: true, text: function (r) { return ui.int(r.s.valore); } },
      { label: 'Quota stranieri', num: true, text: function (r) { return ui.pct(r.s.valore / r.t.valore); } },
      { label: 'Tasso stranieri', num: true, text: function (r) { return tasso(r.s.valore_pro_capite); } },
      { label: 'Tasso italiani', num: true, text: function (r) { return tasso(r.i.valore_pro_capite); } }
    ], serie.slice().reverse(), { caption: 'Tassi grezzi per 100.000 residenti della stessa cittadinanza al 1° gennaio successivo. I detenuti italiani comprendono gli italiani per acquisizione.' });
    ui.renderSources($('det-src'), serie.map(function (r) { return r.s; }).concat(serie.map(function (r) { return r.t; })));

    // per nazionalità
    var naz = sel(function (r) { return r.sottosezione === 'detenuti' && r.voce === 'detenuti presenti per cittadinanza'; });
    if (!naz.length) { ui.empty($('naz-bars'), 'Dati per nazionalità non disponibili.'); return; }
    var y = naz[0].anno;
    var ref = [{ label: 'Tutti gli stranieri', r: one('detenuti', 'detenuti presenti', 'stranieri', y), cls: '' }, { label: 'Italiani', r: one('detenuti', 'detenuti presenti', 'italiani', y), cls: 'ita' }];
    var max = Math.max.apply(null, naz.map(function (r) { return r.valore_pro_capite || 0; }));
    var ord = naz.slice().sort(function (a, b) { return (b.valore_pro_capite || 0) - (a.valore_pro_capite || 0); });
    function area(r) { return /Extra-UE\./.test(r.nota_metodologica) ? 'extra-UE' : (/ UE\./.test(r.nota_metodologica) ? 'UE' : ''); }
    $('naz-sub').textContent = 'Tasso grezzo: detenuti ogni 100.000 residenti della stessa cittadinanza (Istat, 1° gennaio ' + (y + 1) + '). ' +
      'Cittadinanze scelte con una regola fissa, non in base al risultato: almeno 300 detenuti oppure tra le prime 10 per numero di residenti. Ordinate per tasso.';
    $('naz-bars').innerHTML = ref.map(function (x) { return rateBar(x.label, x.r && x.r.valore_pro_capite, max, x.cls, x.r ? ui.int(x.r.valore) + ' detenuti' : ''); }).join('') +
      '<hr style="border:0;border-top:1px solid var(--border);margin:10px 0">' +
      ord.map(function (r) { return rateBar(r.cittadinanza + ' (' + area(r) + ')', r.valore_pro_capite, max, area(r) === 'UE' ? 'eu' : '', ui.int(r.valore) + ' detenuti'); }).join('') +
      '<p class="chart-note">Per paesi con pochi residenti in Italia (es. Algeria, Gambia) il tasso è molto sensibile al denominatore e al numero di detenuti non residenti.</p>';
    ui.table($('naz-table'), [
      { key: 'cittadinanza', label: 'Cittadinanza' },
      { label: 'Area', text: area },
      { label: 'Detenuti', num: true, text: function (r) { return ui.int(r.valore); } },
      { label: 'Residenti (denominatore)', num: true, text: function (r) { return ui.int(r.denominatore); } },
      { label: 'Tasso', num: true, text: function (r) { return tasso(r.valore_pro_capite); } },
      { key: 'nota_metodologica', label: 'Nota' }
    ], ord);
    ui.renderSources($('naz-src'), naz.slice(0, 1));
  }
  function renderReato() {
    var y = Number($('sel-reato').value);
    var voci = ui.uniq(sel(function (r) { return r.sottosezione === 'detenuti' && r.anno === y && /^detenuti per reato/.test(r.voce); }).map(function (r) { return r.voce; }));
    var rows = voci.map(function (v) { return { voce: crimeName(v), s: one('detenuti', v, 'stranieri', y), i: one('detenuti', v, 'italiani', y) }; });
    ui.table($('reato-table'), [
      { label: 'Reato ascritto', nowrap: true, text: function (r) { return r.voce; } },
      { label: 'Detenuti stranieri', num: true, text: function (r) { return ui.int(r.s.valore); } },
      { label: 'Detenuti italiani', num: true, text: function (r) { return ui.int(r.i.valore); } },
      { label: 'Tasso stranieri', num: true, text: function (r) { return tasso(r.s.valore_pro_capite); } },
      { label: 'Tasso italiani', num: true, text: function (r) { return tasso(r.i.valore_pro_capite); } },
      { label: 'Rapporto tra i tassi', num: true, text: function (r) { return volte(r.s.valore_pro_capite, r.i.valore_pro_capite); } }
    ], rows, { caption: '31 dicembre ' + y + '. Italiani = totale meno stranieri. Tassi grezzi per 100.000 residenti della stessa cittadinanza.' });
    ui.renderSources($('reato-src'), rows.map(function (r) { return r.s; }).slice(0, 1));
  }

  /* ---------- Vittime ---------- */
  function renderVittime() {
    var y = 2024;
    function v(voce, c) { var r = one('vittime', voce, c, y); return r ? r.valore : null; }
    function fmt(x) { return x == null ? 'non disponibile' : ui.int(x); }
    var tassoS = one('vittime', 'vittime di omicidio', 'stranieri', y), tassoI = one('vittime', 'vittime di omicidio', 'italiani', y);
    var tassoDS = one('vittime', 'donne vittime di omicidio', 'straniere', y);
    var esclusa = sel(function (r) { return r.sottosezione === 'vittime' && r.valore == null && r.valore_pro_capite == null; });
    $('vit-body').innerHTML =
      '<h3>Numeri assoluti</h3><div class="kpis">' +
      '<div class="kpi"><span class="kpi-label">Vittime di omicidio volontario</span><span class="kpi-value">' + fmt(v('vittime di omicidio', 'totale')) + '</span><span class="kpi-sub">italiani ' + fmt(v('vittime di omicidio', 'italiani')) + ' · stranieri ' + fmt(v('vittime di omicidio', 'stranieri')) + '</span></div>' +
      '<div class="kpi"><span class="kpi-label">Donne uccise</span><span class="kpi-value">' + fmt(v('donne vittime di omicidio', 'totale')) + '</span><span class="kpi-sub">italiane ' + fmt(v('donne vittime di omicidio', 'italiane')) + ' · straniere ' + fmt(v('donne vittime di omicidio', 'straniere')) + '</span></div>' +
      '<div class="kpi"><span class="kpi-label">Femminicidi</span><span class="kpi-value">' + fmt(v('femminicidi', 'totale')) + '</span><span class="kpi-sub">' + ui.STIMA_BADGE + ' stima Istat secondo la classificazione internazionale</span></div>' +
      '<div class="kpi"><span class="kpi-label">Donne uccise, per cittadinanza dell’autore</span><span class="kpi-value">' + fmt(v('donne uccise, per cittadinanza dell\'autore', 'autore italiano')) + ' / ' + fmt(v('donne uccise, per cittadinanza dell\'autore', 'autore straniero')) + '</span><span class="kpi-sub">autore italiano / autore straniero. Donne italiane uccise da italiani: ' + n1(v('donne italiane uccise da italiani', 'italiane')) + '%; donne straniere uccise da connazionali: ' + n1(v('donne straniere uccise da connazionali', 'straniere')) + '%.</span></div>' +
      '</div>' +
      '<h3 style="margin-top:18px">Tassi per 100.000 residenti</h3>' +
      rateBar('Vittime straniere', tassoS && tassoS.valore_pro_capite, 2, '') + rateBar('Vittime italiane', tassoI && tassoI.valore_pro_capite, 2, 'ita') +
      rateBar('Donne straniere', tassoDS && tassoDS.valore_pro_capite, 2, '') + rateBar('Donne italiane', null, 2, 'ita') +
      '<p class="chart-note">Tassi calcolati da Istat. Denominatori molto diversi: circa 5,3 milioni di stranieri residenti contro circa 53,6 milioni di italiani. Un tasso più alto non significa un numero maggiore di casi: le vittime italiane sono ' + fmt(v('vittime di omicidio', 'italiani')) + ', quelle straniere ' + fmt(v('vittime di omicidio', 'stranieri')) + '. Tasso per le donne italiane non pubblicato nel report: non disponibile.</p>' +
      (esclusa.length ? '<p class="callout">Non inserito: ' + esclusa.map(function (r) { return ui.esc(r.voce) + ' – ' + ui.esc(r.nota_metodologica); }).join(' ') + '</p>' : '');
    ui.renderSources($('vit-src'), sel(function (r) { return r.sottosezione === 'vittime' && r.link_fonte; }).slice(0, 1));
  }

  document.addEventListener('DOMContentLoaded', function () {
    window.addEventListener('hashchange', function () { showTab(true); });
    showTab(false);
    App.data.load('sicurezza').then(function (res) {
      D = res.rows;
      if (!D.length) { ui.empty($('den-table'), ui.emptyMsg(res)); return; }
      ui.fillSelect($('sel-den'), anni('denunce', 'persone segnalate').map(String), null);
      $('sel-den').addEventListener('change', renderDenunce);
      ui.fillSelect($('sel-reato'), anni('detenuti', 'detenuti per reato').map(String), null);
      $('sel-reato').addEventListener('change', renderReato);
      renderIgnoto();
      renderDenunce();
      renderDetenuti();
      renderReato();
      renderVittime();
      showTab(false);
      ui.loadStatus($('load-status'), [res]);
    });
  });
})(window.App);
