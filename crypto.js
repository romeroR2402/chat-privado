// Cifrado de extremo a extremo con Web Crypto (sin librerías externas).
// - Cada miembro tiene un par de claves ECDH P-256.
// - La clave privada se guarda en el servidor CIFRADA con una clave derivada de la
//   contraseña (PBKDF2-SHA256, 600 000 iteraciones). El servidor nunca la ve en claro.
// - Cada conversación usa AES-256-GCM con una clave derivada por ECDH + HKDF.
// - Cada foto/video se cifra con su propia clave AES-256-GCM aleatoria, que viaja
//   dentro del mensaje cifrado.

const enc = new TextEncoder();
const dec = new TextDecoder();
export const PBKDF2_ITERATIONS = 600000;

export const b64 = (buf) => {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
export const unb64 = (str) => Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));

async function passwordKey(password, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

// Genera un par nuevo y devuelve lo que se sube al servidor + la clave privada usable.
export async function createIdentity(password) {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const publicJwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
  const pkcs8 = await crypto.subtle.exportKey('pkcs8', pair.privateKey);
  const wrapped = await wrapPrivate(pkcs8, password);
  const privateKey = await importPrivate(pkcs8);
  return { publicKey: { kty: publicJwk.kty, crv: publicJwk.crv, x: publicJwk.x, y: publicJwk.y }, wrapped, privateKey, pkcs8 };
}

async function wrapPrivate(pkcs8, password) {
  const salt = rand(16), iv = rand(12);
  const k = await passwordKey(password, salt, PBKDF2_ITERATIONS);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, pkcs8);
  return { enc_private_key: b64(ct), salt: b64(salt), iv: b64(iv), iterations: PBKDF2_ITERATIONS };
}

// La clave privada se importa como NO extraíble: el código de la página no puede exportarla.
const importPrivate = (pkcs8) =>
  crypto.subtle.importKey('pkcs8', pkcs8, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);

export async function unlockIdentity(row, password) {
  const k = await passwordKey(password, unb64(row.salt), row.iterations);
  const pkcs8 = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(row.iv) }, k, unb64(row.enc_private_key));
  return { privateKey: await importPrivate(pkcs8), pkcs8 };
}

export async function rewrapIdentity(pkcs8, newPassword) {
  return wrapPrivate(pkcs8, newPassword);
}

const importPublic = (jwk) =>
  crypto.subtle.importKey('jwk', { ...jwk, ext: true }, { name: 'ECDH', namedCurve: 'P-256' }, false, []);

// Clave de la conversación: idéntica en ambos lados.
export async function conversationKey(myPrivate, theirPublicJwk, conversationId) {
  const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: await importPublic(theirPublicJwk) }, myPrivate, 256);
  const hk = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: enc.encode('chat-privado/v1'), info: enc.encode('conv:' + conversationId) },
    hk, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

// Cifra un objeto JSON. El id de la conversación va como dato autenticado (AAD),
// así un mensaje no se puede mover a otra conversación sin que falle.
export async function sealJson(key, obj, conversationId) {
  const iv = rand(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(conversationId) }, key, enc.encode(JSON.stringify(obj)));
  return { ciphertext: b64(ct), iv: b64(iv) };
}
export async function openJson(key, ciphertext, iv, conversationId) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv), additionalData: enc.encode(conversationId) }, key, unb64(ciphertext));
  return JSON.parse(dec.decode(pt));
}

// Archivos: clave aleatoria por archivo.
export async function sealFile(arrayBuffer) {
  const raw = rand(32), iv = rand(12);
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, arrayBuffer);
  return { blob: new Blob([ct], { type: 'application/octet-stream' }), key: b64(raw), iv: b64(iv) };
}
export async function openFile(arrayBuffer, keyB64, ivB64) {
  const key = await crypto.subtle.importKey('raw', unb64(keyB64), 'AES-GCM', false, ['decrypt']);
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(ivB64) }, key, arrayBuffer);
}

// Código de seguridad: si coincide en los dos teléfonos, nadie se metió en medio.
export async function safetyCode(jwkA, jwkB) {
  const parts = [jwkA, jwkB].map((j) => `${j.x}.${j.y}`).sort();
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(parts.join('|'))));
  let digits = '';
  for (let i = 0; i < 12; i++) digits += String(((h[i * 2] << 8) | h[i * 2 + 1]) % 100000).padStart(5, '0');
  return digits.match(/.{5}/g).join(' ');
}

// Guardado local (IndexedDB) de la clave privada como CryptoKey no extraíble,
// para no pedir la contraseña cada vez que se abre la app en este dispositivo.
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('chat-privado', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('keys');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function storeLocalKey(userId, privateKey) {
  try {
    const db = await idb();
    await new Promise((res, rej) => { const tx = db.transaction('keys', 'readwrite'); tx.objectStore('keys').put(privateKey, userId); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  } catch { /* sin almacenamiento local: se pedirá la contraseña */ }
}
export async function loadLocalKey(userId) {
  try {
    const db = await idb();
    return await new Promise((res) => { const r = db.transaction('keys').objectStore('keys').get(userId); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); });
  } catch { return null; }
}
export async function clearLocalKeys() {
  try {
    const db = await idb();
    await new Promise((res) => { const tx = db.transaction('keys', 'readwrite'); tx.objectStore('keys').clear(); tx.oncomplete = res; tx.onerror = res; });
  } catch { /* nada */ }
}
