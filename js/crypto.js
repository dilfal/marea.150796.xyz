/* Marea – cifratura: chiave del dispositivo (AES-GCM non estraibile) e PBKDF2 (SHA-256) per i backup e per il vecchio PIN, AES-GCM (IV nuovo a ogni cifratura). Nessuna libreria esterna. */
window.Marea = window.Marea || {};
Marea.Crypto = (function () {
  var ITER = 400000;           /* iterazioni di PBKDF2 (il minimo richiesto è 200.000) */
  var enc = new TextEncoder(), dec = new TextDecoder();

  function b64(buf) {
    var a = new Uint8Array(buf), s = '', i;
    for (i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unb64(t) {
    var s = atob(t), a = new Uint8Array(s.length), i;
    for (i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }
  function casuali(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return a; }

  function chiave(segreto, salt, iter) {
    return crypto.subtle.importKey('raw', enc.encode(segreto), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return crypto.subtle.deriveKey(
        { name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: iter },
        base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  /* chiave del dispositivo: casuale e NON estraibile (non si può né leggere né esportare, solo usare) */
  function generaChiave() { return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
  function cifra(key, testo) {
    var iv = casuali(12);
    return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(testo)).then(function (ct) {
      return { iv: b64(iv), ct: b64(ct) };
    });
  }
  function decifra(key, iv, ct) {
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, unb64(ct)).then(function (pt) { return dec.decode(pt); });
  }
  return { ITER: ITER, b64: b64, unb64: unb64, casuali: casuali, chiave: chiave, generaChiave: generaChiave, cifra: cifra, decifra: decifra };
})();
