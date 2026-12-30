// Rendering Hogline: the sheet from above, glossy stones, brush trails,
// and a scoreboard in the sport's own spirit (ends across, hammer marked).

import { RINK, SHEET, HOUSE, HACK, HOG_LINE_Y, BACK_LINE_Y, CENTRE_X, STONE_R } from './sheet.js';

export const TEAMS = [
  { name: 'EMBER', short: 'EMB', colour: '#e2483a', dark: '#9c2418', light: '#ffb199' },
  { name: 'FROST', short: 'FRO', colour: '#2f7fd0', dark: '#174a7d', light: '#a8d4ff' },
];

const pebble = [];
for (let i = 0; i < 900; i++) {
  pebble.push({ x: SHEET.x + Math.random() * SHEET.w, y: SHEET.y + Math.random() * SHEET.h, r: 0.6 + Math.random() * 1.4, a: 0.05 + Math.random() * 0.1 });
}
// Spectators sit in two neat tiers in the left stand only: the scoreboard
// covers everything right of the sheet, so a right-hand crowd would be
// drawn and then hidden, leaving a clipped strip of dots.
const crowd = [];
for (let row = 0; row < 34; row++) {
  for (let col = 0; col < 3; col++) {
    crowd.push({
      x: 24 + col * 22 + (row % 2) * 6,
      y: 34 + row * 22,
      hue: [210, 16, 42, 150, 280][(row * 3 + col) % 5],
      bob: (row * 3 + col) * 0.7,
    });
  }
}

export function drawRink(ctx, state, time) {
  // Arena surround.
  const bg = ctx.createLinearGradient(0, 0, 0, RINK.h);
  bg.addColorStop(0, '#12283e'); bg.addColorStop(1, '#0a1826');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, RINK.w, RINK.h);
  drawCrowd(ctx, time);
  drawSheet(ctx, state);
  drawBrushTrail(ctx, state);
  drawAim(ctx, state);
  for (const s of state.stones) if (!s.removed) drawStone(ctx, s, state);
  if (state.phase === 'aim' || state.phase === 'charge') drawThrower(ctx, state);
  if (state.sweeping && state.runningStone) drawBrush(ctx, state.runningStone, time);
  drawScoreboard(ctx, state);
  drawBanner(ctx, state);
}

function drawCrowd(ctx, time) {
  for (const c of crowd) {
    const bob = Math.sin(time * 2 + c.bob) * 1.6;
    ctx.fillStyle = `hsl(${c.hue} 32% 34%)`;
    ctx.beginPath(); ctx.arc(c.x, c.y + bob, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'hsl(32 55% 74%)';
    ctx.beginPath(); ctx.arc(c.x, c.y - 6 + bob, 3.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSheet(ctx, state) {
  // Boards and ice.
  ctx.fillStyle = '#5b3a22';
  roundRect(ctx, SHEET.x - 14, SHEET.y - 14, SHEET.w + 28, SHEET.h + 28, 18); ctx.fill();
  ctx.fillStyle = '#7a4e2c';
  roundRect(ctx, SHEET.x - 9, SHEET.y - 9, SHEET.w + 18, SHEET.h + 18, 14); ctx.fill();
  const ice = ctx.createLinearGradient(SHEET.x, 0, SHEET.x + SHEET.w, 0);
  ice.addColorStop(0, '#cfe6f2'); ice.addColorStop(0.5, '#eef7fc'); ice.addColorStop(1, '#c4dfef');
  ctx.fillStyle = ice;
  roundRect(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 10); ctx.fill();
  // Pebbled ice texture and skate sheen.
  for (const p of pebble) {
    ctx.fillStyle = `rgba(255,255,255,${p.a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  const sheen = ctx.createLinearGradient(0, SHEET.y, 0, SHEET.y + SHEET.h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.20)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(120,170,210,0.16)');
  ctx.fillStyle = sheen;
  roundRect(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 10); ctx.fill();

  // House rings: 12ft blue, 8ft white, 4ft red, button.
  ring(ctx, HOUSE.r12, '#2f6fb4');
  ring(ctx, HOUSE.r8, '#f4f9fc');
  ring(ctx, HOUSE.r4, '#d23b2e');
  ring(ctx, HOUSE.button, '#f4f9fc');
  ctx.strokeStyle = 'rgba(30,60,90,0.35)'; ctx.lineWidth = 1.5;
  for (const r of [HOUSE.r12, HOUSE.r8, HOUSE.r4, HOUSE.button]) {
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2); ctx.stroke();
  }
  // Centre, tee, hog and back lines.
  line(ctx, CENTRE_X, SHEET.y + 6, CENTRE_X, SHEET.y + SHEET.h - 6, 'rgba(40,80,120,0.4)', 2);
  line(ctx, SHEET.x + 8, HOUSE.y, SHEET.x + SHEET.w - 8, HOUSE.y, 'rgba(40,80,120,0.55)', 3);
  line(ctx, SHEET.x + 8, HOG_LINE_Y, SHEET.x + SHEET.w - 8, HOG_LINE_Y, '#d23b2e', 7);
  line(ctx, SHEET.x + 8, BACK_LINE_Y, SHEET.x + SHEET.w - 8, BACK_LINE_Y, 'rgba(40,80,120,0.55)', 3);
  ctx.fillStyle = 'rgba(160,40,30,0.85)';
  ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('HOG LINE', SHEET.x + 14, HOG_LINE_Y - 12);
  // Hack footholds.
  ctx.fillStyle = '#33475c';
  roundRect(ctx, HACK.x - 34, HACK.y + 16, 26, 10, 4); ctx.fill();
  roundRect(ctx, HACK.x + 8, HACK.y + 16, 26, 10, 4); ctx.fill();
  // Rink name painted under the house.
  ctx.fillStyle = 'rgba(30,70,110,0.35)';
  ctx.font = '800 30px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('H O G L I N E', CENTRE_X, 470);
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('EMBERWICK CURLING CLUB · EST. 1894', CENTRE_X, 494);
}

function ring(ctx, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2); ctx.fill();
}
function line(ctx, x1, y1, x2, y2, colour, width) {
  ctx.strokeStyle = colour; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBrushTrail(ctx, state) {
  // Fading sweep marks in front of stones that have run.
  for (const mark of state.brushMarks) {
    // Blue-grey, not white: white sweep marks vanish on white ice.
    ctx.strokeStyle = `rgba(90,140,190,${Math.min(0.30, mark.alpha + 0.06)})`;
    ctx.lineWidth = 13; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mark.x - 16, mark.y + 6);
    ctx.lineTo(mark.x + 16, mark.y - 6);
    ctx.stroke();
  }
  // Slide trails.
  for (const s of state.stones) {
    if (s.removed || s.trail.length < 2) continue;
    ctx.strokeStyle = 'rgba(150,190,220,0.35)';
    ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(s.trail[0].x, s.trail[0].y);
    for (const p of s.trail) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
}

function drawAim(ctx, state) {
  if (state.phase !== 'aim' && state.phase !== 'charge') return;
  if (state.turn !== 0) return;
  // Predicted line as dotted path.
  const path = state.aimPath || [];
  path.forEach((p, i) => {
    ctx.fillStyle = `rgba(20,60,100,${Math.max(0.18, 0.75 - i * 0.02)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2); ctx.fill();
  });
  if (path.length) {
    const end = path[path.length - 1];
    ctx.strokeStyle = TEAMS[0].colour; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(end.x, end.y, STONE_R + 4, 0, Math.PI * 2); ctx.stroke();
  }
}

export function drawStone(ctx, s, state) {
  const team = TEAMS[s.team];
  // Shadow.
  ctx.fillStyle = 'rgba(20,40,60,0.30)';
  ctx.beginPath(); ctx.ellipse(s.x + 3, s.y + 6, STONE_R, STONE_R * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  // Granite body.
  const body = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, STONE_R);
  body.addColorStop(0, '#fdfdfd'); body.addColorStop(0.55, '#c9d2d9'); body.addColorStop(1, '#7d8b96');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(50,65,80,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  // Running band speckle.
  ctx.strokeStyle = 'rgba(90,105,120,0.5)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R - 3.5, 0, Math.PI * 2); ctx.stroke();
  // Coloured handle, rotating with the stone's spin.
  ctx.save();
  ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  ctx.fillStyle = team.colour;
  roundRect(ctx, -11, -4.5, 22, 9, 4.5); ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = team.light;
  roundRect(ctx, -10, -3.6, 12, 2.6, 1.3); ctx.fill();
  ctx.restore();
  // Counting stones glow at end scoring.
  if (state.counting && state.counting.includes(s)) {
    ctx.strokeStyle = 'rgba(255,196,40,0.95)'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 5, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawThrower(ctx, state) {
  const team = TEAMS[state.turn];
  const s = state.stones[state.stones.length - 1];
  if (!s || s.thrown) return;
  // Skip standing at the far end calling the shot.
  const skipX = CENTRE_X + (state.aimAngle || 0) * 900;
  ctx.fillStyle = team.dark;
  ctx.beginPath(); ctx.arc(skipX, HOUSE.y - HOUSE.r12 - 26, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'hsl(32 55% 74%)';
  ctx.beginPath(); ctx.arc(skipX, HOUSE.y - HOUSE.r12 - 38, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = team.colour; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(skipX, HOUSE.y - HOUSE.r12 - 30);
  ctx.lineTo(skipX, HOUSE.y - HOUSE.r12 - 8);
  ctx.stroke();
}

function drawBrush(ctx, stone, time) {
  const wiggle = Math.sin(time * 34) * 13;
  const bx = stone.x + wiggle, by = stone.y - STONE_R - 14;
  ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(bx + 26, by - 46); ctx.lineTo(bx, by); ctx.stroke();
  ctx.fillStyle = TEAMS[stone.team].colour;
  roundRect(ctx, bx - 20, by - 5, 40, 11, 5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = -3; i <= 3; i++) ctx.fillRect(bx + i * 5 - 1, by + 6, 2, 5);
}

function drawScoreboard(ctx, state) {
  const x = 736, w = 512;
  ctx.fillStyle = 'rgba(10,24,38,0.97)';
  roundRect(ctx, x, 28, w, 744, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(140,190,230,0.35)'; ctx.lineWidth = 2;
  roundRect(ctx, x, 28, w, 744, 18); ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2f7fb';
  ctx.font = '800 44px Georgia, serif';
  ctx.fillText('HOGLINE', x + w / 2, 88);
  ctx.fillStyle = '#9fc6e4';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('CHAMPIONSHIP CURLING · EMBER vs FROST', x + w / 2, 116);

  // End / hammer / score strip.
  ctx.fillStyle = '#f7c948';
  ctx.font = '800 30px system-ui, sans-serif';
  const endLabel = state.phase === 'matchEnd' ? 'FINAL' : `END ${state.end} of ${state.totalEnds}`;
  ctx.fillText(endLabel, x + w / 2, 162);
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillStyle = '#dceefb';
  ctx.fillText(`HAMMER: ${TEAMS[state.hammer].name} 🔨`, x + w / 2, 192);

  // Team totals, big.
  TEAMS.forEach((team, i) => {
    const tx = x + 128 + i * 256;
    ctx.fillStyle = team.colour;
    roundRect(ctx, tx - 104, 214, 208, 104, 14); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(team.name + (state.turn === i && state.phase !== 'matchEnd' ? ' ●' : ''), tx, 250);
    ctx.font = '800 52px system-ui, sans-serif';
    ctx.fillText(String(state.totals[i]), tx, 306);
  });

  // Per-end score grid, the sport's own board.
  const gridY = 344, cellW = 52, labelW = 92;
  const gridX = x + (w - (labelW + cellW * state.totalEnds)) / 2;
  ctx.font = '700 16px system-ui, sans-serif';
  for (let e = 0; e < state.totalEnds; e++) {
    ctx.fillStyle = e + 1 === state.end ? '#f7c948' : '#9fc6e4';
    ctx.fillText(String(e + 1), gridX + labelW + cellW * e + cellW / 2, gridY);
  }
  TEAMS.forEach((team, i) => {
    const ry = gridY + 16 + i * 42;
    ctx.fillStyle = team.light;
    ctx.textAlign = 'right';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(team.short, gridX + labelW - 10, ry + 24);
    ctx.textAlign = 'center';
    for (let e = 0; e < state.totalEnds; e++) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      roundRect(ctx, gridX + labelW + cellW * e + 3, ry, cellW - 6, 34, 7); ctx.fill();
      const v = state.endScores[e] ? state.endScores[e][i] : null;
      if (v !== null && v !== undefined) {
        ctx.fillStyle = v > 0 ? '#ffffff' : '#7d99b0';
        ctx.font = '800 20px system-ui, sans-serif';
        ctx.fillText(String(v), gridX + labelW + cellW * e + cellW / 2, ry + 25);
      }
    }
  });

  // Stones remaining this end.
  const stonesY = gridY + 118;
  ctx.fillStyle = '#9fc6e4'; ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('STONES LEFT THIS END', x + w / 2, stonesY);
  TEAMS.forEach((team, i) => {
    const left = state.stonesPerEnd - state.thrown[i];
    for (let k = 0; k < state.stonesPerEnd; k++) {
      const sx = x + w / 2 - (state.stonesPerEnd * 30) / 2 + k * 30 + 15;
      const sy = stonesY + 26 + i * 36;
      ctx.globalAlpha = k < left ? 1 : 0.18;
      ctx.fillStyle = '#dfe7ec';
      ctx.beginPath(); ctx.arc(sx, sy, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = team.colour;
      roundRect(ctx, sx - 8, sy - 3, 16, 6, 3); ctx.fill();
      ctx.globalAlpha = 1;
    }
  });

  drawControls(ctx, state, x, w);
}

function drawControls(ctx, state, x, w) {
  const y = 596;
  ctx.textAlign = 'center';
  if (state.phase === 'title') {
    ctx.fillStyle = '#f7c948'; ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText('CLICK OR PRESS ENTER TO PLAY', x + w / 2, y + 30);
    ctx.fillStyle = '#cfe6f5'; ctx.font = '600 17px system-ui, sans-serif';
    wrapText(ctx, 'You skip EMBER (red). Four ends, eight stones each. Closest to the button scores; the hammer throws last.', x + w / 2, y + 66, w - 70, 24);
    return;
  }
  if (state.phase === 'matchEnd') {
    ctx.fillStyle = '#f7c948'; ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText('CLICK FOR A REMATCH', x + w / 2, y + 30);
    return;
  }
  // Weight (power) meter.
  ctx.fillStyle = '#9fc6e4'; ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(state.phase === 'charge' ? 'RELEASE TO THROW!' : 'WEIGHT', x + w / 2, y);
  const barX = x + 56, barW = w - 112;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, barX, y + 12, barW, 22, 11); ctx.fill();
  const zones = [[0, 0.34, '#7fb069'], [0.34, 0.58, '#f7c948'], [0.58, 0.8, '#ef8354'], [0.8, 1, '#e2483a']];
  for (const [a, b, colour] of zones) {
    ctx.fillStyle = colour; ctx.globalAlpha = 0.55;
    ctx.fillRect(barX + barW * a, y + 12, barW * (b - a), 22);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#ffffff'; ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('GUARD', barX + barW * 0.17, y + 27);
  ctx.fillText('DRAW', barX + barW * 0.46, y + 27);
  ctx.fillText('HIT', barX + barW * 0.69, y + 27);
  ctx.fillText('PEEL', barX + barW * 0.9, y + 27);
  const px = barX + barW * state.power;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(px, y + 6); ctx.lineTo(px - 8, y - 6); ctx.lineTo(px + 8, y - 6);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(px - 2, y + 10, 4, 26);

  // Spin selector.
  ctx.fillStyle = '#9fc6e4'; ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('HANDLE (A / D)', x + w / 2, y + 66);
  const spins = [[-0.85, '↩ IN-TURN'], [0, 'STRAIGHT'], [0.85, 'OUT-TURN ↪']];
  spins.forEach(([value, label], i) => {
    const bx = x + 66 + i * 140;
    const active = Math.abs(state.spin - value) < 0.01;
    ctx.fillStyle = active ? '#f7c948' : 'rgba(255,255,255,0.12)';
    roundRect(ctx, bx, y + 78, 128, 36, 10); ctx.fill();
    ctx.fillStyle = active ? '#22303e' : '#dceefb';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(label, bx + 64, y + 101);
  });

  ctx.fillStyle = '#cfe6f5'; ctx.font = '600 16px system-ui, sans-serif';
  const hint = state.phase === 'endScore' ? 'Counting the house…' : state.phase === 'sliding'
    ? (state.turn === 0 ? 'SWEEP! Hold mouse / SPACE to carry it farther' : 'Frost is sweeping…')
    : state.turn === 0
      ? 'Move mouse to aim · hold to charge weight'
      : 'Frost skip is reading the house…';
  ctx.fillText(hint, x + w / 2, y + 148);
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const { title, sub } = state.banner;
  ctx.fillStyle = 'rgba(8,20,32,0.82)';
  roundRect(ctx, 150, 318, 488, 128, 20); ctx.fill();
  ctx.strokeStyle = '#f7c948'; ctx.lineWidth = 3;
  roundRect(ctx, 150, 318, 488, 128, 20); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff'; ctx.font = '800 40px Georgia, serif';
  ctx.fillText(title, 394, 378);
  if (sub) {
    ctx.fillStyle = '#cfe6f5'; ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillText(sub, 394, 414);
  }
}

export function drawTitle(ctx, state, time) {
  drawRink(ctx, state, time);
  ctx.fillStyle = 'rgba(6,16,26,0.45)';
  ctx.fillRect(0, 0, SHEET.x + SHEET.w + 40, RINK.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 92px Georgia, serif';
  ctx.fillText('HOGLINE', 394, 300);
  ctx.fillStyle = '#f7c948';
  ctx.font = '700 27px system-ui, sans-serif';
  ctx.fillText('C H A M P I O N S H I P   C U R L I N G', 394, 348);
  ctx.fillStyle = '#e8f3fa';
  ctx.font = '600 20px system-ui, sans-serif';
  wrapText(ctx, 'Draw to the button. Guard the house. Sweep it home.', 394, 398, 520, 28);
  const pulse = 0.75 + Math.sin(time * 3) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#f7c948';
  roundRect(ctx, 244, 452, 300, 58, 16); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#22303e'; ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText('▶  PLAY THE MATCH', 394, 490);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let lineText = '', yy = y;
  for (const word of words) {
    const test = lineText ? `${lineText} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && lineText) {
      ctx.fillText(lineText, x, yy); lineText = word; yy += lineHeight;
    } else lineText = test;
  }
  if (lineText) ctx.fillText(lineText, x, yy);
}
