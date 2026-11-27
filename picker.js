// Panel de emojis y GIFs (estilo WhatsApp).
// - Emojis: nativos del teléfono, sin servicios externos.
// - GIFs: búsqueda en GIPHY (si hay clave en config.js). El GIF elegido se DESCARGA
//   y se envía CIFRADO como cualquier video, igual que hace WhatsApp.
import { GIPHY_KEY } from './config.js';

const CATS = [
  { id: 'recent', icon: '🕘', name: 'Recientes', list: '' },
  { id: 'smileys', icon: '😀', name: 'Caras y emociones', list:
    '😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 🫠 😉 😊 😇 🥰 😍 🤩 😘 😗 ☺️ 😚 😙 🥲 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🫢 🫣 🤫 🤔 🫡 🤐 🤨 😐 😑 😶 🫥 😶‍🌫️ 😏 😒 🙄 😬 😮‍💨 🤥 🫨 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🤧 🥵 🥶 🥴 😵 😵‍💫 🤯 🤠 🥳 🥸 😎 🤓 🧐 😕 🫤 😟 🙁 ☹️ 😮 😯 😲 😳 🥺 🥹 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 👿 💀 ☠️ 💩 🤡 👹 👺 👻 👽 👾 🤖 😺 😸 😹 😻 😼 😽 🙀 😿 😾 🙈 🙉 🙊 💋 💌 💘 💝 💖 💗 💓 💞 💕 💟 ❣️ 💔 ❤️‍🔥 ❤️‍🩹 ❤️ 🩷 🧡 💛 💚 💙 🩵 💜 🤎 🖤 🩶 🤍 💯 💢 💥 💫 💦 💨 🕳️ 💬 👁️‍🗨️ 🗨️ 🗯️ 💭 💤' },
  { id: 'people', icon: '👋', name: 'Personas y gestos', list:
    '👋 🤚 🖐️ ✋ 🖖 🫱 🫲 🫳 🫴 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 🖕 👇 ☝️ 🫵 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 🫶 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦾 🦵 🦶 👂 👃 🧠 🫀 🫁 🦷 🦴 👀 👁️ 👅 👄 🫦 👶 🧒 👦 👧 🧑 👱 👨 🧔 👩 🧓 👴 👵 🙍 🙎 🙅 🙆 💁 🙋 🧏 🙇 🤦 🤷 👮 🕵️ 💂 🥷 👷 🫅 🤴 👸 👳 👲 🧕 🤵 👰 🤰 🫄 🤱 👼 🎅 🤶 🦸 🦹 🧙 🧚 🧛 🧜 🧝 🧞 🧟 🧌 💆 💇 🚶 🧍 🧎 🏃 💃 🕺 🕴️ 👯 🧖 🧗 🤺 🏇 ⛷️ 🏂 🏌️ 🏄 🚣 🏊 ⛹️ 🏋️ 🚴 🚵 🤸 🤼 🤽 🤾 🤹 🧘 🛀 🛌 👭 👫 👬 💏 💑 👪 🗣️ 👤 👥 🫂 👣' },
  { id: 'nature', icon: '🐻', name: 'Animales y naturaleza', list:
    '🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐻‍❄️ 🐨 🐯 🦁 🐮 🐷 🐽 🐸 🐵 🐔 🐧 🐦 🐤 🐣 🐥 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🦄 🫎 🐝 🪱 🐛 🦋 🐌 🐞 🐜 🪰 🪲 🪳 🦟 🦗 🕷️ 🕸️ 🦂 🐢 🐍 🦎 🦖 🦕 🐙 🦑 🦐 🦞 🦀 🪼 🐡 🐠 🐟 🐬 🐳 🐋 🦈 🦭 🐊 🐅 🐆 🦓 🦍 🦧 🦣 🐘 🦛 🦏 🐪 🐫 🦒 🦘 🦬 🐃 🐂 🐄 🐎 🐖 🐏 🐑 🦙 🐐 🦌 🐕 🐩 🦮 🐕‍🦺 🐈 🐈‍⬛ 🪶 🐓 🦃 🦤 🦚 🦜 🦢 🪿 🦩 🕊️ 🐇 🦝 🦨 🦡 🦫 🦦 🦥 🐁 🐀 🐿️ 🦔 🐾 🐉 🐲 🌵 🎄 🌲 🌳 🌴 🪵 🌱 🌿 ☘️ 🍀 🎍 🪴 🎋 🍃 🍂 🍁 🪺 🪹 🍄 🐚 🪸 🪨 🌾 💐 🌷 🌹 🥀 🪻 🪷 🌺 🌸 🌼 🌻 🌞 🌝 🌛 🌜 🌚 🌕 🌖 🌗 🌘 🌑 🌒 🌓 🌔 🌙 🌎 🌍 🌏 🪐 💫 ⭐ 🌟 ✨ ⚡ ☄️ 💥 🔥 🌪️ 🌈 ☀️ 🌤️ ⛅ 🌥️ ☁️ 🌦️ 🌧️ ⛈️ 🌩️ 🌨️ ❄️ ☃️ ⛄ 🌬️ 💨 💧 💦 🫧 ☔ ☂️ 🌊' },
  { id: 'food', icon: '🍔', name: 'Comida y bebida', list:
    '🍏 🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍈 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🍆 🥑 🫛 🥦 🥬 🥒 🌶️ 🫑 🌽 🥕 🫒 🧄 🧅 🥔 🍠 🫚 🥐 🥯 🍞 🥖 🥨 🧀 🥚 🍳 🧈 🥞 🧇 🥓 🥩 🍗 🍖 🦴 🌭 🍔 🍟 🍕 🫓 🥪 🥙 🧆 🌮 🌯 🫔 🥗 🥘 🫕 🥫 🍝 🍜 🍲 🍛 🍣 🍱 🥟 🦪 🍤 🍙 🍚 🍘 🍥 🥠 🥮 🍢 🍡 🍧 🍨 🍦 🥧 🧁 🍰 🎂 🍮 🍭 🍬 🍫 🍿 🍩 🍪 🌰 🥜 🫘 🍯 🥛 🍼 🫖 ☕ 🍵 🧃 🥤 🧋 🍶 🍺 🍻 🥂 🍷 🫗 🥃 🍸 🍹 🧉 🍾 🧊 🥄 🍴 🍽️ 🥣 🥡 🥢 🧂' },
  { id: 'activity', icon: '⚽', name: 'Actividades', list:
    '⚽ 🏀 🏈 ⚾ 🥎 🎾 🏐 🏉 🥏 🎱 🪀 🏓 🏸 🏒 🏑 🥍 🏏 🪃 🥅 ⛳ 🪁 🏹 🎣 🤿 🥊 🥋 🎽 🛹 🛼 🛷 ⛸️ 🥌 🎿 🏆 🥇 🥈 🥉 🏅 🎖️ 🏵️ 🎗️ 🎫 🎟️ 🎪 🤹 🎭 🩰 🎨 🎬 🎤 🎧 🎼 🎹 🥁 🪘 🎷 🎺 🪗 🎸 🪕 🎻 🪈 🎲 ♟️ 🎯 🎳 🎮 🎰 🧩 🎉 🎊 🎈 🎁 🎀 🪅 🪩 🎃 🎄 🎆 🎇 🧨 ✨ 🎐 🎏 🎎 🎑 🧧' },
  { id: 'travel', icon: '🚗', name: 'Viajes y lugares', list:
    '🚗 🚕 🚙 🚌 🚎 🏎️ 🚓 🚑 🚒 🚐 🛻 🚚 🚛 🚜 🦯 🦽 🦼 🛴 🚲 🛵 🏍️ 🛺 🚨 🚔 🚍 🚘 🚖 🚡 🚠 🚟 🚃 🚋 🚞 🚝 🚄 🚅 🚈 🚂 🚆 🚇 🚊 🚉 ✈️ 🛫 🛬 🛩️ 💺 🛰️ 🚀 🛸 🚁 🛶 ⛵ 🚤 🛥️ 🛳️ ⛴️ 🚢 ⚓ 🪝 ⛽ 🚧 🚦 🚥 🚏 🗺️ 🗿 🗽 🗼 🏰 🏯 🏟️ 🎡 🎢 🎠 ⛲ ⛱️ 🏖️ 🏝️ 🏜️ 🌋 ⛰️ 🏔️ 🗻 🏕️ ⛺ 🛖 🏠 🏡 🏘️ 🏚️ 🏗️ 🏭 🏢 🏬 🏣 🏤 🏥 🏦 🏨 🏪 🏫 🏩 💒 🏛️ ⛪ 🕌 🕍 🛕 🕋 ⛩️ 🛤️ 🛣️ 🗾 🎑 🏞️ 🌅 🌄 🌠 🎇 🎆 🌇 🌆 🏙️ 🌃 🌌 🌉 🌁' },
  { id: 'objects', icon: '💡', name: 'Objetos', list:
    '⌚ 📱 📲 💻 ⌨️ 🖥️ 🖨️ 🖱️ 🕹️ 💽 💾 💿 📀 📼 📷 📸 📹 🎥 📽️ 🎞️ 📞 ☎️ 📟 📠 📺 📻 🎙️ 🎚️ 🎛️ 🧭 ⏱️ ⏲️ ⏰ 🕰️ ⌛ ⏳ 📡 🔋 🪫 🔌 💡 🔦 🕯️ 🪔 🧯 🛢️ 💸 💵 💴 💶 💷 🪙 💰 💳 💎 ⚖️ 🪜 🧰 🪛 🔧 🔨 ⚒️ 🛠️ ⛏️ 🪚 🔩 ⚙️ 🪤 🧱 ⛓️ 🧲 🔫 💣 🧨 🪓 🔪 🗡️ ⚔️ 🛡️ 🚬 ⚰️ 🪦 ⚱️ 🏺 🔮 📿 🧿 🪬 💈 ⚗️ 🔭 🔬 🕳️ 🩹 🩺 🩻 🩼 💊 💉 🩸 🧬 🦠 🧫 🧪 🌡️ 🧹 🪠 🧺 🧻 🚽 🚰 🚿 🛁 🛀 🧼 🪥 🪒 🧽 🪣 🧴 🛎️ 🔑 🗝️ 🚪 🪑 🛋️ 🛏️ 🛌 🧸 🪆 🖼️ 🪞 🪟 🛍️ 🛒 🎁 🎈 🎏 🎀 🪄 🪅 🎊 🎉 🎎 🏮 🎐 🧧 ✉️ 📩 📨 📧 💌 📥 📤 📦 🏷️ 🪧 📪 📫 📬 📭 📮 📯 📜 📃 📄 📑 🧾 📊 📈 📉 🗒️ 🗓️ 📆 📅 🗑️ 📇 🗃️ 🗳️ 🗄️ 📋 📁 📂 🗂️ 🗞️ 📰 📓 📔 📒 📕 📗 📘 📙 📚 📖 🔖 🧷 🔗 📎 🖇️ 📐 📏 🧮 📌 📍 ✂️ 🖊️ 🖋️ ✒️ 🖌️ 🖍️ 📝 ✏️ 🔍 🔎 🔏 🔐 🔒 🔓' },
  { id: 'symbols', icon: '❤️', name: 'Símbolos', list:
    '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 ☮️ ✝️ ☪️ 🕉️ ☸️ ✡️ 🔯 🕎 ☯️ ☦️ 🛐 ⛎ ♈ ♉ ♊ ♋ ♌ ♍ ♎ ♏ ♐ ♑ ♒ ♓ 🆔 ⚛️ 🉑 ☢️ ☣️ 📴 📳 🈶 🈚 🈸 🈺 🈷️ ✴️ 🆚 💮 🉐 ㊙️ ㊗️ 🈴 🈵 🈹 🈲 🅰️ 🅱️ 🆎 🆑 🅾️ 🆘 ❌ ⭕ 🛑 ⛔ 📛 🚫 💯 💢 ♨️ 🚷 🚯 🚳 🚱 🔞 📵 🚭 ❗ ❕ ❓ ❔ ‼️ ⁉️ 🔅 🔆 〽️ ⚠️ 🚸 🔱 ⚜️ 🔰 ♻️ ✅ 🈯 💹 ❇️ ✳️ ❎ 🌐 💠 Ⓜ️ 🌀 💤 🏧 🚾 ♿ 🅿️ 🛗 🈳 🈂️ 🛂 🛃 🛄 🛅 🚹 🚺 🚼 ⚧️ 🚻 🚮 🎦 📶 🈁 🔣 ℹ️ 🔤 🔡 🔠 🆖 🆗 🆙 🆒 🆕 🆓 0️⃣ 1️⃣ 2️⃣ 3️⃣ 4️⃣ 5️⃣ 6️⃣ 7️⃣ 8️⃣ 9️⃣ 🔟 🔢 #️⃣ *️⃣ ⏏️ ▶️ ⏸️ ⏯️ ⏹️ ⏺️ ⏭️ ⏮️ ⏩ ⏪ ⏫ ⏬ ◀️ 🔼 🔽 ➡️ ⬅️ ⬆️ ⬇️ ↗️ ↘️ ↙️ ↖️ ↕️ ↔️ ↪️ ↩️ ⤴️ ⤵️ 🔀 🔁 🔂 🔄 🔃 🎵 🎶 ➕ ➖ ➗ ✖️ 🟰 ♾️ 💲 💱 ™️ ©️ ®️ 〰️ ➰ ➿ 🔚 🔙 🔛 🔝 🔜 ✔️ ☑️ 🔘 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🟤 🔺 🔻 🔸 🔹 🔶 🔷 🔳 🔲 ▪️ ▫️ ◾ ◽ ◼️ ◻️ 🟥 🟧 🟨 🟩 🟦 🟪 ⬛ ⬜ 🟫 🔈 🔇 🔉 🔊 🔔 🔕 📣 📢 💬 💭 🗯️ ♠️ ♣️ ♥️ ♦️ 🃏 🎴 🀄 🕐 🕑 🕒 🕓 🕔 🕕 🕖 🕗 🕘 🕙 🕚 🕛' },
  { id: 'flags', icon: '🏳️', name: 'Banderas', list:
    '🏁 🚩 🎌 🏴 🏳️ 🏳️‍🌈 🏳️‍⚧️ 🏴‍☠️ 🇲🇽 🇺🇸 🇨🇦 🇬🇹 🇸🇻 🇭🇳 🇳🇮 🇨🇷 🇵🇦 🇨🇺 🇩🇴 🇵🇷 🇨🇴 🇻🇪 🇪🇨 🇵🇪 🇧🇴 🇨🇱 🇦🇷 🇺🇾 🇵🇾 🇧🇷 🇪🇸 🇵🇹 🇫🇷 🇮🇹 🇩🇪 🇬🇧 🇮🇪 🇳🇱 🇧🇪 🇨🇭 🇦🇹 🇸🇪 🇳🇴 🇩🇰 🇫🇮 🇵🇱 🇺🇦 🇷🇺 🇬🇷 🇹🇷 🇮🇱 🇪🇬 🇲🇦 🇳🇬 🇿🇦 🇸🇦 🇦🇪 🇮🇳 🇨🇳 🇯🇵 🇰🇷 🇵🇭 🇻🇳 🇹🇭 🇮🇩 🇦🇺 🇳🇿 🇺🇳 🇪🇺' },
];

const RECENT_KEY = 'chat-privado-emoji-recientes';
function getRecent() { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch { return []; } }
function pushRecent(e) {
  try { const r = [e, ...getRecent().filter((x) => x !== e)].slice(0, 32); localStorage.setItem(RECENT_KEY, JSON.stringify(r)); } catch { /* sin almacenamiento */ }
}

// ¿El texto es solo de 1 a 3 emojis? (se muestran grandes, como en WhatsApp)
export function emojiOnlyCount(text) {
  const t = (text || '').trim();
  if (!t || t.length > 40 || !/^[\p{Extended_Pictographic}\p{Emoji_Component}‍️⃣\s]+$/u.test(t)) return 0;
  if (!/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(t)) return 0;
  const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter().segment(t.replace(/\s/g, ''))].length : 4;
  return seg <= 3 ? seg : 0;
}

/**
 * Crea el panel. h = helper de DOM; onEmoji(e) inserta; onGif(gif) envía; onGalleryGif() abre la galería.
 */
export function createPicker({ h, onEmoji, onGif, onGalleryGif }) {
  let tab = 'emoji', cat = 'smileys', gifTimer = null, gifReq = 0;
  const panel = h('div', { class: 'picker hidden', role: 'dialog', 'aria-label': 'Emojis y GIFs' });
  const catBar = h('div', { class: 'pk-cats' });
  const grid = h('div', { class: 'pk-grid' });
  const gifSearch = h('input', { type: 'search', class: 'pk-search', placeholder: 'Buscar GIFs en GIPHY', enterkeyhint: 'search',
    oninput: () => { clearTimeout(gifTimer); gifTimer = setTimeout(() => loadGifs(gifSearch.value.trim()), 400); } });
  const gifGrid = h('div', { class: 'pk-gifs' });
  const gifBox = h('div', { class: 'pk-gifbox hidden' }, gifSearch, gifGrid,
    h('div', { class: 'pk-foot' }, h('button', { class: 'link', type: 'button', onclick: onGalleryGif }, '📁 Enviar GIF de mi galería'), h('span', {}, 'Powered by GIPHY')));
  const emojiBox = h('div', { class: 'pk-emojibox' }, catBar, grid);
  const tabs = h('div', { class: 'pk-tabs' });

  function drawTabs() {
    tabs.replaceChildren(
      h('button', { type: 'button', class: tab === 'emoji' ? 'on' : '', onclick: () => { tab = 'emoji'; draw(); } }, '😀 Emojis'),
      h('button', { type: 'button', class: tab === 'gif' ? 'on' : '', onclick: () => { tab = 'gif'; draw(); } }, 'GIF'));
  }
  function drawCats() {
    catBar.replaceChildren(...CATS.map((c) => h('button', { type: 'button', title: c.name, 'aria-label': c.name, class: c.id === cat ? 'on' : '',
      onclick: () => { cat = c.id; drawCats(); drawGrid(); grid.scrollTop = 0; } }, c.icon)));
  }
  function drawGrid() {
    const c = CATS.find((x) => x.id === cat);
    const list = cat === 'recent' ? getRecent() : c.list.split(' ');
    grid.replaceChildren(h('div', { class: 'pk-title' }, c.name),
      ...(list.length ? list.map((e) => h('button', { type: 'button', class: 'pk-e', onclick: () => { pushRecent(e); onEmoji(e); } }, e))
        : [h('div', { class: 'pk-empty' }, 'Aquí aparecerán los emojis que uses.')]));
  }
  async function loadGifs(q) {
    if (!GIPHY_KEY) {
      gifGrid.replaceChildren(h('div', { class: 'pk-empty' }, 'La búsqueda de GIFs aún no está activada (falta la clave gratuita de GIPHY en config.js). Mientras tanto puedes enviar GIFs desde tu galería.'));
      return;
    }
    const my = ++gifReq;
    gifGrid.replaceChildren(h('div', { class: 'pk-empty' }, 'Cargando…'));
    const url = q
      ? `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_KEY}&q=${encodeURIComponent(q)}&limit=30&rating=pg-13&lang=es&bundle=messaging_non_clips`
      : `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_KEY}&limit=30&rating=pg-13&bundle=messaging_non_clips`;
    try {
      const res = await fetch(url, { referrerPolicy: 'no-referrer', credentials: 'omit' });
      const json = await res.json();
      if (my !== gifReq) return;
      const items = (json.data || []).filter((g) => g.images?.fixed_width_small?.url && (g.images?.fixed_height?.mp4 || g.images?.original?.mp4));
      if (!items.length) { gifGrid.replaceChildren(h('div', { class: 'pk-empty' }, 'No se encontraron GIFs.')); return; }
      gifGrid.replaceChildren(...items.map((g) => h('button', { type: 'button', class: 'pk-gif', title: g.title || 'GIF', onclick: () => onGif(g) },
        h('img', { src: g.images.fixed_width_small.webp || g.images.fixed_width_small.url, alt: g.title || 'GIF', loading: 'lazy', referrerpolicy: 'no-referrer' }))));
    } catch {
      if (my === gifReq) gifGrid.replaceChildren(h('div', { class: 'pk-empty' }, 'No se pudieron cargar los GIFs. Revisa tu conexión.'));
    }
  }
  function draw() {
    drawTabs();
    emojiBox.classList.toggle('hidden', tab !== 'emoji');
    gifBox.classList.toggle('hidden', tab !== 'gif');
    if (tab === 'emoji') { drawCats(); drawGrid(); }
    else if (!gifGrid.childElementCount) loadGifs('');
  }
  panel.append(emojiBox, gifBox, tabs);
  if (getRecent().length) cat = 'recent';
  return {
    el: panel,
    get open() { return !panel.classList.contains('hidden'); },
    toggle(force) {
      const show = force ?? panel.classList.contains('hidden');
      panel.classList.toggle('hidden', !show);
      if (show) draw();
    },
  };
}
