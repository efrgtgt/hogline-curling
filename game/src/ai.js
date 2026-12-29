// The Frost skip: reads the house, picks a shot (draw, guard, freeze or
// take-out), then searches angle/weight/spin by simulating throws on a
// cloned sheet. Skill shows up as execution noise, not perfect play.

import { HOUSE, STONE_R, distToButton, simulateThrow, scoreEnd } from './sheet.js';

function evaluate(stones, team) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === team) value += result.points * 10;
  else if (result.team) value -= result.points * 10;
  // Positional credit: stones in the house, guards in front, shot stone.
  for (const s of stones) {
    if (s.removed) continue;
    const d = distToButton(s);
    const mine = s.team === team ? 1 : -1;
    if (d <= HOUSE.r12 + STONE_R) value += mine * (3 - d / 60);
    else if (s.y > HOUSE.y + HOUSE.r12 && s.y < HOUSE.y + HOUSE.r12 + 130 && Math.abs(s.x - HOUSE.x) < 90) {
      value += mine * 0.7; // a guard in front of the house
    }
  }
  return value;
}

// Choose a throw for `team`. stonesLeft includes this stone; hammer tells
// the skip whether the last rock of the end is theirs.
export function chooseShot(stones, team, stonesLeft, hasHammer) {
  const opponentBest = stones
    .filter((s) => !s.removed && s.team !== team && distToButton(s) <= HOUSE.r12 + STONE_R)
    .sort((a, b) => distToButton(a) - distToButton(b))[0];
  const lateEnd = stonesLeft <= 2;
  // Candidate intents bias the search; simulation decides.
  const intents = [];
  if (opponentBest && (lateEnd || distToButton(opponentBest) < 60)) intents.push('takeout');
  intents.push('draw');
  if (!lateEnd && !opponentBest) intents.push('guard');
  if (opponentBest && hasHammer && stonesLeft === 1) intents.push('draw');

  let best = null;
  for (const intent of intents) {
    for (let ai = -14; ai <= 14; ai++) {
      const angle = ai * 0.012;
      for (let pi = 0; pi <= 20; pi++) {
        const power = intent === 'takeout' ? 0.55 + pi * 0.022
          : intent === 'guard' ? 0.30 + pi * 0.014
          : 0.34 + pi * 0.02;
        for (const spin of [-0.8, 0, 0.8]) {
          const sim = simulateThrow(stones, team, angle, power, spin);
          let value = evaluate(sim.stones, team);
          if (intent === 'takeout' && opponentBest) {
            const target = sim.stones.find((s) => Math.abs(s.x - opponentBest.x) < 2 && Math.abs(s.y - opponentBest.y) < 2);
            if (!target || target.removed || distToButton(target) > HOUSE.r12) value += 2;
          }
          if (!best || value > best.value) best = { angle, power, spin, value, intent };
        }
      }
    }
  }
  // Execution noise: a good club skip, not a robot.
  const noise = () => (Math.random() + Math.random() - 1);
  return {
    angle: best.angle + noise() * 0.006,
    power: Math.max(0.05, Math.min(1, best.power + noise() * 0.016)),
    spin: best.spin,
    intent: best.intent,
  };
}

export const SHOT_NAMES = {
  draw: 'Draw to the button',
  guard: 'Guard out front',
  takeout: 'Take-out!',
};
