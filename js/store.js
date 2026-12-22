/* Marea – archivio cifrato sul dispositivo. Niente PIN all'apertura: una chiave AES-GCM 256 NON estraibile (WebCrypto) sta in IndexedDB
   (database «marea», una sola voce) e cifra il blob che sta in localStorage (marea.dati2). Le due cose insieme servono per leggere i dati.
   Se IndexedDB non c'è, l'app si ferma con un errore: non si salva mai in chiaro.
   Formato vecchio (fino alla 1.3): marea.meta + marea.dati cifrati col PIN. Si migra una volta sola chiedendo il PIN (migra()).
   In localStorage restano anche marea.tema (notte o giorno). Tutto il resto sta solo nel blob. */
window.Marea = window.Marea || {};
Marea.Store = (function () {
  var C = Marea.Crypto;
  var K_META = 'marea.meta', K_DATI = 'marea.dati', K_TENT = 'marea.tent', K_DATI2 = 'marea.dati2';
  var DB = 'marea', OGG = 'chiavi', VOCE = 'k';
  var chiave = null, stato = null, timer = null, sporco = false, coda = Promise.resolve(), chiaveNuova = null;

  function leggi(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function scrivi(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  function vuoto() { return { v: 1, fogli: [], letture: [], opzioni: {} }; }
  function completa(s) { if (!Array.isArray(s.letture)) s.letture = []; if (!s.opzioni || typeof s.opzioni !== 'object') s.opzioni = {}; return s; }
  function errore(codice) { return new Error(codice); }

  /* ---- la chiave del dispositivo in IndexedDB ---- */
  function apriDb() {
    return new Promise(function (ok, ko) {
      if (!window.indexedDB) { ko(errore('idb')); return; }
      var r;
      try { r = indexedDB.open(DB, 1); } catch (e) { ko(errore('idb')); return; }
      r.onupgradeneeded = function () { r.result.createObjectStore(OGG); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = r.onblocked = function () { ko(errore('idb')); };
    });
  }
  function conDb(fn) {
    return apriDb().then(function (db) {
      return new Promise(function (ok, ko) {
        var tx, ris;
        try { tx = db.transaction(OGG, 'readwrite'); ris = fn(tx.objectStore(OGG)); } catch (e) { db.close(); ko(errore('idb')); return; }
        tx.oncomplete = function () { db.close(); ok(ris.result); };
        tx.onerror = tx.onabort = function () { db.close(); ko(errore('idb')); };
      });
    });
  }
  function leggiChiave() { return conDb(function (st) { return st.get(VOCE); }); }
  function salvaChiave(k) { return conDb(function (st) { return st.put(k, VOCE); }); }
  /* nuova chiave non estraibile; si salva e si rilegge per essere sicuri che il browser la tenga davvero */
  function creaChiave() {
    return C.generaChiave().then(function (nuova) {
      /* get + add nella stessa transazione: se un altro avvio ha già creato la chiave, si usa quella (add fallirebbe) */
      return apriDb().then(function (db) {
        return new Promise(function (ok, ko) {
          var tx;
          try {
            tx = db.transaction(OGG, 'readwrite'); var st = tx.objectStore(OGG), g = st.get(VOCE);
            g.onsuccess = function () { if (!g.result) st.add(nuova, VOCE); };
          } catch (e) { db.close(); ko(errore('idb')); return; }
          tx.oncomplete = function () { db.close(); ok(); };
          tx.onerror = tx.onabort = function () { db.close(); ko(errore('idb')); };
        });
      }).then(leggiChiave).then(function (l) { if (!l) throw errore('idb'); return l; });
    }, function () { throw errore('idb'); });
  }
  function scriviBlob(k, json) {
    return C.cifra(k, json).then(function (b) {
      try { scrivi(K_DATI2, { v: 2, iv: b.iv, ct: b.ct }); } catch (e) { throw errore('scrittura'); }
    });
  }
  function leggiBlob(k) {
    var d = leggi(K_DATI2);
    if (!d || !d.iv || !d.ct) return Promise.reject(errore('manca'));
    return C.decifra(k, d.iv, d.ct).then(function (t) { return t; });
  }
  function dimenticaVecchio() { [K_META, K_DATI, K_TENT].forEach(function (k) { localStorage.removeItem(k); }); }
  function haVecchio() { var m = leggi(K_META), d = leggi(K_DATI); return !!(m && m.salt && d && d.ct); }

  /* all'avvio: 'pronto' (dati aperti), 'migra' (c'è il formato vecchio: serve migra(pin)); errori: 'idb', 'chiave', 'scrittura', 'formato' */
  function avvia() {
    chiave = null; stato = null; chiaveNuova = null;
    return leggiChiave().then(function (k) {
      var d2 = leggi(K_DATI2);
      if (d2) {
        if (!k) throw errore('chiave');
        return leggiBlob(k).then(function (t) {
          var s = JSON.parse(t);
          if (!s || !Array.isArray(s.fogli)) throw errore('formato');
          completa(s);
          chiave = k; stato = s; dimenticaVecchio();
          return 'pronto';
        }, function (e) { throw e && e.message === 'formato' ? e : errore('chiave'); });
      }
      return (k ? Promise.resolve(k) : creaChiave()).then(function (kk) {
        if (haVecchio()) { chiaveNuova = kk; return 'migra'; }
        var s = vuoto();
        return scriviBlob(kk, JSON.stringify(s)).then(function () { chiave = kk; stato = s; return 'pronto'; });
      });
    });
  }
  /* migrazione: PIN giusto -> si ricifra con la chiave del dispositivo; i dati vecchi spariscono solo dopo che la scrittura nuova è stata riletta */
  function migra(pin) {
    var m = leggi(K_META), d = leggi(K_DATI);
    if (!m || !d || !chiaveNuova) return Promise.reject(errore('manca'));
    return C.chiave(pin, C.unb64(m.salt), m.iter).then(function (k) { return C.decifra(k, d.iv, d.ct); }).then(null, function () { throw errore('pin'); }).then(function (testo) {
      var s = JSON.parse(testo);
      if (!s || !Array.isArray(s.fogli)) throw errore('formato');
      completa(s);
      var json = JSON.stringify(s);
      return scriviBlob(chiaveNuova, json).then(function () { return leggiBlob(chiaveNuova); }).then(function (r) {
        if (r !== json) { localStorage.removeItem(K_DATI2); throw errore('scrittura'); }
        chiave = chiaveNuova; stato = s; chiaveNuova = null; dimenticaVecchio();
        return s;
      });
    });
  }
  function sbloccato() { return !!(chiave && stato); }

  /* scrive il blob: JSON e chiave si catturano subito, così si può azzerare lo stato senza perdere il salvataggio */
  function salvaSubito() {
    clearTimeout(timer); timer = null;
    if (!chiave || !stato) return coda;
    var kc = chiave, json = JSON.stringify(stato);
    sporco = false;
    coda = coda.then(function () { return scriviBlob(kc, json); })
      .catch(function () { sporco = true; if (Marea.Store && typeof Marea.Store.errore === 'function') Marea.Store.errore(); });
    return coda;
  }
  function salva() { sporco = true; clearTimeout(timer); timer = setTimeout(salvaSubito, 500); }
  /* toglie i dati dalla memoria (uscita rapida, ritorno dalla cache del browser); prima salva se serve */
  function scarica() {
    if (sporco && chiave && stato) salvaSubito();
    chiave = null; stato = null; sporco = false;
  }
  function cancellaTutto() {
    clearTimeout(timer); timer = null; chiave = null; stato = null; chiaveNuova = null; sporco = false;
    function pulisci() { [K_META, K_DATI, K_DATI2, K_TENT, 'marea.tema'].forEach(function (k) { localStorage.removeItem(k); }); }
    /* si aspetta che un salvataggio già in coda finisca, poi si cancella tutto (anche il blob che avesse appena scritto) */
    return coda.catch(function () { /* niente */ }).then(function () {
      pulisci();
      return new Promise(function (ok) {
        if (!window.indexedDB) { ok(); return; }
        var r;
        try { r = indexedDB.deleteDatabase(DB); } catch (e) { ok(); return; }
        r.onsuccess = r.onerror = r.onblocked = function () { ok(); };
      });
    }).then(pulisci);
  }

  /* ---- fogli ---- */
  function fogli() { return stato ? stato.fogli : []; }
  function foglio(id) { return fogli().filter(function (f) { return f.id === id; })[0] || null; }
  function aggiungi(f) { stato.fogli.unshift(f); salva(); return f; }
  function elimina(id) { stato.fogli = stato.fogli.filter(function (f) { return f.id !== id; }); salva(); }
  function opzioni() { return stato.opzioni; }

  /* ---- backup cifrato con una password a scelta ----
     { formato: 'marea-backup', v: 1, kdf: {nome:'PBKDF2', hash:'SHA-256', iter, salt}, cifrario: {nome:'AES-GCM', iv}, dati: base64 }
     I dati, decifrati, sono il JSON { fogli: [...], letture: [...], esportato: 'AAAA-MM-GG' } (i backup vecchi senza «letture» restano validi). */
  function esporta(password) {
    var salt = C.casuali(16), json = JSON.stringify({ fogli: stato.fogli, letture: stato.letture, esportato: Marea.iso() });
    return C.chiave(password, salt, C.ITER).then(function (k) { return C.cifra(k, json); }).then(function (b) {
      return { formato: 'marea-backup', v: 1, kdf: { nome: 'PBKDF2', hash: 'SHA-256', iter: C.ITER, salt: C.b64(salt) },
        cifrario: { nome: 'AES-GCM', iv: b.iv }, dati: b.ct };
    });
  }
  function leggiBackup(testo, password) {
    var o;
    try { o = JSON.parse(testo); } catch (e) { return Promise.reject(new Error('file')); }
    if (!o || o.formato !== 'marea-backup' || !o.kdf || !o.cifrario || !o.dati || !(o.kdf.iter >= 100000 && o.kdf.iter <= 2000000)) return Promise.reject(new Error('file'));
    return C.chiave(password, C.unb64(o.kdf.salt), o.kdf.iter).then(function (k) {
      return C.decifra(k, o.cifrario.iv, o.dati);
    }).then(function (t) {
      var d = JSON.parse(t);
      if (!d || !Array.isArray(d.fogli)) throw new Error('file');
      return { fogli: d.fogli, letture: Array.isArray(d.letture) ? d.letture : [] };
    }, function () { throw new Error('password'); });
  }
  /* ---- letture (testi da rileggere, sola lettura) ---- */
  var MAXB = 500, MAXS = 200, MAXR = 300, MAXT = 20000;
  function testo(v) { return typeof v === 'string' ? v.slice(0, MAXT) : ''; }
  function dataOk(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; }
  function isoOk(v) { return typeof v === 'string' && v.length < 40 && !isNaN(Date.parse(v)) ? v : ''; }
  /* ripulisce una lista di blocchi: tipi sconosciuti o malformati ignorati */
  function blocchi(lista) {
    var out = [];
    if (!Array.isArray(lista)) return out;
    lista.slice(0, MAXB).forEach(function (b) {
      if (!b || typeof b !== 'object') return;
      if (b.t === 'p' || b.t === 'sottotitolo' || b.t === 'evidenza') { if (typeof b.testo === 'string' && b.testo) out.push({ t: b.t, testo: testo(b.testo) }); }
      else if (b.t === 'elenco') {
        var v = Array.isArray(b.voci) ? b.voci.filter(function (x) { return typeof x === 'string'; }).slice(0, MAXR).map(testo) : [];
        if (v.length) out.push({ t: 'elenco', voci: v });
      } else if (b.t === 'chiama') {
        var num = typeof b.numero === 'string' ? b.numero.replace(/(?!^)\+/g, '').replace(/[^\d+]/g, '').slice(0, 20) : '';
        if (/\d{2,}/.test(num) && typeof b.etichetta === 'string' && b.etichetta.trim()) out.push({ t: 'chiama', etichetta: testo(b.etichetta).slice(0, 200), numero: num });
      } else if (b.t === 'tabella') {
        var righe = Array.isArray(b.righe) ? b.righe.filter(Array.isArray).slice(0, MAXR).map(function (r) { return r.slice(0, 20).map(function (c) { return typeof c === 'string' ? testo(c) : ''; }); }) : [];
        if (!righe.length) return;
        var o = { t: 'tabella', righe: righe };
        if (Array.isArray(b.intestazione)) o.intestazione = b.intestazione.slice(0, 20).map(function (c) { return typeof c === 'string' ? testo(c) : ''; });
        out.push(o);
      }
    });
    return out;
  }
  /* validazione difensiva: ritorna una lettura pulita o null */
  function validaLettura(l) {
    if (!l || typeof l !== 'object' || typeof l.titolo !== 'string' || !l.titolo.trim()) return null;
    var r = { id: typeof l.id === 'string' && l.id && l.id.length < 100 ? l.id : 'lettura-' + Marea.uid(), titolo: testo(l.titolo), sottotitolo: testo(l.sottotitolo), data: dataOk(l.data), aggiornata: isoOk(l.aggiornata), sezioni: [] };
    if (l.scheda && typeof l.scheda === 'object') {
      var sb = blocchi(l.scheda.blocchi);
      if (sb.length) r.scheda = { titolo: testo(l.scheda.titolo), blocchi: sb };
    }
    var visti = {};
    (Array.isArray(l.sezioni) ? l.sezioni.slice(0, MAXS) : []).forEach(function (s, i) {
      if (!s || typeof s !== 'object') return;
      var id = typeof s.id === 'string' && s.id && !visti[s.id] ? s.id : 's' + (i + 1) + '-' + Marea.uid().slice(0, 4);
      visti[id] = 1;
      r.sezioni.push({ id: id, titolo: testo(s.titolo) || 'Sezione ' + (i + 1), blocchi: blocchi(s.blocchi) });
    });
    return r;
  }
  function lettureTutte() { return stato ? stato.letture : []; }
  function lettura(id) { return lettureTutte().filter(function (l) { return l.id === id; })[0] || null; }
  function eliminaLettura(id) { stato.letture = stato.letture.filter(function (l) { return l.id !== id; }); salva(); }
  function stabile(o) {
    if (Array.isArray(o)) return '[' + o.map(stabile).join(',') + ']';
    if (o && typeof o === 'object') return '{' + Object.keys(o).sort().map(function (k) { return JSON.stringify(k) + ':' + stabile(o[k]); }).join(',') + '}';
    return JSON.stringify(o);
  }
  function tempo(s) { var n = s ? Date.parse(s) : 0; return isNaN(n) ? 0 : n; }
  /* import delle letture, senza domande: sostituisce solo se la nuova è più recente (o uguale ma diversa) */
  function importaLetture(lista) {
    var r = { aggiunte: 0, aggiornate: 0, presenti: 0 };
    (lista || []).forEach(function (x) {
      var n = validaLettura(x); if (!n) return;
      var e = lettura(n.id);
      if (!e) { stato.letture.push(n); r.aggiunte++; return; }
      var a = tempo(n.aggiornata), b = tempo(e.aggiornata);
      if (a > b || (a === b && stabile(n) !== stabile(e))) { stato.letture[stato.letture.indexOf(e)] = n; r.aggiornate++; } else r.presenti++;
    });
    salva();
    return r;
  }
  /* import dei fogli: per ognuno dice se è nuovo, identico o diverso da quello già presente (stesso id; senza id, stesso titolo e data) */
  function cercaFoglio(f) {
    if (f.id) return foglio(f.id);
    return fogli().filter(function (e) { return (e.titolo || '') === (f.titolo || '') && (e.data || '') === (f.data || ''); })[0] || null;
  }
  function unisciPreferiti(a, b) {
    var out = [];
    (a || []).concat(b || []).forEach(function (k) { if (out.indexOf(k) < 0) out.push(k); });
    return out;
  }
  function senzaPreferiti(f) { delete f.preferiti; return f; }   /* le stelle non fanno «diverso» un foglio */
  function confrontaFogli(lista, normalizza) {
    return (lista || []).filter(function (f) { return f && typeof f === 'object'; }).map(function (f) {
      var g = normalizza(Marea.copia(f)), e = cercaFoglio(g);
      if (!e) return { f: g, tipo: 'nuovo', esistente: null };
      var same = stabile(senzaPreferiti(normalizza(Marea.copia(e)))) === stabile(senzaPreferiti(normalizza(Marea.copia(g))));
      if (same) {   /* le stelle presenti solo nel backup si aggiungono, senza toccare «modificato» */
        var stelle = unisciPreferiti(e.preferiti, g.preferiti);
        if (stelle.length > (e.preferiti || []).length) { e.preferiti = stelle; salva(); }
      }
      return { f: g, tipo: same ? 'uguale' : 'diverso', esistente: e };
    });
  }
  /* modo: 'aggiungi' (id nuovo se già usato), 'aggiorna' (sostituisce l'esistente, tenendone l'id) */
  function applicaFoglio(voce, modo) {
    var g = voce.f;
    if (modo === 'aggiorna' && voce.esistente) {
      var e = voce.esistente;
      g.preferiti = unisciPreferiti(e.preferiti, g.preferiti);
      g.id = e.id; stato.fogli[stato.fogli.indexOf(e)] = g; return;
    }
    if (!g.id || foglio(g.id)) g.id = Marea.uid();
    stato.fogli.push(g);
  }
  function fineImporto() { salva(); }

  return { avvia: avvia, migra: migra, sbloccato: sbloccato, scarica: scarica,
    cancellaTutto: cancellaTutto, salva: salva, salvaSubito: salvaSubito,
    fogli: fogli, foglio: foglio, aggiungi: aggiungi, elimina: elimina, opzioni: opzioni, esporta: esporta, leggiBackup: leggiBackup,
    letture: lettureTutte, lettura: lettura, eliminaLettura: eliminaLettura, validaLettura: validaLettura, importaLetture: importaLetture,
    confrontaFogli: confrontaFogli, applicaFoglio: applicaFoglio, fineImporto: fineImporto };
})();
