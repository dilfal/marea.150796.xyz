/* Marea – il PDF stampabile.
   Pagina 1: scheda (A4 orizzontale). Pagina 2: la serata in una pagina (A4 verticale). Dalla pagina 3: il foglio di lavoro (A4 verticale).
   Sul computer si stampa con window.print() (CSS @page); sull'iPhone ogni pagina diventa un'immagine (html2canvas) dentro un PDF (jsPDF),
   poi si passa al menu Condividi. I blocchi del foglio di lavoro si misurano e si raggruppano per pagina: nessuna riga tagliata a metà.
   Tutto il testo dell'utente entra con textContent (h()). */
window.Marea = window.Marea || {};
Marea.Pdf = (function () {
  var h = Marea.h, B = Marea.Bib, Mo = Marea.Modello;
  var T = function (s) { return (s || '').trim(); };
  var PX = 96 / 25.4;                                  /* pixel per millimetro (CSS) */
  var DIM = { L: [297, 210], P: [210, 297] };

  /* taglia un testo in pezzi di al massimo n caratteri, preferendo la fine di una frase e poi uno spazio */
  function tagliaTesto(t, n) {
    var out = [];
    t = String(t);
    while (t.length > n) {
      var c = Math.max(t.lastIndexOf('. ', n), t.lastIndexOf('? ', n), t.lastIndexOf('! ', n), t.lastIndexOf('\n', n));
      if (c < n * 0.4) c = t.lastIndexOf(' ', n);
      if (c <= 0) c = n; else c += 1;
      out.push(t.slice(0, c).replace(/\s+$/, '')); t = t.slice(c).replace(/^\s+/, '');
    }
    if (t.length) out.push(t);
    return out;
  }
  /* un blocco più alto di una pagina (paragrafo con testo lunghissimo): lo si divide in due a metà del suo testo più lungo, finché sta in una pagina */
  function nodiTesto(el) {
    var l = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    while (w.nextNode()) l.push(w.currentNode);
    return l;
  }
  function dividi(el) {
    var tn = nodiTesto(el), best = 0;
    tn.forEach(function (n, i) { if (n.nodeValue.length > tn[best].nodeValue.length) best = i; });
    var testo = tn[best].nodeValue;
    if (testo.length < 80) return null;
    var pz = tagliaTesto(testo, Math.ceil(testo.length / 2) + 20);
    if (pz.length < 2) pz = [testo.slice(0, Math.floor(testo.length / 2)), testo.slice(Math.floor(testo.length / 2))];
    var a = el.cloneNode(true), b = el.cloneNode(true), ta = nodiTesto(a), tb = nodiTesto(b);
    ta.forEach(function (n, i) { n.nodeValue = i === best ? pz[0] : n.nodeValue; });
    tb.forEach(function (n, i) { n.nodeValue = i === best ? pz.slice(1).join(' ') : ''; });
    return [a, b];
  }

  /* testi del foglio: virgolette, campi uniti con punteggiatura, scadenze */
  function virg(t) { return Marea.virg(t); }
  function unisci(parti, sep) {
    sep = sep || '. ';
    var out = [];
    parti.forEach(function (x) {
      x = T(x).replace(/[.;,\s]+$/, ''); if (!x) return;
      var minus = x.toLowerCase();
      if (out.some(function (y) { return y.toLowerCase().indexOf(minus) >= 0; })) return;   /* uguale o contenuto in uno già scritto */
      out.push(x);
    });
    if (sep === '. ') out = out.map(function (x) { return x.charAt(0).toUpperCase() + x.slice(1); });   /* solo nel testo mostrato, non in quello salvato */
    return out.length ? out.join(sep) + (sep === '. ' ? '.' : '') : '';
  }
  function entro(sc) {
    sc = T(sc);
    if (!sc) return 'Entro il ___: ';
    return (/^entro\b/i.test(sc) ? sc.charAt(0).toUpperCase() + sc.slice(1) : 'Entro ' + sc) + ': ';
  }
  function etichCons(f, id) {
    var d = f.conseguenze.dettagli && T(f.conseguenze.dettagli[id]), conf = f.conseguenze.stati && f.conseguenze.stati[id] === 'confermare';
    var extra = [d, conf ? 'da confermare' : ''].filter(Boolean).join(', ');
    return B.etichetta(B.CONSEGUENZE, id) + (extra ? ' (' + extra + ')' : '');
  }

  /* ---------- piccoli mattoni ---------- */
  function r(t) { return h('span', { class: 'r' }, t); }          /* emozione: rosso */
  function g(t) { return h('span', { class: 'g' }, t); }          /* azione: verde */
  function b(t) { return h('b', null, t); }
  function p(cls) { var a = [].slice.call(arguments, 1); return h('p', { class: 'pp ' + (cls || '') }, a); }
  function punti(n) { var o = []; for (var i = 0; i < n; i++) o.push(h('div', { class: 'dots' })); return h('div', null, o); }
  function emoLista(lista) { return lista.length ? r('→ ' + lista.join(', ')) : ''; }
  function titoliEmozioni(f) {
    var v = f.emozioni.scelte.map(function (id) { return B.etichetta(B.EMOZIONI, id); });
    if (T(f.emozioni.altre)) v.push(T(f.emozioni.altre));
    return v;
  }
  function testoPeso(n) { return n === null || n === undefined ? '' : n + '/10'; }
  function titoloBlocco(testo, nome) {
    var img = Marea.img(nome, 'pdf-ill');
    return h('div', { class: 'hh' }, img, h('span', null, testo));
  }

  /* tabella a righe separate (ogni riga è un blocco, così si può andare a pagina nuova tra una riga e l'altra) */
  function tabella(larg, intest, righe, classe, colIntest) {
    function t(contenuto) {
      var tb = h('table', { class: 'tb ' + (classe || '') }, h('colgroup', null, larg.map(function (w) { return h('col', { style: 'width:' + w + '%' }); })), contenuto);
      return tb;
    }
    function tr(celle, cls) {
      return h('tr', { class: cls || null }, celle.map(function (c, i) {
        var spec = c && c.span ? c : { n: c };
        return h('td', { colspan: spec.span || null, class: spec.cls || null }, spec.n);
      }));
    }
    /* una cella di solo testo molto lunga si divide su più righe di tabella (le altre celle restano vuote nelle righe di continuazione) */
    var LIM = 1100, nuove = [];
    righe.forEach(function (rg) {
      var celle = rg.celle || rg;
      var k = -1;
      if (!rg.celle) celle.forEach(function (c, ci) { if (k < 0 && typeof c === 'string' && c.length > LIM) k = ci; });
      if (k < 0) { nuove.push(rg); return; }
      var pezzi = tagliaTesto(celle[k], LIM);
      pezzi.forEach(function (pz, n) { nuove.push(celle.map(function (c, ci) { return ci === k ? pz : (n === 0 ? c : ''); })); });
    });
    righe = nuove;
    var out = [];
    righe.forEach(function (rg, i) {
      var corpo = [];
      if (i === 0 && intest) corpo.push(h('tr', { class: 'th' }, intest.map(function (x) { return h('th', null, x); })));
      corpo.push(tr(rg.celle || rg, rg.cls));
      var el = t(h('tbody', null, corpo));
      if (i > 0 || !intest) el.className += ' cont';
      if (intest && i > 0) el._th = function () { return t(h('tbody', null, h('tr', { class: 'th' }, intest.map(function (x) { return h('th', null, x); })))); };
      out.push(el);
    });
    return out;
  }

  /* ---------- pagina 1: scheda orizzontale ---------- */
  function elencoBT(f) {
    var v = ['Individuare il contenuto del rimuginio', 'Fare i dati di realtà', 'Confronto con le situazioni passate'];
    f.procontro.forEach(function (pc) {
      var t = T(pc.titolo) || 'PRO/CONTRO';
      v.push('PRO/CONTRO ' + t + (pc.tipo === 'quadrante' && T(pc.titoloB) ? ' / ' + T(pc.titoloB) : ''));
    });
    v.push('Trovare le strategie: prima, durante la serata, se sale', 'Cosa fare il giorno dopo');
    return v;
  }
  function paginaScheda(f) {
    var a = f.attivita, em = titoliEmozioni(f);
    var cons = f.conseguenze.scelte.filter(function (id) { return id !== 'sostanze'; }).map(function (id) { return etichCons(f, id); });
    if (T(f.conseguenze.altre)) cons.push(T(f.conseguenze.altre));
    var att = unisci([a.cosa, T(a.con) && 'con ' + T(a.con), a.quando, a.luogo]);
    var obiett = f.obiettivi.principali.filter(function (x) { return T(x.testo); }).map(function (x) { return x.testo; });
    var strat = f.strategie.map(function (s) { return s.nome; });
    function cella(figli) { return h('td', null, figli); }
    function righe(lista, rosso) { return lista.map(function (x) { return h('div', null, rosso ? r(x) : x); }); }
    var tb = h('table', { class: 'scheda' },
      h('colgroup', null, [2.0, 3.6, 3.5, 3.0, 5.4, 4.4, 4.8].map(function (w) { return h('col', { style: 'width:' + (w / 26.7 * 100).toFixed(2) + '%' }); })),
      h('thead', null, h('tr', null, ['Nome', 'Attività', 'Situazione problematica', 'Emozioni', 'Conseguenze', 'Obiettivi (BT)', 'Strategie'].map(function (x) { return h('th', null, x); }))),
      h('tbody', null, h('tr', null,
        cella(b(T(f.nome))),
        cella(att),
        cella(T(f.situazione) ? 'Temo di ' + T(f.situazione) : ''),
        cella(righes(em)),
        cella(righes(cons)),
        cella([h('div', null, b('BT. '), elencoBT(f).join('; ')), obiett.length ? h('div', { class: 'ob-cella' }, b('Obiettivi: '), obiett.join('; ')) : null]),
        cella(strat.join('; ')))));
    function righes(l) { return righe(l, false); }
    var leg = h('table', { class: 'legenda' }, h('tr', null,
      h('td', { style: 'width:48%' }, h('div', null, b('Legenda')), h('div', null, r('→ rosso'), ' = emozioni'), h('div', null, g('verde'), ' = azioni da fare'),
        h('div', null, h('span', { class: 'y' }, 'giallo'), ' = PRO/CONTRO'), h('div', null, b('BT'), ' = breve termine')),
      h('td', null, h('div', null, b('Il mio termometro di adesso')), h('div', null, '0-10:  ', f.emozioni.adesso !== null ? h('b', null, String(f.emozioni.adesso)) : '______'),
        h('div', { class: 'ob-cella' }, 'Come mi sento in una parola: ____________________'), h('div', null, h('i', null, '(se non lo so, scrivo solo il numero)')))));
    var pg = h('div', { class: 'pg pg-L' }, h('div', { class: 'pg-in' },
      h('div', { class: 'titolo-c' }, b('Scheda di pianificazione')), tb, h('div', { class: 'sp' }), leg));
    return pg;
  }

  /* ---------- pagina 2: la serata in una pagina ---------- */
  function paginaSerata(f) {
    var s = Mo.assicuraSerata(f);
    var rows = B.FASCE.map(function (fa, i) {
      var sf = s.fasce[i];
      return h('tr', { style: 'background:' + fa.colore },
        h('td', { class: 'fascia' }, Marea.img(Marea.ImmaginiFascia[fa.id], 'pdf-fascia'), b(fa.nome), h('div', null, fa.titolo)),
        h('td', null, sf.fai.filter(T).map(function (x) { return h('div', null, '•  ' + x); })),
        h('td', null, sf.non.filter(T).map(function (x) { return h('div', null, '•  ' + x); })));
    });
    function campoRiga(et, v) { return h('div', { class: 'cr' }, h('span', { class: 'cr-e' }, et + ' '), T(v) ? h('span', { class: 'cr-v' }, v) : h('span', { class: 'cr-p' })); }
    var pg = h('div', { class: 'pg pg-P' }, h('div', { class: 'pg-in serata' },
      Marea.img('serata', 'pdf-ill'),
      h('div', { class: 'titolo-c grande' }, b('LA MIA SERATA – IN UNA PAGINA')),
      p('', b('Segnali del corpo che mi avvisano: '), T(s.segnali) || '______________________________________________'),
      p('', b('Il mio termometro, da 0 a 10:')),
      h('table', { class: 'tb termo' }, h('colgroup', null, [18, 48, 34].map(function (w) { return h('col', { style: 'width:' + w + '%' }); })),
        h('tbody', null, h('tr', { class: 'th grigio' }, ['Fascia', 'Cosa faccio', 'Cosa NON faccio'].map(function (x) { return h('th', null, x); })), rows)),
      h('div', { class: 'sp' }), p('', b('Da compilare:')),
      campoRiga('Messaggio-segnale:', s.messaggio), campoRiga('Orario:', s.orario), campoRiga('Numero di emergenza:', s.emergenza), campoRiga('La mia frase dei fatti:', s.frase),
      h('div', { class: 'riquadro-male' }, b('Se penso di farmi del male: '), 'metto lontano ciò che potrei usare, vado dove ci sono altre persone, chiamo il numero di emergenza' + (T(s.emergenza) ? ' (' + T(s.emergenza) + ')' : '') + '. Se l’impulso è farmi del male, non resto sola.')));
    return pg;
  }

  /* ---------- il foglio di lavoro: elenco di gruppi di blocchi ---------- */
  function gruppiLavoro(f) {
    var G = [], n = 0;
    function gruppo() { G.push([].slice.call(arguments).reduce(function (a, x) { return a.concat(x); }, []).filter(function (x) { return x; })); }
    function sez(titolo, img) { n++; return titoloBlocco(n + '. ' + titolo, img); }
    var em = titoliEmozioni(f), a = f.attivita;

    /* intestazione */
    var sint = unisci([a.cosa, (f.data && T(a.cosa).toLowerCase().indexOf(Marea.dataIt(f.data).replace(/ \d{4}$/, '')) >= 0) ? '' : Marea.dataIt(f.data)], ', ');
    gruppo(
      h('div', { class: 'titolo-c grande' }, b('FOGLIO DI LAVORO')),
      p('c piccolo', h('i', null, 'Posso compilare anche solo una parte. Se una regola salta, non è un fallimento: il giorno dopo guardo cosa è successo e riparto.')),
      p('', sint ? sint + ' ' : '', '→ ', b('TEMO DI ' + (T(f.situazione) || '…'))),
      p('', b('BT. '), elencoBT(f).join('; ')),
      p('piccolo', h('i', null, 'Come si usa: i pezzi in '), r('rosso con la freccia'), h('i', null, ' sono le emozioni, quelli in '), g('verde'),
        h('i', null, ' sono le cose concrete che faccio. Dove ci sono le righe tratteggiate scrivo io, con parole mie e senza fretta.')));

    /* 1 */
    var cons = f.conseguenze.scelte.filter(function (id) { return id !== 'sostanze'; }).map(function (id) { return etichCons(f, id); });
    if (T(f.conseguenze.altre)) cons.push(T(f.conseguenze.altre));
    gruppo(sez('Cosa so della situazione', 'p-attivita'),
      p('', b('Cosa farò. '), unisci([a.cosa, T(a.con) && 'con ' + T(a.con), T(a.quando) && 'quando: ' + T(a.quando), T(a.luogo) && 'dove: ' + T(a.luogo)]) || '………………'),
      p('', b('Cosa sento mentre ci penso '), em.length ? r('→ ' + em.join(', ')) : '………………',
        f.emozioni.adesso !== null || f.emozioni.temo !== null ? ' (adesso ' + (testoPeso(f.emozioni.adesso) || '–') + ', temo di arrivare a ' + (testoPeso(f.emozioni.temo) || '–') + ').' : ''),
      p('', b('Cosa temo che succeda: '), cons.length ? cons.join(', ') + '.' : '………………'));

    /* 2 rimuginio */
    var rig = f.pensieri.length ? f.pensieri.map(function (x) {
      return [x.testo ? virg(x.testo) : '', T(x.emozioni) ? r('→ ' + x.emozioni) : '',
        x.trappole.map(function (id) { return B.etichetta(B.TRAPPOLE, id); }).join(', ')];
    }) : [['', '', ''], ['', '', ''], ['', '', '']];
    var tr2 = tabella([36, 30, 34], ['Il pensiero', 'L’emozione che accende', 'Tipo di pensiero'], rig, 'azzurro');
    gruppo(sez('Individuare il contenuto del rimuginio', 'p-rimuginio'),
      p('piccolo', 'Scrivo i pensieri che girano, così smettono di girare nel vuoto. Accanto metto che emozione accendono e di che tipo di pensiero sono.'), tr2[0]);
    tr2.slice(1).forEach(function (el) { gruppo(el); });
    gruppo(p('', b('Frase chiave: «È un pensiero, non un fatto.»'), ' La generalizzazione (“sempre”, “mai”, “tutte le volte”) e il giudizio portano a una visione limitata, lontana dai dati di realtà.'));
    var ins = f.insieme.filter(T);
    gruppo(h('div', { class: 'box azz' }, b('E INSIEME'), ins.length ? ins.map(function (x) { return h('div', null, '•  ' + x); }) : [punti(2)]));
    /* segnali del corpo */
    var righeCorpo = [];
    B.SEGNALI.forEach(function (fam) {
      var sc = fam.voci.filter(function (v) { return f.corpo.scelti.indexOf(v[0]) >= 0; }).map(function (v) { return v[1]; });
      if (sc.length) righeCorpo.push([b(fam.nome), sc.join(', ')]);
    });
    if (!righeCorpo.length) righeCorpo = [['', ''], ['', '']];
    var tc = tabella([28, 72], ['Segnale', 'Come lo sento nel corpo'], righeCorpo, 'azzurro');
    gruppo(h('div', { class: 'sub' }, 'Come mi accorgo che sta salendo'), tc[0]);
    tc.slice(1).forEach(function (el) { gruppo(el); });
    gruppo(p('', b('I miei segnali: '), T(f.corpo.libero) || '', T(f.corpo.libero) ? '' : punti(2)),
      p('piccolo', h('i', null, 'Se non so dare un nome a quello che provo, va bene: parto dal corpo e dal numero del termometro.')));

    /* 3 dati di realtà */
    var rf = f.pensieri.length ? f.pensieri.map(function (x) { return [x.testo ? virg(x.testo) : '', T(x.fatti)]; }) : [['', ''], ['', '']];
    rf.push([h('i', null, 'I fatti che trovo io'), T(f.fattiTrovati)]);
    var t3 = tabella([38, 62], ['Il pensiero dice…', 'I fatti dicono…'], rf, 'azzurro');
    gruppo(sez('Fare i dati di realtà', 'p-fatti'), p('piccolo', 'Controllo i fatti: separo ciò che è successo davvero da ciò che penso sia successo.'), t3[0]);
    t3.slice(1).forEach(function (el) { gruppo(el); });
    gruppo(p('', b('Cosa mi dicono questi fatti? '), T(f.cosaDicono) || '', T(f.cosaDicono) ? '' : punti(2)));
    gruppo(p('', b('La mia frase dei fatti: '), T(f.fraseFatti) || '', T(f.fraseFatti) ? '' : punti(1)));
    var giu = [];
    f.emozioni.scelte.forEach(function (id) { giu.push([id, B.etichetta(B.EMOZIONI, id)]); });
    if (T(f.emozioni.altre)) giu.push(['altra', T(f.emozioni.altre)]);
    var NOMI = { si: 'Giustificata dai fatti.', no: 'Non dai fatti.', parte: 'Da guardare.' };
    var rg = giu.length ? giu.map(function (e) {
      var x = f.giustificate[e[0]] || {};
      return [r('→ ' + e[1]), [x.esito ? b(NOMI[x.esito] + ' ') : '', x.perche || '']];
    }) : [['', ''], ['', '']];
    var t3b = tabella([30, 70], ['Emozione', 'Cosa dicono i fatti'], rg, 'azzurro');
    gruppo(h('div', { class: 'sub' }, 'Le emozioni sono giustificate dai fatti?'), p('piccolo', 'Le emozioni sono vere per me; guardo i fatti e decido come agire.'), t3b[0]);
    t3b.slice(1).forEach(function (el) { gruppo(el); });

    var A = f.volteA.map(function (x) { return [x.quando, x.cosa, x.visto, T(x.pensato) ? virg(x.pensato) : '']; });
    while (A.length < 3) A.push(['', '', '', '']);
    var tA = tabella([20, 28, 26, 26], ['Quando', 'Cosa è successo esattamente', 'Cosa ho visto o sentito', 'Cosa ho pensato'], A, 'azzurro riga-alta');
    var Bv = f.volteB.map(function (x) { return [x.quando, x.cosa]; });
    while (Bv.length < 3) Bv.push(['', '']);
    var tB = tabella([30, 70], ['Quando', 'Cosa è successo'], Bv, 'azzurro riga-alta');
    gruppo(h('div', { class: 'sub' }, 'Le volte precise'),
      p('piccolo', 'Quello che provo è vero. Per vedere i fatti scrivo le volte una per una, quando la mia emozione è bassa (0-4).'),
      p('', b('A. Le volte che confermano il pensiero difficile')), tA[0]);
    tA.slice(1).forEach(function (el) { gruppo(el); });
    gruppo(p('', b('B. Le volte che vanno nel verso opposto')), tB[0]);
    tB.slice(1).forEach(function (el) { gruppo(el); });
    gruppo(p('piccolo', h('i', null, 'Quando ho paura, la memoria tiene soprattutto le volte che confermano la paura e lascia indietro le altre. Non è colpa mia: è come funziona la paura.')),
      p('', b('Quante sono davvero le righe della tabella A? E quelle della B? «Tutte le volte» è un fatto o un’emozione?')));

    /* 4 confronto */
    var qa = B.CONFRONTO.map(function (q, i) { return [p('', b(q)), T(f.confronto[i]) ? p('ris', f.confronto[i]) : punti(1)]; });
    gruppo(sez('Confronto con le situazioni passate', 'p-confronto'),
      p('piccolo', 'Ripenso a quando è già successo, per capire come potrebbe andare questa volta: cosa è uguale, cosa è diverso.'), qa[0]);
    qa.slice(1).forEach(function (x) { gruppo(x); });

    /* PRO/CONTRO */
    f.procontro.forEach(function (pc) {
      var quad = pc.tipo === 'quadrante', t = Mo.totali(pc);
      function vc(v) { return v && T(v.testo) ? [v.testo, T(v.emo) ? ' ' : '', T(v.emo) ? r('→ ' + v.emo) : ''] : ''; }
      function pt(v) { return v && v.punti ? String(v.punti) : ''; }
      var righePC = [], nn;
      function banda(et) { righePC.push({ cls: 'banda-g', celle: [{ span: 4, n: b(et) }] }); }
      function coppie(l1, l2) {
        nn = Math.max(l1.length, l2.length, 1);
        for (var i = 0; i < nn; i++) righePC.push([vc(l1[i]), pt(l1[i]), vc(l2[i]), pt(l2[i])]);
      }
      var intest, titA = T(pc.titolo) || (quad ? 'Opzione A' : 'PRO'), titB = T(pc.titoloB) || (quad ? 'Opzione B' : 'CONTRO');
      if (quad) {
        intest = [titA, 'Punti 1-10', titB, 'Punti 1-10'];
        banda('PRO'); coppie(pc.a.pro, pc.b.pro); banda('CONTRO'); coppie(pc.a.contro, pc.b.contro);
        righePC.push({ cls: 'tot', celle: [b('Totale PRO'), b(String(t.aPro)), b('Totale PRO'), b(String(t.bPro))] });
        righePC.push({ cls: 'tot', celle: [b('Totale CONTRO'), b(String(t.aContro)), b('Totale CONTRO'), b(String(t.bContro))] });
      } else {
        intest = ['PRO', 'Punti 1-10', 'CONTRO', 'Punti 1-10'];
        coppie(pc.a.pro, pc.a.contro);
        righePC.push({ cls: 'tot', celle: [b('Totale PRO'), b(String(t.aPro)), b('Totale CONTRO'), b(String(t.aContro))] });
      }
      var tt = tabella([36, 14, 36, 14], intest, righePC, 'azzurro');
      gruppo(sez('PRO/CONTRO: ' + (T(pc.titolo) || '…') + (quad ? ' o ' + (T(pc.titoloB) || '…') : ''), 'p-procontro'),
        p('', h('span', { class: 'y' }, 'PRO/CONTRO '), h('span', { class: 'y yb' }, titA)),
        quad ? p('', h('span', { class: 'y' }, 'PRO/CONTRO '), h('span', { class: 'y yb' }, titB)) : '', tt);
      gruppo(p('', b('Cosa vedo: '), T(pc.vedo) || '______________________________', ' ', b('Scelgo di → '), g(T(pc.scelgo) || '______________________________')));
    });

    /* strategie */
    gruppo(sez('Strategie, come metterle in pratica', 'p-strategie'),
      h('div', { class: 'box giallo' }, b('Prima il numero, poi la strategia. '), 'I dati di realtà e i pro/contro funzionano quando l’emozione è bassa (0-4). Quando è alta (8-10) la testa non riesce a ragionare e serve prima il corpo: non è un fallimento, è come funzionano le emozioni forti.' + (f.strategie.some(function (s) { return /^★/.test(s.nome); }) ? ' ★ = le strategie essenziali; le altre, se ho tempo.' : '')));
    if (!f.strategie.length) gruppo(p('', '…'), punti(3));
    var lettera = 0;
    B.FASI.forEach(function (fase) {
      var lista = f.strategie.filter(function (s) { return s.fase === fase[0]; });
      if (!lista.length) return;
      var col = { d04: 'verde', d57: 'ocra', d810: 'rosso' }[fase[0]] || '';
      var titoloFase = h('div', { class: 'fase-t ' + col }, fase[1].toUpperCase());
      lista.forEach(function (s, si) {
        var l = String.fromCharCode(97 + (lettera++ % 26));
        gruppo(si === 0 ? titoloFase : null, h('div', { class: 'strat-pdf' },
          h('div', { class: 'strat-h' }, b(l + ') ' + s.nome), T(s.rif) ? h('i', null, '  (' + s.rif + ')') : ''),
          T(s.quando) ? p('tight', b('Quando: '), s.quando) : '',
          s.passi.length ? p('tight', b('Come fare:')) : '',
          s.passi.map(function (x, i) { return h('div', { class: 'passo-p' }, (i + 1) + '.  ' + x); }),
          T(s.perche) ? p('tight', b('Perché mi aiuta: '), s.perche) : ''));
      });
    });

    /* obiettivi */
    var ob = f.obiettivi, pr = ob.principali.filter(function (x) { return T(x.testo) || x.passi.some(T); });
    var boxOb = h('div', { class: 'box giallo' }, b('I MIEI 3 OBIETTIVI PRINCIPALI'),
      (pr.length ? pr : [{ testo: '', scadenza: '', passi: [] }, { testo: '', scadenza: '', passi: [] }, { testo: '', scadenza: '', passi: [] }]).map(function (x, i) {
        return h('div', { class: 'ob' }, h('div', null, b((i + 1) + ') ' + entro(x.scadenza) + (T(x.testo) || '______________________________'))),
          x.passi.filter(T).map(function (s) { return h('div', { class: 'passo-ob' }, '☐ ' + s); }));
      }));
    gruppo(sez('Obiettivi', 'p-obiettivi'), p('piccolo', 'Specifici, realistici, con una scadenza e un modo per controllare.'), boxOb);
    var oc = ob.controllo && typeof ob.controllo === 'object' ? ob.controllo : { breve: [], medio: T(ob.controllo), lungo: '' };
    function righeCtr(l) { return (l || []).filter(function (x) { return T(x.testo); }).map(function (x) { return h('div', null, (x.fatto ? '☑ ' : '☐ ') + T(x.testo)); }); }
    var to = tabella([18, 50, 32], ['Quando', 'Cosa faccio', 'Come controllo se ci sono riuscita'],
      [[b('Breve termine'), T(ob.breve), righeCtr(oc.breve)], [b('Medio termine'), T(ob.medio), T(oc.medio)], [b('Lungo termine'), T(ob.lungo), T(oc.lungo)]], 'azzurro riga-alta');
    gruppo(h('div', { class: 'sub' }, 'Obiettivi in più, se ce la faccio'), to);

    /* revisione del giorno dopo */
    var rv = f.revisione;
    gruppo(sez('Revisione del giorno dopo', 'p-revisione'),
      p('piccolo', h('i', null, 'Se una regola è saltata, non è un fallimento: è un’informazione.')),
      p('', b('Cosa è successo')), T(rv.successo) ? p('ris', rv.successo) : punti(2),
      p('', b('Cosa ha funzionato')), T(rv.funzionato) ? p('ris', rv.funzionato) : punti(2),
      p('', b('Cosa non ha funzionato')), T(rv.nonFunzionato) ? p('ris', rv.nonFunzionato) : punti(2),
      p('', b('Cosa cambio la prossima volta')), T(rv.cambio) ? p('ris', rv.cambio) : punti(2),
      p('fonti', h('i', null, B.FONTI)));
    return G;
  }

  /* ---------- impaginazione per misura ---------- */
  function attendiImmagini(radice) {
    var l = [].slice.call(radice.querySelectorAll('img')).filter(function (i) { return !i.complete; });
    return Promise.all(l.map(function (i) { return new Promise(function (ok) { i.addEventListener('load', ok); i.addEventListener('error', ok); }); }));
  }
  function nuovaPagina(n) {
    var inn = h('div', { class: 'pg-in lavoro' });
    var pg = h('div', { class: 'pg pg-P' }, inn, h('div', { class: 'pg-num' }, 'Marea · ' + n));
    return { pg: pg, inn: inn, usato: 0 };
  }
  function impagina(gruppi, box) {
    var dentro = h('div', { class: 'pg-in lavoro' }), misura = h('div', { class: 'pg pg-P misura' }, dentro);
    box.appendChild(misura);
    var wrapG = gruppi.map(function (els) {
      return els.filter(function (e) { return e; }).map(function (e) {
        var w = h('div', { class: 'blk' + (e.tagName === 'TABLE' ? ' blk-t' : '') }, e); dentro.appendChild(w); return w;
      });
    });
    return attendiImmagini(misura).then(function () {
      var Hmax = (297 - 2 * 14 - 8) * PX, pagine = [], cur = nuovaPagina(3);
      function metti(w, alt) {
        if (cur.usato + alt > Hmax && cur.usato > 0) { pagine.push(cur); cur = nuovaPagina(3 + pagine.length); }
        var el = w.firstChild;
        if (cur.usato === 0 && el && el._th) {     /* riga di tabella in cima a una pagina nuova: si ripete l'intestazione */
          var th = h('div', { class: 'blk blk-t' }, el._th());
          dentro.appendChild(th); var ah = th.getBoundingClientRect().height; dentro.removeChild(th);
          cur.inn.appendChild(th); cur.usato += ah;
        }
        cur.inn.appendChild(w); cur.usato += alt;
      }
      /* blocchi più alti di una pagina: si dividono (solo testo semplice) prima di impaginare */
      var Hm = Hmax;
      wrapG.forEach(function (ws, gi) {
        var nuovi = [];
        ws.forEach(function (w) {
          var coda = [w.firstChild];
          if (w.getBoundingClientRect().height <= Hm || w.firstChild.tagName === 'TABLE') { nuovi.push(w); return; }
          var pezzi = [], guard = 0;
          while (coda.length && guard++ < 60) {
            var e = coda.shift(), t = h('div', { class: 'blk' }, e);
            dentro.appendChild(t);
            if (t.getBoundingClientRect().height <= Hm) { pezzi.push(t); continue; }
            var d = dividi(e);
            dentro.removeChild(t);
            if (!d) { dentro.appendChild(t); pezzi.push(t); continue; }
            coda.unshift(d[0], d[1]);
          }
          if (w.parentNode) w.parentNode.removeChild(w);
          pezzi.forEach(function (x) { nuovi.push(x); });
        });
        wrapG[gi] = nuovi;
      });
      var alt = new Map();
      wrapG.forEach(function (ws) { ws.forEach(function (w) { var cs = getComputedStyle(w); alt.set(w, w.getBoundingClientRect().height + parseFloat(cs.marginBottom || 0)); }); });
      wrapG.forEach(function (ws) {
        if (!ws.length) return;
        var tot = ws.reduce(function (s, w) { return s + alt.get(w); }, 0);
        if (tot <= Hmax) {
          if (cur.usato + tot > Hmax && cur.usato > 0) { pagine.push(cur); cur = nuovaPagina(3 + pagine.length); }
          ws.forEach(function (w) { cur.inn.appendChild(w); }); cur.usato += tot;
        } else ws.forEach(function (w) { metti(w, alt.get(w)); });
      });
      pagine.push(cur);
      box.removeChild(misura);
      return pagine.map(function (x) { return x.pg; });
    });
  }

  /* tutte le pagine, già nel DOM dentro il contenitore dato */
  function costruisci(f, box) {
    Mo.assicuraSerata(f);
    var p1 = paginaScheda(f), p2 = paginaSerata(f);
    box.appendChild(p1); box.appendChild(p2);
    return attendiImmagini(box).then(function () { return impagina(gruppiLavoro(f), box); }).then(function (rest) {
      rest.forEach(function (x) { box.appendChild(x); });
      return [].slice.call(box.querySelectorAll('.pg'));
    });
  }

  /* ---------- stampa sul computer ---------- */
  function stampa(f) {
    var box = document.getElementById('print');
    Marea.vuota(box);
    return costruisci(f, box).then(function () {
      return new Promise(function (ok) { setTimeout(function () { window.print(); ok(); }, 150); });
    });
  }
  function pulisciStampa() { var b0 = document.getElementById('print'); if (b0) Marea.vuota(b0); }

  /* ---------- PDF su iPhone ---------- */
  function caricaScript(src) {
    return new Promise(function (ok, ko) {
      var s = document.createElement('script'); s.src = src; s.onload = ok;
      s.onerror = function () { ko(new Error('Non riesco a caricare le librerie del PDF.')); };
      document.head.appendChild(s);
    });
  }
  function librerie() {
    if (window.html2canvas && window.jspdf) return Promise.resolve();
    return caricaScript('vendor/html2canvas.min.js').then(function () { return caricaScript('vendor/jspdf.umd.min.js'); });
  }
  function nomeFile() { return 'marea-' + Marea.iso() + '.pdf'; }
  /* sotto l'immagine di ogni pagina, il testo in forma invisibile: il PDF si può cercare e selezionare */
  function pulito(t) {
    var m = { '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', '…': '...', '→': '->', '☐': '[ ]', '☑': '[x]', '✓': ' ', '•': '-' };
    return String(t).replace(/[’‘“”–—…→☐☑✓•]/g, function (c) { return m[c]; }).replace(/[^\u0009\u000a\u0020-\u00ff]/g, ' ');
  }
  function testoInvisibile(doc, el) {
    try {
      var righe = doc.splitTextToSize(pulito(el.innerText || el.textContent || ''), 280);
      doc.setFontSize(2);
      doc.text(righe, 3, 3, { renderingMode: 'invisible', lineHeightFactor: 1 });
    } catch (e) { /* il PDF resta valido anche senza testo nascosto */ }
  }
  function creaPdf(f, avanza) {
    var box = h('div', { id: 'pdfBox' });
    document.body.appendChild(box);
    var doc = null;
    function chiudi() { if (box.parentNode) box.parentNode.removeChild(box); }
    return librerie().then(function () { return costruisci(f, box); }).then(function (pagine) {
      var i = 0;
      function prossima() {
        if (i >= pagine.length) return Promise.resolve();
        var el = pagine[i], land = el.classList.contains('pg-L'), fmt = land ? 'landscape' : 'portrait';
        if (avanza) avanza(i + 1, pagine.length);
        return window.html2canvas(el, { scale: 1.55, backgroundColor: '#ffffff', logging: false }).then(function (cv) {
          var w = land ? 297 : 210, hh = land ? 210 : 297;
          if (!doc) doc = new window.jspdf.jsPDF({ orientation: fmt, unit: 'mm', format: 'a4', compress: true }); else doc.addPage('a4', fmt);
          doc.addImage(cv.toDataURL('image/jpeg', 0.74), 'JPEG', 0, 0, w, hh);
          testoInvisibile(doc, el);
          cv.width = cv.height = 0; i++;
          return new Promise(function (ok) { setTimeout(ok, 30); }).then(prossima);
        });
      }
      return prossima();
    }).then(function () { chiudi(); return doc.output('blob'); }, function (e) { chiudi(); throw e; });
  }
  function condividi(blob, nome, msg) {
    var file = null; try { file = new File([blob], nome, { type: 'application/pdf' }); } catch (e) { /* niente */ }
    function scarica() {
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      msg('Il file ' + nome + ' è nei download.');
    }
    if (file && navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
      navigator.share({ files: [file], title: 'Marea' }).catch(function (e) { if (e && e.name !== 'AbortError') scarica(); });
    } else scarica();
  }
  function isIosApp() {
    if (navigator.standalone === true) return true;
    var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    try { return ios && window.matchMedia('(display-mode: standalone)').matches; } catch (e) { return false; }
  }

  return { costruisci: costruisci, stampa: stampa, pulisciStampa: pulisciStampa, creaPdf: creaPdf, condividi: condividi, nomeFile: nomeFile, isIosApp: isIosApp };
})();
