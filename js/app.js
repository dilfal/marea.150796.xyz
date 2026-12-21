/* Marea – app: blocco con PIN, archivio dei fogli, compilazione guidata, serata in una pagina, revisione, PDF, backup, impostazioni.
   Regola fissa: il testo dell'utente entra solo con textContent (h()), mai con innerHTML. */
(function () {
  var M = window.Marea, h = M.h, UI = M.UI, S = M.Store, Mo = M.Modello, B = M.Bib, W = M.Wizard;
  var T = function (s) { return (s || '').trim(); };
  var main = document.getElementById('app');
  var PAGINA_NEUTRA = 'https://www.ilmeteo.it/';
  M.config = { bloccoMs: 2 * 60 * 1000, inattivoMs: 5 * 60 * 1000 };
  var vista = { nome: 'blocco', id: null, passo: 0 };
  var nascostoDa = 0, ricaricaAlBlocco = false;

  /* ---------- tema ---------- */
  function tema() { try { return localStorage.getItem('marea.tema') === 'giorno' ? 'giorno' : 'notte'; } catch (e) { return 'notte'; } }
  function applicaTema(t) {
    if (t === 'giorno') document.documentElement.setAttribute('data-theme', 'giorno'); else document.documentElement.removeAttribute('data-theme');
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', t === 'giorno' ? '#f6f1e8' : '#14131c');
    try { localStorage.setItem('marea.tema', t); } catch (e) { /* niente */ }
  }

  /* ---------- schermate ---------- */
  function scena(nome, id, passo) { vista = { nome: nome, id: id || null, passo: passo || 0, da: vista.nome }; disegna(); }
  function disegna() {
    M.vuota(main);
    document.body.classList.toggle('bloccato', vista.nome === 'blocco' || vista.nome === 'setup');
    document.getElementById('btnBlocca').hidden = !S.sbloccato();
    var sfondoBlocco = (vista.nome === 'blocco' || vista.nome === 'setup') && M.Immagini.blocco;
    document.body.style.backgroundImage = sfondoBlocco ? 'linear-gradient(rgba(12,11,20,.55), rgba(12,11,20,.82)), url(' + M.Immagini.blocco + ')' : '';
    var f = vista.id ? S.foglio(vista.id) : null;
    if (vista.nome !== 'blocco' && vista.nome !== 'setup' && !S.sbloccato()) { vista = { nome: 'blocco' }; }
    if (vista.id && !f && ['foglio', 'compila', 'serata', 'revisione'].indexOf(vista.nome) >= 0) vista = { nome: 'archivio' };
    ({ blocco: vBlocco, setup: vSetup, archivio: vArchivio, foglio: vFoglio, compila: vCompila, serata: vSerata, revisione: vRevisione, impostazioni: vImpostazioni })[vista.nome](f);
    window.scrollTo(0, 0);
    var t = main.querySelector('h1'); if (t) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
  }

  /* ----- blocco e primo avvio ----- */
  function campoPin(id, etichetta) {
    return h('div', { class: 'campo' }, h('label', { class: 'et', for: id }, etichetta),
      h('input', { type: 'password', id: id, class: 'pin', inputmode: 'numeric', pattern: '[0-9]*', maxlength: '10', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' }));
  }
  function soloCifre(el) { el.addEventListener('input', function () { el.value = el.value.replace(/\D/g, '').slice(0, 10); }); }

  function vBlocco() {
    if (!S.configurato()) { vista = { nome: 'setup' }; return vSetup(); }
    var err = h('p', { class: 'errore', role: 'alert' }), btn = h('button', { type: 'submit', class: 'btn btn-block' }, 'Sblocca');
    var pin = campoPin('pin', 'PIN'), inp = pin.querySelector('input');
    soloCifre(inp);
    var attesaTimer = null;
    function attesa() {
      var s = S.attesaRimasta();
      if (s > 0) {
        err.textContent = 'Troppi tentativi. Riprova tra ' + (s > 90 ? Math.ceil(s / 60) + ' minuti' : s + ' secondi') + '.'; btn.disabled = true;
        clearTimeout(attesaTimer); attesaTimer = setTimeout(attesa, 1000);
      } else { btn.disabled = false; if (/Troppi/.test(err.textContent)) err.textContent = ''; }
    }
    var form = h('form', { class: 'blocco-form', autocomplete: 'off' }, pin, btn, err);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (S.attesaRimasta() > 0) return;
      var v = inp.value; if (v.length < 4) { err.textContent = 'Il PIN ha da 4 a 10 cifre.'; return; }
      btn.disabled = true; btn.textContent = 'Sblocco…'; err.textContent = '';
      S.sblocca(v).then(function () { riarmaInattivita(); scena('archivio'); }, function (er) {
        btn.textContent = 'Sblocca'; inp.value = '';
        if (er && er.message === 'pin') err.textContent = 'PIN non corretto.';
        attesa(); btn.disabled = S.attesaRimasta() > 0; inp.focus();
      });
    });
    main.appendChild(h('section', { class: 'schermo-blocco' }, h('h1', null, 'Marea'), h('p', { class: 'lede' }, 'Inserisci il tuo PIN.'), form));
    attesa();
    if (S.attesaRimasta() <= 0) inp.focus();
  }

  function vSetup() {
    var err = h('p', { class: 'errore', role: 'alert' });
    var a = campoPin('pin1', 'Scegli un PIN (da 4 a 10 cifre: più è lungo, meglio protegge)'), b2 = campoPin('pin2', 'Ripeti il PIN');
    soloCifre(a.querySelector('input')); soloCifre(b2.querySelector('input'));
    var btn = h('button', { type: 'submit', class: 'btn btn-block' }, 'Crea il PIN e comincia');
    var form = h('form', { autocomplete: 'off' }, a, b2, btn, err);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var p1 = a.querySelector('input').value, p2 = b2.querySelector('input').value;
      if (!/^\d{4,10}$/.test(p1)) { err.textContent = 'Il PIN deve avere da 4 a 10 cifre.'; return; }
      if (p1 !== p2) { err.textContent = 'I due PIN non coincidono.'; return; }
      btn.disabled = true; btn.textContent = 'Preparo la cassaforte…';
      S.crea(p1).then(function () { riarmaInattivita(); scena('archivio'); }, function () { btn.disabled = false; btn.textContent = 'Crea il PIN e comincia'; err.textContent = 'Non riesco a salvare su questo dispositivo.'; });
    });
    main.appendChild(h('section', { class: 'schermo-blocco' }, h('h1', null, 'Benvenuto in Marea'),
      h('p', { class: 'lede' }, 'Qui prepari con calma le situazioni difficili, una domanda alla volta. Tutto resta solo su questo telefono, cifrato con un PIN.'),
      h('div', { class: 'riquadro avviso' }, h('b', null, 'Se dimentichi il PIN, i dati non si possono recuperare. '),
        'Nessuno può aprirli senza, nemmeno io. Per sicurezza, ogni tanto fai un backup cifrato (Impostazioni → Esporta): lo potrai importare di nuovo.'),
      form));
  }

  /* ----- archivio ----- */
  function badge(stato) { return h('span', { class: 'badge st-' + stato }, M.Modello.nomeStato(stato)); }
  function vArchivio() {
    var lista = S.fogli();
    var elenco = h('div', { class: 'elenco' });
    if (!lista.length) elenco.appendChild(UI.nota('Non c’è ancora nessun foglio. Comincia con «Nuovo foglio», oppure guarda l’esempio.', 'dolce'));
    lista.forEach(function (f) {
      var fatti = W.STEPS.filter(function (s) { return s.fatto(f); }).length;
      elenco.appendChild(h('article', { class: 'carta' },
        M.img(M.copertina(f.id), 'thumb'),
        h('div', { class: 'carta-t' }, h('h3', null, h('button', { type: 'button', class: 'link', onclick: function () { scena('foglio', f.id); } }, T(f.titolo) || 'Senza titolo')), badge(f.stato)),
        h('p', { class: 'piccolo' }, f.data ? 'Evento: ' + M.dataIt(f.data) + ' · ' : '', fatti + ' passi su ' + W.STEPS.length + ' compilati'),
        h('div', { class: 'riga-pulsanti' },
          h('button', { type: 'button', class: 'btn', onclick: function () { scena('foglio', f.id); } }, 'Apri'),
          h('button', { type: 'button', class: 'btn btn-ghost', onclick: function () { scena('serata', f.id); } }, 'Serata in una pagina'),
          h('button', { type: 'button', class: 'btn btn-ghost', onclick: function () { duplica(f); } }, 'Duplica'),
          h('button', { type: 'button', class: 'btn btn-ghost', onclick: function () { elimina(f); } }, 'Elimina'))));
    });
    var nascosto = h('input', { type: 'file', accept: '.json,application/json', id: 'fileImporta', hidden: true, 'aria-label': 'File di backup da importare' });
    nascosto.addEventListener('change', function () { var fl = nascosto.files[0]; nascosto.value = ''; if (fl) importaFile(fl); });
    main.appendChild(h('div', null,
      h('section', { class: 'hero' }, M.img('home', 'illu-home'), h('h1', null, 'I miei fogli'),
        h('p', { class: 'lede' }, 'Prepara con calma una situazione difficile: una domanda alla volta, e puoi saltare quello che vuoi.'),
        h('div', { class: 'riga-pulsanti' },
          h('button', { type: 'button', class: 'btn', id: 'btnNuovo', onclick: nuovo }, 'Nuovo foglio'),
          h('button', { type: 'button', class: 'btn btn-ghost', id: 'btnEsempio', onclick: carica }, 'Carica l’esempio'))),
      h('h2', null, 'Archivio'), elenco,
      h('div', { class: 'riga-pulsanti' },
        h('button', { type: 'button', class: 'btn btn-ghost', id: 'btnImporta', onclick: function () { nascosto.click(); } }, 'Importa un backup'),
        h('button', { type: 'button', class: 'btn btn-ghost', id: 'btnEsporta', onclick: esportaBackup }, 'Esporta un backup'),
        h('button', { type: 'button', class: 'btn btn-ghost', id: 'btnImpost', onclick: function () { scena('impostazioni'); } }, 'Impostazioni')),
      nascosto));
    function nuovo() { var f = S.aggiungi(Mo.vuoto('Nuovo foglio')); S.salva(); scena('foglio', f.id); }
    function carica() { var f = S.aggiungi(Mo.esempio()); scena('foglio', f.id); }
  }
  function duplica(f) {
    var c = M.copia(f); c.id = M.uid(); c.titolo = (T(f.titolo) || 'Foglio') + ' (copia)'; c.stato = 'preparare'; c.creato = M.iso(); c.modificato = M.iso();
    S.aggiungi(c); M.avviso('Foglio duplicato.'); disegna();
  }
  function elimina(f) {
    UI.conferma('Eliminare questo foglio?', '«' + (T(f.titolo) || 'Senza titolo') + '» sparisce per sempre da questo telefono. Se hai un backup, puoi reimportarlo.', 'Elimina', true).then(function (ok) {
      if (ok) { S.elimina(f.id); M.avviso('Foglio eliminato.'); scena('archivio'); }
    });
  }

  /* ----- il foglio ----- */
  function vFoglio(f) {
    Mo.normalizza(f);
    var fatti = W.STEPS.map(function (s) { return s.fatto(f); });
    var primo = fatti.indexOf(false); if (primo < 0) primo = 0;
    function mod() { f.modificato = M.iso(); S.salva(); }
    var lista = h('ol', { class: 'passi-lista' }, W.STEPS.map(function (s, i) {
      var stato = fatti[i] ? 'compilato' : (f.saltati.indexOf(s.id) >= 0 ? 'saltato' : 'da fare');
      return h('li', null, h('button', { type: 'button', class: 'riga-passo', onclick: function () { scena('compila', f.id, i); } },
        h('span', { class: 'pst ' + (fatti[i] ? 'ok' : '') }, fatti[i] ? '✓' : (stato === 'saltato' ? '–' : '○')), h('span', { class: 'pnome' }, s.titolo), h('span', { class: 'pstato' }, stato)));
    }));
    var selStato = h('select', { id: 'selStato' }, [['preparare', 'Da preparare'], ['pronto', 'Pronto'], ['rivisto', 'Rivisto']].map(function (o) { return h('option', { value: o[0], selected: f.stato === o[0] }, o[1]); }));
    selStato.addEventListener('change', function () { f.stato = selStato.value; mod(); });
    main.appendChild(h('div', null,
      h('button', { type: 'button', class: 'link indietro', onclick: function () { scena('archivio'); } }, '← I miei fogli'),
      h('h1', null, T(f.titolo) || 'Senza titolo'),
      h('p', { class: 'corsivo' }, 'Posso compilare anche solo una parte.'),
      UI.riquadro('Il foglio', [
        UI.campo('Titolo', null, f.titolo, function (v) { f.titolo = v; mod(); }, { breve: true }),
        h('div', { class: 'campo' }, h('label', { class: 'et', for: 'dataEv' }, 'Data dell’evento'),
          h('input', { type: 'date', id: 'dataEv', value: f.data || '', onchange: function (e) { f.data = e.target.value; mod(); } })),
        UI.campo('Nome (facoltativo, compare nella scheda)', null, f.nome, function (v) { f.nome = v; mod(); }, { breve: true }),
        h('div', { class: 'campo' }, h('label', { class: 'et', for: 'selStato' }, 'Stato'), selStato)]),
      h('div', { class: 'riga-pulsanti' },
        h('button', { type: 'button', class: 'btn', id: 'btnContinua', onclick: function () { scena('compila', f.id, primo); } }, fatti.some(Boolean) ? 'Continua la compilazione' : 'Comincia'),
        h('button', { type: 'button', class: 'btn btn-ghost', id: 'btnSerata', onclick: function () { scena('serata', f.id); } }, 'La serata in una pagina'),
        h('button', { type: 'button', class: 'btn btn-ghost', id: 'btnRev', onclick: function () { scena('revisione', f.id); } }, 'Revisione del giorno dopo'),
        h('button', { type: 'button', class: 'btn btn-ghost', id: 'btnPdf', onclick: function () { dialogoPdf(f); } }, 'Crea il PDF')),
      h('h2', null, 'I passi'), lista,
      h('div', { class: 'riga-pulsanti' }, h('button', { type: 'button', class: 'btn btn-ghost', onclick: function () { duplica(f); } }, 'Duplica questo foglio'))));
  }

  function vCompila(f) {
    Mo.normalizza(f);
    var radice = h('div', { class: 'compila' });
    main.appendChild(h('div', null, h('button', { type: 'button', class: 'link indietro', onclick: function () { S.salvaSubito(); scena('foglio', f.id); } }, '← ' + (T(f.titolo) || 'Il foglio')), radice));
    W.mostra(radice, f, vista.passo, {
      vai: function (i) { vista.passo = i; W.mostra(radice, f, i, this); },
      fine: function () { S.salvaSubito(); scena('foglio', f.id); }
    });
  }

  /* ----- la serata in una pagina, a caratteri grandi ----- */
  function vSerata(f) {
    Mo.normalizza(f);
    var s = Mo.assicuraSerata(f); S.salva();
    function riga(et, v) { return T(v) ? h('div', { class: 'gr-campo' }, h('b', null, et + ' '), v) : null; }
    main.appendChild(h('div', { class: 'grande' },
      h('button', { type: 'button', class: 'link indietro', onclick: function () { scena(vista.da === 'foglio' || vista.da === 'compila' ? 'foglio' : 'archivio', f.id); } }, '← Indietro'),
      M.img('serata', 'illu-serata'),
      h('h1', null, 'La mia serata in una pagina'), h('p', { class: 'piccolo' }, T(f.titolo)),
      T(s.segnali) ? h('div', { class: 'gr-segnali' }, h('b', null, 'Segnali del corpo: '), s.segnali) : null,
      B.FASCE.map(function (fa, i) {
        var sf = s.fasce[i];
        return h('section', { class: 'gr-banda ' + fa.id }, h('h2', null, M.img(M.ImmaginiFascia[fa.id], 'illu-fascia'), fa.nome + ' · ' + fa.titolo),
          h('h3', null, 'Cosa faccio'), h('ul', null, sf.fai.filter(T).map(function (x) { return h('li', null, x); })),
          h('h3', null, 'Cosa NON faccio'), h('ul', null, sf.non.filter(T).map(function (x) { return h('li', null, x); })));
      }),
      riga('Messaggio-segnale:', s.messaggio), riga('Orario:', s.orario), riga('Numero di emergenza:', s.emergenza), riga('Frase dei fatti:', s.frase),
      W.avvisoMale(s),
      h('div', { class: 'riga-pulsanti' }, h('button', { type: 'button', class: 'btn btn-ghost', id: 'btnModSerata', onclick: function () { scena('compila', f.id, W.STEPS.length - 1); } }, 'Modifica'))));
  }

  /* ----- revisione del giorno dopo ----- */
  function vRevisione(f) {
    Mo.normalizza(f);
    var rv = f.revisione;
    function mod() { f.modificato = M.iso(); S.salva(); }
    main.appendChild(h('div', null,
      h('button', { type: 'button', class: 'link indietro', onclick: function () { S.salvaSubito(); scena('foglio', f.id); } }, '← ' + (T(f.titolo) || 'Il foglio')),
      M.img('p-revisione', 'illu-passo'),
      h('h1', null, 'Il giorno dopo'),
      UI.nota('Se una regola è saltata, non è un fallimento: è un’informazione. Guardo cosa è successo, senza giudicarmi.', 'dolce'),
      UI.campo('Cosa è successo', null, rv.successo, function (v) { rv.successo = v; mod(); }, { righe: 4 }),
      UI.campo('Cosa ha funzionato', null, rv.funzionato, function (v) { rv.funzionato = v; mod(); }, { righe: 4 }),
      UI.campo('Cosa non ha funzionato', null, rv.nonFunzionato, function (v) { rv.nonFunzionato = v; mod(); }, { righe: 4 }),
      UI.campo('Cosa cambio la prossima volta', null, rv.cambio, function (v) { rv.cambio = v; mod(); }, { righe: 4 }),
      h('div', { class: 'riga-pulsanti' },
        h('button', { type: 'button', class: 'btn', id: 'btnRivisto', onclick: function () {
          f.stato = 'rivisto'; rv.data = M.iso(); mod(); S.salvaSubito(); M.avviso('Il foglio è segnato come rivisto.'); scena('foglio', f.id);
        } }, 'Segna il foglio come rivisto'))));
  }

  /* ----- PDF ----- */
  function dialogoPdf(f) {
    Mo.normalizza(f);
    var stato = h('p', { class: 'nota', role: 'status', 'aria-live': 'polite' });
    var ios = M.Pdf.isIosApp();
    var btnPdf = h('button', { type: 'button', class: 'btn', id: 'p_go' }, ios ? 'Crea il PDF' : 'Salva come file PDF');
    var btnStampa = ios ? null : h('button', { type: 'button', class: 'btn btn-ghost', id: 'p_stampa' }, 'Stampa');
    var chiudi = h('button', { type: 'button', class: 'btn btn-ghost', id: 'p_chiudi' }, 'Chiudi');
    var sfondo = h('div', { class: 'sfondo' });
    var box = h('div', { class: 'dialogo', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dlgp' },
      h('h2', { id: 'dlgp', tabindex: '-1' }, 'PDF del foglio'),
      h('p', null, 'Pagina 1: la scheda (A4 orizzontale). Pagina 2: la serata in una pagina. Dalla pagina 3: il foglio di lavoro.'),
      stato, h('div', { class: 'riga-pulsanti' }, btnPdf, btnStampa, chiudi));
    sfondo.appendChild(box); document.body.appendChild(sfondo);
    chiudi.addEventListener('click', function () { sfondo.remove(); M.Pdf.pulisciStampa(); });
    if (btnStampa) btnStampa.addEventListener('click', function () { stato.textContent = 'Preparo la stampa…'; M.Pdf.stampa(f).then(function () { stato.textContent = ''; }, function (e) { stato.textContent = 'Non riesco: ' + e.message; }); });
    function crea() {
      btnPdf.disabled = true; btnPdf.textContent = 'Preparo il PDF…';
      stato.textContent = 'Ci vuole qualche secondo: non chiudere questa finestra.';
      M.Pdf.creaPdf(f, function (i, n) { stato.textContent = 'Pagina ' + i + ' di ' + n + '…'; }).then(function (blob) {
        var nome = M.Pdf.nomeFile();
        window.__ultimoPdf = blob;
        btnPdf.disabled = false; btnPdf.textContent = 'Salva o condividi il PDF';
        stato.textContent = 'Pronto. Dal menu che si apre puoi scegliere “Salva in File” oppure “Stampa”.';
        btnPdf.onclick = function () { M.Pdf.condividi(blob, nome, function (t) { stato.textContent = t; }); };
      }, function (e) {
        btnPdf.disabled = false; btnPdf.textContent = 'Riprova';
        stato.textContent = 'Non sono riuscita a preparare il PDF: ' + ((e && e.message) || 'errore sconosciuto') + ' Riprova.';
        btnPdf.onclick = crea;
      });
    }
    btnPdf.onclick = crea;
    box.querySelector('h2').focus();
  }

  /* ----- backup ----- */
  function chiediPassword(titolo, testo, conferma) {
    var p1 = h('input', { type: 'password', id: 'bkp1', autocomplete: 'off', 'aria-label': 'Password del backup' });
    var p2 = conferma ? h('input', { type: 'password', id: 'bkp2', autocomplete: 'off', 'aria-label': 'Ripeti la password' }) : null;
    var corpo = h('div', null, h('p', null, testo), h('div', { class: 'campo' }, h('label', { class: 'et', for: 'bkp1' }, 'Password'), p1),
      p2 ? h('div', { class: 'campo' }, h('label', { class: 'et', for: 'bkp2' }, 'Ripeti la password'), p2) : null);
    return UI.dialogo(titolo, corpo, [{ testo: 'Annulla', valore: null, classe: 'btn-ghost' }, { testo: 'Continua', valore: 'ok' }]).then(function (v) {
      if (v !== 'ok') return null;
      if (!p1.value) { M.avviso('Serve una password.'); return null; }
      if (p2 && p1.value !== p2.value) { M.avviso('Le due password non coincidono.'); return null; }
      return p1.value;
    });
  }
  function esportaBackup() {
    if (!S.fogli().length) { M.avviso('Non c’è ancora nessun foglio da salvare.'); return; }
    chiediPassword('Esporta un backup', 'Scegli una password per il file. Senza questa password il file non si può aprire, e io non la posso recuperare.', true).then(function (pw) {
      if (!pw) return;
      return S.esporta(pw).then(function (o) {
        var testo = JSON.stringify(o), nome = 'backup-marea-' + M.iso() + '.json';
        var blob = new Blob([testo], { type: 'application/json' });
        window.__ultimoBackup = testo;
        var stato = h('p', { class: 'nota', role: 'status' });
        var corpo = h('div', null, h('p', null, 'Il file è cifrato. Salvalo in un posto sicuro.'), stato);
        var sfondo = h('div', { class: 'sfondo' });
        var go = h('button', { type: 'button', class: 'btn', id: 'bk_salva' }, 'Salva o condividi il file');
        go.addEventListener('click', function () { M.Pdf.condividi(blob, nome, function (t) { stato.textContent = t; }); });
        var ch = h('button', { type: 'button', class: 'btn btn-ghost', id: 'bk_chiudi' }, 'Chiudi');
        ch.addEventListener('click', function () { sfondo.remove(); });
        sfondo.appendChild(h('div', { class: 'dialogo', role: 'dialog', 'aria-modal': 'true' }, h('h2', null, 'Backup pronto'), corpo, h('div', { class: 'riga-pulsanti' }, go, ch)));
        document.body.appendChild(sfondo); go.focus();
      });
    });
  }
  function importaFile(file) {
    file.text().then(function (testo) {
      return chiediPassword('Importa un backup', 'Scrivi la password scelta quando hai creato il file. I fogli verranno aggiunti all’archivio.', false).then(function (pw) {
        if (!pw) return;
        return S.leggiBackup(testo, pw).then(function (fogli) {
          var n = S.importa(fogli.map(Mo.normalizza)); M.avviso(n + (n === 1 ? ' foglio aggiunto.' : ' fogli aggiunti.')); scena('archivio');
        }, function (e) { M.avviso(e && e.message === 'password' ? 'Password errata, oppure il file è rovinato.' : 'Questo non sembra un backup di Marea.'); });
      });
    });
  }

  /* ----- impostazioni ----- */
  function vImpostazioni() {
    var t = tema();
    var seg = h('div', { class: 'tre', role: 'radiogroup', 'aria-label': 'Tema' }, [['notte', 'Notte'], ['giorno', 'Giorno']].map(function (o) {
      return h('button', { type: 'button', role: 'radio', class: 'chip', 'aria-checked': t === o[0] ? 'true' : 'false', onclick: function () { applicaTema(o[0]); disegna(); } }, o[1]);
    }));
    main.appendChild(h('div', null,
      h('button', { type: 'button', class: 'link indietro', onclick: function () { scena('archivio'); } }, '← I miei fogli'),
      h('h1', null, 'Impostazioni'),
      h('h3', null, 'Tema'), seg,
      h('h3', null, 'Sicurezza'),
      h('p', null, 'L’app si blocca da sola dopo 2 minuti in background. Il tasto ✕ in alto esce subito, cancella la chiave dalla memoria e apre una pagina neutra.'),
      h('div', { class: 'riga-pulsanti' },
        h('button', { type: 'button', class: 'btn btn-ghost', id: 'btnCambiaPin', onclick: cambiaPin }, 'Cambia il PIN'),
        h('button', { type: 'button', class: 'btn btn-ghost', id: 'btnCancella', onclick: cancellaTutto }, 'Cancella tutti i dati')),
      h('p', { class: 'piccolo' }, 'Marea versione ' + M.versione + '. Nessuna rete, nessuna notifica: tutto resta su questo telefono.')));
  }
  function cambiaPin() {
    function pinCampo(id, et) { var el = h('input', { type: 'password', id: id, inputmode: 'numeric', maxlength: '10', autocomplete: 'off' }); soloCifre(el); return [el, h('div', { class: 'campo' }, h('label', { class: 'et', for: id }, et), el)]; }
    var v0 = pinCampo('np0', 'PIN attuale'), a = pinCampo('np1', 'Nuovo PIN (4-10 cifre)'), b2 = pinCampo('np2', 'Ripeti il nuovo PIN');
    UI.dialogo('Cambia il PIN', h('div', null, v0[1], a[1], b2[1]), [{ testo: 'Annulla', valore: false, classe: 'btn-ghost' }, { testo: 'Cambia', valore: true }]).then(function (ok) {
      if (!ok) return;
      if (!/^\d{4,10}$/.test(a[0].value) || a[0].value !== b2[0].value) { M.avviso('Il nuovo PIN non è valido (4-10 cifre) o è diverso nei due campi.'); return; }
      S.verifica(v0[0].value).then(function () { return S.cambiaPin(a[0].value); }).then(function () { M.avviso('PIN cambiato.'); }, function (e) {
        M.avviso(e && e.message === 'pin' ? 'Il PIN attuale non è corretto.' : e && e.message === 'attesa' ? 'Troppi tentativi: riprova tra poco.' : 'Non sono riuscita a cambiare il PIN: i dati sono rimasti come prima.');
      });
    });
  }
  function cancellaTutto() {
    UI.conferma('Cancellare tutto?', 'Fogli, PIN e impostazioni spariscono da questo telefono. Non si può annullare.', 'Cancella tutto', true).then(function (ok) {
      if (ok) { S.cancellaTutto(); scena('setup'); }
    });
  }

  /* ---------- blocco e uscita rapida ---------- */
  function ripulisci() {
    [].forEach.call(document.querySelectorAll('.sfondo, #pdfBox'), function (e) { e.remove(); });
    M.Pdf.pulisciStampa(); window.__ultimoPdf = null; window.__ultimoBackup = null;
  }
  function blocca() {
    S.blocca(); ripulisci();
    if (ricaricaAlBlocco) { location.reload(); return; }
    vista = { nome: 'blocco' }; disegna();
  }
  function uscitaRapida() {
    /* si salva (al massimo ~300 ms di attesa), ma la schermata si svuota subito */
    var salvato = S.sbloccato() ? S.salvaSubito() : Promise.resolve();
    S.blocca(); ripulisci(); M.vuota(main); copri(true);
    document.title = 'Meteo';
    var fatto = false;
    function vai() { if (fatto) return; fatto = true; location.replace(PAGINA_NEUTRA); }
    setTimeout(vai, 300);
    salvato.then(vai, vai);
  }
  /* copertura a tutto schermo quando l'app va in background: l'anteprima dello switcher non mostra i testi */
  function copri(si) {
    var c = document.getElementById('copertura'); if (!c) return;
    if (si) { c.style.backgroundImage = M.Immagini.blocco ? 'linear-gradient(rgba(12,11,20,.55), rgba(12,11,20,.82)), url(' + M.Immagini.blocco + ')' : ''; c.hidden = false; }
    else c.hidden = true;
  }
  /* blocco per inattività in primo piano */
  var timerInattivo = null;
  function riarmaInattivita() {
    clearTimeout(timerInattivo);
    if (!S.sbloccato()) return;
    timerInattivo = setTimeout(function () { if (S.sbloccato()) blocca(); }, M.config.inattivoMs);
  }
  ['pointerdown', 'keydown', 'input', 'scroll', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, riarmaInattivita, { passive: true, capture: true }); });
  document.getElementById('btnBlocca').addEventListener('click', blocca);
  document.getElementById('btnEsci').addEventListener('click', uscitaRapida);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { nascostoDa = Date.now(); if (S.sbloccato()) S.salvaSubito(); copri(true); return; }
    copri(false);
    if (S.sbloccato() && nascostoDa && Date.now() - nascostoDa >= M.config.bloccoMs) blocca();
    else riarmaInattivita();
  });
  window.addEventListener('blur', function () { copri(true); });
  window.addEventListener('focus', function () { if (!document.hidden) copri(false); });
  window.addEventListener('pagehide', function () { copri(true); });
  window.addEventListener('pageshow', function (e) { document.title = 'Marea'; copri(false); if (e.persisted) { S.blocca(); ripulisci(); vista = { nome: 'blocco' }; disegna(); } });
  window.addEventListener('pagehide', function () { if (S.sbloccato()) S.salvaSubito(); });

  /* ---------- avvio ---------- */
  applicaTema(tema());
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      reg.addEventListener('updatefound', function () { if (navigator.serviceWorker.controller) ricaricaAlBlocco = true; });
    }).catch(function () { /* senza service worker l'app funziona lo stesso */ });
  }
  S.errore = function () { M.avviso('Non riesco a salvare: la memoria del telefono potrebbe essere piena.'); };
  disegna();
  window.Marea.debug = { stato: function () { return vista; }, blocca: blocca };
})();
