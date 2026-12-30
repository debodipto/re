/* ==========================================================================
   PERSONALIZATION CONFIG — Edit here or use the Customize button in the app
   ========================================================================== */
const DEFAULT_CONFIG = {
  partnerName: 'Paromita',
  senderName: 'DSJ',
  targetDate: '2026-12-31T00:00:00+06:00',
  poeticLines: [
    '31 December — the day the stars sent my favorite person.',
    'Protiti second amar heart shudhu tomari nam nei.',
    'Counting every quiet heartbeat until your birthday arrives.',
    'Tomar hashi amar shobcheye priyo magic.',
    'Out of every December in the world, this one shines the brightest.',
    'Every star in this sky is a little wish I made for you.'
  ],
  reasons: [
    {
      text: 'The way your smile instantly makes even my heaviest days feel soft and weightless.',
      sub: 'Tomar hashi dekhlei shob kosto vule jai.'
    },
    {
      text: 'How effortlessly kind, gentle, and deeply caring your heart is with everyone you love.',
      sub: 'Tumi shotti onek alada, onek shundor.'
    },
    {
      text: 'The calm feeling of home I find in your voice, even when we are just talking about nothing.',
      sub: 'Tomar sathe kotha boltei mon bhalo hoye jay.'
    },
    {
      text: 'All the tiny moments — your laughter, your moods, your cute reactions — that became my favorite memories.',
      sub: 'Protiti choto muhurto amar kache onek dami.'
    },
    {
      text: 'How you inspire me to be softer, braver, and better every single day without even trying.',
      sub: 'Tumi amar shobcheye boro shokti.'
    },
    {
      text: 'Because the world feels warmer, brighter, and far more magical simply because you exist in it.',
      sub: 'Tumi acho bolei ei prithibita eto shundor.'
    },
    {
      text: 'And because out of every path in this lifetime, my heart would still choose you every single time.',
      sub: 'Protibar ami shudhu tomakeyi chai.'
    }
  ],
  letterText: `Happy Birthday, my love. Thank you for filling my life with so much warmth and happiness.
May every dream of yours come true — always stay smiling right beside me.`
};

const STORAGE_KEYS = {
  config: 'paromita_bday_config_v1',
  wishes: 'paromita_bday_wishes_v1'
};

/* ==========================================================================
   STATE MANAGEMENT
   ========================================================================== */
function loadConfig() {
  // Always honor DEFAULT_CONFIG so date (31 Dec 12:00 AM) and signature ("Your Love") stay exact
  return { ...DEFAULT_CONFIG };
}

function saveConfig(next) {
  try {
    localStorage.setItem(STORAGE_KEYS.config, JSON.stringify(next));
  } catch (_) {}
}

function loadWishes() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.wishes) || '[]');
    return Array.isArray(saved) ? saved.slice(0, 12) : [];
  } catch (_) {
    return [];
  }
}

function saveWishes(list) {
  try {
    localStorage.setItem(STORAGE_KEYS.wishes, JSON.stringify(list.slice(0, 12)));
  } catch (_) {}
}

let config = loadConfig();
let wishes = loadWishes();
// Live countdown until 31 Dec 2026, 12:00 AM (+06:00); auto-switches to Birthday Page at midnight!
// (?birthday=1 can still be used anytime to preview the Birthday Page)
let isPreviewMode = new URLSearchParams(window.location.search).get('birthday') === '1';
let isBirthdayNow = false;
let currentShape = 'heart';
let candlesLit = true;
let smokeParticles = [];
let hasDraggedHintHidden = false;
let reasonIdx = 0;

/* ==========================================================================
   DOM REFERENCES
   ========================================================================== */
const canvas = document.getElementById('sceneCanvas');
const ctx = canvas.getContext('2d');
const pixelCanvas = document.getElementById('pixelPortraitCanvas');
const pixelCtx = pixelCanvas ? pixelCanvas.getContext('2d') : null;

const dom = {
  countdownStage: document.getElementById('countdownStage'),
  birthdayStage: document.getElementById('birthdayStage'),
  partnerNameDisplay: document.getElementById('partnerNameDisplay'),
  titleRest: document.getElementById('titleRest'),
  cdDays: document.getElementById('cdDays'),
  cdHours: document.getElementById('cdHours'),
  cdMinutes: document.getElementById('cdMinutes'),
  cdSeconds: document.getElementById('cdSeconds'),
  portraitLocket: document.getElementById('portraitLocket'),
  countdownCard: document.querySelector('.countdown-card'),
  heroCard: document.querySelector('.hero-card'),
  openLetterBtn: document.getElementById('openLetterBtn'),
  toast: document.getElementById('toast'),

  // Letter modal
  envelopeStage: document.getElementById('envelopeStage'),
  breakSealBtn: document.getElementById('breakSealBtn'),
  letterPaper: document.getElementById('letterPaper'),
  letterDate: document.getElementById('letterDate'),
  letterPartnerName: document.getElementById('letterPartnerName'),
  letterBody: document.getElementById('letterBody'),
  letterSenderName: document.getElementById('letterSenderName'),
  letterHeartBurstBtn: document.getElementById('letterHeartBurstBtn')
};

/* ==========================================================================
   HELPERS
   ========================================================================== */
let toastTimer = null;
function showToast(msg) {
  dom.toast.textContent = msg;
  dom.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => dom.toast.classList.remove('show'), 3200);
}

function pad2(n) {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function formatDateLabel(dateStr) {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '31 December';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
}

function toLocalDatetimeValue(dateStr) {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '2026-12-31T00:00';
  const yr = d.getFullYear();
  const mo = pad2(d.getMonth() + 1);
  const da = pad2(d.getDate());
  const hr = pad2(d.getHours());
  const mi = pad2(d.getMinutes());
  return `${yr}-${mo}-${da}T${hr}:${mi}`;
}

/* ==========================================================================
   OFFSCREEN GLOW SPRITES (blazingly fast additive bloom)
   ========================================================================== */
function createGlowSprite(stops) {
  const size = 64;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const g = octx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  octx.fillStyle = g;
  octx.fillRect(0, 0, size, size);
  return off;
}

const SPRITES = {
  rose: createGlowSprite([
    [0, 'rgba(255, 244, 248, 1)'],
    [0.2, 'rgba(255, 134, 174, 0.92)'],
    [0.52, 'rgba(220, 48, 108, 0.36)'],
    [1, 'rgba(220, 48, 108, 0)']
  ]),
  crimson: createGlowSprite([
    [0, 'rgba(255, 210, 224, 1)'],
    [0.24, 'rgba(255, 72, 120, 0.92)'],
    [0.55, 'rgba(168, 18, 72, 0.35)'],
    [1, 'rgba(168, 18, 72, 0)']
  ]),
  gold: createGlowSprite([
    [0, 'rgba(255, 252, 236, 1)'],
    [0.22, 'rgba(255, 216, 138, 0.92)'],
    [0.55, 'rgba(232, 148, 62, 0.32)'],
    [1, 'rgba(232, 148, 62, 0)']
  ]),
  ivory: createGlowSprite([
    [0, 'rgba(255, 255, 255, 1)'],
    [0.25, 'rgba(255, 226, 236, 0.78)'],
    [0.6, 'rgba(220, 170, 210, 0.2)'],
    [1, 'rgba(220, 170, 210, 0)']
  ]),
  violet: createGlowSprite([
    [0, 'rgba(250, 234, 255, 1)'],
    [0.25, 'rgba(196, 124, 255, 0.82)'],
    [0.58, 'rgba(126, 48, 198, 0.26)'],
    [1, 'rgba(126, 48, 198, 0)']
  ]),
  flame: createGlowSprite([
    [0, 'rgba(255, 255, 240, 1)'],
    [0.28, 'rgba(255, 212, 102, 0.96)'],
    [0.62, 'rgba(255, 118, 42, 0.45)'],
    [1, 'rgba(255, 80, 20, 0)']
  ]),
  emerald: createGlowSprite([
    [0, 'rgba(225, 255, 236, 0.95)'],
    [0.3, 'rgba(98, 188, 138, 0.72)'],
    [0.65, 'rgba(34, 110, 74, 0.22)'],
    [1, 'rgba(34, 110, 74, 0)']
  ])
};

/* ==========================================================================
   3D SCULPTURE & LIVE SCENE ENGINE
   ========================================================================== */
let width = window.innerWidth;
let height = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 2);
const isMobile = () => width < 680;
const PARTICLE_COUNT = window.innerWidth < 680 ? 1450 : 2350;

let rotY = 0;
let rotX = -0.14;
let velY = 0.0022;
let velX = 0;
let targetZoom = 1;
let zoom = 1;
let pointerParallaxX = 0;
let pointerParallaxY = 0;
let isDragging = false;
let dragStartX = 0;
let dragStartY = 0;
let dragMoved = 0;

function resizeCanvas() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (pixelCanvas && pixelCtx) {
    pixelCanvas.width = Math.floor(width * dpr);
    pixelCanvas.height = Math.floor(height * dpr);
    pixelCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Dynamically compute sculpture & portrait metrics to FILL the open space cleanly on every screen
function getSceneMetrics() {
  const shortSide = Math.min(width, height);
  const portrait = width < 640;
  const cx = width * 0.5;

  // Center cleanly in the full open sky above whichever card is active (Countdown Card or Birthday Hero)
  const isCelebrating = isBirthdayNow || isPreviewMode;
  const activeCard = isCelebrating ? dom.heroCard : dom.countdownCard;
  const cardRect = activeCard ? activeCard.getBoundingClientRect() : null;
  const topLimit = portrait ? 20 : 24;
  const bottomLimit = cardRect && cardRect.height > 40 ? cardRect.top - 10 : height * 0.54;
  const openHeight = Math.max(150, bottomLimit - topLimit);
  const cy = topLimit + openHeight * 0.5;

  // Size sculpture & locket generously to fill the open sky without clipping
  const maxByHeight = openHeight * (portrait ? 0.62 : 0.64);
  const maxByWidth = shortSide * (portrait ? 0.48 : 0.34);
  const baseScale = Math.max(116, Math.min(242, maxByHeight, maxByWidth)) * zoom;

  return { cx, cy, baseScale, openHeight };
}

function syncLocketPosition(cx, cy, baseScale, openHeight) {
  if (!dom.portraitLocket) return;
  const portrait = width < 640;
  const isBirthdayFace = isBirthdayNow || isPreviewMode;
  const maxBySpace = openHeight * (isBirthdayFace ? (portrait ? 0.68 : 0.66) : (portrait ? 0.56 : 0.54));
  const maxByWidth = width * (isBirthdayFace ? (portrait ? 0.68 : 0.36) : (portrait ? 0.56 : 0.28));
  const sizeCap = isBirthdayFace ? 286 : 234;
  const sizeFactor = isBirthdayFace ? 1.3 : 1.08;
  const locketSize = Math.round(
    Math.max(122, Math.min(sizeCap, maxBySpace, maxByWidth, baseScale * sizeFactor))
  );
  dom.portraitLocket.style.setProperty('--locket-cx', `${Math.round(cx)}px`);
  dom.portraitLocket.style.setProperty('--locket-cy', `${Math.round(cy)}px`);
  dom.portraitLocket.style.setProperty('--locket-size', `${locketSize}px`);
  return locketSize;
}

// 3D rotation + perspective projection
function project3D(x, y, z, rY, rX, cx, cy, scale, fov = 5.0) {
  const cosY = Math.cos(rY);
  const sinY = Math.sin(rY);
  const cosX = Math.cos(rX);
  const sinX = Math.sin(rX);

  const x1 = x * cosY - z * sinY;
  const z1 = x * sinY + z * cosY;
  const y2 = y * cosX - z1 * sinX;
  const z2 = y * sinX + z1 * cosX;

  const persp = fov / (fov + z2 + 2.2);
  return {
    sx: cx + x1 * scale * persp,
    sy: cy - y2 * scale * persp,
    z: z2,
    p: persp
  };
}

// ---------------- SHAPE GENERATORS ----------------
function genHeartPoint(i, total) {
  // Twin tilted champagne orbital rings (~20% of particles) framing the large portrait
  const ringStart = Math.floor(total * 0.80);
  if (i >= ringStart) {
    const idx = i - ringStart;
    const ringCount = total - ringStart;
    const isOuter = idx < ringCount * 0.56;
    const angle = (idx / (ringCount * 0.56)) * Math.PI * 2 + (Math.random() - 0.5) * 0.06;
    const r = (isOuter ? 1.38 : 1.18) + (Math.random() - 0.5) * 0.06;
    const tilt = isOuter ? 0.52 : -0.4;
    const rx = Math.cos(angle) * r;
    const rz = Math.sin(angle) * r;
    const ry = rz * Math.sin(tilt) + (Math.random() - 0.5) * 0.025;
    const fz = rz * Math.cos(tilt);
    return { x: rx, y: ry, z: fz, sprite: 'gold', size: 1.7 + Math.random() * 1.15, group: 'ring' };
  }

  // Crisp glowing 3D heart wreath wrapping around the larger portrait locket
  const isRim = i < total * 0.42;
  const t = Math.random() * Math.PI * 2;
  const hx = 16 * Math.pow(Math.sin(t), 3);
  const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);

  const radialFill = isRim ? 0.96 + Math.random() * 0.08 : 0.82 + Math.random() * 0.24;
  const scale = 0.066 * radialFill;
  const x = hx * scale;
  const y = (hy + 2.2) * scale;
  const zThickness = 0.36 * (0.4 + 0.6 * Math.abs(Math.sin(t)));
  const z = (Math.random() * 2 - 1) * zThickness * (isRim ? 0.48 : 0.92);

  const sprite = isRim
    ? (Math.random() < 0.65 ? 'rose' : 'gold')
    : Math.random() < 0.58
      ? 'rose'
      : Math.random() < 0.8
        ? 'crimson'
        : 'gold';

  return {
    x,
    y,
    z,
    sprite,
    size: isRim ? 2.0 + Math.random() * 1.15 : 1.55 + Math.random() * 1.3,
    group: 'heart'
  };
}

function genRosePoint(i, total) {
  // Subtle stem & leaves (~14%)
  const stemStart = Math.floor(total * 0.86);
  if (i >= stemStart) {
    const u = (i - stemStart) / (total - stemStart);
    if (u < 0.65) {
      const s = u / 0.65;
      const sy = -0.15 - s * 1.25;
      const sx = Math.sin(s * Math.PI * 1.2) * 0.09 + (Math.random() - 0.5) * 0.04;
      const sz = Math.cos(s * Math.PI * 1.2) * 0.05 + (Math.random() - 0.5) * 0.04;
      return { x: sx, y: sy, z: sz, sprite: 'emerald', size: 1.55 + Math.random() * 0.8, group: 'rose' };
    } else {
      // Leaf pair
      const s = (u - 0.65) / 0.35;
      const side = i % 2 === 0 ? 1 : -1;
      const lt = s * Math.PI;
      const lx = side * (0.08 + Math.sin(lt) * 0.42);
      const ly = -0.78 + Math.cos(lt) * 0.08 + s * 0.14;
      const lz = Math.sin(lt * 1.5) * 0.08;
      return { x: lx, y: ly, z: lz, sprite: 'emerald', size: 1.35 + Math.random() * 0.8, group: 'rose' };
    }
  }

  // Parametric blooming 3D rose cup (layered golden-angle petals)
  const golden = 2.399963229728653;
  const f = i / stemStart;
  const theta = i * golden;
  const layer = Math.sqrt(f);
  const petals = 5.0;
  const wave = Math.sin(theta * petals + layer * 4.5) * 0.14;
  const radius = (0.12 + layer * 0.92 + wave * layer) * (0.94 + Math.random() * 0.12);
  const cupHeight = Math.pow(layer, 1.35) * 0.62 - Math.cos(theta * petals) * 0.09 * layer;
  const curl = Math.pow(Math.max(0, layer - 0.55), 1.8) * 0.55;

  const x = Math.cos(theta) * radius;
  const z = Math.sin(theta) * radius;
  const y = 0.25 + cupHeight * 0.55 - curl * 0.9 - 0.22 * (1 - layer);

  const sprite =
    layer < 0.25
      ? 'gold'
      : layer < 0.72
        ? (Math.random() < 0.62 ? 'crimson' : 'rose')
        : (Math.random() < 0.7 ? 'rose' : 'ivory');

  return {
    x,
    y,
    z,
    sprite,
    size: 1.45 + Math.random() * 1.25,
    group: 'rose'
  };
}

function genInfinityPoint(i, total) {
  // Floating ambient orbit dust (~16%)
  if (i >= total * 0.84) {
    const a = Math.random() * Math.PI * 2;
    const r = 1.05 + Math.random() * 0.62;
    const y = (Math.random() - 0.5) * 0.85;
    return {
      x: Math.cos(a) * r,
      y,
      z: Math.sin(a) * r * 0.7,
      sprite: Math.random() < 0.55 ? 'gold' : 'ivory',
      size: 1.1 + Math.random() * 1.1,
      group: 'infinity'
    };
  }

  // Luminous 3D twisted lemniscate ribbon (∞)
  const u = (i / (total * 0.84)) * Math.PI * 2;
  const ribbonV = (Math.random() - 0.5) * 0.34;
  const denom = 1 + Math.sin(u) * Math.sin(u);
  const scale = 1.32;
  const bx = (scale * Math.cos(u)) / denom;
  const by = (scale * Math.sin(u) * Math.cos(u)) / denom;
  const bz = Math.sin(u) * 0.48;

  // Ribbon thickness twisting gently along u
  const twist = u * 2.0;
  const x = bx + Math.cos(twist) * ribbonV * 0.35;
  const y = by + Math.sin(twist) * ribbonV * 0.85;
  const z = bz + Math.cos(twist) * ribbonV * 0.85;

  const sprite = Math.random() < 0.45 ? 'rose' : Math.random() < 0.72 ? 'gold' : 'violet';
  return { x, y, z, sprite, size: 1.45 + Math.random() * 1.25, group: 'infinity' };
}

const CANDLE_POSITIONS = [
  { x: 0, z: 0 },
  { x: 0.25, z: 0.1 },
  { x: -0.25, z: 0.1 },
  { x: 0.15, z: -0.23 },
  { x: -0.15, z: -0.23 }
];

function genCakePoint(i, total) {
  const f = i / total;

  // Base glowing plate (0 - 12%)
  if (f < 0.12) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.78 + Math.random() * 0.46;
    return { x: Math.cos(a) * r, y: -0.66, z: Math.sin(a) * r, sprite: 'gold', size: 1.3 + Math.random() * 0.8, group: 'cake' };
  }

  // Bottom tier cylinder (12 - 50%)
  if (f < 0.5) {
    const a = Math.random() * Math.PI * 2;
    const isTop = Math.random() < 0.26;
    const r = isTop ? Math.sqrt(Math.random()) * 0.88 : 0.88 + (Math.random() - 0.5) * 0.03;
    const y = isTop ? -0.18 : -0.62 + Math.random() * 0.44;
    const isFrosting = !isTop && (y > -0.24 || y < -0.57 || Math.sin(a * 12) * 0.045 + -0.23 < y);
    return {
      x: Math.cos(a) * r,
      y,
      z: Math.sin(a) * r,
      sprite: isFrosting ? 'ivory' : Math.random() < 0.7 ? 'rose' : 'crimson',
      size: isFrosting ? 1.7 + Math.random() * 0.8 : 1.45 + Math.random() * 0.9,
      group: 'cake'
    };
  }

  // Top tier cylinder (50 - 80%)
  if (f < 0.8) {
    const a = Math.random() * Math.PI * 2;
    const isTop = Math.random() < 0.28;
    const r = isTop ? Math.sqrt(Math.random()) * 0.58 : 0.58 + (Math.random() - 0.5) * 0.028;
    const y = isTop ? 0.24 : -0.18 + Math.random() * 0.42;
    const isPearl = !isTop && (Math.abs(y + 0.16) < 0.03 || Math.abs(y - 0.21) < 0.035);
    return {
      x: Math.cos(a) * r,
      y,
      z: Math.sin(a) * r,
      sprite: isPearl ? 'gold' : isTop ? 'ivory' : 'rose',
      size: isPearl ? 1.85 + Math.random() * 0.7 : 1.45 + Math.random() * 0.85,
      group: 'cake'
    };
  }

  // 5 Candles (80 - 93%)
  if (f < 0.93) {
    const c = CANDLE_POSITIONS[i % CANDLE_POSITIONS.length];
    const h = Math.random() * 0.42;
    const a = Math.random() * Math.PI * 2;
    const r = 0.032;
    return {
      x: c.x + Math.cos(a) * r,
      y: 0.24 + h,
      z: c.z + Math.sin(a) * r,
      sprite: h > 0.34 ? 'gold' : 'ivory',
      size: 1.55 + Math.random() * 0.6,
      group: 'candle'
    };
  }

  // Candle flames (93 - 100%)
  const cIdx = i % CANDLE_POSITIONS.length;
  const c = CANDLE_POSITIONS[cIdx];
  const fh = Math.random();
  const fr = (1 - fh) * 0.048;
  const fa = Math.random() * Math.PI * 2;
  return {
    x: c.x + Math.cos(fa) * fr,
    y: 0.71 + fh * 0.18,
    z: c.z + Math.sin(fa) * fr,
    sprite: 'flame',
    size: 2.2 + Math.random() * 1.6,
    group: 'flame',
    candleIdx: cIdx
  };
}

// Precompute shape target buffers for silky instant morphing
const SHAPE_BUILDERS = {
  heart: genHeartPoint,
  rose: genRosePoint,
  infinity: genInfinityPoint,
  cake: genCakePoint
};

const shapeCache = {};
for (const key of Object.keys(SHAPE_BUILDERS)) {
  const fn = SHAPE_BUILDERS[key];
  shapeCache[key] = Array.from({ length: PARTICLE_COUNT }, (_, i) => fn(i, PARTICLE_COUNT));
}

// Live particle instances
const particles = Array.from({ length: PARTICLE_COUNT }, (_, i) => {
  const tgt = shapeCache.heart[i];
  return {
    x: tgt.x * (1.2 + Math.random() * 0.8),
    y: tgt.y * (1.2 + Math.random() * 0.8) + (Math.random() - 0.5) * 0.6,
    z: tgt.z * (1.2 + Math.random() * 0.8),
    tx: tgt.x,
    ty: tgt.y,
    tz: tgt.z,
    sprite: tgt.sprite,
    size: tgt.size,
    group: tgt.group,
    candleIdx: tgt.candleIdx ?? -1,
    phase: Math.random() * Math.PI * 2,
    speed: 0.042 + Math.random() * 0.032,
    twinkle: 0.6 + Math.random() * 0.4
  };
});

function setSculptureShape(shapeName, announce = false) {
  if (!shapeCache[shapeName]) return;
  currentShape = shapeName;
  const targets = shapeCache[shapeName];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const p = particles[i];
    const t = targets[i];
    p.tx = t.x;
    p.ty = t.y;
    p.tz = t.z;
    p.sprite = t.sprite;
    p.size = t.size;
    p.group = t.group;
    p.candleIdx = t.candleIdx ?? -1;
  }
  document.body.classList.remove('shape-heart', 'shape-rose', 'shape-infinity', 'shape-cake');
  document.body.classList.add(`shape-${shapeName}`);
  if (shapeName === 'cake') {
    candlesLit = true;
    if (announce) showToast('3D Birthday Cake ready — tap candles or "Blow Out Candles"');
  }
}

// ---------------- BACKGROUND STARFIELD ----------------
const STAR_COUNT = isMobile() ? 220 : 380;
const stars = Array.from({ length: STAR_COUNT }, () => ({
  x: Math.random(),
  y: Math.random(),
  r: 0.45 + Math.random() * 1.45,
  alpha: 0.2 + Math.random() * 0.72,
  phase: Math.random() * Math.PI * 2,
  speed: 0.8 + Math.random() * 2.1,
  color: Math.random() < 0.16 ? '#ffd9a0' : Math.random() < 0.28 ? '#ffc2d6' : '#ffffff'
}));

// ---------------- SHOOTING STARS ----------------
let shootingStars = [];
let nextShootTime = 2.5;

function spawnShootingStar() {
  shootingStars.push({
    x: Math.random() * width * 0.75 + width * 0.08,
    y: Math.random() * height * 0.34,
    vx: 420 + Math.random() * 260,
    vy: 150 + Math.random() * 120,
    life: 0,
    maxLife: 0.75 + Math.random() * 0.45,
    len: 85 + Math.random() * 75
  });
}

// ---------------- 3D TUMBLING ROSE PETALS ----------------
const PETAL_COUNT = isMobile() ? 16 : 28;
const petals = Array.from({ length: PETAL_COUNT }, () => makePetal(true));

function makePetal(randomY = false) {
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -28 - Math.random() * 60,
    vy: 18 + Math.random() * 26,
    vx: -10 + Math.random() * 20,
    swayAmp: 16 + Math.random() * 28,
    swayFreq: 0.55 + Math.random() * 0.8,
    phase: Math.random() * Math.PI * 2,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 1.3,
    flipPhase: Math.random() * Math.PI * 2,
    flipSpeed: 1.0 + Math.random() * 1.8,
    size: 5.5 + Math.random() * 5.5,
    alpha: 0.28 + Math.random() * 0.38,
    tint: Math.random() < 0.55 ? 'rgba(255, 118, 156,' : 'rgba(220, 62, 108,'
  };
}

// ---------------- FLOATING SKY LANTERNS ----------------
let lanterns = [];
function spawnLantern(text = '', startX = null, startY = null) {
  const isWish = Boolean(text);
  lanterns.push({
    x: startX ?? (width * 0.1 + Math.random() * width * 0.8),
    y: startY ?? (height + 40),
    vy: isWish ? 34 + Math.random() * 12 : 16 + Math.random() * 16,
    swayAmp: isWish ? 14 : 18 + Math.random() * 16,
    swayFreq: 0.45 + Math.random() * 0.35,
    phase: Math.random() * Math.PI * 2,
    size: isWish ? 1.18 : 0.48 + Math.random() * 0.45,
    alpha: isWish ? 0.96 : 0.28 + Math.random() * 0.36,
    text
  });
}

// Seed ambient distant lanterns for instant depth
for (let i = 0; i < (isMobile() ? 5 : 8); i++) {
  spawnLantern('', Math.random() * width, height * (0.15 + Math.random() * 0.8));
}

// ---------------- INTERACTIVE BURST SPARKS & MINI HEARTS ----------------
let bursts = [];

function spawnStardustBurst(x, y, count = 24, withHearts = true) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const spd = 45 + Math.random() * 155;
    bursts.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 20,
      life: 0,
      maxLife: 0.85 + Math.random() * 0.65,
      size: 6 + Math.random() * 10,
      isHeart: withHearts && i % 4 === 0,
      sprite: i % 3 === 0 ? 'gold' : i % 3 === 1 ? 'rose' : 'ivory',
      gravity: 78
    });
  }
}

// ---------------- BIRTHDAY CELEBRATION CONFETTI & FLOATING BALLOONS ----------------
const CONFETTI_COUNT = isMobile() ? 26 : 44;
const confettiColors = ['#ffd994', '#ff9ec2', '#fff4f8', '#f472a8', '#e8b4ff'];
const confettiPieces = Array.from({ length: CONFETTI_COUNT }, () => makeConfetti(true));

function makeConfetti(randomY = false) {
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -18 - Math.random() * 80,
    vy: 36 + Math.random() * 44,
    vx: -18 + Math.random() * 36,
    swayAmp: 12 + Math.random() * 20,
    swayFreq: 0.9 + Math.random() * 1.1,
    phase: Math.random() * Math.PI * 2,
    w: 4.5 + Math.random() * 4.5,
    h: 8 + Math.random() * 7,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 3.2,
    flipPhase: Math.random() * Math.PI * 2,
    flipSpeed: 2.2 + Math.random() * 3.0,
    color: confettiColors[Math.floor(Math.random() * confettiColors.length)],
    alpha: 0.55 + Math.random() * 0.35
  };
}

const BALLOON_COUNT = isMobile() ? 5 : 7;
const balloonPalette = [
  ['rgba(255, 198, 224, 0.72)', 'rgba(224, 88, 142, 0.52)'],
  ['rgba(255, 232, 184, 0.72)', 'rgba(218, 148, 72, 0.5)'],
  ['rgba(255, 244, 248, 0.65)', 'rgba(216, 142, 178, 0.44)']
];
const balloons = Array.from({ length: BALLOON_COUNT }, (_, idx) => makeBalloon(idx, true));

function makeBalloon(idx = 0, randomY = false) {
  const onLeft = idx % 2 === 0;
  const xBase = onLeft
    ? width * (0.06 + Math.random() * 0.2)
    : width * (0.74 + Math.random() * 0.2);
  const colors = balloonPalette[idx % balloonPalette.length];
  return {
    x: xBase,
    y: randomY ? height * (0.14 + Math.random() * 0.8) : height + 70 + Math.random() * 90,
    vy: 14 + Math.random() * 14,
    swayAmp: 10 + Math.random() * 14,
    swayFreq: 0.45 + Math.random() * 0.35,
    phase: Math.random() * Math.PI * 2,
    size: 17 + Math.random() * 11,
    topColor: colors[0],
    botColor: colors[1],
    idx
  };
}

function drawBirthdayBalloon(b, t) {
  const bx = b.x + Math.sin(t * b.swayFreq + b.phase) * b.swayAmp;
  const by = b.y;
  const s = b.size;

  ctx.save();
  // Soft string gently waving below balloon
  ctx.strokeStyle = 'rgba(255, 226, 214, 0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bx, by + s * 0.92);
  ctx.bezierCurveTo(
    bx + Math.sin(t * 1.6 + b.phase) * 9,
    by + s * 1.8,
    bx - Math.sin(t * 1.3 + b.phase) * 10,
    by + s * 2.6,
    bx + Math.sin(t * 1.2 + b.phase) * 6,
    by + s * 3.4
  );
  ctx.stroke();

  // Translucent glossy heart balloon body
  ctx.translate(bx, by);
  const grad = ctx.createRadialGradient(-s * 0.28, -s * 0.35, s * 0.1, 0, 0, s * 1.15);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.82)');
  grad.addColorStop(0.28, b.topColor);
  grad.addColorStop(1, b.botColor);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.85);
  ctx.bezierCurveTo(-s * 0.95, s * 0.18, -s * 1.05, -s * 0.82, -s * 0.42, -s * 0.86);
  ctx.bezierCurveTo(-s * 0.12, -s * 0.88, 0, -s * 0.56, 0, -s * 0.46);
  ctx.bezierCurveTo(0, -s * 0.56, s * 0.12, -s * 0.88, s * 0.42, -s * 0.86);
  ctx.bezierCurveTo(s * 1.05, -s * 0.82, s * 0.95, s * 0.18, 0, s * 0.85);
  ctx.fill();
  ctx.restore();
}

// ---------------- 3D CELEBRATION FIREWORKS ----------------
let fireworks = [];
let fireworkTimer = 0;

function launchFirework(customX = null, customY = null) {
  const originX = customX ?? (width * 0.14 + Math.random() * width * 0.72);
  const originY = customY ?? (height * 0.12 + Math.random() * height * 0.34);
  const palette = Math.random() < 0.35
    ? ['rose', 'gold', 'ivory']
    : Math.random() < 0.65
      ? ['gold', 'flame', 'ivory']
      : ['violet', 'rose', 'gold'];

  const count = isMobile() ? 42 : 68;
  for (let i = 0; i < count; i++) {
    const phi = Math.acos(2 * Math.random() - 1);
    const theta = Math.random() * Math.PI * 2;
    const speed = 75 + Math.random() * 145;
    fireworks.push({
      x: originX,
      y: originY,
      vx: Math.sin(phi) * Math.cos(theta) * speed,
      vy: Math.cos(phi) * speed,
      life: 0,
      maxLife: 1.05 + Math.random() * 0.75,
      sprite: palette[i % palette.length],
      size: 7 + Math.random() * 9,
      trail: []
    });
  }
  playSoftChime(Math.random() < 0.5 ? 659.25 : 783.99, 0.035);
}

function drawMiniHeart(x, y, size, color, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 14, size / 14);
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.bezierCurveTo(-7, -2, -11, -10, -5, -13);
  ctx.bezierCurveTo(-1, -15, 0, -10, 0, -9);
  ctx.bezierCurveTo(0, -10, 1, -15, 5, -13);
  ctx.bezierCurveTo(11, -10, 7, -2, 0, 4);
  ctx.fill();
  ctx.restore();
}

function drawLantern(l, t) {
  const sx = l.x + Math.sin(t * l.swayFreq + l.phase) * l.swayAmp;
  const sy = l.y;
  const s = l.size;
  const haloR = 38 * s;

  // Soft outer glow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = l.alpha * (l.text ? 0.8 : 0.55);
  ctx.drawImage(SPRITES.flame, sx - haloR, sy - haloR, haloR * 2, haloR * 2);
  ctx.restore();

  // Warm paper lantern body
  const w = 16 * s;
  const h = 21 * s;
  ctx.save();
  ctx.globalAlpha = l.alpha;
  const grad = ctx.createLinearGradient(sx, sy - h / 2, sx, sy + h / 2);
  grad.addColorStop(0, '#ffe8b8');
  grad.addColorStop(0.55, '#f4a259');
  grad.addColorStop(1, '#c85a32');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(sx - w / 2, sy - h / 2, w, h, [7 * s, 7 * s, 3 * s, 3 * s]);
  ctx.fill();

  // Bottom rim highlight
  ctx.fillStyle = 'rgba(255, 245, 200, 0.72)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + h * 0.42, w * 0.34, h * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Floating wish caption beneath user lanterns
  if (l.text) {
    ctx.font = 'italic 500 13px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255, 236, 204, ${Math.min(1, l.alpha)})`;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 8;
    const label = l.text.length > 42 ? l.text.slice(0, 42) + '…' : l.text;
    ctx.fillText(`"${label}"`, sx, sy + h * 0.5 + 18);
  }
  ctx.restore();
}

function blowOutCandles() {
  if (!candlesLit) {
    candlesLit = true;
    showToast('Candles relit for another wish!');
    return;
  }
  candlesLit = false;

  const { cx, cy, baseScale } = getSceneMetrics();
  for (const c of CANDLE_POSITIONS) {
    const p = project3D(c.x, 0.75, c.z, rotY, rotX, cx, cy, baseScale);
    for (let k = 0; k < 8; k++) {
      smokeParticles.push({
        x: p.sx + (Math.random() - 0.5) * 6,
        y: p.sy,
        vx: (Math.random() - 0.5) * 16,
        vy: -28 - Math.random() * 26,
        life: 0,
        maxLife: 1.5 + Math.random() * 1.1,
        r: 4 + Math.random() * 6
      });
    }
  }
  for (let i = 0; i < 4; i++) {
    setTimeout(() => launchFirework(), i * 240);
  }
  playSoftChime(523.25, 0.06);
  showToast(`Make a wish, ${config.partnerName}! May every dream come true.`);
}

// ---------------- INTERACTION HANDLERS (Orbit, Parallax, Burst) ----------------
function hideHint() {
  hasDraggedHintHidden = true;
}

canvas.addEventListener('pointerdown', (e) => {
  isDragging = true;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  dragMoved = 0;
  velY = 0;
  velX = 0;
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  pointerParallaxX = (e.clientX / width - 0.5) * 0.22;
  pointerParallaxY = (e.clientY / height - 0.5) * 0.14;

  if (!isDragging) return;
  const dx = e.clientX - dragStartX;
  const dy = e.clientY - dragStartY;
  dragMoved += Math.abs(dx) + Math.abs(dy);
  dragStartX = e.clientX;
  dragStartY = e.clientY;

  rotY += dx * 0.0075;
  rotX = Math.max(-0.85, Math.min(0.68, rotX + dy * 0.006));
  velY = dx * 0.0016;
  velX = dy * 0.0008;
  if (dragMoved > 12) hideHint();
});

canvas.addEventListener('pointerup', (e) => {
  if (dragMoved < 10) {
    // Allow direct tap on the 3D cake candles in Cake mode to blow out / relight!
    if (currentShape === 'cake') {
      const { cx, cy, baseScale } = getSceneMetrics();
      const topCenter = project3D(0, 0.72, 0, rotY + pointerParallaxX * 0.55, rotX + pointerParallaxY * 0.42, cx, cy, baseScale);
      const dist = Math.hypot(e.clientX - topCenter.sx, e.clientY - topCenter.sy);
      if (dist < baseScale * 0.58) {
        blowOutCandles();
        isDragging = false;
        try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
        return;
      }
    }
    spawnStardustBurst(e.clientX, e.clientY, 26, true);
    playSoftChime(698.46 + Math.random() * 140, 0.032);
    hideHint();
    if (isBirthdayNow || isPreviewMode) {
      if (Math.random() < 0.6) launchFirework(e.clientX, e.clientY);
    }
  }
  isDragging = false;
  try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  targetZoom = Math.max(0.72, Math.min(1.42, targetZoom - e.deltaY * 0.0007));
}, { passive: false });

// ---------------- MAIN RENDER LOOP ----------------
let lastTime = performance.now();
const projectedPool = new Array(PARTICLE_COUNT);

function renderFrame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const t = now * 0.001;

  ctx.clearRect(0, 0, width, height);

  // 1. Background twinkling starfield
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const twinkle = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
    const sx = (s.x + pointerParallaxX * 0.025) * width;
    const sy = (s.y + pointerParallaxY * 0.025) * height;
    ctx.globalAlpha = s.alpha * (0.45 + 0.55 * twinkle);
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 2. Shooting stars
  nextShootTime -= dt;
  if (nextShootTime <= 0) {
    spawnShootingStar();
    nextShootTime = 4.2 + Math.random() * 5.2;
  }
  for (let i = shootingStars.length - 1; i >= 0; i--) {
    const st = shootingStars[i];
    st.life += dt;
    st.x += st.vx * dt;
    st.y += st.vy * dt;
    if (st.life >= st.maxLife) {
      shootingStars.splice(i, 1);
      continue;
    }
    const progress = st.life / st.maxLife;
    const alpha = Math.sin(progress * Math.PI) * 0.85;
    const ang = Math.atan2(st.vy, st.vx);
    const tx = st.x - Math.cos(ang) * st.len;
    const ty = st.y - Math.sin(ang) * st.len;
    const g = ctx.createLinearGradient(st.x, st.y, tx, ty);
    g.addColorStop(0, `rgba(255, 245, 225, ${alpha})`);
    g.addColorStop(0.35, `rgba(255, 168, 198, ${alpha * 0.5})`);
    g.addColorStop(1, 'rgba(255, 168, 198, 0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(st.x, st.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
  }

  // 3. Distant floating sky lanterns
  for (let i = lanterns.length - 1; i >= 0; i--) {
    const l = lanterns[i];
    l.y -= l.vy * dt;
    if (l.y < -90) {
      if (l.text) {
        lanterns.splice(i, 1);
      } else {
        l.y = height + 40;
        l.x = width * 0.08 + Math.random() * width * 0.84;
      }
      continue;
    }
    drawLantern(l, t);
  }

  // 4. Auto-orbit & physics smoothing
  zoom += (targetZoom - zoom) * 0.08;
  if (!isDragging) {
    velY += (0.0036 - velY) * 0.025;
    velX *= 0.94;
    rotY += velY;
    rotX += velX;
    // Gently drift pitch back to graceful display angle
    rotX += (-0.16 - rotX) * 0.01;
  }

  const effRotY = rotY + pointerParallaxX * 0.55;
  const effRotX = rotX + pointerParallaxY * 0.42;
  const { cx, cy, baseScale, openHeight } = getSceneMetrics();
  // Show her sculpted Heart-Shaped Portrait above BOTH the Countdown Card & Birthday Face
  const drawCy = cy;
  const locketSize = syncLocketPosition(cx, drawCy, baseScale, openHeight) || baseScale * 1.1;

  // Ambient halo behind sculpture
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const haloSize = baseScale * (currentShape === 'heart' ? 1.85 : 1.7);
  ctx.globalAlpha = 0.24 + 0.05 * Math.sin(t * 2.1);
  ctx.drawImage(SPRITES.rose, cx - haloSize, drawCy - haloSize, haloSize * 2, haloSize * 2);
  ctx.globalAlpha = 0.12;
  ctx.drawImage(SPRITES.gold, cx - haloSize * 0.68, drawCy - haloSize * 0.68, haloSize * 1.36, haloSize * 1.36);
  ctx.restore();

  // Realistic double heartbeat pulse for Heart sculpture
  const beatCycle = (t * 1.12) % 1;
  const lub = Math.exp(-Math.pow((beatCycle - 0.14) / 0.065, 2));
  const dub = Math.exp(-Math.pow((beatCycle - 0.30) / 0.055, 2)) * 0.62;
  const heartPulse = currentShape === 'heart' ? 1 + (lub + dub) * 0.068 : 1 + Math.sin(t * 1.4) * 0.015;

  // 5. Morph & project 3D sculpture particles
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const p = particles[i];
    p.x += (p.tx - p.x) * p.speed;
    p.y += (p.ty - p.y) * p.speed;
    p.z += (p.tz - p.z) * p.speed;

    let px = p.x;
    let py = p.y;
    let pz = p.z;

    if (p.group === 'heart') {
      px *= heartPulse;
      py *= heartPulse;
      pz *= heartPulse;
    } else if (p.group === 'ring') {
      // Gentle counter-swirl shimmer on orbital rings
      const bob = Math.sin(t * 1.4 + p.phase) * 0.018;
      py += bob;
    } else if (p.group === 'flame') {
      if (!candlesLit) {
        projectedPool[i] = null;
        continue;
      }
      px += Math.sin(t * 11 + p.phase) * 0.018;
      py += Math.sin(t * 14 + p.phase * 1.4) * 0.028;
    } else {
      py += Math.sin(t * 1.2 + p.phase) * 0.01;
    }

    const proj = project3D(px, py, pz, effRotY, effRotX, cx, drawCy, baseScale);
    projectedPool[i] = { proj, p };
  }

  // Depth-sort back to front for crisp 3D volume
  projectedPool.sort((a, b) => {
    if (!a) return -1;
    if (!b) return 1;
    return b.proj.z - a.proj.z;
  });

  // Render glowing 3D particle sculpture
  // Keep front heart particles softly cleared inside her portrait silhouette (Circle on Countdown, Heart on Birthday)
  const isBirthdayFace = isBirthdayNow || isPreviewMode;
  const locketClearR = currentShape === 'heart' ? locketSize * (isBirthdayFace ? 0.44 : 0.51) : 0;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const item = projectedPool[i];
    if (!item) continue;
    const { proj, p } = item;
    if (proj.p <= 0.05) continue;

    let locketFade = 1;
    if (locketClearR > 0 && p.group === 'heart') {
      const dx = isBirthdayFace ? (proj.sx - cx) / 1.04 : proj.sx - cx;
      const dy = isBirthdayFace ? (proj.sy - (drawCy - locketSize * 0.04)) / 0.94 : proj.sy - drawCy;
      const dCenter = Math.hypot(dx, dy);
      if (dCenter < locketClearR) continue;
      if (dCenter < locketClearR * 1.13) {
        locketFade = (dCenter - locketClearR) / (locketClearR * 0.13);
      }
    }

    const depthAlpha = Math.max(0.18, Math.min(1, (proj.p - 0.55) * 1.35)) * locketFade;
    const shimmer = 0.72 + 0.28 * Math.sin(t * 3.1 + p.phase);
    const radius = p.size * proj.p * (p.group === 'flame' ? 5.6 : 4.25) * (isMobile() ? 0.92 : 1.05);

    ctx.globalAlpha = depthAlpha * shimmer * p.twinkle;
    ctx.drawImage(SPRITES[p.sprite], proj.sx - radius, proj.sy - radius, radius * 2, radius * 2);
  }
  ctx.restore();

  // 6. Smoke wisps after blowing out birthday candles
  for (let i = smokeParticles.length - 1; i >= 0; i--) {
    const sm = smokeParticles[i];
    sm.life += dt;
    if (sm.life >= sm.maxLife) {
      smokeParticles.splice(i, 1);
      continue;
    }
    const pr = sm.life / sm.maxLife;
    sm.x += (sm.vx + Math.sin(t * 3 + i) * 14) * dt;
    sm.y += sm.vy * dt;
    ctx.globalAlpha = (1 - pr) * 0.26;
    ctx.fillStyle = '#e9dfe8';
    ctx.beginPath();
    ctx.arc(sm.x, sm.y, sm.r + pr * 16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 7. 3D Tumbling Rose Petals
  for (let i = 0; i < petals.length; i++) {
    const pt = petals[i];
    pt.y += pt.vy * dt;
    pt.x += (pt.vx + Math.sin(t * pt.swayFreq + pt.phase) * pt.swayAmp) * dt;
    pt.rot += pt.rotSpeed * dt;
    pt.flipPhase += pt.flipSpeed * dt;

    if (pt.y > height + 36 || pt.x < -50 || pt.x > width + 50) {
      petals[i] = makePetal(false);
      continue;
    }

    const scaleX = Math.max(0.2, Math.abs(Math.cos(pt.flipPhase)));
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot);
    ctx.scale(scaleX, 1);
    ctx.fillStyle = `${pt.tint}${pt.alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, -pt.size);
    ctx.bezierCurveTo(pt.size * 0.9, -pt.size * 0.7, pt.size * 0.85, pt.size * 0.65, 0, pt.size);
    ctx.bezierCurveTo(-pt.size * 0.85, pt.size * 0.65, -pt.size * 0.9, -pt.size * 0.7, 0, -pt.size);
    ctx.fill();
    ctx.restore();
  }

  // 8. Birthday Celebration Animation Layer (Orbiting Hearts, Balloons, Foil Confetti & Fireworks!)
  if (isBirthdayNow || isPreviewMode) {
    // 8a. Soft translucent heart balloons floating up beside the portrait
    for (let i = 0; i < balloons.length; i++) {
      const b = balloons[i];
      b.y -= b.vy * dt;
      if (b.y < -120) {
        balloons[i] = makeBalloon(b.idx, false);
        continue;
      }
      drawBirthdayBalloon(b, t);
    }

    // 8b. Orbiting glowing mini hearts & golden dust gracefully circling the Heart Locket
    const orbitCount = isMobile() ? 10 : 14;
    const orbitRx = Math.max(locketSize * 0.68, baseScale * 0.95);
    const orbitRy = Math.max(locketSize * 0.24, baseScale * 0.34);
    for (let i = 0; i < orbitCount; i++) {
      const ang = t * 0.68 + (i * Math.PI * 2) / orbitCount;
      const ox = cx + Math.cos(ang) * orbitRx;
      const oy = drawCy + Math.sin(ang) * orbitRy + Math.sin(ang * 2 + t) * 14;
      const depth = (Math.sin(ang) + 1) * 0.5; // 0 = behind, 1 = front
      const hs = 8 + depth * 9;
      const col = i % 3 === 0 ? '#ffe4ad' : i % 2 === 0 ? '#ff98c0' : '#fff0f6';
      const textDim = document.body.classList.contains('pixel-text-active') ? 0.18 : 1;
      drawMiniHeart(ox, oy, hs, col, (0.36 + depth * 0.58) * textDim);
      // Soft halo spark behind each orbiting heart
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (0.25 + depth * 0.28) * textDim;
      const gr = hs * 1.45;
      ctx.drawImage(i % 3 === 0 ? SPRITES.gold : SPRITES.rose, ox - gr, oy - gr, gr * 2, gr * 2);
      ctx.restore();
    }

    // 8c. Tumbling foil confetti ribbons
    for (let i = 0; i < confettiPieces.length; i++) {
      const c = confettiPieces[i];
      c.y += c.vy * dt;
      c.x += (c.vx + Math.sin(t * c.swayFreq + c.phase) * c.swayAmp) * dt;
      c.rot += c.rotSpeed * dt;
      c.flipPhase += c.flipSpeed * dt;
      if (c.y > height + 24 || c.x < -40 || c.x > width + 40) {
        confettiPieces[i] = makeConfetti(false);
        continue;
      }
      const flip = Math.max(0.18, Math.abs(Math.cos(c.flipPhase)));
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.scale(flip, 1);
      ctx.globalAlpha = c.alpha;
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }

    // 8d. Lush fireworks framing the Heart Portrait sky
    fireworkTimer -= dt;
    if (fireworkTimer <= 0) {
      const side = Math.random() < 0.5 ? 0.18 + Math.random() * 0.2 : 0.62 + Math.random() * 0.2;
      launchFirework(width * side, height * (0.1 + Math.random() * 0.28));
      fireworkTimer = 0.78 + Math.random() * 0.85;
    }
  }
  if (fireworks.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = fireworks.length - 1; i >= 0; i--) {
      const fw = fireworks[i];
      fw.life += dt;
      if (fw.life >= fw.maxLife) {
        fireworks.splice(i, 1);
        continue;
      }
      fw.trail.push({ x: fw.x, y: fw.y });
      if (fw.trail.length > 5) fw.trail.shift();

      fw.vy += 68 * dt;
      fw.vx *= 0.985;
      fw.vy *= 0.985;
      fw.x += fw.vx * dt;
      fw.y += fw.vy * dt;

      const fade = 1 - fw.life / fw.maxLife;
      for (let k = 0; k < fw.trail.length; k++) {
        const tr = fw.trail[k];
        const trAlpha = fade * (k / fw.trail.length) * 0.35;
        const trR = fw.size * 0.55;
        ctx.globalAlpha = trAlpha;
        ctx.drawImage(SPRITES[fw.sprite], tr.x - trR, tr.y - trR, trR * 2, trR * 2);
      }
      ctx.globalAlpha = fade;
      const r = fw.size * (0.6 + fade * 0.5);
      ctx.drawImage(SPRITES[fw.sprite], fw.x - r, fw.y - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  // 9. Interactive Burst Sparks & Mini Hearts
  if (bursts.length > 0) {
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        bursts.splice(i, 1);
        continue;
      }
      b.vy += b.gravity * dt;
      b.vx *= 0.975;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const fade = 1 - b.life / b.maxLife;

      if (b.isHeart) {
        drawMiniHeart(b.x, b.y, b.size * 0.9, '#ff8fb1', fade);
      } else {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = fade;
        const r = b.size * (0.55 + fade * 0.45);
        ctx.drawImage(SPRITES[b.sprite], b.x - r, b.y - r, r * 2, r * 2);
        ctx.restore();
      }
    }
  }

  // 10. Real-Color Photo Pixel Assembly Animation (31 December Birthday Page)
  if ((isBirthdayNow || isPreviewMode) && pixelCanvas && pixelCtx) {
    renderPixelPortrait(now, dt, cx, drawCy, locketSize);
  } else if (pixelCtx) {
    pixelCtx.clearRect(0, 0, width, height);
  }

  requestAnimationFrame(renderFrame);
}

/* ==========================================================================
   REAL-COLOR PIXEL MORPH ENGINE:
   Intro assembly → 4s Crystal-Clear HD Photo ↔ 3s "Happy Birthday Paromita" Pixels!
   ========================================================================== */
let photoPixels = [];
let textTargets = [];
let textCacheKey = '';
let pixelAssemblyStart = 0;
let pixelCycleStart = 0;
let pixelPhase = 'idle'; // 'idle' | 'intro' | 'cycle'
let pixelImageReady = false;
let pixelSampleFallback = false;

const PIC_HOLD_SEC = 5.0;      // calm hold on her razor-sharp HD picture
const TO_TEXT_SEC = 1.6;       // slow dreamy swirl from picture → pixel text
const TEXT_HOLD_SEC = 3.0;     // pure sparkling pixel "Happy Birthday Paromita" hold
const TO_PIC_SEC = 1.6;        // slow dreamy swirl from pixel text → picture
const TEXT_TOTAL_SEC = TO_TEXT_SEC + TEXT_HOLD_SEC + TO_PIC_SEC;
const CYCLE_TOTAL_SEC = PIC_HOLD_SEC + TEXT_TOTAL_SEC;

const HEART_PATH_DATA =
  'M 50 91 C 48 89.5, 5 61.5, 5 32.5 C 5 14, 19.5 3.5, 33.5 3.5 C 42 3.5, 47.6 8.8, 50 14.8 C 52.4 8.8, 58 3.5, 66.5 3.5 C 80.5 3.5, 95 14, 95 32.5 C 95 61.5, 52 89.5, 50 91 Z';

function easeInOutCubic(u) {
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

function easeOutCubic(u) {
  return 1 - Math.pow(1 - u, 3);
}

function buildTextTargets() {
  const key = `${Math.round(width)}x${Math.round(height)}`;
  if (key === textCacheKey && textTargets.length > 0) return;
  textCacheKey = key;

  const tw = Math.min(width * 0.9, 640);
  const th = Math.min(Math.max(150, height * 0.34), 240);
  const off = document.createElement('canvas');
  off.width = Math.round(tw);
  off.height = Math.round(th);
  const octx = off.getContext('2d');

  octx.clearRect(0, 0, off.width, off.height);
  octx.fillStyle = '#ffffff';
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';

  const line1Size = Math.round(Math.max(26, Math.min(54, tw * 0.098)));
  const line2Size = Math.round(Math.max(32, Math.min(70, tw * 0.125)));

  // Use clean bold sans-serif for maximum pure-pixel legibility!
  octx.font = `700 ${line1Size}px "Plus Jakarta Sans", system-ui, sans-serif`;
  octx.fillText('Happy Birthday', off.width / 2, off.height * 0.32);

  octx.font = `700 ${line2Size}px "Plus Jakarta Sans", system-ui, sans-serif`;
  octx.fillText(config.partnerName || 'Paromita', off.width / 2, off.height * 0.7);

  const imgData = octx.getImageData(0, 0, off.width, off.height).data;
  const step = width < 520 ? 3 : 4;
  const pts = [];

  for (let y = 0; y < off.height; y += step) {
    for (let x = 0; x < off.width; x += step) {
      if (imgData[(y * off.width + x) * 4 + 3] > 120) {
        pts.push({
          ox: x - off.width / 2,
          oy: y - off.height / 2,
          isName: y > off.height * 0.52
        });
      }
    }
  }

  // Shuffle slightly so pixel assignment looks like an organic swirling galaxy
  for (let i = pts.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pts[i];
    pts[i] = pts[j];
    pts[j] = tmp;
  }

  textTargets = pts;

  // Bind each photo pixel smoothly to a text pixel coordinate
  for (let i = 0; i < photoPixels.length; i++) {
    const tgt = textTargets.length > 0 ? textTargets[i % textTargets.length] : { ox: 0, oy: 0, isName: false };
    photoPixels[i].tox = tgt.ox;
    photoPixels[i].toy = tgt.oy;
    photoPixels[i].isName = tgt.isName;
  }
}

function buildPixelSamplesFromImage(img) {
  const cols = isMobile() ? 46 : 56;
  const rows = Math.round(cols * 0.946);
  const off = document.createElement('canvas');
  off.width = cols;
  off.height = rows;
  const octx = off.getContext('2d');

  // Scale heart path from viewBox (0..100 x 0..94.6) to offscreen sampling grid
  octx.save();
  const heartPath = new Path2D(HEART_PATH_DATA);
  octx.scale(cols / 100, rows / 94.6);
  octx.clip(heartPath);
  octx.drawImage(img, -3.5, -15, 104, 138.67);
  octx.restore();

  const list = [];
  let data = null;
  try {
    data = octx.getImageData(0, 0, cols, rows).data;
  } catch (_) {
    pixelSampleFallback = true;
  }

  const warmPalette = ['#ffcf96', '#f29ab8', '#b84c3c', '#ffe8d2', '#d97a6c', '#f5b8c8'];
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = cols;
  maskCanvas.height = rows;
  const mctx = maskCanvas.getContext('2d');
  mctx.save();
  mctx.scale(cols / 100, rows / 94.6);
  mctx.fillStyle = '#fff';
  mctx.fill(heartPath);
  mctx.restore();
  let maskData = null;
  try {
    maskData = mctx.getImageData(0, 0, cols, rows).data;
  } catch (_) {}

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const idx = (y * cols + x) * 4;
      let r, g, b, a;
      if (data) {
        r = data[idx];
        g = data[idx + 1];
        b = data[idx + 2];
        a = data[idx + 3];
        if (a < 130) continue;
      } else {
        if (maskData && maskData[idx + 3] < 130) continue;
        const hex = warmPalette[(x * 7 + y * 13) % warmPalette.length];
        r = parseInt(hex.slice(1, 3), 16);
        g = parseInt(hex.slice(3, 5), 16);
        b = parseInt(hex.slice(5, 7), 16);
      }

      const vbX = ((x + 0.5) / cols) * 100;
      const vbY = ((y + 0.5) / rows) * 94.6;
      const nx = (vbX - 50) / 116;
      const ny = (vbY - 48) / 112;

      const angle = Math.atan2(ny, nx) + (Math.random() - 0.5) * 1.4;
      const dist = 0.75 + Math.random() * 1.9;
      const sx = Math.cos(angle) * dist * (width * 0.42);
      const sy = Math.sin(angle) * dist * (height * 0.36) - 40 + Math.random() * 80;

      // Luminous rose-gold/champagne text tint blended cleanly so dark pixels shine brightly as text
      const tr = Math.min(255, Math.round(r * 0.32 + 255 * 0.68));
      const tg = Math.min(255, Math.round(g * 0.32 + 216 * 0.68));
      const tb = Math.min(255, Math.round(b * 0.32 + 190 * 0.68));

      const delay = (1 - y / rows) * 0.32 + Math.random() * 0.22;
      list.push({
        nx,
        ny,
        sx,
        sy,
        tox: 0,
        toy: 0,
        isName: false,
        r,
        g,
        b,
        tr,
        tg,
        tb,
        delay,
        dur: 0.85 + Math.random() * 0.3,
        spin: (Math.random() - 0.5) * 2.0,
        twinkle: Math.random() * Math.PI * 2,
        jitter: Math.random() * 0.14
      });
    }
  }

  photoPixels = list;
  textCacheKey = '';
  buildTextTargets();
  pixelImageReady = true;
  if (isBirthdayNow || isPreviewMode) {
    startPixelAssembly(false);
  }
}

function startPixelAssembly(jumpToText = false) {
  if (!pixelImageReady || photoPixels.length === 0) return;
  buildTextTargets();
  const now = performance.now();
  if (jumpToText) {
    // Jump directly into the 3s "Happy Birthday Paromita" pixel morph!
    pixelPhase = 'cycle';
    pixelCycleStart = now - PIC_HOLD_SEC * 1000;
    document.body.classList.remove('portrait-hd-ready');
    document.body.classList.add('pixel-text-active');
    return;
  }
  document.body.classList.remove('portrait-hd-ready', 'pixel-text-active');
  pixelPhase = 'intro';
  pixelAssemblyStart = now;
}

function renderPixelPortrait(now, _dt, cx, cy, locketSize) {
  pixelCtx.clearRect(0, 0, width, height);
  if (!pixelImageReady || photoPixels.length === 0 || pixelPhase === 'idle') return;

  buildTextTargets();

  const cols = isMobile() ? 46 : 56;
  const pxW = locketSize;
  const pxH = locketSize * 0.946;
  const baseCell = Math.max(2.6, (pxW / cols) * 1.06);
  const textCell = width < 520 ? 2.55 : 3.1;

  // Phase A: Initial swirling pixel assembly into her Heart Portrait
  if (pixelPhase === 'intro') {
    const elapsed = (now - pixelAssemblyStart) * 0.001;
    if (elapsed > 1.35) {
      document.body.classList.add('portrait-hd-ready');
    }
    const globalFade = elapsed > 1.48 ? Math.max(0, 1 - (elapsed - 1.48) / 0.42) : 1;

    for (let i = 0; i < photoPixels.length; i++) {
      const pt = photoPixels[i];
      const localT = (elapsed - pt.delay) / pt.dur;
      if (localT <= 0) continue;
      const u = Math.min(1, localT);
      const e = easeOutCubic(u);

      const tx = cx + pt.nx * pxW;
      const ty = cy + pt.ny * pxH;
      const swirl = (1 - e) * pt.spin * 56;
      const x = tx + pt.sx * (1 - e) + Math.cos(u * Math.PI) * swirl;
      const y = ty + pt.sy * (1 - e) + Math.sin(u * Math.PI) * swirl * 0.5;
      const size = baseCell * (0.58 + 0.42 * e + (1 - e) * 0.72);

      pixelCtx.globalAlpha = Math.min(1, localT * 2.2) * globalFade;
      pixelCtx.fillStyle = `rgb(${pt.r},${pt.g},${pt.b})`;
      if (u < 0.8) {
        pixelCtx.beginPath();
        pixelCtx.arc(x, y, size * 0.52, 0, Math.PI * 2);
        pixelCtx.fill();
      } else {
        pixelCtx.fillRect(x - size * 0.5, y - size * 0.5, size, size);
      }
    }
    pixelCtx.globalAlpha = 1;

    if (elapsed >= 1.92) {
      pixelPhase = 'cycle';
      pixelCycleStart = now; // Start exact 4.0s HD Picture hold!
    }
    return;
  }

  // Phase B: Seamless repeating cycle — 4s Picture ↔ 3s "Happy Birthday Paromita" Pixels!
  const cycleT = ((now - pixelCycleStart) * 0.001) % CYCLE_TOTAL_SEC;

  // Sub-phase B1: 0.0s → 4.0s — Razor-sharp HD Picture inside Heart frame!
  if (cycleT < PIC_HOLD_SEC) {
    document.body.classList.add('portrait-hd-ready');
    document.body.classList.remove('pixel-text-active');
    return;
  }

  // Sub-phase B2: 4.0s → 7.0s (EXACT 3 seconds) — Pixels morph into razor-sharp "Happy Birthday Paromita" & back!
  const tText = cycleT - PIC_HOLD_SEC; // 0..3.0s
  document.body.classList.remove('portrait-hd-ready');
  document.body.classList.add('pixel-text-active');

  let morph; // 0 = photo pos, 1 = text pos
  if (tText < TO_TEXT_SEC) {
    morph = tText / TO_TEXT_SEC;
  } else if (tText < TO_TEXT_SEC + TEXT_HOLD_SEC) {
    morph = 1;
  } else {
    morph = 1 - (tText - (TO_TEXT_SEC + TEXT_HOLD_SEC)) / TO_PIC_SEC;
  }

  // Soft dark velvet glow strictly behind the pixel text so pure pixel letters POP clearly
  const textBgAlpha =
    tText >= TO_TEXT_SEC * 0.6 && tText <= TO_TEXT_SEC + TEXT_HOLD_SEC + TO_PIC_SEC * 0.4
      ? Math.min(
          1,
          (tText - TO_TEXT_SEC * 0.6) / 0.45,
          (TO_TEXT_SEC + TEXT_HOLD_SEC + TO_PIC_SEC * 0.4 - tText) / 0.45
        )
      : 0;

  if (textBgAlpha > 0.02) {
    const backdropW = Math.min(width * 0.92, 620);
    const backdropH = Math.min(Math.max(150, height * 0.34), 240);
    const bg = pixelCtx.createRadialGradient(cx, cy, 12, cx, cy, backdropW * 0.56);
    bg.addColorStop(0, `rgba(14, 3, 20, ${0.8 * textBgAlpha})`);
    bg.addColorStop(0.68, `rgba(14, 3, 20, ${0.46 * textBgAlpha})`);
    bg.addColorStop(1, 'rgba(14, 3, 20, 0)');
    pixelCtx.fillStyle = bg;
    pixelCtx.fillRect(cx - backdropW * 0.6, cy - backdropH * 0.75, backdropW * 1.2, backdropH * 1.5);
  }

  for (let i = 0; i < photoPixels.length; i++) {
    const pt = photoPixels[i];
    const staggered =
      morph > 0 && morph < 1
        ? Math.max(0, Math.min(1, (morph - pt.jitter * 0.5) / (1 - pt.jitter * 0.5)))
        : morph;
    const e = easeInOutCubic(staggered);

    const hx = cx + pt.nx * pxW;
    const hy = cy + pt.ny * pxH;
    const tx = cx + pt.tox;
    const ty = cy + pt.toy;

    const arc = Math.sin(e * Math.PI) * pt.spin * 30;
    const x = hx + (tx - hx) * e + arc;
    const y = hy + (ty - hy) * e + Math.sin(e * Math.PI) * (pt.ny * 26);

    // Pure original photo RGB on photo side → bright high-contrast ivory & champagne-gold pixels for text!
    let cr, cg, cb;
    if (pt.isName) {
      cr = Math.round(pt.r + (255 - pt.r) * e);
      cg = Math.round(pt.g + (214 - pt.g) * e);
      cb = Math.round(pt.b + (132 - pt.b) * e);
    } else {
      cr = Math.round(pt.r + (255 - pt.r) * e);
      cg = Math.round(pt.g + (248 - pt.g) * e);
      cb = Math.round(pt.b + (242 - pt.b) * e);
    }

    const shimmer = e > 0.85 ? 0.88 + 0.12 * Math.sin(now * 0.005 + pt.twinkle) : 1;
    const size = baseCell * (1 - e * 0.25) + textCell * 0.92 * e;

    pixelCtx.globalAlpha = shimmer;
    pixelCtx.fillStyle = `rgb(${cr},${cg},${cb})`;

    // Pure crisp glowing pixel tiles when locked in text; sparkling dots during dreamy flight!
    if (e > 0.82) {
      pixelCtx.fillRect(x - size * 0.48, y - size * 0.48, size * 0.96, size * 0.96);
    } else {
      pixelCtx.beginPath();
      pixelCtx.arc(x, y, size * 0.5, 0, Math.PI * 2);
      pixelCtx.fill();
    }
  }

  pixelCtx.globalAlpha = 1;
}

// Preload original photo for pixel sampling
const pixelSourceImg = new Image();
pixelSourceImg.crossOrigin = 'anonymous';
pixelSourceImg.onload = () => buildPixelSamplesFromImage(pixelSourceImg);
pixelSourceImg.src = 'paromita.jpg';
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    textCacheKey = '';
    if (photoPixels.length > 0) buildTextTargets();
  });
}

/* ==========================================================================
   COUNTDOWN & CELEBRATION MODE CONTROLLER
   ========================================================================== */
let prevSecond = -1;

function getEffectiveTarget() {
  const parsed = new Date(config.targetDate);
  if (!Number.isNaN(parsed.getTime())) return parsed;
  return new Date('2026-12-31T00:00:00+06:00');
}

function applyModeClasses() {
  const celebrate = isBirthdayNow || isPreviewMode;
  document.body.classList.toggle('mode-celebration', celebrate);
  document.body.classList.toggle('mode-countdown', !celebrate);
  dom.countdownStage.hidden = celebrate;
  dom.birthdayStage.hidden = !celebrate;

  if (celebrate) {
    setSculptureShape('heart', false);
    dom.titleRest.textContent = 'Happy Birthday';
    if (pixelImageReady && pixelPhase === 'idle') {
      startPixelAssembly(false);
    }
  }
}

function updateCountdown() {
  const now = new Date();
  const target = getEffectiveTarget();
  const diff = target.getTime() - now.getTime();

  // Consider it birthday for the full 24h day starting at 31 December 12:00 AM
  const withinBirthdayDay = diff <= 0 && diff > -24 * 60 * 60 * 1000;

  if (withinBirthdayDay !== isBirthdayNow) {
    isBirthdayNow = withinBirthdayDay;
    applyModeClasses();
    if (isBirthdayNow) {
      for (let i = 0; i < 4; i++) setTimeout(() => launchFirework(), i * 280);
    }
  }

  if (diff <= 0 && !withinBirthdayDay) {
    // Roll forward automatically to next year's birthday
    const next = new Date(target);
    while (next.getTime() <= now.getTime()) {
      next.setFullYear(next.getFullYear() + 1);
    }
    const rDiff = next.getTime() - now.getTime();
    renderTimeTiles(rDiff);
    renderProgress(now, next);
    return;
  }

  if (diff > 0) {
    renderTimeTiles(diff);
    renderProgress(now, target);
  }
}

function renderTimeTiles(diffMs) {
  const totalSec = Math.max(0, Math.floor(diffMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  dom.cdDays.textContent = pad2(days);
  dom.cdHours.textContent = pad2(hours);
  dom.cdMinutes.textContent = pad2(minutes);
  dom.cdSeconds.textContent = pad2(seconds);

  if (seconds !== prevSecond) {
    prevSecond = seconds;
    dom.cdSeconds.classList.add('tick');
    setTimeout(() => dom.cdSeconds.classList.remove('tick'), 180);
  }
}

function renderProgress() {}

/* ==========================================================================
   APPLY PERSONALIZATION CONFIG TO DOM
   ========================================================================== */
function applyConfigToUI() {
  const dateLabel = formatDateLabel(config.targetDate);
  document.title = `31 December — Countdown for ${config.partnerName}`;
  dom.partnerNameDisplay.textContent = config.partnerName;
  dom.letterPartnerName.textContent = config.partnerName;
  dom.letterSenderName.textContent = config.senderName;
  dom.letterDate.textContent = dateLabel;
  dom.letterBody.textContent = config.letterText;

  applyModeClasses();
  if (isBirthdayNow || isPreviewMode) {
    document.title = `Happy Birthday ${config.partnerName} — ${dateLabel}`;
  }
  updateCountdown();
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));
}

/* ==========================================================================
   DREAMY WEB AUDIO API MUSIC BOX ("Happy Birthday" Lullaby)
   ========================================================================== */
let audioCtx = null;
let musicPlaying = true;
let melodyTimer = null;
let melodyStarted = false;

function ensureAudioCtx() {
  if (!audioCtx) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    audioCtx = new AudioCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playMusicBoxNote(freq, startTime, duration = 1.6, gainLevel = 0.08) {
  if (!audioCtx || !freq) return;
  const osc = audioCtx.createOscillator();
  const over = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const overGain = audioCtx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, startTime);
  over.type = 'triangle';
  over.frequency.setValueAtTime(freq * 2, startTime);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(gainLevel, startTime + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  overGain.gain.setValueAtTime(0.0001, startTime);
  overGain.gain.exponentialRampToValueAtTime(gainLevel * 0.22, startTime + 0.015);
  overGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * 0.45);

  osc.connect(gain);
  over.connect(overGain);
  overGain.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start(startTime);
  over.start(startTime);
  osc.stop(startTime + duration + 0.05);
  over.stop(startTime + duration + 0.05);
}

function playSoftChime(freq = 783.99, volume = 0.04) {
  if (!musicPlaying || !audioCtx) return;
  playMusicBoxNote(freq, audioCtx.currentTime, 0.85, volume);
}

// Gentle romantic music-box arrangement of "Happy Birthday" in F major
const MELODY_SEQ = [
  // [noteHz, beatDuration, bassHz]
  [261.63, 0.42, 0], [261.63, 0.28, 0], [293.66, 0.68, 174.61], [261.63, 0.68, 0], [349.23, 0.68, 220.0], [329.63, 1.25, 130.81],
  [261.63, 0.42, 0], [261.63, 0.28, 0], [293.66, 0.68, 130.81], [261.63, 0.68, 0], [392.00, 0.68, 196.0], [349.23, 1.25, 174.61],
  [261.63, 0.42, 0], [261.63, 0.28, 0], [523.25, 0.68, 174.61], [440.00, 0.68, 220.0], [349.23, 0.68, 233.08], [329.63, 0.68, 196.0], [293.66, 1.15, 233.08],
  [466.16, 0.42, 0], [466.16, 0.28, 0], [440.00, 0.68, 174.61], [349.23, 0.68, 130.81], [392.00, 0.68, 196.0], [349.23, 1.65, 174.61]
];

function scheduleMelodyLoop() {
  if (!musicPlaying || !audioCtx) return;
  clearTimeout(melodyTimer);
  melodyStarted = true;
  let offset = 0.08;
  for (const [freq, dur, bass] of MELODY_SEQ) {
    playMusicBoxNote(freq * 1.5, audioCtx.currentTime + offset, Math.max(1.25, dur * 1.9), 0.06);
    if (bass) {
      playMusicBoxNote(bass, audioCtx.currentTime + offset, 2.3, 0.036);
    }
    offset += dur;
  }
  melodyTimer = setTimeout(scheduleMelodyLoop, (offset + 0.85) * 1000);
}

function startMusicIfNeeded() {
  if (!musicPlaying) return;
  const ctxAudio = ensureAudioCtx();
  if (!ctxAudio) return;
  if (ctxAudio.state === 'running' && !melodyStarted) {
    scheduleMelodyLoop();
  } else if (ctxAudio.state === 'suspended') {
    ctxAudio.resume().then(() => {
      if (musicPlaying && !melodyStarted) {
        scheduleMelodyLoop();
      }
    }).catch(() => {});
  }
}

// Auto-start & unlock audio on very first gesture (handles mobile Chrome/Safari autoplay policies)
function unlockAutoplay() {
  startMusicIfNeeded();
  if (audioCtx && audioCtx.state === 'running') {
    ['pointerdown', 'touchstart', 'click', 'keydown'].forEach((ev) => {
      window.removeEventListener(ev, unlockAutoplay, true);
    });
  }
}
['pointerdown', 'touchstart', 'click', 'keydown'].forEach((ev) => {
  window.addEventListener(ev, unlockAutoplay, { capture: true, passive: true });
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && musicPlaying) startMusicIfNeeded();
});
window.addEventListener('focus', () => {
  if (musicPlaying) startMusicIfNeeded();
});
window.addEventListener('pageshow', () => {
  if (musicPlaying) startMusicIfNeeded();
});

/* ==========================================================================
   MODALS & UI CONTROLS
   ========================================================================== */
function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.hidden = false;
  el.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
  requestAnimationFrame(() => el.classList.add('open'));
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('open');
  el.setAttribute('aria-hidden', 'true');
  setTimeout(() => {
    el.hidden = true;
    if (!document.querySelector('.modal-backdrop.open')) {
      document.body.classList.remove('modal-open');
    }
  }, 280);
}

document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => closeModal(btn.dataset.close));
});

document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal(backdrop.id);
  });
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-backdrop.open').forEach((m) => closeModal(m.id));
  }
});

// Tapping her floating portrait locket triggers love sparkles, chimes & real-color pixel rebuild wave!
if (dom.portraitLocket) {
  dom.portraitLocket.addEventListener('click', () => {
    const rect = dom.portraitLocket.getBoundingClientRect();
    spawnStardustBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 34, true);
    playSoftChime(880, 0.05);
    setTimeout(() => playSoftChime(1046.5, 0.045), 110);
    if ((isBirthdayNow || isPreviewMode) && pixelImageReady) {
      startPixelAssembly(true);
    } else {
      showToast(`My favorite view in the whole world — ${config.partnerName}`);
    }
  });
}

// Love Letter modal & Wax Seal
dom.openLetterBtn.addEventListener('click', () => {
  dom.envelopeStage.hidden = false;
  dom.envelopeStage.classList.remove('opening');
  dom.letterPaper.hidden = true;
  openModal('letterModal');
});

dom.breakSealBtn.addEventListener('click', () => {
  dom.envelopeStage.classList.add('opening');
  playSoftChime(880, 0.045);
  setTimeout(() => {
    dom.envelopeStage.hidden = true;
    dom.letterPaper.hidden = false;
  }, 560);
});

dom.letterHeartBurstBtn.addEventListener('click', () => {
  closeModal('letterModal');
  setSculptureShape('heart', false);
  for (let i = 0; i < 3; i++) {
    setTimeout(() => {
      spawnStardustBurst(width * (0.3 + i * 0.2), height * 0.34, 30, true);
    }, i * 160);
  }
  showToast(`All my love sent to ${config.partnerName}`);
});

/* ==========================================================================
   INITIALIZE
   ========================================================================== */
applyConfigToUI();
setInterval(updateCountdown, 250);
requestAnimationFrame(renderFrame);

// Music always ON by default (attempts instant playback + unlocks on first tap)
startMusicIfNeeded();
