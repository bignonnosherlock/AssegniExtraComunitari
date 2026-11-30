/* home.js – pagina Home */
(function (App) {
  'use strict';
  var ui = App.ui;
  var $ = function (id) { return document.getElementById(id); };

  var state = { spesa: null, entrate: null, agg: null };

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
    Promise.all([App.data.load('spesa_inps'), App.data.load('entrate')]).then(function (res) {
      state.spesa = res[0];
      state.entrate = res[1];
      state.agg = App.data.aggregateSpesa(state.spesa.rows);
      if (state.agg.duplicates.length) {
        var p = document.createElement('p');
        p.className = 'callout';
        p.textContent = state.agg.duplicates.length + ' righe di spesa_inps.csv hanno la stessa chiave (anno, prestazione, paese, familiari_estero) di un’altra riga: nei totali è usata la prima; tutte sono elencate nella pagina Prestazioni.';
        $('anno-body').parentNode.insertBefore(p, $('anno-body'));
      }
      var anniE = ui.uniq(state.entrate.rows.map(function (r) { return r.anno; })).sort(byNum).reverse();
      ui.fillSelect($('sel-anno-entrate'), anniE.map(String), 'Tutti gli anni');

      renderAll();
      ui.loadStatus($('load-status'), res);

      $('sel-anno').addEventListener('change', renderYearDependent);
      $('sel-prest-paese').addEventListener('change', function () { renderPaese(Number($('sel-anno').value)); });
      $('sel-anno-entrate').addEventListener('change', renderEntrate);
      ui.onThemeChange(renderAll);
    });
  });
})(window.App);
