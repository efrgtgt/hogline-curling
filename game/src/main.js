// Hogline — Championship Curling.
// You skip EMBER (red) against the FROST skip over four ends, eight stones
// a side. Aim with the mouse, hold to charge weight, release to throw,
// then sweep to carry the stone and hold its line. Closest to the button
// scores; the hammer throws the last stone of the end.

import { RINK, HACK, makeStone, stepPhysics, applySheetRules, scoreEnd, simulateThrow, stoneSpeed, clamp } from './sheet.js';
import { chooseShot, SHOT_NAMES } from './ai.js';
import { drawRink, drawTitle, TEAMS } from './render.js';
import { ensureAudio, setSlideAudio, clack, releaseWhoosh, scoreChime } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const state = {
  phase: 'title', // title | aim | charge | sliding | endScore | matchEnd
  stones: [],
  end: 1, totalEnds: 4, stonesPerEnd: 8,
  totals: [0, 0], endScores: [],
  hammer: 0, turn: 0, thrown: [0, 0],
  aimAngle: 0, power: 0.46, spin: 0.85, aimPath: [],
  runningStone: null, sweeping: false, brushMarks: [],
  banner: null, counting: null,
  chargeDir: 1, aiTimer: 0, settleTimer: 0, message: '',
};

let view = { scale: 1, ox: 0, oy: 0 };
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  const scale = Math.min(canvas.width / RINK.w, canvas.height / RINK.h);
  view = { scale, ox: (canvas.width - RINK.w * scale) / 2, oy: (canvas.height - RINK.h * scale) / 2 };
}
addEventListener('resize', resize);
resize();

function toGame(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
}

function announce(text) { statusEl.textContent = text; state.message = text; }

function newMatch() {
  state.totals = [0, 0];
  state.endScores = [];
  state.end = 1;
  state.hammer = 0;
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.thrown = [0, 0];
  state.counting = null;
  state.banner = { title: `END ${state.end}`, sub: `${TEAMS[state.hammer].name} has the hammer 🔨` };
  setTimeout(() => { if (state.banner && state.banner.title.startsWith('END')) state.banner = null; }, 1900);
  nextThrow();
}

function nextThrow() {
  const totalThrown = state.thrown[0] + state.thrown[1];
  if (totalThrown >= state.stonesPerEnd * 2) return finishEnd();
  // Hammer team throws last, so the other team leads off.
  const leader = 1 - state.hammer;
  state.turn = totalThrown % 2 === 0 ? leader : state.hammer;
  const stone = makeStone(state.turn, HACK.x, HACK.y);
  state.stones.push(stone);
  state.phase = 'aim';
  state.power = 0.46;
  state.aiTimer = 0;
  updateAimPath();
  announce(state.turn === 0
    ? `End ${state.end}. Your stone ${state.thrown[0] + 1} of ${state.stonesPerEnd}. Aim with the mouse, hold to charge.`
    : `End ${state.end}. Frost to throw.`);
}

function updateAimPath() {
  if (state.turn !== 0) { state.aimPath = []; return; }
  const placed = state.stones.filter((s) => s.thrown);
  state.aimPath = simulateThrow(placed, 0, state.aimAngle, state.power, state.spin).path;
}

function throwStone(angle, power, spin) {
  const stone = state.stones[state.stones.length - 1];
  stone.thrown = true;
  stone.moving = true;
  stone.spin = spin;
  const speed = 150 + power * 235;
  stone.vx = Math.sin(angle) * speed;
  stone.vy = -Math.cos(angle) * speed;
  state.thrown[state.turn]++;
  state.runningStone = stone;
  state.phase = 'sliding';
  state.settleTimer = 0;
  releaseWhoosh();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.counting = result.counting;
  const scores = [0, 0];
  if (result.team !== null) scores[result.team] = result.points;
  state.endScores[state.end - 1] = scores;
  state.totals[0] += scores[0];
  state.totals[1] += scores[1];
  state.phase = 'endScore';
  const label = result.team === null
    ? 'Blank end — no score'
    : `${TEAMS[result.team].name} scores ${result.points}!`;
  state.banner = {
    title: label,
    sub: `Ember ${state.totals[0]} — ${state.totals[1]} Frost after end ${state.end}`,
  };
  scoreChime(result.points >= 3);
  announce(`${label}. Ember ${state.totals[0]}, Frost ${state.totals[1]}.`);
  // Hammer passes to the team that did not score; a blank keeps it.
  if (result.team !== null) state.hammer = 1 - result.team;
  setTimeout(() => {
    state.banner = null;
    if (state.end >= state.totalEnds && state.totals[0] !== state.totals[1]) return finishMatch();
    if (state.end >= state.totalEnds) state.totalEnds++; // extra end
    state.end++;
    startEnd();
  }, 3400);
}

function finishMatch() {
  state.phase = 'matchEnd';
  const winner = state.totals[0] > state.totals[1] ? 0 : 1;
  state.banner = {
    title: winner === 0 ? '🏆 EMBER WINS!' : 'FROST WINS',
    sub: `Final: Ember ${state.totals[0]} — ${state.totals[1]} Frost · click for a rematch`,
  };
  scoreChime(true);
  announce(`Match over. ${TEAMS[winner].name} wins ${state.totals[winner]} to ${state.totals[1 - winner]}.`);
}

// ---- input -------------------------------------------------------------
let mouseDown = false;
canvas.addEventListener('pointermove', (event) => {
  const p = toGame(event);
  if (state.phase === 'aim' || state.phase === 'charge') {
    state.aimAngle = clamp((p.x - HACK.x) / 1500, -0.22, 0.22);
    updateAimPath();
  }
});
canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  mouseDown = true;
  if (state.phase === 'title' || state.phase === 'matchEnd') { newMatch(); return; }
  if (state.phase === 'aim' && state.turn === 0) {
    state.phase = 'charge';
    state.power = 0.05;
    state.chargeDir = 1;
  }
});
addEventListener('pointerup', () => {
  mouseDown = false;
  if (state.phase === 'charge' && state.turn === 0) {
    throwStone(state.aimAngle, state.power, state.spin);
  }
});
const keys = new Set();
addEventListener('keydown', (event) => {
  ensureAudio();
  keys.add(event.code);
  if (event.code === 'Enter' && (state.phase === 'title' || state.phase === 'matchEnd')) newMatch();
  if (event.code === 'KeyA') state.spin = -0.85;
  if (event.code === 'KeyS') state.spin = 0;
  if (event.code === 'KeyD') state.spin = 0.85;
  if (event.code === 'Space') event.preventDefault();
  updateAimPath();
});
addEventListener('keyup', (event) => keys.delete(event.code));

// ---- main loop -----------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  update(dt);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b1622';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  if (state.phase === 'title') drawTitle(ctx, state, time);
  else drawRink(ctx, state, time);
  requestAnimationFrame(frame);
}

function update(dt) {
  // Brush marks fade.
  for (const mark of state.brushMarks) mark.alpha -= dt * 0.25;
  state.brushMarks = state.brushMarks.filter((m) => m.alpha > 0.02);

  if (state.phase === 'charge') {
    state.power += state.chargeDir * dt * 0.85;
    if (state.power >= 1) { state.power = 1; state.chargeDir = -1; }
    if (state.power <= 0.03) { state.power = 0.03; state.chargeDir = 1; }
    updateAimPath();
  }

  if (state.phase === 'aim' && state.turn === 1) {
    state.aiTimer += dt;
    if (state.aiTimer > 1.15) {
      const placed = state.stones.filter((s) => s.thrown);
      const stonesLeft = state.stonesPerEnd - state.thrown[1];
      const shot = chooseShot(placed, 1, stonesLeft, state.hammer === 1);
      state.banner = { title: `Frost: ${SHOT_NAMES[shot.intent]}`, sub: '' };
      setTimeout(() => { if (state.banner && state.banner.title.startsWith('Frost:')) state.banner = null; }, 1300);
      throwStone(shot.angle, shot.power, shot.spin);
    }
  }

  if (state.phase === 'sliding') {
    const running = state.runningStone;
    const playerSweep = state.turn === 0 && (mouseDown || keys.has('Space'));
    const aiSweep = state.turn === 1 && running && stoneSpeed(running) > 60 && stoneSpeed(running) < 240;
    state.sweeping = Boolean(running && running.moving && (playerSweep || aiSweep));
    if (state.sweeping && running) {
      state.brushMarks.push({ x: running.x, y: running.y - 26, alpha: 0.5 });
      if (state.brushMarks.length > 140) state.brushMarks.shift();
    }
    // Sub-step for stable collisions at take-out weight.
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      const events = stepPhysics(state.stones, dt / steps, state.sweeping, running);
      for (const e of events) clack(e.strength);
    }
    setSlideAudio(running ? stoneSpeed(running) : 0, state.sweeping);
    if (!state.stones.some((s) => s.moving)) {
      state.settleTimer += dt;
      if (state.settleTimer > 0.55) {
        applySheetRules(state.stones, running);
        state.sweeping = false;
        setSlideAudio(0, false);
        nextThrow();
      }
    }
  }
}

// A dressed sheet behind the title screen.
function dressTitleSheet() {
  state.phase = 'title';
  state.end = 3; state.totals = [4, 3];
  state.endScores = [[2, 0], [0, 2], null, null];
  state.hammer = 1; state.turn = 0; state.thrown = [5, 5];
  const layout = [
    [0, 394, 168], [1, 352, 196], [0, 438, 140], [1, 404, 226],
    [0, 330, 120], [1, 462, 205], [0, 386, 300], [1, 420, 96],
  ];
  state.stones = layout.map(([team, x, y]) => {
    const s = makeStone(team, x, y);
    s.thrown = true;
    return s;
  });
  state.brushMarks = [];
  for (let i = 0; i < 26; i++) {
    state.brushMarks.push({ x: 380 + Math.sin(i * 0.7) * 16, y: 640 - i * 13, alpha: 0.16 + i * 0.012 });
  }
}
dressTitleSheet();

// Hooks for scripted verification and screenshots (real game state only).
window.__hogline = {
  state,
  newMatch,
  throwNow: (angle, power, spin) => throwStone(angle, power, spin),
  placeStone: (team, x, y) => {
    const s = makeStone(team, x, y);
    s.thrown = true;
    state.stones.push(s);
    return s;
  },
  setScene: (name) => {
    if (name === 'title') dressTitleSheet();
    if (name === 'aim') {
      newMatch();
      state.banner = null;
      // A live house to aim at: Frost shot stone, Ember guard, counters.
      state.stones = state.stones.filter((s) => !s.thrown);
      const layout = [[1, 388, 162], [0, 402, 208], [1, 446, 128], [0, 344, 238], [0, 296, 336]];
      for (const [team, x, y] of layout) window.__hogline.placeStone(team, x, y);
      state.thrown = [3, 2]; state.end = 2; state.totals = [2, 1];
      state.endScores = [[2, 1], null, null, null];
      state.hammer = 0; state.turn = 0;
      const stone = makeStone(0, HACK.x, HACK.y);
      state.stones.push(stone);
      state.phase = 'aim'; state.power = 0.5; state.spin = -0.85; state.aimAngle = -0.045;
      updateAimPath();
    }
    if (name === 'house') {
      window.__hogline.setScene('aim');
      state.phase = 'sliding';
      const running = state.stones[state.stones.length - 1];
      running.x = 372; running.y = 302; running.moving = true;
      running.vx = 12; running.vy = -46; running.spin = 0.85; running.thrown = true;
      state.runningStone = running;
      state.sweeping = true;
      state.brushMarks = [];
      for (let i = 0; i < 30; i++) {
        state.brushMarks.push({ x: 386 + Math.sin(i * 0.8) * 15, y: 640 - i * 13, alpha: 0.14 + i * 0.013 });
      }
    }
    if (name === 'score') {
      newMatch();
      state.stones = state.stones.filter((s) => !s.thrown);
      const layout = [[0, 392, 170], [0, 424, 196], [0, 362, 148], [1, 452, 226], [1, 330, 210]];
      for (const [team, x, y] of layout) window.__hogline.placeStone(team, x, y);
      state.end = 4; state.totals = [6, 4];
      state.endScores = [[2, 0], [0, 2], [1, 0], [3, 0]];
      state.thrown = [8, 8]; state.hammer = 1;
      state.counting = state.stones.filter((s) => s.team === 0);
      state.phase = 'endScore';
      state.banner = { title: 'EMBER scores 3!', sub: 'Ember 6 — 4 Frost after end 4' };
    }
  },
};

requestAnimationFrame(frame);
