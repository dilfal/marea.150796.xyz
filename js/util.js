/* Marea – utilità. Il testo dell'utente entra nella pagina solo con textContent (mai innerHTML). */
window.Marea = window.Marea || {};
(function (M) {
  /* h('div', {class:'x', onclick: fn}, figlio, 'testo', [lista]) */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked' || k === 'disabled' || k === 'hidden' || k === 'selected') el[k] = !!v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
    el.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
  }
  function svg(d, size, extra) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('width', size || 22); s.setAttribute('height', size || 22); s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2');
    s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.appendChild(p);
    return s;
  }
  function vuota(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
  function uid() {
    var a = new Uint8Array(8); crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  var MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  function dataIt(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || '');
    if (!m) return '';
    return parseInt(m[3], 10) + ' ' + MESI[parseInt(m[2], 10) - 1] + ' ' + m[1];
  }
  function copia(o) { return JSON.parse(JSON.stringify(o)); }
  /* promemoria breve in basso, per le conferme discrete */
  var tm = null;
  function avviso(testo, ms) {
    var el = document.getElementById('avviso');
    if (!el) return;
    el.textContent = testo; el.hidden = false;
    clearTimeout(tm); tm = setTimeout(function () { el.hidden = true; }, ms || 3200);
  }
  /* un pensiero tra virgolette, una volta sola (se il testo ne ha già, non se ne aggiungono) */
  function senzaVirg(t) { return String(t || '').trim().replace(/^[“”«»"‘’'\s]+/, '').replace(/[“”«»"‘’'\s]+$/, ''); }
  function virg(t) { t = senzaVirg(t); return t ? '“' + t + '”' : ''; }
  M.virg = virg; M.senzaVirg = senzaVirg; M.h = h; M.svg = svg; M.vuota = vuota; M.uid = uid; M.iso = iso; M.dataIt = dataIt; M.copia = copia; M.avviso = avviso; M.pad = pad;
})(window.Marea);
