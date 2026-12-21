/* Marea – schermata di lettura (sola lettura). Il testo entra solo con textContent (h()), mai con innerHTML. */
window.Marea = window.Marea || {};
Marea.Lettura = (function () {
  var M = window.Marea, h = M.h;
  var LIVELLI = [0.9, 1, 1.15, 1.3, 1.5], PREDEFINITO = 1;

  function blocco(b) {
    if (b.t === 'p') return h('p', { class: 'lt-p' }, b.testo);
    if (b.t === 'sottotitolo') return h('h3', { class: 'lt-sott' }, b.testo);
    if (b.t === 'evidenza') return h('div', { class: 'lt-evid' }, b.testo);
    if (b.t === 'elenco') return h('ul', { class: 'lt-elenco' }, b.voci.map(function (v) { return h('li', null, v); }));
    if (b.t === 'chiama') {
      /* niente <a href="tel:">: il tocco apre prima la conferma, e solo «Chiama» avvia la chiamata */
      return h('button', { type: 'button', class: 'lt-chiama', onclick: function () {
        M.UI.dialogo('Chiamare il ' + b.numero + '?', h('p', null, '(' + b.etichetta + ')'),
          [{ testo: 'Chiama', valore: 'chiama', azione: function () { Marea.Lettura.vaA('tel:' + b.numero); } }, { testo: 'Annulla', valore: null, classe: 'btn-ghost' }]);
      } }, h('span', { class: 'lt-chiama-e' }, b.etichetta), h('span', { class: 'lt-chiama-n' }, b.numero));
    }
    if (b.t === 'tabella') {
      var et = b.intestazione || [];
      return h('div', { class: 'lt-tab', role: 'list' }, b.righe.map(function (r) {
        return h('div', { class: 'lt-riga', role: 'listitem' }, r.map(function (c, i) {
          return h('div', { class: 'lt-cella' }, et[i] ? h('span', { class: 'lt-et' }, et[i]) : null, h('span', { class: 'lt-val' }, c));
        }));
      }));
    }
    return null;
  }
  function blocchi(lista) { return (lista || []).map(blocco); }

  /* ritorna l'elemento della schermata; ctx: { indietro: fn, livello: n, salvaLivello: fn(n) } */
  function schermata(l, ctx) {
    var livello = typeof ctx.livello === 'number' && ctx.livello >= 0 && ctx.livello < LIVELLI.length ? ctx.livello : PREDEFINITO;
    var radice = h('div', { class: 'lettura' });
    var menoB = h('button', { type: 'button', class: 'btn btn-ghost lt-btn', id: 'ltMeno', 'aria-label': 'Testo più piccolo' }, 'A−');
    var piuB = h('button', { type: 'button', class: 'btn btn-ghost lt-btn', id: 'ltPiu', 'aria-label': 'Testo più grande' }, 'A+');
    function applica() {
      radice.style.setProperty('--lt-k', LIVELLI[livello]);
      menoB.disabled = livello <= 0; piuB.disabled = livello >= LIVELLI.length - 1;
    }
    menoB.addEventListener('click', function () { if (livello > 0) { livello--; applica(); ctx.salvaLivello(livello); } });
    piuB.addEventListener('click', function () { if (livello < LIVELLI.length - 1) { livello++; applica(); ctx.salvaLivello(livello); } });

    var dets = [];
    var tutti = h('button', { type: 'button', class: 'btn btn-ghost', id: 'ltTutto' }, 'Apri tutto');
    function aggTutti() { tutti.textContent = dets.length && dets.every(function (d) { return d.open; }) ? 'Chiudi tutto' : 'Apri tutto'; }
    tutti.addEventListener('click', function () { var apri = !dets.every(function (d) { return d.open; }); dets.forEach(function (d) { d.open = apri; }); aggTutti(); });

    var indice = h('nav', { class: 'lt-indice', 'aria-label': 'Indice delle sezioni' }, h('ol', null, l.sezioni.map(function (s, i) {
      return h('li', null, h('button', { type: 'button', class: 'lt-voce', onclick: function () { var d = dets[i]; d.open = true; aggTutti(); d.scrollIntoView({ block: 'start' }); var sm = d.querySelector('summary'); if (sm) sm.focus({ preventScroll: true }); } }, s.titolo));
    })));
    var sezioni = l.sezioni.map(function (s) {
      var d = h('details', { class: 'lt-sez', id: 'sez-' + s.id.replace(/[^\w-]/g, '_') }, h('summary', null, s.titolo), h('div', { class: 'lt-corpo' }, blocchi(s.blocchi)));
      d.addEventListener('toggle', aggTutti); dets.push(d); return d;
    });

    radice.appendChild(h('button', { type: 'button', class: 'link indietro', onclick: ctx.indietro }, '← I miei fogli'));
    radice.appendChild(h('h1', null, l.titolo));
    if (l.sottotitolo) radice.appendChild(h('p', { class: 'lt-p lt-sub' }, l.sottotitolo));
    if (l.data) radice.appendChild(h('p', { class: 'piccolo' }, M.dataIt(l.data)));
    radice.appendChild(h('div', { class: 'lt-barra' }, h('span', { class: 'piccolo' }, 'Grandezza del testo'), menoB, piuB));
    if (l.scheda) radice.appendChild(h('section', { class: 'lt-scheda', 'aria-labelledby': 'ltSchedaT' }, h('h2', { id: 'ltSchedaT' }, l.scheda.titolo || 'Scheda rapida'), blocchi(l.scheda.blocchi)));
    if (l.sezioni.length) {
      radice.appendChild(h('h2', { class: 'lt-tutto-t' }, 'Tutto il foglio'));
      radice.appendChild(indice);
      radice.appendChild(h('div', { class: 'riga-pulsanti' }, tutti));
      sezioni.forEach(function (d) { radice.appendChild(d); });
    }
    applica();
    return radice;
  }
  return { vaA: function (url) { location.href = url; }, schermata: schermata, LIVELLI: LIVELLI, PREDEFINITO: PREDEFINITO };
})();
