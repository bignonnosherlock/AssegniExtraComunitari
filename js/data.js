/* ==========================================================
   data.js – caricamento e validazione dei CSV in /data
   - Esclude le righe con esempio=true
   - Esclude le righe con fonte vuota o uguale a "DA COMPILARE"
   - Esclude le righe con valori non ammessi (natura, grado, esito…)
   - Riporta ogni esclusione in console (console.warn + console.table)
   ========================================================== */
window.App = window.App || {};

(function (App) {
  'use strict';

  var PLACEHOLDER_SOURCE = 'DA COMPILARE';

  // Schema di ciascun CSV.
  // fonteField: colonna usata per il controllo "fonte vuota / DA COMPILARE".
  // required:   colonne che devono essere valorizzate.
  // numeric:    colonne numeriche (vuoto = dato non disponibile).
  // enums:      valori ammessi (confronto senza distinzione maiuscole/minuscole).
  // Tipo di dato (colonna tipo_dato): valori ammessi.
  var TIPI = ['dato contabile', 'dato statistico', 'stima'];

  var SCHEMAS = {
    spesa_inps: {
      file: 'data/spesa_inps.csv',
      columns: ['anno', 'prestazione', 'natura', 'paese', 'familiari_estero', 'n_beneficiari', 'n_beneficiari_totale',
        'importo_euro', 'spesa_totale_prestazione', 'periodo_validita', 'fonte', 'link_fonte',
        'note', 'tipo_dato', 'esempio'],
      fonteField: 'fonte',
      required: ['anno', 'prestazione', 'natura', 'paese'],
      numeric: ['anno', 'n_beneficiari', 'n_beneficiari_totale', 'importo_euro', 'spesa_totale_prestazione'],
      enums: {
        natura: ['previdenziale', 'assistenziale'],
        familiari_estero: ['si', 'no', 'nd']
      },
      defaults: { familiari_estero: 'nd' }
    },
    sentenze: {
      file: 'data/sentenze.csv',
      columns: ['tribunale', 'anno', 'grado', 'esito', 'prestazione_interessata', 'paese_familiari',
        'n_familiari', 'importo_se_indicato', 'estremi', 'cambio_orientamento', 'link_fonte',
        'note', 'esempio'],
      fonteField: 'link_fonte',
      required: ['tribunale', 'anno', 'grado', 'esito', 'prestazione_interessata'],
      numeric: ['anno', 'n_familiari', 'importo_se_indicato'],
      enums: {
        grado: ['merito', 'appello', 'cassazione', 'corte_costituzionale', 'cgue'],
        esito: ['accolto', 'respinto', 'parziale'],
        cambio_orientamento: ['true', 'false']
      },
      defaults: { cambio_orientamento: 'false' }
    },
    entrate: {
      file: 'data/entrate.csv',
      columns: ['anno', 'voce', 'importo_euro', 'ente_o_autore_stima', 'metodologia', 'fonte',
        'link_fonte', 'tipo_dato', 'esempio'],
      fonteField: 'fonte',
      required: ['anno', 'voce', 'importo_euro', 'ente_o_autore_stima'],
      numeric: ['anno', 'importo_euro'],
      enums: {}
    },
    accoglienza: {
      file: 'data/accoglienza.csv',
      columns: ['anno', 'voce', 'sistema', 'unita', 'valore', 'ente_fonte', 'fonte', 'link_fonte',
        'note', 'tipo_dato', 'esempio'],
      fonteField: 'fonte',
      required: ['anno', 'voce', 'unita', 'valore'],
      numeric: ['anno', 'valore'],
      enums: {}
    },
    spesa_servizi: {
      file: 'data/spesa_servizi.csv',
      columns: ['anno', 'voce', 'importo_euro', 'spesa_totale_voce', 'fonte', 'link_fonte', 'note', 'tipo_dato', 'esempio'],
      fonteField: 'fonte',
      required: ['anno', 'voce', 'importo_euro'],
      numeric: ['anno', 'importo_euro', 'spesa_totale_voce'],
      enums: {}
    },
    riferimenti: {
      file: 'data/riferimenti.csv',
      columns: ['anno', 'indicatore', 'valore', 'fonte', 'link_fonte', 'note', 'tipo_dato', 'esempio'],
      fonteField: 'fonte',
      required: ['anno', 'indicatore', 'valore'],
      numeric: ['anno', 'valore'],
      enums: {}
    },
    sicurezza: {
      file: 'data/sicurezza.csv',
      columns: ['sezione', 'sottosezione', 'voce', 'cittadinanza', 'anno', 'valore', 'unita', 'denominatore',
        'valore_pro_capite', 'tipo_dato', 'perimetro', 'fonte', 'link_fonte', 'nota_metodologica'],
      fonteField: 'fonte',
      required: ['sottosezione', 'voce', 'cittadinanza', 'anno', 'tipo_dato'],
      numeric: ['anno', 'valore', 'denominatore', 'valore_pro_capite'],
      enums: { tipo_dato: TIPI }
    },
    beneficiari: {
      file: 'data/beneficiari.csv',
      columns: ['sezione', 'sottosezione', 'voce', 'cittadinanza', 'anno', 'valore', 'unita', 'denominatore',
        'valore_pro_capite', 'tipo_dato', 'perimetro', 'fonte', 'link_fonte', 'nota_metodologica'],
      fonteField: 'fonte',
      required: ['sottosezione', 'voce', 'cittadinanza', 'anno', 'tipo_dato'],
      numeric: ['anno', 'valore', 'denominatore', 'valore_pro_capite'],
      enums: { tipo_dato: TIPI }
    },
    normativa: {
      file: 'data/normativa.csv',
      columns: ['tipo', 'autorita', 'estremi', 'data', 'oggetto', 'esito', 'prestazione_interessata',
        'link_fonte', 'esempio'],
      fonteField: 'link_fonte',
      required: ['tipo', 'autorita', 'estremi'],
      numeric: [],
      enums: { tipo: ['norma', 'sentenza'] }
    }
  };

  ['spesa_inps', 'entrate', 'accoglienza', 'spesa_servizi', 'riferimenti'].forEach(function (n) { SCHEMAS[n].enums.tipo_dato = TIPI; });

  function isTrue(v) {
    return String(v || '').trim().toLowerCase() === 'true';
  }

  function isMissingSource(v) {
    var s = String(v || '').trim();
    return s === '' || s.toUpperCase() === PLACEHOLDER_SOURCE;
  }

  // Numeri: senza separatore delle migliaia, punto come separatore decimale.
  // "ND" = dato non disponibile (mai 0): letto come null.
  function parseNumber(v) {
    var s = String(v == null ? '' : v).trim();
    if (s === '' || s.toUpperCase() === 'ND') return null;
    if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
    return Number(s);
  }

  function normalizePaese(v) {
    var s = String(v || '').trim();
    if (/^extra[\s-]?ue$/i.test(s)) return 'extra-UE';
    return s;
  }

  function validateRow(name, schema, raw, line) {
    var row = {};
    var reasons = [];
    schema.columns.forEach(function (c) { row[c] = raw[c] == null ? '' : String(raw[c]).trim(); });
    Object.keys(schema.defaults || {}).forEach(function (c) {
      if (row[c] === '') row[c] = schema.defaults[c];
    });

    if (isTrue(row.esempio)) reasons.push('esempio=true');
    if (isMissingSource(row[schema.fonteField])) {
      reasons.push(schema.fonteField + ' vuota o "' + PLACEHOLDER_SOURCE + '"');
    }

    schema.required.forEach(function (c) {
      if (row[c] === '') reasons.push('campo obbligatorio vuoto: ' + c);
    });

    Object.keys(schema.enums).forEach(function (c) {
      if (row[c] === '') return;
      var v = row[c].toLowerCase();
      if (schema.enums[c].indexOf(v) === -1) {
        reasons.push(c + '="' + row[c] + '" non ammesso (ammessi: ' + schema.enums[c].join(', ') + ')');
      } else {
        row[c] = v;
      }
    });

    schema.numeric.forEach(function (c) {
      var n = parseNumber(row[c]);
      if (Number.isNaN(n)) {
        reasons.push(c + '="' + row[c] + '" non numerico (usare cifre senza separatore delle migliaia, punto per i decimali)');
      }
      if (/^-?\d{1,3}\.\d{3}$/.test(row[c])) {
        console.warn('[dati] ' + schema.file + ' riga ' + line + ': ' + c + '="' + row[c] + '" letto come numero decimale (' + n + '). Se è un separatore delle migliaia, scrivere il numero senza punto.');
      }
      row[c] = Number.isNaN(n) ? null : n;
    });

    if (name === 'spesa_inps') {
      row.paese = normalizePaese(row.paese);
      if (row.paese.toLowerCase() === 'totale') {
        reasons.push('paese="totale" non usato: il dato su tutti i beneficiari va in spesa_totale_prestazione');
      }
    }
    if (name === 'sentenze') row.cambio_orientamento = row.cambio_orientamento === 'true';

    return { row: row, reasons: reasons };
  }

  var cache = {};

  function load(name) {
    if (cache[name]) return cache[name];
    var schema = SCHEMAS[name];
    var p = fetch(schema.file, { cache: 'no-cache' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status + ' su ' + schema.file);
        return res.text();
      })
      .then(function (text) {
        var parsed = Papa.parse(text.replace(/^﻿/, ''), {
          header: true,
          skipEmptyLines: 'greedy',
          transformHeader: function (h) { return h.trim(); }
        });
        var header = parsed.meta.fields || [];
        var missing = schema.columns.filter(function (c) { return header.indexOf(c) === -1; });
        if (missing.length) {
          console.warn('[dati] ' + schema.file + ': colonne mancanti: ' + missing.join(', '));
        }
        if (parsed.errors && parsed.errors.length) {
          console.warn('[dati] ' + schema.file + ': errori di parsing', parsed.errors);
        }

        var rows = [];
        var excluded = [];
        parsed.data.forEach(function (raw, i) {
          var r = validateRow(name, schema, raw, i + 2);
          if (r.reasons.length) {
            excluded.push({ riga: i + 2, motivo: r.reasons.join('; ') });
          } else {
            r.row._riga = i + 2;
            rows.push(r.row);
          }
        });

        if (excluded.length) {
          console.warn('[dati] ' + schema.file + ': ' + excluded.length + ' righe escluse dalla visualizzazione su ' + parsed.data.length);
          if (console.table) console.table(excluded);
        }
        return { name: name, file: schema.file, rows: rows, excluded: excluded, total: parsed.data.length };
      })
      .catch(function (err) {
        console.error('[dati] Impossibile caricare ' + schema.file + ': ' + err.message +
          '. Se il sito è aperto con file://, avviarlo tramite un server locale (vedi README).');
        return { name: name, file: schema.file, rows: [], excluded: [], total: 0, error: err.message };
      });
    cache[name] = p;
    return p;
  }

  /* ----------------------------------------------------------
     Aggregazione spesa_inps senza doppi conteggi.
     Raggruppa per anno + prestazione + paese:
       - se esiste una riga con familiari_estero = "nd" si usa quella;
       - altrimenti si sommano le righe "si" e "no".
     Righe con la stessa chiave completa (anno, prestazione, paese,
     familiari_estero) sono duplicati: nei calcoli si usa la prima,
     tutte restano visibili nelle tabelle.
     ---------------------------------------------------------- */
  function aggregateSpesa(rows) {
    var groups = {};
    var duplicates = [];
    rows.forEach(function (r) {
      var gk = r.anno + '|' + r.prestazione + '|' + r.paese;
      var g = groups[gk] || (groups[gk] = { anno: r.anno, prestazione: r.prestazione, paese: r.paese, byFam: {} });
      if (g.byFam[r.familiari_estero]) {
        duplicates.push(r);
      } else {
        g.byFam[r.familiari_estero] = r;
      }
    });

    var out = Object.keys(groups).map(function (k) {
      var g = groups[k];
      var used = g.byFam.nd ? [g.byFam.nd] : [g.byFam.si, g.byFam.no].filter(Boolean);
      var naturas = used.map(function (r) { return r.natura; });
      if (naturas.some(function (n) { return n !== naturas[0]; })) {
        console.warn('[dati] spesa_inps.csv: natura diversa per ' + g.prestazione + ' ' + g.anno + ' ' + g.paese + '; usata la prima');
      }
      function sum(field) {
        var vals = used.map(function (r) { return r[field]; });
        if (vals.some(function (v) { return v == null; })) return null;
        return vals.reduce(function (a, b) { return a + b; }, 0);
      }
      var tot = null, nTot = null;
      used.forEach(function (r) {
        if (tot == null && r.spesa_totale_prestazione != null) tot = r.spesa_totale_prestazione;
        if (nTot == null && r.n_beneficiari_totale != null) nTot = r.n_beneficiari_totale;
      });
      return {
        anno: g.anno,
        prestazione: g.prestazione,
        paese: g.paese,
        natura: used[0].natura,
        n_beneficiari: sum('n_beneficiari'),
        importo_euro: sum('importo_euro'),
        spesa_totale_prestazione: tot,
        n_beneficiari_totale: nTot,
        fam_estero: g.byFam.si || null,
        sources: used
      };
    });

    if (duplicates.length) {
      console.warn('[dati] spesa_inps.csv: ' + duplicates.length + ' righe con chiave duplicata (anno, prestazione, paese, familiari_estero). Nei totali è usata la prima occorrenza.');
      if (console.table) console.table(duplicates.map(function (r) { return { riga: r._riga, anno: r.anno, prestazione: r.prestazione, paese: r.paese, familiari_estero: r.familiari_estero }; }));
    }
    return { records: out, duplicates: duplicates };
  }

  function isAnf(prestazione) {
    var s = String(prestazione || '').toLowerCase();
    return s === 'anf' || s.indexOf('anf ') === 0 || s.indexOf('nucleo familiare') !== -1;
  }

  App.data = {
    SCHEMAS: SCHEMAS,
    load: load,
    aggregateSpesa: aggregateSpesa,
    isAnf: isAnf,
    parseNumber: parseNumber,
    TIPI: TIPI
  };
})(window.App);
