// Sheet geometry and stone physics for Hogline.
// The sheet is seen from above: hack at the bottom, house at the top.
// All units are canvas pixels in a 1280x800 logical rink.

export const RINK = { w: 1280, h: 800 };
export const SHEET = { x: 96, y: 36, w: 596, h: 728 };
export const CENTRE_X = SHEET.x + SHEET.w / 2;
export const HOUSE = { x: CENTRE_X, y: 176, r12: 124, r8: 84, r4: 44, button: 15 };
export const HACK = { x: CENTRE_X, y: 724 };
export const HOG_LINE_Y = 330;   // a stone must fully cross this to stay in play
export const BACK_LINE_Y = 44;   // stones past this are removed
export const STONE_R = 17;

// Ice model: constant deceleration plus a lateral curl acceleration that
// grows as the stone slows (the classic late curl). Sweeping warms the ice:
// less friction, and the stone holds its line instead of curling.
export const ICE = {
  friction: 62,        // px/s^2 deceleration on unswept ice
  sweptFriction: 0.52, // multiplier while sweeping
  curl: 9.5,            // peak lateral acceleration at full spin
  sweptCurl: 0.45,     // sweeping straightens the stone
  restitution: 0.92,   // stone-on-stone energy kept
  sideBounce: 0.45,
};

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0, spin: 0, angle: Math.random() * Math.PI * 2,
    moving: false, removed: false, thrown: false, trail: [],
  };
}

export function stoneSpeed(s) { return Math.hypot(s.vx, s.vy); }
export function distToButton(s) { return Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y); }

// Advance every stone one step. `sweeping` is true while the brush is down
// in front of the running stone. Returns collision events for sound/shake.
export function stepPhysics(stones, dt, sweeping, runningStone) {
  const events = [];
  for (const s of stones) {
    if (s.removed || !s.moving) continue;
    const speed = stoneSpeed(s);
    if (speed <= 0) { s.moving = false; continue; }
    const swept = sweeping && s === runningStone;
    const decel = ICE.friction * (swept ? ICE.sweptFriction : 1);
    // Curl: lateral acceleration, strongest late in the slide.
    const lateFactor = Math.max(0, 1 - speed / 340);
    const curlAcc = ICE.curl * s.spin * (0.25 + 0.75 * lateFactor) * (swept ? ICE.sweptCurl : 1);
    const ux = s.vx / speed, uy = s.vy / speed;
    // Perpendicular to travel; spin sign picks the curling side.
    s.vx += (-uy * curlAcc - ux * decel) * dt;
    s.vy += (ux * curlAcc - uy * decel) * dt;
    const newSpeed = stoneSpeed(s);
    if (newSpeed < 4 || (ux * s.vx + uy * s.vy) <= 0) {
      s.vx = 0; s.vy = 0; s.moving = false;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.6;
    // Side boards.
    if (s.x < SHEET.x + STONE_R) { s.x = SHEET.x + STONE_R; s.vx = Math.abs(s.vx) * ICE.sideBounce; }
    if (s.x > SHEET.x + SHEET.w - STONE_R) { s.x = SHEET.x + SHEET.w - STONE_R; s.vx = -Math.abs(s.vx) * ICE.sideBounce; }
    // Trail for the brush / slide marks.
    s.trail.push({ x: s.x, y: s.y });
    if (s.trail.length > 90) s.trail.shift();
  }
  // Stone-on-stone collisions: equal mass, elastic along the centre line.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.removed || b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d === 0 || d >= STONE_R * 2) continue;
      const nx = dx / d, ny = dy / d;
      const overlap = STONE_R * 2 - d;
      a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
      b.x += nx * overlap / 2; b.y += ny * overlap / 2;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -(1 + ICE.restitution) * rel / 2;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.moving = stoneSpeed(a) > 0; b.moving = stoneSpeed(b) > 0;
        // A struck stone picks up a little rotation from the contact.
        b.spin = clamp(b.spin + (Math.random() - 0.5) * 0.4, -1, 1);
        events.push({ type: 'clack', strength: Math.min(1, Math.abs(rel) / 260), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      }
    }
  }
  return events;
}

// Stones that never crossed the hog line, or slid through the house and
// out the back, leave play (simplified free-guard-zone rules).
export function applySheetRules(stones, justThrown) {
  for (const s of stones) {
    if (s.removed || s.moving) continue;
    if (s.y < BACK_LINE_Y) s.removed = true;
    if (s === justThrown && s.y - STONE_R > HOG_LINE_Y) s.removed = true;
  }
}

// Score an end: the team with the stone closest to the button scores one
// for every stone closer than the opponent's best. Only stones touching
// the house count.
export function scoreEnd(stones) {
  const inHouse = stones.filter((s) => !s.removed && distToButton(s) <= HOUSE.r12 + STONE_R);
  if (!inHouse.length) return { team: null, points: 0, counting: [] };
  const sorted = [...inHouse].sort((a, b) => distToButton(a) - distToButton(b));
  const winner = sorted[0].team;
  const counting = [];
  for (const s of sorted) {
    if (s.team !== winner) break;
    counting.push(s);
  }
  return { team: winner, points: counting.length, counting };
}

// Simulate a throw on a cloned sheet; used for the aim preview and the AI.
export function simulateThrow(stones, team, angle, power, spin) {
  const clones = stones.filter((s) => !s.removed).map((s) => ({ ...s, trail: [] }));
  const stone = makeStone(team, HACK.x, HACK.y);
  stone.thrown = true; stone.moving = true; stone.spin = spin;
  const speed = 150 + power * 235;
  stone.vx = Math.sin(angle) * speed;
  stone.vy = -Math.cos(angle) * speed;
  clones.push(stone);
  const path = [];
  for (let t = 0; t < 14; t += 1 / 60) {
    stepPhysics(clones, 1 / 60, false, stone);
    if (Math.round(t * 60) % 6 === 0) path.push({ x: stone.x, y: stone.y });
    if (!clones.some((s) => s.moving)) break;
  }
  applySheetRules(clones, stone);
  return { stones: clones, stone, path };
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
