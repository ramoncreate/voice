let micLevel = 0;
let audioContext, analyser, micStream;
const palavra = 'ramoncreate';

const VOL_THRESHOLD = 0.01;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let bgGradColors = [];

function setup() {
  createCanvas(windowWidth, windowHeight);
  noStroke();

  for (let i = 0; i < 4; i++) bgGradColors.push(randomColor());

  setupLetters();
  initMic(); // request mic as soon as the page loads
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function draw() {
  const vol = micLevel;
  const speaking = vol > VOL_THRESHOLD;

  if (speaking) {
    bgGradColors = [];
    for (let i = 0; i < 4; i++) bgGradColors.push(randomColor());
  }

  // Animated mesh-gradient background
  const ctx = drawingContext;
  const meshCols = 30, meshRows = 30;
  const t = reducedMotion ? 0 : frameCount * 0.01;
  for (let j = 0; j < meshRows; j++) {
    for (let i = 0; i < meshCols; i++) {
      const u  = i / (meshCols - 1);
      const v  = j / (meshRows - 1);
      const u2 = constrain(u + 0.1 * sin(TWO_PI * t + v * PI), 0, 1);
      const v2 = constrain(v + 0.1 * sin(TWO_PI * t * 1.2 + u * PI), 0, 1);
      const c00 = color(bgGradColors[0][0], bgGradColors[0][1], bgGradColors[0][2]);
      const c10 = color(bgGradColors[1][0], bgGradColors[1][1], bgGradColors[1][2]);
      const c11 = color(bgGradColors[2][0], bgGradColors[2][1], bgGradColors[2][2]);
      const c01 = color(bgGradColors[3][0], bgGradColors[3][1], bgGradColors[3][2]);
      const col = lerpColor(lerpColor(c00, c10, u2), lerpColor(c01, c11, u2), v2);
      ctx.fillStyle = `rgb(${red(col)|0},${green(col)|0},${blue(col)|0})`;
      ctx.fillRect(
        i * (width / meshCols),     j * (height / meshRows),
        (width / meshCols) + 1,     (height / meshRows) + 1
      );
    }
  }

  updateLetters(vol);
}

// ── DOM letter setup ───────────────────────────────────────────────────────────

function setupLetters() {
  const layer = document.getElementById('word-layer');
  layer.innerHTML = '';
  for (const ch of palavra) {
    const span = document.createElement('span');
    span.className = 'letter';
    span.textContent = ch;
    layer.appendChild(span);
  }
}

function updateLetters(vol) {
  const letters = document.querySelectorAll('.letter');
  const speaking = vol > VOL_THRESHOLD;

  // Normalize to 0–1 then apply an exponential curve for dramatic acceleration
  const rawT = speaking ? Math.min(vol / 0.18, 1) : 0;
  const t    = rawT * rawT; // quadratic ease-in

  // ── Variable-font axes ──────────────────────────────────
  // At rest  → thin (100), condensed (wdth 25), small opsz (8)
  // At peak  → black (900), expanded (wdth 151), large opsz (144)
  const weight = 100 + 800 * t;
  const wdth   = 25  + 126 * t;
  const opsz   = 8   + 136 * t;

  // ── Size: exponential growth ────────────────────────────
  const fontSize = 65 + 260 * (t * t);   // 65 px → 325 px at peak

  // ── Vertical stretch: letterforms distort upward ───────
  // Doubles the exponent for an extra surge at high volumes
  const stretchY = 1 + 3.5 * (t * t);   // 1× → 4.5× at peak

  letters.forEach(el => {
    const jitter = speaking ? (Math.random() - 0.5) * 34 * rawT : 0;
    el.style.fontVariationSettings =
      `'wght' ${weight.toFixed(0)}, 'wdth' ${wdth.toFixed(1)}, 'opsz' ${opsz.toFixed(1)}`;
    el.style.fontSize  = fontSize.toFixed(1) + 'px';
    el.style.transform = `translateY(${jitter.toFixed(1)}px) scaleY(${stretchY.toFixed(3)})`;
  });
}

// ── Mic ───────────────────────────────────────────────────────────────────────

// Fallback: on tap/click, resume a suspended AudioContext (needed on Safari and
// after the browser has put the page to sleep).
function mousePressed()  { resumeOrInit(); }
function touchStarted()  { resumeOrInit(); }

function resumeOrInit() {
  if (audioContext && audioContext.state === 'suspended') audioContext.resume();
  else if (!audioContext) initMic();
}

async function initMic() {
  if (audioContext) return;
  try {
    // Ask for mic immediately — the browser shows its own permission dialog.
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    micStream   = stream;
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    analyser     = audioContext.createAnalyser();
    analyser.fftSize = 256;
    audioContext.createMediaStreamSource(stream).connect(analyser);

    // Try to start the context right away (works on Chrome after permission
    // grant; may stay suspended on Safari until a tap which resumeOrInit handles).
    if (audioContext.state === 'suspended') {
      try { await audioContext.resume(); } catch (_) {}
    }

    const prompt = document.getElementById('micPrompt');
    if (prompt) prompt.classList.add('hidden');

    // Measure RMS amplitude each animation frame
    const buf = new Uint8Array(analyser.frequencyBinCount);
    (function tick() {
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += Math.abs(buf[i] - 128);
      micLevel = (sum / buf.length) / 128;
      requestAnimationFrame(tick);
    })();

  } catch {
    // Mic blocked — the piece still animates without audio.
    const prompt = document.getElementById('micPrompt');
    if (prompt) {
      prompt.textContent = 'tap to enable mic';
      prompt.classList.remove('hidden');
    }
  }
}

// ── Utilities ─────────────────────────────────────────────────────────────────

function randomColor() {
  return [
    Math.floor(Math.random() * 256),
    Math.floor(Math.random() * 256),
    Math.floor(Math.random() * 256),
  ];
}
