/* =========================================================
   Aim For My Heart — a tiny Valentine's archery game
   ========================================================= */

// ---------- shared setup ----------
const bgCanvas   = document.getElementById('bgCanvas');
const bgCtx      = bgCanvas.getContext('2d');
const gameCanvas = document.getElementById('gameCanvas');
const gameCtx    = gameCanvas.getContext('2d');

const missCounter   = document.getElementById('missCounter');
const modalOverlay  = document.getElementById('modalOverlay');
const modalBox      = document.getElementById('modalBox');
const modalActions  = document.getElementById('modalActions');
const yesBtn        = document.getElementById('yesBtn');
const noBtn         = document.getElementById('noBtn');
const celebrateOverlay = document.getElementById('celebrateOverlay');
const closeCelebrate   = document.getElementById('closeCelebrate');

let DPR = Math.min(window.devicePixelRatio || 1, 2);
let W = 0, H = 0;

function resize(){
  W = window.innerWidth;
  H = window.innerHeight;
  [bgCanvas, gameCanvas].forEach(c => {
    c.width  = W * DPR;
    c.height = H * DPR;
  });
  bgCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  gameCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  gameCtx.imageSmoothingEnabled = false;
  bow.x = W / 2;
  bow.y = H - 90;
  envelope.baseX = W / 2;
  envelope.baseY = Math.min(H * 0.32, 220);
}
window.addEventListener('resize', resize);

const PALETTE = {
  deep:   '#4a0e28',
  accent: '#ff4d6d',
  accentDark: '#a4133c',
  gold:   '#ffd166',
  paper:  '#fff6f2',
  seal:   '#c9184a',
  string: '#7a1f3d'
};

/* =========================================================
   BACKGROUND — soft romantic gradient + floating hearts
   ========================================================= */

function drawHeartShape(ctx, x, y, size){
  ctx.beginPath();
  const topCurveHeight = size * 0.3;
  ctx.moveTo(x, y + topCurveHeight);
  ctx.bezierCurveTo(x, y, x - size / 2, y, x - size / 2, y + topCurveHeight);
  ctx.bezierCurveTo(x - size / 2, y + (size + topCurveHeight) / 2, x, y + (size + topCurveHeight) / 1.3, x, y + size);
  ctx.bezierCurveTo(x, y + (size + topCurveHeight) / 1.3, x + size / 2, y + (size + topCurveHeight) / 2, x + size / 2, y + topCurveHeight);
  ctx.bezierCurveTo(x + size / 2, y, x, y, x, y + topCurveHeight);
  ctx.closePath();
}

class FloatingHeart{
  constructor(){ this.reset(true); }
  reset(initial){
    this.x = Math.random() * W;
    this.y = initial ? Math.random() * H : H + 30;
    this.size = 8 + Math.random() * 18;
    this.speed = 0.25 + Math.random() * 0.6;
    this.drift = Math.random() * 1.4 - 0.7;
    this.wobble = Math.random() * Math.PI * 2;
    this.wobbleSpeed = 0.01 + Math.random() * 0.02;
    this.alpha = 0.15 + Math.random() * 0.35;
    this.hue = Math.random() < 0.5 ? PALETTE.accent : '#ffb3c6';
  }
  update(){
    this.y -= this.speed;
    this.wobble += this.wobbleSpeed;
    this.x += Math.sin(this.wobble) * this.drift * 0.3;
    if (this.y < -40) this.reset(false);
  }
  draw(ctx){
    ctx.save();
    ctx.globalAlpha = this.alpha;
    ctx.fillStyle = this.hue;
    drawHeartShape(ctx, this.x, this.y, this.size);
    ctx.fill();
    ctx.restore();
  }
}

const hearts = Array.from({ length: 42 }, () => new FloatingHeart());

// extra celebratory burst hearts (used after "YES")
let burstHearts = [];
function spawnBurst(){
  for (let i = 0; i < 40; i++){
    burstHearts.push({
      x: W / 2 + (Math.random() * 120 - 60),
      y: H / 2,
      vx: Math.random() * 6 - 3,
      vy: -(2 + Math.random() * 5),
      size: 6 + Math.random() * 14,
      alpha: 1,
      hue: Math.random() < 0.5 ? PALETTE.accent : PALETTE.gold
    });
  }
}

function drawBackground(){
  const grad = bgCtx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#ffe4ec');
  grad.addColorStop(1, '#ffb3c6');
  bgCtx.fillStyle = grad;
  bgCtx.fillRect(0, 0, W, H);

  hearts.forEach(h => { h.update(); h.draw(bgCtx); });

  burstHearts.forEach(h => {
    h.x += h.vx;
    h.y += h.vy;
    h.vy += 0.12;
    h.alpha -= 0.012;
  });
  burstHearts = burstHearts.filter(h => h.alpha > 0);
  burstHearts.forEach(h => {
    bgCtx.save();
    bgCtx.globalAlpha = Math.max(h.alpha, 0);
    bgCtx.fillStyle = h.hue;
    drawHeartShape(bgCtx, h.x, h.y, h.size);
    bgCtx.fill();
    bgCtx.restore();
  });
}

/* =========================================================
   PIXEL-ART HELPERS
   ========================================================= */

const BLOCK = 4; // size of one "pixel" block

function px(ctx, gridX, gridY, gridW, gridH, color){
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(gridX) * BLOCK, Math.round(gridY) * BLOCK, gridW * BLOCK, gridH * BLOCK);
}

/* =========================================================
   BOW + ARROW
   ========================================================= */

const bow = {
  x: 0, y: 0,
  aimAngle: -Math.PI / 2,
  pull: 0,        // 0..1
  maxPullDist: 140,
  drawing: false
};

let arrow = null; // active flying arrow, or null
let ready = true;  // can we fire?
let misses = 0;

const mouse = { x: 0, y: 0 };

function updateAim(){
  const dx = mouse.x - bow.x;
  const dy = mouse.y - bow.y;
  bow.aimAngle = Math.atan2(dy, dx);
  if (bow.drawing){
    const dist = Math.min(Math.hypot(dx, dy), bow.maxPullDist);
    bow.pull = dist / bow.maxPullDist;
  }
}

function drawBow(){
  const ctx = gameCtx;
  ctx.save();
  ctx.translate(bow.x, bow.y);
  ctx.rotate(bow.aimAngle + Math.PI / 2);

  // bow limbs (a simple curved pixel arc made of stacked blocks)
  const limbColor = PALETTE.deep;
  const offsets = [-10, -7, -4, -1, 2, 5, 8, 11];
  offsets.forEach((oy, i) => {
    const curve = Math.round(Math.sin((i / offsets.length) * Math.PI) * 6);
    px(ctx, -curve / BLOCK - 1, oy / BLOCK, 1, 1, limbColor);
    px(ctx, curve / BLOCK, oy / BLOCK, 1, 1, limbColor);
  });

  // bowstring, pulled back when drawing
  const pullBack = bow.drawing ? bow.pull * 18 : 0;
  ctx.strokeStyle = PALETTE.string;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.lineTo(-pullBack, 0);
  ctx.lineTo(0, 44);
  ctx.stroke();

  // nocked arrow (only while drawing and not yet fired)
  if (bow.drawing && !arrow){
    ctx.fillStyle = PALETTE.accentDark;
    ctx.fillRect(-2, -pullBack - 2, 4, pullBack + 46);
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(0, -pullBack - 10);
    ctx.lineTo(-5, -pullBack + 2);
    ctx.lineTo(5, -pullBack + 2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function fireArrow(){
  const power = 6 + bow.pull * 13; // speed range
  arrow = {
    x: bow.x,
    y: bow.y,
    vx: Math.cos(bow.aimAngle) * power,
    vy: Math.sin(bow.aimAngle) * power,
    trail: []
  };
  ready = false;
}

function updateArrow(){
  if (!arrow) return;

  arrow.trail.push({ x: arrow.x, y: arrow.y });
  if (arrow.trail.length > 10) arrow.trail.shift();

  arrow.vy += 0.09; // gentle gravity for a nice arc
  arrow.x += arrow.vx;
  arrow.y += arrow.vy;

  // collision with envelope
  const eb = envelopeBounds();
  if (arrow.x > eb.x && arrow.x < eb.x + eb.w && arrow.y > eb.y && arrow.y < eb.y + eb.h){
    arrow = null;
    ready = false;
    console.log("Collision detected!");
    openModal();
    return;
  }

  // off-screen -> miss
  if (arrow.x < -40 || arrow.x > W + 40 || arrow.y > H + 40){
    arrow = null;
    misses++;
    missCounter.textContent = `misses: ${misses}`;
    ready = true;
  }
}

function drawArrow(){
  if (!arrow) return;
  const ctx = gameCtx;

  // faint pixel trail
  arrow.trail.forEach((t, i) => {
    ctx.save();
    ctx.globalAlpha = (i / arrow.trail.length) * 0.35;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillRect(Math.round(t.x / BLOCK) * BLOCK - 1, Math.round(t.y / BLOCK) * BLOCK - 1, 3, 3);
    ctx.restore();
  });

  const angle = Math.atan2(arrow.vy, arrow.vx);
  ctx.save();
  ctx.translate(arrow.x, arrow.y);
  ctx.rotate(angle);
  ctx.fillStyle = PALETTE.accentDark;
  ctx.fillRect(-18, -2, 20, 4);
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -6);
  ctx.lineTo(-4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.deep;
  ctx.fillRect(-22, -5, 5, 3);
  ctx.fillRect(-22, 2, 5, 3);
  ctx.restore();
}

/* =========================================================
   ENVELOPE TARGET
   ========================================================= */

const envelope = {
  baseX: 0, baseY: 0,
  w: 88, h: 58,
  t: 0,
  floatRange: 40,
  hit: false
};

function envelopeBounds(){
  const x = envelope.baseX - envelope.w / 2 + Math.sin(envelope.t) * envelope.floatRange;
  const y = envelope.baseY - envelope.h / 2;
  return { x, y, w: envelope.w, h: envelope.h };
}

function updateEnvelope(){
  if (envelope.hit) return;
  envelope.t += 0.012;
}

function drawEnvelope(){
  const ctx = gameCtx;
  const b = envelopeBounds();
  ctx.save();
  ctx.translate(b.x, b.y);

  // gentle bob shadow
  ctx.fillStyle = 'rgba(74,14,40,0.15)';
  ctx.fillRect(4, b.h - 2, b.w - 8, 6);

  // envelope body
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, b.w, b.h);
  ctx.strokeStyle = PALETTE.deep;
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, b.w - 3, b.h - 3);

  // flap (pixel triangle made of shrinking rows)
  ctx.fillStyle = '#ffe0e9';
  const rows = 9;
  for (let i = 0; i < rows; i++){
    const rowW = (b.w - 8) * (1 - i / rows);
    ctx.fillRect(4 + ((b.w - 8) - rowW) / 2, 4 + i * ((b.h * 0.55) / rows), rowW, (b.h * 0.55) / rows + 1);
  }
  ctx.strokeStyle = PALETTE.deep;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, 4);
  ctx.lineTo(b.w / 2, b.h * 0.55);
  ctx.lineTo(b.w - 4, 4);
  ctx.stroke();

  // wax seal heart
  ctx.translate(b.w / 2, b.h * 0.62);
  ctx.fillStyle = PALETTE.seal;
  drawHeartShape(ctx, 0, -6, 18);
  ctx.fill();

  ctx.restore();
}

/* =========================================================
   AIM RETICLE
   ========================================================= */

function drawReticle(){
  const ctx = gameCtx;
  ctx.save();
  ctx.strokeStyle = 'rgba(74,14,40,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mouse.x - 8, mouse.y);
  ctx.lineTo(mouse.x + 8, mouse.y);
  ctx.moveTo(mouse.x, mouse.y - 8);
  ctx.lineTo(mouse.x, mouse.y + 8);
  ctx.stroke();
  ctx.restore();
}

/* =========================================================
   MAIN LOOP
   ========================================================= */

function loop(){
  drawBackground();
  gameCtx.clearRect(0, 0, W, H);

  updateEnvelope();
  drawEnvelope();

  updateAim();
  drawBow();

  updateArrow();
  drawArrow();

  if (ready && !modalOpen) drawReticle();

  requestAnimationFrame(loop);
}

/* =========================================================
   INPUT
   ========================================================= */

let modalOpen = false;

window.addEventListener('mousemove', e => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
});

window.addEventListener('mousedown', e => {
  if (e.target.closest('.modal-box')) return;
   
  if (modalOpen || !celebrateOverlay.hidden || !ready || arrow) return;
  bow.drawing = true;
  bow.pull = 0;
});

window.addEventListener('mouseup', () => {
  if (bow.drawing && ready && !arrow && !modalOpen){
    fireArrow();
  }
  bow.drawing = false;
  bow.pull = 0;
});

// touch support (tap-drag-release)
window.addEventListener('touchmove', e => {
  const t = e.touches[0];
  if (t){ mouse.x = t.clientX; mouse.y = t.clientY; }
}, { passive: true });

window.addEventListener('touchstart', e => {
  if (e.target.closest('.modal-box')) return;
   
  if (modalOpen || !celebrateOverlay.hidden || !ready || arrow) return;
  const t = e.touches[0];
  if (t){ mouse.x = t.clientX; mouse.y = t.clientY; }
  bow.drawing = true;
  bow.pull = 0;
}, { passive: true });

window.addEventListener('touchend', () => {
  if (bow.drawing && ready && !arrow && !modalOpen){
    fireArrow();
  }
  bow.drawing = false;
  bow.pull = 0;
});

/* =========================================================
   MODAL — the moment the envelope gets hit
   ========================================================= */

function openModal(){
  envelope.hit = true;
  modalOpen = true;
  modalOverlay.hidden = false;
  modalOverlay.style.display = 'flex';
  modalOverlay.style.setProperty('display','flex','important');
  positionNoButtonCenter();
}

function closeModal(){
  modalOpen = false;
  modalOverlay.hidden = true;
  modalOverlay.style.display = 'none';
  envelope.hit = false;
  ready = true;
}

function positionNoButtonCenter(){
  noBtn.style.left = '50%';
  noBtn.style.top = '0px';
  noBtn.style.transform = 'translateX(-50%)';
}

// dodge logic: the "No" button runs from the cursor
const DODGE_RADIUS = 70;

function dodgeIfClose(clientX, clientY){
  if (modalOverlay.hidden) return;
  const btnRect = noBtn.getBoundingClientRect();
  const btnCX = btnRect.left + btnRect.width / 2;
  const btnCY = btnRect.top + btnRect.height / 2;
  const dist = Math.hypot(clientX - btnCX, clientY - btnCY);
  if (dist < DODGE_RADIUS){
    relocateNoButton();
  }
}

function relocateNoButton(){
  const containerRect = modalActions.getBoundingClientRect();
  const btnW = noBtn.offsetWidth;
  const btnH = noBtn.offsetHeight;
  const pad = 4;

  const maxLeft = Math.max(containerRect.width - btnW - pad, pad);
  const maxTop  = Math.max(containerRect.height - btnH - pad, pad);

  const newLeft = pad + Math.random() * maxLeft;
  const newTop  = pad + Math.random() * maxTop;

  noBtn.style.transform = 'none';
  noBtn.style.left = `${newLeft}px`;
  noBtn.style.top = `${newTop}px`;
}

window.addEventListener('mousemove', e => dodgeIfClose(e.clientX, e.clientY));
noBtn.addEventListener('mouseenter', relocateNoButton);
noBtn.addEventListener('touchstart', e => {
  e.preventDefault();
  relocateNoButton();
});

// if somehow clicked (fast mouse), treat as a playful non-event: relocate and do nothing
noBtn.addEventListener('click', e => {
  e.preventDefault();
  relocateNoButton();
});

yesBtn.addEventListener('click', () => {
   modalOverlay.hidden = true;
   modalOverlay.style.display = 'none';
   
   closeModal();
  celebrateOverlay.hidden = false;
  celebrateOverlay.style.display = 'flex';
  celebrateOverlay.style.setProperty('display', 'flex', 'important');
  spawnBurst();
});

closeCelebrate.addEventListener('click', (e) => {
  e.stopPropagation();
  celebrateOverlay.hidden = true;
  celebrateOverlay.style.display = 'none';
  modalOverlay.hidden = true;
  modalOverlay.style.display = 'none';
  modalOpen = false;
  // reset for another round
  arrow = null;
  ready = true;
  envelope.hit = false;
  missCounter.textContent = misses > 0 ? `misses: ${misses}` : '';
});

/* =========================================================
   BOOT
   ========================================================= */

resize();
loop();
