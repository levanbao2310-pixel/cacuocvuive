'use strict';
/* ============ CẤU HÌNH (dễ chỉnh sửa) ============ */
const START_BAL = 60000, WIN_RATE = 0.97, KEY = 'cuocvui_v1';
const DEALER_IMG = 'assets/dealer.png';                       // ảnh nhân vật lắc bát
const SPEC_IMGS = Array.from({length:9 }, (_, i) => `assets/char${i + 1}.png`); // 10 người xem
const CHIPS = [10000, 20000, 50000, 100000, 200000, 500000];
const NAMES = ['','','','','','','',''];
const LINES = {
  idle: ['Hôm nay vui quá!','All in tài cho tao!','Xỉu rồi bọn ngu!','All xỉu mua nhà','Bẻ xỉu rồi bọn ngu!','Nghe tao all xỉu','tài nha ae',' xỉu thì chết đi','all tài là húp','bọn ngu đặt tài ăn lồn','đặt xỉu là húp nhé','tài 13','xỉu 9 nhé ae'],
  tense: ['Mở đi mở đi!','Ra xỉu đi mà ','Tàiiii','Tài húp nhé','tài ơi cứu tao','xỉu ơi cứuu','bọn l ngu'],
  tai: ['Địt mẹ lại tài! 🎉','Tài cứu mạng tao rồi','Húpppp'],
  xiu: ['Húp xỉu! 🎉','All xỉu về bờ','Tao nói xỉu mà ','húp xỉu nhé'],
lose: [
  'Trời ơi!',
  'Bán nhà...',
  'lại bẻ địt mẹ nhà cái',
  'bẻ cầu cái lồn má mày',
  'game lồn',
  'bỏ đi ae đừng chơi nữa'
]
};
const POS = [
  [12, 18], [50, -10], [88, 18],
  [8, 50], [92, 50],
  [12, 85], [88, 85],
  [35, 92], [65, 92]
];
const PIPS = {1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};

/* ============ TIỆN ÍCH ============ */
const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('vi-VN');
const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = a => a[rnd(0, a.length - 1)];
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* Ảnh dự phòng (SVG) khi ảnh không tải được */
function fallback(seed) {
  const H = ['#2b2b3a','#7b2cff','#ff4fa3','#ffd34f','#3be3ff','#e8e8f0','#ff6a3d','#3dff9a','#5a3df0','#c0392b'];
  const C = ['#7b2cff','#c0143c','#0b7285','#d99100','#2b8a3e','#a61e4d','#364fc7','#e8590c','#5f3dc4','#1864ab'];
  const s = ['#ffe0c8','#f6cfae','#fbd8c4'][seed % 3], h = H[seed % 10], c = C[(seed * 3 + 1) % 10];
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 140'><path d='M8 140Q12 92 50 90Q88 92 92 140Z' fill='${c}'/><rect x='42' y='76' width='16' height='18' fill='${s}'/><ellipse cx='50' cy='52' rx='28' ry='32' fill='${s}'/><path d='M20 52Q16 10 50 10Q84 10 80 52Q70 28 50 28Q30 28 20 52Z' fill='${h}'/><ellipse cx='38' cy='54' rx='4' ry='6.5' fill='#222'/><ellipse cx='62' cy='54' rx='4' ry='6.5' fill='#222'/><circle cx='39.5' cy='51.5' r='1.6' fill='#fff'/><circle cx='63.5' cy='51.5' r='1.6' fill='#fff'/><path d='M42 70Q50 77 58 70' stroke='#b03' fill='none' stroke-width='2.2'/></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
function setImg(img, src, seed) { img.onerror = () => { img.onerror = null; img.src = fallback(seed); }; img.src = src; }

/* ============ TRẠNG THÁI ============ */
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && typeof d.bal === 'number') return d; } catch (e) {}
  return { bal: START_BAL, hist: [], stats: { tai: 0, xiu: 0 } };
}
let S = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
let phase = 'betting';            // betting | shaking | waiting | result
let side = null, bet = 100, soundOn = true;
let bot = { tai: {n: 0, sum: 0}, xiu: {n: 0, sum: 0} };
let diceVals = [1, 1, 1], tickId = 0;
const specs = [];

/* ============ ÂM THANH ============ */
let AC = null;
function beep(f, d = .08, type = 'square', v = .06, delay = 0) {
  if (!soundOn) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + delay;
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d);
  } catch (e) {}
}
const sndShake = () => beep(120 + rnd(0, 200), .06, 'sawtooth', .05);
const sndDice = () => [0, .09, .18].forEach(d => beep(300 + rnd(0, 300), .05, 'triangle', .08, d));
const sndWin = () => [523, 659, 784, 1047].forEach((f, i) => beep(f, .25, 'sine', .1, i * .12));
const sndLose = () => [330, 262, 196].forEach((f, i) => beep(f, .3, 'sawtooth', .06, i * .15));
const SPEC_SPACING = 10

/* ============ KHỞI TẠO GIAO DIỆN ============ */
function buildStage() {
  setImg($('dealer').querySelector('img'), DEALER_IMG, 99);
  const names = NAMES.slice().sort(() => Math.random() - .5).slice(0, 10);
  POS.forEach((p, i) => {
    const el = document.createElement('div');
    el.className = 'spec';
    el.style.left = p[0] + '%';
    el.style.top = p[1] + '%';
    el.innerHTML = '<div class="bub"></div><img alt=""><div class="nm"></div>';
    el.querySelector('.nm').textContent = names[i];
    setImg(el.querySelector('img'), SPEC_IMGS[i], i);
    el.style.animationDelay = (i * .2) + 's';
    $('spectators').appendChild(el);
    specs.push({ el, name: names[i], pick: 'tai', t: 0 });
  });
}
function say(s, text, ms = 2500) {
  const b = s.el.querySelector('.bub'); b.textContent = text; b.classList.add('on');
  clearTimeout(s.t); s.t = setTimeout(() => b.classList.remove('on'), ms);
}
function react(cls, ms) {
  specs.forEach(s => { s.el.classList.remove('clap','cheer','shock','tense'); void s.el.offsetWidth; if (cls) s.el.classList.add(cls); });
  if (cls) setTimeout(() => specs.forEach(s => s.el.classList.remove(cls)), ms);
}
function chatter() {
  if (phase === 'shaking' || phase === 'waiting') { const s = pick(specs); say(s, pick(LINES.tense)); }
  else if (phase === 'betting') { const s = pick(specs); say(s, pick(LINES.idle)); }
}
function toast(msg, cls = '', ms = 2500) {
  const t = $('toast'); t.textContent = msg; t.className = 'on ' + cls;
  clearTimeout(t._t); t._t = setTimeout(() => t.className = '', ms);
}
function setDie(el, v) { el.innerHTML = Array.from({length: 9}, (_, i) => `<i class="${PIPS[v].includes(i) ? 'on' : ''}"></i>`).join(''); }
function render() {
  $('bal').textContent = fmt(S.bal);
  const mt = side === 'tai' ? bet : 0, mx = side === 'xiu' ? bet : 0;
  $('mineTai').textContent = fmt(mt); $('mineXiu').textContent = fmt(mx);
  $('cntTai').textContent = bot.tai.n + (mt ? 1 : 0); $('cntXiu').textContent = bot.xiu.n + (mx ? 1 : 0);
  $('sumTai').textContent = fmt(bot.tai.sum + mt); $('sumXiu').textContent = fmt(bot.xiu.sum + mx);
  $('tai').classList.toggle('sel', side === 'tai'); $('xiu').classList.toggle('sel', side === 'xiu');
  const open = phase === 'betting';
  ['tai','xiu'].forEach(k => $(k).classList.toggle('locked', !open));
  $('btnMinus').disabled = !open; $('btnPlus').disabled = !open;
  $('btnReset').disabled = (phase === 'shaking' || phase === 'waiting');
  $('betInput').disabled = !open; $('btnStart').disabled = !open;
  document.querySelectorAll('.chip').forEach(c => { c.disabled = !open; c.classList.toggle('on', +c.dataset.v === bet); });
  $('betInput').value = bet;
  const t = S.stats.tai + S.stats.xiu || 1;
  $('stTai').textContent = S.stats.tai; $('stXiu').textContent = S.stats.xiu;
  $('pcTai').textContent = Math.round(S.stats.tai * 100 / t); $('pcXiu').textContent = Math.round(S.stats.xiu * 100 / t);
  $('history').innerHTML = S.hist.slice(0, 10).map(h =>
    `<span class="h ${h.r}">${h.d.join('-')} = <b>${h.t}</b> ${h.r === 'tai' ? 'TÀI' : 'XỈU'}</span>`).join('') || '<span style="opacity:.6">Chưa có lượt nào</span>';
}
function clampBet() {
  bet = Math.floor(+bet) || 1;
  if (bet < 1) bet = 1;
  if (bet > S.bal) bet = Math.max(1, S.bal);
}

/* ============ VÒNG CHƠI ============ */
function newRound() {
  bowlOpened = false;
isDraggingBowl = false;
  phase = 'betting'; side = null; clampBet();
  bot = { tai: {n: rnd(8, 30), sum: rnd(20, 90) * 1000}, xiu: {n: rnd(8, 30), sum: rnd(20, 90) * 1000} };
  $('total').className = ''; $('bowl').className = '';
  document.querySelectorAll('.die').forEach(d => d.classList.remove('show','roll'));
  react(null); $('status').textContent = S.bal <= 0 ? 'Hết điểm! Nhấn "Chơi lại" để bắt đầu lại' : 'Chọn TÀI hoặc XỈU rồi nhấn BẮT ĐẦU';
  $('timer').textContent = ''; render();
}
async function countdown(sec, label) {
  const id = ++tickId;
  for (let s = sec; s > 0; s--) { if (id !== tickId) return false; $('timer').textContent = `${label} ${s}s`; await sleep(1000); }
  $('timer').textContent = ''; return id === tickId;
}

async function start() {
  if (phase !== 'betting') return;
  clampBet();
  if (S.bal <= 0) return toast('Bạn đã hết điểm ảo! Hãy nhấn "Chơi lại".', 'lose');
  if (!side) return toast('Hãy chọn TÀI hoặc XỈU trước!');
  if (bet < 1 || bet > S.bal) return toast('Số điểm đặt không hợp lệ!');

  phase = 'shaking';
  render();

  specs.forEach(s => s.pick = Math.random() < .5 ? 'tai' : 'xiu');

  $('status').textContent = 'Đang lắc bát...';
  $('bowl').className = 'shake';
  $('dealer').classList.add('shaking');
  react('tense', 5000);

  const iv = setInterval(sndShake, 150);
  await countdown(3, 'Lắc bát');
  clearInterval(iv);

  // Tạo kết quả xúc xắc
  diceVals = [rnd(1, 6), rnd(1, 6), rnd(1, 6)];

  $('dealer').classList.remove('shaking');
  react(null);

  // XÚC XẮC XOAY TRƯỚC
  const dice = document.querySelectorAll('.die');
  dice.forEach((d, i) => {
    setDie(d, diceVals[i]);
    d.classList.add('show', 'roll');
  });

  $('status').textContent = '🎲 Xúc xắc đang xoay...';
  sndDice();

  const rv = setInterval(() => {
    dice.forEach(d => setDie(d, rnd(1, 6)));
    beep(400 + rnd(0, 200), .04, 'triangle', .05);
  }, 80);

  await sleep(1500);
  clearInterval(rv);

  // Xúc xắc dừng ở kết quả cuối cùng
  dice.forEach((d, i) => {
    d.classList.remove('roll');
    setDie(d, diceVals[i]);
  });

  // Chỉ cho phép kéo bát sau khi xúc xắc xoay xong
  phase = 'waiting';
  $('bowl').className = 'ready';
  $('status').textContent = '👆 Xúc xắc đã dừng! Kéo bát để mở!';
}

async function openBowl() {
  if (phase !== 'waiting') return;

  phase = 'result';

  const total = diceVals.reduce((a, b) => a + b, 0);
  const res = total >= 11 ? 'tai' : 'xiu';

  // Mở bát, không xoay xúc xắc lại
  $('bowl').className = 'open';

  $('flash').classList.remove('go');
  void $('flash').offsetWidth;
  $('flash').classList.add('go');

  await sleep(500);

  const dice = document.querySelectorAll('.die');
  dice.forEach((d, i) => {
    d.classList.add('show');
    d.classList.remove('roll');
    setDie(d, diceVals[i]);
  });

  const t = $('total');
  t.innerHTML = `${total}<small>${res === 'tai' ? 'TÀI' : 'XỈU'}</small>`;
  t.className = res + ' show';

  $('status').textContent =
    `Kết quả: ${diceVals.join(' - ')} = ${total} → ${res === 'tai' ? 'TÀI' : 'XỈU'}`;

  // Cập nhật điểm
  const won = side === res;
  const delta = won ? Math.round(bet * WIN_RATE) : -bet;

  S.bal += delta;
  S.stats[res]++;
  S.hist.unshift({ d: diceVals.slice(), t: total, r: res });
  S.hist = S.hist.slice(0, 10);
  save();

  toast(
    won ? `🎉 THẮNG! +${fmt(delta)} điểm` : `😢 THUA! −${fmt(bet)} điểm`,
    won ? 'win' : 'lose'
  );

  won ? sndWin() : sndLose();

  confetti(
    res === 'tai'
      ? ['#ffd34f', '#ff3b3b', '#fff3b0']
      : ['#3be3ff', '#7b2cff', '#c9b3ff']
  );

  // Phản ứng khán giả
  specs.forEach((s, i) => {
    const ok = s.pick === res;
    s.el.classList.remove('clap', 'cheer', 'shock', 'tense');
    void s.el.offsetWidth;
    s.el.classList.add(ok ? (i % 2 ? 'cheer' : 'clap') : 'shock');
    say(s, ok ? pick(LINES[res]) : pick(LINES.lose), ok ? 2500 : 5000);
  });

  render();

  if (!(await countdown(5, 'Lượt mới sau'))) return;
  newRound();
}

/* ============ PHÁO SÁNG ============ */
const cv = $('fx'), cx = cv.getContext('2d'); let parts = [], raf = 0;
function confetti(cols) {
  cv.width = cv.clientWidth; cv.height = cv.clientHeight;
  for (let i = 0; i < 140; i++) parts.push({ x: cv.width / 2, y: cv.height * .5, vx: (Math.random() - .5) * 14, vy: -Math.random() * 12 - 2,
    r: 2 + Math.random() * 4, c: pick(cols), life: 70 + rnd(0, 50) });
  if (!raf) raf = requestAnimationFrame(loop);
}
function loop() {
  cx.clearRect(0, 0, cv.width, cv.height);
  parts = parts.filter(p => p.life-- > 0);
  parts.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .35; cx.globalAlpha = Math.min(1, p.life / 30); cx.fillStyle = p.c;
    cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill(); });
  raf = parts.length ? requestAnimationFrame(loop) : 0;
  if (!raf) cx.clearRect(0, 0, cv.width, cv.height);
}

/* ============ SỰ KIỆN ============ */
function selectSide(s) { if (phase !== 'betting') return; side = s; render(); }
$('tai').onclick = () => selectSide('tai');
$('xiu').onclick = () => selectSide('xiu');


// ============ TỰ KÉO BÁT ĐỂ MỞ ============

const bowl = $('bowl');

let dragStartX = 0;
let dragStartY = 0;
let isDraggingBowl = false;
let bowlOpened = false;

// BẮT ĐẦU KÉO
bowl.addEventListener('pointerdown', function(e) {
    if (phase !== 'waiting' || bowlOpened) return;

    e.preventDefault();

    isDraggingBowl = true;

    dragStartX = e.clientX;
    dragStartY = e.clientY;

    bowl.classList.add('dragging');

    bowl.setPointerCapture(e.pointerId);
});

// KÉO BÁT DI CHUYỂN TỪ TỪ THEO TAY
bowl.addEventListener('pointermove', function(e) {
    if (!isDraggingBowl || phase !== 'waiting' || bowlOpened) return;

    e.preventDefault();

    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;

    // Giới hạn chuyển động để kéo mượt hơn
    const moveX = Math.max(-180, Math.min(180, dx * 0.85));
    const moveY = Math.max(-180, Math.min(180, dy * 0.85));

    bowl.style.setProperty('--drag-x', moveX + 'px');
    bowl.style.setProperty('--drag-y', moveY + 'px');
    bowl.style.setProperty('--drag-rotate', (dx * 0.04) + 'deg');

    // Phải tự kéo đủ 140px mới mở bát
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance >= 140) {
        isDraggingBowl = false;
        bowlOpened = true;

        bowl.classList.remove('dragging');
        bowl.style.removeProperty('--drag-x');
        bowl.style.removeProperty('--drag-y');
        bowl.style.removeProperty('--drag-rotate');

        openBowl();
    }
});

// THẢ CHUỘT HOẶC NGÓN TAY
function stopBowlDrag() {
    if (!isDraggingBowl) return;

    isDraggingBowl = false;

    bowl.classList.remove('dragging');

    bowl.style.removeProperty('--drag-x');
    bowl.style.removeProperty('--drag-y');
    bowl.style.removeProperty('--drag-rotate');
}

bowl.addEventListener('pointerup', stopBowlDrag);
bowl.addEventListener('pointercancel', stopBowlDrag);
bowl.addEventListener('lostpointercapture', stopBowlDrag);


$('btnStart').onclick = start;
$('btnMinus').onclick = () => { if (phase !== 'betting') return; bet = Math.max(1, bet - 50); clampBet(); render(); };
$('btnPlus').onclick = () => { if (phase !== 'betting') return; bet += 50; clampBet(); render(); };
$('betInput').onchange = e => { if (phase !== 'betting') return; bet = +e.target.value; clampBet(); render(); };
CHIPS.forEach(v => {
  const b = document.createElement('button'); b.className = 'chip'; b.dataset.v = v; b.textContent = v;
  b.onclick = () => { if (phase !== 'betting') return; bet = v; clampBet(); render(); };
  $('chips').appendChild(b);
});
$('btnSound').onclick = () => { soundOn = !soundOn; $('btnSound').textContent = soundOn ? '🔊' : '🔇'; };
$('btnFs').onclick = () => {
  if (!document.fullscreenElement) (document.documentElement.requestFullscreen || (() => {})).call(document.documentElement);
  else document.exitFullscreen();
};
$('btnReset').onclick = () => {
  if (phase === 'shaking' || phase === 'waiting') return toast('Hãy hoàn tất lượt hiện tại trước!');
  if (!confirm('Chơi lại từ đầu? Điểm sẽ về 60.000 và lịch sử bị xóa.')) return;
  tickId++; S = { bal: START_BAL, hist: [], stats: { tai: 0, xiu: 0 } }; bet = 100; save(); newRound(); toast('Đã đặt lại trò chơi!');
};
window.addEventListener('resize', () => { cv.width = cv.clientWidth; cv.height = cv.clientHeight; });
setInterval(() => { if (phase === 'betting') {
  bot.tai.n += rnd(0, 3); bot.xiu.n += rnd(0, 3); bot.tai.sum += rnd(0, 3) * rnd(1, 10) * 100; bot.xiu.sum += rnd(0, 3) * rnd(1, 10) * 100; render(); } }, 1000);
setInterval(chatter, 2200);

/* ============ CHẠY ============ */
buildStage(); newRound();
