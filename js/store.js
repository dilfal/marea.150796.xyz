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
  function vuoto() { return { v: 1, fogli: [], opzioni: {} }; }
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
     I dati, decifrati, sono il JSON { fogli: [...], esportato: 'AAAA-MM-GG' }. */
  function esporta(password) {
    var salt = C.casuali(16), json = JSON.stringify({ fogli: stato.fogli, esportato: Marea.iso() });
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
      return d.fogli;
    }, function () { throw new Error('password'); });
  }
  /* l'import aggiunge: un foglio con un id già presente prende un id nuovo */
  function importa(lista) {
    var n = 0;
    lista.forEach(function (f) {
      if (!f || typeof f !== 'object') return;
      var g = Marea.copia(f);
      if (!g.id || foglio(g.id)) g.id = Marea.uid();
      stato.fogli.push(g); n++;
    });
    salva();
    return n;
  }

  return { avvia: avvia, migra: migra, sbloccato: sbloccato, scarica: scarica,
    cancellaTutto: cancellaTutto, salva: salva, salvaSubito: salvaSubito,
    fogli: fogli, foglio: foglio, aggiungi: aggiungi, elimina: elimina, opzioni: opzioni, esporta: esporta, leggiBackup: leggiBackup, importa: importa };
})();
