/* Marea – immagini opzionali. Ogni punto dell'app ha un nome; se qui sotto c'è un file, l'immagine appare, altrimenti non c'è nulla.
   Per accenderne una: metti il file in img/ (webp o png, meglio sotto i 150 KB), scrivi qui il nome e il percorso, e aggiungi il percorso
   anche all'elenco IMMAGINI di sw.js (così funziona offline). Nel PDF compaiono quelle dei passi (sezioni). Nessuna persona nelle immagini.
   Nomi possibili: blocco, home, archivio, serata, termometro, strategie, e uno per passo: p-attivita, p-situazione, p-emozioni, p-corpo,
   p-conseguenze, p-rimuginio, p-fatti, p-giustificate, p-volte, p-confronto, p-insieme, p-procontro, p-obiettivi, p-strategie, p-serata, p-revisione. */
window.Marea = window.Marea || {};
Marea.Immagini = {
  /* esempio: 'home': 'img/home.webp' */
};
/* un elemento <img> decorativo (alt vuoto) oppure null se l'immagine non c'è */
Marea.img = function (nome, classe) {
  var src = Marea.Immagini[nome];
  if (!src) return null;
  var el = document.createElement('img');
  el.src = src; el.alt = ''; el.className = 'illu' + (classe ? ' ' + classe : ''); el.decoding = 'async';
  el.addEventListener('error', function () { if (el.parentNode) el.parentNode.removeChild(el); });
  return el;
};
