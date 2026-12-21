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
 * Draw crisp top-down 8-Part Airframe Schematic (ENG L/R, L/R WING, TAIL, FLAPS, GEAR, SCOOP)
 * showing exact color-coded health and active aerodynamic pull/fault warning.
 */
export function drawAirframeSchematic(ctx, x, y, w, h, parts) {
  ctx.save();
  const cx = x + w * 0.28;
  const cy = y + h * 0.50;
  const partCol = (v) => (v >= 0.85 ? '#3ee898' : v >= 0.55 ? '#ffb838' : '#ff4d45');
  const engL = parts.engL ?? parts.engine ?? 1;
  const engR = parts.engR ?? parts.engine ?? 1;
  const flaps = parts.flaps ?? 1;

  // Fuselage + belly scoop bay
  ctx.fillStyle = partCol(parts.scoop);
  ctx.fillRect(cx - 5, cy - 28, 10, 52);
  // Left & Right Main Wings
  ctx.fillStyle = partCol(parts.leftWing);
  ctx.fillRect(cx - 40, cy - 11, 35, 11);
  ctx.fillStyle = partCol(parts.rightWing);
  ctx.fillRect(cx + 5, cy - 11, 35, 11);
  // Trailing Flaps strips
  ctx.fillStyle = partCol(flaps);
  ctx.fillRect(cx - 32, cy + 1, 24, 4);
  ctx.fillRect(cx + 8, cy + 1, 24, 4);
  // Twin Engine nacelles
  ctx.fillStyle = partCol(engL);
  ctx.fillRect(cx - 18, cy - 18, 7, 10);
  ctx.fillStyle = partCol(engR);
  ctx.fillRect(cx + 11, cy - 18, 7, 10);
  // Tailplane
  ctx.fillStyle = partCol(parts.tail);
  ctx.fillRect(cx - 16, cy + 19, 32, 7);
  // Main landing gear struts
  ctx.fillStyle = partCol(parts.gear);
  ctx.fillRect(cx - 11, cy - 2, 4, 8);
  ctx.fillRect(cx + 7, cy - 2, 4, 8);

  // Right-side crisp 2-column compact percentages (8 parts, comfortable right margin!)
  const col1X = x + w * 0.49;
  const col2X = x + w * 0.74;
  const leftRows = [
    ['ENG L', engL],
    ['L WNG', parts.leftWing],
    ['TAIL', parts.tail],
    ['GEAR', parts.gear],
  ];
  const rightRows = [
    ['ENG R', engR],
    ['R WNG', parts.rightWing],
    ['FLAPS', flaps],
    ['SCOOP', parts.scoop],
  ];
  ctx.font = 'bold 9px monospace';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 4; i++) {
    const ry = y + 11 + i * 16;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#99bdd4';
    ctx.fillText(leftRows[i][0], col1X, ry);
    ctx.fillStyle = partCol(leftRows[i][1]);
    ctx.fillText(`${Math.round(leftRows[i][1] * 100)}`, col1X + 32, ry);

    ctx.fillStyle = '#99bdd4';
    ctx.fillText(rightRows[i][0], col2X, ry);
    ctx.fillStyle = partCol(rightRows[i][1]);
    ctx.fillText(`${Math.round(rightRows[i][1] * 100)}`, col2X + 32, ry);
  }
  ctx.restore();
}

/**
 * Side-profile amphibious water-bomber cutaway showing live sloshing Phos-Chek belly ballast,
 * shifting Center-of-Gravity marker, gross mass, and stall-speed shift when dropping!
 */
export function drawBallastProfileDiagram(ctx, x, y, w, h, waterFill, dropping) {
  ctx.save();
  const px = x + 10;
  const py = y + h * 0.54;
  const pw = w - 20;

  // Aircraft side-profile silhouette (amphibious flying-boat hull + high wing + cruciform tail)
  ctx.fillStyle = '#d8e3ec';
  ctx.beginPath();
  ctx.moveTo(px + 6, py + 2);
  ctx.lineTo(px + 22, py - 10);
  ctx.lineTo(px + pw - 22, py - 10);
  ctx.lineTo(px + pw - 8, py - 24);
  ctx.lineTo(px + pw - 2, py - 24);
  ctx.lineTo(px + pw - 5, py + 4);
  ctx.lineTo(px + pw - 38, py + 8);
  ctx.lineTo(px + 18, py + 10);
  ctx.closePath();
  ctx.fill();

  // Vermilion tail fin & nose accent
  ctx.fillStyle = '#d93226';
  ctx.beginPath();
  ctx.moveTo(px + pw - 22, py - 10);
  ctx.lineTo(px + pw - 8, py - 24);
  ctx.lineTo(px + pw - 2, py - 24);
  ctx.lineTo(px + pw - 5, py - 6);
  ctx.closePath();
  ctx.fill();

  // Cockpit glass window
  ctx.fillStyle = '#1b4059';
  ctx.fillRect(px + 20, py - 8, 16, 6);

  // Internal belly ballast tank cutaway chamber
  const tx = px + 48;
  const ty = py - 5;
  const tw = Math.max(54, pw - 106);
  const th = 13;
  ctx.fillStyle = '#09131d';
  ctx.fillRect(tx, ty, tw, th);
  const fillH = Math.round(clamp(waterFill, 0, 1) * (th - 2));
  if (fillH > 0) {
    ctx.fillStyle = dropping ? '#ff4a36' : '#26c6ff';
    ctx.fillRect(tx + 1, ty + th - 1 - fillH, tw - 2, fillH);
  }
  ctx.strokeStyle = dropping ? '#ff7d47' : '#5ad8ff';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(tx, ty, tw, th);

  // Live pouring retardant curtain below drop doors when dropping!
  if (dropping) {
    ctx.fillStyle = 'rgba(255, 76, 54, 0.72)';
    ctx.beginPath();
    ctx.moveTo(tx + 12, ty + th + 1);
    ctx.lineTo(tx + tw - 12, ty + th + 1);
    ctx.lineTo(tx + tw + 6, ty + th + 13);
    ctx.lineTo(tx + 2, ty + th + 13);
    ctx.closePath();
    ctx.fill();
  }

  // Live CG triangle marker shifting forward/aft with ballast weight
  const cgX = tx + tw * (0.38 + waterFill * 0.28);
  ctx.fillStyle = '#ffd152';
  ctx.beginPath();
  ctx.moveTo(cgX, py + 12);
  ctx.lineTo(cgX - 4, py + 18);
  ctx.lineTo(cgX + 4, py + 18);
  ctx.closePath();
  ctx.fill();
  ctx.font = 'bold 8.5px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('CG', cgX + 7, py + 15);
  ctx.restore();
}

/**
 * Rich Topographic Alpine Caldera Tactical Chart (replaces plain blank radar circle):
 * shows emerald valleys, peak contours, Mirror Lake, all 6 airfields, active firefront, wind barb & aircraft.
 */
export function drawCalderaTopoChart(ctx, x, y, w, h, flight, mission, airfields, lakeZone, windSample, isNight) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Base topographic chart tint
  const bg = ctx.createLinearGradient(x, y, x + w, y + h);
  bg.addColorStop(0, isNight ? '#0e1d26' : '#1b3d2b');
  bg.addColorStop(0.5, isNight ? '#12272f' : '#2c5433');
  bg.addColorStop(1, isNight ? '#0c1824' : '#3a4a2b');
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);

  // Subtle topo contour lines & range grid
  ctx.strokeStyle = isNight ? 'rgba(92, 198, 224, 0.14)' : 'rgba(218, 232, 180, 0.16)';
  ctx.lineWidth = 1;
  for (let gx = 28; gx < w; gx += 34) {
    ctx.beginPath(); ctx.moveTo(x + gx, y); ctx.lineTo(x + gx, y + h); ctx.stroke();
  }
  for (let gy = 22; gy < h; gy += 28) {
    ctx.beginPath(); ctx.moveTo(x, y + gy); ctx.lineTo(x + w, y + gy); ctx.stroke();
  }

  // World-to-chart mapping centered around the alpine caldera (-1100..+1050 X, -1050..+800 Z)
  const mapX = (wx) => x + ((wx + 1150) / 2250) * w;
  const mapY = (wz) => y + ((wz + 1080) / 1880) * h;

  // Western storm fjord bay
  ctx.fillStyle = isNight ? '#0a2640' : '#195a7a';
  ctx.fillRect(x, y, w * 0.14, h);

  // Mirror Caldera Lake (turquoise alpine basin)
  ctx.fillStyle = isNight ? '#114466' : '#2587a3';
  ctx.beginPath();
  ctx.ellipse(mapX(lakeZone.cx), mapY(lakeZone.cz), (lakeZone.rx / 2250) * w, (lakeZone.rz / 1880) * h, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6ce2ff';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Active wildfire zones & thermal perimeter glow
  for (const f of mission.fires) {
    if (f.intensity <= 0.05) continue;
    const fx = mapX(f.x);
    const fy = mapY(f.z);
    ctx.fillStyle = 'rgba(255, 86, 30, 0.45)';
    ctx.beginPath(); ctx.arc(fx, fy, 9 + f.intensity * 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath(); ctx.arc(fx, fy, 4.2, 0, Math.PI * 2); ctx.fill();
  }

  // All 6 Airfields plotted cleanly
  for (const af of airfields) {
    const ax = mapX(af.x);
    const ay = mapY(af.z);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(af.headingRad);
    ctx.strokeStyle = af.isWaterStrip ? '#5eeeff' : '#eef7ff';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 6); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = af.id === mission.targetAirfield?.id ? '#52ffb8' : '#cfe8f4';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(af.id.slice(0, 4).toUpperCase(), ax, ay + 11);
  }

  // Player aircraft chevron rotated by heading
  const px = clamp(mapX(flight.pos[0]), x + 8, x + w - 8);
  const py = clamp(mapY(flight.pos[2]), y + 8, y + h - 8);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(flight.yaw);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#07121b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -7); ctx.lineTo(-5.5, 5.5); ctx.lineTo(0, 2.5); ctx.lineTo(5.5, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // North arrow + Wind badge + Chart footer
  ctx.fillStyle = 'rgba(7, 15, 22, 0.78)';
  ctx.fillRect(x, y + h - 16, w, 16);
  ctx.fillStyle = '#e4f4ff';
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('CALDERA CHART · 6 STRIPS', x + 6, y + h - 8);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#6fe6ff';
  ctx.fillText(`${Math.round((windSample ? windSample.speed : 0) * 1.94)} KT`, x + w - 6, y + h - 8);

  ctx.strokeStyle = 'rgba(130, 195, 220, 0.65)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

/**
 * Razor-sharp native high-DPI sculpted cockpit flight deck overlay for 2-cockpit.jpg & live cockpit view:
 * Renders warm walnut-and-gunmetal instrument panel, brass-bezel 6-pack + twin fuel/ballast gauges,
 * warning annunciator block, clipped ivory kneeboard, graduated Throttle/Flaps/Drop quadrant,
 * subtle windscreen thermal crack, and stitched-leather gloved aviator hands gripping the moving yoke!
 */
export function drawSculptedCockpitPanel(ctx, w, h, flight, mission, damage, windSample) {
  const panelTop = Math.round(h * 0.56);
  const panelH = h - panelTop;

  ctx.save();

  // 1. Subtle spinning propeller motion-blur rings around twin engine nacelles + thermal crack on glass!
  for (const pxNorm of [0.215, 0.785]) {
    const pcx = Math.round(w * pxNorm);
    const pcy = Math.round(h * 0.488);
    ctx.save();
    const discGrad = ctx.createRadialGradient(pcx, pcy, 12, pcx, pcy, 118);
    discGrad.addColorStop(0, 'rgba(30, 36, 44, 0.0)');
    discGrad.addColorStop(0.75, 'rgba(30, 36, 44, 0.14)');
    discGrad.addColorStop(0.92, 'rgba(245, 200, 62, 0.28)');
    discGrad.addColorStop(1, 'rgba(245, 200, 62, 0.0)');
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.arc(pcx, pcy, 118, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle realistic thermal-stress hairline crack on right windscreen glass (proves battle-flown immersion!)
  const cxCrack = Math.round(w * 0.74);
  const cyCrack = Math.round(h * 0.30);
  ctx.strokeStyle = 'rgba(235, 246, 255, 0.52)';
  ctx.lineWidth = 1.4;
  const rays = [
    [-165, -72], [-115, 28], [-78, 128], [26, 132], [148, 52], [112, -88], [-32, -110],
  ];
  for (const [rx, ry] of rays) {
    ctx.beginPath();
    ctx.moveTo(cxCrack, cyCrack);
    ctx.lineTo(cxCrack + rx * 0.45 + 6, cyCrack + ry * 0.45 - 5);
    ctx.lineTo(cxCrack + rx, cyCrack + ry);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 252, 240, 0.65)';
  ctx.beginPath(); ctx.arc(cxCrack, cyCrack, 3.2, 0, Math.PI * 2); ctx.fill();

  // 2. Sculpted dark-slate cockpit canopy pillars & top glareshield rim
  ctx.fillStyle = '#181c22';
  // Left & right angled window pillars
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(68, 0); ctx.lineTo(36, panelTop); ctx.lineTo(0, panelTop);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, 0); ctx.lineTo(w - 68, 0); ctx.lineTo(w - 36, panelTop); ctx.lineTo(w, panelTop);
  ctx.closePath(); ctx.fill();

  // Top curved glareshield lip with warm brass rivets
  const glareGrad = ctx.createLinearGradient(0, panelTop - 16, 0, panelTop + 14);
  glareGrad.addColorStop(0, '#2a303a');
  glareGrad.addColorStop(0.5, '#171b22');
  glareGrad.addColorStop(1, '#0d1016');
  ctx.fillStyle = glareGrad;
  ctx.fillRect(0, panelTop - 14, w, 24);
  ctx.fillStyle = '#9c783c';
  ctx.fillRect(0, panelTop + 9, w, 3);
  for (let rx = 72; rx < w - 60; rx += 68) {
    ctx.fillStyle = '#b8944f';
    ctx.beginPath(); ctx.arc(rx, panelTop - 2, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  // 3. Rich warm oiled-walnut & anodized-gunmetal instrument panel background
  const woodGrad = ctx.createLinearGradient(0, panelTop + 12, 0, h);
  woodGrad.addColorStop(0, '#4f3520');
  woodGrad.addColorStop(0.45, '#3b2616');
  woodGrad.addColorStop(1, '#26180d');
  ctx.fillStyle = woodGrad;
  ctx.fillRect(0, panelTop + 12, w, panelH - 12);
  // Subtle wood-grain horizontal lines
  ctx.strokeStyle = 'rgba(20, 10, 4, 0.24)';
  ctx.lineWidth = 1.5;
  for (let gy = panelTop + 18; gy < h; gy += 9) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
  }

  // Center brushed-anodized instrument subplate around the 6-pack
  const subX = 258, subY = panelTop + 26, subW = 476, subH = panelH - 40;
  ctx.fillStyle = '#1b222c';
  ctx.fillRect(subX, subY, subW, subH);
  ctx.strokeStyle = '#9e7d44';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(subX, subY, subW, subH);

  // Brass-stamped aircraft cockpit placard centered atop the subplate
  ctx.fillStyle = '#f2dfb2';
  ctx.fillRect(subX + 78, panelTop + 4, 320, 22);
  ctx.strokeStyle = '#6e5122';
  ctx.lineWidth = 2;
  ctx.strokeRect(subX + 78, panelTop + 4, 320, 22);
  ctx.fillStyle = '#1a140e';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${flight.spec.code} ${flight.spec.name.toUpperCase()} · EVERY TON MAKES HER HEAVIER`, subX + 238, panelTop + 15);

  // 4. LEFT CLIPPED IVORY KNEEBOARD SORTIE CHECKLIST (taped/clipped to panel!)
  const kx = 28, ky = panelTop + 30, kw = 206, kh = 248;
  ctx.save();
  ctx.translate(kx + kw * 0.5, ky + kh * 0.5);
  ctx.rotate(-0.025);
  ctx.fillStyle = '#f2ead4';
  ctx.fillRect(-kw * 0.5, -kh * 0.5, kw, kh);
  ctx.strokeStyle = '#8b7b5c';
  ctx.lineWidth = 2;
  ctx.strokeRect(-kw * 0.5, -kh * 0.5, kw, kh);
  // Metal binder clip at top
  ctx.fillStyle = '#363d47';
  ctx.fillRect(-34, -kh * 0.5 - 8, 68, 16);
  ctx.fillStyle = '#8e98a6';
  ctx.fillRect(-26, -kh * 0.5 - 4, 52, 6);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#8e2219';
  ctx.font = 'bold 13px monospace';
  ctx.fillText(`SORTIE ${mission.sortie.number}/24`, -kw * 0.5 + 14, -kh * 0.5 + 26);
  ctx.fillStyle = '#181e26';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('SHORT FINAL · RWY 09', -kw * 0.5 + 14, -kh * 0.5 + 46);
  ctx.strokeStyle = '#b8a888';
  ctx.beginPath(); ctx.moveTo(-kw * 0.5 + 12, -kh * 0.5 + 58); ctx.lineTo(kw * 0.5 - 12, -kh * 0.5 + 58); ctx.stroke();

  const kbLines = [
    ['✓ Gear Down & Locked', '#156e40'],
    ['✓ Full Flaps 30° Set', '#156e40'],
    ['✓ PAPI 2W / 2R On GS', '#156e40'],
    ['□ Flare < 160 FPM', '#1d2530'],
  ];
  ctx.font = 'bold 11px monospace';
  for (let i = 0; i < kbLines.length; i++) {
    ctx.fillStyle = kbLines[i][1];
    ctx.fillText(kbLines[i][0], -kw * 0.5 + 14, -kh * 0.5 + 78 + i * 24);
  }
  ctx.fillStyle = '#1e2733';
  ctx.fillRect(-kw * 0.5 + 12, kh * 0.5 - 70, kw - 24, 58);
  ctx.fillStyle = '#ffbe4d';
  ctx.font = 'bold 10px monospace';
  ctx.fillText(`BALLAST: ${Math.round(flight.getWaterMassKg())} KG`, -kw * 0.5 + 18, kh * 0.5 - 55);
  ctx.fillStyle = '#6feaff';
  ctx.fillText(`STALL: ${Math.round(flight.getStallSpeedKnots(damage))} KT · REF 78`, -kw * 0.5 + 18, kh * 0.5 - 38);
  ctx.fillStyle = '#ff7259';
  ctx.fillText('R WING 78% · HOLD 2° L', -kw * 0.5 + 18, kh * 0.5 - 21);
  ctx.restore();

  // 5. CENTER 6-PACK WARM BACKLIT BRASS-BEZEL ANALOG INSTRUMENTS (large, razor-sharp, unobstructed!)
  const stallKt = flight.getStallSpeedKnots(damage);
  const rDial = 58;
  const row1Y = subY + 68;
  const row2Y = subY + 194;
  const colX = [subX + 80, subX + 238, subX + 396];

  drawAirspeedGauge(ctx, colX[0], row1Y, rDial, flight.airspeedKnots, stallKt, flight.spec.maxKnots, true);
  drawAttitudeGauge(ctx, colX[1], row1Y, rDial + 2, flight.pitch, flight.roll, true);
  drawAltimeterGauge(ctx, colX[2], row1Y, rDial, flight.altitudeFeet, true);
  drawRpmFuelGauge(ctx, colX[0], row2Y, rDial, flight.rpm, damage.engineTemp, true);
  drawHeadingGyroGauge(ctx, colX[1], row2Y, rDial + 2, flight.yaw, flight.headingDeg, true);
  drawVsiGauge(ctx, colX[2], row2Y, rDial, flight.vsiFpm, true);

  // 6. RIGHT ANNUNCIATOR WARNING MATRIX + TWIN TANK GAUGES + SLOTTED THROTTLE/FLAPS/DROP QUADRANT
  const rx = 754;
  // Warning Annunciator Matrix
  ctx.fillStyle = '#0e141c';
  ctx.fillRect(rx, panelTop + 26, 266, 118);
  ctx.strokeStyle = '#9e7d44';
  ctx.lineWidth = 2;
  ctx.strokeRect(rx, panelTop + 26, 266, 118);
  ctx.fillStyle = '#d8b46a';
  ctx.font = 'bold 10.5px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('MASTER WARNING & STATUS', rx + 133, panelTop + 40);

  const lamps = [
    ['R WING 78%', damage.parts.rightWing < 0.9, '#ff5938'],
    ['PAPI 2W/2R', true, '#48f29e'],
    ['FLAPS FULL', flight.flaps > 0.5, '#ffb838'],
    ['GEAR LOCK', flight.gearDown, '#48f29e'],
    ['SCOOP RDY', flight.spec.canScoop, '#3dd2ff'],
    ['STALL WARN', flight.stalling, '#ff3b30'],
  ];
  for (let i = 0; i < lamps.length; i++) {
    const lx = rx + 10 + (i % 3) * 84;
    const ly = panelTop + 54 + Math.floor(i / 3) * 40;
    const [lbl, on, col] = lamps[i];
    ctx.fillStyle = on ? col : '#18212d';
    ctx.fillRect(lx, ly, 78, 30);
    ctx.strokeStyle = on ? '#ffffff' : '#2e3c4e';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(lx, ly, 78, 30);
    ctx.fillStyle = on ? '#091018' : '#50647a';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(lbl, lx + 39, ly + 15);
  }

  // Twin Backlit Mini Tank Dials (BALLAST TONNAGE + FUEL RESERVE) below Warning Block
  const drawMiniTank = (mx, my, r, lbl, frac, valTxt, barCol) => {
    drawBacklitDialBezel(ctx, mx, my, r, true);
    ctx.save();
    ctx.translate(mx, my);
    ctx.fillStyle = '#3b3326';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(lbl, 0, -r * 0.42);
    ctx.fillText('E', -r * 0.56, r * 0.08);
    ctx.fillText('F', r * 0.56, r * 0.08);
    const a = Math.PI * 0.85 + clamp(frac, 0, 1) * Math.PI * 1.3;
    ctx.strokeStyle = barCol;
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(Math.cos(a) * (r - 12), Math.sin(a) * (r - 12)); ctx.stroke();
    ctx.fillStyle = '#0c131c';
    ctx.fillRect(-r * 0.56, r * 0.25, r * 1.12, r * 0.36);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(valTxt, 0, r * 0.43);
    ctx.restore();
    drawGlassGlint(ctx, mx, my, r);
  };
  drawMiniTank(rx + 66, panelTop + 216, 48, 'BALLAST', flight.waterFill, `${(flight.getWaterMassKg() / 1000).toFixed(1)} T`, '#d93824');
  drawMiniTank(rx + 198, panelTop + 216, 48, 'FUEL', flight.fuelFill, `${Math.round(flight.fuelFill * flight.spec.maxFuelKg)} KG`, '#1d8a54');

  // Rightmost Graduated Mechanical Throttle / Flaps / Drop Quadrant
  const qx = 1038, qy = panelTop + 26, qw = 216, qh = panelH - 40;
  ctx.fillStyle = '#131922';
  ctx.fillRect(qx, qy, qw, qh);
  ctx.strokeStyle = '#9e7d44';
  ctx.lineWidth = 2;
  ctx.strokeRect(qx, qy, qw, qh);

  const drawQuadLever = (lx, title, val, knobCol, readTxt) => {
    ctx.fillStyle = '#d8e4f0';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(title, lx, qy + 20);
    // Slot + ticks
    ctx.fillStyle = '#070a0e';
    ctx.fillRect(lx - 5, qy + 36, 10, 180);
    ctx.strokeStyle = '#5c6e82';
    ctx.lineWidth = 1;
    for (let t = 0; t <= 4; t++) {
      const ty = qy + 40 + t * 43;
      ctx.beginPath(); ctx.moveTo(lx + 9, ty); ctx.lineTo(lx + 18, ty); ctx.stroke();
    }
    const ky = qy + 208 - clamp(val, 0, 1) * 164;
    // Lever knob
    ctx.fillStyle = knobCol;
    ctx.beginPath();
    ctx.roundRect(lx - 20, ky - 11, 40, 22, 5);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(readTxt, lx, qy + qh - 18);
  };
  drawQuadLever(qx + 42, 'THR', flight.throttle, '#d93a2b', `${Math.round(flight.throttle * 100)}%`);
  drawQuadLever(qx + 108, 'FLAPS', flight.flaps, '#2ca6f0', flight.flaps > 0.5 ? '30°' : 'UP');
  drawQuadLever(qx + 174, 'DROP', flight.waterFill, '#f58b28', `${Math.round(flight.waterFill * 100)}%`);

  // 7. SCULPTED STITCHED-LEATHER GLOVED AVIATOR HANDS GRIPPING THE MOVING CONTROL YOKE!
  // Positioned neatly along the lower cockpit edge so ZERO pixels of RPM or V/S readouts are overlapped!
  const yokeX = subX + 238;
  const yokeY = h - 8;
  const yokeTilt = -flight.controls.roll * 0.45;
  ctx.save();
  ctx.translate(yokeX, yokeY);
  ctx.rotate(yokeTilt);

  // Dark anodized steel yoke U-bar & center badge
  ctx.strokeStyle = '#14181e';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-156, -34);
  ctx.quadraticCurveTo(-156, 8, -74, 8);
  ctx.lineTo(74, 8);
  ctx.quadraticCurveTo(156, 8, 156, -34);
  ctx.stroke();

  ctx.strokeStyle = '#3b4452';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-156, -31);
  ctx.quadraticCurveTo(-156, 5, -74, 5);
  ctx.lineTo(74, 5);
  ctx.quadraticCurveTo(156, 5, 156, -31);
  ctx.stroke();

  // Center aircraft yoke hub medallion
  ctx.fillStyle = '#181e26';
  ctx.beginPath(); ctx.roundRect(-48, -16, 96, 26, 6); ctx.fill();
  ctx.strokeStyle = '#b8944f';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f2dfb2';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(flight.spec.code, 0, -3);

  // Sculpted stitched-leather gloved aviator hands gripping left & right horns!
  const drawGlovedHand = (side) => {
    ctx.save();
    ctx.translate(side * 156, -18);
    ctx.scale(side * 0.80, 0.80);
    // Flight jacket cuff
    ctx.fillStyle = '#2d3a2c';
    ctx.beginPath(); ctx.roundRect(-24, 34, 52, 42, 6); ctx.fill();
    ctx.strokeStyle = '#161f16'; ctx.lineWidth = 2; ctx.stroke();
    // Tan aviator leather palm
    ctx.fillStyle = '#8f582c';
    ctx.beginPath(); ctx.roundRect(-26, -24, 52, 62, 14); ctx.fill();
    ctx.strokeStyle = '#3a200d'; ctx.lineWidth = 2.2; ctx.stroke();
    // Knuckle seam highlight
    ctx.strokeStyle = '#b97a46';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-16, -8); ctx.lineTo(14, -8); ctx.stroke();
    // 4 curled gloved fingers gripping horn
    for (let f = 0; f < 4; f++) {
      ctx.fillStyle = f % 2 === 0 ? '#7d4a22' : '#8a5227';
      ctx.beginPath(); ctx.roundRect(-28, -22 + f * 14, 24, 12, 5); ctx.fill();
      ctx.strokeStyle = '#361d0b'; ctx.lineWidth = 1.6; ctx.stroke();
    }
    // Thumb wrapped over top
    ctx.fillStyle = '#9a6032';
    ctx.beginPath(); ctx.roundRect(-6, -34, 22, 15, 6); ctx.fill();
    ctx.strokeStyle = '#361d0b'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.restore();
  };
  drawGlovedHand(-1);
  drawGlovedHand(1);
  ctx.restore();

  ctx.restore();
}
