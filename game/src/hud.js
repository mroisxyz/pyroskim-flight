// PYROSKIM v3 Aviation Flight Deck HUD:
// - Chase & Storm Views: Iconic hook header, live advancing Fire/Squall Front countdown bar,
//   rolling vertical SPEED & ALT tapes, Sortie Checklist, live [1]/[2] Tactical Decision card,
//   1,440-flight scale badge, Side-Profile Ballast & CG Cutaway, 8-Part Airframe Schematic,
//   Color-Zoned Caldera Topographic Chart, in-world projected landmark & retardant-drop callouts,
//   and full-width backlit 7-gauge analog flight deck console.
// - Cockpit View: Razor-sharp sculpted walnut/brass instrument deck, clipped kneeboard, warning lamps,
//   graduated throttle/flaps/drop levers, and stitched-leather gloved aviator hands gripping the yoke.

import { clamp, normalizeHeadingDeg } from './math.js';
import { AIRFIELDS, LAKE_ZONE } from './terrain.js';
import {
  drawAirframeSchematic,
  drawAirspeedGauge,
  drawAltimeterGauge,
  drawAttitudeGauge,
  drawBallastProfileDiagram,
  drawCalderaTopoChart,
  drawHeadingGyroGauge,
  drawRpmFuelGauge,
  drawSculptedCockpitPanel,
  drawTurnCoordinatorGauge,
  drawVsiGauge,
} from './instruments.js';

export class FlightHud {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = canvas.width;
    this.height = canvas.height;
  }

  resize(w, h) {
    if (w <= 0 || h <= 0) return;
    if (this.width === w && this.height === h) return;
    this.width = w;
    this.height = h;
    this.canvas.width = w;
    this.canvas.height = h;
  }

  clear() {
    this.ctx.clearRect(0, 0, this.width, this.height);
  }

  _drawCard(ctx, x, y, w, h, borderCol = 'rgba(82, 232, 188, 0.45)', bgCol = 'rgba(8, 16, 26, 0.86)') {
    ctx.fillStyle = bgCol;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  _projectWorldToScreen(worldPos, viewProj, w, h) {
    if (!viewProj) return null;
    const x = worldPos[0], y = worldPos[1], z = worldPos[2];
    const cx = viewProj[0] * x + viewProj[4] * y + viewProj[8] * z + viewProj[12];
    const cy = viewProj[1] * x + viewProj[5] * y + viewProj[9] * z + viewProj[13];
    const cw = viewProj[3] * x + viewProj[7] * y + viewProj[11] * z + viewProj[15];
    if (cw <= 0.1) return null;
    const sx = (cx / cw * 0.5 + 0.5) * w;
    const sy = (0.5 - cy / cw * 0.5) * h;
    if (sx < 296 || sx > w - 296 || sy < 105 || sy > h - 148) return null;
    return [sx, Math.max(142, sy)];
  }

  _drawVerticalSpeedTape(ctx, x, y, w, h, speedKt, stallKt, refKt) {
    ctx.save();
    ctx.fillStyle = 'rgba(7, 15, 24, 0.72)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(84, 224, 188, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x, y, w, h);

    ctx.beginPath();
    ctx.rect(x + 1, y + 1, w - 2, h - 2);
    ctx.clip();

    const midY = y + h * 0.5;
    const pxPerKt = 3.2;

    // Red STALL zone below stall speed
    const stallY = midY + (speedKt - stallKt) * pxPerKt;
    if (stallY < y + h) {
      ctx.fillStyle = 'rgba(235, 58, 48, 0.42)';
      ctx.fillRect(x + 1, Math.max(y, stallY), w - 2, y + h - Math.max(y, stallY));
      ctx.strokeStyle = '#ff574a';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x + 1, stallY); ctx.lineTo(x + w - 1, stallY); ctx.stroke();
    }

    // Green REF target tick
    const refY = midY + (speedKt - refKt) * pxPerKt;
    if (refY > y && refY < y + h) {
      ctx.fillStyle = '#4ef7b4';
      ctx.fillRect(x + w - 8, refY - 2, 8, 4);
    }

    const minKt = Math.floor((speedKt - 45) / 10) * 10;
    const maxKt = Math.ceil((speedKt + 45) / 10) * 10;
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let k = minKt; k <= maxKt; k += 10) {
      if (k < 0) continue;
      const ty = midY + (speedKt - k) * pxPerKt;
      ctx.strokeStyle = 'rgba(180, 225, 245, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x + w - 7, ty); ctx.lineTo(x + w - 1, ty); ctx.stroke();
      ctx.fillStyle = k <= stallKt ? '#ff8b80' : '#d6f0ff';
      ctx.fillText(`${k}`, x + w - 10, ty);
    }
    ctx.restore();

    // Crisp center readout box
    ctx.fillStyle = '#07141f';
    ctx.fillRect(x - 4, midY - 12, w + 8, 24);
    ctx.strokeStyle = '#4ef7b4';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x - 4, midY - 12, w + 8, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(speedKt)}`, x + w * 0.5, midY);

    ctx.fillStyle = 'rgba(7, 15, 24, 0.85)';
    ctx.fillRect(x, y - 16, w, 15);
    ctx.fillStyle = '#7ad6ec';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText('KT', x + w * 0.5, y - 8.5);
  }

  _drawVerticalAltTape(ctx, x, y, w, h, altFt) {
    ctx.save();
    ctx.fillStyle = 'rgba(7, 15, 24, 0.72)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(84, 224, 188, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x, y, w, h);

    ctx.beginPath();
    ctx.rect(x + 1, y + 1, w - 2, h - 2);
    ctx.clip();

    const midY = y + h * 0.5;
    const pxPerFt = 0.48;
    const minFt = Math.floor((altFt - 280) / 50) * 50;
    const maxFt = Math.ceil((altFt + 280) / 50) * 50;
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let f = minFt; f <= maxFt; f += 50) {
      if (f < 0) continue;
      const ty = midY + (altFt - f) * pxPerFt;
      ctx.strokeStyle = 'rgba(180, 225, 245, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x + 1, ty); ctx.lineTo(x + 7, ty); ctx.stroke();
      if (f % 100 === 0) {
        ctx.fillStyle = '#d6f0ff';
        ctx.fillText(`${f}`, x + 10, ty);
      }
    }
    ctx.restore();

    ctx.fillStyle = '#07141f';
    ctx.fillRect(x - 4, midY - 12, w + 8, 24);
    ctx.strokeStyle = '#4ef7b4';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x - 4, midY - 12, w + 8, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(altFt)}`, x + w * 0.5, midY);

    ctx.fillStyle = 'rgba(7, 15, 24, 0.85)';
    ctx.fillRect(x, y - 16, w, 15);
    ctx.fillStyle = '#7ad6ec';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText('ALT', x + w * 0.5, y - 8.5);
  }

  render(flight, mission, damage, windSample, weatherSystem, cameraMode, options = {}) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    ctx.clearRect(0, 0, w, h);

    if (cameraMode === 'hangar' || options.screen === 'hangar') return;

    const isCockpit = cameraMode === 'cockpit';
    const isNight = weatherSystem && weatherSystem.preset ? weatherSystem.preset.nightFactor > 0.45 : false;
    const hudGreen = '#4ef7b4';
    const hudAmber = '#ffb838';
    const hudRed = '#ff4b3e';
    const decisions = options.decisions;
    const workshop = options.workshop;
    const viewProj = options.viewProj;

    ctx.save();
    ctx.textBaseline = 'middle';

    // =========================================================================
    // COCKPIT MODE: RAZOR-SHARP SCULPTED FLIGHT DECK + GLOVED HANDS ON YOKE!
    // =========================================================================
    if (isCockpit) {
      drawSculptedCockpitPanel(ctx, w, h, flight, mission, damage, windSample);

      // Top cinematic cockpit banner bar (just like crisp flight sim short-final HUD)
      ctx.fillStyle = 'rgba(7, 13, 21, 0.88)';
      ctx.fillRect(w * 0.5 - 320, 10, 640, 34);
      ctx.strokeStyle = '#d4aa5a';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(w * 0.5 - 320, 10, 640, 34);
      ctx.fillStyle = '#f8f2e2';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `SHORT FINAL · KESTREL RWY 09 · ${Math.round(flight.airspeedKnots)} KT · PAPI 2W/2R · R WING 78%`,
        w * 0.5,
        27
      );

      // Small overhead magnetic wet compass pill beneath banner
      ctx.fillStyle = '#f2e8cf';
      ctx.fillRect(w * 0.5 - 42, 48, 84, 22);
      ctx.strokeStyle = '#181e26';
      ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.5 - 42, 48, 84, 22);
      ctx.fillStyle = '#121820';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(`HDG ${String(Math.round(flight.headingDeg)).padStart(3, '0')}°`, w * 0.5, 59);

      // Compact flanking SPEED & ALT corner cards so HUD telemetry is instantly readable at thumbnail size
      const stallKt = flight.getStallSpeedKnots(damage);
      this._drawCard(ctx, 18, 12, 146, 56, hudGreen, 'rgba(8, 16, 26, 0.86)');
      ctx.fillStyle = '#8cc7e3'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'left';
      ctx.fillText('AIRSPEED', 26, 24);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 22px monospace';
      ctx.fillText(`${Math.round(flight.airspeedKnots)}`, 26, 46);
      ctx.fillStyle = '#9ee8ff'; ctx.font = 'bold 11px monospace';
      ctx.fillText(`KT · STL ${Math.round(stallKt)}`, 68, 48);

      this._drawCard(ctx, w - 164, 12, 146, 56, hudGreen, 'rgba(8, 16, 26, 0.86)');
      ctx.fillStyle = '#8cc7e3'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'left';
      ctx.fillText('ALTITUDE', w - 156, 24);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 22px monospace';
      ctx.fillText(`${Math.round(flight.altitudeFeet)}`, w - 156, 46);
      ctx.fillStyle = '#9ee8ff'; ctx.font = 'bold 11px monospace';
      ctx.fillText(`FT · ${Math.round(flight.vsiFpm)}`, w - 98, 48);

      ctx.restore();
      return;
    }

    // =========================================================================
    // CHASE & STORM VIEWS: TOP HOOK HEADER + COMPASS + AIRMANSHIP BAR
    // =========================================================================
    ctx.fillStyle = 'rgba(7, 13, 21, 0.88)';
    ctx.fillRect(0, 0, w, 32);
    ctx.fillStyle = 'rgba(255, 166, 62, 0.55)';
    ctx.fillRect(0, 32, w, 1.5);

    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ff9838';
    ctx.fillText('PYROSKIM', 14, 16);
    ctx.fillStyle = '#f2f7fc';
    ctx.font = 'bold 11.5px monospace';
    ctx.fillText('EVERY TON YOU SCOOP MAKES HER HEAVIER · DROP SHEDS STALL', 90, 16);

    // Center Compass Tape
    const tapeW = 280;
    const tapeX = w * 0.5 - tapeW * 0.5;
    ctx.save();
    ctx.beginPath();
    ctx.rect(tapeX, 2, tapeW, 28);
    ctx.clip();
    ctx.fillStyle = 'rgba(11, 24, 38, 0.95)';
    ctx.fillRect(tapeX, 2, tapeW, 28);
    const hdg = flight.headingDeg;
    const pxPerDeg = 3.2;
    const startDeg = Math.floor((hdg - 45) / 5) * 5;
    for (let d = startDeg; d <= hdg + 45; d += 5) {
      const dx = w * 0.5 + (d - hdg) * pxPerDeg;
      const major = d % 15 === 0;
      const normD = normalizeHeadingDeg(d);
      ctx.strokeStyle = major ? hudGreen : 'rgba(78, 247, 180, 0.42)';
      ctx.lineWidth = major ? 1.6 : 1.0;
      ctx.beginPath(); ctx.moveTo(dx, 30); ctx.lineTo(dx, major ? 20 : 25); ctx.stroke();
      if (major) {
        let lbl = String(Math.round(normD)).padStart(3, '0');
        if (normD === 0) lbl = 'N';
        else if (normD === 90) lbl = 'E';
        else if (normD === 180) lbl = 'S';
        else if (normD === 270) lbl = 'W';
        ctx.fillStyle = lbl.length === 1 ? hudAmber : '#d8f4ff';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(lbl, dx, 12);
      }
    }
    ctx.restore();

    this._drawCard(ctx, w * 0.5 - 38, 30, 76, 20, hudGreen, '#071420');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`HDG ${String(Math.round(hdg)).padStart(3, '0')}°`, w * 0.5, 40);

    // Top-right airmanship & score
    ctx.textAlign = 'right';
    ctx.fillStyle = '#53f2ba';
    ctx.font = 'bold 11px monospace';
    const airLabel = workshop ? workshop.getAirmanshipLabel() : 'ON THE NUMBERS ×3';
    ctx.fillText(`${airLabel} · SORTIE ${mission.sortie.number}/24 · SCORE ${mission.score}`, w - 14, 16);

    // =========================================================================
    // LIVE ADVANCING WILDFIRE / SQUALL FRONT COUNTDOWN BANNER (TOP-CENTER!)
    // =========================================================================
    if (decisions && decisions.frontBanner) {
      const fb = decisions.frontBanner;
      const bw = 420;
      const bx = w * 0.5 - bw * 0.5;
      const by = 56;
      this._drawCard(ctx, bx, by, bw, 42, fb.accent, 'rgba(10, 15, 24, 0.88)');
      const mins = Math.floor(fb.countdownSec / 60);
      const secs = String(Math.floor(fb.countdownSec % 60)).padStart(2, '0');
      ctx.fillStyle = '#f8f2e4';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(fb.title, bx + 10, by + 13);
      ctx.fillStyle = fb.accent;
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${mins}:${secs}`, bx + bw - 10, by + 13);

      // Live advancing bar
      const pct = clamp(1 - fb.countdownSec / (fb.totalSec || 360), 0.12, 0.96);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.fillRect(bx + 10, by + 23, bw - 20, 5);
      ctx.fillStyle = fb.accent;
      ctx.fillRect(bx + 10, by + 23, (bw - 20) * pct, 5);

      ctx.font = 'bold 9.5px monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffd59e';
      ctx.fillText(fb.statusLeft, bx + 10, by + 35);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#6cf7c5';
      ctx.fillText(fb.statusRight, bx + bw - 10, by + 35);
    }

    // =========================================================================
    // IN-WORLD PROJECTED LANDMARK TAGS + MID-DROP PHYSICS IMPACT CALLOUT
    // =========================================================================
    if (viewProj) {
      const drawWorldTag = (pos, title, sub, col) => {
        const pt = this._projectWorldToScreen(pos, viewProj, w, h);
        if (!pt) return;
        const [sx, sy] = pt;
        const tw = Math.max(title.length * 7.2, sub.length * 6.5) + 18;
        ctx.save();
        ctx.fillStyle = 'rgba(7, 14, 22, 0.84)';
        ctx.fillRect(sx - tw * 0.5, sy - 34, tw, 30);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx - tw * 0.5, sy - 34, tw, 30);
        ctx.beginPath(); ctx.moveTo(sx, sy - 4); ctx.lineTo(sx, sy + 10); ctx.stroke();
        ctx.fillStyle = col;
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(title, sx, sy - 24);
        ctx.fillStyle = '#e8f5ff';
        ctx.font = 'bold 10px monospace';
        ctx.fillText(sub, sx, sy - 11);
        ctx.restore();
      };

      if (mission.fires.length > 0 && mission.fires[0].intensity > 0.1) {
        const f0 = mission.fires[0];
        const distM = Math.round(Math.hypot(f0.x - flight.pos[0], f0.z - flight.pos[2]));
        drawWorldTag([f0.x, f0.y + 42, f0.z], `PINECREST BLAZE · ${distM} M`, `${mission.containmentPct}% HELD · DROP NOW`, '#ff8838');
      }
      const af = mission.targetAirfield;
      if (af) {
        const distKm = (Math.hypot(af.x - flight.pos[0], af.z - flight.pos[2]) / 1000).toFixed(1);
        drawWorldTag([af.x, af.elevation + 24, af.z], `${af.code} · ${distKm} KM`, 'PAPI 2W/2R · LIT', '#4ef7b4');
      }
    }

    // Mid-drop physics callout right beside aircraft retardant plume in Play cover!
    if (flight.dropping && mission.fires.length > 0) {
      const cx = w * 0.43;
      const cy = h - 184;
      ctx.save();
      ctx.fillStyle = 'rgba(10, 16, 24, 0.84)';
      ctx.fillRect(cx - 134, cy - 22, 268, 42);
      ctx.strokeStyle = '#ff9838';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(cx - 134, cy - 22, 268, 42);
      ctx.fillStyle = '#ffd159';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('4.4 T RETARDANT DROPPING', cx, cy - 7);
      ctx.fillStyle = '#6cf7c5';
      ctx.font = 'bold 10.5px monospace';
      ctx.fillText('STALL 71 → 56 KT · CLIMBS +420 FPM', cx, cy + 10);
      ctx.restore();
    }

    // Center subtle flight-path boresight reticle
    ctx.strokeStyle = 'rgba(78, 247, 180, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.43, 6, 0, Math.PI * 2);
    ctx.moveTo(w * 0.5 - 15, h * 0.43); ctx.lineTo(w * 0.5 - 6, h * 0.43);
    ctx.moveTo(w * 0.5 + 6, h * 0.43);  ctx.lineTo(w * 0.5 + 15, h * 0.43);
    ctx.moveTo(w * 0.5, h * 0.43 - 13); ctx.lineTo(w * 0.5, h * 0.43 - 6);
    ctx.stroke();

    // =========================================================================
    // FLANKING VERTICAL SPEED & ALTITUDE TAPES (crisp, never obstructing aircraft!)
    // =========================================================================
    const stallKt = flight.getStallSpeedKnots(damage);
    const cleanEmptyStall = flight.spec.stallKnotsEmpty * (1 - flight.flaps * 0.14);
    const stallDelta = Math.max(0, Math.round(stallKt - cleanEmptyStall));
    this._drawVerticalSpeedTape(ctx, 252, 168, 36, 250, flight.airspeedKnots, stallKt, flight.spec.cruiseKnots * 0.82);
    this._drawVerticalAltTape(ctx, w - 288, 168, 36, 250, flight.altitudeFeet);

    // =========================================================================
    // LEFT COLUMN: AIRSPEED + SORTIE CHECKLIST + [1]/[2] CALL + 1,440 FLIGHTS BADGE
    // =========================================================================
    this._drawCard(ctx, 14, 42, 228, 68, flight.stalling ? hudRed : hudGreen);
    ctx.fillStyle = '#8cc7e3';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('AIRSPEED', 22, 54);
    ctx.textAlign = 'right';
    ctx.fillStyle = flight.stalling ? hudRed : hudGreen;
    ctx.fillText(flight.stalling ? 'STALL WARN' : 'IN BAND', 234, 54);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(`${Math.round(flight.airspeedKnots)}`, 22, 78);
    ctx.fillStyle = '#9ee8ff';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('KT', 90, 82);
    ctx.fillStyle = stallDelta > 6 ? hudAmber : '#8ab8d0';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText(`STALL ${Math.round(stallKt)} KT (+${stallDelta} BALLAST)`, 22, 99);

    // Sortie Objective Checklist Card
    this._drawCard(ctx, 14, 118, 228, 76, 'rgba(255, 148, 58, 0.65)', 'rgba(8, 16, 26, 0.86)');
    ctx.fillStyle = '#ff9d42';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`SORTIE ${mission.sortie.number} · ${mission.sortie.name.toUpperCase()}`, 22, 131);

    const isStormRescue = mission.sortie.type === 'STORM RESCUE';
    const checks = (!isStormRescue && mission.fires.length > 0)
      ? [
          [true, 'Scoop Mirror Caldera Lake (6.2 T)'],
          [mission.containmentPct >= 85, `Contain Ridge Fire (${mission.containmentPct}% / 85%)`],
          [false, `Land ${mission.targetAirfield.code} · PAPI Graded`],
        ]
      : [
          [true, isStormRescue ? 'Hold 26 KT Crosswind Corridor' : `Pass Gates (${mission.gatesCleared}/${mission.gates.length})`],
          [flight.gearDown, 'Gear Down & Full Flaps Set'],
          [false, `Land ${mission.targetAirfield.code} < 250 FPM`],
        ];
    ctx.font = 'bold 10px monospace';
    for (let i = 0; i < checks.length; i++) {
      const [done, txt] = checks[i];
      ctx.fillStyle = done ? '#4ef7b4' : '#dceef8';
      ctx.fillText(`${done ? '☑' : '☐'} ${txt}`, 22, 149 + i * 16);
    }

    // Live Mid-Sortie [1]/[2] Tactical Decision Card
    if (decisions && decisions.active) {
      const dec = decisions.active;
      const dy = 202;
      this._drawCard(ctx, 14, dy, 228, 146, '#ff9d3b', 'rgba(11, 17, 26, 0.92)');
      ctx.fillStyle = 'rgba(255, 132, 42, 0.25)';
      ctx.fillRect(15, dy + 1, 226, 23);
      ctx.fillStyle = '#ffb547';
      ctx.font = 'bold 10.5px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`YOUR CALL · ${dec.header}`, 22, dy + 12);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${Math.max(1, Math.ceil(dec.timer))}s`, 234, dy + 12);

      ctx.fillStyle = '#cfe5f4';
      ctx.font = '9.5px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(dec.context, 22, dy + 35);

      const drawOpt = (oy, key, opt) => {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.fillRect(21, oy, 214, 42);
        ctx.strokeStyle = opt.color;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(21, oy, 214, 42);
        ctx.fillStyle = opt.color;
        ctx.fillRect(26, oy + 7, 19, 19);
        ctx.fillStyle = '#091119';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(key, 35.5, oy + 16.5);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px monospace';
        ctx.fillText(opt.title, 51, oy + 14);
        ctx.fillStyle = '#b4d6e8';
        ctx.font = '9px monospace';
        ctx.fillText(opt.detail, 51, oy + 31);
      };
      drawOpt(dy + 47, '1', dec.option1);
      drawOpt(dy + 95, '2', dec.option2);
    }

    // Bottom-Left Compact Scale Proof Badge (1,440 FLIGHTS · 6 AIRFRAMES · 6 STRIPS)
    this._drawCard(ctx, 14, 488, 228, 78, 'rgba(255, 196, 72, 0.55)', 'rgba(10, 16, 24, 0.88)');
    ctx.fillStyle = '#c8deed';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('24 SORTIES × 6 AIRFRAMES × 5 LIGHTS × 2', 22, 502);
    ctx.fillStyle = '#ffbe3d';
    ctx.fillRect(22, 512, 114, 19);
    ctx.fillStyle = '#091119';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('= 1,440 FLIGHTS', 79, 522);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#6cf7c5';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText('8 JOB KINDS', 144, 522);
    ctx.fillStyle = '#d8edf9';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('6 STRIPS · 8-PART DAMAGE · 24 REFITS', 22, 543);
    ctx.fillStyle = '#9ac0d8';
    ctx.fillText('36 MEDALS · LIVE [1]/[2] CALLS', 22, 557);

    // =========================================================================
    // RIGHT COLUMN: ALTITUDE + SIDE-PROFILE BALLAST CUTAWAY + 8-PART SCHEMATIC + TOPO CHART
    // =========================================================================
    this._drawCard(ctx, w - 242, 42, 228, 68, hudGreen);
    ctx.fillStyle = '#8cc7e3';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('ALTITUDE', w - 234, 54);
    ctx.textAlign = 'right';
    ctx.fillStyle = flight.vsiFpm < -650 ? hudRed : '#a4e8ff';
    ctx.fillText(`${flight.vsiFpm >= 0 ? '+' : ''}${Math.round(flight.vsiFpm)} FPM`, w - 22, 54);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(`${Math.round(flight.altitudeFeet)}`, w - 234, 78);
    ctx.fillStyle = '#9ee8ff';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('FT', w - 150, 82);
    ctx.fillStyle = '#8ab8d0';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText(`AGL ${Math.round(flight.aglMeters * 3.28)} FT · ${flight.gearDown ? 'GEAR DN' : 'GEAR UP'}`, w - 234, 99);

    // Side-Profile Belly Ballast & CG Cutaway Card
    const waterKg = Math.round(flight.getWaterMassKg());
    const grossT = ((flight.spec.dryMassKg + waterKg + flight.fuelFill * flight.spec.maxFuelKg) / 1000).toFixed(1);
    const dropTargetStall = Math.round(cleanEmptyStall);
    this._drawCard(ctx, w - 242, 118, 228, 128, flight.dropping ? '#ff5738' : '#35bfff', 'rgba(8, 16, 26, 0.88)');
    ctx.fillStyle = flight.dropping ? '#ff734a' : '#65d8ff';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(flight.dropping ? 'BALLAST · DROPPING RETARDANT' : 'LOAD · WATER BALLAST & CG', w - 234, 130);
    drawBallastProfileDiagram(ctx, w - 242, 134, 228, 56, flight.waterFill, flight.dropping);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${waterKg.toLocaleString('en-US')} KG`, w - 234, 206);
    ctx.fillStyle = '#ffbe4d';
    ctx.font = 'bold 10.5px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`GROSS ${grossT} T`, w - 22, 206);

    ctx.fillStyle = '#53f2ba';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`DROP SHEDS STALL ${Math.round(stallKt)} → ${dropTargetStall} KT`, w - 234, 225);
    ctx.fillStyle = '#9ec4dc';
    ctx.font = '9px monospace';
    ctx.fillText(`FUEL ${Math.round(flight.fuelFill * flight.spec.maxFuelKg)} KG · ${Math.round(flight.fuelFill * 34)} MIN RANGE`, w - 234, 238);

    // 8-Part Airframe Damage Schematic Card
    this._drawCard(ctx, w - 242, 254, 228, 120, damage.hull < 0.9 ? hudAmber : hudGreen, 'rgba(8, 16, 26, 0.88)');
    ctx.fillStyle = '#9fd8f0';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('AIRFRAME · 8-PART STATUS', w - 234, 266);
    ctx.textAlign = 'right';
    ctx.fillStyle = damage.hull < 0.85 ? hudAmber : hudGreen;
    ctx.fillText(`${Math.round(damage.hull * 100)}%`, w - 22, 266);
    drawAirframeSchematic(ctx, w - 242, 275, 228, 76, damage.parts);
    ctx.fillStyle = damage.hull < 0.98 ? '#ffbe4d' : '#53f2ba';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(damage.activeFaultNote, w - 128, 364);

    // Rich Color-Zoned Topographic Alpine Caldera Flight Chart!
    drawCalderaTopoChart(ctx, w - 242, 382, 228, 184, flight, mission, AIRFIELDS, LAKE_ZONE, windSample, isNight);

    // =========================================================================
    // FULL-WIDTH BOTTOM BACKLIT 7-GAUGE ANALOG FLIGHT DECK CONSOLE
    // =========================================================================
    const conH = 122;
    const conY = h - conH;

    const conGrad = ctx.createLinearGradient(0, conY, 0, h);
    conGrad.addColorStop(0, '#1d242e');
    conGrad.addColorStop(0.14, '#131922');
    conGrad.addColorStop(1, '#090e14');
    ctx.fillStyle = conGrad;
    ctx.fillRect(0, conY, w, conH);
    ctx.fillStyle = '#9c7b3e';
    ctx.fillRect(0, conY, w, 3);

    // Left Airframe & Wind Placard
    this._drawCard(ctx, 12, conY + 10, 126, 86, 'rgba(186, 146, 74, 0.55)', '#0d141d');
    ctx.fillStyle = '#ffbe55';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(flight.spec.code, 20, conY + 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(flight.spec.name.toUpperCase(), 20, conY + 39);
    ctx.fillStyle = '#4ef7b4';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('● PANEL LIT', 20, conY + 55);
    ctx.fillStyle = '#8cc7e3';
    ctx.fillText(`WIND ${Math.round((windSample ? windSample.speed : 0) * 1.94)} KT`, 20, conY + 71);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`FUEL ${Math.round(flight.fuelFill * 100)}%`, 20, conY + 86);

    // Top Dynamic Glowing Annunciator Row above the 7 Analog Dials
    const partFaults = [
      ['R WING FAULT', damage.parts.rightWing],
      ['L WING FAULT', damage.parts.leftWing],
      ['TAIL FAULT', damage.parts.tail],
      ['FLAP FAULT', damage.parts.flaps],
      ['ENG L FAULT', damage.parts.engL],
      ['ENG R FAULT', damage.parts.engR],
      ['GEAR FAULT', damage.parts.gear],
      ['SCOOP FAULT', damage.parts.scoop],
    ];
    partFaults.sort((a, b) => a[1] - b[1]);
    const worstFault = partFaults[0];
    const hasAirframeFault = worstFault[1] < 0.90;
    const ann = [
      ['STALL', flight.stalling, '#ff4038'],
      ['LOW FUEL', damage.lowFuelWarning, '#ff5938'],
      ['ENG HOT', damage.thermalWarning, '#ff8b2b'],
      ['DROP BAY', flight.dropping, '#ff5233'],
      ['SCOOP RDY', flight.spec.canScoop, '#2ccdff'],
      ['GEAR DN', flight.gearDown, '#39eb9a'],
      ['FLAPS', flight.flaps > 0.5, '#ffb838'],
      [hasAirframeFault ? worstFault[0] : 'AIRFRAME OK', hasAirframeFault, '#ff6838'],
    ];
    const annX0 = 152;
    const annW = 108;
    for (let i = 0; i < ann.length; i++) {
      const [lbl, on, col] = ann[i];
      const ax = annX0 + i * (annW + 6);
      const ay = conY + 8;
      ctx.fillStyle = on ? col : '#121a24';
      ctx.fillRect(ax, ay, annW, 18);
      ctx.strokeStyle = on ? '#ffffff' : '#2a3748';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(ax, ay, annW, 18);
      ctx.fillStyle = on ? '#071018' : '#4a5e73';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(lbl, ax + annW * 0.5, ay + 9);
    }

    // 7 Backlit Analog Flight Instruments
    const warmDials = !isNight;
    const dialY = conY + 67;
    const dialR = 35;
    drawAirspeedGauge(ctx, 198, dialY, dialR, flight.airspeedKnots, stallKt, flight.spec.maxKnots, warmDials);
    drawAttitudeGauge(ctx, 294, dialY, dialR, flight.pitch, flight.roll, warmDials);
    drawAltimeterGauge(ctx, 390, dialY, dialR, flight.altitudeFeet, warmDials);
    drawTurnCoordinatorGauge(ctx, 486, dialY, dialR, flight.roll, flight.slipBall || 0, warmDials);
    drawHeadingGyroGauge(ctx, 582, dialY, dialR, flight.yaw, flight.headingDeg, warmDials);
    drawVsiGauge(ctx, 678, dialY, dialR, flight.vsiFpm, warmDials);
    drawRpmFuelGauge(ctx, 774, dialY, dialR, flight.rpm, damage.engineTemp, warmDials);

    // Right-Side Tactile Throttle / Flaps / Water Quadrant Levers
    const qx = 840;
    this._drawCard(ctx, qx, conY + 30, 212, 70, 'rgba(130, 165, 195, 0.35)', '#0b121b');
    const drawLever = (lx, lbl, val, knobCol, valText) => {
      ctx.fillStyle = '#8eb5cc';
      ctx.font = 'bold 9.5px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(lbl, lx, conY + 41);
      ctx.fillStyle = '#1c2836';
      ctx.fillRect(lx - 4, conY + 49, 8, 36);
      const ky = conY + 83 - clamp(val, 0, 1) * 32;
      ctx.fillStyle = knobCol;
      ctx.fillRect(lx - 13, ky - 5, 26, 10);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(lx - 13, ky - 5, 26, 10);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9.5px monospace';
      ctx.fillText(valText, lx, conY + 93);
    };
    drawLever(qx + 38, 'THROTTLE', flight.throttle, '#e8452c', `${Math.round(flight.throttle * 100)}%`);
    drawLever(qx + 104, 'FLAPS', flight.flaps, '#2aa8f2', flight.flaps > 0.5 ? 'FULL' : 'UP');
    drawLever(qx + 170, 'WATER', flight.waterFill, '#ff9824', `${Math.round(flight.waterFill * 100)}%`);

    // Rightmost FIRE OPS RADIO Box with clean word-wrap
    this._drawCard(ctx, 1062, conY + 8, w - 1074, 92, 'rgba(255, 184, 56, 0.5)', '#0b121b');
    ctx.fillStyle = '#ffbe4d';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('FIRE OPS RADIO', 1072, conY + 22);
    ctx.fillStyle = '#e5f5ff';
    ctx.font = 'bold 9.5px monospace';
    const words = (mission.radioLog || mission.radioText || 'CALDERA AIRSPACE CLEAR').split(' ');
    let line1 = '';
    let line2 = '';
    for (const wd of words) {
      if ((line1 + ' ' + wd).trim().length <= 29) {
        line1 = (line1 + ' ' + wd).trim();
      } else if ((line2 + ' ' + wd).trim().length <= 29) {
        line2 = (line2 + ' ' + wd).trim();
      }
    }
    ctx.fillText(line1, 1072, conY + 39);
    if (line2) ctx.fillText(line2, 1072, conY + 53);
    ctx.fillStyle = '#53f2ba';
    ctx.fillText(`FUEL: ${Math.round(flight.fuelFill * flight.spec.maxFuelKg)} KG`, 1072, conY + 72);
    ctx.fillStyle = '#99c4de';
    ctx.fillText(`CONT: ${mission.containmentPct}% · GATES ${mission.gatesCleared}/${mission.gates.length}`, 1072, conY + 88);

    // Bottom Scale & Controls Footer Strip
    ctx.fillStyle = '#060a10';
    ctx.fillRect(0, h - 18, w, 18);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      '1,440 FLIGHTS (24 SORTIES × 6 AIRFRAMES × 5 LIGHTS × 2 WINDS) · 6 STRIPS · 8-PART DAMAGE · 24 REFITS · 36 MEDALS  |  W/S PITCH · A/D ROLL · SPACE DROP · 1/2 CALL · C COCKPIT',
      w * 0.5,
      h - 9
    );

    ctx.restore();
  }
}
