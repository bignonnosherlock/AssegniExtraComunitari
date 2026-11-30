/* economia.js – pagina generale della sezione Economia: numeri principali, spesa per voce, accesso alle sottopagine */
(function (App) {
  'use strict';
  var ui = App.ui;
  var $ = function (id) { return document.getElementById(id); };
  var M;

  function mld(v) { return v == null ? 'non disponibile' : (v / 1e9).toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' mld €'; }
  function cento(r) { return Math.round(r * 100).toLocaleString('it-IT') + ' €'; }

  function render() {
    var y = Number($('sel-anno').value), o = M.years[y];
    var pc = App.model.perCapita(M, y, 'tutti');
    var saldo = o.entTot - o.spesaTot;
    var nat = (pc && !pc.motivo && o.natX) ? o.natX * pc.totale.ex : null;
    $('eco-stats').innerHTML =
      '<div class="stat"><span class="n">' + mld(o.spesaTot) + '</span><span class="l">spesa stimata per cittadini extracomunitari</span><span class="s">anno ' + y + (o.completa ? '' : '; voci mancanti: ' + ui.esc(o.mancanti.join(', '))) + '</span></div>' +
      '<div class="stat a"><span class="n">' + mld(o.entTot) + '</span><span class="l">contributi e IRPEF versati</span><span class="s">contributi ' + mld(o.ent.contributi) + ' · IRPEF ' + mld(o.ent.irpef) + '</span></div>' +
      '<div class="stat v"><span class="n">' + (saldo >= 0 ? '+' : '−') + mld(Math.abs(saldo)) + '</span><span class="l">entrate meno spesa</span><span class="s">' + (saldo >= 0 ? 'le entrate stimate superano la spesa stimata' : 'la spesa stimata supera le entrate stimate') + '; IVA e altre imposte escluse</span></div>' +
      '<div class="stat o"><span class="n">' + mld(nat) + '</span><span class="l">naturalizzati di origine extra-UE (ipotesi)</span><span class="s">' + (nat == null ? 'stima disponibile dal 2022' : ui.int(o.natX) + ' persone × ' + ui.euro(pc.totale.ex) + ' a testa') + '</span></div>';

    // Spesa per voce: importo totale, con barra proporzionale, e confronto a testa
    var rows = (pc && !pc.motivo) ? pc.rows.slice() : [];
    rows.sort(function (a, b) { return (b.exTot || 0) - (a.exTot || 0); });
    var max = rows.length ? rows[0].exTot : 1;
    $('eco-voci').innerHTML = rows.length ? rows.map(function (r) {
      var conf = r.ratio != null ? '<span class="ratio">' + cento(r.ratio) + '</span><small> ogni 100 € per un italiano dalla nascita</small>'
        : (r.rest === 0 ? '<small>solo migranti</small>' : '<small>confronto non disponibile</small>');
      return '<div class="duo-row"><span class="lbl">' + ui.esc(r.label) + '</span>' +
        '<span class="duo-bars"><span class="b"><span class="t"><span class="f" style="width:' + Math.max(1.5, r.exTot / max * 100) + '%"></span></span><span>' + mld(r.exTot) + '</span></span></span>' +
        '<span>' + conf + '</span></div>';
    }).join('') : '<div class="empty">' + ui.esc(pc && pc.motivo ? pc.motivo : 'Dati non disponibili per l’anno.') + '</div>';
    var src = [];
    rows.forEach(function (r) { src = src.concat(r.src || []); });
    ui.renderSources($('eco-src'), src);

    // Schede delle sottopagine con il numero chiave
    var top = rows.filter(function (r) { return r.ratio != null; }).sort(function (a, b) { return b.ratio - a.ratio; })[0];
    var srv = (o.spesa['Sanità'] || 0) + (o.spesa['Istruzione (scuola)'] || 0) + (o.spesa['Accoglienza e prima assistenza'] || 0);
    var inps = (o.spesa.previdenziale || 0) + (o.spesa.assistenziale || 0);
    function card(href, sub, big, txt, go) {
      return '<a class="card-link" href="' + href + '"><span class="sub">' + sub + '</span><span class="big">' + big + '</span><span class="sub">' + txt + '</span><span class="go">' + (go || 'Apri') + ' →</span></a>';
    }
    $('eco-cards').innerHTML =
      card('procapite.html', 'Pro capite', top ? cento(top.ratio) : '–', top ? ui.esc(top.label) + ': spesi per un extracomunitario ogni 100 € per un italiano dalla nascita' : 'confronti a testa') +
      card('beneficiari.html', 'Beneficiari ogni 100.000', 'Chi riceve cosa', 'quante persone su 100.000, tra extracomunitari e italiani, ricevono ciascuna prestazione; anche per nazionalità') +
      card('prestazioni.html', 'Prestazioni INPS', mld(inps), 'di cui previdenziale ' + mld(o.spesa.previdenziale) + ' / assistenziale ' + mld(o.spesa.assistenziale)) +
      card('servizi.html', 'Servizi pubblici', mld(srv), 'sanità, scuola e accoglienza') +
      card('entrate.html', 'Entrate', mld(o.entTot), 'contributi e IRPEF versati da cittadini extracomunitari') +
      card('simulatore.html', 'Simulatore', 'Le tue tasse', 'quanta parte di IRPEF e contributi, in proporzione, va a questa spesa', 'Calcola');
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.model.load().then(function (m) {
      M = m;
      var anni = Object.keys(m.years).map(Number).filter(function (y) { return m.years[y].spesaTot > 0 && m.years[y].natX; }).sort(function (a, b) { return b - a; });
      ui.fillSelect($('sel-anno'), anni.map(String), null);
      var def = anni.find(function (y) { return m.years[y].completa; });
      if (def) $('sel-anno').value = String(def);
      $('sel-anno').addEventListener('change', render);
      render();
      ui.loadStatus($('load-status'), m.results);
    });
  });
})(window.App);
