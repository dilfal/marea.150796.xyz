/* Marea – archivio cifrato. In localStorage: marea.meta (salt, parametri, versione: in chiaro), marea.dati (blob AES-GCM),
   marea.tent (tentativi di PIN) e marea.tema (notte o giorno). Tutto il resto sta solo nel blob. */
window.Marea = window.Marea || {};
Marea.Store = (function () {
  var C = Marea.Crypto;
  var K_META = 'marea.meta', K_DATI = 'marea.dati', K_TENT = 'marea.tent';
  var chiave = null, stato = null, timer = null, sporco = false, coda = Promise.resolve();

  function leggi(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function scrivi(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  function vuoto() { return { v: 1, fogli: [], opzioni: {} }; }

  function configurato() { var m = leggi(K_META); return !!(m && m.salt && leggi(K_DATI)); }
  function sbloccato() { return !!(chiave && stato); }

  /* scrive il blob: JSON e chiave si catturano subito, così si può azzerare lo stato senza perdere il salvataggio */
  function salvaSubito() {
    clearTimeout(timer); timer = null;
    if (!chiave || !stato) return coda;
    var kc = chiave, json = JSON.stringify(stato);
    sporco = false;
    coda = coda.then(function () {
      var k = chiave || kc;      /* la chiave si legge quando tocca a questo salvataggio: un cambio PIN in coda prima di lui ha già messo quella nuova */
      return C.cifra(k, json).then(function (b) { scrivi(K_DATI, { v: 1, iv: b.iv, ct: b.ct }); });
    }).catch(function () { sporco = true; if (Marea.Store && typeof Marea.Store.errore === 'function') Marea.Store.errore(); });
    return coda;
  }
  function salva() { sporco = true; clearTimeout(timer); timer = setTimeout(salvaSubito, 500); }

  function crea(pin) {
    var salt = C.casuali(16);
    return C.chiave(pin, salt, C.ITER).then(function (k) {
      chiave = k; stato = vuoto();
      scrivi(K_META, { v: 1, kdf: 'PBKDF2-SHA256', iter: C.ITER, salt: C.b64(salt), cifrario: 'AES-GCM-256' });
      localStorage.removeItem(K_TENT);
      return salvaSubito();
    });
  }

  /* attesa dopo i tentativi sbagliati: 3 liberi, poi 5 s, 10 s, 20 s… fino a 15 minuti */
  function attesaRimasta() {
    var t = leggi(K_TENT);
    if (!t || !t.fino) return 0;
    return Math.max(0, Math.ceil((t.fino - Date.now()) / 1000));
  }
  function sbagliato() {
    var t = leggi(K_TENT) || { n: 0 };
    t.n = (t.n || 0) + 1;
    t.fino = t.n > 3 ? Date.now() + Math.min(900, 5 * Math.pow(2, t.n - 4)) * 1000 : 0;
    scrivi(K_TENT, t);
  }
  function sblocca(pin) {
    var m = leggi(K_META), d = leggi(K_DATI);
    if (!m || !d) return Promise.reject(new Error('manca'));
    if (attesaRimasta() > 0) return Promise.reject(new Error('attesa'));
    return C.chiave(pin, C.unb64(m.salt), m.iter).then(function (k) {
      return C.decifra(k, d.iv, d.ct).then(function (testo) {
        var s = JSON.parse(testo);
        if (!s || !Array.isArray(s.fogli)) throw new Error('formato');
        chiave = k; stato = s; localStorage.removeItem(K_TENT);
        return s;
      });
    }).catch(function (e) {
      if (e && e.message === 'attesa') throw e;
      sbagliato(); throw new Error('pin');
    });
  }
  function blocca() {
    if (sporco && chiave && stato) salvaSubito();
    chiave = null; stato = null; sporco = false;
  }
  /* il PIN attuale è giusto? (senza toccare lo stato in memoria) */
  function verifica(pin) {
    var m = leggi(K_META), d = leggi(K_DATI);
    if (!m || !d) return Promise.reject(new Error('manca'));
    if (attesaRimasta() > 0) return Promise.reject(new Error('attesa'));
    return C.chiave(pin, C.unb64(m.salt), m.iter).then(function (k) { return C.decifra(k, d.iv, d.ct); }).then(function () { localStorage.removeItem(K_TENT); return true; },
      function () { sbagliato(); throw new Error('pin'); });
  }
  /* cambio PIN atomico: prima si cifra il blob con la chiave nuova, poi si scrivono dati e meta di fila; se la scrittura fallisce si ripristina il vecchio */
  function cambiaPin(nuovo) {
    if (!chiave || !stato) return Promise.reject(new Error('bloccato'));
    var task = coda.then(function () {
      if (!chiave || !stato) throw new Error('bloccato');
      var salt = C.casuali(16);
      return C.chiave(nuovo, salt, C.ITER).then(function (k) {
        return C.cifra(k, JSON.stringify(stato)).then(function (b) {
          var vecchiaMeta = localStorage.getItem(K_META), vecchiDati = localStorage.getItem(K_DATI);
          try {
            scrivi(K_DATI, { v: 1, iv: b.iv, ct: b.ct });
            scrivi(K_META, { v: 1, kdf: 'PBKDF2-SHA256', iter: C.ITER, salt: C.b64(salt), cifrario: 'AES-GCM-256' });
          } catch (e) {
            try { localStorage.setItem(K_DATI, vecchiDati); localStorage.setItem(K_META, vecchiaMeta); } catch (e2) { /* niente */ }
            throw new Error('scrittura');
          }
          chiave = k; sporco = false;
        });
      });
    });
    coda = task.catch(function () { /* l'errore va a chi ha chiamato */ });
    return task;
  }
  function cancellaTutto() {
    chiave = null; stato = null; clearTimeout(timer);
    [K_META, K_DATI, K_TENT, 'marea.tema'].forEach(function (k) { localStorage.removeItem(k); });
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

  return { configurato: configurato, sbloccato: sbloccato, crea: crea, sblocca: sblocca, blocca: blocca, cambiaPin: cambiaPin, verifica: verifica,
    cancellaTutto: cancellaTutto, salva: salva, salvaSubito: salvaSubito, attesaRimasta: attesaRimasta,
    fogli: fogli, foglio: foglio, aggiungi: aggiungi, elimina: elimina, opzioni: opzioni, esporta: esporta, leggiBackup: leggiBackup, importa: importa };
})();
