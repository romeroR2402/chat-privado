import { createClient } from './vendor/supabase.js';
import { SUPABASE_URL, SUPABASE_KEY, APP_NAME, MAX_FILE_MB } from './config.js';
import * as E2E from './crypto.js';
import { createPicker, emojiOnlyCount } from './picker.js';
import { initGame } from './game.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'chat-privado-auth' },
});

// ---------------------------------------------------------------- estado
const S = {
  user: null,          // usuario de auth
  me: null,            // fila chat_members
  priv: null,          // CryptoKey privada (no extraíble)
  admin: null,         // fila del admin (para usuarios)
  members: new Map(),  // admin: todos los miembros
  summary: new Map(),  // admin: user_id -> {last_at, unread}
  conv: null,          // id de la conversación abierta (= user_id del usuario)
  messages: [],        // mensajes de la conversación abierta (descifrados)
  convKeys: new Map(), // conv -> {key, pubX}
  media: new Map(),    // path -> blob URL
  channel: null,
  view: null,
  recovering: false,
};

// ---------------------------------------------------------------- utilidades DOM
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v; // solo con SVG fijos de este archivo
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : String(kid));
  return el;
}
const $app = () => document.getElementById('app');
const mount = (...nodes) => { const a = $app(); a.replaceChildren(...nodes); };
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 3200);
}
const ICON = {
  send: '<svg viewBox="0 0 24 24"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg>',
  smile: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm-3.5-9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm7 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM12 17.5c2.3 0 4.3-1.4 5.1-3.5H6.9c.8 2.1 2.8 3.5 5.1 3.5z"/></svg>',
  game: '<svg viewBox="0 0 24 24"><path d="M21 6H3a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2zm-10 7H8v3H6v-3H3v-2h3V8h2v3h3v2zm4.5 2a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm4-3a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/></svg>',
  download: '<svg viewBox="0 0 24 24"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>',
  clip: '<svg viewBox="0 0 24 24"><path d="M16.5 6v11.5a4 4 0 0 1-8 0V5a2.5 2.5 0 0 1 5 0v10.5a1 1 0 0 1-2 0V6H10v9.5a2.5 2.5 0 0 0 5 0V5a4 4 0 0 0-8 0v12.5a5.5 5.5 0 0 0 11 0V6h-1.5z"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path d="M12 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><path d="M18 8h-1V6A5 5 0 0 0 7 6v2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2zM9 6a3 3 0 0 1 6 0v2H9V6zm3 11a2 2 0 1 1 0-4 2 2 0 0 1 0 4z"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M19 6.4L17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg>',
  tick: '<svg viewBox="0 0 16 11"><path fill="currentColor" d="M11.1.6L4.8 6.9 2.1 4.2.9 5.4l3.9 3.9 7.5-7.5z"/></svg>',
  ticks: '<svg viewBox="0 0 16 11"><path fill="currentColor" d="M11.1.6L4.8 6.9 2.1 4.2.9 5.4l3.9 3.9 7.5-7.5zM15.1.6L8.8 6.9l-.9-.9-1.2 1.2 2.1 2.1 7.5-7.5z"/></svg>',
};
const icon = (name) => h('span', { html: ICON[name], class: 'ic' });
const colorFor = (s) => { let x = 0; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return `hsl(${x % 360} 45% 45%)`; };
function avatar(name) { const a = h('div', { class: 'avatar' }, (name || '?').trim().charAt(0).toUpperCase()); a.style.background = colorFor(name || '?'); return a; }
const fmtTime = (d) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
function fmtDay(d) {
  const x = new Date(d), today = new Date(); const y = new Date(); y.setDate(today.getDate() - 1);
  if (x.toDateString() === today.toDateString()) return 'Hoy';
  if (x.toDateString() === y.toDateString()) return 'Ayer';
  return x.toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' });
}
const fmtSize = (n) => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const errText = (e) => {
  const m = (e && (e.message || e.error_description)) || String(e);
  if (/Invalid login credentials/i.test(m)) return 'Correo o contraseña incorrectos.';
  if (/Email not confirmed/i.test(m)) return 'Primero confirma tu correo con el enlace que te enviamos.';
  if (/rate limit/i.test(m)) return 'Demasiados intentos. Espera unos minutos.';
  if (/Password should be/i.test(m)) return 'La contraseña es demasiado débil.';
  if (/OperationError/i.test(m) || e?.name === 'OperationError') return 'No se pudo descifrar: contraseña incorrecta o claves distintas.';
  return m;
};
function modal(title, body, buttons = []) {
  const bg = h('div', { class: 'modal-bg', onclick: (e) => { if (e.target === bg) close(); } });
  const close = () => bg.remove();
  bg.append(h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' }, h('h3', {}, title), body,
    h('div', { class: 'row' }, ...buttons.map((b) => h('button', { class: 'btn ' + (b.cls || ''), onclick: () => b.on(close) }, b.label)))));
  document.body.append(bg);
  return close;
}
const confirmDlg = (title, text, label = 'Aceptar', cls = '') => new Promise((res) =>
  modal(title, h('p', {}, text), [{ label: 'Cancelar', cls: 'ghost', on: (c) => { c(); res(false); } }, { label, cls, on: (c) => { c(); res(true); } }]));

// ---------------------------------------------------------------- instalar como app
let installEvt = null;
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; document.querySelectorAll('.install-btn').forEach((b) => b.classList.remove('hidden')); });
window.addEventListener('appinstalled', () => { installEvt = null; document.querySelectorAll('.install-btn').forEach((b) => b.classList.add('hidden')); toast('¡App instalada! Búscala en tu pantalla de inicio.'); });

async function installApp() {
  if (installEvt) {
    installEvt.prompt();
    const { outcome } = await installEvt.userChoice.catch(() => ({}));
    if (outcome === 'accepted') installEvt = null;
    return;
  }
  const steps = isIOS()
    ? ['Abre esta página en Safari.', 'Toca el botón Compartir (el cuadro con la flecha hacia arriba ⬆️).', 'Elige “Agregar a pantalla de inicio”.', 'Toca “Agregar”. Listo: aparecerá el ícono de ' + APP_NAME + '.']
    : ['Abre el menú del navegador (los tres puntos ⋮ arriba a la derecha).', 'Elige “Instalar app” o “Agregar a pantalla principal”.', 'Confirma con “Instalar”. Listo: aparecerá el ícono de ' + APP_NAME + '.'];
  modal('Instalar ' + APP_NAME, h('div', {}, h('ol', { class: 'steps' }, ...steps.map((t) => h('li', {}, t))),
    h('p', { class: 'note' }, 'Se abre a pantalla completa como cualquier app, sin barra del navegador.')), [{ label: 'Entendido', on: (c) => c() }]);
}
function installButton(cls = 'btn ghost block') {
  return h('button', { class: cls + ' install-btn' + (isStandalone() ? ' hidden' : ''), type: 'button', onclick: installApp }, h('span', { html: ICON.download, class: 'ic' }), 'Instalar app');
}

// ---------------------------------------------------------------- portada (juego)
// Al abrir se ve el juego. Tocar 5 veces el puntaje muestra el chat.
let game = null;
let hiddenAt = 0;
const COVER_AFTER_MS = 30000; // si la app pasa 30 s en segundo plano, al volver se ve el juego
const coverOn = () => !!game && game.visible;
function showGame() {
  document.querySelectorAll('.modal-bg, .viewer').forEach((m) => m.remove());
  if (els.picker?.open) { els.picker.toggle(false); els.emojiBtn?.classList.remove('on'); }
  game.show();
}
function revealChat() {
  game.hide();
  markRead();
  els.input && window.matchMedia('(min-width: 761px)').matches && els.input.focus();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (game && !game.visible && hiddenAt && Date.now() - hiddenAt > COVER_AFTER_MS) showGame();
});
const gameButton = (extra = '') => h('button', { class: 'iconbtn ' + extra, title: 'Volver al juego', 'aria-label': 'Volver al juego', onclick: showGame, html: ICON.game });

// ---------------------------------------------------------------- arranque
async function boot() {
  game = initGame({ onSecret: revealChat, canInstall: () => !isStandalone(), onInstall: installApp });
  document.body.append(game.el);
  game.show();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  sb.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') { S.recovering = true; S.user = session?.user || null; renderNewPassword(); }
    if (event === 'SIGNED_OUT') { teardown(); renderAuth(); }
  });
  const { data } = await sb.auth.getSession();
  if (S.recovering) return;
  if (!data.session) return renderAuth();
  S.user = data.session.user;
  await afterLogin(null);
}

async function afterLogin(password) {
  mount(h('div', { class: 'center' }, h('div', { class: 'spinner' })));
  try {
    const { data: me, error } = await sb.rpc('chat_join', { p_display_name: S.user.user_metadata?.display_name || '' });
    if (error) throw error;
    S.me = me;
    if (!(await ensureKeys(password))) return; // se mostró la pantalla de desbloqueo
    await enter();
  } catch (e) {
    mount(h('div', { class: 'center' }, h('div', { class: 'card' }, h('h3', {}, 'No se pudo entrar'), h('p', { class: 'err' }, errText(e)),
      h('button', { class: 'btn block', onclick: () => location.reload() }, 'Reintentar'),
      h('button', { class: 'btn ghost block', onclick: logout }, 'Cerrar sesión'))));
  }
}

// Devuelve true si la clave privada quedó lista en memoria.
async function ensureKeys(password) {
  const uid = S.user.id;
  const local = await E2E.loadLocalKey(uid);
  if (local && S.me.public_key && local.x === S.me.public_key.x) { S.priv = local.key; return true; }

  const { data: row } = await sb.from('chat_private_keys').select('*').eq('user_id', uid).maybeSingle();
  if (!row || !S.me.public_key) {
    if (!password) { renderUnlock('create'); return false; }
    await createKeys(password);
    return true;
  }
  if (!password) { renderUnlock('unlock'); return false; }
  const { privateKey } = await E2E.unlockIdentity(row, password); // lanza si la contraseña no coincide
  S.priv = privateKey;
  await E2E.storeLocalKey(uid, { key: privateKey, x: S.me.public_key.x });
  return true;
}

async function createKeys(password) {
  const id = await E2E.createIdentity(password);
  const { error } = await sb.rpc('chat_set_keys', {
    p_public_key: id.publicKey, p_enc_private_key: id.wrapped.enc_private_key,
    p_salt: id.wrapped.salt, p_iv: id.wrapped.iv, p_iterations: id.wrapped.iterations,
  });
  if (error) throw error;
  S.me.public_key = id.publicKey;
  S.priv = id.privateKey;
  S.convKeys.clear();
  await E2E.storeLocalKey(S.user.id, { key: id.privateKey, x: id.publicKey.x });
}

async function enter() {
  subscribe();
  if (S.me.role === 'admin') return renderAdmin();
  if (S.me.status === 'approved') return renderUserChat();
  return renderWaiting();
}

function teardown() {
  if (S.channel) sb.removeChannel(S.channel);
  for (const url of S.media.values()) URL.revokeObjectURL(url);
  Object.assign(S, { user: null, me: null, priv: null, admin: null, conv: null, messages: [], channel: null, recovering: false });
  S.members.clear(); S.summary.clear(); S.convKeys.clear(); S.media.clear();
  document.title = APP_NAME;
}
async function logout() {
  await E2E.clearLocalKeys();
  await sb.auth.signOut().catch(() => {});
  teardown(); renderAuth();
}

// ---------------------------------------------------------------- pantallas de acceso
function brandBlock(sub) {
  return h('div', { class: 'brand' }, h('img', { src: 'icons/icon.svg', alt: 'Volver al juego', title: 'Volver al juego', class: 'brand-ic', onclick: showGame }),
    h('div', {}, h('h1', {}, APP_NAME), h('p', {}, sub)));
}

function renderAuth(tab = 'login') {
  const err = h('div', { class: 'err' });
  const name = h('input', { class: 'field', id: 'name', autocomplete: 'name', maxlength: '60', required: true });
  const email = h('input', { class: 'field', id: 'email', type: 'email', autocomplete: 'email', required: true });
  const pass = h('input', { class: 'field', id: 'pass', type: 'password', autocomplete: tab === 'login' ? 'current-password' : 'new-password', required: true, minlength: '10' });
  const pass2 = h('input', { class: 'field', id: 'pass2', type: 'password', autocomplete: 'new-password', required: true });
  const submit = h('button', { class: 'btn block', type: 'submit' }, tab === 'login' ? 'Entrar' : 'Crear cuenta');

  const form = h('form', { onsubmit: async (e) => {
    e.preventDefault(); err.textContent = ''; submit.disabled = true;
    try {
      if (tab === 'register') {
        if (pass.value.length < 10) throw new Error('La contraseña debe tener al menos 10 caracteres.');
        if (pass.value !== pass2.value) throw new Error('Las contraseñas no coinciden.');
        const { data, error } = await sb.auth.signUp({
          email: email.value.trim(), password: pass.value,
          options: { data: { app: 'chat-privado', display_name: name.value.trim() }, emailRedirectTo: location.origin + location.pathname },
        });
        if (error) throw error;
        if (data.user && data.user.identities && data.user.identities.length === 0) throw new Error('Ese correo ya tiene cuenta. Inicia sesión.');
        if (!data.session) {
          return mount(h('div', { class: 'center' }, h('div', { class: 'card' }, brandBlock('Confirma tu correo'),
            h('p', {}, 'Te enviamos un enlace a ', h('b', {}, email.value.trim()), '. Ábrelo y después inicia sesión aquí.'),
            h('button', { class: 'btn block', onclick: () => renderAuth('login') }, 'Ir a iniciar sesión'))));
        }
        S.user = data.session.user;
      } else {
        const { data, error } = await sb.auth.signInWithPassword({ email: email.value.trim(), password: pass.value });
        if (error) throw error;
        S.user = data.user;
      }
      await afterLogin(pass.value);
    } catch (ex) { err.textContent = errText(ex); submit.disabled = false; }
  } },
    tab === 'register' ? [h('label', { for: 'name' }, 'Tu nombre'), name] : null,
    h('label', { for: 'email' }, 'Correo electrónico'), email,
    h('label', { for: 'pass' }, 'Contraseña' + (tab === 'register' ? ' (mínimo 10 caracteres)' : '')), pass,
    tab === 'register' ? [h('label', { for: 'pass2' }, 'Repite la contraseña'), pass2] : null,
    err, submit);

  mount(h('div', { class: 'center' }, h('div', { class: 'card' },
    brandBlock('Mensajería privada y cifrada'),
    h('div', { class: 'tabs' },
      h('button', { class: tab === 'login' ? 'on' : '', onclick: () => renderAuth('login') }, 'Entrar'),
      h('button', { class: tab === 'register' ? 'on' : '', onclick: () => renderAuth('register') }, 'Registrarme')),
    form,
    tab === 'login' ? h('button', { class: 'link', onclick: () => renderForgot(email.value) }, '¿Olvidaste tu contraseña?') : null,
    installButton(),
    h('div', { class: 'lockline' }, icon('lock'), h('span', {},
      'Tus mensajes, fotos y videos se cifran en tu dispositivo. Tu contraseña también protege tu clave de cifrado: guárdala bien.')))));
  if (!coverOn()) (tab === 'register' ? name : email).focus();
}

function renderForgot(prefill = '') {
  const err = h('div', { class: 'err' });
  const email = h('input', { class: 'field', type: 'email', value: prefill, required: true, autocomplete: 'email' });
  const btn = h('button', { class: 'btn block', type: 'submit' }, 'Enviar enlace');
  mount(h('div', { class: 'center' }, h('div', { class: 'card' }, brandBlock('Recuperar acceso'),
    h('form', { onsubmit: async (e) => {
      e.preventDefault(); btn.disabled = true; err.textContent = '';
      const { error } = await sb.auth.resetPasswordForEmail(email.value.trim(), { redirectTo: location.origin + location.pathname });
      if (error) { err.textContent = errText(error); btn.disabled = false; return; }
      toast('Si el correo existe, te llegará un enlace.'); renderAuth('login');
    } }, h('label', {}, 'Correo electrónico'), email, err, btn),
    h('div', { class: 'lockline' }, icon('lock'), h('span', {},
      'Importante: por seguridad, al restablecer la contraseña se crean claves de cifrado nuevas y los mensajes anteriores ya no podrán leerse.')),
    h('button', { class: 'link', onclick: () => renderAuth('login') }, 'Volver'))));
}

function renderNewPassword() {
  const err = h('div', { class: 'err' });
  const p1 = h('input', { class: 'field', type: 'password', minlength: '10', required: true, autocomplete: 'new-password' });
  const p2 = h('input', { class: 'field', type: 'password', required: true, autocomplete: 'new-password' });
  const btn = h('button', { class: 'btn block', type: 'submit' }, 'Guardar y continuar');
  mount(h('div', { class: 'center' }, h('div', { class: 'card' }, brandBlock('Nueva contraseña'),
    h('form', { onsubmit: async (e) => {
      e.preventDefault(); err.textContent = '';
      if (p1.value.length < 10) return (err.textContent = 'Mínimo 10 caracteres.');
      if (p1.value !== p2.value) return (err.textContent = 'Las contraseñas no coinciden.');
      btn.disabled = true;
      try {
        const { error } = await sb.auth.updateUser({ password: p1.value });
        if (error) throw error;
        S.recovering = false;
        history.replaceState(null, '', location.pathname);
        const { data: me, error: e2 } = await sb.rpc('chat_join', { p_display_name: '' });
        if (e2) throw e2;
        S.me = me;
        await E2E.clearLocalKeys();
        await createKeys(p1.value);
        toast('Contraseña cambiada. Se crearon claves nuevas.');
        await enter();
      } catch (ex) { err.textContent = errText(ex); btn.disabled = false; }
    } }, h('label', {}, 'Nueva contraseña (mínimo 10 caracteres)'), p1, h('label', {}, 'Repítela'), p2, err, btn),
    h('p', { class: 'note' }, 'Se generarán claves de cifrado nuevas. Los mensajes anteriores no podrán descifrarse.'))));
}

// El usuario tiene sesión pero falta la clave en este dispositivo.
function renderUnlock(mode) {
  const err = h('div', { class: 'err' });
  const pass = h('input', { class: 'field', type: 'password', required: true, autocomplete: 'current-password' });
  const btn = h('button', { class: 'btn block', type: 'submit' }, mode === 'create' ? 'Crear mis claves' : 'Desbloquear');
  mount(h('div', { class: 'center' }, h('div', { class: 'card' },
    brandBlock(mode === 'create' ? 'Activa el cifrado' : 'Desbloquea tus mensajes'),
    h('p', {}, mode === 'create'
      ? 'Escribe tu contraseña para crear tus claves de cifrado de extremo a extremo.'
      : 'Escribe tu contraseña para descifrar tus mensajes en este dispositivo.'),
    h('form', { onsubmit: async (e) => {
      e.preventDefault(); err.textContent = ''; btn.disabled = true;
      try {
        // Comprobamos que la contraseña sea la de la cuenta antes de usarla para las claves.
        const { error } = await sb.auth.signInWithPassword({ email: S.user.email, password: pass.value });
        if (error) throw error;
        if (await ensureKeys(pass.value)) await enter();
      } catch (ex) { err.textContent = errText(ex); btn.disabled = false; }
    } }, h('label', {}, 'Contraseña'), pass, err, btn),
    mode === 'unlock' ? h('button', { class: 'link', onclick: async () => {
      if (!(await confirmDlg('¿Crear claves nuevas?', 'Úsalo solo si tu contraseña cambió y ya no puedes desbloquear. Los mensajes anteriores no podrán leerse.', 'Crear claves nuevas', 'danger'))) return;
      const p = pass.value;
      if (!p) return (err.textContent = 'Escribe tu contraseña actual primero.');
      try {
        const { error } = await sb.auth.signInWithPassword({ email: S.user.email, password: p });
        if (error) throw error;
        await createKeys(p); await enter();
      } catch (ex) { err.textContent = errText(ex); }
    } }, 'No puedo desbloquear: crear claves nuevas') : null,
    h('br'), h('button', { class: 'link', onclick: logout }, 'Cerrar sesión'), installButton())));
  if (!coverOn()) pass.focus();
}

function renderWaiting() {
  S.view = 'waiting';
  const blocked = S.me.status === 'blocked';
  mount(h('div', { class: 'center' }, h('div', { class: 'card' }, brandBlock(blocked ? 'Acceso desactivado' : 'Solicitud enviada'),
    h('p', {}, blocked
      ? 'El administrador desactivó tu acceso a este chat.'
      : `Hola ${S.me.display_name}. Tu cuenta está esperando la aprobación del administrador. Esta pantalla se actualizará sola cuando te acepte.`),
    h('p', { class: 'note' }, 'Cuenta: ', S.me.email),
    installButton(),
    h('button', { class: 'btn ghost block', onclick: logout }, 'Cerrar sesión'))));
}

// ---------------------------------------------------------------- tiempo real
function subscribe() {
  if (S.channel) sb.removeChannel(S.channel);
  S.channel = sb.channel('chat-' + S.user.id)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, (p) => onMessageInsert(p.new))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chat_messages' }, (p) => onMessageUpdate(p.new))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_members' }, (p) => onMemberChange(p.new))
    .subscribe();
}

async function onMemberChange(row) {
  if (!row || !row.user_id) return;
  if (row.user_id === S.user.id) {
    const was = S.me.status; S.me = { ...S.me, ...row };
    if (S.me.role !== 'admin' && was !== S.me.status) {
      if (S.me.status === 'approved') { toast('¡El administrador aprobó tu acceso!'); renderUserChat(); }
      else { S.conv = null; renderWaiting(); }
    }
    return;
  }
  if (S.me.role === 'admin') {
    const prev = S.members.get(row.user_id);
    if (prev && prev.public_key?.x !== row.public_key?.x) { S.convKeys.delete(row.user_id); if (S.conv === row.user_id && prev.public_key) toast(`El código de seguridad de ${row.display_name} cambió.`); }
    if (!prev && row.status === 'pending') notify(APP_NAME, '¡Tienes algo nuevo! 🎁');
    S.members.set(row.user_id, { ...prev, ...row });
    renderSideList();
    if (S.conv === row.user_id) { renderChatHeader(); renderComposerState(); if (prev?.public_key?.x !== row.public_key?.x) loadMessages(); }
  } else if (row.role === 'admin') {
    const changed = S.admin && S.admin.public_key?.x !== row.public_key?.x;
    S.admin = { ...S.admin, ...row }; S.convKeys.clear();
    if (S.view === 'chat') { if (changed) toast('El código de seguridad del administrador cambió.'); renderChatHeader(); renderComposerState(); loadMessages(); }
  }
}

async function onMessageInsert(row) {
  if (S.me.role === 'admin') {
    const s = S.summary.get(row.user_id) || { last_at: null, unread: 0 };
    s.last_at = row.created_at;
    if (row.sender_id !== S.user.id && !(S.conv === row.user_id && !document.hidden && !coverOn())) s.unread++;
    S.summary.set(row.user_id, s);
    renderSideList();
  }
  if (row.sender_id !== S.user.id) {
    if (document.hidden || coverOn() || S.conv !== row.user_id) notify(APP_NAME, '¡Tienes algo nuevo! 🎁');
  }
  if (S.conv !== row.user_id || S.messages.some((m) => m.id === row.id)) return;
  const m = await decryptRow(row);
  S.messages.push(m);
  appendMessage(m, true);
  if (row.sender_id !== S.user.id && !document.hidden && !coverOn()) markRead();
  updateTitle();
}
function onMessageUpdate(row) {
  const m = S.messages.find((x) => x.id === row.id);
  if (m && row.read_at && !m.read_at) {
    m.read_at = row.read_at;
    const el = document.querySelector(`[data-id="${row.id}"] .tk`);
    if (el) { el.innerHTML = ICON.ticks; el.classList.add('read'); }
  }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.conv && !coverOn()) markRead(); });

function notify(title, body) {
  try {
    if ('Notification' in window && Notification.permission === 'granted' && (document.hidden || coverOn())) {
      // Por privacidad la notificación no dice quién escribe ni que es un chat.
      new Notification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'pb-aviso' });
    }
  } catch { /* ignorar */ }
}
function updateTitle() {
  const n = S.me?.role === 'admin' ? [...S.summary.values()].reduce((a, s) => a + (s.unread || 0), 0) : 0;
  document.title = n ? `(${n}) ${APP_NAME}` : APP_NAME;
}

// ---------------------------------------------------------------- cifrado por conversación
function peerFor(conv) { return S.me.role === 'admin' ? S.members.get(conv) : S.admin; }
async function keyFor(conv) {
  const peer = peerFor(conv);
  if (!peer?.public_key) return null;
  const c = S.convKeys.get(conv);
  if (c && c.pubX === peer.public_key.x) return c.key;
  const key = await E2E.conversationKey(S.priv, peer.public_key, conv);
  S.convKeys.set(conv, { key, pubX: peer.public_key.x });
  return key;
}
async function decryptRow(row) {
  const m = { ...row, body: null, bad: false };
  try {
    const key = await keyFor(row.user_id);
    if (!key) throw new Error('sin clave');
    m.body = await E2E.openJson(key, row.ciphertext, row.iv, row.user_id);
  } catch { m.bad = true; }
  return m;
}

// ---------------------------------------------------------------- vistas de chat
let els = {};

function chatPane(withBack) {
  els.header = h('div', { class: 'topbar' });
  els.list = h('div', { class: 'messages', id: 'messages' });
  els.input = h('textarea', { rows: '1', placeholder: 'Escribe un mensaje', 'aria-label': 'Mensaje',
    oninput: () => { els.input.style.height = 'auto'; els.input.style.height = Math.min(els.input.scrollHeight, 140) + 'px'; },
    onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(min-width: 761px)').matches) { e.preventDefault(); sendText(); } } });
  els.file = h('input', { type: 'file', class: 'hidden', accept: 'image/*,video/*,application/pdf', multiple: true,
    onchange: async () => { const files = [...els.file.files]; els.file.value = ''; for (const f of files) await sendFile(f); } });
  els.gifFile = h('input', { type: 'file', class: 'hidden', accept: 'image/gif',
    onchange: async () => { const f = els.gifFile.files[0]; els.gifFile.value = ''; if (f) { els.picker.toggle(false); await sendFile(f); } } });
  els.banner = h('div', { class: 'banner hidden' });
  els.picker = createPicker({ h, onEmoji: insertEmoji, onGif: sendGif, onGalleryGif: () => els.gifFile.click() });
  els.emojiBtn = h('button', { class: 'iconbtn', title: 'Emojis y GIFs', 'aria-label': 'Emojis y GIFs', html: ICON.smile,
    onclick: () => { els.picker.toggle(); els.emojiBtn.classList.toggle('on', els.picker.open); } });
  els.composer = h('div', { class: 'composer-wrap' }, els.picker.el, h('div', { class: 'composer' },
    els.emojiBtn,
    h('button', { class: 'iconbtn', title: 'Adjuntar foto o video', 'aria-label': 'Adjuntar', onclick: () => els.file.click(), html: ICON.clip }),
    els.input, els.file, els.gifFile,
    h('button', { class: 'send', title: 'Enviar', 'aria-label': 'Enviar', onclick: sendText, html: ICON.send })));
  els.withBack = withBack;
  return h('div', { class: 'main' + (S.me.role === 'admin' ? ' admin-main' : '') }, els.header, els.list, els.banner, els.composer);
}

function insertEmoji(e) {
  const t = els.input, a = t.selectionStart ?? t.value.length, b = t.selectionEnd ?? t.value.length;
  t.value = t.value.slice(0, a) + e + t.value.slice(b);
  const pos = a + e.length; t.setSelectionRange(pos, pos);
  t.dispatchEvent(new Event('input'));
  if (window.matchMedia('(min-width: 761px)').matches) t.focus();
}

// El GIF elegido se descarga y se manda cifrado como video en bucle (como WhatsApp).
async function sendGif(g) {
  els.picker.toggle(false); els.emojiBtn.classList.remove('on');
  const src = g.images.fixed_height?.mp4 || g.images.original?.mp4;
  try {
    toast('Enviando GIF…');
    const res = await fetch(src, { referrerPolicy: 'no-referrer', credentials: 'omit' });
    if (!res.ok) throw new Error('No se pudo descargar el GIF');
    const blob = await res.blob();
    await sendFile(new File([blob], (g.title || 'gif').slice(0, 60) + '.mp4', { type: 'video/mp4' }), { gif: true, quiet: true });
  } catch (e) { toast('No se envió el GIF: ' + errText(e)); }
}

function renderChatHeader() {
  if (!els.header) return;
  const peer = peerFor(S.conv);
  const name = peer?.display_name || (S.me.role === 'admin' ? 'Usuario' : 'Administrador');
  const sub = S.me.role === 'admin' ? (peer?.email || '') + (peer?.status === 'blocked' ? ' · bloqueado' : '') : 'Cifrado de extremo a extremo';
  els.header.replaceChildren(
    els.withBack ? h('button', { class: 'iconbtn only-mobile', 'aria-label': 'Volver', onclick: closeConv, html: ICON.back }) : null,
    avatar(name),
    h('div', { class: 'title' }, h('b', {}, name), h('small', {}, sub)),
    gameButton(S.me.role === 'admin' ? 'only-mobile' : ''),
    h('button', { class: 'iconbtn', title: 'Código de seguridad', 'aria-label': 'Código de seguridad', onclick: showSafety, html: ICON.lock }),
    S.me.role === 'admin'
      ? h('button', { class: 'iconbtn', title: 'Opciones', 'aria-label': 'Opciones', onclick: () => memberMenu(peer), html: ICON.menu })
      : h('button', { class: 'iconbtn', title: 'Mi cuenta', 'aria-label': 'Mi cuenta', onclick: accountMenu, html: ICON.menu }));
}

function renderComposerState() {
  if (!els.banner) return;
  const peer = peerFor(S.conv);
  let msg = '';
  if (!peer) msg = S.me.role === 'admin' ? '' : 'El administrador aún no ha configurado su cuenta.';
  else if (!peer.public_key) msg = S.me.role === 'admin' ? 'Este usuario todavía no ha activado su cifrado. Podrás escribirle cuando entre a la app.' : 'El administrador aún no ha activado su cifrado.';
  else if (S.me.role === 'admin' && peer.status !== 'approved') msg = 'Este usuario no está aprobado. Apruébalo para poder escribirle.';
  els.banner.textContent = msg;
  els.banner.classList.toggle('hidden', !msg);
  els.composer.classList.toggle('hidden', !!msg);
}

async function loadMessages() {
  const conv = S.conv;
  els.list.replaceChildren(h('div', { class: 'spinner' }));
  const { data, error } = await sb.from('chat_messages').select('*').eq('user_id', conv).order('created_at', { ascending: false }).limit(300);
  if (conv !== S.conv) return;
  if (error) { els.list.replaceChildren(h('div', { class: 'empty' }, errText(error))); return; }
  S.messages = await Promise.all(data.reverse().map(decryptRow));
  if (conv !== S.conv) return;
  els.list.replaceChildren(h('div', { class: 'e2e' }, '🔒 Los mensajes y archivos están cifrados de extremo a extremo. Nadie fuera de este chat, ni siquiera el servidor, puede leerlos.'));
  els.lastDay = null;
  for (const m of S.messages) appendMessage(m, false);
  els.list.scrollTop = els.list.scrollHeight;
  markRead();
}

function appendMessage(m, scroll) {
  const day = new Date(m.created_at).toDateString();
  if (els.lastDay !== day) { els.lastDay = day; els.list.append(h('div', { class: 'day' }, fmtDay(m.created_at))); }
  const mine = m.sender_id === S.user.id;
  const tick = mine ? h('span', { class: 'tk' + (m.read_at ? ' read' : ''), html: m.read_at ? ICON.ticks : ICON.tick }) : null;
  const time = h('div', { class: 't' }, fmtTime(m.created_at), tick);
  let content;
  if (m.bad) content = [h('span', {}, '🔒 No se pudo descifrar este mensaje (las claves de cifrado cambiaron).')];
  else {
    content = [];
    if (m.body.file) content.push(mediaNode(m));
    if (m.body.text) content.push(h('span', {}, m.body.text));
  }
  const big = !m.bad && !m.body.file ? emojiOnlyCount(m.body.text) : 0;
  const isGif = !m.bad && m.body.file?.gif;
  const near = els.list.scrollHeight - els.list.scrollTop - els.list.clientHeight < 120;
  els.list.append(h('div', { class: 'msg' + (mine ? ' mine' : '') + (m.bad ? ' bad' : '') + (big ? ' jumbo j' + big : '') + (isGif ? ' gifmsg' : ''), 'data-id': m.id }, ...content, time));
  if (scroll && (near || mine)) els.list.scrollTop = els.list.scrollHeight;
}

function mediaNode(m) {
  const f = m.body.file;
  const box = h('div', { class: 'media-ph' }, f.gif ? 'GIF…' : m.kind === 'video' ? '🎬 Descifrando video…' : m.kind === 'image' ? '🖼️ Descifrando foto…' : '📄 ' + f.name);
  if (m.kind === 'file') {
    return h('button', { class: 'filebox', onclick: async () => { const url = await mediaUrl(m); if (url) { const a = h('a', { href: url, download: f.name }); a.click(); } } },
      h('span', {}, '📄'), h('span', {}, h('b', {}, f.name), h('br'), h('small', {}, fmtSize(f.size) + ' · descargar')));
  }
  mediaUrl(m).then((url) => {
    if (!url) { box.textContent = '⚠️ No se pudo descifrar el archivo'; return; }
    const near = els.list && els.list.scrollHeight - els.list.scrollTop - els.list.clientHeight < 160;
    const el = f.gif
      ? h('div', { class: 'gifwrap' }, h('video', { class: 'media', src: url, autoplay: true, loop: true, muted: true, playsinline: true, preload: 'auto' }), h('span', { class: 'giftag' }, 'GIF'))
      : m.kind === 'video'
      ? h('video', { class: 'media', src: url, controls: true, playsinline: true, preload: 'metadata' })
      : h('img', { class: 'media', src: url, alt: f.name || 'foto', onclick: () => viewer(url, 'image') });
    box.replaceWith(el);
    if (f.gif) { const v = el.querySelector('video'); v.muted = true; v.play().catch(() => {}); }
    if (near) (el.querySelector('video') || el).addEventListener(m.kind === 'video' ? 'loadedmetadata' : 'load', () => { els.list.scrollTop = els.list.scrollHeight; }, { once: true });
  });
  return box;
}

async function mediaUrl(m) {
  const path = m.attachment_path;
  if (S.media.has(path)) return S.media.get(path);
  try {
    const { data, error } = await sb.storage.from('chat-media').download(path);
    if (error) throw error;
    const plain = await E2E.openFile(await data.arrayBuffer(), m.body.file.key, m.body.file.iv);
    const url = URL.createObjectURL(new Blob([plain], { type: m.body.file.mime || 'application/octet-stream' }));
    S.media.set(path, url);
    return url;
  } catch { return null; }
}

function viewer(url) {
  const v = h('div', { class: 'viewer', onclick: (e) => { if (e.target === v) v.remove(); } },
    h('img', { src: url, alt: '' }), h('button', { class: 'iconbtn', 'aria-label': 'Cerrar', onclick: () => v.remove(), html: ICON.close }));
  document.body.append(v);
}

async function markRead() {
  if (!S.conv || document.hidden || coverOn()) return;
  const unread = S.messages.some((m) => m.sender_id !== S.user.id && !m.read_at);
  if (S.me.role === 'admin') { const s = S.summary.get(S.conv); if (s && s.unread) { s.unread = 0; renderSideList(); } }
  updateTitle();
  if (unread) { await sb.rpc('chat_mark_read', { p_user_id: S.conv }); S.messages.forEach((m) => { if (m.sender_id !== S.user.id) m.read_at ||= new Date().toISOString(); }); }
}

// ---------------------------------------------------------------- envío
async function insertMessage(kind, body, attachmentPath = null) {
  const conv = S.conv;
  const key = await keyFor(conv);
  if (!key) throw new Error('La otra persona aún no tiene claves de cifrado.');
  const sealed = await E2E.sealJson(key, { v: 1, ...body }, conv);
  const { data, error } = await sb.from('chat_messages').insert({
    user_id: conv, sender_id: S.user.id, kind, ciphertext: sealed.ciphertext, iv: sealed.iv, attachment_path: attachmentPath,
  }).select().single();
  if (error) throw error;
  if (conv === S.conv && !S.messages.some((m) => m.id === data.id)) {
    const m = { ...data, body: { v: 1, ...body }, bad: false };
    S.messages.push(m); appendMessage(m, true);
  }
}

async function sendText() {
  const text = els.input.value.trim();
  if (!text) return;
  if (text.length > 20000) return toast('El mensaje es demasiado largo.');
  els.input.value = ''; els.input.style.height = 'auto';
  if (els.picker?.open && !window.matchMedia('(min-width: 761px)').matches) { els.picker.toggle(false); els.emojiBtn.classList.remove('on'); }
  try { await insertMessage('text', { text }); }
  catch (e) { els.input.value = text; toast('No se envió: ' + errText(e)); }
  els.input.focus();
}

async function sendFile(file, opts = {}) {
  if (file.size > MAX_FILE_MB * 1048576) return toast(`El archivo supera ${MAX_FILE_MB} MB.`);
  const kind = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'file';
  const conv = S.conv;
  if (!opts.quiet) toast(`Cifrando y enviando ${file.name}…`);
  try {
    if (!(await keyFor(conv))) throw new Error('La otra persona aún no tiene claves de cifrado.');
    const sealed = await E2E.sealFile(await file.arrayBuffer());
    const path = `${conv}/${crypto.randomUUID()}`;
    const { error } = await sb.storage.from('chat-media').upload(path, sealed.blob, { contentType: 'application/octet-stream', upsert: false });
    if (error) throw error;
    // El nombre, tipo y la clave del archivo viajan DENTRO del mensaje cifrado.
    await insertMessage(kind, { file: { key: sealed.key, iv: sealed.iv, name: file.name.slice(0, 200), mime: file.type, size: file.size, ...(opts.gif ? { gif: true } : {}) } }, path);
  } catch (e) { toast('No se envió el archivo: ' + errText(e)); }
}

// ---------------------------------------------------------------- vista usuario
async function renderUserChat() {
  S.view = 'chat';
  const { data: admin } = await sb.from('chat_members').select('*').eq('role', 'admin').maybeSingle();
  S.admin = admin; S.conv = S.user.id;
  mount(h('div', { class: 'shell' }, chatPane(false)));
  renderChatHeader(); renderComposerState();
  await loadMessages();
}

// ---------------------------------------------------------------- vista admin
async function renderAdmin() {
  S.view = 'admin';
  els = {};
  els.side = h('div', { class: 'side' });
  els.shell = h('div', { class: 'shell' }, els.side,
    h('div', { class: 'main admin-main' }, h('div', { class: 'welcome' }, h('div', {},
      h('h2', {}, APP_NAME), h('p', {}, 'Elige una conversación para empezar.'), h('p', { class: 'note' }, '🔒 Cifrado de extremo a extremo')))));
  mount(els.shell);
  els.search = h('input', { type: 'search', placeholder: 'Buscar por nombre o correo', oninput: renderSideList });
  els.listBox = h('div', { class: 'list' });
  els.side.append(
    h('div', { class: 'topbar' }, avatar(S.me.display_name), h('div', { class: 'title' }, h('b', {}, S.me.display_name), h('small', {}, 'Administrador')),
      gameButton(),
      h('button', { class: 'iconbtn install-btn' + (isStandalone() ? ' hidden' : ''), title: 'Instalar app', 'aria-label': 'Instalar app', onclick: installApp, html: ICON.download }),
      h('button', { class: 'iconbtn', title: 'Mi cuenta', 'aria-label': 'Mi cuenta', onclick: accountMenu, html: ICON.menu })),
    h('div', { class: 'search' }, els.search), els.listBox);
  await refreshAdminData();
}

async function refreshAdminData() {
  const [{ data: members }, { data: summary }] = await Promise.all([
    sb.from('chat_members').select('*').neq('user_id', S.user.id),
    sb.rpc('chat_admin_summary'),
  ]);
  S.members.clear(); (members || []).forEach((m) => S.members.set(m.user_id, m));
  S.summary.clear(); (summary || []).forEach((s) => S.summary.set(s.user_id, { last_at: s.last_at, unread: Number(s.unread) }));
  renderSideList(); updateTitle();
}

function renderSideList() {
  if (S.view !== 'admin' || !els.listBox) return;
  const q = (els.search?.value || '').toLowerCase().trim();
  const all = [...S.members.values()].filter((m) => !q || m.display_name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q));
  const pending = all.filter((m) => m.status === 'pending').sort((a, b) => b.created_at.localeCompare(a.created_at));
  const approved = all.filter((m) => m.status === 'approved').sort((a, b) =>
    (S.summary.get(b.user_id)?.last_at || b.created_at).localeCompare(S.summary.get(a.user_id)?.last_at || a.created_at));
  const blocked = all.filter((m) => m.status === 'blocked');
  const nodes = [];
  if (pending.length) {
    nodes.push(h('div', { class: 'section' }, `Solicitudes (${pending.length})`));
    for (const m of pending) nodes.push(h('div', { class: 'item' }, avatar(m.display_name),
      h('div', { class: 'meta' }, h('b', {}, m.display_name), h('small', {}, m.email)),
      h('div', { class: 'actions' },
        h('button', { class: 'btn sm', onclick: () => setStatus(m, 'approved') }, 'Aprobar'),
        h('button', { class: 'btn sm ghost', onclick: () => setStatus(m, 'blocked') }, 'Rechazar'))));
  }
  nodes.push(h('div', { class: 'section' }, 'Conversaciones'));
  if (!approved.length) nodes.push(h('div', { class: 'empty' }, pending.length ? 'Aprueba una solicitud para empezar a chatear.' : 'Aún no hay usuarios. Comparte el enlace de la app para que se registren.'));
  for (const m of approved) {
    const s = S.summary.get(m.user_id);
    nodes.push(h('button', { class: 'item' + (S.conv === m.user_id ? ' on' : ''), onclick: () => openConv(m.user_id) }, avatar(m.display_name),
      h('div', { class: 'meta' }, h('b', {}, m.display_name), h('small', {}, m.public_key ? m.email : m.email + ' · sin activar cifrado')),
      h('div', { class: 'right' }, s?.last_at ? fmtTimeOrDay(s.last_at) : '', s?.unread ? h('span', { class: 'badge' }, s.unread) : null)));
  }
  if (blocked.length) {
    nodes.push(h('div', { class: 'section' }, 'Bloqueados'));
    for (const m of blocked) nodes.push(h('div', { class: 'item' }, avatar(m.display_name),
      h('div', { class: 'meta' }, h('b', {}, m.display_name), h('small', {}, m.email)),
      h('div', { class: 'actions' },
        h('button', { class: 'btn sm ghost', onclick: () => openConv(m.user_id) }, 'Ver'),
        h('button', { class: 'btn sm ghost', onclick: () => setStatus(m, 'approved') }, 'Desbloquear'))));
  }
  els.listBox.replaceChildren(...nodes);
}
const fmtTimeOrDay = (d) => (new Date(d).toDateString() === new Date().toDateString() ? fmtTime(d) : fmtDay(d));

async function setStatus(m, status) {
  if (status === 'blocked' && !(await confirmDlg(m.status === 'pending' ? 'Rechazar solicitud' : 'Bloquear usuario',
    `${m.display_name} no podrá leer ni enviar mensajes en este chat.`, m.status === 'pending' ? 'Rechazar' : 'Bloquear', 'danger'))) return;
  const { error } = await sb.rpc('chat_set_status', { p_user_id: m.user_id, p_status: status });
  if (error) return toast(errText(error));
  S.members.set(m.user_id, { ...m, status });
  toast(status === 'approved' ? `${m.display_name} ya puede chatear contigo.` : `${m.display_name} fue bloqueado.`);
  renderSideList();
  if (S.conv === m.user_id) { renderChatHeader(); renderComposerState(); }
}

async function openConv(userId) {
  S.conv = userId;
  const pane = chatPane(true);
  els.shell.replaceChild(pane, els.shell.querySelector('.main'));
  els.shell.classList.add('chat-open');
  renderChatHeader(); renderComposerState(); renderSideList();
  await loadMessages();
  if (window.matchMedia('(min-width: 761px)').matches) els.input.focus();
}
function closeConv() {
  S.conv = null; S.messages = [];
  els.shell.classList.remove('chat-open');
  renderSideList();
}

function memberMenu(m) {
  if (!m) return;
  modal(m.display_name, h('div', {}, h('p', {}, m.email), h('p', { class: 'note' }, 'Estado: ', { approved: 'aprobado', pending: 'pendiente', blocked: 'bloqueado' }[m.status])), [
    { label: 'Cerrar', cls: 'ghost', on: (c) => c() },
    m.status === 'approved' ? { label: 'Bloquear', cls: 'danger', on: (c) => { c(); setStatus(m, 'blocked'); } } : { label: 'Aprobar', on: (c) => { c(); setStatus(m, 'approved'); } },
  ]);
}

// ---------------------------------------------------------------- seguridad / cuenta
async function showSafety() {
  const peer = peerFor(S.conv);
  if (!peer?.public_key || !S.me.public_key) return toast('Aún no hay claves en las dos cuentas.');
  const code = await E2E.safetyCode(S.me.public_key, peer.public_key);
  modal('Código de seguridad', h('div', {},
    h('p', {}, `Compara este código con el que ve ${peer.display_name} en su teléfono (en persona o por llamada). Si son iguales, nadie puede leer su conversación.`),
    h('div', { class: 'code' }, code),
    h('p', { class: 'note' }, 'Si el código cambia, significa que alguno de los dos generó claves nuevas.')), [{ label: 'Listo', on: (c) => c() }]);
}

function accountMenu() {
  const notifBtn = 'Notification' in window && Notification.permission !== 'granted'
    ? { label: 'Activar notificaciones', cls: 'ghost', on: async (c) => { c(); const p = await Notification.requestPermission(); toast(p === 'granted' ? 'Notificaciones activadas.' : 'Notificaciones no permitidas.'); } } : null;
  modal('Mi cuenta', h('div', {}, h('p', {}, h('b', {}, S.me.display_name), h('br'), S.me.email),
    h('p', { class: 'note' }, S.me.role === 'admin' ? 'Eres el administrador del chat.' : 'Solo puedes chatear con el administrador.')), [
    notifBtn,
    { label: '🎮 Volver al juego', cls: 'ghost', on: (c) => { c(); showGame(); } },
    { label: 'Cambiar contraseña', cls: 'ghost', on: (c) => { c(); changePassword(); } },
    { label: 'Cerrar sesión', cls: 'danger', on: (c) => { c(); logout(); } },
  ].filter(Boolean));
  if (!isStandalone()) document.querySelector('.modal .row')?.before(installButton());
}

function changePassword() {
  const err = h('div', { class: 'err' });
  const cur = h('input', { class: 'field', type: 'password', autocomplete: 'current-password' });
  const p1 = h('input', { class: 'field', type: 'password', autocomplete: 'new-password' });
  const p2 = h('input', { class: 'field', type: 'password', autocomplete: 'new-password' });
  modal('Cambiar contraseña', h('div', {}, h('label', {}, 'Contraseña actual'), cur, h('label', {}, 'Nueva (mínimo 10 caracteres)'), p1,
    h('label', {}, 'Repite la nueva'), p2, err, h('p', { class: 'note' }, 'Tus claves de cifrado se vuelven a proteger con la nueva contraseña; conservas todo tu historial.')), [
    { label: 'Cancelar', cls: 'ghost', on: (c) => c() },
    { label: 'Guardar', on: async (c) => {
      err.textContent = '';
      if (p1.value.length < 10) return (err.textContent = 'Mínimo 10 caracteres.');
      if (p1.value !== p2.value) return (err.textContent = 'Las contraseñas no coinciden.');
      try {
        const { error: e0 } = await sb.auth.signInWithPassword({ email: S.user.email, password: cur.value });
        if (e0) throw e0;
        const { data: row, error: e1 } = await sb.from('chat_private_keys').select('*').eq('user_id', S.user.id).single();
        if (e1) throw e1;
        const { pkcs8 } = await E2E.unlockIdentity(row, cur.value);
        const w = await E2E.rewrapIdentity(pkcs8, p1.value);
        const { error: e2 } = await sb.auth.updateUser({ password: p1.value });
        if (e2) throw e2;
        const { error: e3 } = await sb.rpc('chat_rewrap_key', { p_enc_private_key: w.enc_private_key, p_salt: w.salt, p_iv: w.iv, p_iterations: w.iterations });
        if (e3) throw e3;
        c(); toast('Contraseña cambiada.');
      } catch (ex) { err.textContent = errText(ex); }
    } },
  ]);
}

boot();
