// Puzzle Bloques: juego de portada.
// Tablero 8x8: arrastra piezas, completa filas o columnas para borrarlas y sumar puntos.
// Gesto secreto: tocar 5 veces el puntaje en menos de 3 segundos llama a onSecret().

const N = 8;
const SHAPES = [
  // [forma, peso]
  [[[0, 0]], 3],
  [[[0, 0], [0, 1]], 4], [[[0, 0], [1, 0]], 4],
  [[[0, 0], [0, 1], [0, 2]], 4], [[[0, 0], [1, 0], [2, 0]], 4],
  [[[0, 0], [0, 1], [0, 2], [0, 3]], 3], [[[0, 0], [1, 0], [2, 0], [3, 0]], 3],
  [[[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], 2], [[[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], 2],
  [[[0, 0], [0, 1], [1, 0], [1, 1]], 5],
  [[[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]], 2],
  [[[0, 0], [1, 0], [1, 1]], 3], [[[0, 1], [1, 0], [1, 1]], 3], [[[0, 0], [0, 1], [1, 0]], 3], [[[0, 0], [0, 1], [1, 1]], 3],
  [[[0, 0], [1, 0], [2, 0], [2, 1]], 2], [[[0, 1], [1, 1], [2, 1], [2, 0]], 2], [[[0, 0], [0, 1], [1, 0], [2, 0]], 2], [[[0, 0], [0, 1], [1, 1], [2, 1]], 2],
  [[[0, 0], [0, 1], [0, 2], [1, 1]], 2], [[[1, 0], [1, 1], [1, 2], [0, 1]], 2], [[[0, 0], [1, 0], [2, 0], [1, 1]], 2], [[[0, 1], [1, 1], [2, 1], [1, 0]], 2],
  [[[0, 1], [0, 2], [1, 0], [1, 1]], 1], [[[0, 0], [0, 1], [1, 1], [1, 2]], 1],
  [[[0, 0], [0, 1], [0, 2], [1, 0], [2, 0]], 1], [[[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], 1],
];
const COLORS = 7;
const STATE_KEY = 'pb-partida', BEST_KEY = 'pb-record';

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } },
};

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

function randomPiece() {
  const total = SHAPES.reduce((a, s) => a + s[1], 0);
  let r = Math.random() * total;
  for (const [cells, w] of SHAPES) { if ((r -= w) < 0) return { cells, color: Math.floor(Math.random() * COLORS) }; }
  return { cells: SHAPES[0][0], color: 0 };
}
const dims = (cells) => ({ rows: Math.max(...cells.map((c) => c[0])) + 1, cols: Math.max(...cells.map((c) => c[1])) + 1 });

export function initGame({ onSecret, canInstall, onInstall }) {
  let board, tray, score, best = store.get(BEST_KEY, 0), over = false;
  const saved = store.get(STATE_KEY, null);
  if (saved && Array.isArray(saved.board) && saved.board.length === N * N) ({ board, tray, score } = saved);
  else newGame(false);

  // ---------- DOM
  const root = el('div', 'pb'); root.setAttribute('role', 'application'); root.setAttribute('aria-label', 'Puzzle Bloques');
  const top = el('div', 'pb-top');
  const bestEl = el('div', 'pb-best');
  const scoreEl = el('button', 'pb-score'); scoreEl.type = 'button'; scoreEl.setAttribute('aria-label', 'Puntaje');
  const tools = el('div', 'pb-tools');
  const installBtn = el('button', 'pb-tool', '⬇'); installBtn.type = 'button'; installBtn.title = 'Instalar juego'; installBtn.setAttribute('aria-label', 'Instalar juego');
  installBtn.addEventListener('click', () => onInstall && onInstall());
  const restartBtn = el('button', 'pb-tool', '↻'); restartBtn.type = 'button'; restartBtn.title = 'Nueva partida'; restartBtn.setAttribute('aria-label', 'Nueva partida');
  restartBtn.addEventListener('click', () => { if (score === 0 || confirm('¿Empezar una partida nueva?')) { newGame(true); render(); } });
  tools.append(installBtn, restartBtn);
  top.append(bestEl, scoreEl, tools);
  const boardEl = el('div', 'pb-board');
  const cells = [];
  for (let i = 0; i < N * N; i++) { const c = el('div', 'pb-cell'); boardEl.append(c); cells.push(c); }
  const trayEl = el('div', 'pb-tray');
  const slots = [0, 1, 2].map(() => { const s = el('div', 'pb-slot'); trayEl.append(s); return s; });
  const overEl = el('div', 'pb-over hidden');
  const overCard = el('div', 'pb-over-card');
  const overScore = el('div', 'pb-over-score');
  const againBtn = el('button', 'pb-again', 'Jugar otra vez'); againBtn.type = 'button';
  againBtn.addEventListener('click', () => { newGame(true); render(); });
  overCard.append(el('div', 'pb-over-title', '¡Sin movimientos!'), overScore, againBtn);
  overEl.append(overCard);
  const popEl = el('div', 'pb-pop');
  root.append(top, boardEl, trayEl, overEl, popEl);

  // ---------- gesto secreto
  let taps = [];
  scoreEl.addEventListener('click', () => {
    const now = Date.now();
    taps = taps.filter((t) => now - t < 3000); taps.push(now);
    if (taps.length >= 5) { taps = []; onSecret && onSecret(); }
  });

  // ---------- lógica
  function newGame(save) {
    board = Array(N * N).fill(-1); tray = [randomPiece(), randomPiece(), randomPiece()]; score = 0; over = false;
    if (save) persist();
  }
  function persist() { store.set(STATE_KEY, { board, tray, score }); }
  function fits(piece, r, c) {
    return piece.cells.every(([dr, dc]) => { const rr = r + dr, cc = c + dc; return rr >= 0 && cc >= 0 && rr < N && cc < N && board[rr * N + cc] < 0; });
  }
  function anyFit(piece) { for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (fits(piece, r, c)) return true; return false; }
  function linesIf(piece, r, c) {
    const b = board.slice(); piece.cells.forEach(([dr, dc]) => { b[(r + dr) * N + c + dc] = piece.color; });
    const rows = [], cols = [];
    for (let i = 0; i < N; i++) {
      if ([...Array(N).keys()].every((j) => b[i * N + j] >= 0)) rows.push(i);
      if ([...Array(N).keys()].every((j) => b[j * N + i] >= 0)) cols.push(i);
    }
    return { rows, cols };
  }
  function place(idx, r, c) {
    const piece = tray[idx];
    const { rows, cols } = linesIf(piece, r, c);
    piece.cells.forEach(([dr, dc]) => { board[(r + dr) * N + c + dc] = piece.color; });
    tray[idx] = null;
    let gained = piece.cells.length;
    const lines = rows.length + cols.length;
    if (lines) {
      const clear = new Set();
      rows.forEach((i) => { for (let j = 0; j < N; j++) clear.add(i * N + j); });
      cols.forEach((i) => { for (let j = 0; j < N; j++) clear.add(j * N + i); });
      clear.forEach((k) => cells[k].classList.add('clr'));
      setTimeout(() => { clear.forEach((k) => { board[k] = -1; cells[k].classList.remove('clr'); }); render(); }, 260);
      gained += lines * 10 * lines; // combo
      pop(lines > 1 ? `¡Combo x${lines}! +${gained}` : `+${gained}`);
    }
    score += gained;
    if (score > best) { best = score; store.set(BEST_KEY, best); }
    if (tray.every((p) => !p)) tray = [randomPiece(), randomPiece(), randomPiece()];
    persist();
    render();
    // revisar fin de partida tras borrar líneas
    setTimeout(checkOver, lines ? 300 : 0);
  }
  function checkOver() {
    over = !tray.some((p) => p && anyFit(p));
    overEl.classList.toggle('hidden', !over);
    if (over) { overScore.textContent = `Puntos: ${score}  ·  Récord: ${best}`; store.set(STATE_KEY, null); }
  }
  function pop(text) {
    popEl.textContent = text; popEl.classList.remove('show'); void popEl.offsetWidth; popEl.classList.add('show');
  }

  // ---------- dibujo
  function pieceEl(piece, unit) {
    const { rows, cols } = dims(piece.cells);
    const p = el('div', 'pb-piece');
    p.style.width = cols * unit + 'px'; p.style.height = rows * unit + 'px';
    piece.cells.forEach(([r, c]) => {
      const b = el('div', 'pb-blk c' + piece.color);
      b.style.left = c * unit + 'px'; b.style.top = r * unit + 'px'; b.style.width = unit + 'px'; b.style.height = unit + 'px';
      p.append(b);
    });
    return p;
  }
  function render() {
    scoreEl.textContent = score;
    bestEl.textContent = '👑 ' + best;
    installBtn.classList.toggle('hidden', !(canInstall && canInstall()));
    board.forEach((v, i) => { cells[i].className = 'pb-cell' + (v >= 0 ? ' on c' + v : ''); });
    const unit = Math.min(26, Math.floor(trayEl.clientWidth / 3 / 5.4)) || 22;
    slots.forEach((s, i) => {
      s.replaceChildren();
      const p = tray[i];
      if (!p) return;
      const pe = pieceEl(p, unit);
      if (!anyFit(p)) pe.classList.add('nofit');
      pe.addEventListener('pointerdown', (e) => startDrag(e, i));
      s.append(pe);
    });
  }

  // ---------- arrastrar
  let drag = null;
  function startDrag(e, idx) {
    if (over) return;
    e.preventDefault();
    const piece = tray[idx];
    const pitch = cells[1].getBoundingClientRect().left - cells[0].getBoundingClientRect().left;
    const ghost = pieceEl(piece, pitch); ghost.classList.add('pb-ghost');
    document.body.append(ghost);
    slots[idx].firstChild?.classList.add('lifted');
    const lift = e.pointerType === 'touch' ? pitch * 2.2 : 0;
    drag = { idx, piece, ghost, pitch, lift, pos: null, w: ghost.offsetWidth, h: ghost.offsetHeight };
    moveDrag(e);
    window.addEventListener('pointermove', moveDrag);
    window.addEventListener('pointerup', endDrag, { once: true });
    window.addEventListener('pointercancel', endDrag, { once: true });
  }
  function clearPreview() { cells.forEach((c) => c.classList.remove('pv', 'pvl')); }
  function moveDrag(e) {
    if (!drag) return;
    const x = e.clientX - drag.w / 2, y = e.clientY - drag.h / 2 - drag.lift;
    drag.ghost.style.transform = `translate(${x}px, ${y}px)`;
    const o = cells[0].getBoundingClientRect(), gap = (drag.pitch - o.width) / 2;
    const c = Math.round((x - o.left + gap) / drag.pitch), r = Math.round((y - o.top + gap) / drag.pitch);
    clearPreview();
    drag.pos = null;
    if (fits(drag.piece, r, c)) {
      drag.pos = [r, c];
      drag.piece.cells.forEach(([dr, dc]) => cells[(r + dr) * N + c + dc].classList.add('pv'));
      const { rows, cols } = linesIf(drag.piece, r, c);
      rows.forEach((i) => { for (let j = 0; j < N; j++) cells[i * N + j].classList.add('pvl'); });
      cols.forEach((i) => { for (let j = 0; j < N; j++) cells[j * N + i].classList.add('pvl'); });
    }
  }
  function endDrag() {
    window.removeEventListener('pointermove', moveDrag);
    if (!drag) return;
    const { idx, pos, ghost } = drag; drag = null;
    ghost.remove(); clearPreview();
    if (pos) place(idx, pos[0], pos[1]); else render();
  }

  window.addEventListener('resize', () => { if (!root.classList.contains('hidden')) render(); });
  requestAnimationFrame(() => { render(); checkOver(); });

  return {
    el: root,
    get visible() { return !root.classList.contains('hidden'); },
    show() { root.classList.remove('hidden'); document.documentElement.classList.add('pb-on'); render(); },
    hide() { root.classList.add('hidden'); document.documentElement.classList.remove('pb-on'); },
    refresh: render,
  };
}
