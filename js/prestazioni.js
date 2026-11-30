/* prestazioni.js – schede filtrabili per prestazione */
(function (App) {
  'use strict';
  var ui = App.ui;
  var $ = function (id) { return document.getElementById(id); };

  var ANF_NOTE = 'Dal 1° marzo 2022 l’ANF per i nuclei con figli è stato assorbito dall’Assegno unico e universale (D.Lgs. 29 dicembre 2021, n. 230).';
  var ANF_LINK = 'https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.legislativo:2021-12-29;230';

  var state = { res: null, agg: null };

  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

  function filters() {
    return {
      prestazione: $('f-prestazione').value,
      natura: $('f-natura').value,
      anno: $('f-anno').value ? Number($('f-anno').value) : null,
      paese: $('f-paese').value,
      fam: $('f-fam').value
    };
  }

  function rowMatches(r, f) {
    if (f.anno != null && r.anno !== f.anno) return false;
    if (f.paese === 'extra-UE' && r.paese !== 'extra-UE') return false;
    if (f.paese === 'paesi' && r.paese === 'extra-UE') return false;
    if (f.fam && r.familiari_estero !== f.fam) return false;
    return true;
  }

  function render() {
    var rows = state.res.rows;
    var box = $('cards');
    if (!rows.length) { ui.empty(box, ui.emptyMsg(state.res)); return; }

    var f = filters();
    var prestazioni = ui.uniq(rows.map(function (r) { return r.prestazione; })).sort()
      .filter(function (p) { return !f.prestazione || p === f.prestazione; })
      .filter(function (p) {
        return !f.natura || rows.some(function (r) { return r.prestazione === p && r.natura === f.natura; });
      });

    if (!prestazioni.length) { ui.empty(box, 'Nessuna prestazione corrisponde ai filtri selezionati.'); return; }

    box.innerHTML = prestazioni.map(function (p) {
      var id = slug(p);
      return '<section class="section" aria-labelledby="h-' + id + '">' +
        '<h2 id="h-' + id + '">' + ui.esc(p) + '</h2>' +
        '<p class="section-sub" id="sub-' + id + '"></p>' +
        '<div id="chartwrap-' + id + '"><div class="chart-box"><canvas id="chart-' + id + '" role="img" aria-label="Grafico a barre: spesa annua extra-UE per ' + ui.esc(p) + '"></canvas></div></div>' +
        '<p class="chart-note" id="note-' + id + '"></p>' +
        '<div id="table-' + id + '" style="margin-top:12px"></div>' +
        '<div class="sources" id="src-' + id + '"></div>' +
        '</section>';
    }).join('');

    prestazioni.forEach(function (p) { renderCard(p, f); });
  }

  function renderCard(p, f) {
    var id = slug(p);
    var anf = App.data.isAnf(p);
    var prestRows = state.res.rows.filter(function (r) { return r.prestazione === p; });
    var nature = ui.uniq(prestRows.map(function (r) { return r.natura; }));
    $('sub-' + id).innerHTML = nature.map(function (n) {
      return '<span class="badge"><span class="swatch" style="background:' + ui.naturaColor(n) + '"></span>' + ui.esc(n) + '</span>';
    }).join(' ');

    // Grafico: tutti gli anni, righe extra-UE aggregate (senza doppi conteggi)
    var recs = state.agg.records.filter(function (r) { return r.prestazione === p && r.paese === 'extra-UE'; })
      .sort(function (a, b) { return a.anno - b.anno; });
    var noteParts = [];

    if (!recs.length) {
      ui.empty($('chartwrap-' + id), 'Nessuna riga con paese = “extra-UE” per questa prestazione.');
    } else {
      var labels = recs.map(function (r) { return String(r.anno); });
      var datasets = [ui.barDataset('Spesa annua extra-UE', recs.map(function (r) { return r.importo_euro; }), ui.naturaColor(recs[0].natura))];
      var hasFam = recs.some(function (r) { return r.fam_estero; });
      if (hasFam) {
        datasets.push(ui.barDataset('di cui con familiari residenti all’estero', recs.map(function (r) {
          return r.fam_estero ? r.fam_estero.importo_euro : null;
        }), ui.series(2)));
      }

      var markerIndex = -1;
      if (anf) {
        var first = recs.findIndex(function (r) { return r.anno >= 2022; });
        if (first > 0 || (first === 0 && recs[0].anno === 2022)) markerIndex = first;
      }

      ui.chart('chart-' + id, {
        type: 'bar',
        data: { labels: labels, datasets: datasets },
        options: {
          interaction: { mode: 'index', intersect: false },
          scales: { x: ui.catAxis(), y: ui.euroAxis() },
          plugins: {
            legend: { display: datasets.length > 1, position: 'top', align: 'start' },
            markerLine: markerIndex >= 0 ? { index: markerIndex, label: '1° marzo 2022: ANF nuclei con figli → AUU' } : {},
            tooltip: {
              filter: function (i) { return i.raw != null; },
              callbacks: {
                label: function (c) {
                  var r = recs[c.dataIndex];
                  if (c.datasetIndex === 1) {
                    return c.dataset.label + ': ' + ui.euro(c.raw) + ' (beneficiari: ' + ui.int(r.fam_estero.n_beneficiari) + ')';
                  }
                  return c.dataset.label + ': ' + ui.euro(c.raw) + ' (beneficiari: ' + ui.int(r.n_beneficiari) + ')';
                },
                footer: function (items) {
                  var r = recs[items[0].dataIndex];
                  var srcs = r.sources.slice();
                  if (r.fam_estero && srcs.indexOf(r.fam_estero) === -1) srcs.push(r.fam_estero);
                  return 'Fonte: ' + srcs.map(function (s) { return s.fonte; }).join('; ') +
                    (srcs.some(ui.isStima) ? '\n(valore stimato: vedi note)' : '');
                }
              }
            }
          }
        }
      });
      if (hasFam) noteParts.push('“di cui con familiari residenti all’estero”: righe con familiari_estero = si, già comprese nella spesa annua extra-UE.');
    }

    if (anf) noteParts.unshift(ANF_NOTE + ' <a href="' + ANF_LINK + '" target="_blank" rel="noopener">Testo</a>');
    $('note-' + id).innerHTML = noteParts.map(function (t, i) { return i === 0 && anf ? t : ui.esc(t); }).join(' ');

    // Tabella: tutte le righe che corrispondono ai filtri
    var trs = prestRows.filter(function (r) { return rowMatches(r, f); })
      .sort(function (a, b) {
        return b.anno - a.anno || (a.paese === 'extra-UE' ? -1 : b.paese === 'extra-UE' ? 1 : a.paese.localeCompare(b.paese));
      });
    ui.table($('table-' + id), [
      { label: 'Anno / paese', html: function (r) { return ui.esc(r.anno) + '<br><span class="badge">' + ui.esc(r.paese) + '</span>' + (r.familiari_estero !== 'nd' ? ' <span class="badge">familiari all’estero: ' + ui.esc(r.familiari_estero) + '</span>' : ''); } },
      { label: 'Beneficiari del gruppo', num: true, grp: 'x', text: function (r) { return ui.int(r.n_beneficiari); } },
      { label: 'Spesa per il gruppo', num: true, grp: 'x', text: function (r) { return ui.euro(r.importo_euro); } },
      { label: 'Medio annuo calcolato', num: true, text: function (r) { return ui.euro(ui.mediaAnnua(r.importo_euro, r.n_beneficiari)); } },
      { label: 'Beneficiari di tutte le cittadinanze', num: true, html: function (r) { return r.n_beneficiari_totale != null ? ui.esc(ui.int(r.n_beneficiari_totale)) : (r.paese !== 'extra-UE' ? '<small>vedi riga extra-UE</small>' : ''); } },
      { label: 'Spesa per tutte le cittadinanze (italiani compresi)', num: true, html: function (r) { return r.spesa_totale_prestazione != null ? ui.esc(ui.euro(r.spesa_totale_prestazione)) : (r.paese !== 'extra-UE' ? '<small>vedi riga extra-UE: il totale nazionale non è pubblicato per paese</small>' : ''); } },
      { label: 'Quota del gruppo sul totale', num: true, text: function (r) { return ui.pct(ui.quota(r.importo_euro, r.spesa_totale_prestazione)); } },
      { key: 'periodo_validita', label: 'Periodo' },
      { label: 'Fonte', html: function (r) { return ui.sourceHtml(r); } },
      { key: 'note', label: 'Note' }
    ], trs, { caption: 'Righe di data/spesa_inps.csv' });
    ui.renderSources($('src-' + id), trs);
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.data.load('spesa_inps').then(function (res) {
      state.res = res;
      state.agg = App.data.aggregateSpesa(res.rows);
      var rows = res.rows;
      ui.fillSelect($('f-prestazione'), ui.uniq(rows.map(function (r) { return r.prestazione; })).sort(), 'Tutte');
      ui.fillSelect($('f-natura'), ['previdenziale', 'assistenziale'], 'Tutte');
      ui.fillSelect($('f-anno'), ui.uniq(rows.map(function (r) { return r.anno; })).sort(function (a, b) { return b - a; }).map(String), 'Tutti');
      var hash = decodeURIComponent((location.hash || '').slice(1));
      if (hash) {
        var match = Array.prototype.find.call($('f-prestazione').options, function (o) { return slug(o.value) === slug(hash); });
        if (match) $('f-prestazione').value = match.value;
      }
      ui.loadStatus($('load-status'), [res]);
      render();
      ['f-prestazione', 'f-natura', 'f-anno', 'f-paese', 'f-fam'].forEach(function (fid) { $(fid).addEventListener('change', render); });
      ui.onThemeChange(render);
    });
  });
})(window.App);
