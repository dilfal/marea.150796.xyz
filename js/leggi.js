/* Marea – lettura di un foglio: pagina unica in sola lettura, nell'ordine dei passi, con i Preferiti.
   Si scrive solo f.preferiti: tutto il resto si legge da una copia del foglio. Il testo entra solo con textContent (h()). */
window.Marea = window.Marea || {};
Marea.Leggi = (function () {
  var M = window.Marea, h = M.h, B = M.Bib, Mo = M.Modello, W = M.Wizard;
  var T = function (s) { return typeof s === 'string' ? s.trim() : ''; };
  var STELLA = 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6-4.5-4.2 6.1-.8z';

  /* ---------- chiavi dei preferiti: id stabile quando c'è, altrimenti hash del testo, mai l'indice ---------- */
  function hash(t) {
    var n = 2166136261;
    for (var i = 0; i < t.length; i++) { n ^= t.charCodeAt(i); n = Math.imul(n, 16777619); }
    return (n >>> 0).toString(36);
  }
  function chiave(sez, id, testo) { return sez + ':' + (typeof id === 'string' && id ? id : '#' + hash(JSON.stringify(testo))); }

  /* ---------- mattoni: ognuno ritorna null se non c'è niente da mostrare ---------- */
  function pieni(l) { return l.filter(Boolean); }
  function testo(t, classe) { return T(t) ? h('p', { class: 'lg-testo ' + (classe || '') }, T(t)) : null; }
  function campo(et, v, classe) { return T(v) ? h('div', { class: 'lg-campo ' + (classe || '') }, h('span', { class: 'lg-et' }, et), h('p', { class: 'lg-testo' }, T(v))) : null; }
  function etichette(lista, classe) {
    return lista.length ? h('ul', { class: 'lg-tags ' + (classe || '') }, lista.map(function (x) { return h('li', null, x); })) : null;
  }
  function elenco(lista, ordinato) {
    var v = (lista || []).filter(T);
    return v.length ? h(ordinato ? 'ol' : 'ul', { class: 'lg-elenco' }, v.map(function (x) { return h('li', null, x); })) : null;
  }
  function scheda(figli, classe) { var v = pieni(figli); return v.length ? h('div', { class: 'lg-scheda ' + (classe || '') }, v) : null; }
  /* una voce che si può segnare: k = chiave, cosa = nome per la stella, gr = titoletto del gruppo */
  function voce(k, cosa, nodo, gr) { return nodo ? { k: k, cosa: cosa, n: nodo, gr: gr || null } : null; }
  function libero(nodo, gr) { return nodo ? { k: null, n: nodo, gr: gr || null } : null; }
  function breve(t) { t = T(t).replace(/\s+/g, ' '); return t.length > 60 ? t.slice(0, 57) + '…' : t; }
  function peso(n) { return n === null || n === undefined || n === '' ? '' : n + ' su 10'; }

  /* ---------- le sezioni, una per passo ---------- */
  var S = {};

  S.attivita = function (f) {
    var a = f.attivita;
    return [libero(scheda([campo('Cosa farò', a.cosa), campo('Con chi', a.con), campo('Quando', a.quando), campo('Dove', a.luogo)], 'lg-dove'))];
  };

  S.situazione = function (f) {
    return [libero(scheda([campo('Temo di…', f.situazione, 'lg-grande')]))];
  };

  S.emozioni = function (f) {
    var e = f.emozioni, v = e.scelte.map(function (id) { return B.etichetta(B.EMOZIONI, id); });
    if (T(e.altre)) v.push(T(e.altre));
    return [libero(etichette(v, 'lg-emo')),
      libero(scheda([campo('Quanto sono intense adesso', peso(e.adesso)), campo('Quanto temo che saranno', peso(e.temo))], 'lg-numeri'))];
  };

  S.corpo = function (f) {
    var out = B.SEGNALI.map(function (fam) {
      var v = fam.voci.filter(function (x) { return f.corpo.scelti.indexOf(x[0]) >= 0; }).map(function (x) { return x[1]; });
      return libero(v.length ? h('div', null, h('h3', null, fam.nome), etichette(v)) : null);
    });
    out.push(libero(scheda([campo('I miei segnali', f.corpo.libero)])));
    return out;
  };

  S.conseguenze = function (f) {
    var c = f.conseguenze;
    var out = c.scelte.filter(function (id) { return id !== 'sostanze'; }).map(function (id) {
      var d = T(c.dettagli && c.dettagli[id]), conf = c.stati && c.stati[id] === 'confermare';
      return libero(h('div', { class: 'lg-riga' }, h('p', { class: 'lg-testo' }, h('b', null, B.etichetta(B.CONSEGUENZE, id))),
        conf ? h('span', { class: 'lg-segno' }, 'Da confermare') : null, testo(d, 'lg-det')));
    });
    out.push(libero(scheda([campo('Altro', c.altre)])));
    return out;
  };

  /* ogni pensiero sta insieme ai suoi fatti */
  S.rimuginio = function (f) {
    return f.pensieri.map(function (p) {
      if (!p || !(T(p.testo) || T(p.fatti) || T(p.emozioni))) return null;
      var trappole = (p.trappole || []).map(function (id) { return B.etichetta(B.TRAPPOLE, id); });
      var nodo = h('div', { class: 'lg-coppia' },
        h('div', { class: 'lg-pensiero' }, h('span', { class: 'lg-et' }, 'Il pensiero dice'),
          testo(T(p.testo) ? M.virg(p.testo) : '(pensiero senza testo)', 'lg-cita'),
          etichette(T(p.emozioni).split(',').map(T).filter(Boolean), 'lg-emo'),
          etichette(trappole, 'lg-tipi')),
        T(p.fatti) ? h('div', { class: 'lg-fatti' }, h('span', { class: 'lg-et' }, 'I fatti dicono'), testo(p.fatti)) : null);
      return voce(chiave('rimuginio', p.id, [p.testo, p.fatti]), 'pensiero «' + breve(p.testo || p.fatti) + '»', nodo);
    });
  };

  S.fatti = function (f) {
    var frase = T(f.fraseFatti);
    return [
      frase ? voce(chiave('fatti', null, frase), 'frase dei fatti', h('figure', { class: 'lg-frase' },
        h('figcaption', { class: 'lg-et' }, 'La frase dei fatti'), h('blockquote', null, M.virg(frase)))) : null,
      libero(scheda([campo('I fatti che trovo io', f.fattiTrovati), campo('Cosa mi dicono questi fatti?', f.cosaDicono)]))
    ];
  };

  S.giustificate = function (f) {
    var NOMI = { si: 'Giustificata dai fatti', no: 'Non dai fatti', parte: 'Da guardare' };
    var voci = f.emozioni.scelte.map(function (id) { return [id, B.etichetta(B.EMOZIONI, id)]; });
    if (T(f.emozioni.altre)) voci.push(['altra', T(f.emozioni.altre)]);
    return voci.map(function (v) {
      var g = f.giustificate[v[0]];
      if (!g || !(g.esito || T(g.perche))) return null;
      return libero(h('div', { class: 'lg-riga' }, h('h3', null, v[1]),
        NOMI[g.esito] ? h('span', { class: 'lg-segno' }, NOMI[g.esito]) : null, testo(g.perche)));
    });
  };

  S.volte = function (f) {
    var A = 'Le volte che confermano il pensiero difficile', Bn = 'Le volte che vanno nel verso opposto';
    var out = f.volteA.map(function (r) {
      return libero(r ? scheda([campo('Quando', r.quando), campo('Cosa è successo', r.cosa), campo('Cosa ho visto o sentito', r.visto),
        campo('Cosa ho pensato', T(r.pensato) ? M.virg(r.pensato) : '')]) : null, A);
    });
    return out.concat(f.volteB.map(function (r) {
      if (!r || !(T(r.quando) || T(r.cosa))) return null;
      return voce(chiave('volte', null, [T(r.quando), T(r.cosa)]), 'volta andata bene «' + breve(r.cosa || r.quando) + '»',
        scheda([campo('Quando', r.quando), campo('Cosa è successo', r.cosa)], 'lg-bene'), Bn);
    }));
  };

  S.confronto = function (f) {
    return B.CONFRONTO.map(function (q, i) { return libero(scheda([campo(q, f.confronto[i])])); });
  };

  S.insieme = function (f) {
    return f.insieme.map(function (t) {
      return T(t) ? voce(chiave('insieme', null, T(t)), 'frase «' + breve(t) + '»', scheda([testo(t, 'lg-cita')], 'lg-insieme')) : null;
    });
  };

  function gruppoPc(titolo, voci, totale, classe) {
    var v = (voci || []).filter(function (x) { return x && (T(x.testo) || T(x.emo) || x.punti); });
    if (!v.length) return null;
    return h('div', { class: 'lg-pc ' + classe }, h('h4', null, h('span', null, titolo), h('span', { class: 'lg-tot' }, 'Totale ' + totale)),
      h('ul', null, v.map(function (x) {
        return h('li', null, h('span', { class: 'lg-pc-t' }, T(x.testo) || '(senza testo)', T(x.emo) ? h('span', { class: 'lg-pc-e' }, T(x.emo)) : null),
          x.punti ? h('span', { class: 'lg-pc-p' }, peso(x.punti)) : null);
      })));
  }
  S.procontro = function (f) {
    return f.procontro.map(function (pc) {
      if (!pc || !pc.a || !pc.b) return null;
      var quad = pc.tipo === 'quadrante', t = Mo.totali(pc);
      var a = pieni([gruppoPc('Pro', pc.a.pro, t.aPro, 'pro'), gruppoPc('Contro', pc.a.contro, t.aContro, 'contro')]);
      var b = quad ? pieni([gruppoPc('Pro', pc.b.pro, t.bPro, 'pro'), gruppoPc('Contro', pc.b.contro, t.bContro, 'contro')]) : [];
      if (!(a.length || b.length || T(pc.titolo) || T(pc.titoloB) || T(pc.vedo) || T(pc.scelgo))) return null;
      var nodo = h('div', { class: 'lg-scheda' },
        T(pc.titolo) ? h('h3', null, T(pc.titolo)) : (quad ? h('h3', null, 'Prima opzione') : null), a,
        quad && (b.length || T(pc.titoloB)) ? [h('h3', null, T(pc.titoloB) || 'Seconda opzione'), b] : null,
        campo('Cosa vedo', pc.vedo), campo('Scelgo di…', pc.scelgo));
      return voce(chiave('procontro', pc.id, [pc.titolo, pc.titoloB, pc.a, pc.b]), 'pro e contro «' + breve(pc.titolo || 'senza titolo') + '»', nodo);
    });
  };

  S.obiettivi = function (f) {
    var o = f.obiettivi, G = 'I miei obiettivi principali', Gp = 'Obiettivi in più, se ce la faccio', Gc = 'Come controllo se ci sono riuscita';
    var out = o.principali.map(function (p) {
      var passi = ((p && p.passi) || []).filter(T);
      if (!p || !(T(p.testo) || T(p.scadenza) || passi.length)) return null;
      return voce(chiave('obiettivi', null, [p.testo, p.scadenza, passi]), 'obiettivo «' + breve(p.testo || passi[0] || p.scadenza) + '»',
        scheda([testo(p.testo, 'lg-forte'), campo('Scadenza', p.scadenza), passi.length ? h('span', { class: 'lg-et' }, 'Passi') : null, elenco(passi, true)]), G);
    });
    [['breve', 'A breve termine'], ['medio', 'A medio termine'], ['lungo', 'A lungo termine']].forEach(function (x) {
      var t = T(o[x[0]]);
      if (t) out.push(voce(chiave('obiettivi', null, [x[0], t]), 'obiettivo ' + x[1].toLowerCase(), scheda([campo(x[1], t)]), Gp));
    });
    var oc = o.controllo, lista = oc.breve.filter(function (v) { return T(v.testo); });
    if (lista.length) out.push(libero(h('div', { class: 'lg-scheda' }, h('span', { class: 'lg-et' }, 'Breve termine'),
      h('ul', { class: 'lg-check' }, lista.map(function (v) {
        return h('li', null, h('span', { class: 'lg-segno' + (v.fatto ? ' ok' : '') }, v.fatto ? '✓ Fatto' : 'Da fare'), h('span', { class: 'lg-testo' }, T(v.testo)));
      }))), Gc));
    out.push(libero(scheda([campo('Medio termine', oc.medio), campo('Lungo termine', oc.lungo)]), Gc));
    return out;
  };

  function strategia(s, fase) {
    var img = (M.ImmaginiStrategia[s.sid] || []).map(function (n) { return M.img(n, 'strat-img'); });
    var passi = Array.isArray(s.passi) ? s.passi : [];
    var nodo = scheda([T(s.nome) ? h('h4', null, T(s.nome)) : null, T(s.rif) ? h('p', { class: 'lg-rif' }, T(s.rif)) : null,
      img.length ? h('div', { class: 'strat-imgs' }, img) : null,
      campo('Quando', s.quando), passi.filter(T).length ? h('span', { class: 'lg-et' }, 'Come fare') : null, elenco(passi, true),
      campo('Perché mi aiuta', s.perche), campo('In breve', s.azione)]);
    return voce(chiave('strategie', s.sid, [s.nome, passi]), 'strategia ' + breve(s.nome), nodo, fase);
  }
  S.strategie = function (f) {
    var out = [], note = B.FASI.map(function (x) { return x[0]; });
    B.FASI.forEach(function (fase) {
      f.strategie.forEach(function (s) { if (s && s.fase === fase[0]) out.push(strategia(s, fase[1])); });
    });
    f.strategie.forEach(function (s) { if (s && note.indexOf(s.fase) < 0) out.push(strategia(s, 'Altre')); });
    return out;
  };

  S.serata = function (f) {
    var s = f.serata;
    if (!s) return [];
    var out = [libero(scheda([campo('Segnali del corpo che mi avvisano', s.segnali)]))];
    B.FASCE.forEach(function (fa, i) {
      var sf = (s.fasce || [])[i];
      if (!sf) return;
      var fai = elenco(sf.fai), non = elenco(sf.non);
      if (!fai && !non) return;
      out.push(voce(chiave('serata', fa.id), 'fascia ' + fa.nome + ', ' + fa.titolo, h('div', { class: 'lg-fascia ' + fa.id },
        h('h3', null, M.img(M.ImmaginiFascia[fa.id], 'illu-fascia'), h('span', null, fa.nome + ' · ' + fa.titolo)),
        fai ? [h('span', { class: 'lg-et' }, 'Cosa faccio'), fai] : null,
        non ? [h('span', { class: 'lg-et' }, 'Cosa NON faccio'), non] : null)));
    });
    if (T(s.messaggio)) out.push(voce(chiave('serata', null, ['messaggio', T(s.messaggio)]), 'messaggio-segnale', scheda([campo('Messaggio-segnale', s.messaggio, 'lg-grande')])));
    out.push(libero(scheda([campo('Orario', s.orario), campo('Numero di emergenza', s.emergenza), campo('Frase dei fatti', s.frase)])));
    out.push(libero(W.avvisoMale(s)));
    return out;
  };

  function revisione(f) {
    var r = f.revisione;
    return [libero(scheda([campo('Cosa è successo', r.successo), campo('Cosa ha funzionato', r.funzionato),
      campo('Cosa non ha funzionato', r.nonFunzionato), campo('Cosa cambio la prossima volta', r.cambio)]))];
  }

  function sezioni(f) {
    var lista = W.STEPS.map(function (s) { return { id: s.id, titolo: s.titolo, parti: pieni(S[s.id](f)) }; });
    lista.push({ id: 'revisione', titolo: 'Il giorno dopo', parti: pieni(revisione(f)) });
    return lista.filter(function (s) { return s.parti.length; });
  }

  /* copia da leggere: normalizza e assicuraSerata scrivono nel foglio */
  function copiaDaLeggere(f) {
    var c = Mo.normalizza(M.copia(f));
    if (c.serata) Mo.assicuraSerata(c);
    return c;
  }
  /* c'è qualcosa da leggere? Una serata generata in automatico, senza niente di scritto, da sola non conta */
  function disponibile(f) {
    try {
      var c = copiaDaLeggere(f), s = c.serata;
      var scritta = !!s && !!(s.modificata || T(s.messaggio) || T(s.orario) || T(s.emergenza));
      return sezioni(c).some(function (x) { return x.id !== 'serata' || scritta; });
    } catch (e) {   /* ultima rete: «Leggi» non deve sparire in silenzio */
      return W.STEPS.some(function (p) { try { return p.fatto(f); } catch (e2) { return false; } });
    }
  }
  /* almeno una stella su una voce che c'è ancora (le chiavi orfane non contano) */
  function haPreferiti(f) {
    try {
      var c = copiaDaLeggere(f), p = c.preferiti;
      return p.length > 0 && sezioni(c).some(function (s) { return s.parti.some(function (x) { return x.k && p.indexOf(x.k) >= 0; }); });
    } catch (e) { return false; }
  }

  /* ---------- la schermata; ctx: { indietro: fn, modifica: fn, soloPreferiti: bool, livello: n, salvaLivello: fn(n), salva: fn } ---------- */
  function schermata(f, ctx) {
    var LIVELLI = M.Lettura.LIVELLI;
    var livello = typeof ctx.livello === 'number' && ctx.livello >= 0 && ctx.livello < LIVELLI.length ? ctx.livello : M.Lettura.PREDEFINITO;
    var c = copiaDaLeggere(f);
    if (!Array.isArray(f.preferiti)) f.preferiti = [];

    var stelle = [], solo = false, posizione = 0;
    function segnata(k) { return f.preferiti.indexOf(k) >= 0; }
    function stella(p) {
      var b = h('button', { type: 'button', class: 'lg-stella', 'data-k': p.k, 'aria-pressed': segnata(p.k) ? 'true' : 'false',
        'aria-label': 'Preferito: ' + p.cosa }, M.svg(STELLA, 24));
      b.addEventListener('click', function () {
        var i = f.preferiti.indexOf(p.k);
        if (i < 0) f.preferiti.push(p.k); else f.preferiti.splice(i, 1);
        stelle.forEach(function (x) { if (x.getAttribute('data-k') === p.k) x.setAttribute('aria-pressed', i < 0 ? 'true' : 'false'); });
        ctx.salva();
      });
      stelle.push(b);
      return b;
    }
    function sezione(s, parti, prefisso, conImmagine) {
      var gruppo = null, figli = [];
      parti.forEach(function (p) {
        if (p.gr && p.gr !== gruppo) figli.push(h('h3', { class: 'lg-gruppo' }, p.gr));
        gruppo = p.gr;
        /* un nodo non può stare in due posti: nei Preferiti se ne usa una copia */
        var n = prefisso === 'lg-p-' ? p.n.cloneNode(true) : p.n;
        figli.push(p.k ? h('div', { class: 'lg-voce' }, n, stella(p)) : n);
      });
      return h('section', { class: 'lg-sez', id: prefisso + s.id, 'data-sez': s.id, 'aria-labelledby': prefisso + s.id + '-t' },
        conImmagine ? M.img('p-' + s.id, 'lg-illu') : null,
        h('h2', { id: prefisso + s.id + '-t', tabindex: '-1' }, s.titolo), figli);
    }

    var lista = sezioni(c);
    var tutto = h('div', { class: 'lg-tutto' }, lista.map(function (s) { return sezione(s, s.parti, 'lg-s-', true); }));
    /* sta dentro «tutto»: nella vista Preferiti non c'è */
    tutto.appendChild(h('div', { class: 'riga-pulsanti lg-fine' }, h('button', { type: 'button', class: 'btn btn-ghost btn-block', id: 'lgModifica', onclick: ctx.modifica }, 'Modifica')));
    var preferiti = h('div', { class: 'lg-preferiti', hidden: true });
    function disegnaPreferiti() {
      M.vuota(preferiti);
      stelle = stelle.filter(function (x) { return tutto.contains(x); });
      var trovati = 0;
      lista.forEach(function (s) {
        var parti = s.parti.filter(function (p) { return p.k && segnata(p.k); });
        if (parti.length) { trovati++; preferiti.appendChild(sezione(s, parti, 'lg-p-', false)); }
      });
      if (!trovati) preferiti.appendChild(h('p', { class: 'lg-vuoto' }, 'Non hai ancora preferiti. Tocca la stella accanto a una voce per ritrovarla qui.'));
    }

    var bIndice = h('button', { type: 'button', class: 'btn btn-ghost', id: 'lgIndice', 'aria-haspopup': 'dialog' }, 'Indice');
    var bPref = h('button', { type: 'button', class: 'btn btn-ghost', id: 'lgPref', 'aria-pressed': 'false' }, 'Preferiti');
    var meno = h('button', { type: 'button', class: 'btn btn-ghost lg-a', id: 'lgMeno', 'aria-label': 'Testo più piccolo' }, 'A−');
    var piu = h('button', { type: 'button', class: 'btn btn-ghost lg-a', id: 'lgPiu', 'aria-label': 'Testo più grande' }, 'A+');
    var barra = h('div', { class: 'lg-barra', role: 'toolbar', 'aria-label': 'Comandi di lettura' }, bIndice, bPref, meno, piu);
    var radice = h('div', { class: 'leggi' });

    function sottoBarra() { var t = document.querySelector('.top'); return (t ? t.offsetHeight : 0) + barra.offsetHeight + 8; }
    function vaiA(sez) {
      sez.style.scrollMarginTop = sottoBarra() + 'px';
      sez.scrollIntoView({ block: 'start' });
      sez.querySelector('h2').focus({ preventScroll: true });
    }
    bIndice.addEventListener('click', function () {
      var visibili = [].slice.call((solo ? preferiti : tutto).querySelectorAll('.lg-sez'));
      var scelta = null;
      var corpo = h('div', { class: 'lg-indice' }, visibili.length ? h('ol', null, visibili.map(function (sez) {
        return h('li', null, h('button', { type: 'button', class: 'lt-voce', onclick: function () {
          scelta = sez;
          var chiudi = corpo.parentNode.querySelector('.lg-chiudi');
          chiudi.click(); vaiA(scelta);
        } }, sez.querySelector('h2').textContent));
      })) : h('p', null, 'Qui non c’è ancora niente.'));
      M.UI.dialogo('Indice', corpo, [{ testo: 'Chiudi', valore: null, classe: 'btn-ghost lg-chiudi' }]);
      corpo.parentNode.classList.add('lg-dialogo');
    });
    bPref.addEventListener('click', function () {
      solo = !solo;
      bPref.setAttribute('aria-pressed', solo ? 'true' : 'false');
      if (solo) {
        posizione = window.scrollY;
        disegnaPreferiti(); tutto.hidden = true; preferiti.hidden = false;
        var y = preferiti.getBoundingClientRect().top + window.scrollY - sottoBarra();
        if (window.scrollY > y) window.scrollTo(0, Math.max(0, y));
      } else {
        preferiti.hidden = true; tutto.hidden = false;
        window.scrollTo(0, posizione);
      }
    });
    function applica() {
      radice.style.setProperty('--lt-k', LIVELLI[livello]);
      meno.disabled = livello <= 0; piu.disabled = livello >= LIVELLI.length - 1;
    }
    meno.addEventListener('click', function () { if (livello > 0) { livello--; applica(); ctx.salvaLivello(livello); } });
    piu.addEventListener('click', function () { if (livello < LIVELLI.length - 1) { livello++; applica(); ctx.salvaLivello(livello); } });

    [h('button', { type: 'button', class: 'link indietro', onclick: ctx.indietro }, '← Indietro'),
      h('header', { class: 'lg-testata' }, M.img(M.copertina(c.id), 'lg-cop'),
        h('h1', null, T(c.titolo) || 'Senza titolo'),
        T(c.data) ? h('p', { class: 'lg-data' }, M.dataIt(c.data)) : null,
        T(c.nome) ? h('p', { class: 'lg-nome' }, T(c.nome)) : null),
      barra, tutto, preferiti].forEach(function (n) { radice.appendChild(n); });
    applica();
    if (ctx.soloPreferiti) {   /* aperta dai Preferiti: tornando a tutto il foglio si parte dall'inizio */
      solo = true; bPref.setAttribute('aria-pressed', 'true');
      disegnaPreferiti(); tutto.hidden = true; preferiti.hidden = false;
    }
    return radice;
  }

  return { schermata: schermata, disponibile: disponibile, haPreferiti: haPreferiti };
})();
