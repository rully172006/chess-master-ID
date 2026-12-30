(() => {
'use strict';
const $ = id => document.getElementById(id);
const pieceImg = (color, type) => `<img class="piece" src="assets/images/pieces/${color}${type.toUpperCase()}.svg" alt="">`;
const VALUE = { p:100, n:320, b:330, r:500, q:900, k:0 };
const NAME = { w:'Putih', b:'Hitam' };
const game = new Chess();
const score = { w:0, b:0, d:0 };
let selected = null, flipped = false, result = null, clock, last = Date.now();
let ticket = 0, thinking = false, engine = null, engineReady = false, engineTicket = null;

const vsAI = () => $('mode').value === 'pvc';
const aiTurn = () => vsAI() && game.turn() !== $('color').value;

/* ---------- Tampilan ---------- */
function render(animate) {
  const board = $('board');
  const history = game.history({ verbose:true });
  const prev = history[history.length - 1];
  const targets = selected ? game.moves({ square:selected, verbose:true }) : [];
  board.innerHTML = '';
  for (let i = 0; i < 64; i++) {
    const n = flipped ? 63 - i : i;
    const row = Math.floor(n / 8), col = n % 8;
    const name = 'abcdefgh'[col] + (8 - row);
    const piece = game.get(name);
    const sq = document.createElement('button');
    sq.className = 'sq ' + ((row + col) % 2 ? 'dark' : 'light');
    sq.dataset.square = name;
    sq.setAttribute('aria-label', name + (piece ? ' ' + NAME[piece.color] + ' ' + piece.type : ''));
    if (prev && (prev.from === name || prev.to === name)) sq.classList.add('last');
    if (selected === name) sq.classList.add('selected');
    if (piece && piece.type === 'k' && piece.color === game.turn() && game.in_check()) sq.classList.add('check');
    const target = targets.find(m => m.to === name);
    if (target) sq.classList.add('move', ...(target.captured ? ['capture'] : []));
    if (piece) sq.innerHTML = pieceImg(piece.color, piece.type);
    if (i % 8 === 0) sq.insertAdjacentHTML('beforeend', `<span class="coord rank">${name[1]}</span>`);
    if (i >= 56) sq.insertAdjacentHTML('beforeend', `<span class="coord file">${name[0]}</span>`);
    sq.onclick = () => click(name);
    board.appendChild(sq);
  }
  if (animate && prev) slide(prev);
  renderInfo();
}

function slide(move) {
  const from = document.querySelector(`[data-square="${move.from}"]`);
  const to = document.querySelector(`[data-square="${move.to}"]`);
  const piece = to.querySelector('.piece');
  if (!piece || !piece.animate) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  piece.animate([{ transform:`translate(${a.x - b.x}px, ${a.y - b.y}px)` }, { transform:'none' }], { duration:220, easing:'ease-out' });
}

const format = s => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
let time = { w:600, b:600 };

function renderClocks() {
  const bottom = flipped ? 'b' : 'w', top = flipped ? 'w' : 'b';
  [['top', top], ['bottom', bottom]].forEach(([id, c]) => {
    const who = vsAI() ? (c === $('color').value ? 'Anda' : 'Komputer') : 'Pemain';
    $(id).innerHTML = `<span class="avatar ${c}">${pieceImg(c, 'k')}</span><strong>${who} (${NAME[c]})</strong><b>${format(time[c])}</b>`;
    $(id).classList.toggle('active', !result && game.turn() === c);
  });
}

function renderEval() {
  // evaluate() bernilai dari sisi yang sedang jalan; ubah ke sisi Putih
  let pawns = (game.turn() === 'w' ? evaluate() : -evaluate()) / 100;
  if (result) pawns = result.winner === 'w' ? 99 : result.winner === 'b' ? -99 : 0;
  $('eval-fill').style.height = `${50 + 50 * Math.tanh(pawns / 5)}%`;
  $('eval-num').textContent = Math.abs(pawns) === 99 ? '' : Math.abs(pawns).toFixed(1);
  $('eval').classList.toggle('flipped', flipped);
}

function renderInfo() {
  renderClocks();
  renderEval();
  $('status').textContent = result ? result.text
    : `Giliran ${NAME[game.turn()]}${game.in_check() ? ' (Skak!)' : ''}${thinking ? ' • komputer berpikir…' : ''}`;
  $('score').textContent = `Putih ${score.w} • Hitam ${score.b} • Seri ${score.d}`;
  const moves = game.history();
  let html = '';
  for (let i = 0; i < moves.length; i += 2) html += `<li><span>${moves[i]}</span><span>${moves[i + 1] || ''}</span></li>`;
  $('history').innerHTML = html;
  $('history').scrollTop = $('history').scrollHeight;
  $('undo').disabled = !game.history().length;
  $('level').disabled = $('color').disabled = !vsAI();
}

/* ---------- Permainan ---------- */
function click(square) {
  if (result || thinking || aiTurn()) return;
  if (selected) {
    const move = game.moves({ square:selected, verbose:true }).find(m => m.to === square);
    if (move) {
      if (move.flags.includes('p')) return askPromotion(move);
      return play(move);
    }
  }
  const piece = game.get(square);
  selected = piece && piece.color === game.turn() && selected !== square ? square : null;
  render();
}

function askPromotion(move) {
  $('choices').innerHTML = '';
  ['q', 'r', 'b', 'n'].forEach(type => {
    const button = document.createElement('button');
    button.innerHTML = pieceImg(move.color, type);
    button.setAttribute('aria-label', type);
    button.onclick = () => { $('promo').hidden = true; play({ ...move, promotion:type }); };
    $('choices').appendChild(button);
  });
  $('promo').hidden = false;
}

function play(move) {
  tick();
  if (result || !game.move({ from:move.from, to:move.to, promotion:move.promotion || 'q' })) return;
  selected = null;
  checkEnd();
  render(true);
  askAI();
}

function finish(winner, reason) {
  result = { winner, text: winner === 'd' ? `Seri: ${reason}` : `${NAME[winner]} menang: ${reason}` };
  score[winner]++;
  stopAI();
}

function checkEnd() {
  if (game.in_checkmate()) finish(game.turn() === 'w' ? 'b' : 'w', 'skakmat');
  else if (game.in_stalemate()) finish('d', 'stalemate');
  else if (game.insufficient_material()) finish('d', 'bidak tidak cukup');
  else if (game.in_threefold_repetition()) finish('d', 'posisi berulang 3 kali');
  else if (game.in_draw()) finish('d', 'aturan 50 langkah');
}

function tick() {
  const now = Date.now(), spent = (now - last) / 1000;
  last = now;
  if (result || !game.history().length) return;
  const turn = game.turn();
  time[turn] = Math.max(0, time[turn] - spent);
  if (time[turn] === 0) {
    const other = turn === 'w' ? 'b' : 'w';
    const lone = game.board().flat().filter(p => p && p.color === other).length === 1;
    finish(lone ? 'd' : other, 'waktu habis');
    $('promo').hidden = true;
    selected = null;
    render();
  }
}

/* ---------- AI ---------- */
function evaluate() {
  let total = 0;
  game.board().forEach((row, r) => row.forEach((p, c) => {
    if (!p) return;
    const center = 14 - 2 * (Math.abs(3.5 - r) + Math.abs(3.5 - c));
    const bonus = p.type === 'k' ? -center : p.type === 'p' ? (p.color === 'w' ? 6 - r : r - 1) * 8 + center : center * 2;
    total += (p.color === 'w' ? 1 : -1) * (VALUE[p.type] + bonus);
  }));
  return game.turn() === 'w' ? total : -total;
}

const ordered = () => game.moves().sort((a, b) => /[x=+]/.test(b) - /[x=+]/.test(a));

function search(depth, alpha, beta) {
  const moves = ordered();
  if (!moves.length) return game.in_check() ? -100000 - depth : 0;
  if (game.insufficient_material()) return 0;
  if (!depth) return evaluate();
  for (const m of moves) {
    game.move(m);
    const value = -search(depth - 1, -beta, -alpha);
    game.undo();
    if (value >= beta) return beta;
    if (value > alpha) alpha = value;
  }
  return alpha;
}

function localMove(level) {
  const moves = ordered();
  const random = list => list[Math.floor(Math.random() * list.length)];
  if (level === 'easy') {
    const captures = moves.filter(m => m.includes('x'));
    return random(captures.length && Math.random() < 0.6 ? captures : moves);
  }
  const depth = level === 'hard' ? 3 : 2;
  let best = -Infinity, choice = moves[0];
  for (const m of moves.sort(() => Math.random() - 0.5)) {
    game.move(m);
    const value = -search(depth - 1, -Infinity, -best);
    game.undo();
    if (value > best) { best = value; choice = m; }
  }
  return choice;
}

function startEngine() {
  const fail = () => { engine = null; engineReady = false; $('engine').textContent = 'Stockfish tidak aktif: Hard memakai AI cadangan. Jalankan lewat XAMPP/Live Server.'; if (engineTicket !== null) { engineTicket = null; fallback(ticket); } };
  try {
    engine = new Worker('assets/js/stockfish.js');
    engine.onerror = e => { e.preventDefault(); fail(); };
    engine.onmessage = e => {
      const line = String(e.data);
      if (line === 'uciok') { engineReady = true; $('engine').textContent = 'Stockfish siap (dipakai pada Hard).'; }
      if (!line.startsWith('bestmove') || engineTicket === null) return;
      const id = engineTicket, uci = line.split(' ')[1];
      engineTicket = null;
      if (id !== ticket) return askAI();
      thinking = false;
      play({ from:uci.slice(0, 2), to:uci.slice(2, 4), promotion:uci[4] });
    };
    engine.postMessage('uci');
  } catch (error) { fail(); }
}

function fallback(id) {
  setTimeout(() => {
    if (id !== ticket || result) return;
    const san = localMove($('level').value);
    const move = game.move(san);
    game.undo();
    thinking = false;
    play(move);
  }, 300);
}

function askAI() {
  if (result || !aiTurn()) return;
  thinking = true;
  renderInfo();
  if ($('level').value === 'hard' && engine && engineReady) {
    if (engineTicket !== null) return; // tunggu pencarian lama selesai
    engineTicket = ticket;
    engine.postMessage('position fen ' + game.fen());
    engine.postMessage('go movetime 1000');
  } else fallback(ticket);
}

function stopAI() {
  ticket++;
  thinking = false;
  if (engine && engineTicket !== null) engine.postMessage('stop');
}

/* ---------- Kontrol ---------- */
document.querySelectorAll('[data-tab]').forEach(button => button.onclick = () => {
  document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b === button));
  ['game', 'settings'].forEach(t => $('tab-' + t).hidden = t !== button.dataset.tab);
});
function restart() {
  stopAI();
  game.reset();
  selected = result = null;
  $('promo').hidden = true;
  time = { w:+$('time').value, b:+$('time').value };
  last = Date.now();
  flipped = vsAI() && $('color').value === 'b';
  render();
  askAI();
}

$('undo').onclick = () => {
  stopAI();
  if (result) { score[result.winner]--; result = null; }
  $('promo').hidden = true;
  game.undo();
  if (aiTurn()) game.undo();
  ['w', 'b'].forEach(c => { if (time[c] === 0) time[c] = 30; });
  selected = null;
  last = Date.now();
  render();
  askAI();
};
$('restart').onclick = restart;
$('flip').onclick = () => { flipped = !flipped; render(); };
['mode', 'color', 'time'].forEach(id => $(id).onchange = restart);
$('level').onchange = () => { stopAI(); render(); askAI(); };
$('promo').onclick = e => { if (e.target === $('promo')) $('promo').hidden = true; };

startEngine();
restart();
clock = setInterval(() => { tick(); renderClocks(); }, 200);
// Dipakai untuk pengujian dari Console: chessMaster.load(fen)
window.chessMaster = { game, load(fen) { stopAI(); result = selected = null; game.load(fen); render(); askAI(); } };
})();
