/* Marea – compilazione guidata: una domanda per schermata, salvataggio automatico, si può saltare. */
window.Marea = window.Marea || {};
Marea.Wizard = (function () {
  var h = Marea.h, UI = Marea.UI, B = Marea.Bib, Mo = Marea.Modello;
  var T = function (s) { return (s || '').trim(); };

  /* ---------- i passi ---------- */
  var STEPS = [
    { id: 'attivita', titolo: 'Cosa farò', fatto: function (f) { return !!(T(f.attivita.cosa) || T(f.attivita.con) || T(f.attivita.quando) || T(f.attivita.luogo)); } },
    { id: 'situazione', titolo: 'Cosa temo', fatto: function (f) { return !!T(f.situazione); } },
    { id: 'emozioni', titolo: 'Le emozioni', fatto: function (f) { return f.emozioni.scelte.length > 0 || !!T(f.emozioni.altre) || f.emozioni.adesso !== null; } },
    { id: 'corpo', titolo: 'Come mi accorgo che sale', fatto: function (f) { return f.corpo.scelti.length > 0 || !!T(f.corpo.libero); } },
    { id: 'conseguenze', titolo: 'Cosa temo che succeda', fatto: function (f) { return f.conseguenze.scelte.length > 0 || !!T(f.conseguenze.altre); } },
    { id: 'rimuginio', titolo: 'Il rimuginio', fatto: function (f) { return f.pensieri.some(function (p) { return T(p.testo); }); } },
    { id: 'fatti', titolo: 'Dati di realtà', fatto: function (f) { return f.pensieri.some(function (p) { return T(p.fatti); }) || !!T(f.fraseFatti); } },
    { id: 'giustificate', titolo: 'Le emozioni sono giustificate?', fatto: function (f) { return Object.keys(f.giustificate).some(function (k) { return f.giustificate[k] && (f.giustificate[k].esito || T(f.giustificate[k].perche)); }); } },
    { id: 'volte', titolo: 'Le volte precise', fatto: function (f) { return f.volteA.length + f.volteB.length > 0; } },
    { id: 'confronto', titolo: 'Confronto con il passato', fatto: function (f) { return f.confronto.some(T); } },
    { id: 'insieme', titolo: 'E INSIEME', fatto: function (f) { return f.insieme.some(T); } },
    { id: 'procontro', titolo: 'PRO/CONTRO', fatto: function (f) { return f.procontro.length > 0; } },
    { id: 'obiettivi', titolo: 'Gli obiettivi', fatto: function (f) { var o = f.obiettivi; return o.principali.some(function (p) { return T(p.testo); }) || !!(T(o.breve) || T(o.medio) || T(o.lungo)); } },
    { id: 'strategie', titolo: 'Le strategie', fatto: function (f) { return f.strategie.length > 0; } },
    { id: 'serata', titolo: 'La serata in una pagina', fatto: function (f) { return !!f.serata; } }
  ];

  function indiceStep(id) { for (var i = 0; i < STEPS.length; i++) if (STEPS[i].id === id) return i; return 0; }

  /* ---------- una lista di righe modificabili (aggiungi, togli) ---------- */
  function listaCard(ctx, lista, creaVuoto, disegna, etAggiungi, vuota) {
    var box = h('div', { class: 'lista' });
    function giu() {
      Marea.vuota(box);
      if (!lista.length && vuota) box.appendChild(UI.nota(vuota, 'dolce'));
      lista.forEach(function (it, i) {
        var card = h('div', { class: 'cardrow' });
        card.appendChild(disegna(it, i));
        card.appendChild(h('button', { type: 'button', class: 'btn btn-ghost piccolo', 'aria-label': 'Togli la riga ' + (i + 1),
          onclick: function () { lista.splice(i, 1); ctx.cambia(); giu(); } }, 'Togli'));
        box.appendChild(card);
      });
      box.appendChild(UI.bottone(etAggiungi, function () {
        lista.push(creaVuoto()); ctx.cambia(); giu();
        var u = box.querySelectorAll('.cardrow'), l = u[u.length - 1];
        if (l) { var c = l.querySelector('textarea,input'); if (c) c.focus(); }
      }, 'btn-ghost'));
    }
    giu();
    return box;
  }

  /* ---------- render dei passi: ognuno ritorna un nodo ---------- */
  var R = {};

  R.attivita = function (f, ctx) {
    var a = f.attivita;
    return h('div', null,
      UI.campo('Cosa farò', 'Descrivi l’attività: non solo il luogo, ma cosa succede.', a.cosa, function (v) { a.cosa = v; ctx.cambia(); }),
      UI.campo('Con chi', null, a.con, function (v) { a.con = v; ctx.cambia(); }, { breve: true, ph: 'colleghi, amici, famiglia…' }),
      UI.campo('Quando', null, a.quando, function (v) { a.quando = v; ctx.cambia(); }, { breve: true, ph: 'giorno e orario' }),
      UI.campo('Dove', null, a.luogo, function (v) { a.luogo = v; ctx.cambia(); }, { breve: true }));
  };

  R.situazione = function (f, ctx) {
    return h('div', null,
      UI.campo('Temo di…', 'La situazione che mi preoccupa, con parole mie. Va bene anche una frase sola.', f.situazione, function (v) { f.situazione = v; ctx.cambia(); }, { righe: 5 }));
  };

  R.emozioni = function (f, ctx) {
    var e = f.emozioni;
    return h('div', null,
      h('p', { class: 'et' }, 'Quali emozioni sento, o temo di sentire?'),
      UI.chips(B.EMOZIONI, e.scelte, ctx.cambia),
      UI.campo('Un’altra emozione', null, e.altre, function (v) { e.altre = v; ctx.cambia(); }, { breve: true }),
      UI.scala('Quanto sono intense adesso (0-10)', e.adesso, function (v) { e.adesso = v; ctx.cambia(); }),
      UI.scala('Quanto temo che saranno (0-10)', e.temo, function (v) { e.temo = v; ctx.cambia(); }),
      UI.nota('Se non so dare un nome a quello che provo, va bene: parto dal corpo e dal numero.', 'dolce'));
  };

  R.corpo = function (f, ctx) {
    var c = f.corpo, box = h('div', null, UI.nota('Cosa succede nel corpo quando l’emozione sta salendo? Scelgo quello che riconosco.'));
    B.SEGNALI.forEach(function (fam) {
      box.appendChild(h('h3', null, fam.nome));
      box.appendChild(UI.chips(fam.voci, c.scelti, ctx.cambia));
    });
    box.appendChild(UI.campo('I miei segnali', null, c.libero, function (v) { c.libero = v; ctx.cambia(); }));
    box.appendChild(UI.nota('Se non so dare un nome a quello che provo, va bene: parto dal corpo e dal numero.', 'dolce'));
    return box;
  };

  R.conseguenze = function (f, ctx) {
    var c = f.conseguenze, dett = h('div');
    if (!c.dettagli || typeof c.dettagli !== 'object') c.dettagli = {};
    c.scelte = c.scelte.filter(function (id) { return id !== 'sostanze'; });
    if (!c.stati || typeof c.stati !== 'object') c.stati = {};      /* i fogli vecchi senza stato: tutte «sì» */
    function disegnaDettagli() {
      Marea.vuota(dett);
      c.scelte.forEach(function (id) {
        var conf = c.stati[id] === 'confermare';
        var tasto = h('button', { type: 'button', class: 'chip piccolo-chip', 'aria-pressed': conf ? 'true' : 'false' }, 'Da confermare');
        tasto.addEventListener('click', function () {
          var on = tasto.getAttribute('aria-pressed') !== 'true';
          tasto.setAttribute('aria-pressed', on ? 'true' : 'false');
          if (on) c.stati[id] = 'confermare'; else delete c.stati[id];
          ctx.cambia();
        });
        dett.appendChild(h('div', { class: 'cardrow' }, h('p', { class: 'et' }, B.etichetta(B.CONSEGUENZE, id)),
          UI.campo('Dettaglio (facoltativo)', null, c.dettagli[id] || '', function (v) { c.dettagli[id] = v; ctx.cambia(); }, { breve: true }),
          tasto, h('p', { class: 'aiuto' }, 'Tocca «Da confermare» se non sei ancora sicura che succeda: lo ritrovi segnato nel foglio.')));
      });
    }
    disegnaDettagli();
    return h('div', null, h('p', { class: 'et' }, 'Cosa temo che succeda?'), UI.chips(B.CONSEGUENZE, c.scelte, function () { ctx.cambia(); disegnaDettagli(); }), dett,
      UI.campo('Altro', null, c.altre, function (v) { c.altre = v; ctx.cambia(); }, { righe: 3 }),
      UI.nota('Scegliere una voce non vuol dire che succederà: serve a prepararmi.', 'dolce'));
  };

  R.rimuginio = function (f, ctx) {
    var spiega = h('details', { class: 'dett' }, h('summary', null, 'Che tipi di pensiero ci sono?'),
      h('ul', null, B.TRAPPOLE.map(function (t) { return h('li', null, h('b', null, t[1] + ': '), t[2]); })));
    return h('div', null,
      UI.nota('Scrivo i pensieri che girano, così smettono di girare nel vuoto. Accanto metto che emozione accendono e di che tipo sono.'),
      h('p', { class: 'frase' }, '«È un pensiero, non un fatto.»'), spiega,
      listaCard(ctx, f.pensieri, function () { return { id: Marea.uid(), testo: '', emozioni: '', trappole: [], fatti: '' }; }, function (p) {
        return h('div', null,
          UI.campo('Il pensiero', null, p.testo, function (v) { p.testo = v; ctx.cambia(); }, { righe: 2 }),
          UI.campo('Le emozioni che accende', null, p.emozioni, function (v) { p.emozioni = v; ctx.cambia(); }, { breve: true }),
          h('p', { class: 'et' }, 'Tipo di pensiero'),
          UI.chips(B.TRAPPOLE.map(function (t) { return [t[0], t[1]]; }), p.trappole, ctx.cambia));
      }, 'Aggiungi un pensiero', 'Ancora nessun pensiero. Puoi saltare questo passo.'));
  };

  R.fatti = function (f, ctx) {
    var box = h('div', null,
      UI.nota('Separo ciò che è successo davvero da ciò che penso sia successo. Qui non c’è una risposta giusta da trovare, e nessuno dice che mi sbaglio.'),
      UI.nota('I dati di realtà funzionano a emozione bassa. Quando è alta (8-10) la testa non riesce a ragionare e si parte dal corpo: non è un fallimento, è come funzionano le emozioni forti.', 'avviso'));
    if (!f.pensieri.length) box.appendChild(UI.nota('Prima scrivi almeno un pensiero nel passo «Il rimuginio». Puoi saltare questo passo.', 'dolce'));
    f.pensieri.forEach(function (p, i) {
      box.appendChild(h('div', { class: 'cardrow' },
        h('p', { class: 'et' }, 'Il pensiero dice…'), h('p', { class: 'cita' }, p.testo ? Marea.virg(p.testo) : '(pensiero ' + (i + 1) + ' senza testo)'),
        UI.campo('I fatti dicono…', null, p.fatti, function (v) { p.fatti = v; ctx.cambia(); })));
    });
    box.appendChild(UI.campo('I fatti che trovo io', 'Altri fatti che mi vengono in mente, anche senza un pensiero collegato.', f.fattiTrovati, function (v) { f.fattiTrovati = v; ctx.cambia(); }));
    box.appendChild(UI.campo('Cosa mi dicono questi fatti?', null, f.cosaDicono, function (v) { f.cosaDicono = v; ctx.cambia(); }));
    box.appendChild(UI.campo('Una frase corta con i fatti, da ripetermi', 'Breve e vera: la userò nella serata in una pagina.', f.fraseFatti, function (v) { f.fraseFatti = v; ctx.cambia(); }, { righe: 2 }));
    return box;
  };

  R.giustificate = function (f, ctx) {
    var box = h('div', null, UI.nota('Le emozioni sono vere per me. Guardo i fatti e decido come agire: per ogni emozione segno se è giustificata dai fatti, se non lo è o se la devo ancora guardare.'));
    var voci = f.emozioni.scelte.map(function (id) { return [id, B.etichetta(B.EMOZIONI, id)]; });
    if (T(f.emozioni.altre)) voci.push(['altra', T(f.emozioni.altre)]);
    if (!voci.length) box.appendChild(UI.nota('Scegli prima le emozioni nel passo «Le emozioni». Puoi saltare questo passo.', 'dolce'));
    voci.forEach(function (v) {
      var g = f.giustificate[v[0]] || (f.giustificate[v[0]] = { esito: '', perche: '' });
      var ordine = ['si', 'no', 'parte'];
      var gr = h('div', { class: 'tre', role: 'radiogroup', 'aria-label': 'Cosa dicono i fatti su: ' + v[1] });
      [['si', 'Giustificata dai fatti'], ['no', 'Non dai fatti'], ['parte', 'Da guardare']].forEach(function (o) {
        var b = h('button', { type: 'button', role: 'radio', class: 'chip', 'aria-checked': g.esito === o[0] ? 'true' : 'false' }, o[1]);
        b.addEventListener('click', function () {
          g.esito = g.esito === o[0] ? '' : o[0];
          [].forEach.call(gr.children, function (x, i) { x.setAttribute('aria-checked', g.esito === ordine[i] ? 'true' : 'false'); });
          ctx.cambia();
        });
        gr.appendChild(b);
      });
      box.appendChild(h('div', { class: 'cardrow' }, h('h3', null, '→ ' + v[1]), gr,
        UI.campo('Perché', null, g.perche, function (x) { g.perche = x; ctx.cambia(); }, { righe: 2 })));
    });
    return box;
  };

  R.volte = function (f, ctx) {
    var cont = h('p', { class: 'nota', 'aria-live': 'polite' });
    function conta() { cont.textContent = 'Righe nella tabella A: ' + f.volteA.length + ' · nella tabella B: ' + f.volteB.length + '. «Tutte le volte» è un fatto o un’emozione?'; }
    function cambia() { conta(); ctx.cambia(); }
    var c2 = { cambia: cambia };
    conta();
    return h('div', null,
      UI.nota('Quello che provo è vero. Per vedere i fatti scrivo le volte una per una, quando la mia emozione è bassa (0-4), non nel momento difficile.'),
      h('h3', null, 'A. Le volte che confermano il pensiero difficile'),
      listaCard(c2, f.volteA, function () { return { quando: '', cosa: '', visto: '', pensato: '' }; }, function (r) {
        return h('div', null, UI.campo('Quando (data o periodo)', null, r.quando, function (v) { r.quando = v; cambia(); }, { breve: true }),
          UI.campo('Cosa è successo esattamente', null, r.cosa, function (v) { r.cosa = v; cambia(); }, { righe: 2 }),
          UI.campo('Cosa ho visto o sentito', null, r.visto, function (v) { r.visto = v; cambia(); }, { righe: 2 }),
          UI.campo('Cosa ho pensato', null, r.pensato, function (v) { r.pensato = v; cambia(); }, { righe: 2 }));
      }, 'Aggiungi una volta (A)'),
      h('h3', null, 'B. Le volte che vanno nel verso opposto'),
      listaCard(c2, f.volteB, function () { return { quando: '', cosa: '' }; }, function (r) {
        return h('div', null, UI.campo('Quando', null, r.quando, function (v) { r.quando = v; cambia(); }, { breve: true }),
          UI.campo('Cosa è successo', null, r.cosa, function (v) { r.cosa = v; cambia(); }, { righe: 2 }));
      }, 'Aggiungi una volta (B)'),
      UI.nota('Quando ho paura, la memoria tiene soprattutto le volte che confermano la paura e lascia indietro le altre. Non è colpa mia: è come funziona la paura.', 'dolce'),
      cont);
  };

  R.confronto = function (f, ctx) {
    var box = h('div', null, UI.nota('Ripenso a quando è già successo, per capire come potrebbe andare questa volta: cosa è uguale, cosa è diverso.'));
    B.CONFRONTO.forEach(function (q, i) { box.appendChild(UI.campo(q, null, f.confronto[i], function (v) { f.confronto[i] = v; ctx.cambia(); }, { righe: 2 })); });
    return box;
  };

  R.insieme = function (f, ctx) {
    var box = h('div', null,
      UI.nota('Due cose vere insieme, unite da una «E»: non si escludono. Posso partire da questi esempi o scrivere i miei.'),
      UI.riquadro('Esempi', h('ul', null, B.INSIEME.map(function (x) { return h('li', null, x); })), 'insieme'));
    f.insieme.forEach(function (t, i) {
      box.appendChild(UI.campo('Frase ' + (i + 1), null, t, function (v) { f.insieme[i] = v; ctx.cambia(); }, { righe: 2, ph: B.INSIEME[i] }));
    });
    return box;
  };

  /* PRO/CONTRO: righe con voce, emozione, punteggio; totali in diretta */
  function righeVoci(ctx, lista, aggiorna) {
    return listaCard({ cambia: function () { ctx.cambia(); aggiorna(); } }, lista, Mo.voce, function (v) {
      var inp = UI.campo('Voce', null, v.testo, function (x) { v.testo = x; ctx.cambia(); }, { breve: true });
      var em = UI.campo('Emozione', null, v.emo, function (x) { v.emo = x; ctx.cambia(); }, { breve: true });
      em.querySelector('input').setAttribute('list', 'emo-lista');
      var pid = UI.nid(), sel = UI.punti(v.punti, function (x) { v.punti = x; ctx.cambia(); aggiorna(); });
      sel.id = pid;
      return h('div', null, inp, em, h('div', { class: 'campo' }, h('label', { for: pid, class: 'et' }, 'Punti (1-10)'), sel));
    }, 'Aggiungi una voce');
  }
  R.procontro = function (f, ctx) {
    var box = h('div', null,
      UI.nota('Do un punteggio da 1 a 10 a ogni voce (quanto pesa per me) e i totali si calcolano da soli. Non si cerca la risposta giusta: si guarda il quadro intero.'),
      h('datalist', { id: 'emo-lista' }, B.EMOZIONI.map(function (e) { return h('option', { value: e[1] }); })));
    var elenco = h('div');
    function disegna() {
      Marea.vuota(elenco);
      if (!f.procontro.length) elenco.appendChild(UI.nota('Ancora nessun PRO/CONTRO. Puoi saltare questo passo.', 'dolce'));
      f.procontro.forEach(function (pc, i) { elenco.appendChild(cartaPC(f, ctx, pc, i, disegna)); });
    }
    disegna();
    box.appendChild(elenco);
    box.appendChild(h('div', { class: 'riga-pulsanti' },
      UI.bottone('Aggiungi un PRO/CONTRO semplice', function () { f.procontro.push(Mo.nuovoProContro('semplice')); ctx.cambia(); disegna(); }, 'btn-ghost'),
      UI.bottone('Aggiungi un PRO/CONTRO a quadrante', function () { f.procontro.push(Mo.nuovoProContro('quadrante')); ctx.cambia(); disegna(); }, 'btn-ghost')));
    return box;
  };
  function cartaPC(f, ctx, pc, i, ridisegna) {
    var quad = pc.tipo === 'quadrante';
    var tot = h('div', { class: 'totali', 'aria-live': 'polite' });
    function aggiorna() {
      var t = Mo.totali(pc);
      tot.textContent = quad
        ? 'Totali · ' + (pc.titolo || 'Opzione A') + ': PRO ' + t.aPro + ', CONTRO ' + t.aContro + ' · ' + (pc.titoloB || 'Opzione B') + ': PRO ' + t.bPro + ', CONTRO ' + t.bContro
        : 'Totale PRO ' + t.aPro + ' · Totale CONTRO ' + t.aContro;
    }
    aggiorna();
    return h('div', { class: 'cardrow pc' },
      h('h3', null, 'PRO/CONTRO ' + (i + 1) + (quad ? ' · a quadrante' : ' · semplice')),
      UI.campo(quad ? 'Prima opzione' : 'Cosa sto valutando', null, pc.titolo, function (v) { pc.titolo = v; ctx.cambia(); aggiorna(); }, { breve: true }),
      quad ? UI.campo('Seconda opzione', null, pc.titoloB, function (v) { pc.titoloB = v; ctx.cambia(); aggiorna(); }, { breve: true }) : null,
      h('h4', null, quad ? 'PRO della prima opzione' : 'PRO'), righeVoci(ctx, pc.a.pro, aggiorna),
      h('h4', null, quad ? 'CONTRO della prima opzione' : 'CONTRO'), righeVoci(ctx, pc.a.contro, aggiorna),
      quad ? [h('h4', null, 'PRO della seconda opzione'), righeVoci(ctx, pc.b.pro, aggiorna), h('h4', null, 'CONTRO della seconda opzione'), righeVoci(ctx, pc.b.contro, aggiorna)] : null,
      tot,
      UI.campo('Cosa vedo', null, pc.vedo, function (v) { pc.vedo = v; ctx.cambia(); }, { righe: 2 }),
      UI.campo('Scelgo di…', null, pc.scelgo, function (v) { pc.scelgo = v; ctx.cambia(); }, { righe: 2 }),
      h('button', { type: 'button', class: 'btn btn-ghost piccolo', onclick: function () {
        UI.conferma('Togliere questo PRO/CONTRO?', 'Le voci scritte qui si perdono.', 'Togli', true).then(function (ok) { if (ok) { f.procontro.splice(i, 1); ctx.cambia(); ridisegna(); } });
      } }, 'Togli questo PRO/CONTRO'));
  }

  R.obiettivi = function (f, ctx) {
    var o = f.obiettivi, box = h('div', null, UI.nota('Obiettivi specifici, realistici, con una scadenza e un modo per controllare.'), h('h3', null, 'I miei 3 obiettivi principali'));
    o.principali.forEach(function (p, i) {
      box.appendChild(h('div', { class: 'cardrow' }, h('h4', null, 'Obiettivo ' + (i + 1)),
        UI.campo('Cosa voglio fare', null, p.testo, function (v) { p.testo = v; ctx.cambia(); }, { righe: 2 }),
        UI.campo('Entro quando', null, p.scadenza, function (v) { p.scadenza = v; ctx.cambia(); }, { breve: true }),
        p.passi.map(function (s, k) { return UI.campo('Micro-passo ' + (k + 1), null, s, function (v) { p.passi[k] = v; ctx.cambia(); }, { breve: true }); })));
    });
    box.appendChild(h('h3', null, 'Obiettivi in più, se ce la faccio'));
    box.appendChild(UI.campo('A breve termine', null, o.breve, function (v) { o.breve = v; ctx.cambia(); }));
    box.appendChild(UI.campo('A medio termine', null, o.medio, function (v) { o.medio = v; ctx.cambia(); }));
    box.appendChild(UI.campo('A lungo termine', null, o.lungo, function (v) { o.lungo = v; ctx.cambia(); }));
    var oc = o.controllo;
    box.appendChild(h('h3', null, 'Come controllo se ci sono riuscita'));
    box.appendChild(h('p', { class: 'et' }, 'Breve termine: lista di controllo'));
    var lista = h('div');
    function disegnaLista() {
      Marea.vuota(lista);
      oc.breve.forEach(function (v, i) {
        var cb = h('input', { type: 'checkbox', 'aria-label': 'Fatto' }); cb.checked = !!v.fatto;
        cb.addEventListener('change', function () { v.fatto = cb.checked; ctx.cambia(); });
        lista.appendChild(h('div', { class: 'cardrow' }, h('label', { class: 'piccolo' }, cb, ' Fatto'),
          UI.campo('Voce ' + (i + 1), null, v.testo, function (x) { v.testo = x; ctx.cambia(); }, { breve: true }),
          h('button', { type: 'button', class: 'btn btn-ghost piccolo', onclick: function () { oc.breve.splice(i, 1); ctx.cambia(); disegnaLista(); } }, 'Togli questa voce')));
      });
      lista.appendChild(h('button', { type: 'button', class: 'btn btn-ghost piccolo', onclick: function () { oc.breve.push({ testo: '', fatto: false }); ctx.cambia(); disegnaLista(); } }, 'Aggiungi una voce'));
    }
    disegnaLista(); box.appendChild(lista);
    box.appendChild(UI.campo('Medio termine: come controllo', null, oc.medio, function (v) { oc.medio = v; ctx.cambia(); }, { righe: 3 }));
    box.appendChild(UI.campo('Lungo termine: come controllo', null, oc.lungo, function (v) { oc.lungo = v; ctx.cambia(); }, { righe: 3 }));
    return box;
  };

  /* biblioteca delle strategie: scelgo, poi modifico il testo per questo foglio */
  R.strategie = function (f, ctx) {
    var box = h('div', null,
      UI.nota('Scelgo le strategie che mi sembrano fattibili. Ogni testo si può modificare, solo per questo foglio.'),
      UI.nota('I dati di realtà funzionano a emozione bassa. A 8-10 si parte dal corpo, e questo non è un fallimento.', 'avviso'));
    var corpo = h('div');
    box.appendChild(corpo);
    function disegna() {
      Marea.vuota(corpo);
      B.FASI.forEach(function (fase) {
        var det = h('details', { class: 'dett fase', open: true }, h('summary', null, fase[1]));
        var tutte = B.STRATEGIE.filter(function (s) { return s.fase === fase[0]; }).map(function (s) {
          return { lib: s, sc: f.strategie.filter(function (x) { return x.sid === s.id; })[0] || null };
        });
        f.strategie.filter(function (s) { return s.fase === fase[0] && s.sid.indexOf('mia-') === 0; }).forEach(function (s) { tutte.push({ lib: null, sc: s }); });
        tutte.forEach(function (x) { det.appendChild(cartaStrategia(f, ctx, x, disegna)); });
        det.appendChild(UI.bottone('Aggiungi una mia strategia', function () {
          f.strategie.push({ sid: 'mia-' + Marea.uid(), fase: fase[0], nome: 'La mia strategia', rif: '', quando: '', passi: [''], perche: '', azione: '' });
          ctx.cambia(); disegna();
        }, 'btn-ghost'));
        corpo.appendChild(det);
      });
    }
    disegna();
    return box;
  };
  function cartaStrategia(f, ctx, x, ridisegna) {
    var s = x.sc, lib = x.lib, nome = s ? s.nome : lib.nome, rif = s ? s.rif : lib.rif;
    var c = h('div', { class: 'strat' + (s ? ' scelta' : '') });
    var tasto = h('button', { type: 'button', class: 'chip', 'aria-pressed': s ? 'true' : 'false' }, s ? '✓ Scelta' : 'Aggiungi');
    tasto.addEventListener('click', function () {
      if (s) f.strategie = f.strategie.filter(function (y) { return y !== s; });
      else f.strategie.push(Mo.daBib(lib.id));
      ctx.cambia(); ridisegna();
    });
    var imgs = (Marea.ImmaginiStrategia[(s ? s.sid : lib.id)] || []).map(function (n) { return Marea.img(n, 'strat-img'); });
    c.appendChild(h('div', { class: 'strat-t' }, h('div', null, h('h3', null, nome), rif ? h('p', { class: 'rif' }, rif) : null), tasto));
    if (imgs.length) c.appendChild(h('div', { class: 'strat-imgs' }, imgs));
    if (!s) {
      c.appendChild(h('details', { class: 'dett' }, h('summary', null, 'Anteprima'), h('p', null, lib.quando),
        h('ol', null, lib.passi.map(function (p) { return h('li', null, p); })), h('p', null, h('i', null, 'Perché aiuta: ' + lib.perche))));
      return c;
    }
    c.appendChild(h('details', { class: 'dett' }, h('summary', null, 'Leggi e modifica'),
      UI.campo('Nome', null, s.nome, function (v) { s.nome = v; ctx.cambia(); }, { breve: true }),
      UI.campo('Quando', null, s.quando, function (v) { s.quando = v; ctx.cambia(); }),
      UI.campo('Come fare (un passo per riga)', null, s.passi.join('\n'), function (v) { s.passi = v.split('\n').filter(function (r) { return r.trim(); }); ctx.cambia(); }, { righe: 7 }),
      UI.campo('Perché mi aiuta', null, s.perche, function (v) { s.perche = v; ctx.cambia(); }),
      UI.campo('In breve, per la serata in una pagina', 'Una riga: compare nel termometro.', s.azione, function (v) { s.azione = v; ctx.cambia(); }, { breve: true })));
    return c;
  }

  /* ---------- la serata in una pagina: modifica ---------- */
  function avvisoMale(s) {
    return h('div', { class: 'riquadro male' }, h('b', null, 'Se penso di farmi del male: '),
      'metto lontano ciò che potrei usare, vado dove ci sono altre persone, chiamo il numero di emergenza' + (s && T(s.emergenza) ? ' (' + T(s.emergenza) + ')' : '') + '. Se l’impulso è farmi del male, non resto sola.');
  }
  function serataEditor(f, ctx) {
    var s = Mo.assicuraSerata(f);
    function mod() { s.modificata = true; ctx.cambia(); }
    var box = h('div', { class: 'serata-ed' },
      UI.nota('Generata dalle tue scelte: puoi modificarla. Al massimo 3 azioni per fascia.'),
      UI.campo('Segnali del corpo che mi avvisano', null, s.segnali, function (v) { s.segnali = v; mod(); }, { righe: 2 }));
    box.appendChild(h('h3', null, 'Il mio termometro, da 0 a 10'));
    B.FASCE.forEach(function (fa, i) {
      var sf = s.fasce[i];
      var b = h('div', { class: 'banda ' + fa.id }, h('h4', null, Marea.img(Marea.ImmaginiFascia[fa.id], 'illu-fascia'), fa.nome + ' · ' + fa.titolo));
      [0, 1, 2].forEach(function (k) {
        b.appendChild(UI.campo('Cosa faccio ' + (k + 1), null, sf.fai[k] || '', function (v) { sf.fai[k] = v; mod(); }, { breve: true }));
      });
      [0, 1, 2].forEach(function (j) {
        b.appendChild(UI.campo('Cosa NON faccio ' + (j + 1), null, sf.non[j] || '', function (v) { sf.non[j] = v; mod(); }, { breve: true }));
      });
      box.appendChild(b);
    });
    box.appendChild(UI.campo('Messaggio-segnale', null, s.messaggio, function (v) { s.messaggio = v; ctx.cambia(); }, { breve: true }));
    box.appendChild(UI.campo('Orario', null, s.orario, function (v) { s.orario = v; ctx.cambia(); }, { breve: true }));
    box.appendChild(UI.campo('Numero di emergenza', null, s.emergenza, function (v) { s.emergenza = v; ctx.cambia(); }, { breve: true }));
    box.appendChild(UI.campo('La mia frase dei fatti', null, s.frase, function (v) { s.frase = v; mod(); }, { righe: 2 }));
    box.appendChild(UI.bottone('Rigenera dalle mie scelte', function () {
      UI.conferma('Rigenerare la serata?', 'Segnali, azioni e frase tornano a quelli delle tue scelte. Messaggio, orario e numero restano.', 'Rigenera').then(function (ok) {
        if (ok) { f.serata = Mo.generaSerata(f, s); ctx.cambia(); ctx.ridisegna(); }
      });
    }, 'btn-ghost'));
    box.appendChild(avvisoMale(s));
    return box;
  }
  R.serata = function (f, ctx) { return serataEditor(f, ctx); };

  /* ---------- schermata con avanti/indietro ---------- */
  function mostra(radice, f, indice, azioni) {
    var step = STEPS[indice];
    var ctx = {
      cambia: function () {
        f.modificato = Marea.iso();
        var k = f.saltati.indexOf(step.id); if (k >= 0) f.saltati.splice(k, 1);
        Marea.Store.salva();
      },
      ridisegna: function () { mostra(radice, f, indice, azioni); }
    };
    Marea.vuota(radice);
    var ultimo = indice === STEPS.length - 1;
    radice.appendChild(h('div', { class: 'passo' },
      h('p', { class: 'avanz' }, 'Passo ' + (indice + 1) + ' di ' + STEPS.length),
      h('div', { class: 'barra', role: 'progressbar', 'aria-valuemin': '1', 'aria-valuemax': String(STEPS.length), 'aria-valuenow': String(indice + 1) },
        h('span', { style: 'width:' + Math.round((indice + 1) / STEPS.length * 100) + '%' })),
      Marea.img('p-' + step.id, 'illu-passo'),
      h('h1', { id: 'titolo-passo', tabindex: '-1' }, step.titolo),
      R[step.id](f, ctx),
      h('div', { class: 'nav-passi' },
        h('button', { type: 'button', class: 'btn btn-ghost', disabled: indice === 0, onclick: function () { azioni.vai(indice - 1); } }, 'Indietro'),
        h('button', { type: 'button', class: 'btn btn-ghost', onclick: function () {
          if (!step.fatto(f) && f.saltati.indexOf(step.id) < 0) { f.saltati.push(step.id); Marea.Store.salva(); }
          ultimo ? azioni.fine() : azioni.vai(indice + 1);
        } }, 'Salta'),
        h('button', { type: 'button', class: 'btn', onclick: function () { ultimo ? azioni.fine() : azioni.vai(indice + 1); } }, ultimo ? 'Fine' : 'Avanti'))));
    var t = document.getElementById('titolo-passo'); if (t) t.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  return { STEPS: STEPS, indiceStep: indiceStep, mostra: mostra, serataEditor: serataEditor, avvisoMale: avvisoMale };
})();
