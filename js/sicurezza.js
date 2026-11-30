/* sicurezza.js – Sicurezza e giustizia (data/sicurezza.csv): pagina generale, Denunce, Detenuti, Vittime.
   Regole: persone segnalate ≠ reati commessi ≠ condanne; tassi grezzi per 100.000 residenti della stessa
   cittadinanza, mai presentati come tassi di criminalità; numeri assoluti sempre disponibili accanto ai tassi. */
(function (App) {
  'use strict';
  var ui = App.ui;
  var $ = function (id) { return document.getElementById(id); };
  var D = [];

  var ND = '<span class="nd">non disponibile</span>';
  var PER = ' (ogni 100.000 residenti)';
  function n1(v) { return ui.fmtRate(v); }
  function volte(a, b) { return (a == null || !b) ? null : (a / b).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' volte'; }
  function sel(f) { return D.filter(f); }
  function cell(row, f) { return (!row || row.valore == null) ? ND : ui.esc(f(row)); }
  function cellPc(row) { return (!row || row.valore_pro_capite == null) ? ND : ui.esc(n1(row.valore_pro_capite)); }
  function one(sez, voce, citt, anno) {
    return D.find(function (r) { return r.sottosezione === sez && r.voce === voce && r.cittadinanza === citt && r.anno === anno; }) || null;
  }
  function anni(sez, prefix) {
    return ui.uniq(sel(function (r) { return r.sottosezione === sez && r.voce.indexOf(prefix) === 0; }).map(function (r) { return r.anno; })).sort(function (a, b) { return b - a; });
  }
  function cap(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
  function crimeName(voce) { return cap(voce.replace(/^.* - /, '')); }
  // Confronto grande: tasso stranieri (rosso) contro tasso italiani (verde), ogni 100.000 residenti della stessa cittadinanza
  function cmp(o) { return ui.cmp(o); }
  var CAVEAT = 'Tasso grezzo: la popolazione straniera è più giovane e più maschile e il numeratore comprende anche non residenti; non è un tasso di criminalità.';
  function rateBar(label, v, max, cls, extra) {
    return '<div class="rate-row"><span class="lbl">' + ui.esc(label) + '</span><span class="track"><span class="fill ' + (cls || '') + '" style="width:' + (v == null ? 0 : Math.max(1.5, v / max * 100)) + '%"></span></span>' +
      '<span class="val">' + (v == null ? 'non disponibile' : n1(v)) + (extra ? ' <small>' + extra + '</small>' : '') + '</span></div>';
  }
  // Coppia di barre (stranieri / italiani) per ogni riga; scala propria di ogni riga
  function duo(rows) {
    return rows.map(function (r) {
      var a = r.s && r.s.valore_pro_capite, b = r.i && r.i.valore_pro_capite;
      var max = Math.max(a || 0, b || 0) || 1;
      function bar(v, cls) {
        return '<span class="b"><span class="t"><span class="f ' + cls + '" style="width:' + (v == null ? 0 : Math.max(1.5, v / max * 100)) + '%"></span></span><span>' + (v == null ? 'non disp.' : n1(v)) + '</span></span>';
      }
      var x = volte(a, b);
      return '<div class="duo-row"><span class="lbl">' + ui.esc(r.label) + '</span><span class="duo-bars">' + bar(a, '') + bar(b, 'ita') + '</span>' +
        '<span class="ratio">' + (x ? '× ' + x.replace(' volte', '') : '') + '</span></div>';
    }).join('');
  }
  function setIgnoto() {
    var ys = anni('denunce', 'delitti con autore identificato');
    var t = ys.length ? one('denunce', 'delitti con autore identificato - totale delitti', 'tutti', ys[0]) : null;
    var el = document.querySelector('.mb-ignoto');
    if (t && el) el.textContent = 'La maggioranza dei delitti denunciati ha autore ignoto: nel ' + ys[0] + ' l’autore è stato identificato nel ' + n1(t.valore) + '% dei casi (Istat).';
  }

  /* ---------- Pagina generale ---------- */
  function renderHub() {
    var den = anni('denunce', 'persone segnalate - totale delitti').filter(function (y) { var r = one('denunce', 'persone segnalate - totale delitti', 'stranieri', y); return r && r.valore != null; })[0];
    var ds = one('denunce', 'persone segnalate - totale delitti', 'stranieri', den), di = one('denunce', 'persone segnalate - totale delitti', 'italiani', den);
    var ign = anni('denunce', 'delitti con autore identificato')[0], ig = one('denunce', 'delitti con autore identificato - totale delitti', 'tutti', ign);
    var dy = anni('detenuti', 'detenuti presenti').filter(function (y) { return one('detenuti', 'detenuti presenti', 'totale', y); })[0];
    var dt = one('detenuti', 'detenuti presenti', 'totale', dy), dst = one('detenuti', 'detenuti presenti', 'stranieri', dy), dit = one('detenuti', 'detenuti presenti', 'italiani', dy);
    var v = function (voce, c) { var r = one('vittime', voce, c, 2024); return r ? r.valore : null; };
    function link(href) { return '<p style="margin:10px 0 0"><a class="btn" href="' + href + '">Apri la sezione →</a></p>'; }
    var vs = one('vittime', 'vittime di omicidio', 'stranieri', 2024), vi = one('vittime', 'vittime di omicidio', 'italiani', 2024);
    $('sic-cards').innerHTML =
      '<div>' + cmp({ small: true, title: 'Denunce, ' + den + ': persone segnalate ogni 100.000 residenti', x: ds.valore_pro_capite, i: di.valore_pro_capite, lx: 'stranieri', li: 'italiani',
        note: 'In numeri assoluti: ' + ui.int(ds.valore) + ' stranieri e ' + ui.int(di.valore) + ' italiani. ' + (ig ? 'Autore identificato solo nel ' + n1(ig.valore) + '% dei delitti denunciati (' + ign + ').' : '') }) + link('denunce.html') + '</div>' +
      '<div>' + cmp({ small: true, title: 'Detenuti al 31/12/' + dy + ' ogni 100.000 residenti', x: dst.valore_pro_capite, i: dit.valore_pro_capite, lx: 'stranieri', li: 'italiani',
        note: 'In numeri assoluti: ' + ui.int(dst.valore) + ' stranieri su ' + ui.int(dt.valore) + ' detenuti (' + ui.pct(dst.valore / dt.valore) + ').' }) + link('detenuti.html') + '</div>' +
      '<div>' + cmp({ small: true, title: 'Vittime di omicidio, 2024, ogni 100.000 residenti', x: vs && vs.valore_pro_capite, i: vi && vi.valore_pro_capite, lx: 'stranieri', li: 'italiani',
        note: 'In numeri assoluti: ' + ui.int(v('vittime di omicidio', 'stranieri')) + ' vittime straniere e ' + ui.int(v('vittime di omicidio', 'italiani')) + ' italiane, su ' + ui.int(v('vittime di omicidio', 'totale')) + '. Tassi Istat.' }) + link('vittime.html') + '</div>';
  }

  /* ---------- Denunce ---------- */
  function renderDenunce() {
    var y = Number($('sel-den').value);
    var voci = ui.uniq(sel(function (r) { return r.sottosezione === 'denunce' && r.anno === y && /^persone segnalate/.test(r.voce); }).map(function (r) { return r.voce; }));
    var rows = voci.map(function (v) {
      var nm = v.replace(/^.* - /, '');
      return { label: crimeName(v), s: one('denunce', v, 'stranieri', y), i: one('denunce', v, 'italiani', y), t: one('denunce', v, 'totale', y),
        k: one('denunce', 'delitti con autore identificato - ' + nm, 'tutti', y) };
    });
    var tot = rows.find(function (r) { return r.label === 'Totale delitti'; });
    var serie = anni('denunce', 'persone segnalate').slice().reverse().map(function (a) {
      return { anno: a, s: one('denunce', 'persone segnalate - totale delitti', 'stranieri', a), i: one('denunce', 'persone segnalate - totale delitti', 'italiani', a), t: one('denunce', 'persone segnalate - totale delitti', 'totale', a) };
    }).filter(function (r) { return r.s && r.s.valore != null; });
    var tY = (tot && tot.s && tot.s.valore != null) ? { anno: y, s: tot.s, i: tot.i, t: tot.t } : serie[serie.length - 1];
    var ign = tot && tot.k ? tot.k.valore : null;
    var avviso = tY && tY.anno !== y ? '<p class="callout">Totale dei delitti per cittadinanza <strong>non disponibile per il ' + y + '</strong>: Istat lo pubblica fino al 2022 e non si ricava sommando i singoli delitti (una persona può essere segnalata per più delitti). I numeri qui sotto sono del ' + tY.anno + '; i singoli delitti più in basso sono del ' + y + '.</p>' : '';
    var uT = one('denunce', 'uomini segnalati - totale delitti', 'stranieri', tY ? tY.anno : y), uI = one('denunce', 'uomini segnalati - totale delitti', 'italiani', tY ? tY.anno : y);
    $('den-totale').innerHTML = avviso + (tY ? cmp({
        title: 'Ogni 100.000 residenti della stessa cittadinanza, nel ' + tY.anno + ': <span class="x">' + n1(tY.s.valore_pro_capite) + ' stranieri segnalati</span>, <span class="i">' + n1(tY.i.valore_pro_capite) + ' italiani</span>',
        x: tY.s.valore_pro_capite, i: tY.i.valore_pro_capite, lx: 'stranieri segnalati ogni 100.000 stranieri residenti', li: 'italiani segnalati ogni 100.000 italiani residenti',
        note: CAVEAT + ' In numeri assoluti: ' + ui.int(tY.s.valore) + ' stranieri e ' + ui.int(tY.i.valore) + ' italiani segnalati (totale ' + ui.int(tY.t.valore) + ').' +
          (ign != null ? ' Nel ' + y + ' l’autore è stato identificato solo nel ' + n1(ign) + '% dei delitti denunciati.' : '') }) : '') +
      (uT && uT.valore_pro_capite != null ? cmp({ small: true, title: 'Solo uomini, ' + uT.anno + ': segnalati ogni 100.000 uomini residenti',
        x: uT.valore_pro_capite, i: uI.valore_pro_capite, lx: 'uomini stranieri', li: 'uomini italiani', note: 'Toglie l’effetto della diversa quota di maschi; l’età resta non corretta.' }) : '');
    var det = rows.filter(function (r) { return r.label !== 'Totale delitti'; });
    $('den-duo').innerHTML = duo(det);
    ui.table($('den-table'), [
      { label: 'Delitto', cls: 'lead', text: function (r) { return r.label; } },
      { label: 'Stranieri' + PER, num: true, grp: 'x', html: function (r) { return cellPc(r.s); } },
      { label: 'Italiani' + PER, num: true, grp: 'i', html: function (r) { return cellPc(r.i); } },
      { label: 'Stranieri segnalati', num: true, grp: 'x', html: function (r) { return cell(r.s, function (x) { return ui.int(x.valore); }); } },
      { label: 'Italiani segnalati', num: true, grp: 'i', html: function (r) { return cell(r.i, function (x) { return ui.int(x.valore); }); } },
      { label: 'Quota stranieri', num: true, html: function (r) { return cell(r.s, function (x) { return ui.pct(x.valore / r.t.valore); }); } },
      { label: 'Autore identificato', num: true, keep: true, html: function (r) { return r.k ? n1(r.k.valore) + '%' : ND; } }
    ], rows, { cls: 'big-table', caption: 'Anno ' + y + '. Quota stranieri sul totale delle persone segnalate (comprese quelle senza cittadinanza indicata). Tassi grezzi. Denominatore: media dei residenti al 1° gennaio dell’anno e del successivo.' });
    var src = [];
    rows.forEach(function (r) { if (r.s) src.push(r.s); if (r.k) src.push(r.k); });
    ui.renderSources($('den-src'), src);
    // Solo uomini
    var uy = anni('denunce', 'uomini segnalati').indexOf(y) !== -1 ? y : anni('denunce', 'uomini segnalati')[0];
    var uv = ui.uniq(sel(function (r) { return r.sottosezione === 'denunce' && r.anno === uy && /^uomini segnalati/.test(r.voce); }).map(function (r) { return r.voce; }));
    var ur = uv.map(function (v) { return { label: crimeName(v), s: one('denunce', v, 'stranieri', uy), i: one('denunce', v, 'italiani', uy) }; });
    $('uom-duo').innerHTML = '<p class="chart-note">Anno ' + uy + '. Uomini segnalati ogni 100.000 uomini residenti della stessa cittadinanza.</p>' + duo(ur);
    ui.renderSources($('uom-src'), ur.slice(0, 1).map(function (r) { return r.s; }));
  }
  function renderIgnoto() {
    var rows = sel(function (r) { return r.sottosezione === 'denunce' && /^delitti con autore identificato/.test(r.voce); });
    var ys = ui.uniq(rows.map(function (r) { return r.anno; })).sort();
    var voci = ui.uniq(rows.map(function (r) { return r.voce.replace(/^.* - /, ''); }));
    ui.table($('ign-table'), [{ label: 'Delitto', cls: 'lead', text: function (v) { return cap(v); } }].concat(ys.map(function (y) {
      return { label: 'Autore identificato ' + y, num: true, html: function (v) { var r = one('denunce', 'delitti con autore identificato - ' + v, 'tutti', y); return r ? n1(r.valore) + '%' : ND; } };
    })), voci, { cls: 'big-table' });
    ui.renderSources($('ign-src'), rows.slice(0, 1));
  }

  /* ---------- Detenuti ---------- */
  function renderDetenuti() {
    var ys = anni('detenuti', 'detenuti presenti').filter(function (y) { return one('detenuti', 'detenuti presenti', 'totale', y); }).reverse();
    var serie = ys.map(function (y) {
      return { anno: y, t: one('detenuti', 'detenuti presenti', 'totale', y), s: one('detenuti', 'detenuti presenti', 'stranieri', y), i: one('detenuti', 'detenuti presenti', 'italiani', y) };
    });
    var L = serie[serie.length - 1];
    $('det-stats').innerHTML = cmp({
      title: 'Ogni 100.000 residenti della stessa cittadinanza, al 31/12/' + L.anno + ': <span class="x">' + n1(L.s.valore_pro_capite) + ' stranieri detenuti</span>, <span class="i">' + n1(L.i.valore_pro_capite) + ' italiani</span>',
      x: L.s.valore_pro_capite, i: L.i.valore_pro_capite, lx: 'stranieri detenuti ogni 100.000 stranieri residenti', li: 'italiani detenuti ogni 100.000 italiani residenti',
      note: 'In numeri assoluti: ' + ui.int(L.s.valore) + ' stranieri su ' + ui.int(L.t.valore) + ' detenuti (' + ui.pct(L.s.valore / L.t.valore) + '); ' + ui.int(L.i.valore) + ' italiani, compresi i naturalizzati. Tasso grezzo; i detenuti stranieri comprendono non residenti.' });
    var ch = ui.chart('chart-det', {
      type: 'bar',
      data: { labels: ys.map(String), datasets: [
        ui.barDataset('Stranieri', serie.map(function (r) { return r.s.valore; }), ui.cssVar('--rosso'), { stack: 'd' }),
        ui.barDataset('Italiani', serie.map(function (r) { return r.i.valore; }), ui.cssVar('--verde'), { stack: 'd' })
      ] },
      options: {
        interaction: { mode: 'index', intersect: false },
        scales: { x: Object.assign(ui.catAxis(), { stacked: true }), y: { stacked: true, beginAtZero: true, ticks: { callback: function (v) { return ui.int(v); } } } },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + ui.int(c.raw); } } } }
      }
    });
    ui.legend(ch, $('lg-det'));
    ui.table($('det-table'), [
      { key: 'anno', label: 'Anno', cls: 'lead' },
      { label: 'Stranieri' + PER, num: true, grp: 'x', html: function (r) { return cellPc(r.s); } },
      { label: 'Italiani' + PER, num: true, grp: 'i', html: function (r) { return cellPc(r.i); } },
      { label: 'Detenuti stranieri', num: true, grp: 'x', text: function (r) { return ui.int(r.s.valore); } },
      { label: 'Detenuti italiani', num: true, grp: 'i', text: function (r) { return ui.int(r.i.valore); } },
      { label: 'Quota stranieri', num: true, text: function (r) { return ui.pct(r.s.valore / r.t.valore); } }
    ], serie.slice().reverse(), { cls: 'big-table', caption: 'Tassi grezzi per 100.000 residenti della stessa cittadinanza al 1° gennaio successivo. I detenuti italiani comprendono gli italiani per acquisizione.' });
    ui.renderSources($('det-src'), [L.s, L.t]);

    var naz = sel(function (r) { return r.sottosezione === 'detenuti' && r.voce === 'detenuti presenti per cittadinanza'; });
    if (!naz.length) { ui.empty($('naz-bars'), 'Dati per nazionalità non disponibili.'); return; }
    var y = naz[0].anno;
    var ref = [{ label: 'Tutti gli stranieri', r: one('detenuti', 'detenuti presenti', 'stranieri', y), cls: '' }, { label: 'Italiani', r: one('detenuti', 'detenuti presenti', 'italiani', y), cls: 'ita' }];
    var max = Math.max.apply(null, naz.map(function (r) { return r.valore_pro_capite || 0; }));
    var ord = naz.slice().sort(function (a, b) { return (b.valore_pro_capite || 0) - (a.valore_pro_capite || 0); });
    function area(r) { return /Extra-UE\./.test(r.nota_metodologica) ? 'extra-UE' : (/ UE\./.test(r.nota_metodologica) ? 'UE' : ''); }
    $('naz-sub').textContent = 'Detenuti ogni 100.000 residenti della stessa cittadinanza (Istat, 1° gennaio ' + (y + 1) + '). Paesi scelti con una regola fissa, non in base al risultato: almeno 300 detenuti oppure tra le prime 10 cittadinanze per residenti.';
    $('naz-bars').innerHTML = ref.map(function (x) { return rateBar(x.label, x.r && x.r.valore_pro_capite, max, x.cls, x.r ? ui.int(x.r.valore) + ' detenuti' : ''); }).join('') +
      '<hr style="border:0;border-top:1px solid var(--border);margin:10px 0">' +
      ord.map(function (r) { return rateBar(r.cittadinanza + ' (' + area(r) + ')', r.valore_pro_capite, max, area(r) === 'UE' ? 'eu' : '', ui.int(r.valore) + ' detenuti'); }).join('') +
      '<p class="chart-note">Per paesi con pochi residenti in Italia (es. Algeria, Gambia) il tasso è molto sensibile al denominatore e al numero di detenuti non residenti.</p>';
    ui.table($('naz-table'), [
      { key: 'cittadinanza', label: 'Cittadinanza', cls: 'lead' },
      { label: 'Area', text: area },
      { label: 'Detenuti', num: true, text: function (r) { return ui.int(r.valore); } },
      { label: 'Residenti (denominatore)', num: true, text: function (r) { return ui.int(r.denominatore); } },
      { label: 'Detenuti' + PER, num: true, grp: 'x', text: function (r) { return n1(r.valore_pro_capite); } },
      { key: 'nota_metodologica', label: 'Nota' }
    ], ord);
    ui.renderSources($('naz-src'), naz.slice(0, 1));
  }
  function renderReato() {
    var y = Number($('sel-reato').value);
    var voci = ui.uniq(sel(function (r) { return r.sottosezione === 'detenuti' && r.anno === y && /^detenuti per reato/.test(r.voce); }).map(function (r) { return r.voce; }));
    var rows = voci.map(function (v) { return { label: crimeName(v), s: one('detenuti', v, 'stranieri', y), i: one('detenuti', v, 'italiani', y) }; });
    $('reato-duo').innerHTML = duo(rows);
    ui.table($('reato-table'), [
      { label: 'Reato ascritto', cls: 'lead', text: function (r) { return r.label; } },
      { label: 'Stranieri' + PER, num: true, grp: 'x', html: function (r) { return cellPc(r.s); } },
      { label: 'Italiani' + PER, num: true, grp: 'i', html: function (r) { return cellPc(r.i); } },
      { label: 'Detenuti stranieri', num: true, grp: 'x', text: function (r) { return ui.int(r.s.valore); } },
      { label: 'Detenuti italiani', num: true, grp: 'i', text: function (r) { return ui.int(r.i.valore); } }
    ], rows, { cls: 'big-table', caption: '31 dicembre ' + y + '. Italiani = totale meno stranieri.' });
    ui.renderSources($('reato-src'), rows.map(function (r) { return r.s; }).slice(0, 1));
  }

  /* ---------- Vittime ---------- */
  function renderVittime() {
    var y = 2024;
    function v(voce, c) { var r = one('vittime', voce, c, y); return r ? r.valore : null; }
    function fmt(x) { return x == null ? 'non disponibile' : ui.int(x); }
    var tS = one('vittime', 'vittime di omicidio', 'stranieri', y), tI = one('vittime', 'vittime di omicidio', 'italiani', y);
    var tDS = one('vittime', 'donne vittime di omicidio', 'straniere', y);
    var esclusa = sel(function (r) { return r.sottosezione === 'vittime' && r.valore == null && r.valore_pro_capite == null; });
    var AUT = 'donne uccise, per cittadinanza dell\'autore';
    $('vit-body').innerHTML =
      '<section class="section rosso reveal visible"><h2>Numeri assoluti, 2024</h2><div class="stats">' +
      '<div class="stat"><span class="n">' + fmt(v('vittime di omicidio', 'totale')) + '</span><span class="l">vittime di omicidio volontario</span><span class="s"><b class="tx">' + fmt(v('vittime di omicidio', 'stranieri')) + ' straniere</b> · <b class="ti">' + fmt(v('vittime di omicidio', 'italiani')) + ' italiane</b></span></div>' +
      '<div class="stat"><span class="n">' + fmt(v('donne vittime di omicidio', 'totale')) + '</span><span class="l">donne uccise</span><span class="s"><b class="tx">' + fmt(v('donne vittime di omicidio', 'straniere')) + ' straniere</b> · <b class="ti">' + fmt(v('donne vittime di omicidio', 'italiane')) + ' italiane</b></span></div>' +
      '<div class="stat o"><span class="n">' + fmt(v('femminicidi', 'totale')) + '</span><span class="l">femminicidi</span><span class="s">' + ui.STIMA_BADGE + ' stima Istat secondo la classificazione internazionale</span></div>' +
      '</div></section>' +
      '<section class="section reveal visible"><h2>Donne uccise, per cittadinanza dell’autore</h2><div class="stats">' +
      '<div class="stat"><span class="n">' + fmt(v(AUT, 'autore straniero')) + '</span><span class="l">uccise da uno straniero</span><span class="s">delle donne straniere uccise, il ' + n1(v('donne straniere uccise da connazionali', 'straniere')) + '% da un connazionale</span></div>' +
      '<div class="stat v"><span class="n">' + fmt(v(AUT, 'autore italiano')) + '</span><span class="l">uccise da un italiano</span><span class="s">delle donne italiane uccise, il ' + n1(v('donne italiane uccise da italiani', 'italiane')) + '% da un italiano</span></div>' +
      '</div></section>' +
      '<section class="section reveal visible"><h2>Tassi per 100.000 residenti</h2>' +
      cmp({ title: 'Ogni 100.000 residenti della stessa cittadinanza, nel 2024: <span class="x">' + n1(tS && tS.valore_pro_capite) + ' vittime straniere</span>, <span class="i">' + n1(tI && tI.valore_pro_capite) + ' italiane</span>',
        x: tS && tS.valore_pro_capite, i: tI && tI.valore_pro_capite, lx: 'vittime straniere ogni 100.000 stranieri', li: 'vittime italiane ogni 100.000 italiani' }) +
      rateBar('Donne straniere', tDS && tDS.valore_pro_capite, 2, '') + rateBar('Donne italiane', null, 2, 'ita') +
      '<p class="chart-note">Tassi calcolati da Istat. Denominatori molto diversi (circa 5,3 milioni di stranieri residenti, 53,6 milioni di italiani): un tasso più alto non significa più casi. Le vittime italiane sono ' + fmt(v('vittime di omicidio', 'italiani')) + ', quelle straniere ' + fmt(v('vittime di omicidio', 'stranieri')) + '. Tasso per le donne italiane non pubblicato nel report: non disponibile.</p>' +
      (esclusa.length ? '<p class="callout">Non inserito: ' + esclusa.map(function (r) { return ui.esc(r.voce) + ' – ' + ui.esc(r.nota_metodologica); }).join(' ') + '</p>' : '') +
      '</section>';
    ui.renderSources($('vit-src'), sel(function (r) { return r.sottosezione === 'vittime' && r.link_fonte; }).slice(0, 1));
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.data.load('sicurezza').then(function (res) {
      D = res.rows;
      var first = $('sic-cards') || $('den-totale') || $('det-stats') || $('vit-body');
      if (!D.length) { if (first) ui.empty(first, ui.emptyMsg(res)); return; }
      setIgnoto();
      if ($('sic-cards')) renderHub();
      if ($('sel-den')) {
        ui.fillSelect($('sel-den'), anni('denunce', 'persone segnalate').map(String), null);
        $('sel-den').addEventListener('change', renderDenunce);
        renderIgnoto();
        renderDenunce();
      }
      if ($('det-stats')) {
        renderDetenuti();
        ui.fillSelect($('sel-reato'), anni('detenuti', 'detenuti per reato').map(String), null);
        $('sel-reato').addEventListener('change', renderReato);
        renderReato();
      }
      if ($('vit-body')) renderVittime();
      ui.loadStatus($('load-status'), [res]);
    });
  });
})(window.App);
