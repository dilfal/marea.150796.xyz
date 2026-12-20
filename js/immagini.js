/* Marea – immagini (acquerelli senza persone, decorative: alt vuoto). Ogni punto dell'app ha un nome; se qui c'è un file l'immagine appare,
   altrimenti non c'è nulla (fallback senza immagine). Per cambiarne una: sostituisci il file in img/ (tools/prepara_immagini.py le rifà
   da arte_grezza/), e tieni allineato l'elenco IMMAGINI di sw.js (così funzionano offline). Nomi: home, blocco, copertina-1..4, serata,
   p-<passo> (attivita, situazione, emozioni, corpo, conseguenze, rimuginio, fatti, giustificate, volte, insieme, procontro, obiettivi, strategie,
   serata, revisione), termometro-calmo/mosso/tempesta, strategia-*. */
window.Marea = window.Marea || {};
Marea.Immagini = {
  'blocco': 'img/blocco.webp',
  'copertina-1': 'img/copertina-1.webp',
  'copertina-2': 'img/copertina-2.webp',
  'copertina-3': 'img/copertina-3.webp',
  'copertina-4': 'img/copertina-4.webp',
  'home': 'img/home.webp',
  'p-attivita': 'img/p-attivita.webp',
  'p-conseguenze': 'img/p-conseguenze.webp',
  'p-corpo': 'img/p-corpo.webp',
  'p-emozioni': 'img/p-emozioni.webp',
  'p-fatti': 'img/p-fatti.webp',
  'p-giustificate': 'img/p-giustificate.webp',
  'p-insieme': 'img/p-insieme.webp',
  'p-obiettivi': 'img/p-obiettivi.webp',
  'p-procontro': 'img/p-procontro.webp',
  'p-revisione': 'img/p-revisione.webp',
  'p-rimuginio': 'img/p-rimuginio.webp',
  'p-serata': 'img/p-serata.webp',
  'p-situazione': 'img/p-situazione.webp',
  'p-strategie': 'img/p-strategie.webp',
  'p-volte': 'img/p-volte.webp',
  'serata': 'img/serata.webp',
  'strategia-54321': 'img/strategia-54321.webp',
  'strategia-acqua-fredda': 'img/strategia-acqua-fredda.webp',
  'strategia-consolarsi': 'img/strategia-consolarsi.webp',
  'strategia-prepararsi': 'img/strategia-prepararsi.webp',
  'strategia-qui-e-ora': 'img/strategia-qui-e-ora.webp',
  'strategia-respiro': 'img/strategia-respiro.webp',
  'strategia-segnale': 'img/strategia-segnale.webp',
  'strategia-stop': 'img/strategia-stop.webp',
  'termometro-calmo': 'img/termometro-calmo.webp',
  'termometro-mosso': 'img/termometro-mosso.webp',
  'termometro-tempesta': 'img/termometro-tempesta.webp'
};
/* quali immagini accompagnano una strategia della biblioteca (id della strategia -> nomi) */
Marea.ImmaginiStrategia = {
  'tip': ['strategia-acqua-fredda', 'strategia-respiro'], 'qui-ora': ['strategia-54321', 'strategia-qui-e-ora'], 'stop': ['strategia-stop'],
  'segnale': ['strategia-segnale'], 'cope-ahead': ['strategia-prepararsi'], 'cinque-sensi': ['strategia-consolarsi']
};
Marea.ImmaginiFascia = { verde: 'termometro-calmo', giallo: 'termometro-mosso', rosso: 'termometro-tempesta' };
/* un elemento <img> decorativo (alt vuoto) oppure null se l'immagine non c'è */
Marea.img = function (nome, classe) {
  var src = Marea.Immagini[nome];
  if (!src) return null;
  var el = document.createElement('img');
  el.src = src; el.alt = ''; el.className = 'illu' + (classe ? ' ' + classe : ''); el.decoding = 'async';
  el.addEventListener('error', function () { if (el.parentNode) el.parentNode.removeChild(el); });
  return el;
};
/* copertina dell'archivio: a rotazione stabile in base all'id del foglio */
Marea.copertina = function (id) {
  var n = 0, s = String(id || ''); for (var i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) % 4;
  return 'copertina-' + (n + 1);
};
