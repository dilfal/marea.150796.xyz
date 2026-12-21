/* Marea – il foglio: struttura dei dati, totali dei PRO/CONTRO, serata in una pagina generata, esempio neutro. */
window.Marea = window.Marea || {};
Marea.Modello = (function () {
  var B = Marea.Bib;

  function vuoto(titolo) {
    var oggi = Marea.iso();
    return {
      id: Marea.uid(), titolo: titolo || 'Nuovo foglio', data: '', stato: 'preparare', creato: oggi, modificato: oggi, nome: '',
      attivita: { cosa: '', con: '', quando: '', luogo: '' },
      situazione: '',
      emozioni: { scelte: [], altre: '', adesso: null, temo: null },
      corpo: { scelti: [], libero: '' },
      conseguenze: { scelte: [], altre: '', dettagli: {}, stati: {} },
      pensieri: [],
      fraseFatti: '', fattiTrovati: '', cosaDicono: '',
      giustificate: {},
      volteA: [], volteB: [],
      confronto: B.CONFRONTO.map(function () { return ''; }),
      insieme: ['', '', ''],
      procontro: [],
      obiettivi: { principali: [0, 1, 2].map(function () { return { testo: '', scadenza: '', passi: ['', '', ''] }; }), breve: '', medio: '', lungo: '', controllo: { breve: [], medio: '', lungo: '' } },
      strategie: [],
      serata: null,
      revisione: { successo: '', funzionato: '', nonFunzionato: '', cambio: '', data: '' },
      saltati: []
    };
  }
  /* i dati importati o vecchi si completano con i valori di base (mai un errore per un campo mancante) */
  function normalizza(f) {
    var base = vuoto(f && f.titolo), k;
    for (k in base) if (!(k in f) || f[k] === null || f[k] === undefined) f[k] = base[k];
    ['attivita', 'emozioni', 'corpo', 'conseguenze', 'obiettivi', 'revisione'].forEach(function (c) {
      if (typeof f[c] !== 'object') f[c] = base[c];
      for (k in base[c]) if (!(k in f[c])) f[c][k] = base[c][k];
    });
    ['pensieri', 'volteA', 'volteB', 'procontro', 'strategie', 'saltati', 'confronto', 'insieme'].forEach(function (c) {
      if (!Array.isArray(f[c])) f[c] = base[c];
    });
    while (f.confronto.length < B.CONFRONTO.length) f.confronto.push('');
    while (f.insieme.length < 3) f.insieme.push('');
    if (typeof f.giustificate !== 'object') f.giustificate = {};
    var oc = f.obiettivi.controllo;      /* i fogli vecchi avevano un solo testo: va nel campo Medio */
    if (typeof oc === 'string') oc = f.obiettivi.controllo = { breve: [], medio: oc, lungo: '' };
    if (!oc || typeof oc !== 'object') oc = f.obiettivi.controllo = { breve: [], medio: '', lungo: '' };
    if (!Array.isArray(oc.breve)) oc.breve = [];
    oc.breve = oc.breve.map(function (x) { return typeof x === 'string' ? { testo: x, fatto: false } : { testo: String((x && x.testo) || ''), fatto: !!(x && x.fatto) }; });
    oc.medio = String(oc.medio || ''); oc.lungo = String(oc.lungo || '');
    return f;
  }

  function voce() { return { testo: '', emo: '', punti: null }; }
  function nuovoProContro(tipo) {
    return { id: Marea.uid(), tipo: tipo || 'semplice', titolo: '', titoloB: '',
      a: { pro: [voce(), voce()], contro: [voce(), voce()] }, b: { pro: [voce(), voce()], contro: [voce(), voce()] }, vedo: '', scelgo: '' };
  }
  function somma(lista) {
    return (lista || []).reduce(function (t, v) { var n = parseInt(v && v.punti, 10); return t + (n >= 1 && n <= 10 ? n : 0); }, 0);
  }
  function totali(pc) {
    return { aPro: somma(pc.a.pro), aContro: somma(pc.a.contro), bPro: somma(pc.b.pro), bContro: somma(pc.b.contro) };
  }

  function daBib(id) {
    var s = B.strategia(id);
    if (!s) return null;
    return { sid: s.id, fase: s.fase, nome: s.nome, rif: s.rif, quando: s.quando, passi: s.passi.slice(), perche: s.perche, azione: s.azione || '' };
  }
  function haStrategia(f, id) { return f.strategie.some(function (s) { return s.sid === id; }); }

  var FAI = {
    verde: ['Resto nella situazione e partecipo', 'Rileggo i miei dati di realtà', 'Faccio qualcosa con le mani o con l’attenzione'],
    giallo: ['Mi allontano un momento e respiro lento', 'Leggo la frase dei fatti, senza ragionarci sopra', 'Faccio una pausa prima di scrivere'],
    rosso: ['Acqua fredda sul viso', 'Movimento veloce', 'Contraggo e rilascio i muscoli']
  };
  var NON = {
    verde: ['Non scrivo accuse', 'Non cerco conferme a raffica'],
    giallo: ['Non rispondo a caldo', 'Non scrivo altro, a parte il messaggio-segnale'],
    rosso: ['Niente ragionamenti', 'Niente messaggi, a parte il messaggio-segnale']
  };

  function testoSegnali(f) {
    var v = f.corpo.scelti.map(B.segnaleEtichetta);
    if (f.corpo.libero.trim()) v.push(f.corpo.libero.trim());
    return v.join(' · ');
  }
  /* la serata si genera dalle scelte; i campi scritti a mano (messaggio, orario, numero) si conservano */
  function generaSerata(f, vecchia) {
    var fasce = B.FASCE.map(function (fa) {
      var scelte = f.strategie.filter(function (s) { return s.fase === fa.fase && s.azione; }).map(function (s) { return s.azione; }).slice(0, 3);
      return { id: fa.id, fai: scelte.length ? scelte : FAI[fa.id].slice(), non: NON[fa.id].slice() };
    });
    return {
      segnali: testoSegnali(f), fasce: fasce, frase: f.fraseFatti || '',
      messaggio: vecchia ? vecchia.messaggio : '', orario: vecchia ? vecchia.orario : '', emergenza: vecchia ? vecchia.emergenza : '',
      modificata: false
    };
  }
  function assicuraSerata(f) {
    if (!f.serata) f.serata = generaSerata(f, null);
    else if (!f.serata.modificata) f.serata = generaSerata(f, f.serata);
    return f.serata;
  }

  function nomeStato(s) { return s === 'pronto' ? 'Pronto' : s === 'rivisto' ? 'Rivisto' : 'Da preparare'; }

  /* ---- esempio neutro ---- */
  function esempio() {
    var f = vuoto('Esempio: cena di lavoro');
    f.data = Marea.iso(new Date(Date.now() + 5 * 86400000));
    f.attivita = { cosa: 'Cena di fine anno con il lavoro', con: 'colleghi e colleghe, alcuni li conosco poco', quando: 'venerdì sera, dalle 20 alle 23', luogo: 'un ristorante in centro' };
    f.situazione = 'sentirmi lasciata da parte durante la cena e di sfogare la tensione con un messaggio pieno di accuse a un’amica.';
    f.emozioni = { scelte: ['ansia', 'esclusione', 'imbarazzo', 'curiosita'], altre: '', adesso: 4, temo: 7 };
    f.corpo = { scelti: ['stomaco', 'respiro', 'telefono'], libero: 'spalle rigide' };
    f.conseguenze = { scelte: ['rimuginio', 'messaggi', 'isolamento'], altre: '' };
    f.pensieri = [
      { id: Marea.uid(), testo: 'Nessuno mi parlerà.', emozioni: 'ansia, esclusione', trappole: ['catastrofe', 'lettura'], fatti: 'Questa settimana ho già parlato con due colleghi a pranzo e sono stata invitata: vuol dire che mi vogliono alla cena.' },
      { id: Marea.uid(), testo: 'Tutte le volte mi sento fuori posto.', emozioni: 'imbarazzo, tristezza', trappole: ['generalizzazione', 'memoria'], fatti: 'Non sono “tutte” le volte: ci sono serate in cui sono stata bene. Le scrivo nelle “volte precise”.' },
      { id: Marea.uid(), testo: 'Sono noiosa, lo vedono tutti.', emozioni: 'vergogna', trappole: ['autogiudizio', 'lettura'], fatti: 'Non ho nessun fatto su cosa pensano gli altri. È un giudizio su di me, non un dato.' }
    ];
    f.fraseFatti = 'Mi hanno invitata: vuol dire che mi vogliono lì.';
    f.giustificate = {
      ansia: { esito: 'parte', perche: 'È normale un po’ di tensione prima di una serata con persone che conosco poco.' },
      esclusione: { esito: 'no', perche: 'I fatti non lo confermano: nessuno mi ha escluso. La paura però è vera per me.' },
      imbarazzo: { esito: 'si', perche: 'Con persone nuove è comprensibile: passa dopo i primi minuti.' }
    };
    f.volteA = [
      { quando: 'Cena dell’anno scorso', cosa: 'Mi sono seduta in fondo al tavolo.', visto: 'Due persone parlavano tra loro.', pensato: 'Non mi vogliono qui.' },
      { quando: 'Festa di compleanno, in primavera', cosa: 'Sono rimasta in disparte per mezz’ora.', visto: 'Il gruppo rideva.', pensato: 'Mi hanno dimenticato.' }
    ];
    f.volteB = [
      { quando: 'Pranzo di settimana scorsa', cosa: 'Un collega mi ha chiesto di sedermi con loro.' },
      { quando: 'Cena di giugno', cosa: 'Ho chiacchierato a lungo con una persona e siamo usciti insieme.' }
    ];
    f.confronto = [
      'Alla cena dell’anno scorso e a una festa in primavera.',
      'Ero stanca e avevo dormito poco.',
      'Ho scritto un messaggio secco a un’amica e poi l’ho cancellato.',
      'Prima sollievo, poi vergogna.',
      'L’amica ha risposto dopo un po’ e mi ha chiesto se andava tutto bene.',
      'Uscire un momento a prendere aria.',
      'Questa volta ho un piano, e un posto dove andare.'
    ];
    f.insieme = ['Una persona può invitarmi E parlare anche con altri.', 'Mi sento a disagio E posso restare al tavolo.', 'Ho avuto quel pensiero E non sono noiosa.'];
    var q = nuovoProContro('quadrante');
    q.titolo = 'Scrivere subito un messaggio di accuse'; q.titoloB = 'Fermarmi e scrivere dopo, con calma';
    q.a.pro = [{ testo: 'scarico subito la tensione', emo: 'sollievo', punti: 5 }, { testo: 'faccio sapere come sto', emo: 'bisogno di essere capito', punti: 4 }];
    q.a.contro = [{ testo: 'rovino la serata a entrambi', emo: 'senso di colpa', punti: 8 }, { testo: 'dopo rimugino ancora di più', emo: 'ansia', punti: 7 }];
    q.b.pro = [{ testo: 'proteggo il rapporto', emo: 'orgoglio', punti: 8 }, { testo: 'posso dire le cose senza accuse', emo: 'serenità', punti: 7 }];
    q.b.contro = [{ testo: 'trattenere è faticoso', emo: 'frustrazione', punti: 5 }, { testo: 'devo aspettare', emo: 'impazienza', punti: 3 }];
    q.vedo = 'Pesa di più fermarmi.'; q.scelgo = '';
    var s = nuovoProContro('semplice');
    s.titolo = 'Chiedere a una persona di sedersi vicino a me';
    s.a.pro = [{ testo: 'ho qualcuno con cui parlare', emo: 'sicurezza', punti: 8 }, { testo: 'arrivo meno in ansia', emo: 'calma', punti: 6 }];
    s.a.contro = [{ testo: 'potrei vergognarmi di chiederlo', emo: 'vergogna', punti: 4 }, { testo: 'potrebbe dire di no', emo: 'delusione', punti: 3 }];
    s.vedo = 'I pro pesano di più.'; s.scelgo = '';
    f.procontro = [q, s];
    f.obiettivi = {
      principali: [
        { testo: 'Mettermi d’accordo con una persona su un segnale', scadenza: 'entro mercoledì', passi: ['scelgo la persona', 'le scrivo un messaggio breve', 'scegliamo il segnale'] },
        { testo: 'Preparare la carta delle strategie', scadenza: 'entro giovedì', passi: ['la scrivo con parole semplici', 'la metto in tasca', ''] },
        { testo: 'Arrivare a fine serata senza messaggi di accuse', scadenza: 'venerdì', passi: ['controllo il numero ogni tanto', 'uso il mio posto con la scusa pronta', ''] }
      ],
      breve: 'Entro giovedì: accordi presi e carta pronta.', medio: 'Usare lo stesso piano alla prossima serata di gruppo.', lungo: 'Fidarmi dei fatti più che del pensiero “nessuno mi parla”.',
      controllo: { breve: [{ testo: 'Accordi presi', fatto: true }, { testo: 'Carta pronta', fatto: false }], medio: 'Segno ogni volta cosa ho usato e come è andata, da 0 a 10.', lungo: 'Quante volte ho detto la mia paura senza accuse?' }
    };
    ['cope-ahead', 'dear-man', 'segnale', 'carta', 'please', 'posto-scusa', 'termometro', 'fatti', 'qui-ora', 'stop', 'attesa', 'tip', 'scala', 'riparare'].forEach(function (id) { f.strategie.push(daBib(id)); });
    f.serata = generaSerata(f, null);
    f.serata.messaggio = 'Vado a prendere una cosa, ti scrivo dopo'; f.serata.orario = 'tra le 22 e le 23'; f.serata.emergenza = '112';
    return f;
  }

  return { vuoto: vuoto, normalizza: normalizza, voce: voce, nuovoProContro: nuovoProContro, totali: totali, somma: somma, daBib: daBib, haStrategia: haStrategia,
    generaSerata: generaSerata, assicuraSerata: assicuraSerata, testoSegnali: testoSegnali, nomeStato: nomeStato, esempio: esempio };
})();
