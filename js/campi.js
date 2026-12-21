/* Marea – piccoli componenti dei moduli (tocchi da 44 px, testo da 16 px). Il testo dell'utente va sempre in .value o textContent. */
window.Marea = window.Marea || {};
Marea.UI = (function () {
  var h = Marea.h;
  var idn = 0;
  function nid() { return 'c' + (++idn); }

  /* campo di testo: testo lungo (textarea) o breve (input) */
  function campo(etichetta, aiuto, valore, onSet, opz) {
    opz = opz || {};
    var id = nid(), el;
    if (opz.breve) el = h('input', { type: 'text', id: id, value: valore || '', autocomplete: 'off', enterkeyhint: 'done', placeholder: opz.ph || '' });
    else el = h('textarea', { id: id, rows: opz.righe || 3, placeholder: opz.ph || '' }), el.value = valore || '';
    if (aiuto) el.setAttribute('aria-describedby', id + 'a');
    el.addEventListener('input', function () { onSet(el.value); });
    return h('div', { class: 'campo' }, h('label', { for: id, class: 'et' }, etichetta), aiuto ? h('p', { class: 'aiuto', id: id + 'a' }, aiuto) : null, el);
  }
  function chip(testo, attivo, onClick) {
    var b = h('button', { type: 'button', class: 'chip', 'aria-pressed': attivo ? 'true' : 'false' }, testo);
    b.addEventListener('click', function () {
      var on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      onClick(on);
    });
    return b;
  }
  /* insieme di chip che alimenta un array di id */
  function chips(voci, scelti, onCambia) {
    var box = h('div', { class: 'chips', role: 'group' });
    voci.forEach(function (v) {
      box.appendChild(chip(v[1], scelti.indexOf(v[0]) >= 0, function (on) {
        var i = scelti.indexOf(v[0]);
        if (on && i < 0) scelti.push(v[0]); else if (!on && i >= 0) scelti.splice(i, 1);
        onCambia();
      }));
    });
    return box;
  }
  /* scala 0-10 in due file, con il valore anche a parole (non solo colore) */
  function scala(etichetta, valore, onSet) {
    var box = h('div', { class: 'scala', role: 'radiogroup', 'aria-label': etichetta }), out = h('output', { class: 'scala-v', 'aria-live': 'polite' });
    function fascia(n) { return n <= 4 ? 'fascia verde (0-4)' : n <= 7 ? 'fascia gialla (5-7)' : 'fascia rossa (8-10)'; }
    function mostra() { out.textContent = (valore === null || valore === undefined) ? 'Non scelto' : valore + ' · ' + fascia(valore); }
    for (var n = 0; n <= 10; n++) (function (n) {
      var b = h('button', { type: 'button', role: 'radio', class: 'num ' + (n <= 4 ? 'v' : n <= 7 ? 'g' : 'r'), 'aria-checked': valore === n ? 'true' : 'false' }, String(n));
      b.addEventListener('click', function () {
        valore = (valore === n) ? null : n;
        [].forEach.call(box.children, function (x, i) { x.setAttribute('aria-checked', valore === i ? 'true' : 'false'); });
        mostra(); onSet(valore);
      });
      box.appendChild(b);
    })(n);
    mostra();
    return h('div', { class: 'campo' }, h('div', { class: 'et' }, etichetta), box, out);
  }
  function punti(valore, onSet, etichetta) {
    var s = h('select', { 'aria-label': etichetta || 'Punti da 1 a 10' }, h('option', { value: '' }, '–'));
    for (var n = 1; n <= 10; n++) s.appendChild(h('option', { value: String(n), selected: valore === n }, String(n)));
    s.addEventListener('change', function () { onSet(s.value === '' ? null : parseInt(s.value, 10)); });
    return s;
  }
  function bottone(testo, onClick, classe) { return h('button', { type: 'button', class: 'btn ' + (classe || ''), onclick: onClick }, testo); }
  function nota(testo, classe) { return h('p', { class: 'nota ' + (classe || '') }, testo); }
  function riquadro(titolo, figli, classe) { return h('div', { class: 'riquadro ' + (classe || '') }, titolo ? h('h3', null, titolo) : null, figli); }

  /* finestra di dialogo propria (mai confirm()/prompt()): ritorna una Promise con il risultato */
  function dialogo(titolo, corpo, pulsanti) {
    return new Promise(function (ok) {
      var sfondo = h('div', { class: 'sfondo', role: 'presentation' });
      var fine = function (v) { sfondo.remove(); if (prima && prima.focus) try { prima.focus(); } catch (e) { /* niente */ } ok(v); };
      var prima = document.activeElement;
      var box = h('div', { class: 'dialogo', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dlgt' }, h('h2', { id: 'dlgt', tabindex: '-1' }, titolo), corpo,
        h('div', { class: 'riga-pulsanti' }, pulsanti.map(function (p) {
          return h('button', { type: 'button', class: 'btn ' + (p.classe || ''), onclick: function () { if (p.azione) p.azione(); fine(p.valore); } }, p.testo);
        })));
      sfondo.appendChild(box);
      /* Esc o tocco fuori dalla finestra: si chiude senza scegliere (risultato null) */
      sfondo.addEventListener('click', function (e) { if (e.target === sfondo) fine(null); });
      sfondo.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); fine(null); } });
      document.body.appendChild(sfondo);
      var primo = box.querySelector('input,textarea,button'); (primo || box.querySelector('h2')).focus();
    });
  }
  function conferma(titolo, testo, etichetta, pericolo) {
    return dialogo(titolo, h('p', null, testo), [{ testo: 'Annulla', valore: false, classe: 'btn-ghost' }, { testo: etichetta || 'Conferma', valore: true, classe: pericolo ? 'btn-alert' : '' }]);
  }
  return { campo: campo, chip: chip, chips: chips, scala: scala, punti: punti, bottone: bottone, nota: nota, riquadro: riquadro, dialogo: dialogo, conferma: conferma, nid: nid };
})();
