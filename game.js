/* ============================================================
   ASHLEY CHESS · THE COMFORT WARS
   "Every Move. A Power Move."
   Two-player 3D chess — local (pass & play) or online (game code).
   Orange Army vs White Army. Traditional chess rules.
   ============================================================ */
'use strict';

/* ================= 1. CHESS ENGINE (pure, node-testable) ================= */
const O = 'o', W = 'w';
const FILES = 'abcdefgh';
const opp = c => (c === W ? O : W);
const alg = s => FILES[s.c] + (8 - s.r);

function initialBoard() {
  const b = Array.from({ length: 8 }, () => Array(8).fill(null));
  const back = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  for (let c = 0; c < 8; c++) {
    b[0][c] = { t: back[c], c: O, m: false };
    b[1][c] = { t: 'P', c: O, m: false };
    b[6][c] = { t: 'P', c: W, m: false };
    b[7][c] = { t: back[c], c: W, m: false };
  }
  return b;
}

const KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const ROOK_D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const BISH_D = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const KING_D = ROOK_D.concat(BISH_D);
const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

function pseudoMoves(board, r, c, ep) {
  const p = board[r][c];
  if (!p) return [];
  const out = [];
  const push = (rr, cc, fl) => out.push(Object.assign({ r: rr, c: cc }, fl || {}));
  const last = p.c === W ? 0 : 7, dir = p.c === W ? -1 : 1, start = p.c === W ? 6 : 1;

  if (p.t === 'P') {
    if (on(r + dir, c) && !board[r + dir][c]) {
      push(r + dir, c, r + dir === last ? { promo: 'Q' } : {});
      if (r === start && !board[r + 2 * dir][c]) push(r + 2 * dir, c, { dbl: true });
    }
    for (const dc of [-1, 1]) {
      const rr = r + dir, cc = c + dc;
      if (!on(rr, cc)) continue;
      const q = board[rr][cc];
      if (q && q.c !== p.c) push(rr, cc, rr === last ? { promo: 'Q' } : {});
      else if (!q && ep && ep.r === rr && ep.c === cc) push(rr, cc, { ep: true });
    }
  } else if (p.t === 'N') {
    for (const [dr, dc] of KN) {
      const rr = r + dr, cc = c + dc;
      if (on(rr, cc) && (!board[rr][cc] || board[rr][cc].c !== p.c)) push(rr, cc);
    }
  } else if (p.t === 'K') {
    for (const [dr, dc] of KING_D) {
      const rr = r + dr, cc = c + dc;
      if (on(rr, cc) && (!board[rr][cc] || board[rr][cc].c !== p.c)) push(rr, cc);
    }
  } else {
    const dirs = p.t === 'R' ? ROOK_D : p.t === 'B' ? BISH_D : KING_D;
    for (const [dr, dc] of dirs) {
      let rr = r + dr, cc = c + dc;
      while (on(rr, cc)) {
        const q = board[rr][cc];
        if (!q) push(rr, cc);
        else { if (q.c !== p.c) push(rr, cc); break; }
        rr += dr; cc += dc;
      }
    }
  }
  return out;
}

function attacked(board, r, c, by) {
  const pr = by === W ? r + 1 : r - 1;
  for (const dc of [-1, 1]) {
    if (on(pr, c + dc)) { const q = board[pr][c + dc]; if (q && q.c === by && q.t === 'P') return true; }
  }
  for (const [dr, dc] of KN) {
    const rr = r + dr, cc = c + dc;
    if (on(rr, cc)) { const q = board[rr][cc]; if (q && q.c === by && q.t === 'N') return true; }
  }
  for (const [dr, dc] of KING_D) {
    const rr = r + dr, cc = c + dc;
    if (on(rr, cc)) { const q = board[rr][cc]; if (q && q.c === by && q.t === 'K') return true; }
  }
  for (const [dr, dc] of ROOK_D) {
    let rr = r + dr, cc = c + dc;
    while (on(rr, cc)) {
      const q = board[rr][cc];
      if (q) { if (q.c === by && (q.t === 'R' || q.t === 'Q')) return true; break; }
      rr += dr; cc += dc;
    }
  }
  for (const [dr, dc] of BISH_D) {
    let rr = r + dr, cc = c + dc;
    while (on(rr, cc)) {
      const q = board[rr][cc];
      if (q) { if (q.c === by && (q.t === 'B' || q.t === 'Q')) return true; break; }
      rr += dr; cc += dc;
    }
  }
  return false;
}

function findKing(board, color) {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = board[r][c];
    if (p && p.t === 'K' && p.c === color) return { r, c };
  }
  return null;
}

function inCheck(board, color) {
  const k = findKing(board, color);
  return k ? attacked(board, k.r, k.c, opp(color)) : false;
}

function cloneBoard(b) { return b.map(row => row.map(p => (p ? { t: p.t, c: p.c, m: p.m } : null))); }

function applyMove(board, from, to, opt) {
  opt = opt || {};
  const p = board[from.r][from.c];
  let captured = null, epNew = null;
  const dbl = p.t === 'P' && Math.abs(to.r - from.r) === 2;
  if (dbl) epNew = { r: (from.r + to.r) / 2, c: to.c };
  if (p.t === 'P' && from.c !== to.c && !board[to.r][to.c]) {   // en passant
    captured = board[from.r][to.c];
    board[from.r][to.c] = null;
  } else if (board[to.r][to.c]) {
    captured = board[to.r][to.c];
  }
  board[to.r][to.c] = { t: opt.promo || p.t, c: p.c, m: true };
  board[from.r][from.c] = null;
  if (opt.castle) {
    const rf = opt.castle === 'k' ? 7 : 0, rt = opt.castle === 'k' ? 5 : 2;
    board[from.r][rt] = board[from.r][rf];
    board[from.r][rf] = null;
    if (board[from.r][rt]) board[from.r][rt].m = true;
  }
  return { captured, epNew };
}

function legalMoves(board, r, c, ep) {
  const p = board[r][c];
  if (!p) return [];
  let moves = pseudoMoves(board, r, c, ep);

  if (p.t === 'K' && !p.m && !inCheck(board, p.c)) {            // castling
    const r0 = p.c === W ? 7 : 0;
    if (r === r0 && c === 4) {
      const rk = board[r0][7], rq = board[r0][0];
      if (rk && rk.t === 'R' && rk.c === p.c && !rk.m &&
          !board[r0][5] && !board[r0][6] &&
          !attacked(board, r0, 4, opp(p.c)) && !attacked(board, r0, 5, opp(p.c)) && !attacked(board, r0, 6, opp(p.c)))
        moves.push({ r: r0, c: 6, castle: 'k' });
      if (rq && rq.t === 'R' && rq.c === p.c && !rq.m &&
          !board[r0][1] && !board[r0][2] && !board[r0][3] &&
          !attacked(board, r0, 4, opp(p.c)) && !attacked(board, r0, 3, opp(p.c)) && !attacked(board, r0, 2, opp(p.c)))
        moves.push({ r: r0, c: 2, castle: 'q' });
    }
  }

  const legal = [];
  for (const mv of moves) {
    const b2 = cloneBoard(board);
    applyMove(b2, { r, c }, { r: mv.r, c: mv.c }, { promo: mv.promo, castle: mv.castle });
    if (!inCheck(b2, p.c)) legal.push(mv);
  }
  return legal;
}

function hasAnyLegal(board, color, ep) {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = board[r][c];
    if (p && p.c === color && legalMoves(board, r, c, ep).length) return true;
  }
  return false;
}

function insufficient(board) {
  const rest = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = board[r][c];
    if (p && p.t !== 'K') rest.push(p.t);
  }
  return rest.length === 0 || (rest.length === 1 && (rest[0] === 'N' || rest[0] === 'B'));
}

function gameStatus(board, turn, ep) {
  const check = inCheck(board, turn);
  if (!hasAnyLegal(board, turn, ep)) {
    if (check) return { over: true, check: true, how: 'checkmate', winner: opp(turn) };
    return { over: true, check: false, how: 'stalemate', winner: null };
  }
  if (insufficient(board)) return { over: true, check: false, how: 'material', winner: null };
  return { over: false, check };
}

function perft(board, depth, turn, ep) {
  if (depth === 0) return 1;
  let n = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = board[r][c];
    if (!p || p.c !== turn) continue;
    for (const mv of legalMoves(board, r, c, ep)) {
      const b2 = cloneBoard(board);
      const res = applyMove(b2, { r, c }, { r: mv.r, c: mv.c }, { promo: mv.promo, castle: mv.castle });
      n += perft(b2, depth - 1, opp(turn), res.epNew);
    }
  }
  return n;
}

function sanFor(board, from, to, mv) {
  const p = board[from.r][from.c];
  if (p.t === 'K' && mv.castle) return mv.castle === 'k' ? 'O-O' : 'O-O-O';
  const isCap = !!board[to.r][to.c] || (p.t === 'P' && from.c !== to.c);
  let s;
  if (p.t === 'P') s = (isCap ? FILES[from.c] + 'x' : '') + alg(to) + (mv.promo ? '=' + mv.promo : '');
  else s = p.t + (isCap ? 'x' : '') + alg(to);
  return s;
}

/* ================= 2. ENGINE SELF-TESTS (run: node game.js) ================= */
function runNodeTests() {
  const A = (cond, msg) => { if (!cond) { console.error('FAIL: ' + msg); process.exitCode = 1; } };
  const t0 = Date.now();

  let b = initialBoard();
  let n = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++)
    if (b[r][c] && b[r][c].c === W) n += legalMoves(b, r, c).length;
  A(n === 20, 'start position should give White 20 moves, got ' + n);
  A(perft(b, 1, W) === 20, 'perft(1) ' + perft(b, 1, W));
  A(perft(b, 2, W) === 400, 'perft(2) ' + perft(b, 2, W));
  A(perft(b, 3, W) === 8902, 'perft(3) ' + perft(b, 3, W));
  console.log('perft(4) = ' + perft(b, 4, W) + ' (expect 197281)');

  b = initialBoard();                                            // fool's mate: 1.f3 e5 2.g4 Qh4#
  applyMove(b, { r: 6, c: 5 }, { r: 5, c: 5 });                  // f3
  applyMove(b, { r: 1, c: 4 }, { r: 3, c: 4 });                  // e5
  applyMove(b, { r: 6, c: 6 }, { r: 4, c: 6 });                  // g4
  applyMove(b, { r: 0, c: 3 }, { r: 4, c: 7 });                  // Qh4#
  let st = gameStatus(b, W);
  A(st.over && st.how === 'checkmate' && st.winner === O, "fool's mate not detected: " + JSON.stringify(st));

  b = initialBoard();                                            // castling kingside
  b[7][5] = null; b[7][6] = null;
  let mv = legalMoves(b, 7, 4).find(m => m.r === 7 && m.c === 6 && m.castle === 'k');
  A(!!mv, 'castling kingside should be legal');
  b[6][6] = { t: 'B', c: O, m: false };                          // bishop on g2 attacks f1 -> illegal
  mv = legalMoves(b, 7, 4).find(m => m.r === 7 && m.c === 6);
  A(!mv, 'castling through attacked square must be illegal');

  b = Array.from({ length: 8 }, () => Array(8).fill(null));      // en passant
  b[3][4] = { t: 'P', c: W, m: true };                           // white pawn e5
  b[3][3] = { t: 'P', c: O, m: true };                           // black pawn just played d7-d5
  b[0][4] = { t: 'K', c: O, m: false }; b[7][4] = { t: 'K', c: W, m: false };
  mv = legalMoves(b, 3, 4, { r: 2, c: 3 }).find(m => m.r === 2 && m.c === 3);
  A(!!mv, 'en passant should be available');
  applyMove(b, { r: 3, c: 4 }, { r: 2, c: 3 });
  A(!b[3][3], 'en passant must remove the passed pawn');
  A(b[2][3] && b[2][3].t === 'P' && b[2][3].c === W, 'pawn should land on d6');

  b = Array.from({ length: 8 }, () => Array(8).fill(null));      // promotion
  b[1][0] = { t: 'P', c: W, m: true };
  b[0][4] = { t: 'K', c: O, m: false }; b[7][4] = { t: 'K', c: W, m: false };
  applyMove(b, { r: 1, c: 0 }, { r: 0, c: 0 }, { promo: 'Q' });
  A(b[0][0] && b[0][0].t === 'Q', 'promotion should create a queen');

  b = Array.from({ length: 8 }, () => Array(8).fill(null));      // stalemate
  b[0][0] = { t: 'K', c: O, m: false };
  b[2][1] = { t: 'K', c: W, m: false };
  b[1][2] = { t: 'Q', c: W, m: false };
  st = gameStatus(b, O);
  A(st.over && st.how === 'stalemate', 'stalemate position not detected: ' + JSON.stringify(st));

  b = Array.from({ length: 8 }, () => Array(8).fill(null));      // bare kings -> draw
  b[0][0] = { t: 'K', c: O, m: false };
  b[7][7] = { t: 'K', c: W, m: false };
  st = gameStatus(b, W);
  A(st.over && st.how === 'material', 'bare kings should be a draw');

  console.log((process.exitCode ? 'ENGINE TESTS FAILED' : 'All engine tests passed ✔') + ' in ' + (Date.now() - t0) + ' ms');
}

/* ================= 3. BROWSER GAME ================= */
if (typeof window === 'undefined') {
  runNodeTests();
} else {
(function boot() {
  const $ = id => document.getElementById(id);
  window.onerror = (msg, src, line, col, err) => {
    const el = $('errOverlay');
    el.style.display = 'block';
    let t = '⚠ ' + msg;
    if (src) t += ' @ ' + String(src).split('/').pop() + ':' + line + ':' + col;
    if (err && err.stack) t += '\n' + err.stack.split('\n').slice(0, 3).join('\n');
    el.textContent = t;
  };

  if (typeof THREE === 'undefined') { window.onerror('3D library failed to load (three.min.js missing)'); return; }

  /* ---------- constants ---------- */
  const DEMO = location.hash.indexOf('demo') >= 0;
  const SPEED = DEMO ? 3.2 : 1;                    // demo mode runs animations faster
  const sqX = c => (c - 3.5), sqZ = r => (r - 3.5);
  const GLYPH = { P: '♟', N: '♞', B: '♝', R: '♜', Q: '♛', K: '♚' };

  const C = h => new THREE.Color(h).convertSRGBToLinear();
  const std = (h, rough, metal) => new THREE.MeshStandardMaterial({ color: C(h), roughness: rough, metalness: metal || 0 });
  const glowMat = (h, i) => new THREE.MeshStandardMaterial({ color: C(h), emissive: C(h), emissiveIntensity: i || 1, roughness: .5 });

  /* ---------- renderer / scene ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .92;
  $('stage').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const bgA = C('#191420'), bgB = C('#0a0914'), bgNow = C('#191420');
  scene.background = bgNow;
  scene.fog = new THREE.Fog(bgNow, 18, 52);

  const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, .1, 120);
  const cam = { r: 12.8, phi: 1.03, theta: 0, rt: 12.8, pt: 1.03, tt: 0 };

  /* ---------- lights ---------- */
  const hemi = new THREE.HemisphereLight(C('#ffffff'), C('#1a1a24'), .5);
  const key = new THREE.DirectionalLight(C('#ffffff'), 1.0);
  key.position.set(6, 12, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -7; key.shadow.camera.right = 7;
  key.shadow.camera.top = 7; key.shadow.camera.bottom = -7;
  key.shadow.camera.near = 2; key.shadow.camera.far = 32;
  key.shadow.bias = -0.0004;
  const rimL = new THREE.DirectionalLight(C('#ff8a3c'), .35);
  rimL.position.set(-9, 6, -8);
  const spot = new THREE.SpotLight(C('#ffffff'), .5, 30, .65, .55);
  spot.position.set(0, 10, 0); spot.target.position.set(0, 0, 0);
  scene.add(hemi, key, rimL, spot, spot.target);

  const mateSpot = new THREE.SpotLight(C('#ffb35c'), 0, 26, .38, .5);
  mateSpot.position.set(0, 8.5, 2);
  scene.add(mateSpot, mateSpot.target);

  const lightLive = { hemi: .55, key: 1.05, lamp: .4, glow: .55, spot: .5 };
  const lightTarget = Object.assign({}, lightLive);

  /* ---------- texture & geometry factory (canvas-generated, no downloads) ---------- */
  function canvasTex(w, h, draw) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    draw(cv.getContext('2d'));
    const t = new THREE.CanvasTexture(cv);
    t.anisotropy = 4;
    t.encoding = THREE.sRGBEncoding;
    return t;
  }
  function noiseOn(ctx, w, h, alpha, n) {
    for (let i = 0; i < n; i++) {
      const v = (Math.random() * 255) | 0;
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + alpha + ')';
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    }
  }
  function woodTex(base, dark, size) {
    return canvasTex(size, size, ctx => {
      ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 2) {
        const t = Math.sin(y * .16 + Math.sin(y * .043) * 3.2) * .5 + .5;
        ctx.strokeStyle = 'rgba(' + (Math.random() * 30 | 0) + ',' + (Math.random() * 20 | 0) + ',0,' + (.05 + t * .12) + ')';
        ctx.beginPath();
        ctx.moveTo(0, y + Math.sin(y * .3) * 1.4);
        ctx.bezierCurveTo(size * .3, y + Math.sin(y * .17) * 5, size * .7, y - Math.sin(y * .17) * 5, size, y);
        ctx.stroke();
      }
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = 'rgba(255,240,210,.045)';
        ctx.fillRect(0, Math.random() * size, size, 3 + Math.random() * 6);
      }
      noiseOn(ctx, size, size, .05, size * 7);
    });
  }
  function marbleTex(size) {
    return canvasTex(size, size, ctx => {
      ctx.fillStyle = '#e9dfca'; ctx.fillRect(0, 0, size, size);
      noiseOn(ctx, size, size, .04, size * 9);
      ctx.strokeStyle = 'rgba(125,112,92,.4)';
      for (let i = 0; i < 8; i++) {
        ctx.lineWidth = .5 + Math.random() * 1.3;
        ctx.beginPath();
        let x = Math.random() * size, y = Math.random() * size;
        ctx.moveTo(x, y);
        for (let s = 0; s < 5; s++) { x += (Math.random() - .5) * size * .55; y += (Math.random() - .5) * size * .55; ctx.lineTo(x, y); }
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      for (let i = 0; i < 60; i++) ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    });
  }
  function fabricTex(size) {
    return canvasTex(size, size, ctx => {
      ctx.fillStyle = '#8d8d8d'; ctx.fillRect(0, 0, size, size);
      const g = size / 64;
      for (let x = 0; x < size; x += g) for (let y = 0; y < size; y += g) {
        const v = 134 + (((x / g + y / g) % 2) ? 5 : -5) + Math.random() * 10;
        ctx.fillStyle = 'rgb(' + (v | 0) + ',' + (v | 0) + ',' + (v | 0) + ')';
        ctx.fillRect(x, y, g - 1, g - 1);
      }
      noiseOn(ctx, size, size, .05, size * 6);
    });
  }
  function metalTex(size) {
    return canvasTex(size, size, ctx => {
      ctx.fillStyle = '#9a9a9a'; ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y++) {
        const v = 146 + Math.sin(y * 1.7) * 14 + Math.random() * 24;
        ctx.fillStyle = 'rgba(' + (v | 0) + ',' + (v | 0) + ',' + (v | 0) + ',.5)';
        ctx.fillRect(0, y, size, 1);
      }
    });
  }
  function corrTex(size) {
    return canvasTex(size, size, ctx => {
      ctx.fillStyle = '#8f8f8f'; ctx.fillRect(0, 0, size, size);
      for (let x = 0; x < size; x += 16) {
        const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
        grad.addColorStop(0, 'rgba(255,255,255,.3)');
        grad.addColorStop(.5, 'rgba(0,0,0,.24)');
        grad.addColorStop(1, 'rgba(255,255,255,.3)');
        ctx.fillStyle = grad; ctx.fillRect(x, 0, 16, size);
      }
      noiseOn(ctx, size, size, .05, size * 5);
    });
  }
  function blobTex() {
    return canvasTex(128, 128, ctx => {
      const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
      g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    });
  }
  const marbleLight = marbleTex(256), woodDark = woodTex('#2e2114', '#1f150b', 256);
  const woodFurn = woodTex('#6b4a2e', '#4e331c', 256);
  const woodRim = woodTex('#150d06', '#0b0703', 256), fabric = fabricTex(256);
  const brushed = metalTex(128), corr = corrTex(256), blobT = blobTex();
  function roundedBoxGeo(w, h, d, r) {
    r = Math.max(.005, Math.min(r, w / 2 - .002, h / 2 - .002, d / 2 - .002));
    const sw = w - 2 * r, sh = h - 2 * r, x = -sw / 2, y = -sh / 2;
    const shape = new THREE.Shape();
    shape.moveTo(x + r, y);
    shape.lineTo(x + sw - r, y); shape.quadraticCurveTo(x + sw, y, x + sw, y + r);
    shape.lineTo(x + sw, y + sh - r); shape.quadraticCurveTo(x + sw, y + sh, x + sw - r, y + sh);
    shape.lineTo(x + r, y + sh); shape.quadraticCurveTo(x, y + sh, x, y + sh - r);
    shape.lineTo(x, y + r); shape.quadraticCurveTo(x, y, x + r, y);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 5 });
    geo.center();
    return geo;
  }
  function roundedBox(w, h, d, r, mat, x, y, z, rx) {
    const m = new THREE.Mesh(roundedBoxGeo(w, h, d, r), mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx) m.rotation.x = rx;
    m.castShadow = true;
    return m;
  }

  /* ---------- environment reflections & sky ---------- */
  const bgGradTex = canvasTex(16, 256, ctx => {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#f7ecd8'); g.addColorStop(.42, '#6d6478');
    g.addColorStop(.72, '#221e2b'); g.addColorStop(1, '#0b0a12');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 16, 256);
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(64, 24, 16),
    new THREE.MeshBasicMaterial({ map: bgGradTex, side: THREE.BackSide })));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 12),
    new THREE.MeshBasicMaterial({ map: bgGradTex, side: THREE.BackSide })));
  const winGeo = new THREE.PlaneGeometry(7, 3.4);
  const winA = new THREE.Mesh(winGeo, new THREE.MeshBasicMaterial({ color: C('#fff2dd') }));
  winA.position.set(-5.5, 4.5, -2); winA.lookAt(0, 0, 0); envScene.add(winA);
  const winB = new THREE.Mesh(winGeo, new THREE.MeshBasicMaterial({ color: C('#fff2dd') }));
  winB.position.set(5.5, 4.5, 2); winB.lookAt(0, 0, 0); envScene.add(winB);
  scene.environment = pmrem.fromScene(envScene, .04).texture;
  pmrem.dispose();

  /* ---------- board ---------- */
  const boardGroup = new THREE.Group(), sqGroup = new THREE.Group(), markGroup = new THREE.Group();
  scene.add(boardGroup, sqGroup, markGroup);
  const sqMeshes = [];
  const lightSq = new THREE.MeshStandardMaterial({ map: marbleLight, color: C('#fffdf2'), roughness: .2, metalness: .05, envMapIntensity: .7 });
  const darkSq = new THREE.MeshStandardMaterial({ map: woodDark, roughness: .42, metalness: .06, envMapIntensity: .5 });
  for (let r = 0; r < 8; r++) {
    sqMeshes.push([]);
    for (let c = 0; c < 8; c++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(.97, .12, .97), (r + c) % 2 ? darkSq : lightSq);
      m.position.set(sqX(c), -.06, sqZ(r));
      m.receiveShadow = true;
      m.userData.sq = { r, c };
      sqMeshes[r].push(m);
      sqGroup.add(m);
    }
  }
  const rim = new THREE.Mesh(new THREE.BoxGeometry(9.1, .34, 9.1),
    new THREE.MeshStandardMaterial({ map: woodRim, roughness: .5, metalness: .1 }));
  rim.position.y = -.29; rim.receiveShadow = true;
  const platform = new THREE.Mesh(new THREE.BoxGeometry(11.4, .5, 11.4), std('#0e1013', .5, .1));
  platform.position.y = -.71; platform.receiveShadow = true;
  const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 10.6),
    new THREE.MeshBasicMaterial({ color: C('#f8860b'), transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false }));
  glowPlane.rotation.x = -Math.PI / 2; glowPlane.position.y = -.455;
  boardGroup.add(rim, platform, glowPlane);

  /* textures & rounded-geometry helpers are defined in the boot prologue below */
  const ashTex = canvasTex(1024, 160, ctx => {
    ctx.font = '800 92px Inter, Segoe UI, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(243,233,215,.85)';
    ctx.fillText('A S H L E Y', 512, 84);
  });
  const ashleySign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, .52),
    new THREE.MeshBasicMaterial({ map: ashTex, transparent: true, opacity: .9 }));
  ashleySign.position.set(0, -.22, 4.561);
  boardGroup.add(ashleySign);

  const soldTex = canvasTex(512, 256, ctx => {
    ctx.strokeStyle = '#f8860b'; ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, 484, 228);
    ctx.font = '900 120px Inter, Segoe UI, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = '#f8860b'; ctx.shadowBlur = 45;
    ctx.fillStyle = '#f8860b';
    ctx.fillText('SOLD!', 256, 128);
  });
  const soldSign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7),
    new THREE.MeshBasicMaterial({ map: soldTex, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  soldSign.position.set(0, 7, 0);
  soldSign.visible = false;
  scene.add(soldSign);

  const tagTex = canvasTex(1024, 56, ctx => {
    ctx.font = '700 34px Inter, Segoe UI, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(248,134,11,.95)';
    ctx.fillText('EVERY MOVE. A POWER MOVE.', 512, 28);
  });
  const tagSign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, .23),
    new THREE.MeshBasicMaterial({ map: tagTex, transparent: true, opacity: .95 }));
  tagSign.position.set(0, -.71, 5.702);
  boardGroup.add(tagSign);

  function labelSprite(txt) {
    const t = canvasTex(128, 128, ctx => {
      ctx.font = '700 84px Inter, Segoe UI, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#cdd2da';
      ctx.fillText(txt, 64, 68);
    });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, opacity: .85, depthWrite: false }));
    s.scale.set(.58, .58, 1);
    return s;
  }
  for (let c = 0; c < 8; c++) for (const zz of [-4.32, 4.32]) {
    const s = labelSprite(FILES[c]); s.position.set(sqX(c), -.1, zz); scene.add(s);
  }
  for (let r = 0; r < 8; r++) for (const xx of [-4.32, 4.32]) {
    const s = labelSprite(String(8 - r)); s.position.set(xx, -.1, sqZ(r)); scene.add(s);
  }

  /* ---------- showroom environment ---------- */
  const env = new THREE.Group(); scene.add(env);
  const floorTex = woodTex('#191008', '#0e0904', 256);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(9, 9);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(64, 64),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: .3, metalness: .14, envMapIntensity: .55 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.96; floor.receiveShadow = true;
  env.add(floor);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(8.3, 48),
    new THREE.MeshStandardMaterial({ map: fabric, color: C('#2c2431'), roughness: .95 }));
  rug.rotation.x = -Math.PI / 2; rug.position.y = -.952; rug.receiveShadow = true;
  env.add(rug);
  const rugRing = new THREE.Mesh(new THREE.RingGeometry(8, 8.24, 48),
    new THREE.MeshStandardMaterial({ color: C('#d9a441'), metalness: .85, roughness: .3 }));
  rugRing.rotation.x = -Math.PI / 2; rugRing.position.y = -.948;
  env.add(rugRing);

  const fab = (hex, rough) => new THREE.MeshStandardMaterial({ map: fabric, color: C(hex), roughness: rough || .85 });
  const matWoodLeg = std('#5b4230', .5, .08);
  const matGold = new THREE.MeshStandardMaterial({ color: C('#d9a441'), metalness: .9, roughness: .22 });
  function sofa(mMat, aMat, pillowMat) {
    const g = new THREE.Group();
    const add = (geo, mat, x, y, z, rx) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (rx) m.rotation.x = rx;
      m.castShadow = true; m.receiveShadow = true; g.add(m);
    };
    add(roundedBoxGeo(3, .5, 1.35, .12), mMat, 0, .33, 0);
    add(roundedBoxGeo(3, .8, .32, .12), mMat, 0, .87, -.52);
    add(roundedBoxGeo(.34, .68, 1.35, .1), aMat, -1.33, .56, 0);
    add(roundedBoxGeo(.34, .68, 1.35, .1), aMat, 1.33, .56, 0);
    for (let i = 0; i < 3; i++) add(roundedBoxGeo(.8, .18, .98, .07), mMat, -.93 + i * .93, .64, .12);
    add(roundedBoxGeo(.46, .46, .17, .12), pillowMat, -.85, .8, .08, -.5);
    add(roundedBoxGeo(.46, .46, .17, .12), pillowMat, .88, .8, .06, -.55);
    for (const [lx, lz] of [[-1.35, .48], [1.35, .48], [-1.35, -.5], [1.35, -.5]])
      add(new THREE.CylinderGeometry(.045, .075, .18, 10), matWoodLeg, lx, .09, lz);
    return g;
  }
  const matOrange = fab('#b34a15', .8), matCream = fab('#e6dcc6', .88), matChar = fab('#3a3f47', .85);
  const matPillowA = fab('#d9a441', .8), matPillowB = fab('#7e2a1c', .8);
  const sofaSpec = [[-10.5, -3, .6], [10.5, -4, -.5], [-11, 6, 2.6], [11, 7, 1.2], [-2, -11, .1], [4, -11.5, -.4]];
  const sofaMats = [matOrange, matChar, matCream, matOrange, matChar, matCream];
  sofaSpec.forEach((p, i) => {
    const s = sofa(sofaMats[i], matChar, i % 2 ? matPillowA : matPillowB);
    s.position.set(p[0], -.96, p[1]); s.rotation.y = p[2] + Math.PI;
    env.add(s);
  });

  const lampLights = [];
  function lamp(x, z) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.3, .36, .07, 20), std('#8a8f98', .4, .7));
    base.position.y = .03;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, 2.6, 10), std('#8a8f98', .35, .8));
    pole.position.y = 1.35;
    const shade = new THREE.Mesh(new THREE.ConeGeometry(.62, .6, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: C('#f3e6c8'), roughness: .8, side: THREE.DoubleSide }));
    shade.position.y = 2.85;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 10), glowMat('#ffd9a0', 2));
    bulb.position.y = 2.68;
    const pl = new THREE.PointLight(C('#ffcf9c'), 0, 10, 2);
    pl.position.y = 2.55;
    g.add(base, pole, shade, bulb, pl);
    g.position.set(x, -.96, z);
    lampLights.push(pl);
    env.add(g);
  }
  lamp(-6.8, -6.4); lamp(6.8, -6.4); lamp(-7.4, 7.2); lamp(7.4, 7.2);

  const chan = new THREE.Mesh(new THREE.TorusGeometry(2.2, .09, 10, 40), std('#d9a441', .35, .85));
  chan.rotation.x = Math.PI / 2; chan.position.y = 6.4;
  const chanL = new THREE.PointLight(C('#ffdfb0'), .5, 20, 2);
  chanL.position.y = 5.9;
  env.add(chan, chanL);
  for (let i = 0; i < 8; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(.06, 8, 8), glowMat('#ffe6b8', 2.2));
    const a = i / 8 * Math.PI * 2;
    b.position.set(Math.cos(a) * 2.2, 6.28, Math.sin(a) * 2.2);
    env.add(b);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.1), matGold);
    gem.position.set(Math.cos(a) * 2.2, 6.02, Math.sin(a) * 2.2);
    gem.rotation.y = a;
    env.add(gem);
  }

  const matFrame = new THREE.MeshStandardMaterial({ map: woodRim, roughness: .55 });
  function posterTex(i) {
    return canvasTex(256, 288, ctx => {
      const warm = i % 2 === 0;
      const g = ctx.createLinearGradient(0, 0, 0, 288);
      g.addColorStop(0, warm ? '#f2e7d4' : '#242b36');
      g.addColorStop(1, warm ? '#d9c9ab' : '#161b24');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 288);
      ctx.fillStyle = warm ? '#ea580c' : '#e8ddc8';
      ctx.beginPath(); ctx.roundRect(48, 118, 160, 72, 16); ctx.fill();
      ctx.beginPath(); ctx.roundRect(48, 90, 160, 44, 14); ctx.fill();
      ctx.beginPath(); ctx.roundRect(28, 106, 38, 90, 12); ctx.fill();
      ctx.beginPath(); ctx.roundRect(190, 106, 38, 90, 12); ctx.fill();
      ctx.fillRect(64, 190, 12, 16); ctx.fillRect(180, 190, 12, 16);
      ctx.fillStyle = warm ? '#1f2937' : '#f8860b';
      ctx.font = '700 22px Inter, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('A S H L E Y', 128, 246);
      ctx.font = '600 11px Inter, Segoe UI, sans-serif';
      ctx.fillText(['THE GRAND SHOWROOM', 'COMFORT, CRAFTED', 'THE COMFORT WARS', 'DESIGN YOUR HOME'][i], 128, 266);
    });
  }
  for (let i = 0; i < 4; i++) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.5, 4.1, .16), matFrame);
    frame.position.set(-9 + i * 6, 1.05, -15.5);
    frame.castShadow = true;
    env.add(frame);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 3.7),
      new THREE.MeshStandardMaterial({ map: (i === 1 || i === 2) ? valuesTex(i - 1) : posterTex(i), roughness: .6 }));
    art.position.set(-9 + i * 6, 1.05, -15.405);
    env.add(art);
  }

  function valuesTex(i) {
    return canvasTex(512, 612, ctx => {
      const g = ctx.createLinearGradient(0, 0, 0, 612);
      g.addColorStop(0, '#f7eddc'); g.addColorStop(1, '#e3d3b4');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 612);
      ctx.fillStyle = '#ea580c'; ctx.fillRect(0, 0, 512, 8);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1f2937';
      ctx.font = '800 40px Inter, Segoe UI, sans-serif';
      ctx.fillText(i === 0 ? 'CORE VALUES' : 'GROWTH VALUES', 256, 62);
      ctx.fillStyle = '#ea580c'; ctx.fillRect(196, 82, 120, 4);
      ctx.textAlign = 'left';
      const items = i === 0 ? [
        ['Honesty & Integrity', 'Be forthright.'],
        ['Passion, Drive & Discipline', 'Give everything you have to your job.'],
        ['Dirty Fingernail', 'You get what you inspect, not what you expect.'],
        ['Continuous Improvement', 'Know the business.'],
        ['Growth Focused', 'Always dominate and be in a #1 position in the furniture industry.']
      ] : [
        ['A Culture of Leadership', 'Lead at every level in the organization.'],
        ['Customer Centric', 'Deliver on what is promised to the customer.'],
        ['Boundaryless', 'Work for the greater good of the organization.']
      ];
      let y = 132;
      for (const [name, desc] of items) {
        ctx.fillStyle = '#b3450b';
        ctx.font = '700 26px Inter, Segoe UI, sans-serif';
        ctx.fillText(name, 40, y);
        y += 30;
        ctx.fillStyle = '#3a4150';
        ctx.font = '400 21px Inter, Segoe UI, sans-serif';
        let line = '';
        for (const w of desc.split(' ')) {
          const t = line ? line + ' ' + w : w;
          if (ctx.measureText(t).width > 430) { ctx.fillText(line, 40, y); y += 25; line = w; } else line = t;
        }
        if (line) { ctx.fillText(line, 40, y); y += 25; }
        y += 18;
      }
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1f2937';
      ctx.font = '800 26px Inter, Segoe UI, sans-serif';
      ctx.fillText('A S H L E Y', 256, 584);
    });
  }
  function bannerTex(kind) {
    return canvasTex(512, 1024, ctx => {
      ctx.textAlign = 'center';
      if (kind === 'brand') {
        ctx.fillStyle = '#14161c'; ctx.fillRect(0, 0, 512, 1024);
        ctx.fillStyle = '#ea580c'; ctx.fillRect(0, 0, 512, 14);
        ctx.fillStyle = '#f3e9d7';
        ctx.font = '800 64px Inter, Segoe UI, sans-serif';
        ctx.fillText('A S H L E Y', 256, 300);
        ctx.fillStyle = '#f8860b';
        ctx.font = '800 46px Inter, Segoe UI, sans-serif';
        ctx.fillText('EVERY MOVE.', 256, 470);
        ctx.fillText('A POWER MOVE.', 256, 530);
        ctx.fillStyle = '#9ca3af';
        ctx.font = '600 26px Inter, Segoe UI, sans-serif';
        ctx.fillText('THE COMFORT WARS', 256, 600);
        ctx.fillStyle = '#ea580c'; ctx.fillRect(156, 660, 200, 4);
        return;
      }
      ctx.fillStyle = '#f7eddc'; ctx.fillRect(0, 0, 512, 1024);
      ctx.fillStyle = '#ea580c'; ctx.fillRect(0, 0, 512, 110);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 42px Inter, Segoe UI, sans-serif';
      ctx.fillText(kind === 'core' ? 'CORE VALUES' : 'GROWTH VALUES', 256, 70);
      ctx.fillStyle = '#ea580c'; ctx.fillRect(0, 110, 512, 8);
      ctx.fillStyle = '#2b3240';
      const names = kind === 'core'
        ? ['Honesty & Integrity', 'Passion, Drive & Discipline', 'Dirty Fingernail', 'Continuous Improvement', 'Growth Focused']
        : ['A Culture of Leadership', 'Customer Centric', 'Boundaryless'];
      let y = 216;
      for (const n of names) {
        ctx.font = '700 34px Inter, Segoe UI, sans-serif';
        let line = '';
        for (const w of n.split(' ')) {
          const t = line ? line + ' ' + w : w;
          if (ctx.measureText(t).width > 440) { ctx.fillText(line, 256, y); y += 44; line = w; } else line = t;
        }
        if (line) { ctx.fillText(line, 256, y); y += 44; }
        y += 26;
      }
      ctx.fillStyle = '#9ca3af';
      ctx.font = '600 24px Inter, Segoe UI, sans-serif';
      ctx.fillText('A S H L E Y   F U R N I T U R E', 256, 962);
    });
  }
  function rollBanner(tex, x, z) {
    const g = new THREE.Group();
    const foot = new THREE.Mesh(new THREE.BoxGeometry(.7, .06, .5), std('#2a2d33', .4, .5));
    foot.position.y = .03;
    foot.castShadow = true;
    g.add(foot);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 2.6, 10), std('#8a8f98', .35, .8));
    pole.position.y = 1.3;
    pole.castShadow = true;
    g.add(pole);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 2.1),
      new THREE.MeshStandardMaterial({ map: tex, roughness: .75, side: THREE.DoubleSide }));
    banner.position.set(0, 1.5, .12);
    banner.castShadow = true;
    g.add(banner);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1.1, 8), std('#8a8f98', .35, .8));
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 2.55, .12);
    g.add(bar);
    g.position.set(x, -.96, z);
    g.lookAt(0, -.96, 0);
    env.add(g);
  }
  rollBanner(bannerTex('core'), -4.9, -7.6);
  rollBanner(bannerTex('growth'), 4.9, -7.6);
  rollBanner(bannerTex('brand'), 0, -8.6);

  /* values placards standing on the board rim, one pair facing each player */
  function rimPlacard(kind, x, z, faceOut) {
    const outer = new THREE.Group();
    const inner = new THREE.Group();
    inner.rotation.x = -.22;
    const back = new THREE.Mesh(new THREE.BoxGeometry(.78, 1.42, .035), matFrame);
    back.position.set(0, .69, -.02);
    back.castShadow = true;
    inner.add(back);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(.72, 1.36),
      new THREE.MeshStandardMaterial({ map: bannerTex(kind), roughness: .7 }));
    panel.position.set(0, .69, .002);
    inner.add(panel);
    for (const fx of [-.28, .28]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .06, 8), std('#2a2d33', .4, .5));
      foot.position.set(fx, .03, 0);
      inner.add(foot);
    }
    outer.add(inner);
    outer.position.set(x, -.12, z);
    if (faceOut) outer.rotation.y = Math.PI;
    boardGroup.add(outer);
  }
  rimPlacard('core', -4.2, 4.24, false);
  rimPlacard('growth', 4.2, 4.24, false);
  rimPlacard('growth', -4.2, -4.24, true);
  rimPlacard('core', 4.2, -4.24, true);

  /* dust */
  const dustN = 240, dustPos = new Float32Array(dustN * 3), dustSeed = [];
  for (let i = 0; i < dustN; i++) {
    dustPos[i * 3] = (Math.random() - .5) * 22;
    dustPos[i * 3 + 1] = Math.random() * 6;
    dustPos[i * 3 + 2] = (Math.random() - .5) * 22;
    dustSeed.push(Math.random() * 10);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: C('#ffd9a0'), size: .05, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  scene.add(dust);

  /* ---------- piece builders ---------- */
  const pieceGroup = new THREE.Group(); scene.add(pieceGroup);
  const SHARED = {
    red: new THREE.MeshStandardMaterial({ map: fabric, color: C('#c0392b'), roughness: .72 }),
    skin: std('#e6c39a', .6, 0), dark: std('#111418', .35, .2),
    rubber: std('#17181a', .92, 0),
    glass: new THREE.MeshPhysicalMaterial({ color: C('#cfd8e6'), transparent: true, opacity: .5, roughness: .08, metalness: .1, envMapIntensity: 1.3 }),
    glowO: glowMat('#ff9d3c', 1.6), glowC: glowMat('#ffe9c4', 1.6), white: std('#f5f0e4', .5, .05)
  };
  function teamMats(team) {
    return team === O ? {   // ASHLEY HERITAGE — traditional wood, leather, bronze
      era: O,
      main: new THREE.MeshStandardMaterial({ map: fabric, color: C('#7a4a28'), roughness: .42, metalness: .04 }),
      wood: new THREE.MeshStandardMaterial({ map: woodFurn, roughness: .48, metalness: .04 }),
      metal: new THREE.MeshStandardMaterial({ map: brushed, color: C('#b08d57'), roughness: .34, metalness: .85 }),
      fabric2: new THREE.MeshStandardMaterial({ map: fabric, color: C('#f2e8d4'), roughness: .85 }),
      mattress: new THREE.MeshStandardMaterial({ map: fabric, color: C('#f4efe2'), roughness: .8 }),
      pillow: new THREE.MeshStandardMaterial({ map: fabric, color: C('#fbf7ee'), roughness: .85 }),
      pillowAccent: new THREE.MeshStandardMaterial({ map: fabric, color: C('#c2410c'), roughness: .75 }),
      panel: std('#4e331c', .5, .05),
      base: new THREE.MeshStandardMaterial({ color: C('#c96a2a'), roughness: .45, metalness: .05 }),
      glow: glowMat('#ffd9a0', 1.8)
    } : {                   // ASHLEY CONTEMPORARY — sleek cream, gray, black
      era: W,
      main: new THREE.MeshStandardMaterial({ map: fabric, color: C('#e8e2d6'), roughness: .8 }),
      main2: new THREE.MeshStandardMaterial({ map: fabric, color: C('#d5d8dc'), roughness: .75 }),
      black: new THREE.MeshStandardMaterial({ color: C('#1d2127'), roughness: .28, metalness: .15 }),
      panel: new THREE.MeshStandardMaterial({ map: fabric, color: C('#9aa0a8'), roughness: .7 }),
      wood: new THREE.MeshStandardMaterial({ map: fabric, color: C('#b9bfc7'), roughness: .7 }),
      metal: new THREE.MeshStandardMaterial({ map: brushed, color: C('#c7ccd3'), roughness: .2, metalness: .9 }),
      mattress: new THREE.MeshStandardMaterial({ map: fabric, color: C('#f5f5f3'), roughness: .75 }),
      pillow: new THREE.MeshStandardMaterial({ map: fabric, color: C('#ffffff'), roughness: .8 }),
      base: new THREE.MeshStandardMaterial({ color: C('#f2f3f6'), roughness: .5, metalness: .05 }),
      glow: glowMat('#cfe6ff', 2.2)
    };
  }
  const TEAM_MATS = { w: teamMats(W), o: teamMats(O) };

  const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 28);
  function box(w, h, d, mat, x, y, z, rx) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx) m.rotation.x = rx;
    m.castShadow = true;
    return m;
  }
  function cyl(rt, rb, h, mat, x, y, z, seg) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 20), mat);
    m.position.set(x || 0, y || 0, z || 0); m.castShadow = true;
    return m;
  }
  function sph(r, mat, x, y, z, sx, sy, sz) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (sx) m.scale.set(sx, sy, sz);
    m.castShadow = true;
    return m;
  }
  function torus(r, t, mat, y) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 10, 26), mat);
    m.rotation.x = Math.PI / 2; m.position.y = y; m.castShadow = true;
    return m;
  }

  const BUILD = {
    P(m, era) {                                     // dining chair
      const g = new THREE.Group();
      if (era === O) {                              // Heritage: wooden dining chair
        const legG = new THREE.CylinderGeometry(.017, .014, .3, 8);
        for (const [lx, lz] of [[-.11, .1], [.11, .1], [-.11, -.1], [.11, -.1]]) {
          const leg = new THREE.Mesh(legG, m.wood);
          leg.position.set(lx, .15, lz);
          leg.castShadow = true;
          g.add(leg);
        }
        g.add(roundedBox(.3, .045, .28, .018, m.wood, 0, .315, 0));
        for (const sx of [-.115, .115]) g.add(cyl(.014, .014, .32, m.wood, sx, .48, -.105, 8));
        for (let i = 0; i < 3; i++) g.add(box(.23, .032, .018, m.wood, 0, .42 + i * .075, -.105));
        g.add(roundedBox(.27, .055, .03, .018, m.wood, 0, .615, -.105));
      } else {                                      // Contemporary: upholstered dining chair
        g.add(roundedBox(.3, .06, .28, .025, m.main, 0, .3, 0));
        g.add(roundedBox(.3, .27, .05, .04, m.main, 0, .47, -.115, -.12));
        const legG = new THREE.CylinderGeometry(.011, .011, .3, 8);
        for (const [lx, lz] of [[-.11, .1], [.11, .1], [-.11, -.1], [.11, -.1]]) {
          const leg = new THREE.Mesh(legG, m.metal);
          leg.position.set(lx, .15, lz);
          leg.rotation.z = lx < 0 ? .07 : -.07;
          leg.castShadow = true;
          g.add(leg);
        }
      }
      return g;
    },
    R(m, era) {                                     // dresser
      const g = new THREE.Group();
      if (era === O) {                              // Heritage: rustic oak dresser
        g.add(roundedBox(.58, .48, .38, .03, m.wood, 0, .31, 0));
        g.add(roundedBox(.64, .05, .44, .015, m.wood, 0, .575, 0));
        for (let i = 0; i < 3; i++) {
          g.add(box(.48, .115, .02, m.wood, 0, .18 + i * .14, .2));
          g.add(box(.48, .115, .02, m.wood, 0, .18 + i * .14, -.2));
          for (const kx of [-.07, .07]) {
            g.add(sph(.024, m.metal, kx, .18 + i * .14, .215));
            g.add(sph(.024, m.metal, kx, .18 + i * .14, -.215));
          }
        }
        for (const [fx, fz] of [[-.25, .15], [.25, .15], [-.25, -.15], [.25, -.15]])
          g.add(cyl(.028, .035, .08, m.wood, fx, .04, fz, 10));
      } else {                                      // Contemporary: sleek black six-drawer
        g.add(roundedBox(.58, .5, .36, .02, m.black, 0, .32, 0));
        for (let row = 0; row < 3; row++) for (const dx of [-.14, .14]) {
          g.add(box(.24, .13, .02, m.panel, dx, .17 + row * .145, .19));
          g.add(box(.24, .13, .02, m.panel, dx, .17 + row * .145, -.19));
          g.add(box(.17, .014, .015, m.metal, dx, .17 + row * .145, .202));
          g.add(box(.17, .014, .015, m.metal, dx, .17 + row * .145, -.202));
        }
        for (const [fx, fz] of [[-.24, .13], [.24, .13], [-.24, -.13], [.24, -.13]])
          g.add(cyl(.013, .013, .09, m.metal, fx, .045, fz, 8));
      }
      return g;
    },
    N(m, era) {                                     // recliner (faces the opponent)
      const g = new THREE.Group();
      if (era === O) {                              // Heritage: brown leather recliner
        g.add(box(.44, .05, .42, m.wood, 0, .05, 0));
        g.add(roundedBox(.42, .17, .4, .07, m.main, 0, .17, 0));
        g.add(roundedBox(.42, .46, .15, .08, m.main, 0, .45, -.15, -.2));
        g.add(roundedBox(.1, .32, .34, .05, m.main, -.21, .38, -.02, -.08));
        g.add(roundedBox(.1, .32, .34, .05, m.main, .21, .38, -.02, -.08));
        g.add(roundedBox(.32, .07, .3, .03, m.main, 0, .13, .33, .3));
      } else {                                      // Contemporary: gray power recliner
        g.add(cyl(.17, .19, .05, m.metal, 0, .025, 0, 20));
        g.add(roundedBox(.4, .13, .36, .05, m.main, 0, .14, 0));
        g.add(roundedBox(.38, .48, .11, .05, m.main, 0, .4, -.15, -.12));
        g.add(roundedBox(.3, .1, .08, .04, m.main2, 0, .66, -.2, -.12));
        g.add(roundedBox(.07, .18, .3, .04, m.panel, -.19, .22, .02));
        g.add(roundedBox(.07, .18, .3, .04, m.panel, .19, .22, .02));
        g.add(roundedBox(.34, .05, .26, .025, m.main, 0, .1, .3, .3));
        g.add(box(.06, .09, .02, m.black, .14, .2, .16));
        g.add(sph(.012, m.glow, .14, .21, .172));
        g.add(sph(.012, m.glow, .14, .19, .172));
      }
      return g;
    },
    B(m, era) {                                     // floor lamp
      const g = new THREE.Group();
      if (era === O) {                              // Heritage: traditional bronze lamp
        g.add(cyl(.2, .23, .05, m.metal, 0, .025, 0, 24));
        g.add(cyl(.02, .03, .68, m.metal, 0, .38, 0, 12));
        g.add(cyl(.036, .036, .035, m.metal, 0, .56, 0, 12));
        const neck = cyl(.014, .014, .26, m.metal, .07, .78, .02, 8);
        neck.rotation.z = -.5;
        g.add(neck);
        const shade = new THREE.Mesh(new THREE.ConeGeometry(.17, .22, 24, 1, true),
          new THREE.MeshStandardMaterial({ map: fabric, color: C('#f2e8d4'), roughness: .85, side: THREE.DoubleSide }));
        shade.position.set(.15, .84, .02);
        shade.castShadow = true;
        g.add(shade);
        g.add(sph(.05, m.glow, .15, .8, .02));
        g.add(cyl(.006, .006, .12, m.metal, -.05, .5, .03, 6));
        g.add(sph(.012, m.glow, -.05, .43, .03));
      } else {                                      // Contemporary: modern LED lamp
        g.add(cyl(.17, .19, .04, m.black, 0, .02, 0, 24));
        g.add(box(.035, .8, .035, m.panel, 0, .42, 0));
        g.add(box(.02, .55, .05, m.glow, .022, .62, .05));
        g.add(box(.11, .02, .04, m.metal, .02, .86, .05));
        g.add(cyl(.02, .02, .02, m.metal, -.05, .3, .04, 10));
      }
      return g;
    },
    Q(m, era) {                                     // sectional
      const g = new THREE.Group();
      if (era === O) {                              // Heritage: brown leather sectional
        g.add(roundedBox(.6, .28, .4, .07, m.main, 0, .19, -.02));
        g.add(roundedBox(.6, .38, .14, .07, m.main, 0, .48, -.17));
        g.add(roundedBox(.27, .22, .11, .05, m.main, -.15, .74, -.17));
        g.add(roundedBox(.27, .22, .11, .05, m.main, .15, .74, -.17));
        g.add(roundedBox(.26, .26, .32, .07, m.main, -.2, .18, .27));
        g.add(roundedBox(.16, .15, .06, .045, m.pillowAccent, .18, .42, -.06, -.35));
        for (const [fx, fz] of [[-.26, -.14], [.26, -.14], [-.26, .32], [.26, .32], [.1, .38]])
          g.add(cyl(.022, .022, .1, m.wood, fx, .05, fz, 8));
      } else {                                      // Contemporary: cream modular sectional
        g.add(roundedBox(.36, .26, .42, .04, m.main, -.11, .18, 0));
        g.add(roundedBox(.3, .26, .38, .04, m.main, .24, .18, .08));
        g.add(roundedBox(.62, .16, .1, .03, m.main, 0, .46, -.2));
        g.add(roundedBox(.2, .12, .34, .03, m.main2, -.11, .34, .04));
        g.add(roundedBox(.26, .03, .34, .015, m.main, .24, .33, .08));
        for (const [fx, fz] of [[-.26, -.16], [.28, -.16], [-.26, .18], [.36, .24]])
          g.add(cyl(.012, .012, .1, m.metal, fx, .05, fz, 8));
      }
      return g;
    },
    K(m, era) {                                     // bed
      const g = new THREE.Group();
      if (era === O) {                              // Heritage: traditional wood king bed
        g.add(roundedBox(.64, .8, .09, .04, m.wood, 0, .46, -.21));
        for (const px of [-.29, .29]) g.add(cyl(.028, .032, .9, m.wood, px, .49, -.21, 10));
        for (const px of [-.29, .29]) g.add(sph(.042, m.metal, px, .96, -.21));
        for (let i = 0; i < 3; i++) g.add(box(.14, .52, .03, m.wood, -.16 + i * .16, .44, -.185));
        g.add(roundedBox(.64, .28, .07, .03, m.wood, 0, .2, .22));
        g.add(box(.07, .1, .42, m.wood, -.3, .16, .02));
        g.add(box(.07, .1, .42, m.wood, .3, .16, .02));
        g.add(roundedBox(.56, .13, .42, .05, m.mattress, 0, .2, 0));
        g.add(roundedBox(.19, .07, .22, .035, m.pillow, -.13, .3, -.06));
        g.add(roundedBox(.19, .07, .22, .035, m.pillow, .13, .3, -.06));
      } else {                                      // Contemporary: upholstered platform bed
        g.add(roundedBox(.62, .78, .1, .06, m.main2, 0, .45, -.21));
        for (let i = 0; i < 6; i++)
          g.add(sph(.016, m.panel, -.19 + (i % 3) * .19, .3 + Math.floor(i / 3) * .2, -.155));
        g.add(roundedBox(.58, .16, .48, .05, m.panel, 0, .1, .01));
        g.add(roundedBox(.52, .12, .4, .05, m.mattress, 0, .2, .01));
        g.add(roundedBox(.42, .07, .2, .03, m.pillow, 0, .29, -.1));
        const led = new THREE.Mesh(new THREE.BoxGeometry(.5, .02, .02), m.glow);
        led.position.set(0, .03, .245);
        g.add(led);
        for (const [fx, fz] of [[-.24, .18], [.24, .18], [-.24, -.18], [.24, -.18]])
          g.add(cyl(.014, .014, .08, m.metal, fx, .04, fz, 8));
      }
      return g;
    }
  };

  /* ---------- game state ---------- */
  let board, turn, ep, captured, plies, history, gameOver, statusInfo, pendingPromo, pliesPlayed;
  let mode = 'local';                      // 'local' | 'host' | 'join'
  let net = { peer: null, conn: null, myColor: null, connected: false, code: null };
  const pieceMeshes = [];                  // [r][c] -> group
  let animLock = 0, skipFast = false, cineOn = true, soundOn = true, cineActive = false;
  let joinAttempts = 0;
  net.peerOpen = false;
  const visualQueue = [];

  function resetGameState() {
    board = initialBoard(); turn = W; ep = null;
    captured = { w: [], o: [] };
    plies = []; history = [];
    gameOver = false; statusInfo = null; pendingPromo = null; pliesPlayed = 0;
  }

  function buildPiece(t, team) {
    const g = BUILD[t](TEAM_MATS[team], team);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.4, .42, .05, 26), TEAM_MATS[team].base);
    base.position.y = .025;
    base.castShadow = true;
    g.add(base);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(.95, .95),
      new THREE.MeshBasicMaterial({ map: blobT, transparent: true, opacity: .42, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = .006;
    g.add(blob);
    if (team === W) g.rotation.y = Math.PI;
    return g;
  }

  function syncAllVisuals() {
    while (pieceGroup.children.length) pieceGroup.remove(pieceGroup.children[0]);
    for (let r = 0; r < 8; r++) {
      pieceMeshes[r] = pieceMeshes[r] || [];
      for (let c = 0; c < 8; c++) pieceMeshes[r][c] = null;
    }
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const g = buildPiece(p.t, p.c);
      g.position.set(sqX(c), 0, sqZ(r));
      g.userData.sqRef = { r, c };
      pieceMeshes[r][c] = g;
      pieceGroup.add(g);
    }
  }

  const snap = () => ({
    board: cloneBoard(board), turn, ep: ep && { r: ep.r, c: ep.c },
    captured: { w: captured.w.slice(), o: captured.o.slice() },
    plies: plies.slice(), pliesPlayed
  });

  /* ---------- markers ---------- */
  const dotGeo = new THREE.CylinderGeometry(.11, .11, .03, 20);
  const ringGeo = new THREE.TorusGeometry(.36, .035, 8, 32);
  const markMat = new THREE.MeshBasicMaterial({ color: C('#f8860b'), transparent: true, opacity: .75 });
  const capMat = new THREE.MeshBasicMaterial({ color: C('#ea2f14'), transparent: true, opacity: .85 });
  const selRing = new THREE.Mesh(new THREE.TorusGeometry(.44, .035, 8, 40), markMat);
  selRing.rotation.x = Math.PI / 2; selRing.visible = false;
  const lastA = new THREE.Mesh(new THREE.PlaneGeometry(.94, .94), new THREE.MeshBasicMaterial({ color: C('#f8860b'), transparent: true, opacity: .16, depthWrite: false }));
  const lastB = lastA.clone();
  lastA.rotation.x = lastB.rotation.x = -Math.PI / 2;
  lastA.position.y = lastB.position.y = .012;
  lastA.visible = lastB.visible = false;
  const checkRing = new THREE.Mesh(new THREE.TorusGeometry(.46, .05, 8, 40), new THREE.MeshBasicMaterial({ color: C('#ef4444'), transparent: true, opacity: .9 }));
  checkRing.rotation.x = Math.PI / 2; checkRing.visible = false;
  const hoverDisc = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9), new THREE.MeshBasicMaterial({ color: C('#ffffff'), transparent: true, opacity: .08, depthWrite: false }));
  hoverDisc.rotation.x = -Math.PI / 2; hoverDisc.position.y = .011; hoverDisc.visible = false;
  markGroup.add(selRing, lastA, lastB, checkRing, hoverDisc);

  let sel = null, selMoves = [], dots = [];

  function clearMarkers() {
    dots.forEach(d => markGroup.remove(d)); dots = [];
    selRing.visible = false; hoverDisc.visible = false;
    sel = null;
  }
  function showMoves(r, c, moves) {
    clearMarkers();
    sel = { r, c }; selMoves = moves;
    selRing.position.set(sqX(c), .06, sqZ(r));
    selRing.visible = true;
    for (const m of moves) {
      const isCap = !!board[m.r][m.c] || (board[r][c].t === 'P' && m.c !== c);
      const d = new THREE.Mesh(isCap ? ringGeo : dotGeo, isCap ? capMat : markMat);
      if (isCap) d.rotation.x = Math.PI / 2;
      d.position.set(sqX(m.c), .03, sqZ(m.r));
      markGroup.add(d); dots.push(d);
    }
  }

  /* ---------- tween system ---------- */
  const tweens = [];
  const easeIO = k => (k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  function tween(dur, update, done, delay) {
    const tw = { t0: performance.now() + (delay ? delay / SPEED : 0), dur: Math.max(1, dur / SPEED), update, done };
    tweens.push(tw);
    return tw;
  }
  function stepTweens(now) {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      const k = (now - tw.t0) / tw.dur;
      if (k < 0) continue;
      const kk = Math.min(1, k);
      if (tw.update) tw.update(easeIO(kk), kk);
      if (kk >= 1) { tweens.splice(i, 1); if (tw.done) tw.done(); }
    }
  }
  function skipAll() {
    skipFast = true;
    tweens.forEach(t => { t.dur = 1; });
  }

  /* ---------- particles ---------- */
  const parts = [];
  const partGeo = new THREE.SphereGeometry(.05, 6, 6);
  function burst(x, y, z, colorHex, n, spread, up) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color: C(colorHex), transparent: true }));
      m.position.set(x + (Math.random() - .5) * .2, y + Math.random() * .1, z + (Math.random() - .5) * .2);
      const s = .6 + Math.random() * .9;
      m.scale.set(s, s, s);
      scene.add(m);
      parts.push({
        m, life: 1, vx: (Math.random() - .5) * spread, vy: (up || 2.2) * (.4 + Math.random() * .9),
        vz: (Math.random() - .5) * spread, rx: (Math.random() - .5) * 6, rz: (Math.random() - .5) * 6
      });
    }
  }
  function stepParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt * 1.4;
      if (p.life <= 0) { scene.remove(p.m); p.m.material.dispose(); parts.splice(i, 1); continue; }
      p.vy -= 6.5 * dt;
      p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
      p.m.rotation.x += p.rx * dt; p.m.rotation.z += p.rz * dt;
      p.m.material.opacity = Math.min(1, p.life * 1.6);
    }
  }
  function shake(mag) {
    tween(mag * 1000 + 140, k => {
      const m = (1 - k) * mag;
      camera.position.x += (Math.random() - .5) * m;
      camera.position.y += (Math.random() - .5) * m * .6;
      camera.position.z += (Math.random() - .5) * m;
    });
  }

  /* ---------- sound ---------- */
  let actx = null;
  function ac() {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
  function blip(f, d, type, vol, delay) {
    if (!soundOn) return;
    try {
      const a = ac(), t = a.currentTime + (delay || 0);
      const o = a.createOscillator(), g = a.createGain();
      o.type = type || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(vol || .12, t);
      g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g).connect(a.destination);
      o.start(t); o.stop(t + d + .02);
    } catch (e) { /* audio unavailable */ }
  }
  function noiseHit(d, vol, delay) {
    if (!soundOn) return;
    try {
      const a = ac(), t = a.currentTime + (delay || 0);
      const len = Math.max(1, (a.sampleRate * d) | 0);
      const buf = a.createBuffer(1, len, a.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = a.createBufferSource(); src.buffer = buf;
      const g = a.createGain(); g.gain.value = vol || .2;
      const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      src.connect(f).connect(g).connect(a.destination);
      src.start(t);
    } catch (e) { /* audio unavailable */ }
  }
  const SFX = {
    select: () => blip(540, .05, 'sine', .07),
    move: () => { blip(170, .09, 'triangle', .16); noiseHit(.05, .08); },
    capture: () => { blip(92, .16, 'triangle', .26); noiseHit(.13, .22); },
    castle: () => { blip(170, .08, 'triangle', .14); blip(150, .08, 'triangle', .14, .09); noiseHit(.05, .07, .09); },
    check: () => { blip(880, .09, 'sine', .1); blip(660, .1, 'sine', .1, .11); },
    promote: () => { blip(523, .1, 'sine', .1); blip(659, .1, 'sine', .1, .09); blip(784, .16, 'sine', .12, .18); },
    win: () => { [392, 494, 587, 784].forEach((f, i) => blip(f, .22, 'triangle', .14, i * .14)); noiseHit(.4, .06, .55); },
    draw: () => { blip(196, .3, 'sine', .12); blip(155, .4, 'sine', .1, .15); },
    ui: () => blip(300, .05, 'sine', .06)
  };

  /* ---------- HUD ---------- */
  const turnChip = $('turnChip'), turnText = $('turnText'), turnDot = $('turnDot'), checkBadge = $('checkBadge');
  const trayW = $('trayW'), trayO = $('trayO'), moveListEl = $('moveList');
  const banner = $('banner'), bannerText = $('bannerText'), hintEl = $('hint');
  const nameOf = c => (c === W ? 'Team White' : 'Team Orange');

  function setBanner(txt, isErr) {
    if (!txt) { banner.classList.remove('on'); return; }
    bannerText.textContent = txt;
    banner.classList.toggle('err', !!isErr);
    banner.classList.add('on');
  }

  function updateHUD() {
    if (gameOver && statusInfo) {
      turnText.textContent = statusInfo.winner ? nameOf(statusInfo.winner) + ' wins' : 'Draw';
      checkBadge.classList.remove('on');
      turnChip.classList.toggle('orange', statusInfo.winner === O);
    } else {
      const online = mode !== 'local' && net.connected;
      turnText.textContent = online
        ? (turn === net.myColor ? 'Your move — ' + nameOf(turn) : 'Opponent thinking…')
        : nameOf(turn) + ' to move';
      checkBadge.classList.toggle('on', !!(statusInfo && statusInfo.check));
      turnChip.classList.toggle('orange', turn === O);
    }
    turnDot.style.background = turn === O ? 'var(--ads-orange-500)' : '#f3e9d7';
    trayW.innerHTML = captured.w.map(t => '<span class="o">' + GLYPH[t] + '</span>').join('');
    trayO.innerHTML = captured.o.map(t => '<span class="w">' + GLYPH[t] + '</span>').join('');
    const rows = [];
    for (let i = 0; i < plies.length; i += 2) {
      rows.push('<b>' + (i / 2 + 1) + '.</b> ' + plies[i].san + (plies[i + 1] ? '  ' + plies[i + 1].san : ''));
    }
    moveListEl.innerHTML = rows.slice(-40).join('<br>');
    moveListEl.scrollTop = moveListEl.scrollHeight;
    $('btnUndo').classList.toggle('ads-btn--disabled', mode !== 'local' || !history.length || !!pendingPromo || animLock > 0);
  }

  /* ---------- picking / input ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pointers = new Map();
  let downInfo = null, pinchDist = 0, pinchBase = 0;

  const dom = renderer.domElement;
  dom.style.touchAction = 'none';
  dom.addEventListener('pointerdown', e => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const p = [...pointers.values()];
      pinchBase = cam.rt;
      pinchDist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      downInfo = null;
    } else {
      downInfo = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
    }
    try { dom.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
  });
  dom.addEventListener('pointermove', e => {
    if (pointers.has(e.pointerId)) {
      const prev = pointers.get(e.pointerId);
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const p = [...pointers.values()];
        const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
        if (pinchDist) cam.rt = THREE.MathUtils.clamp(pinchBase * pinchDist / Math.max(40, d), 6.5, 26);
        pinchDist = d;
      } else if (downInfo) {
        downInfo.moved += Math.abs(dx) + Math.abs(dy);
        cam.tt -= dx * .0052;
        cam.pt = THREE.MathUtils.clamp(cam.pt - dy * .0042, .25, 1.42);
      }
    } else {
      hoverPick(e);
    }
  });
  dom.addEventListener('pointerup', e => {
    const wasClick = downInfo && downInfo.moved < 7 && performance.now() - downInfo.t < 500;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchDist = 0;
    if (wasClick && pointers.size === 0) clickPick(e);
    downInfo = null;
  });
  dom.addEventListener('wheel', e => {
    e.preventDefault();
    cam.rt = THREE.MathUtils.clamp(cam.rt * (1 + e.deltaY * .0011), 6.5, 26);
  }, { passive: false });

  function castAt(e) {
    const rect = dom.getBoundingClientRect();
    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects([pieceGroup, sqGroup], true);
    for (const h of hits) {
      let o = h.object;
      while (o) {
        if (o.userData && o.userData.sq) return o.userData.sq;
        if (o.userData && o.userData.sqRef) return o.userData.sqRef;
        o = o.parent;
      }
    }
    return null;
  }
  function hoverPick(e) {
    if (animLock || gameOver || pendingPromo) { hoverDisc.visible = false; dom.style.cursor = 'default'; return; }
    const s = castAt(e);
    let ok = false;
    if (s) {
      const p = board[s.r][s.c];
      const myTurn = mode === 'local' || turn === net.myColor;
      if (p && p.c === turn && myTurn) ok = true;
      if (sel && (selMoves.some(m => m.r === s.r && m.c === s.c) || castleFromRookClick(sel, s))) ok = true;
      if (ok) hoverDisc.position.set(sqX(s.c), .011, sqZ(s.r));
    }
    hoverDisc.visible = ok;
    dom.style.cursor = ok ? 'pointer' : 'default';
  }
  function clickPick(e) {
    if (pendingPromo || animLock || gameOver) return;
    const s = castAt(e);
    if (!s) { clearMarkers(); return; }
    const myTurn = mode === 'local' || turn === net.myColor;
    if (sel && selMoves.some(m => m.r === s.r && m.c === s.c)) { attemptMove(sel, s); return; }
    const p = board[s.r][s.c];
    if (p && p.c === turn && myTurn) {
      showMoves(s.r, s.c, legalMoves(board, s.r, s.c, ep));
      if (dots.length) SFX.select();
    } else clearMarkers();
  }

  /* ---------- moving ---------- */
  function castleFromRookClick(from, to) {
    if (!sel) return null;
    const p = board[from.r] && board[from.r][from.c];
    const r0 = p && p.t === 'K' ? (p.c === W ? 7 : 0) : -1;
    if (r0 < 0 || from.r !== r0 || from.c !== 4 || to.r !== r0) return null;
    const rq = board[to.r][to.c];
    if (!rq || rq.t !== 'R' || rq.c !== p.c || rq.m) return null;
    const want = to.c === 7 ? 'k' : (to.c === 0 ? 'q' : null);
    if (!want) return null;
    return selMoves.find(m => m.castle === want) || null;
  }

  function attemptMove(from, to) {
    let mv = selMoves.find(m => m.r === to.r && m.c === to.c);
    if (!mv) mv = castleFromRookClick(from, to);
    if (!mv) return;
    const p = board[from.r][from.c];
    if (p.t === 'P' && to.r === (p.c === W ? 0 : 7)) {
      pendingPromo = { from, to, mv };
      clearMarkers();
      showPromo(p.c);
      updateHUD();
      return;
    }
    executeMove(from, to, mv, false, null);
  }

  function showPromo(team) {
    const color = team === O ? 'var(--ads-orange-500)' : '#f3e9d7';
    document.querySelectorAll('.promoBtn').forEach(b => { b.style.color = color; });
    $('promo').classList.remove('hidden');
  }
  document.querySelectorAll('.promoBtn').forEach(b => b.addEventListener('click', () => {
    if (!pendingPromo) return;
    const pp = pendingPromo;
    pendingPromo = null;
    $('promo').classList.add('hidden');
    SFX.promote();
    executeMove(pp.from, pp.to, pp.mv, false, b.dataset.promo);
  }));

  function executeMove(from, to, mv, fromNet, promoLetter, done) {
    clearMarkers();
    history.push(snap());

    const mover = board[from.r][from.c];
    const isEp = mover.t === 'P' && from.c !== to.c && !board[to.r][to.c];
    const capSq = isEp ? { r: from.r, c: to.c } : (board[to.r][to.c] ? { r: to.r, c: to.c } : null);
    const san = sanFor(board, from, to, { castle: mv.castle, promo: mv.promo ? (promoLetter || mv.promo) : null });
    const res = applyMove(board, from, to, { castle: mv.castle, promo: promoLetter });
    const epNew = res.epNew;

    animLock++;
    const mesh = pieceMeshes[from.r][from.c];
    const victimMesh = capSq ? pieceMeshes[capSq.r][capSq.c] : null;
    pieceMeshes[from.r][from.c] = null;
    pieceMeshes[to.r][to.c] = mesh;
    if (mesh) mesh.userData.sqRef = { r: to.r, c: to.c };

    let rookMesh = null;
    if (mv.castle) {
      const rf = mv.castle === 'k' ? 7 : 0, rt = mv.castle === 'k' ? 5 : 2;
      rookMesh = pieceMeshes[from.r][rf];
      pieceMeshes[from.r][rf] = null; pieceMeshes[from.r][rt] = rookMesh;
      if (rookMesh) rookMesh.userData.sqRef = { r: from.r, c: rt };
    }

    const p0 = new THREE.Vector3(sqX(from.c), 0, sqZ(from.r));
    const p1 = new THREE.Vector3(sqX(to.c), 0, sqZ(to.r));
    const arc = mover.t === 'N' ? .4 : .1;

    const finish = () => {
      animLock--;
      turn = opp(turn);
      ep = epNew;
      pliesPlayed++;
      if (res.captured) captured[res.captured.c === O ? 'w' : 'o'].push(res.captured.t);
      plies.push({ c: opp(turn), san });
      skipFast = false;

      if (promoLetter) {
        const pm = pieceMeshes[to.r][to.c];
        if (pm) {
          pieceGroup.remove(pm);
          const g = buildPiece(promoLetter, mover.c);
          g.position.set(sqX(to.c), 0, sqZ(to.r));
          g.userData.sqRef = { r: to.r, c: to.c };
          pieceMeshes[to.r][to.c] = g;
          pieceGroup.add(g);
        }
      }

      lastA.position.set(sqX(from.c), .012, sqZ(from.r));
      lastB.position.set(sqX(to.c), .012, sqZ(to.r));
      lastA.visible = lastB.visible = true;
      hintEl.style.opacity = '0';

      statusInfo = gameStatus(board, turn, ep);
      const sanLast = plies[plies.length - 1];
      if (statusInfo.over && statusInfo.how === 'checkmate') sanLast.san += '#';
      else if (statusInfo.check) sanLast.san += '+';

      if (mv.castle) SFX.castle();
      else if (res.captured) SFX.capture();
      else SFX.move();

      if (statusInfo.over) { gameOver = true; finale(); }
      else if (statusInfo.check) { SFX.check(); showCheck(); }

      updateHUD();

      if (visualQueue.length) {
        const q = visualQueue.shift();
        setTimeout(() => executeMove(q.f, q.t, q.mv, true, q.p), 60);
      } else if (!fromNet && mode !== 'local' && net.connected && net.conn) {
        net.conn.send({ t: 'm', f: [from.r, from.c], to: [to.r, to.c], p: promoLetter || null });
      }
      if (done) done();
    };

    const removeCaptured = () => {
      if (!capSq || !res.captured || !victimMesh) return;
      if (capSq.r !== to.r || capSq.c !== to.c) pieceMeshes[capSq.r][capSq.c] = null;   // en passant square
      burst(sqX(capSq.c), .45, sqZ(capSq.r), res.captured.c === O ? '#f8860b' : '#f8e8c8', 20, 2.2, 2.4);
      burst(sqX(capSq.c), .35, sqZ(capSq.r), '#ffffff', 10, 1.4, 1.8);
      shake(.05);
      tween(240, k => {
        victimMesh.rotation.z = (capSq.c % 2 ? 1 : -1) * 1.35 * k;
        victimMesh.position.y = -.05 * k;
      }, () => tween(280, k => { victimMesh.scale.setScalar(1 - k); }, () => pieceGroup.remove(victimMesh)));
    };
    const slideRook = () => {
      if (!rookMesh) return;
      const s = rookMesh.position.clone();
      const tx = sqX(mv.castle === 'k' ? 5 : 2), tz = sqZ(from.r);
      tween(300, k => {
        rookMesh.position.x = s.x + (tx - s.x) * k;
        rookMesh.position.z = s.z + (tz - s.z) * k;
      });
    };

    const cinematic = !!capSq && !!res.captured && cineOn;
    if (cinematic) {
      $('skipBtn').classList.add('on');
      const dir = new THREE.Vector3(p1.x - p0.x, 0, p1.z - p0.z).normalize();
      const back = p0.clone().addScaledVector(dir, -.14);
      tween(140, k => { mesh.position.copy(p0).lerp(back, k); mesh.position.y = .06 * k; }, () => {
        tween(300, k => {
          mesh.position.lerpVectors(back, p1, k);
          mesh.position.y = Math.sin(k * Math.PI) * .42;
        }, () => {
          removeCaptured();
          slideRook();
          tween(180, k => { mesh.position.y = (1 - k) * .2; }, () => {
            mesh.position.copy(p1); mesh.position.y = 0;
            $('skipBtn').classList.remove('on');
            finish();
          });
        });
      });
    } else {
      tween(280, k => {
        mesh.position.lerpVectors(p0, p1, k);
        mesh.position.y = Math.sin(k * Math.PI) * arc;
      }, () => {
        mesh.position.copy(p1); mesh.position.y = 0;
        removeCaptured();
        slideRook();
        finish();
      });
    }
  }

  /* ---------- check / finale ---------- */
  function showCheck() {
    const k = findKing(board, turn);
    if (!k) return;
    checkRing.position.set(sqX(k.c), .05, sqZ(k.r));
    checkRing.visible = true;
  }

  function finale() {
    if (!statusInfo) return;
    const showNow = () => showOver();
    if (!statusInfo.winner) { SFX.draw(); tween(1, null, showNow, 700); return; }
    SFX.win();
    if (!cineOn) { tween(1, null, showNow, 900); return; }
    cineActive = true;
    $('skipBtn').classList.add('on');
    lightTarget.hemi = .1; lightTarget.key = .14; lightTarget.lamp = 1.9; lightTarget.spot = .25;
    const loser = opp(statusInfo.winner);
    const k = findKing(board, loser);
    if (k) {
      mateSpot.target.position.set(sqX(k.c), 0, sqZ(k.r));
      tween(900, t => { mateSpot.intensity = t * 3.2; });
      const km = pieceMeshes[k.r][k.c];
      if (km) {
        const fall = loser === O ? 1.35 : -1.35;
        tween(1500, t => { km.rotation.x = fall * t; km.position.y = -t * .1; }, null, 500);
      }
    }
    soldSign.visible = true;
    tween(1100, t => { soldSign.position.y = 7 - t * 4.4; soldSign.material.opacity = t; }, null, 1200);
    tween(1, null, () => {
      if (!cineActive) return;
      const wCol = statusInfo.winner === O ? '#f8860b' : '#f3e9d7';
      burst(0, 1.5, 0, wCol, 60, 5, 4.5);
      burst(0, 2, 0, '#d9a441', 40, 5, 4.5);
      shake(.12);
    }, 2200);
    tween(1, null, () => {
      if (!cineActive) return;
      cineActive = false;
      $('skipBtn').classList.remove('on');
      showNow();
    }, 3800);
  }

  function showOver() {
    cineActive = false;
    $('skipBtn').classList.remove('on');
    const t = $('overTitle'), s = $('overSub');
    if (statusInfo.winner) {
      t.textContent = nameOf(statusInfo.winner) + ' wins!';
      t.style.color = statusInfo.winner === O ? 'var(--ads-orange-500)' : '#f3e9d7';
      s.textContent = statusInfo.how === 'checkmate' ? 'by checkmate — the lights dim, the recliner reclines, the sign drops.' : 'game over';
    } else {
      t.textContent = 'Draw';
      t.style.color = 'var(--ads-neutral-100)';
      s.textContent = statusInfo.how === 'stalemate' ? 'stalemate — no legal moves' : 'insufficient material';
    }
    $('over').classList.remove('hidden');
  }

  $('skipBtn').addEventListener('click', () => {
    skipAll();
    if (cineActive) showOver();
    $('skipBtn').classList.remove('on');
  });

  /* ---------- network (PeerJS, remote PCs) ---------- */
  const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302'] }] };
  const CODE_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const genCode = () => Array.from({ length: 6 }, () => CODE_ALPHA[(Math.random() * CODE_ALPHA.length) | 0]).join('');
  const INVITE_BASE = location.protocol.indexOf('http') === 0
    ? location.origin + location.pathname
    : 'https://rundusj.github.io/ashleychess/';
  const inviteLink = code => INVITE_BASE + '#join-' + code;
  function copyText(txt, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, done);
    else done();
  }

  function beginOnline(myColor) {
    console.log('ACDBG begin ' + myColor);
    mode = myColor === 'w' ? 'host' : 'join';
    net.myColor = myColor;
    net.connected = true;
    joinAttempts = 0;
    resetGame();
    $('menu').classList.add('hidden');
    $('joinCard').classList.add('hidden');
    $('waitCard').style.display = 'none';
    cam.tt = myColor === O ? Math.PI : 0;
    cam.theta = cam.tt;
    setBanner('Connected — you play ' + nameOf(myColor) + (myColor === W ? ' (you move first)' : ''));
    setTimeout(() => { if (!gameOver) setBanner(null); }, 4000);
  }

  function wireConn(c) {
    net.conn = c;
    c.on('data', d => {
      if (!d || typeof d !== 'object') return;
      if (d.t === 'hi') { console.log('ACDBG host got hi'); net.connected = true; c.send({ t: 'go' }); beginOnline(W); return; }
      if (d.t === 'go') { console.log('ACDBG guest got go'); if (!net.connected) beginOnline(O); return; }
      if (d.t === 'm') {
        const f = { r: d.f[0], c: d.f[1] }, to = { r: d.to[0], c: d.to[1] };
        const legal = legalMoves(board, f.r, f.c, ep).find(x => x.r === to.r && x.c === to.c);
        if (!legal) { c.send({ t: 'x' }); return; }
        if (animLock || pendingPromo) visualQueue.push({ f, t: to, mv: legal, p: d.p });
        else executeMove(f, to, legal, true, d.p);
        return;
      }
      if (d.t === 'r') { resetGame(); setBanner('Opponent started a new game'); setTimeout(() => setBanner(null), 2500); return; }
      if (d.t === 'x') { setBanner('Move rejected — game out of sync', true); return; }
      if (d.t === 'bye') connClosed('Opponent left the game');
    });
    c.on('close', () => { if (net.conn === c) connClosed('Opponent disconnected'); });
    c.on('error', () => { if (net.conn === c) connClosed('Connection problem'); });
  }

  function connClosed(msg) {
    if (!net.connected) return;
    net.connected = false;
    setBanner(msg + ' — use Menu to start over', true);
    if (net.conn) { try { net.conn.close(); } catch (e) { /* ignore */ } net.conn = null; }
  }

  function hostOnline(fixedCode) {
    showMenu('host');
    setHostStatus('Contacting game server…');
    const code = (fixedCode || genCode()).toUpperCase();
    net.code = code;
    const peer = new Peer('ashcw2-' + code, { config: ICE });
    net.peer = peer;
    net.peerOpen = false;
    peer.on('open', () => { net.peerOpen = true; });
    peer.on('disconnected', () => { if (!net.conn) { try { peer.reconnect(); } catch (e) { /* ignore */ } } });
    peer.on('open', () => {
      $('codeDisplay').textContent = code;
      $('linkBox').textContent = inviteLink(code);
      setHostStatus('Waiting for your opponent… send them the link above.');
      showWaitCard();
    });
    peer.on('connection', c => {
      console.log('ACDBG host connection');
      if (net.conn) { try { c.close(); } catch (e) { /* ignore */ } return; }
      wireConn(c);
    });
    peer.on('error', e => {
      if (e.type === 'unavailable-id') { try { peer.destroy(); } catch (er) { /* ignore */ } hostOnline(); return; }
      setHostStatus('Could not reach the game server (' + e.type + '). Check your internet and try again.', true);
    });
  }

  function showWaitCard() {
    $('menu').classList.add('hidden');
    $('waitCard').style.display = '';
    $('waitCode').textContent = net.code || '······';
  }
  function hideWaitCard() { $('waitCard').style.display = 'none'; }
  function showJoinCard(code, autoStart) {
    $('menu').classList.add('hidden');
    $('joinCard').classList.remove('hidden');
    $('joinFail').style.display = 'none';
    setJoinStatus('');
    if (code) $('joinInput').value = code;
    if (autoStart) joinOnline();
  }
  function hideJoinCard() { $('joinCard').classList.add('hidden'); $('joinFail').style.display = 'none'; }

  function joinOnline() {
    const code = $('joinInput').value.trim().toUpperCase();
    if (code.length !== 6) { setJoinStatus('Enter the 6-character code.', true); return; }
    $('joinFail').style.display = 'none';
    setJoinStatus('Connecting' + (joinAttempts ? ' · attempt ' + (joinAttempts + 1) + ' of 3' : '') + '…');
    if (net.peer) { try { net.peer.destroy(); } catch (e) { /* ignore */ } }
    const peer = new Peer({ config: ICE });
    net.peer = peer;
    net.peerOpen = false;
    peer.on('open', () => { net.peerOpen = true; });
    peer.on('open', () => { net.peerOpen = true; });
    let settled = false;
    function retryOrFail(msg) {
      settled = true;
      if (joinAttempts < 2) {
        joinAttempts++;
        setJoinStatus(msg + ' Trying again…');
        setTimeout(() => {
          if (!net.connected && !$('joinCard').classList.contains('hidden')) joinOnline();
        }, 3500);
      } else {
        joinAttempts = 0;
        setJoinStatus(msg, true);
        $('joinFail').style.display = '';
        try { peer.destroy(); } catch (e) { /* ignore */ }
      }
    }
    const timer = setTimeout(() => {
      if (settled) return;
      retryOrFail('Could not connect.');
    }, 12000);
    peer.on('open', () => {
      const c = peer.connect('ashcw2-' + code, { reliable: true });
      c.on('open', () => {
        settled = true;
        clearTimeout(timer);
        console.log('ACDBG datachannel open');
        wireConn(c);
        c.send({ t: 'hi' });
      });
      c.on('error', () => { if (!settled) { clearTimeout(timer); retryOrFail('Connection failed.'); } });
    });
    peer.on('error', e => {
      if (settled) return;
      clearTimeout(timer);
      if (e.type === 'peer-unavailable') retryOrFail('No game found with that code yet.');
      else retryOrFail('Could not reach the game server (' + e.type + ').');
    });
  }

  function setHostStatus(t, err) {
    $('hostStatus').innerHTML = err ? '<span style="color:var(--ads-error)">' + t + '</span>' : '<span class="pulse">' + t + '</span>';
  }
  function setJoinStatus(t, err) {
    $('joinStatus').innerHTML = err ? '<span style="color:var(--ads-error)">' + t + '</span>' : t;
  }

  /* ---------- menu ---------- */
  function showMenu(section) {
    $('menu').classList.remove('hidden');
    $('menuHome').style.display = section === 'home' ? '' : 'none';
    $('menuHost').style.display = section === 'host' ? '' : 'none';
  }
  $('mLocal').addEventListener('click', () => { SFX.ui(); mode = 'local'; net.myColor = null; resetGame(); $('menu').classList.add('hidden'); });
  $('mHost').addEventListener('click', () => { SFX.ui(); hostOnline(); });
  $('mJoin').addEventListener('click', () => { SFX.ui(); showJoinCard(null, false); });
  document.querySelectorAll('[data-menu]').forEach(b => b.addEventListener('click', () => {
    SFX.ui();
    if (net.peer) { try { net.peer.destroy(); } catch (e) { /* ignore */ } net.peer = null; }
    showMenu('home');
  }));
  $('copyCode').addEventListener('click', () => copyText(net.code || '', () => setHostStatus('Code copied.')));
  $('copyLink').addEventListener('click', () => copyText($('linkBox').textContent, () => setHostStatus('Invite link copied — send it to your opponent.')));
  $('joinGo').addEventListener('click', () => { SFX.ui(); joinAttempts = 0; joinOnline(); });
  $('joinInput').addEventListener('keydown', e => { if (e.key === 'Enter') { joinAttempts = 0; joinOnline(); } });
  $('joinRetry').addEventListener('click', () => { SFX.ui(); joinAttempts = 0; joinOnline(); });
  $('joinLocal').addEventListener('click', () => {
    SFX.ui();
    if (net.peer) { try { net.peer.destroy(); } catch (e) { /* ignore */ } net.peer = null; }
    hideJoinCard();
    mode = 'local'; net.myColor = null; resetGame();
  });
  $('joinBack').addEventListener('click', () => {
    SFX.ui();
    if (net.peer) { try { net.peer.destroy(); } catch (e) { /* ignore */ } net.peer = null; }
    hideJoinCard();
    showMenu('home');
  });
  $('waitCopy').addEventListener('click', () => {
    copyText(inviteLink(net.code || ''), () => { $('waitCopy').textContent = 'Copied!'; setTimeout(() => { $('waitCopy').textContent = 'Copy invite link'; }, 1800); });
  });
  $('waitCancel').addEventListener('click', () => {
    SFX.ui();
    if (net.peer) { try { net.peer.destroy(); } catch (e) { /* ignore */ } }
    net = { peer: null, conn: null, myColor: null, connected: false, code: null };
    mode = 'local';
    hideWaitCard();
  });

  /* ---------- buttons ---------- */
  function resetGame() {
    resetGameState();
    clearMarkers();
    syncAllVisuals();
    tweens.length = 0;
    visualQueue.length = 0;
    animLock = 0; skipFast = false; cineActive = false;
    lastA.visible = lastB.visible = false; checkRing.visible = false;
    soldSign.visible = false; soldSign.material.opacity = 0; soldSign.position.y = 7;
    mateSpot.intensity = 0;
    lightTarget.hemi = .55; lightTarget.key = 1.05; lightTarget.lamp = .4; lightTarget.spot = .5;
    $('over').classList.add('hidden');
    $('promo').classList.add('hidden');
    $('skipBtn').classList.remove('on');
    setBanner(null);
    statusInfo = gameStatus(board, turn, ep);
    if (mode === 'local') cam.tt = 0;
    updateHUD();
  }

  $('btnNew').addEventListener('click', () => {
    if (cineActive || animLock) skipAll();
    SFX.ui();
    if (mode !== 'local' && net.connected && net.conn) net.conn.send({ t: 'r' });
    resetGame();
  });
  $('btnMenu').addEventListener('click', () => {
    SFX.ui();
    if (net.conn) { try { net.conn.send({ t: 'bye' }); net.conn.close(); } catch (e) { /* ignore */ } }
    if (net.peer) { try { net.peer.destroy(); } catch (e) { /* ignore */ } }
    net = { peer: null, conn: null, myColor: null, connected: false, code: null };
    mode = 'local';
    hideWaitCard();
    hideJoinCard();
    resetGame();
    showMenu('home');
  });
  $('btnUndo').addEventListener('click', () => {
    if (mode !== 'local' || !history.length || pendingPromo || animLock) return;
    SFX.ui();
    const s = history.pop();
    board = s.board; turn = s.turn; ep = s.ep; captured = s.captured; plies = s.plies; pliesPlayed = s.pliesPlayed;
    gameOver = false;
    syncAllVisuals();
    checkRing.visible = false; lastA.visible = lastB.visible = false;
    $('over').classList.add('hidden');
    clearMarkers();
    statusInfo = gameStatus(board, turn, ep);
    if (statusInfo.check) showCheck();
    updateHUD();
  });
  $('btnFlip').addEventListener('click', () => { SFX.ui(); cam.tt += Math.PI; });
  $('btnSound').addEventListener('click', e => {
    soundOn = !soundOn;
    e.currentTarget.textContent = soundOn ? '🔊' : '🔇';
    e.currentTarget.setAttribute('aria-pressed', String(soundOn));
    if (soundOn) SFX.ui();
  });
  $('btnCine').addEventListener('click', e => {
    cineOn = !cineOn;
    e.currentTarget.setAttribute('aria-pressed', String(cineOn));
    e.currentTarget.style.opacity = cineOn ? '1' : '.5';
    SFX.ui();
  });
  $('overNew').addEventListener('click', () => { SFX.ui(); $('over').classList.add('hidden'); resetGame(); });
  $('overMenu').addEventListener('click', () => { $('over').classList.add('hidden'); $('btnMenu').click(); });

  /* ---------- living-board lighting ---------- */
  function stepLights(dt, t) {
    const prog = Math.min(1, pliesPlayed / 44);
    if (!cineActive) {
      lightTarget.hemi = .55 - .33 * prog;
      lightTarget.key = 1.05 - .45 * prog;
      lightTarget.lamp = .4 + 1.15 * prog;
      lightTarget.glow = .55 + .5 * prog;
      lightTarget.spot = .5 + .35 * prog;
    }
    const L = lightLive, T = lightTarget, k = Math.min(1, dt * 2.2);
    L.hemi += (T.hemi - L.hemi) * k;
    L.key += (T.key - L.key) * k;
    L.lamp += (T.lamp - L.lamp) * k;
    L.glow += ((T.glow || .55) - L.glow) * k;
    L.spot += (T.spot - L.spot) * k;
    hemi.intensity = L.hemi;
    key.intensity = L.key;
    spot.intensity = L.spot;
    bgNow.copy(bgA).lerp(bgB, prog * .85 + (cineActive ? .15 : 0));
    glowPlane.material.opacity = .1 + .09 * L.glow * (1 + .25 * Math.sin(t * 1.4));
    lampLights.forEach((pl, i) => {
      const flick = prog > .2 ? .9 + .1 * Math.sin(t * 9 + i * 2.4) * Math.sin(t * 3.1 + i) : 1;
      pl.intensity = L.lamp * flick;
    });
  }

  /* ---------- main loop ---------- */
  let lastT = performance.now();
  function loop() {
    requestAnimationFrame(loop);
    const now = performance.now();
    const dt = Math.min(.05, (now - lastT) / 1000);
    lastT = now;

    stepParts(dt);
    stepLights(dt, now / 1000);

    const pos = dustGeo.attributes.position;
    for (let i = 0; i < dustN; i++) {
      let y = pos.getY(i) + dt * .22;
      if (y > 6.2) y = .1;
      pos.setY(i, y);
      pos.setX(i, pos.getX(i) + Math.sin(now / 2400 + dustSeed[i]) * .0016);
    }
    pos.needsUpdate = true;

    if (checkRing.visible) checkRing.scale.setScalar(1 + .1 * Math.sin(now / 160));
    if (selRing.visible) selRing.rotation.z += .012;

    // camera from spherical coords, then tweens (screen shake jitters on top), then aim
    cam.theta += (cam.tt - cam.theta) * .12;
    cam.phi += (cam.pt - cam.phi) * .12;
    cam.r += (cam.rt - cam.r) * .12;
    const sp = Math.sin(cam.phi);
    camera.position.set(Math.sin(cam.theta) * sp * cam.r, Math.cos(cam.phi) * cam.r, Math.cos(cam.theta) * sp * cam.r);

    stepTweens(now);
    camera.lookAt(0, -.2, 0);
    renderer.render(scene, camera);
  }

  window.addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
  window.addEventListener('beforeunload', () => { if (net.conn) { try { net.conn.close(); } catch (e) { /* ignore */ } } });

  /* ---------- demo (screenshot verification) ---------- */
  function demo() {
    mode = 'local';
    resetGame();
    $('menu').classList.add('hidden');
    const seq = [
      [[6, 4], [4, 4]], [[1, 4], [3, 4]],   // e4 e5
      [[7, 5], [4, 2]], [[0, 1], [2, 5]],   // Bc4 Nc6
      [[7, 3], [3, 7]], [[0, 6], [2, 5]],   // Qh5 Nf6
      [[3, 7], [1, 5]]                      // Qxf7#
    ];
    let i = 0;
    const stepNext = () => {
      if (i >= seq.length) return;
      const f = seq[i][0], t = seq[i][1]; i++;
      const mv = legalMoves(board, f[0], f[1], ep).find(x => x.r === t[0] && x.c === t[1]);
      if (mv) executeMove({ r: f[0], c: f[1] }, { r: t[0], c: t[1] }, mv, false, null, () => tween(1, null, stepNext, 350));
      else tween(1, null, stepNext, 50);
    };
    tween(1, null, stepNext, 600);
  }

  /* ---------- staged SOLD finale (visual verification: open with #sold) ---------- */
  function soldStaging() {
    mode = 'local';
    board = initialBoard();
    applyMove(board, { r: 6, c: 5 }, { r: 5, c: 5 });   // f3
    applyMove(board, { r: 1, c: 4 }, { r: 3, c: 4 });   // e5
    applyMove(board, { r: 6, c: 6 }, { r: 4, c: 6 });   // g4
    applyMove(board, { r: 0, c: 3 }, { r: 4, c: 7 });   // Qh4#
    turn = W; ep = null; pliesPlayed = 4; history = [];
    plies = [{ c: W, san: 'f3' }, { c: O, san: 'e5' }, { c: W, san: 'g4' }, { c: O, san: 'Qh4#' }];
    captured = { w: ['P'], o: [] };
    gameOver = true;
    statusInfo = { over: true, check: true, how: 'checkmate', winner: W };
    syncAllVisuals();
    lightLive.hemi = .1; lightLive.key = .14; lightLive.lamp = 1.9; lightLive.spot = .25; lightLive.glow = 1.2;
    Object.assign(lightTarget, lightLive);
    cineActive = true;
    const k = findKing(board, O);
    const km = pieceMeshes[k.r][k.c];
    if (km) { km.rotation.x = 1.35; km.position.y = -.1; }
    mateSpot.target.position.set(sqX(k.c), 0, sqZ(k.r));
    mateSpot.intensity = 3.2;
    soldSign.visible = true; soldSign.material.opacity = 1; soldSign.position.y = 2.6;
    burst(0, 1.5, 0, '#f3e9d7', 60, 5, 4.5);
    burst(0, 2, 0, '#d9a441', 40, 5, 4.5);
    $('menu').classList.add('hidden');
    updateHUD();
  }

  /* ---------- capture regression staging (#cap): white rook takes orange pawn ---------- */
  function capStaging() {
    mode = 'local';
    board = Array.from({ length: 8 }, () => Array(8).fill(null));
    board[2][4] = { t: 'P', c: O, m: false };   // orange pawn on e6 (victim)
    board[4][4] = { t: 'R', c: W, m: false };   // white rook on e4 (attacker)
    board[0][4] = { t: 'K', c: O, m: false };
    board[7][4] = { t: 'K', c: W, m: false };
    board[7][0] = { t: 'R', c: W, m: true };
    turn = W; ep = null; pliesPlayed = 0; history = [];
    plies = []; captured = { w: [], o: [] };
    gameOver = false; statusInfo = null; pendingPromo = null;
    cineOn = false;
    syncAllVisuals();
    $('menu').classList.add('hidden');
    statusInfo = gameStatus(board, turn, ep);
    updateHUD();
    const mv = legalMoves(board, 4, 4, ep).find(x => x.r === 2 && x.c === 4);
    if (mv) executeMove({ r: 4, c: 4 }, { r: 2, c: 4 }, mv, false, null);
  }

  /* ---------- boot ---------- */
  resetGameState();
  syncAllVisuals();
  statusInfo = gameStatus(board, turn, ep);
  updateHUD();
  if (location.hash.indexOf('sold') >= 0) soldStaging();
  else if (location.hash.indexOf('cap') >= 0) capStaging();
  else if (location.hash.indexOf('hostui') >= 0) {
    showMenu('host');
    $('codeDisplay').textContent = 'K7QX2M';
    $('linkBox').textContent = inviteLink('K7QX2M');
    setHostStatus('Waiting for your opponent… send them the link above.');
  } else if (DEMO) { soundOn = false; demo(); }
  const joinHash = location.hash.match(/^#join-([A-Za-z0-9]{6})/i);
  if (joinHash && location.hash.indexOf('sold') < 0 && location.hash.indexOf('cap') < 0) {
    showJoinCard(joinHash[1].toUpperCase(), true);
  }
  const hostAuto = location.hash.match(/^#hostauto-([A-Za-z0-9]{6})/i);
  if (hostAuto) hostOnline(hostAuto[1].toUpperCase());
  if (location.hash.indexOf('dbg') >= 0) {
    setInterval(() => {
      const el = $('errOverlay');
      el.style.display = 'block';
      el.textContent = 'DBG ' + JSON.stringify({
        menuHidden: $('menu').classList.contains('hidden'),
        wait: $('waitCard').style.display,
        code: net.code, connected: net.connected, mode: net.mode || mode,
        peerOpen: !!net.peerOpen, chip: $('turnText').textContent
      });
    }, 1000);
  }
  loop();
})();
}
