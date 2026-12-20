/* Marea – contenuti: emozioni, segnali del corpo, conseguenze, trappole del pensiero e biblioteca delle strategie.
   Testi generici e neutri: nessun dato personale. Le strategie sono parafrasi originali (i nomi delle schede sono solo riferimenti). */
window.Marea = window.Marea || {};
Marea.Bib = (function () {
  var EMOZIONI = [
    ['paura', 'Paura'], ['rabbia', 'Rabbia'], ['tristezza', 'Tristezza'], ['mancanza', 'Mancanza'], ['gelosia', 'Gelosia'],
    ['abbandono', 'Paura dell’abbandono'], ['esclusione', 'Senso di esclusione'], ['colpa', 'Senso di colpa'], ['vergogna', 'Vergogna'],
    ['imbarazzo', 'Imbarazzo'], ['delusione', 'Delusione'], ['ansia', 'Ansia'], ['frustrazione', 'Frustrazione'],
    ['solitudine', 'Solitudine'], ['vuoto', 'Vuoto'], ['curiosita', 'Curiosità'], ['felicita', 'Felicità'], ['sollievo', 'Sollievo']
  ];
  var SEGNALI = [
    { id: 'rabbia', nome: 'Rabbia', voci: [['caldo', 'caldo al viso'], ['mascella', 'mascella serrata'], ['pugni', 'pugni chiusi'], ['cuore', 'cuore veloce']] },
    { id: 'tristezza', nome: 'Tristezza e mancanza', voci: [['nodo', 'nodo in gola'], ['occhi', 'occhi che pizzicano'], ['peso', 'peso sul petto']] },
    { id: 'paura', nome: 'Paura', voci: [['stomaco', 'stomaco chiuso'], ['respiro', 'respiro corto']] },
    { id: 'azione', nome: 'Segnale d’azione', voci: [['telefono', 'la mano che cerca il telefono'], ['scrivere', 'voglia di scrivere subito']] },
    { id: 'distacco', nome: 'Segnale di distacco', voci: [['irreale', 'mi sento staccato dalle cose, come se non fossero reali'], ['ovattati', 'suoni ovattati']] }
  ];
  var CONSEGUENZE = [
    ['rimuginio', 'Rimuginio'], ['messaggi', 'Messaggi aggressivi'], ['pianto', 'Pianto'], ['isolamento', 'Isolamento'],
    ['abbuffata', 'Abbuffata'], ['sostanze', 'Alcol o sostanze'], ['oggetti', 'Gesti di rabbia contro oggetti'], ['farmi-male', 'Impulso a farmi del male']
  ];
  var TRAPPOLE = [
    ['generalizzazione', 'Generalizzare', 'uso parole come “sempre”, “mai”, “tutte le volte”'],
    ['giudizio', 'Giudicare', 'metto un’etichetta al posto di un fatto'],
    ['lettura', 'Leggere nella mente', 'decido io cosa pensa o sente l’altra persona'],
    ['catastrofe', 'Prevedere il peggio', 'immagino che finirà nel peggiore dei modi'],
    ['tuttonulla', 'Tutto o niente', 'o va benissimo o è un disastro'],
    ['autogiudizio', 'Giudicare me stesso/a', 'tratto un pensiero come se fosse un’azione'],
    ['memoria', 'Ricordo solo le volte che confermano la paura', 'le altre volte restano indietro'],
    ['personalizzazione', 'Pensare che sia tutto riferito a me', 'prendo sul personale ciò che forse non lo è']
  ];
  var CONFRONTO = [
    'Quando è successo altre volte?',
    'Cosa c’era prima? (stanchezza, distanza, una discussione, una serata in cui l’altra persona era con altri…)',
    'Cosa ho scritto o detto?',
    'Come mi sentivo dopo?',
    'Come ha reagito l’altra persona?',
    'Cosa mi ha aiutato a fermarmi, se è successo?',
    'Cosa è diverso questa volta? (so già cosa mi succede; ho un piano)'
  ];
  var INSIEME = [
    'Una persona può volermi bene E avere voglia di fare altro.',
    'Mi manca E posso stare in questa situazione.',
    'Ho avuto quel pensiero E non sono una persona cattiva.'
  ];
  var FASI = [
    ['prima', 'Prima'], ['d04', 'Durante · fascia 0-4'], ['d57', 'Durante · fascia 5-7'], ['d810', 'Durante · fascia 8-10'],
    ['sale', 'Se sale'], ['dopo', 'Il giorno dopo'], ['facoltativo', 'Facoltativo']
  ];
  var FASCE = [
    { id: 'verde', nome: '0-4', titolo: 'Resto nella situazione', colore: '#C6E0B4', fase: 'd04' },
    { id: 'giallo', nome: '5-7', titolo: 'Mi fermo e mi regolo', colore: '#FFE699', fase: 'd57' },
    { id: 'rosso', nome: '8-10', titolo: 'Solo il corpo', colore: '#F4B6B0', fase: 'd810' }
  ];

  /* strategia: id, fase, nome, rif, quando, passi[], perche, azione (breve, per la serata in una pagina) */
  var STRATEGIE = [
    { id: 'cope-ahead', fase: 'prima', nome: 'Prepararmi in anticipo', rif: 'DBT · Regolazione delle emozioni, scheda 19 (Cope Ahead)',
      quando: 'nei giorni prima, in un momento tranquillo e da solo/a.',
      passi: ['Descrivo la situazione che mi preoccupa: dove sono, chi c’è, cosa succede.',
        'Scelgo prima le abilità che voglio usare (per esempio respiro, frase dei fatti, una pausa).',
        'Immagino la scena adesso, in prima persona, come se ci fossi davvero, e la vivo mentre uso le abilità scelte.',
        'Finisco con un rilassamento (respiro lento o rilassamento muscolare).',
        'Se mi serve, ripeto la scena più volte, anche in giorni diversi (è facoltativo).'],
      perche: 'il cervello prova la scena prima, e il giorno vero non è la prima volta.' },
    { id: 'dear-man', fase: 'prima', nome: 'Accordi con una persona', rif: 'DBT · Efficacia interpersonale, scheda 5 (DEAR MAN)',
      quando: 'prima dell’evento, con calma, in una chiamata o con messaggi.',
      passi: ['D, descrivo i fatti: «Il giorno X io sarò in un posto e tu in un altro. Siamo lontani.»',
        'E, esprimo come mi sento: «Ho paura di stare male quella sera e di sfogarmi con te. Mi dispiace quando succede.»',
        'A, affermo cosa chiedo: «Mi aiuterebbe sapere quando ci sentiamo e avere un segnale per i momenti difficili.»',
        'R, rinforzo: «Così stiamo bene tutte e due.»',
        'M, tengo la mente sull’obiettivo: se si va fuori tema, ripeto con gentilezza la richiesta. A, appaio sicuro/a: tono calmo. N, negozio: se un orario non va, ne troviamo un altro.',
        'Gli accordi: una fascia oraria per sentirci (meglio una fascia che un minuto preciso), quanti messaggi al massimo, e il messaggio-segnale.',
        'Dove ci scriviamo: ______________________',
        'Modello di messaggio: «Ciao, posso chiederti una cosa per la serata del ___? Vorrei metterci d’accordo su quando sentirci. Dimmi quando ti va bene.»'],
      perche: 'la serata diventa prevedibile e non devo aspettare nulla guardando il telefono.',
      azione: 'Rispetto gli accordi presi' },
    { id: 'segnale', fase: 'prima', nome: 'Messaggio-segnale concordato', rif: 'GET · supporto sociale',
      quando: 'da scegliere con l’altra persona prima dell’evento.',
      passi: ['Scelgo con l’altra persona una frase breve.',
        'Vuol dire: «sto salendo, mi prendo una pausa di 30 minuti, non è colpa tua».',
        'Esempio: «Vado a prendere una cosa, ti scrivo dopo».',
        'L’altra persona risponde solo con un breve messaggio affettuoso e aspetta, senza fare domande.',
        'Se non risponde subito, non è un segnale: aspetto i 30 minuti.',
        'Il mio messaggio-segnale: ______________________'],
      perche: 'posso chiedere una pausa senza spiegare e senza accusare.',
      azione: 'Mando solo il messaggio-segnale' },
    { id: 'carta', fase: 'prima', nome: 'Carta delle strategie', rif: 'GET · promemoria in tasca',
      quando: 'da preparare nei giorni prima e da tenere sempre con me.',
      passi: ['Scrivo su un foglietto piccolo, con parole semplici e neutre e senza nomi: «STOP · acqua fredda · respiro lento · bagno o aria · domani».',
        'Lo tengo nel portafoglio o in tasca. Lo leggo in un posto appartato, non davanti agli altri.',
        'Non scrivo nomi né niente che possa far capire a chi lo trova di cosa si tratta.'],
      perche: 'nel momento difficile non ricordo tutto: il foglietto ricorda per me.',
      azione: 'Leggo la carta delle strategie' },
    { id: 'please', fase: 'prima', nome: 'Cura della vulnerabilità', rif: 'DBT · Regolazione delle emozioni, scheda 20 (PLEASE)',
      quando: 'da adesso fino all’evento: stanchezza, sonno e cibo cambiano quanto pesa un pensiero.',
      passi: ['Curare le malattie fisiche: se sto male, vado dal medico.',
        'Mangiare in modo equilibrato, a orari regolari, anche se i pasti sono diversi.',
        'Evitare alcol e sostanze: peggiorano le emozioni e abbassano i freni.',
        'Dormire in modo regolare, a un orario il più possibile fisso.',
        'Fare movimento: un po’ di camminata, se posso.',
        'In più: un momento per me ogni giorno (una passeggiata, un tè, una canzone con le cuffie).',
        'Durante la cena o l’evento: mangio con calma; se sento la spinta a mangiare senza fermarmi, mi alzo e vado un momento fuori o in bagno.'],
      perche: 'se arrivo stanco/a e a digiuno, qualsiasi pensiero pesa il doppio.' },
    { id: 'posto-scusa', fase: 'prima', nome: 'Un posto e una scusa pronti', rif: 'GET · preparazione pratica',
      quando: 'prima della serata, per non improvvisare.',
      passi: ['Scelgo il mio posto: il bagno, il balcone, il cortile, la cucina.',
        'Scelgo la scusa: «prendo un po’ d’aria», «aiuto in cucina», «porto fuori questo», «vado un attimo al bagno».',
        'La uso presto, anche a emozione bassa, così diventa normale: se mi alzo spesso, non è strano quando mi alzo davvero.',
        'Il mio piano: posto ______________  scusa ______________'],
      perche: 'una via d’uscita già pronta toglie metà della paura.',
      azione: 'Vado nel mio posto con la scusa pronta' },
    { id: 'termometro', fase: 'prima', nome: 'Termometro con soglie', rif: 'GET · monitoraggio dell’emozione',
      quando: 'da preparare adesso; da usare ogni tanto durante la serata, con un controllo di cinque secondi.',
      passi: ['Mi chiedo: «Da 0 a 10, a che punto sono?»',
        '0-4: resto nella situazione, partecipo.',
        '5-7: uso le strategie di regolazione (STOP, respiro, pausa, qui e ora, azione opposta). La frase dei fatti la leggo, ma non ci ragiono sopra.',
        '8-10: solo il corpo (TIP: acqua fredda, movimento), poi ricontrollo il numero. Niente ragionamenti.',
        'Regola: dal 5 in su scrivo solo il messaggio-segnale. Una bozza si manda solo dopo 30 minuti e se il numero è 0-4.'],
      perche: 'se la misuro la vedo salire prima che esploda.',
      azione: 'Controllo il numero ogni tanto' },
    { id: 'aiuto', fase: 'facoltativo', nome: 'Chiedere aiuto (facoltativo)', rif: 'GET · supporto sociale e PRO/CONTRO',
      quando: 'facoltativo: se un giorno voglio pensarci. Non c’è nessuna scadenza e nessun obbligo.',
      passi: ['Se chiedere aiuto oggi non è possibile o non mi va, va bene così: non è un obbligo.',
        'Se un giorno voglio pensarci, scrivo i PRO e i CONTRO di chiedere aiuto a chi mi segue e do a ciascuno un punteggio da 1 a 10.',
        'Decido io, con i miei tempi.'],
      perche: 'decido io, senza sentirmi in colpa.' },
    { id: 'fatti', fase: 'd04', nome: 'Controllo dei fatti con una frase corta', rif: 'DBT · Regolazione delle emozioni, scheda 8 (Check the Facts)',
      quando: 'quando il pensiero difficile si fa forte e l’emozione è ancora bassa (0-4).',
      passi: ['Mi ripeto la mia frase dei fatti, corta e vera.',
        'Mi chiedo: «Cosa è successo davvero? Che fatti ho?»',
        'Riconosco il pensiero: «Questo è un pensiero, non un fatto.»'],
      perche: 'riporta la mente dai pensieri ai dati di realtà.',
      azione: 'Mi ripeto la frase dei fatti' },
    { id: 'qui-ora', fase: 'd04', nome: 'Qui e ora', rif: 'DBT · Tolleranza del disagio, schede 11 e 15 (accettazione radicale, pensieri come nuvole)',
      quando: 'quando sono con altre persone e il pensiero mi porta via. L’obiettivo non è divertirmi: è arrivare alla fine della serata.',
      passi: ['5-4-3-2-1: nomino 5 cose che vedo, 4 che sento al tatto, 3 che sento con le orecchie, 2 con l’olfatto, 1 con il gusto.',
        'Partecipare: cucinare, giocare, ascoltare musica: faccio qualcosa con le mani e con l’attenzione.',
        'Pensieri come nuvole: lo immagino mentre passa in cielo, nasce, c’è, se ne va. Non lo combatto.',
        'Accettazione radicale: «Questa cosa è com’è, ed è giusto che mi pesi.» Non vuol dire che mi piace: vuol dire che smetto di lottare contro un fatto.'],
      perche: 'mi tiene dentro la serata che sto vivendo davvero.',
      azione: 'Faccio il 5-4-3-2-1 e partecipo con le mani' },
    { id: 'cinque-sensi', fase: 'd04', nome: 'Self-Soothing (consolarmi con i 5 sensi)', rif: 'DBT · Tolleranza del disagio, scheda 8 (Self-Soothing)',
      quando: 'quando la tristezza e la mancanza sono vere e giustificate.',
      passi: ['La mancanza è un’emozione giusta: non è un problema da eliminare, la accolgo.',
        'La trasformo in un gesto: penso a cosa faremo la prima volta che ci rivediamo.',
        'Mi consolo con i 5 sensi, in modo discreto: vista (una cosa bella), udito (musica nelle cuffie), olfatto (un profumo), gusto (un tè, una caramella), tatto (una coperta, un maglione).'],
      perche: 'sento la mancanza senza che diventi un’accusa.',
      azione: 'Mi consolo con un senso (tè, musica, coperta)' },
    { id: 'stop', fase: 'd57', nome: 'STOP', rif: 'DBT · Tolleranza del disagio, scheda 4 (STOP)',
      quando: 'appena sento «voglio scrivere subito» o «voglio chiamare adesso».',
      passi: ['S, Stop: mi blocco. Appoggio il telefono, non muovo niente.',
        'T, Take a step back: faccio un passo indietro. Respiro lentamente, esco dalla stanza se posso.',
        'O, Observe: osservo cosa succede dentro di me e intorno: l’emozione, il corpo, il pensiero.',
        'P, Proceed mindfully: procedo con mente saggia: mi chiedo cosa è davvero utile.'],
      perche: 'mette uno spazio tra l’impulso e l’azione.',
      azione: 'STOP: appoggio il telefono e respiro' },
    { id: 'attesa', fase: 'd57', nome: 'Regola dell’attesa prima di scrivere', rif: 'GET · pausa prima di agire',
      quando: 'quando voglio scrivere qualcosa di arrabbiato o pieno di accuse.',
      passi: ['Scrivo la bozza, senza mandarla. Aspetto almeno 30 minuti e intanto faccio altro (TIP, qui e ora).',
        'Poi la rileggo e mi chiedo: è vero? (dati di realtà) · mi avvicina all’altra persona o la allontana?',
        'Se la risposta è no, non lo mando. Una bozza si manda solo dopo 30 minuti e se il numero è 0-4.',
        'Se lo mando, uso la formula: come mi sento + cosa mi serve, senza accuse. Esempio: «Stasera mi manchi, mi farebbe bene sentirti cinque minuti.»',
        'Se non mi serve più, la cancello.'],
      perche: 'mi fermo prima del danno, e dico comunque quello che mi serve.',
      azione: 'Aspetto 30 minuti prima di scrivere' },
    { id: 'azione-opposta', fase: 'd57', nome: 'Azione opposta', rif: 'DBT · Regolazione delle emozioni, scheda 10 (Opposite Action)',
      quando: 'quando l’emozione non è giustificata dai fatti ma spinge ad agire.',
      passi: ['Rabbia: invece di attaccare, mi allontano gentilmente e penso qualcosa di gentile.',
        'Gelosia: invece di controllare, lascio il telefono e faccio altro.',
        'Paura dell’abbandono: invece di chiedere conferme a raffica, rileggo i fatti e aspetto l’orario concordato.',
        'Senso di colpa non giustificato: invece di punirmi, mi parlo come parlerei a un’amica o a un amico.'],
      perche: 'agire in modo opposto fa scendere l’emozione.',
      azione: 'Faccio il contrario di ciò che spinge l’emozione' },
    { id: 'tip', fase: 'd810', nome: 'TIP', rif: 'DBT · Tolleranza del disagio, scheda 6 (TIP)',
      quando: 'quando il termometro è sopra 7 o l’emozione è troppo forte per pensare.',
      passi: ['Acqua fredda: mi bagno il viso con acqua fredda per circa 30 secondi, trattenendo il respiro. (Se ho problemi di cuore o prendo farmaci che rallentano il battito, ne parlo prima con il medico.)',
        'Respiro lento: inspiro per 4 secondi, espiro per 6-8 (l’espirazione più lunga dell’inspirazione), per qualche minuto.',
        'Rilassamento muscolare: contraggo i muscoli (pugni, spalle, gambe) mentre inspiro, li rilascio mentre espiro e dico dentro di me «rilassa».',
        'Movimento: se posso, cammino a passo veloce o salgo le scale.',
        'In questa fascia niente ragionamenti: prima il corpo, poi ricontrollo il numero. Se è sceso passo alla fascia gialla; se resta alto, ripeto il corpo.'],
      perche: 'cambia la chimica del corpo e abbassa la forza dell’emozione in pochi minuti.',
      azione: 'Acqua fredda sul viso e respiro lento' },
    { id: 'scarica', fase: 'd810', nome: 'Scarica fisica sicura', rif: 'GET · gestione della rabbia nel corpo',
      quando: 'quando la rabbia è nel corpo e ha bisogno di uscire, senza farmi male e senza farmi notare.',
      passi: ['Stringo forte un asciugamano o un cubetto di ghiaccio.',
        'Premo i palmi uno contro l’altro per 10 secondi e poi rilascio.',
        'Cammino a passo veloce o salgo le scale (se non l’ho già fatto con la TIP).'],
      perche: 'la rabbia esce dal corpo senza fare danni.',
      azione: 'Scarico nel corpo: stringo un asciugamano, cammino' },
    { id: 'scala', fase: 'sale', nome: 'Scala della crisi', rif: 'GET · scala della crisi',
      quando: 'quando l’emozione sale e le strategie di prima non bastano.',
      passi: ['Metto lontano ciò che potrei usare per farmi del male.',
        'Tecniche di rilassamento (respiro, rilassamento muscolare).',
        'TIP: acqua fredda, respiro lento, movimento.',
        'Una persona di riferimento, se la voglio.',
        'Terapia al bisogno, solo se mi è stata prescritta.',
        'Se sono in pericolo: il numero di emergenza locale, da segnare ora: ____________'],
      perche: 'so già cosa fare, in ordine, quando pensare è difficile.',
      azione: 'Seguo la scala della crisi, in ordine' },
    { id: 'riparare', fase: 'dopo', nome: 'Riparare il giorno dopo senza punirmi', rif: 'GET · revisione della pianificazione',
      quando: 'il giorno dopo, a emozione bassa.',
      passi: ['Se è andata bene: me lo riconosco e lo scrivo.',
        'Se c’è stato uno sfogo: riparo con un messaggio breve e sincero («mi dispiace per come ti ho scritto, ero spaventato/a»), senza punirmi.',
        'Porto la situazione al gruppo Crisi o a chi mi segue, senza giudicarmi.',
        'Revisione: cosa ha funzionato? cosa no? cosa cambio la prossima volta?'],
      perche: 'una regola che salta non è un fallimento: è un’informazione.' }
  ];

  function strategia(id) { return STRATEGIE.filter(function (s) { return s.id === id; })[0] || null; }
  function etichetta(lista, id) { var r = lista.filter(function (x) { return x[0] === id; })[0]; return r ? r[1] : id; }
  function segnaleEtichetta(id) {
    var r = '';
    SEGNALI.forEach(function (f) { f.voci.forEach(function (v) { if (v[0] === id) r = v[1]; }); });
    return r || id;
  }

  var FONTI = 'Fonti. GET (Gruppi Esperienziali Terapeutici): pianificazione, supporto sociale, PRO/CONTRO, confronto con le situazioni passate, controllo fattuale dell’evento. DBT (Linehan): Tolleranza del disagio, schede 4 (STOP), 5 (Pro e contro), 6 (TIP), 8 (Self-Soothing), 11 (accettazione radicale), 15 (pensieri correnti); Regolazione delle emozioni, schede 8 (Check the Facts), 10 (Opposite Action), 19 (Cope Ahead), 20 (PLEASE); Efficacia interpersonale, scheda 5 (DEAR MAN). I testi sono riscritti; per la pratica fa fede il materiale del tuo percorso.';

  return { EMOZIONI: EMOZIONI, SEGNALI: SEGNALI, CONSEGUENZE: CONSEGUENZE, TRAPPOLE: TRAPPOLE, CONFRONTO: CONFRONTO, INSIEME: INSIEME,
    FASI: FASI, FASCE: FASCE, STRATEGIE: STRATEGIE, strategia: strategia, etichetta: etichetta, segnaleEtichetta: segnaleEtichetta, FONTI: FONTI };
})();
