// Shared tactile backlit 6-pack aviation instrument bezels, annunciator matrix,
// throttle/flaps quadrant, and per-part airframe damage diagram for PYROSKIM v2.
// Used on BOTH the chase-view flight deck console and the 3D cockpit instrument panel.

import { clamp, DEG2RAD } from './math.js';

export function drawBacklitDialBezel(ctx, cx, cy, r, warmTint = false) {
  ctx.save();
  // Outer recessed dark flange
  ctx.beginPath();
  ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
  ctx.fillStyle = '#0d1219';
  ctx.fill();

  // Metallic beveled bezel ring (warm brass-gold or gunmetal steel)
  const bezelGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  if (warmTint) {
    bezelGrad.addColorStop(0, '#c89e52');
    bezelGrad.addColorStop(0.5, '#6b5126');
    bezelGrad.addColorStop(1, '#e0b868');
  } else {
    bezelGrad.addColorStop(0, '#5a6b7d');
    bezelGrad.addColorStop(0.5, '#1d2530');
    bezelGrad.addColorStop(1, '#798da3');
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r + 3.5, 0, Math.PI * 2);
  ctx.fillStyle = bezelGrad;
  ctx.fill();

  // Recessed instrument dial face (warm cream-ivory vintage glow or deep night instrument face)
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  const faceGrad = ctx.createRadialGradient(cx, cy - r * 0.25, r * 0.1, cx, cy, r);
  if (warmTint) {
    faceGrad.addColorStop(0, '#fff7e0');
    faceGrad.addColorStop(0.75, '#ead8b0');
    faceGrad.addColorStop(1, '#bfa474');
  } else {
    faceGrad.addColorStop(0, '#131d29');
    faceGrad.addColorStop(0.8, '#0a1018');
    faceGrad.addColorStop(1, '#05080d');
  }
  ctx.fillStyle = faceGrad;
  ctx.fill();

  // Subtle corner bezel screws
  ctx.fillStyle = '#252f3a';
  const sc = r * 0.86;
  for (const [sx, sy] of [[-sc, -sc], [sc, -sc], [-sc, sc], [sc, sc]]) {
    ctx.beginPath();
    ctx.arc(cx + sx, cy + sy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGlassGlint(ctx, cx, cy, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
  ctx.clip();
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r * 0.3, cy + r * 0.2);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.20)');
  g.addColorStop(0.45, 'rgba(255, 255, 255, 0.04)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.2, cy - r * 0.35, r * 0.9, r * 0.45, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawAirspeedGauge(ctx, cx, cy, r, knots, stallKnots, maxKnots, warm = true) {
  drawBacklitDialBezel(ctx, cx, cy, r, warm);
  const ink = warm ? '#181e26' : '#d8f2ff';
  const startA = -Math.PI * 0.78;
  const spanA = Math.PI * 1.62;
  const maxScale = 240;

  ctx.save();
  ctx.translate(cx, cy);
  // Colored V-speed arcs (Red Stall, White Flaps, Green Normal, Amber Caution, Red Vne)
  const arcR = r - 7;
  ctx.lineWidth = 4.5;
  const toA = (kt) => startA + (clamp(kt, 0, maxScale) / maxScale) * spanA;

  ctx.strokeStyle = '#d93829';
  ctx.beginPath(); ctx.arc(0, 0, arcR, toA(0), toA(stallKnots)); ctx.stroke();
  ctx.strokeStyle = '#24b56a';
  ctx.beginPath(); ctx.arc(0, 0, arcR, toA(stallKnots), toA(maxKnots * 0.82)); ctx.stroke();
  ctx.strokeStyle = '#f2a11c';
  ctx.beginPath(); ctx.arc(0, 0, arcR, toA(maxKnots * 0.82), toA(maxKnots)); ctx.stroke();
  ctx.strokeStyle = '#e62e2e';
  ctx.beginPath(); ctx.arc(0, 0, arcR, toA(maxKnots), toA(maxScale)); ctx.stroke();

  for (let k = 20; k <= 220; k += 20) {
    const a = toA(k);
    const major = k % 40 === 0;
    ctx.strokeStyle = ink;
    ctx.lineWidth = major ? 2.0 : 1.0;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 13), Math.sin(a) * (r - 13));
    ctx.lineTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
    ctx.stroke();
    if (major && r >= 34) {
      ctx.fillStyle = ink;
      ctx.font = `bold ${Math.round(r * 0.22)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${k}`, Math.cos(a) * (r - 22), Math.sin(a) * (r - 22));
    }
  }

  ctx.fillStyle = warm ? '#524938' : '#7ec2de';
  ctx.font = `bold ${Math.round(r * 0.19)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('KNOTS', 0, -r * 0.30);

  // Digital inset readout
  ctx.fillStyle = '#09121a';
  ctx.fillRect(-r * 0.38, r * 0.24, r * 0.76, r * 0.34);
  ctx.fillStyle = knots <= stallKnots ? '#ff5447' : '#58f7c4';
  ctx.font = `bold ${Math.round(r * 0.27)}px monospace`;
  ctx.fillText(`${Math.round(knots)}`, 0, r * 0.42);

  // Crisp aviation needle
  const na = toA(knots);
  ctx.rotate(na);
  ctx.strokeStyle = warm ? '#151922' : '#ffffff';
  ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.moveTo(-r * 0.25, 0); ctx.lineTo(r - 10, 0); ctx.stroke();
  ctx.fillStyle = '#e85a24';
  ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  drawGlassGlint(ctx, cx, cy, r);
}

export function drawAttitudeGauge(ctx, cx, cy, r, pitchRad, rollRad, warm = true) {
  drawBacklitDialBezel(ctx, cx, cy, r, warm);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 2.5, 0, Math.PI * 2);
  ctx.clip();

  ctx.translate(cx, cy);
  ctx.rotate(-rollRad);
  const pOff = clamp(pitchRad / (30 * DEG2RAD), -1, 1) * (r * 0.85);

  const skyG = ctx.createLinearGradient(0, -r * 1.4 + pOff, 0, pOff);
  skyG.addColorStop(0, '#0d5ea8');
  skyG.addColorStop(1, '#36a8e8');
  ctx.fillStyle = skyG;
  ctx.fillRect(-r * 2, -r * 2 + pOff, r * 4, r * 2);

  const earthG = ctx.createLinearGradient(0, pOff, 0, r * 1.4 + pOff);
  earthG.addColorStop(0, '#9c632b');
  earthG.addColorStop(1, '#4f2c11');
  ctx.fillStyle = earthG;
  ctx.fillRect(-r * 2, pOff, r * 4, r * 2);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-r * 1.5, pOff); ctx.lineTo(r * 1.5, pOff); ctx.stroke();

  ctx.lineWidth = 1.4;
  for (const deg of [-20, -10, 10, 20]) {
    const py = pOff - (deg / 30) * (r * 0.85);
    const bw = Math.abs(deg) === 10 ? r * 0.26 : r * 0.42;
    ctx.beginPath(); ctx.moveTo(-bw, py); ctx.lineTo(bw, py); ctx.stroke();
  }
  ctx.restore();

  // Fixed bank scale ticks at top + bold glowing orange aircraft wings
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  for (const deg of [-45, -30, -15, 0, 15, 30, 45]) {
    const a = -Math.PI * 0.5 + deg * DEG2RAD;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 9), Math.sin(a) * (r - 9));
    ctx.lineTo(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  ctx.strokeStyle = '#ff9824';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-r * 0.52, 0); ctx.lineTo(-r * 0.16, 0); ctx.lineTo(-r * 0.16, r * 0.12);
  ctx.moveTo( r * 0.52, 0); ctx.lineTo( r * 0.16, 0); ctx.lineTo( r * 0.16, r * 0.12);
  ctx.stroke();
  ctx.fillStyle = '#ffcf48';
  ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  drawGlassGlint(ctx, cx, cy, r);
}

export function drawAltimeterGauge(ctx, cx, cy, r, altFeet, warm = true) {
  drawBacklitDialBezel(ctx, cx, cy, r, warm);
  const ink = warm ? '#181e26' : '#d8f2ff';
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI * 0.5 + (i / 10) * Math.PI * 2;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 11), Math.sin(a) * (r - 11));
    ctx.lineTo(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3));
    ctx.stroke();
    if (r >= 34) {
      ctx.fillStyle = ink;
      ctx.font = `bold ${Math.round(r * 0.23)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${i}`, Math.cos(a) * (r - 20), Math.sin(a) * (r - 20));
    }
  }
  ctx.fillStyle = warm ? '#524938' : '#7ec2de';
  ctx.font = `bold ${Math.round(r * 0.19)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('ALT FT', 0, -r * 0.28);

  // Digital altitude box
  ctx.fillStyle = '#09121a';
  ctx.fillRect(-r * 0.42, r * 0.22, r * 0.84, r * 0.34);
  ctx.fillStyle = '#58f7c4';
  ctx.font = `bold ${Math.round(r * 0.24)}px monospace`;
  ctx.fillText(`${Math.round(altFeet)}`, 0, r * 0.40);

  // 1000-ft short broad hand & 100-ft long needle
  const a1000 = -Math.PI * 0.5 + ((altFeet % 10000) / 10000) * Math.PI * 2;
  const a100 = -Math.PI * 0.5 + ((altFeet % 1000) / 1000) * Math.PI * 2;
  ctx.strokeStyle = '#3887b8';
  ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a1000) * (r * 0.48), Math.sin(a1000) * (r * 0.48)); ctx.stroke();
  ctx.strokeStyle = warm ? '#151922' : '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a100) * (r - 11), Math.sin(a100) * (r - 11)); ctx.stroke();
  ctx.fillStyle = '#e85a24';
  ctx.beginPath(); ctx.arc(0, 0, 4.0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  drawGlassGlint(ctx, cx, cy, r);
}

export function drawTurnCoordinatorGauge(ctx, cx, cy, r, rollRad, slipBall = 0, warm = true) {
  drawBacklitDialBezel(ctx, cx, cy, r, warm);
  const ink = warm ? '#181e26' : '#d8f2ff';
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = warm ? '#524938' : '#7ec2de';
  ctx.font = `bold ${Math.round(r * 0.18)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('TURN COORD', 0, -r * 0.42);

  // Tilt mini aircraft silhouette by bank angle
  ctx.save();
  ctx.rotate(clamp(rollRad * 0.85, -0.58, 0.58));
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-r * 0.58, 0); ctx.lineTo(r * 0.58, 0);
  ctx.moveTo(0, -r * 0.22); ctx.lineTo(0, r * 0.08);
  ctx.moveTo(-r * 0.20, -r * 0.14); ctx.lineTo(r * 0.20, -r * 0.14);
  ctx.stroke();
  ctx.restore();

  // Inclinometer glass tube + slip/skid ball ("BALL CENTRED" indicator!)
  ctx.fillStyle = '#0d1822';
  ctx.fillRect(-r * 0.52, r * 0.34, r * 1.04, r * 0.24);
  ctx.strokeStyle = '#6ba3c4';
  ctx.lineWidth = 1.3;
  ctx.strokeRect(-r * 0.52, r * 0.34, r * 1.04, r * 0.24);
  // Center guide bars
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-r * 0.12, r * 0.34); ctx.lineTo(-r * 0.12, r * 0.58);
  ctx.moveTo( r * 0.12, r * 0.34); ctx.lineTo( r * 0.12, r * 0.58);
  ctx.stroke();
  const ballX = clamp(slipBall, -1, 1) * (r * 0.34);
  ctx.fillStyle = Math.abs(slipBall) < 0.22 ? '#42f59b' : '#ffb838';
  ctx.beginPath(); ctx.arc(ballX, r * 0.46, r * 0.095, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  drawGlassGlint(ctx, cx, cy, r);
}

export function drawHeadingGyroGauge(ctx, cx, cy, r, yawRad, headingDeg, warm = true) {
  drawBacklitDialBezel(ctx, cx, cy, r, warm);
  const ink = warm ? '#181e26' : '#d8f2ff';
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-yawRad);
  const dirs = [['N', 0], ['E', Math.PI * 0.5], ['S', Math.PI], ['W', Math.PI * 1.5]];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.strokeStyle = i % 6 === 0 ? '#d94d26' : ink;
    ctx.lineWidth = i % 6 === 0 ? 2.2 : 1.1;
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * (r - 10), -Math.cos(a) * (r - 10));
    ctx.lineTo(Math.sin(a) * (r - 3), -Math.cos(a) * (r - 3));
    ctx.stroke();
  }
  ctx.font = `bold ${Math.round(r * 0.24)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [ch, ang] of dirs) {
    ctx.fillStyle = ch === 'N' ? '#d93829' : ink;
    ctx.fillText(ch, Math.sin(ang) * (r - 19), -Math.cos(ang) * (r - 19));
  }
  ctx.restore();

  // Fixed center aircraft + lubber triangle + glowing cyan ILS localizer line
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#25d4ff';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(0, -r + 12); ctx.lineTo(0, r - 12); ctx.stroke();
  ctx.fillStyle = '#ff8c24';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.30); ctx.lineTo(-r * 0.26, r * 0.14); ctx.lineTo(0, r * 0.04); ctx.lineTo(r * 0.26, r * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#09121a';
  ctx.fillRect(-r * 0.36, r * 0.30, r * 0.72, r * 0.28);
  ctx.fillStyle = '#ffe082';
  ctx.font = `bold ${Math.round(r * 0.21)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(headingDeg)).padStart(3, '0')}°`, 0, r * 0.45);
  ctx.restore();
  drawGlassGlint(ctx, cx, cy, r);
}

export function drawVsiGauge(ctx, cx, cy, r, vsiFpm, warm = true) {
  drawBacklitDialBezel(ctx, cx, cy, r, warm);
  const ink = warm ? '#181e26' : '#d8f2ff';
  ctx.save();
  ctx.translate(cx, cy);
  for (let s = -2; s <= 2; s++) {
    const a = Math.PI + (s / 2) * Math.PI * 0.72;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 12), Math.sin(a) * (r - 12));
    ctx.lineTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
    ctx.stroke();
    if (r >= 34) {
      ctx.fillStyle = ink;
      ctx.font = `bold ${Math.round(r * 0.20)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${Math.abs(s)}`, Math.cos(a) * (r - 20), Math.sin(a) * (r - 20));
    }
  }
  ctx.fillStyle = warm ? '#524938' : '#7ec2de';
  ctx.font = `bold ${Math.round(r * 0.18)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('V/S FPM', 0, -r * 0.26);

  const norm = clamp(vsiFpm / 2000, -1, 1);
  const na = Math.PI + norm * Math.PI * 0.72;
  ctx.strokeStyle = norm < -0.45 ? '#e8382c' : (warm ? '#151922' : '#58f7c4');
  ctx.lineWidth = 3.0;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(na) * (r - 11), Math.sin(na) * (r - 11)); ctx.stroke();
  ctx.fillStyle = '#09121a';
  ctx.fillRect(-r * 0.42, r * 0.24, r * 0.84, r * 0.30);
  ctx.fillStyle = vsiFpm < -500 ? '#ff6257' : '#78f0ff';
  ctx.font = `bold ${Math.round(r * 0.20)}px monospace`;
  ctx.fillText(`${vsiFpm >= 0 ? '+' : ''}${Math.round(vsiFpm)}`, 0, r * 0.40);
  ctx.restore();
  drawGlassGlint(ctx, cx, cy, r);
}

export function drawRpmFuelGauge(ctx, cx, cy, r, rpm, engTemp, warm = true) {
  drawBacklitDialBezel(ctx, cx, cy, r, warm);
  ctx.save();
  ctx.translate(cx, cy);
  const startA = Math.PI * 0.78;
  const spanA = Math.PI * 1.44;
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#243040';
  ctx.beginPath(); ctx.arc(0, 0, r - 9, startA, startA + spanA); ctx.stroke();
  ctx.strokeStyle = engTemp > 0.8 ? '#ff4a38' : '#26d98a';
  ctx.beginPath(); ctx.arc(0, 0, r - 9, startA, startA + clamp(rpm, 0, 1) * spanA); ctx.stroke();

  ctx.fillStyle = warm ? '#524938' : '#7ec2de';
  ctx.font = `bold ${Math.round(r * 0.19)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('RPM / °C', 0, -r * 0.26);

  ctx.fillStyle = '#09121a';
  ctx.fillRect(-r * 0.44, -r * 0.04, r * 0.88, r * 0.56);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(r * 0.24)}px monospace`;
  ctx.fillText(`${Math.round(rpm * 2600)}`, 0, r * 0.14);
  ctx.fillStyle = engTemp > 0.8 ? '#ff5947' : '#ffb838';
  ctx.font = `bold ${Math.round(r * 0.20)}px monospace`;
  ctx.fillText(`${Math.round(310 + engTemp * 540)}°C`, 0, r * 0.38);
  ctx.restore();
  drawGlassGlint(ctx, cx, cy, r);
}

/**
 * Draw crisp top-down 6-Part Airframe Schematic (ENGINE, L WING, R WING, TAIL, GEAR, SCOOP BAY)
 * showing exact color-coded health and active aerodynamic pull/fault warning.
 */
export function drawAirframeSchematic(ctx, x, y, w, h, parts) {
  ctx.save();
  const cx = x + w * 0.32;
  const cy = y + h * 0.52;
  const partCol = (v) => (v >= 0.82 ? '#3ee898' : v >= 0.52 ? '#ffb838' : '#ff4d45');

  // Fuselage + scoop belly
  ctx.fillStyle = partCol(parts.scoop);
  ctx.fillRect(cx - 5, cy - 26, 10, 48);
  // Left & Right Wings
  ctx.fillStyle = partCol(parts.leftWing);
  ctx.fillRect(cx - 38, cy - 10, 33, 11);
  ctx.fillStyle = partCol(parts.rightWing);
  ctx.fillRect(cx + 5, cy - 10, 33, 11);
  // Engine nose/nacelles
  ctx.fillStyle = partCol(parts.engine);
  ctx.fillRect(cx - 17, cy - 16, 7, 10);
  ctx.fillRect(cx + 10, cy - 16, 7, 10);
  // Tailplane
  ctx.fillStyle = partCol(parts.tail);
  ctx.fillRect(cx - 16, cy + 18, 32, 7);
  // Gear indicators
  ctx.fillStyle = partCol(parts.gear);
  ctx.fillRect(cx - 10, cy - 2, 4, 8);
  ctx.fillRect(cx + 6, cy - 2, 4, 8);

  // Right-side compact numeric percentages
  const lx = x + w * 0.62;
  const rows = [
    ['ENG', parts.engine],
    ['L WNG', parts.leftWing],
    ['R WNG', parts.rightWing],
    ['TAIL', parts.tail],
    ['GEAR', parts.gear],
    ['SCOOP', parts.scoop],
  ];
  ctx.font = 'bold 10px monospace';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < rows.length; i++) {
    const ry = y + 9 + i * 11.5;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#99bdd4';
    ctx.fillText(rows[i][0], lx, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = partCol(rows[i][1]);
    ctx.fillText(`${Math.round(rows[i][1] * 100)}%`, x + w - 6, ry);
  }
  ctx.restore();
}
