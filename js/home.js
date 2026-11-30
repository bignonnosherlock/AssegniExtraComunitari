/* home.js – pagina Home */
(function (App) {
  'use strict';
  var ui = App.ui;
  var $ = function (id) { return document.getElementById(id); };

  var state = { spesa: null, entrate: null, agg: null, srv: null, ref: null, years: {} };

  function byNum(a, b) { return a - b; }

  /* ---------- 1. Spesa per anno, di cui previdenziale / assistenziale ---------- */
  function renderAnno() {
    var recs = state.agg.records.filter(function (r) { return r.paese === 'extra-UE' && r.importo_euro != null; });
    if (!recs.length) { ui.empty($('anno-body'), 'Nessuna riga pubblicabile con paese = “extra-UE” e importo valorizzato.'); return; }

    var anni = ui.uniq(recs.map(function (r) { return r.anno; })).sort(byNum);
    var rowsByYear = anni.map(function (a) {
      var rs = recs.filter(function (r) { return r.anno === a; });
      var prev = rs.filter(function (r) { return r.natura === 'previdenziale'; });
      var ass = rs.filter(function (r) { return r.natura === 'assistenziale'; });
      var sum = function (list) { return list.length ? list.reduce(function (s, r) { return s + r.importo_euro; }, 0) : null; };
      return {
        anno: a,
        prev: sum(prev),
        ass: sum(ass),
        prestPrev: prev.map(function (r) { return r.prestazione; }).join(', '),
        prestAss: ass.map(function (r) { return r.prestazione; }).join(', ')
      };
    });

    ui.chart('chart-anno', {
      type: 'bar',
      data: {
        labels: anni.map(String),
        datasets: [
          ui.barDataset('Previdenziale', rowsByYear.map(function (r) { return r.prev; }), ui.naturaColor('previdenziale'),
            { stack: 's', borderColor: ui.cssVar('--surface'), borderWidth: { top: 2 } }),
          ui.barDataset('Assistenziale', rowsByYear.map(function (r) { return r.ass; }), ui.naturaColor('assistenziale'),
            { stack: 's', borderColor: ui.cssVar('--surface'), borderWidth: { top: 2 } })
        ]
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        scales: { x: Object.assign(ui.catAxis(), { stacked: true }), y: Object.assign(ui.euroAxis(), { stacked: true }) },
        plugins: {
          legend: { position: 'top', align: 'start' },
          tooltip: {
            callbacks: {
              label: function (c) { return c.dataset.label + ': ' + ui.euro(c.raw); },
              footer: function (items) {
                var r = rowsByYear[items[0].dataIndex];
                return 'Totale (di cui previdenziale / assistenziale): ' + ui.euro((r.prev || 0) + (r.ass || 0)) +
                  '\n(' + ui.euro(r.prev) + ' / ' + ui.euro(r.ass) + ')';
              }
            }
          }
        }
      }
    });

    ui.table($('table-anno'), [
      { key: 'anno', label: 'Anno' },
      { label: 'Previdenziale', num: true, text: function (r) { return ui.euro(r.prev); } },
      { label: 'Assistenziale', num: true, text: function (r) { return ui.euro(r.ass); } },
      { label: 'Totale, di cui previdenziale / assistenziale', num: true, text: function (r) {
        return ui.euro((r.prev || 0) + (r.ass || 0)) + ' (' + ui.euro(r.prev) + ' / ' + ui.euro(r.ass) + ')';
      } },
      { label: 'Prestazioni incluse: previdenziali', text: function (r) { return r.prestPrev || '—'; } },
      { label: 'Prestazioni incluse: assistenziali', text: function (r) { return r.prestAss || '—'; } }
    ], rowsByYear);

    ui.renderSources($('src-anno'), flatSources(recs));
  }

  function flatSources(recs) {
    var out = [];
    recs.forEach(function (r) { out = out.concat(r.sources); });
    return out;
  }

  /* ---------- 2. Spesa per prestazione (anno selezionato) ---------- */
  function renderPrest(anno) {
    var recs = state.agg.records.filter(function (r) { return r.paese === 'extra-UE' && r.anno === anno; })
      .sort(function (a, b) { return (b.importo_euro || 0) - (a.importo_euro || 0); });
    if (!recs.length) {
      ui.empty($('prest-body'), 'Nessuna riga “extra-UE” per l’anno selezionato.');
      ui.empty($('ind-body'), 'Nessuna riga “extra-UE” per l’anno selezionato.');
      return;
    }
    if (!$('chart-prest')) $('prest-body').innerHTML = prestBodyHtml;

    $('box-prest').style.height = Math.max(220, recs.length * 40 + 80) + 'px';
    var labels = recs.map(function (r) { return r.prestazione; });
    function dataFor(natura) { return recs.map(function (r) { return r.natura === natura ? r.importo_euro : null; }); }

    ui.chart('chart-prest', {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          ui.barDataset('Previdenziale', dataFor('previdenziale'), ui.naturaColor('previdenziale'), { stack: 's' }),
          ui.barDataset('Assistenziale', dataFor('assistenziale'), ui.naturaColor('assistenziale'), { stack: 's' })
        ]
      },
      options: {
        indexAxis: 'y',
        scales: {
          x: Object.assign(ui.euroAxis(), { stacked: true }),
          y: Object.assign(ui.catAxis(), { stacked: true })
        },
        plugins: {
          legend: { position: 'top', align: 'start' },
          tooltip: {
            filter: function (i) { return i.raw != null; },
            callbacks: {
              label: function (c) { return c.dataset.label + ': ' + ui.euro(c.raw); },
              footer: function (items) {
                var r = recs[items[0].dataIndex];
                return 'Fonte: ' + r.sources.map(function (s) { return s.fonte; }).join('; ') +
                  (r.sources.some(ui.isStima) ? '\n(valore stimato: vedi note)' : '');
              }
            }
          }
        }
      }
    });

    ui.table($('table-prest'), [
      { key: 'prestazione', label: 'Prestazione' },
      { key: 'natura', label: 'Natura' },
      { label: 'Beneficiari', num: true, text: function (r) { return ui.int(r.n_beneficiari); } },
      { label: 'Importo annuo', num: true, text: function (r) { return ui.euro(r.importo_euro); } },
      { label: 'Medio annuo calcolato', num: true, text: function (r) { return ui.euro(ui.mediaAnnua(r.importo_euro, r.n_beneficiari)); } },
      { label: 'Quota % su spesa totale', num: true, text: function (r) { return ui.pct(ui.quota(r.importo_euro, r.spesa_totale_prestazione)); } },
      { label: 'Fonte', html: function (r) { return r.sources.map(function (s) { return ui.sourceHtml(s); }).join('<br>'); } }
    ], recs);

    ui.renderSources($('src-prest'), flatSources(recs));
    renderIndicatori(recs);
  }

  /* ---------- 3. Indicatori sintetici ---------- */
  function renderIndicatori(recs) {
    var box = $('ind-body');
    if (!recs.length) { ui.empty(box); return; }
    box.innerHTML = recs.map(function (r) {
      var fam = r.fam_estero;
      var famHtml = fam ? (
        '<dt>di cui con familiari residenti all’estero: beneficiari</dt><dd>' + ui.int(fam.n_beneficiari) + '</dd>' +
        '<dt>di cui con familiari residenti all’estero: importo</dt><dd>' + ui.euro(fam.importo_euro) + '</dd>'
      ) : '';
      return '<article class="tile">' +
        '<h3>' + ui.esc(r.prestazione) + '</h3>' +
        '<span class="badge"><span class="swatch" style="background:' + ui.naturaColor(r.natura) + '"></span>' + ui.esc(r.natura) + '</span> ' +
        '<span class="badge">' + ui.esc(r.anno) + '</span>' +
        (r.sources.some(ui.isStima) ? ' ' + ui.STIMA_BADGE : '') +
        '<dl>' +
        '<dt>Beneficiari extracomunitari</dt><dd>' + ui.int(r.n_beneficiari) + '</dd>' +
        '<dt>Importo annuo</dt><dd>' + ui.euro(r.importo_euro) + '</dd>' +
        '<dt>Importo medio annuo calcolato</dt><dd>' + ui.euro(ui.mediaAnnua(r.importo_euro, r.n_beneficiari)) + '</dd>' +
        '<dt>Quota % sulla spesa totale della prestazione</dt><dd>' + ui.pct(ui.quota(r.importo_euro, r.spesa_totale_prestazione)) + '</dd>' +
        famHtml +
        '</dl>' +
        '<p class="tile-source">Fonte: ' + r.sources.map(function (s) { return ui.sourceHtml(s); }).join('; ') +
        (fam ? '; ' + ui.sourceHtml(fam) : '') + '</p>' +
        '</article>';
    }).join('');
  }

  /* ---------- 4. Ripartizione per paese ---------- */
  function renderPaese(anno) {
    var all = state.agg.records.filter(function (r) { return r.paese !== 'extra-UE' && r.anno === anno; });
    var sel = $('sel-prest-paese');
    var prestazioni = ui.uniq(all.map(function (r) { return r.prestazione; })).sort();
    ui.fillSelect(sel, prestazioni, null);
    if (!prestazioni.length) {
      sel.disabled = true;
      ui.empty($('paese-body'), 'Nessuna riga per singolo paese nell’anno selezionato.');
      return;
    }
    sel.disabled = false;
    if (!$('chart-paese')) restorePaeseBody();
    var recs = all.filter(function (r) { return r.prestazione === sel.value && r.importo_euro != null; })
      .sort(function (a, b) { return b.importo_euro - a.importo_euro; });

    $('box-paese').style.height = Math.max(220, recs.length * 32 + 80) + 'px';
    var natura = recs.length ? recs[0].natura : 'previdenziale';
    ui.chart('chart-paese', {
      type: 'bar',
      data: {
        labels: recs.map(function (r) { return r.paese; }),
        datasets: [ui.barDataset(sel.value + ' (' + anno + ')', recs.map(function (r) { return r.importo_euro; }), ui.naturaColor(natura))]
      },
      options: {
        indexAxis: 'y',
        scales: { x: ui.euroAxis(), y: ui.catAxis() },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (c) {
                var r = recs[c.dataIndex];
                return [ui.euro(r.importo_euro), 'Beneficiari: ' + ui.int(r.n_beneficiari)];
              },
              footer: function (items) {
                var rr = recs[items[0].dataIndex];
                return 'Fonte: ' + rr.sources.map(function (s) { return s.fonte; }).join('; ') + (rr.sources.some(ui.isStima) ? '\n(valore stimato: vedi note)' : '');
              }
            }
          }
        }
      }
    });

    ui.table($('table-paese'), [
      { key: 'paese', label: 'Paese' },
      { label: 'Beneficiari', num: true, text: function (r) { return ui.int(r.n_beneficiari); } },
      { label: 'Importo annuo', num: true, text: function (r) { return ui.euro(r.importo_euro); } },
      { label: 'Medio annuo calcolato', num: true, text: function (r) { return ui.euro(ui.mediaAnnua(r.importo_euro, r.n_beneficiari)); } },
      { label: 'Fonte', html: function (r) { return r.sources.map(function (s) { return ui.sourceHtml(s); }).join('<br>'); } }
    ], recs);
    ui.renderSources($('src-paese'), flatSources(recs));
  }

  var paeseBodyHtml = null;
  var prestBodyHtml = null;
  function restorePaeseBody() { $('paese-body').innerHTML = paeseBodyHtml; }

  /* ---------- 5. Entrate ---------- */
  function renderEntrate() {
    var rows = state.entrate.rows;
    if (!rows.length) { ui.empty($('entrate-body'), ui.emptyMsg(state.entrate)); $('sel-anno-entrate').disabled = true; return; }
    var sel = $('sel-anno-entrate');
    var anno = sel.value ? Number(sel.value) : null;
    var rs = rows.filter(function (r) { return anno == null || r.anno === anno; })
      .sort(function (a, b) { return a.anno - b.anno || a.voce.localeCompare(b.voce) || a.ente_o_autore_stima.localeCompare(b.ente_o_autore_stima); });

    var labels = ui.uniq(rs.map(function (r) { return r.anno + ' · ' + r.voce; }));
    var autori = ui.uniq(rs.map(function (r) { return r.ente_o_autore_stima; }));
    var note = $('note-entrate');
    var canvas = $('chart-entrate');

    if (autori.length > 8) {
      ui.chart('chart-entrate', { type: 'bar', data: { labels: [], datasets: [] } });
      canvas.parentNode.style.display = 'none';
      note.textContent = 'Grafico non mostrato: più di 8 autori di stima nella selezione. Tutte le stime sono nella tabella.';
    } else {
      canvas.parentNode.style.display = '';
      note.textContent = 'Ogni colore corrisponde a un ente o autore di stima. Le stime di autori diversi non sono sommabili tra loro.';
      ui.chart('chart-entrate', {
        type: 'bar',
        data: {
          labels: labels,
          datasets: autori.map(function (a, i) {
            return ui.barDataset(a, labels.map(function (l) {
              var r = rs.find(function (x) { return x.anno + ' · ' + x.voce === l && x.ente_o_autore_stima === a; });
              return r ? r.importo_euro : null;
            }), ui.series(i));
          })
        },
        options: {
          scales: { x: ui.catAxis(), y: ui.euroAxis() },
          plugins: {
            legend: { position: 'top', align: 'start' },
            tooltip: {
              filter: function (i) { return i.raw != null; },
              callbacks: {
                label: function (c) { return c.dataset.label + ': ' + ui.euro(c.raw); },
                afterLabel: function (c) {
                  var r = rs.find(function (x) { return x.anno + ' · ' + x.voce === labels[c.dataIndex] && x.ente_o_autore_stima === c.dataset.label; });
                  return r ? 'Fonte: ' + r.fonte : '';
                }
              }
            }
          }
        }
      });
    }

    ui.table($('table-entrate'), [
      { key: 'anno', label: 'Anno' },
      { key: 'voce', label: 'Voce' },
      { key: 'ente_o_autore_stima', label: 'Ente o autore della stima' },
      { label: 'Importo', num: true, text: function (r) { return ui.euro(r.importo_euro); } },
      { key: 'metodologia', label: 'Metodologia' },
      { label: 'Fonte', html: function (r) { return ui.sourceHtml(r); } }
    ], rs, { caption: 'Stime affiancate per anno e voce' });
    ui.renderSources($('src-entrate'), rs);
  }


  /* ==========================================================
     CONFRONTO SPESA / ENTRATE (solo cittadini extracomunitari)
     ========================================================== */
  var VOCI = [
    { k: 'previdenziale', label: 'Prestazioni previdenziali (INPS)', color: '--series-1' },
    { k: 'assistenziale', label: 'Prestazioni assistenziali (INPS)', color: '--series-2' },
    { k: 'Sanità', label: 'Sanità', color: '--series-3' },
    { k: 'Istruzione (scuola)', label: 'Istruzione (scuola)', color: '--series-4' },
    { k: 'Accoglienza e prima assistenza', label: 'Accoglienza', color: '--series-5' }
  ];
  var ENT = [
    { k: 'contributi', label: 'Contributi previdenziali', color: '--series-6', match: /^contributi previdenziali \(extra-UE/ },
    { k: 'irpef', label: 'IRPEF', color: '--series-7', match: /^IRPEF \(extra-UE/ }
  ];

  function ref(ind, anno) {
    var r = state.ref.rows.find(function (x) { return x.indicatore === ind && x.anno === anno; });
    return r ? r : null;
  }

  function buildYears() {
    var by = {};
    function get(y) { return by[y] || (by[y] = { anno: y, spesa: {}, tot: {}, ent: {}, src: [] }); }
    state.agg.records.forEach(function (r) {
      if (r.paese !== 'extra-UE' || r.importo_euro == null) return;
      var o = get(r.anno);
      o.spesa[r.natura] = (o.spesa[r.natura] || 0) + r.importo_euro;
      if (r.spesa_totale_prestazione != null) o.tot[r.natura] = (o.tot[r.natura] || 0) + r.spesa_totale_prestazione;
      else o.tot['_mancante_' + r.natura] = true;
      o.src = o.src.concat(r.sources);
    });
    state.srv.rows.forEach(function (r) {
      var o = get(r.anno);
      o.spesa[r.voce] = (o.spesa[r.voce] || 0) + r.importo_euro;
      if (r.spesa_totale_voce != null) o.tot[r.voce] = (o.tot[r.voce] || 0) + r.spesa_totale_voce;
      o.src.push(r);
    });
    state.entrate.rows.forEach(function (r) {
      ENT.forEach(function (e) {
        if (e.match.test(r.voce)) { var o = get(r.anno); o.ent[e.k] = (o.ent[e.k] || 0) + r.importo_euro; o.src.push(r); }
      });
    });
    Object.keys(by).forEach(function (y) {
      var o = by[y];
      o.spesaTot = VOCI.reduce(function (s, v) { return s + (o.spesa[v.k] || 0); }, 0);
      o.entTot = ENT.reduce(function (s, e) { return s + (o.ent[e.k] || 0); }, 0);
      o.completa = VOCI.every(function (v) { return o.spesa[v.k] != null; }) && ENT.every(function (e) { return o.ent[e.k] != null; });
      o.mancanti = VOCI.filter(function (v) { return o.spesa[v.k] == null; }).map(function (v) { return v.label; })
        .concat(ENT.filter(function (e) { return o.ent[e.k] == null; }).map(function (e) { return e.label + ' (entrate)'; }));
      var px = ref('residenti extra-UE', +y), pt = ref('popolazione residente totale', +y);
      o.popX = px ? px.valore : null; o.popT = pt ? pt.valore : null;
    });
    state.years = by;
  }

  function mld(v) { return v == null ? 'n.d.' : (v / 1e9).toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' mld €'; }

  function renderHero() {
    var y = Number($('sel-anno-hero').value);
    var o = state.years[y];
    if (!o) return;
    ui.countUp($('kpi-tot'), o.spesaTot, mld);
    var servizi = (o.spesa['Sanità'] || 0) + (o.spesa['Istruzione (scuola)'] || 0) + (o.spesa['Accoglienza e prima assistenza'] || 0);
    $('kpi-tot-label').textContent = 'Spesa pubblica stimata per cittadini extracomunitari nel ' + y;
    $('kpi-tot-sub').textContent = 'di cui previdenziale ' + mld(o.spesa.previdenziale || 0) + ' / assistenziale ' + mld(o.spesa.assistenziale || 0) +
      ' / sanità, istruzione e accoglienza ' + mld(servizi);
    ui.countUp($('kpi-day'), o.spesaTot / 365, function (v) { return (v / 1e6).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' mln €'; });
    if (o.popX) {
      ui.countUp($('kpi-pc'), o.spesaTot / o.popX, function (v) { return ui.euro(v); });
      $('kpi-pc-sub').textContent = ui.int(o.popX) + ' residenti extracomunitari (Istat, 1° gennaio ' + y + ')';
    } else { $('kpi-pc').textContent = 'n.d.'; $('kpi-pc-sub').textContent = 'residenti per cittadinanza non disponibili per l’anno'; }
    ui.countUp($('kpi-ent'), o.entTot || null, mld);
    $('kpi-ent-sub').textContent = 'di cui contributi ' + mld(o.ent.contributi) + ' / IRPEF ' + mld(o.ent.irpef);
    var saldo = o.entTot - o.spesaTot;
    $('kpi-saldo').textContent = (saldo >= 0 ? '+' : '−') + mld(Math.abs(saldo));
    $('kpi-saldo-sub').textContent = saldo >= 0 ? 'le entrate stimate superano la spesa stimata' : 'la spesa stimata supera le entrate stimate';
    $('kpi-note').innerHTML = (o.completa ? '' : '<strong>Anno con voci mancanti:</strong> ' + ui.esc(o.mancanti.join(', ')) + '. ') +
      'Valori in gran parte stimati (' + ui.STIMA_BADGE + '): metodi nelle note dei CSV e in <a href="metodologia.html#stime">Metodologia</a>.';
    renderPC(y);
  }

  function renderConf() {
    var all = Object.keys(state.years).map(Number).filter(function (y) { return state.years[y].spesaTot > 0; }).sort(function (a, b) { return a - b; });
    var years = all.filter(function (y) { return state.years[y].completa; });
    var esclusi = all.filter(function (y) { return !state.years[y].completa; });
    var labels = years.map(String);
    var ds = VOCI.map(function (v) {
      return ui.barDataset(v.label, years.map(function (y) { var x = state.years[y].spesa[v.k]; return x == null ? null : x; }), ui.cssVar(v.color), { stack: 'spesa' });
    }).concat(ENT.map(function (e) {
      return ui.barDataset(e.label + ' (entrate)', years.map(function (y) { var x = state.years[y].ent[e.k]; return x == null ? null : x; }), ui.cssVar(e.color), { stack: 'entrate' });
    }));
    ui.chart('chart-conf', {
      type: 'bar',
      data: { labels: labels, datasets: ds },
      options: {
        interaction: { mode: 'index', intersect: false },
        scales: { x: Object.assign(ui.catAxis(), { stacked: true }), y: Object.assign(ui.euroAxis(), { stacked: true }) },
        plugins: {
          legend: { position: 'top', align: 'start' },
          tooltip: {
            filter: function (i) { return i.raw != null; },
            callbacks: {
              label: function (c) { return c.dataset.label + ': ' + mld(c.raw); },
              footer: function (items) {
                var o = state.years[years[items[0].dataIndex]];
                return 'Spesa totale: ' + mld(o.spesaTot) + '\nEntrate totali: ' + mld(o.entTot) + '\nEntrate meno spesa: ' + mld(o.entTot - o.spesaTot);
              }
            }
          }
        }
      }
    });
    $('note-conf').innerHTML = (esclusi.length ? 'Esclusi dal confronto gli anni con voci mancanti: ' + esclusi.map(function (y) { return y + ' (' + ui.esc(state.years[y].mancanti.join(', ')) + ')'; }).join('; ') + '. ' : '') +
      'Somma spesa = di cui previdenziale / assistenziale / sanità, istruzione e accoglienza, mostrate separatamente nelle barre.';
    ui.table($('table-conf'), [
      { key: 'anno', label: 'Anno' },
      { label: 'Previdenziale', num: true, text: function (o) { return mld(o.spesa.previdenziale); } },
      { label: 'Assistenziale', num: true, text: function (o) { return mld(o.spesa.assistenziale); } },
      { label: 'Sanità', num: true, text: function (o) { return mld(o.spesa['Sanità']); } },
      { label: 'Istruzione', num: true, text: function (o) { return mld(o.spesa['Istruzione (scuola)']); } },
      { label: 'Accoglienza', num: true, text: function (o) { return mld(o.spesa['Accoglienza e prima assistenza']); } },
      { label: 'Spesa totale', num: true, text: function (o) { return mld(o.spesaTot); } },
      { label: 'Contributi', num: true, text: function (o) { return mld(o.ent.contributi); } },
      { label: 'IRPEF', num: true, text: function (o) { return mld(o.ent.irpef); } },
      { label: 'Entrate meno spesa', num: true, text: function (o) { return o.entTot ? mld(o.entTot - o.spesaTot) : 'n.d.'; } }
    ], years.map(function (y) { return state.years[y]; }));
    var src = [];
    years.forEach(function (y) { src = src.concat(state.years[y].src); });
    ui.renderSources($('src-conf'), src);
  }

  function renderPC(y) {
    var o = state.years[y];
    var box = $('table-pc');
    if (!o || !o.popX || !o.popT) { ui.empty(box, 'Residenti per cittadinanza (Istat) non disponibili per il ' + y + '. Dati pro capite disponibili dal 2019.'); $('note-pc').textContent = ''; return; }
    var popR = o.popT - o.popX;
    var rows = [];
    function add(label, ex, tot, kind, nota) {
      var exPc = ex == null ? null : ex / o.popX;
      var rPc = (tot == null || ex == null) ? null : (tot - ex) / popR;
      rows.push({ label: label, ex: exPc, rest: rPc, kind: kind, nota: nota || '' });
    }
    // prestazioni INPS, per voce
    state.agg.records.filter(function (r) { return r.anno === y && r.paese === 'extra-UE' && r.importo_euro != null; })
      .sort(function (a, b) { return b.importo_euro - a.importo_euro; })
      .forEach(function (r) { add(r.prestazione, r.importo_euro, r.spesa_totale_prestazione, 'spesa', r.natura); });
    state.srv.rows.filter(function (r) { return r.anno === y; }).forEach(function (r) {
      var nota = /Accoglienza/.test(r.voce) ? 'spesa interamente riferita a migranti' : 'stimata in proporzione ai residenti';
      add(r.voce, r.importo_euro, /Accoglienza/.test(r.voce) ? r.importo_euro : r.spesa_totale_voce, 'spesa', nota);
    });
    var totEx = 0, totAll = 0, ok = true;
    rows.forEach(function (r) { totEx += r.ex * o.popX; if (r.rest == null) ok = false; else totAll += r.rest * popR + r.ex * o.popX; });
    rows.push({ label: 'Totale spesa considerata', ex: totEx / o.popX, rest: ok ? (totAll - totEx) / popR : null, kind: 'tot' });
    var ct = ref('entrate contributive INPS totali', y), it = ref('gettito IRPEF totale', y);
    if (o.ent.contributi != null) rows.push({ label: 'Contributi previdenziali versati', ex: o.ent.contributi / o.popX, rest: ct ? (ct.valore - o.ent.contributi) / popR : null, kind: 'entrate' });
    if (o.ent.irpef != null) rows.push({ label: 'IRPEF versata', ex: o.ent.irpef / o.popX, rest: it ? (it.valore - o.ent.irpef) / popR : null, kind: 'entrate' });
    ui.table(box, [
      { label: 'Voce', html: function (r) { return (r.kind === 'tot' ? '<strong>' : '') + ui.esc(r.label) + (r.kind === 'tot' ? '</strong>' : '') + (r.kind === 'entrate' ? ' <span class="badge">entrata</span>' : '') + (r.nota ? ' <span class="badge">' + ui.esc(r.nota) + '</span>' : ''); } },
      { label: 'Per residente extracomunitario', num: true, text: function (r) { return ui.euro(r.ex); } },
      { label: 'Per residente del resto della popolazione', num: true, text: function (r) { return ui.euro(r.rest); } },
      { label: 'Rapporto', num: true, html: function (r) {
        if (r.ex == null || r.rest == null || r.rest === 0) return 'n.d.';
        var k = r.ex / r.rest;
        var cls = Math.abs(k - 1) < 0.01 ? '' : ((r.kind === 'entrate' ? k < 1 : k > 1) ? 'up' : 'down');
        return '<span class="ratio ' + cls + '">× ' + k.toLocaleString('it-IT', { maximumFractionDigits: 2 }) + '</span>';
      } }
    ], rows, { caption: 'Anno ' + y + ' – residenti extracomunitari: ' + ui.int(o.popX) + '; resto della popolazione: ' + ui.int(popR) });
    $('note-pc').innerHTML = 'Rapporto = euro per residente extracomunitario / euro per residente del resto della popolazione (× 2 = il doppio). In rosso: spesa pro capite più alta o entrata pro capite più bassa per i residenti extracomunitari; in verde il contrario. Sanità e istruzione sono stimate in proporzione ai residenti: il loro rapporto è 1 per costruzione. Pensioni e prestazioni del resto della popolazione includono quelle di cittadini italiani e UE residenti. Valori stimati ' + ui.STIMA_BADGE + '.';
  }

  /* ---------- Avvio ---------- */
  function renderYearDependent() {
    var anno = Number($('sel-anno').value);
    if (!anno) return;
    renderPrest(anno);
    renderPaese(anno);
  }

  function renderAll() {
    var recs = state.agg.records;
    if (!state.spesa.rows.length) {
      var msg = ui.emptyMsg(state.spesa);
      ['anno-body', 'prest-body', 'ind-body', 'paese-body'].forEach(function (id) { ui.empty($(id), msg); });
      $('sel-anno').disabled = true;
      $('sel-prest-paese').disabled = true;
    } else {
      renderAnno();
      var anni = ui.uniq(recs.map(function (r) { return r.anno; })).sort(byNum).reverse();
      if (!$('sel-anno').options.length) ui.fillSelect($('sel-anno'), anni.map(String), null);
      renderYearDependent();
    }
    renderEntrate();
  }

  document.addEventListener('DOMContentLoaded', function () {
    paeseBodyHtml = $('paese-body').innerHTML;
    prestBodyHtml = $('prest-body').innerHTML;
    Promise.all([App.data.load('spesa_inps'), App.data.load('entrate'), App.data.load('spesa_servizi'), App.data.load('riferimenti')]).then(function (res) {
      state.spesa = res[0];
      state.entrate = res[1];
      state.srv = res[2];
      state.ref = res[3];
      state.agg = App.data.aggregateSpesa(state.spesa.rows);
      if (state.agg.duplicates.length) {
        var p = document.createElement('p');
        p.className = 'callout';
        p.textContent = state.agg.duplicates.length + ' righe di spesa_inps.csv hanno la stessa chiave (anno, prestazione, paese, familiari_estero) di un’altra riga: nei totali è usata la prima; tutte sono elencate nella pagina Prestazioni.';
        $('anno-body').parentNode.insertBefore(p, $('anno-body'));
      }
      var anniE = ui.uniq(state.entrate.rows.map(function (r) { return r.anno; })).sort(byNum).reverse();
      ui.fillSelect($('sel-anno-entrate'), anniE.map(String), 'Tutti gli anni');

      state.agg0 = true;
      buildYears();
      var hy = Object.keys(state.years).map(Number).filter(function (y) { return state.years[y].spesaTot > 0; }).sort(function (a, b) { return b - a; });
      ui.fillSelect($('sel-anno-hero'), hy.map(String), null);
      var def = hy.find(function (y) { return state.years[y].completa; });
      if (def) $('sel-anno-hero').value = String(def);
      renderHero();
      renderConf();
      $('sel-anno-hero').addEventListener('change', renderHero);
      renderAll();
      ui.loadStatus($('load-status'), res);

      $('sel-anno').addEventListener('change', renderYearDependent);
      $('sel-prest-paese').addEventListener('change', function () { renderPaese(Number($('sel-anno').value)); });
      $('sel-anno-entrate').addEventListener('change', renderEntrate);
      ui.onThemeChange(function () { renderConf(); renderAll(); });
    });
  });
})(window.App);
