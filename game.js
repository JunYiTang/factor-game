// ===== Configuration =====
const DIFFICULTY = {
  easy:   { label: '新手', targets: [12, 15, 16, 18, 20, 8, 10, 14, 9, 6],   gridSize: 20, timerSec: 0 },
  medium: { label: '進階', targets: [24, 30, 36, 40, 48, 28, 32, 42, 45, 50], gridSize: 25, timerSec: 0 },
  hard:   { label: '挑戰', targets: [60, 72, 84, 90, 96, 56, 64, 80, 48, 36], gridSize: 32, timerSec: 90 },
};
const ROW_COLORS = ['#FF6B6B','#4ECDC4','#FFD93D','#6BCB77','#A29BFE','#FD79A8','#74B9FF','#FF9F43','#00CEC9','#E17055'];

// ===== State =====
const state = {
  mode: 1,
  difficulty: 'easy',
  targetNumber: 0,
  allFactors: [],
  foundFactors: [],
  score: 0,
  level: 1,
  timerInterval: null,
  timeLeft: 0,
  usedTargets: [],
  eduPending: null,   // { chosen, target, isCorrect } — show modal after click animation
};

// ===== Math helpers =====
function getFactors(n) {
  const f = [];
  for (let i = 1; i <= n; i++) { if (n % i === 0) f.push(i); }
  return f;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function generateCandidates(target, size) {
  const factors = getFactors(target);
  const maxRange = Math.min(target, 60);
  const nonFactors = [];
  for (let i = 1; i <= maxRange; i++) {
    if (!factors.includes(i)) nonFactors.push(i);
  }
  const fill = shuffle(nonFactors).slice(0, Math.max(0, size - factors.length));
  return shuffle([...factors, ...fill]);
}

// ===== Init =====
function initGame() {
  state.score = parseInt(localStorage.getItem('factorGame_best') || '0');
  updateScoreUI();
  newRound();
  setupTutCanvas();
}

// ===== Round management =====
function newRound() {
  clearTimer();
  state.foundFactors = [];

  const cfg = DIFFICULTY[state.difficulty];
  const available = cfg.targets.filter(t => !state.usedTargets.includes(t));
  if (available.length === 0) state.usedTargets = [];
  state.targetNumber = pick(available.length ? available : cfg.targets);
  state.usedTargets.push(state.targetNumber);
  state.allFactors = getFactors(state.targetNumber);

  updateTargetUI();

  if (state.mode === 1) {
    renderMode1();
  } else {
    renderMode2();
  }

  if (cfg.timerSec > 0) startTimer(cfg.timerSec);
}

function nextRound() {
  hideOverlay('cel-overlay');
  state.level++;
  document.getElementById('level').textContent = state.level;
  newRound();
}

// ===== Mode switching =====
function switchMode(m) {
  state.mode = m;
  document.getElementById('mode1-btn').classList.toggle('active', m === 1);
  document.getElementById('mode2-btn').classList.toggle('active', m === 2);
  document.getElementById('mode1-area').classList.toggle('hidden', m !== 1);
  document.getElementById('mode2-area').classList.toggle('hidden', m !== 2);
  state.usedTargets = [];
  newRound();
}

function setDifficulty(diff) {
  state.difficulty = diff;
  document.querySelectorAll('.diff-btn').forEach(b => b.classList.toggle('active', b.dataset.diff === diff));
  clearTimer();
  document.getElementById('timer-bar').classList.add('hidden');
  state.usedTargets = [];
  state.level = 1;
  document.getElementById('level').textContent = '1';
  newRound();
}

// ===== UI helpers =====
function updateTargetUI() {
  document.getElementById('target-number').textContent = state.targetNumber;
}

function updateScoreUI() {
  document.getElementById('score').textContent = state.score;
  const best = parseInt(localStorage.getItem('factorGame_best') || '0');
  document.getElementById('best-score').textContent = Math.max(best, state.score);
}

function addScore(pts) {
  state.score += pts;
  updateScoreUI();
  const best = parseInt(localStorage.getItem('factorGame_best') || '0');
  if (state.score > best) localStorage.setItem('factorGame_best', state.score);
}

// ===== Mode 1: Find Factors =====
function renderMode1() {
  const cfg = DIFFICULTY[state.difficulty];
  const candidates = generateCandidates(state.targetNumber, cfg.gridSize);
  const grid = document.getElementById('number-grid');
  grid.innerHTML = '';

  candidates.forEach(n => {
    const btn = document.createElement('button');
    btn.className = 'num-btn';
    btn.textContent = n;
    btn.dataset.num = n;
    btn.onclick = () => handleNumberClick(n, btn);
    grid.appendChild(btn);
  });

  updateProgress();
  document.getElementById('found-list').innerHTML = '';
}

function handleNumberClick(n, btn) {
  if (btn.classList.contains('found') || btn.classList.contains('wrong')) return;

  const isCorrect = state.targetNumber % n === 0;

  if (isCorrect) {
    btn.classList.add('found');
    btn.disabled = true;
    state.foundFactors.push(n);
    addScore(10);
    addFoundTag(n);
    updateProgress();
    fireParticles(btn);

    state.eduPending = { chosen: n, target: state.targetNumber, isCorrect: true };
    setTimeout(() => {
      showEduModal(state.eduPending);
      state.eduPending = null;
    }, 250);

    if (state.foundFactors.length === state.allFactors.length) {
      setTimeout(() => {
        closeEduModal(true);
      }, 2400);
    }
  } else {
    btn.classList.add('wrong');
    setTimeout(() => btn.classList.remove('wrong'), 500);
    state.eduPending = { chosen: n, target: state.targetNumber, isCorrect: false };
    setTimeout(() => {
      showEduModal(state.eduPending);
      state.eduPending = null;
    }, 250);
  }
}

function updateProgress() {
  const found = state.foundFactors.length;
  const total = state.allFactors.length;
  document.getElementById('found-count').textContent = found;
  document.getElementById('total-count').textContent = total;
  const pct = total > 0 ? (found / total) * 100 : 0;
  document.getElementById('progress-fill').style.width = pct + '%';
}

function addFoundTag(n) {
  const tag = document.createElement('span');
  tag.className = 'found-tag';
  tag.textContent = n;
  document.getElementById('found-list').appendChild(tag);
}

// ===== Mode 2: Factor Pair =====
function renderMode2() {
  const factors = state.allFactors.filter(f => f !== 1 && f !== state.targetNumber);
  if (factors.length === 0) {
    newRound();
    return;
  }
  const factor = pick(factors);
  const answer = state.targetNumber / factor;

  document.getElementById('m2-factor').textContent = factor;
  document.getElementById('m2-target').textContent = state.targetNumber;
  document.getElementById('m2-factor-b').textContent = factor;
  document.getElementById('m2-target-b').textContent = state.targetNumber;

  const choices = generateMode2Choices(answer, state.targetNumber);
  const grid = document.getElementById('choices-grid');
  grid.innerHTML = '';

  choices.forEach(c => {
    const btn = document.createElement('button');
    btn.className = 'choice-btn';
    btn.textContent = c;
    btn.onclick = () => handleChoiceClick(c, answer, factor, btn);
    grid.appendChild(btn);
  });
}

function generateMode2Choices(answer, target) {
  const wrong = new Set();
  let attempts = 0;
  while (wrong.size < 3 && attempts < 100) {
    attempts++;
    const delta = Math.floor(Math.random() * 6) + 1;
    const sign = Math.random() < 0.5 ? 1 : -1;
    const w = answer + sign * delta;
    if (w > 0 && w !== answer && !wrong.has(w)) wrong.add(w);
  }
  return shuffle([answer, ...[...wrong]]);
}

function handleChoiceClick(chosen, answer, factor, btn) {
  document.querySelectorAll('.choice-btn').forEach(b => b.disabled = true);
  const isCorrect = chosen === answer;
  btn.classList.add(isCorrect ? 'correct' : 'wrong');

  if (isCorrect) {
    addScore(15);
    fireParticles(btn);
    eduCloseCallback = () => setTimeout(showCelebrationMode2, 400);
  } else {
    document.querySelectorAll('.choice-btn').forEach(b => {
      if (+b.textContent === answer) b.classList.add('correct');
    });
    eduCloseCallback = () => renderMode2();
  }

  setTimeout(() => {
    showEduModal({ chosen: factor, target: state.targetNumber, isCorrect: true, pairAnswer: answer, userCorrect: isCorrect, userChosen: chosen });
  }, 300);
}

function showCelebrationMode2() {
  showCelebration(true, 15);
}

// ===== Educational Modal =====
function showEduModal({ chosen, target, isCorrect, pairAnswer, userCorrect = true, userChosen }) {
  const isMode2 = pairAnswer !== undefined;
  const quotient = Math.floor(target / chosen);
  const remainder = target % chosen;

  const header = document.getElementById('modal-header');
  const eq     = document.getElementById('modal-eq');
  const sub    = document.getElementById('modal-sub');
  const conc   = document.getElementById('modal-conclusion');
  const legend = document.getElementById('canvas-legend');

  if (isMode2 && !userCorrect) {
    // mode 2 答錯：說明錯誤，再給出正確答案
    const wrongProduct = chosen * userChosen;
    header.textContent = '❌ 答錯了！';
    header.className = 'modal-header bad';
    eq.textContent = `${chosen} × ${userChosen} = ${wrongProduct}`;
    sub.textContent = `${wrongProduct} ≠ ${target}，答錯了！`;
    conc.innerHTML = `正確答案：${chosen} × ${pairAnswer} = ${target} ✓\n${chosen} 和 ${pairAnswer} 都是 ${target} 的因數`;
    conc.className = 'modal-conclusion';
    const rows = chosen;
    const cols = pairAnswer;
    legend.innerHTML = `<span style="color:var(--text-light)">正確排列：每排 ${cols} 個，共 ${rows} 排，合計 ${target} 個</span>`;
    setTimeout(() => animateRectangle('rect-canvas', rows, cols, true, 0), 100);
  } else if (isCorrect) {
    header.textContent = isMode2 ? '✅ 正確！' : '✅ 找到了！';
    header.className = 'modal-header ok';
    eq.textContent = `${target} ÷ ${chosen} = ${target / chosen}`;
    sub.textContent = '整除，沒有餘數！';
    if (isMode2) {
      conc.textContent = `所以 ${chosen} × ${target / chosen} = ${target}\n${chosen} 和 ${target / chosen} 都是 ${target} 的因數 ✓`;
    } else {
      conc.textContent = `所以 ${chosen} 是 ${target} 的因數 ✓\n${chosen} × ${target / chosen} = ${target}`;
    }
    conc.className = 'modal-conclusion';

    const rows = chosen;
    const cols = target / chosen;
    legend.innerHTML = `<span style="color:var(--text-light)">每排 ${cols} 個，共 ${rows} 排，合計 ${target} 個</span>`;
    setTimeout(() => animateRectangle('rect-canvas', rows, cols, true, 0), 100);
  } else {
    header.textContent = '❌ 不是因數';
    header.className = 'modal-header bad';
    eq.textContent = `${target} ÷ ${chosen} = ${quotient} … 餘 ${remainder}`;
    sub.textContent = `有餘數 ${remainder}，無法整除！`;
    conc.textContent = `所以 ${chosen} 不是 ${target} 的因數 ✗\n試著排排看，就能看出為什麼`;
    conc.className = 'modal-conclusion bad-conclusion';

    const rows = quotient;
    const cols = chosen;
    legend.innerHTML = `<span style="color:var(--danger)">每排 ${cols} 個，能排 ${rows} 排，但還剩 ${remainder} 個塞不滿！</span>`;
    setTimeout(() => animateRectangle('rect-canvas', rows, cols, false, remainder), 100);
  }

  showOverlay('edu-overlay');
}

let eduCloseCallback = null;

function closeEduModal(checkCompletion = false) {
  hideOverlay('edu-overlay');
  if (checkCompletion) {
    checkAllFound();
  }
  if (eduCloseCallback) {
    const cb = eduCloseCallback;
    eduCloseCallback = null;
    cb();
  }
}

function checkAllFound() {
  if (state.mode !== 1) return;
  if (state.foundFactors.length === state.allFactors.length) {
    setTimeout(() => showCelebration(true), 300);
  }
}

// ===== Canvas Rectangle Animation =====
function animateRectangle(canvasId, rows, cols, isCorrect, remainder) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const CW = canvas.width, CH = canvas.height;
  ctx.clearRect(0, 0, CW, CH);

  const PAD = 14;
  const W = CW - PAD * 2;
  const H = CH - PAD * 2;

  const totalRows = isCorrect ? rows : rows + (remainder > 0 ? 1 : 0);
  const totalCols = cols;

  let cellSize = Math.min(W / totalCols, H / totalRows);
  cellSize = Math.max(6, Math.min(38, cellSize));

  const gridW = totalCols * cellSize;
  const gridH = totalRows * cellSize;
  const startX = PAD + (W - gridW) / 2;
  const startY = PAD + (H - gridH) / 2;

  const totalComplete = rows * cols;
  const totalCells = isCorrect ? totalComplete : totalComplete + remainder;
  const gap = Math.max(1, Math.min(3, cellSize * 0.08));
  const r = Math.max(1, cellSize * 0.18);

  let idx = 0;
  const delay = Math.max(15, Math.min(70, 900 / totalCells));

  const timer = setInterval(() => {
    if (idx >= totalCells) { clearInterval(timer); return; }

    const isLeftover = !isCorrect && idx >= totalComplete;
    let row, col;
    if (isLeftover) {
      row = rows;
      col = idx - totalComplete;
    } else {
      row = Math.floor(idx / totalCols);
      col = idx % totalCols;
    }

    const x = startX + col * cellSize + gap / 2;
    const y = startY + row * cellSize + gap / 2;
    const sz = cellSize - gap;

    if (isLeftover) {
      ctx.fillStyle = '#d0d0d0';
      ctx.strokeStyle = '#aaa';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.roundRect(x, y, sz, sz, r);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.fillStyle = ROW_COLORS[row % ROW_COLORS.length];
      ctx.shadowColor = 'rgba(0,0,0,0.12)';
      ctx.shadowBlur = 3;
      ctx.beginPath();
      ctx.roundRect(x, y, sz, sz, r);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    idx++;
  }, delay);
}

// ===== Tutorial Canvas =====
function setupTutCanvas() {
  document.getElementById('tut-range').addEventListener('input', e => updateTutCanvas(+e.target.value));
  updateTutCanvas(3);
}

function updateTutCanvas(rows) {
  const target = 12;
  document.getElementById('tut-rows-val').textContent = rows;

  const remainder = target % rows;
  const quotient = Math.floor(target / rows);
  const isExact = remainder === 0;

  const verdict = document.getElementById('tut-verdict');
  if (isExact) {
    verdict.textContent = `${rows} × ${quotient} = ${target} ✅  ${rows} 是 12 的因數！`;
    verdict.className = 'tut-verdict ok';
  } else {
    verdict.textContent = `${rows} 排排完，每排 ${quotient} 個，還剩 ${remainder} 個 ❌  ${rows} 不是 12 的因數`;
    verdict.className = 'tut-verdict bad';
  }

  const canvas = document.getElementById('tut-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const CW = canvas.width, CH = canvas.height;
  ctx.clearRect(0, 0, CW, CH);

  const PAD = 12;
  const totalRows = isExact ? rows : rows + (remainder > 0 ? 1 : 0);
  const totalCols = Math.max(quotient, 1);
  let cell = Math.min((CW - PAD * 2) / totalCols, (CH - PAD * 2) / totalRows);
  cell = Math.max(8, Math.min(30, cell));

  const gW = totalCols * cell, gH = totalRows * cell;
  const sx = PAD + ((CW - PAD * 2) - gW) / 2;
  const sy = PAD + ((CH - PAD * 2) - gH) / 2;
  const gap = 2, rr = 3;
  const complete = rows * quotient;

  for (let i = 0; i < complete + remainder; i++) {
    const isLeft = i >= complete;
    const row = isLeft ? rows : Math.floor(i / totalCols);
    const col = isLeft ? (i - complete) : (i % totalCols);
    const x = sx + col * cell + gap / 2;
    const y = sy + row * cell + gap / 2;
    const sz = cell - gap;

    if (isLeft) {
      ctx.fillStyle = '#ddd';
      ctx.strokeStyle = '#bbb';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.roundRect(x, y, sz, sz, rr);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.fillStyle = isExact ? ROW_COLORS[row % ROW_COLORS.length] : '#90c5f0';
      ctx.beginPath();
      ctx.roundRect(x, y, sz, sz, rr);
      ctx.fill();
    }
  }
}

function showTutorial() {
  showOverlay('tut-overlay');
  setTimeout(() => updateTutCanvas(+document.getElementById('tut-range').value), 50);
}
function closeTutorial() { hideOverlay('tut-overlay'); }

// ===== Celebration =====
function showCelebration(foundAll, bonusPts) {
  clearTimer();
  const extra = foundAll ? 50 : 20;
  addScore(extra);

  const stars = foundAll ? '⭐⭐⭐' : '⭐⭐';
  const emoji = foundAll ? '🎉' : '👍';
  const title = foundAll ? '全部找到了！太棒了！' : '不錯哦！繼續加油！';

  document.getElementById('cel-emoji').textContent = emoji;
  document.getElementById('cel-title').textContent = title;
  document.getElementById('cel-stars').textContent = stars;
  document.getElementById('cel-bonus').textContent = `+${extra} 分！`;
  showOverlay('cel-overlay');
}

// ===== Timer =====
function startTimer(seconds) {
  state.timeLeft = seconds;
  document.getElementById('timer-bar').classList.remove('hidden');
  document.getElementById('timer-num').textContent = seconds;
  document.getElementById('timer-fill').style.width = '100%';

  state.timerInterval = setInterval(() => {
    state.timeLeft--;
    document.getElementById('timer-num').textContent = state.timeLeft;
    const pct = (state.timeLeft / seconds) * 100;
    document.getElementById('timer-fill').style.width = pct + '%';

    if (state.timeLeft <= 0) {
      clearTimer();
      showTimeUp();
    }
  }, 1000);
}

function clearTimer() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
}

function showTimeUp() {
  document.getElementById('cel-emoji').textContent = '⏰';
  document.getElementById('cel-title').textContent = '時間到！';
  const found = state.foundFactors.length;
  const total = state.allFactors.length;
  document.getElementById('cel-stars').textContent = found >= total * 0.7 ? '⭐⭐' : '⭐';
  document.getElementById('cel-bonus').textContent = `找到 ${found}/${total} 個因數`;
  showOverlay('cel-overlay');
}

// ===== Particles =====
function fireParticles(btn) {
  const rect = btn.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const colors = ['#FF6B6B','#FFD93D','#4ECDC4','#6BCB77','#A29BFE','#FD79A8'];
  const container = document.getElementById('particles-container');

  for (let i = 0; i < 18; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = 6 + Math.random() * 8;
    const angle = (Math.random() * 360);
    const dist  = 30 + Math.random() * 50;
    const dx = Math.cos(angle * Math.PI / 180) * dist;
    p.style.cssText = `
      width:${size}px; height:${size}px;
      background:${colors[Math.floor(Math.random() * colors.length)]};
      left:${cx - size / 2}px; top:${cy - size / 2}px;
      --dx:${dx}px;
      animation-duration:${0.8 + Math.random() * 0.5}s;
    `;
    container.appendChild(p);
    setTimeout(() => p.remove(), 1400);
  }
}

// ===== Overlay helpers =====
function showOverlay(id) { document.getElementById(id).classList.remove('hidden'); }
function hideOverlay(id) { document.getElementById(id).classList.add('hidden'); }

// ===== Kick off =====
window.addEventListener('DOMContentLoaded', initGame);
