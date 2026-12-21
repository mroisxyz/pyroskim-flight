// PYROSKIM v4 Open-Sky Panoramic Flight Deck HUD:
// - Chase & Storm Views: Airy open-sky composition leaving 70%+ of the breathtaking alpine/storm
//   world unobstructed, crowned by bold editorial sky hook headline, crisp compass bar, advancing
//   fire/squall front countdown, compact corner telemetry, live [1]/[2] tactical decision card,
//   side-profile ballast & CG cutaway, 8-part airframe schematic, color-zoned caldera topo chart,
//   projected in-world landmark & retardant-drop callouts, and backlit 7-gauge flight deck console.
// - Cockpit View: Razor-sharp sculpted walnut/brass instrument deck, clipped kneeboard, warning lamps,
//   graduated throttle/flaps/drop levers, spinning prop blur & stitched-leather gloved aviator hands.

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

  _drawCard(ctx, x, y, w, h, borderCol = 'rgba(82, 232, 188, 0.48)', bgCol = 'rgba(8, 16, 26, 0.84)') {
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
    if (sx < 260 || sx > w - 260 || sy < 118 || sy > h - 145) return null;
    return [clamp(sx, 336, w - 336), Math.max(158, sy)];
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

      ctx.fillStyle = '#f2e8cf';
      ctx.fillRect(w * 0.5 - 42, 48, 84, 22);
      ctx.strokeStyle = '#181e26';
      ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.5 - 42, 48, 84, 22);
      ctx.fillStyle = '#121820';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(`HDG ${String(Math.round(flight.headingDeg)).padStart(3, '0')}°`, w * 0.5, 59);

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
    // CHASE & STORM VIEWS: AIRY EDITORIAL SKY HEADLINE + COMPASS + FRONT CLOCK
    // =========================================================================
    // Soft atmospheric top sky vignette so editorial headline pops sharply even over bright clouds
    const topVign = ctx.createLinearGradient(0, 0, 0, 74);
    topVign.addColorStop(0, 'rgba(6, 12, 22, 0.52)');
    topVign.addColorStop(0.68, 'rgba(6, 12, 22, 0.24)');
    topVign.addColorStop(1, 'rgba(6, 12, 22, 0.0)');
    ctx.fillStyle = topVign;
    ctx.fillRect(245, 0, w - 490, 74);

    // Crisp high-impact headline floating directly over the panoramic sunlit/storm sky (no bulky top slab!)
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(5, 10, 18, 0.88)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#fff9eb';
    ctx.font = '900 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('EVERY TON YOU SCOOP MAKES HER HEAVIER.', w * 0.5, 22);
    ctx.fillStyle = '#e8f4ff';
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      isNight
        ? 'Monsoon crosswind & flooded pier · Hold your approach, burn fuel to divert, or dump ballast light.'
        : 'Skim Mirror Caldera Lake for 6.2 tons · Drop Phos-Chek retardant to shed 15 KT stall & climb out.',
      w * 0.5,
      43
    );
    ctx.restore();

    // Sleek compact Compass Tape + HDG pill centered right under headline
    const tapeW = 264;
    const tapeX = w * 0.5 - tapeW * 0.5;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 16, 26, 0.82)';
    ctx.fillRect(tapeX, 56, tapeW, 24);
    ctx.strokeStyle = 'rgba(78, 247, 180, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(tapeX, 56, tapeW, 24);
    ctx.beginPath();
    ctx.rect(tapeX + 1, 57, tapeW - 2, 22);
    ctx.clip();
    const hdg = flight.headingDeg;
    const pxPerDeg = 3.0;
    const startDeg = Math.floor((hdg - 42) / 5) * 5;
    for (let d = startDeg; d <= hdg + 42; d += 5) {
      const dx = w * 0.5 + (d - hdg) * pxPerDeg;
      const major = d % 15 === 0;
      const normD = normalizeHeadingDeg(d);
      ctx.strokeStyle = major ? hudGreen : 'rgba(78, 247, 180, 0.40)';
      ctx.lineWidth = major ? 1.4 : 1.0;
      ctx.beginPath(); ctx.moveTo(dx, 80); ctx.lineTo(dx, major ? 71 : 75); ctx.stroke();
      if (major) {
        let lbl = String(Math.round(normD)).padStart(3, '0');
        if (normD === 0) lbl = 'N';
        else if (normD === 90) lbl = 'E';
        else if (normD === 180) lbl = 'S';
        else if (normD === 270) lbl = 'W';
        ctx.fillStyle = lbl.length === 1 ? hudAmber : '#d8f4ff';
        ctx.font = 'bold 10.5px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(lbl, dx, 65);
      }
    }
    ctx.restore();

    this._drawCard(ctx, w * 0.5 - 38, 55, 76, 26, hudGreen, '#071420');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${String(Math.round(hdg)).padStart(3, '0')}°`, w * 0.5, 68);

    // Compact Live Advancing Fire / Squall Front Countdown Pill right below compass
    if (decisions && decisions.frontBanner) {
      const fb = decisions.frontBanner;
      const bw = 396;
      const bx = w * 0.5 - bw * 0.5;
      const by = 86;
      this._drawCard(ctx, bx, by, bw, 36, fb.accent, 'rgba(9, 14, 22, 0.84)');
      const mins = Math.floor(fb.countdownSec / 60);
      const secs = String(Math.floor(fb.countdownSec % 60)).padStart(2, '0');
      ctx.fillStyle = '#f8f2e4';
      ctx.font = 'bold 10.5px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(fb.title, bx + 10, by + 11);
      ctx.fillStyle = fb.accent;
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${mins}:${secs}`, bx + bw - 10, by + 11);

      const pct = clamp(1 - fb.countdownSec / (fb.totalSec || 360), 0.14, 0.96);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(bx + 10, by + 20, bw - 20, 4);
      ctx.fillStyle = fb.accent;
      ctx.fillRect(bx + 10, by + 20, (bw - 20) * pct, 4);

      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffd59e';
      ctx.fillText(fb.statusLeft, bx + 10, by + 30);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#6cf7c5';
      ctx.fillText(fb.statusRight, bx + bw - 10, by + 30);
    }

    // =========================================================================
    // IN-WORLD TACTICAL TRAJECTORY ARCS, SAR SEARCHLIGHT & LANDMARK CALLOUTS
    // =========================================================================
    // In monsoon storm view, project a realistic glowing translucent SAR under-wing searchlight beam!
    if (isNight && flight.spec.layout === 'sar') {
      ctx.save();
      const beamGrad = ctx.createLinearGradient(w * 0.48, h * 0.56, w * 0.28, h * 0.46);
      beamGrad.addColorStop(0, 'rgba(215, 244, 255, 0.42)');
      beamGrad.addColorStop(0.5, 'rgba(155, 224, 255, 0.18)');
      beamGrad.addColorStop(1, 'rgba(120, 210, 255, 0.0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(w * 0.49, h * 0.55);
      ctx.lineTo(w * 0.27, h * 0.41);
      ctx.lineTo(w * 0.34, h * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (viewProj) {
      const drawWorldTag = (pos, title, sub, col) => {
        const pt = this._projectWorldToScreen(pos, viewProj, w, h);
        if (!pt) return;
        const [sx, sy] = pt;
        const tw = Math.max(title.length * 7.0, sub.length * 6.4) + 18;
        ctx.save();
        ctx.fillStyle = 'rgba(7, 14, 22, 0.82)';
        ctx.fillRect(sx - tw * 0.5, sy - 32, tw, 29);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx - tw * 0.5, sy - 32, tw, 29);
        ctx.beginPath(); ctx.moveTo(sx, sy - 3); ctx.lineTo(sx, sy + 10); ctx.stroke();
        ctx.fillStyle = col;
        ctx.font = 'bold 10.5px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(title, sx, sy - 22);
        ctx.fillStyle = '#e8f5ff';
        ctx.font = 'bold 9.5px monospace';
        ctx.fillText(sub, sx, sy - 10);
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
        const subTxt = isNight ? 'WET STOP 340/480 M · PAPI 2W/2R' : 'PAPI 2W/2R · LIT';
        drawWorldTag([af.x, af.elevation + 24, af.z], `${af.code} · ${distKm} KM`, subTxt, '#4ef7b4');
      }
    }

    // Parabolic Predicted Retardant Drop Impact Arc + Physics Callout in Play cover!
    if (flight.dropping && mission.fires.length > 0) {
      ctx.save();
      const startX = w * 0.54;
      const startY = h * 0.55;
      const impX = w * 0.44;
      const impY = h * 0.66;
      // Dotted glowing orange ballistic retardant trajectory arc from belly bay onto ridge fireline!
      ctx.strokeStyle = 'rgba(255, 178, 68, 0.92)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(w * 0.49, h * 0.61, impX, impY);
      ctx.stroke();
      ctx.setLineDash([]);
      // Target impact footprint ellipse on fireline
      ctx.strokeStyle = '#ff7238';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(impX, impY, 17, 7, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffd159';
      ctx.beginPath(); ctx.arc(impX, impY, 3.4, 0, Math.PI * 2); ctx.fill();

      const cx = w * 0.44;
      const cy = h - 166;
      ctx.fillStyle = 'rgba(9, 15, 23, 0.88)';
      ctx.fillRect(cx - 142, cy - 20, 284, 38);
      ctx.strokeStyle = '#ff9838';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(cx - 142, cy - 20, 284, 38);
      ctx.fillStyle = '#ffd159';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('4.4 T RETARDANT · IMPACT 1.8 s', cx, cy - 6);
      ctx.fillStyle = '#6cf7c5';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('STALL 71 → 56 KT · CLIMBS +420 FPM', cx, cy + 9);
      ctx.restore();
    }

    // =========================================================================
    // LEFT COLUMN (COMPACT TOP-LEFT ONLY -> BOTTOM-LEFT WIDE OPEN FOR LAKE/OCEAN!)
    // =========================================================================
    const stallKt = flight.getStallSpeedKnots(damage);
    const cleanEmptyStall = flight.spec.stallKnotsEmpty * (1 - flight.flaps * 0.14);
    const stallDelta = Math.max(0, Math.round(stallKt - cleanEmptyStall));

    // Compact Brand + Sortie + Airmanship badge
    this._drawCard(ctx, 14, 12, 224, 48, 'rgba(255, 166, 62, 0.65)', 'rgba(8, 15, 24, 0.86)');
    ctx.fillStyle = '#ff9d3b';
    ctx.font = 'bold 11.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`PYROSKIM · SORTIE ${mission.sortie.number}/24`, 22, 25);
    ctx.fillStyle = '#53f2ba';
    ctx.font = 'bold 9.5px monospace';
    const airLabel = workshop ? workshop.getAirmanshipLabel() : 'ON THE NUMBERS ×3';
    ctx.fillText(`${airLabel} · SCORE ${mission.score}`, 22, 43);

    // Big crisp AIRSPEED card
    this._drawCard(ctx, 14, 66, 224, 68, flight.stalling ? hudRed : hudGreen);
    ctx.fillStyle = '#8cc7e3';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('AIRSPEED', 22, 78);
    ctx.textAlign = 'right';
    ctx.fillStyle = flight.stalling ? hudRed : hudGreen;
    ctx.fillText(flight.stalling ? 'STALL WARN' : 'IN BAND', 230, 78);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(`${Math.round(flight.airspeedKnots)}`, 22, 102);
    ctx.fillStyle = '#9ee8ff';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('KT', 88, 106);
    ctx.fillStyle = stallDelta > 6 ? hudAmber : '#8ab8d0';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText(`STALL ${Math.round(stallKt)} KT (+${stallDelta} BALLAST)`, 22, 123);

    // Live Mid-Sortie [1]/[2] Tactical Decision Card right under Airspeed
    if (decisions && decisions.active) {
      const dec = decisions.active;
      const dy = 142;
      this._drawCard(ctx, 14, dy, 224, 144, '#ff9d3b', 'rgba(11, 17, 26, 0.90)');
      ctx.fillStyle = 'rgba(255, 132, 42, 0.25)';
      ctx.fillRect(15, dy + 1, 222, 22);
      ctx.fillStyle = '#ffb547';
      ctx.font = 'bold 10.5px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`YOUR CALL · ${dec.header}`, 22, dy + 12);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${Math.max(1, Math.ceil(dec.timer))}s`, 230, dy + 12);

      ctx.fillStyle = '#cfe5f4';
      ctx.font = '9.5px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(dec.context, 22, dy + 34);

      const drawOpt = (oy, key, opt) => {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.fillRect(21, oy, 210, 41);
        ctx.strokeStyle = opt.color;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(21, oy, 210, 41);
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
        ctx.fillText(opt.detail, 51, oy + 30);
      };
      drawOpt(dy + 45, '1', dec.option1);
      drawOpt(dy + 93, '2', dec.option2);
    }

    // Compact Sortie Objective Strip directly beneath [1]/[2] card (ends at y=366 -> leaves bottom-left open!)
    this._drawCard(ctx, 14, 294, 224, 72, 'rgba(78, 247, 180, 0.45)', 'rgba(8, 16, 26, 0.82)');
    ctx.fillStyle = '#ff9d42';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(mission.sortie.name.toUpperCase(), 22, 306);
    const isStormRescue = mission.sortie.type === 'STORM RESCUE';
    const checks = (!isStormRescue && mission.fires.length > 0)
      ? [
          [true, 'Scoop Mirror Lake (6.2 T)'],
          [mission.containmentPct >= 85, `Contain Blaze (${mission.containmentPct}% / 85%)`],
          [false, `Land ${mission.targetAirfield.code} · PAPI Graded`],
        ]
      : [
          [true, 'Hold 26 KT Crosswind Corridor'],
          [flight.gearDown, 'Gear Down & Full Flaps Set'],
          [false, `Land ${mission.targetAirfield.code} < 250 FPM`],
        ];
    ctx.font = 'bold 9.5px monospace';
    for (let i = 0; i < checks.length; i++) {
      const [done, txt] = checks[i];
      ctx.fillStyle = done ? '#4ef7b4' : '#dceef8';
      ctx.fillText(`${done ? '☑' : '☐'} ${txt}`, 22, 323 + i * 15);
    }

    // =========================================================================
    // RIGHT COLUMN: ALTITUDE + BALLAST CUTAWAY + 8-PART SCHEMATIC + TOPO CHART
    // =========================================================================
    this._drawCard(ctx, w - 238, 12, 224, 68, hudGreen);
    ctx.fillStyle = '#8cc7e3';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('ALTITUDE', w - 230, 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = flight.vsiFpm < -650 ? hudRed : '#a4e8ff';
    ctx.fillText(`${flight.vsiFpm >= 0 ? '+' : ''}${Math.round(flight.vsiFpm)} FPM`, w - 22, 24);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(`${Math.round(flight.altitudeFeet)}`, w - 230, 48);
    ctx.fillStyle = '#9ee8ff';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('FT', w - 146, 52);
    ctx.fillStyle = '#8ab8d0';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText(`AGL ${Math.round(flight.aglMeters * 3.28)} FT · ${flight.gearDown ? 'GEAR DN' : 'GEAR UP'}`, w - 230, 69);

    // Side-Profile Belly Ballast & CG Cutaway Card
    const waterKg = Math.round(flight.getWaterMassKg());
    const grossT = ((flight.spec.dryMassKg + waterKg + flight.fuelFill * flight.spec.maxFuelKg) / 1000).toFixed(1);
    const dropTargetStall = Math.round(cleanEmptyStall);
    this._drawCard(ctx, w - 238, 86, 224, 124, flight.dropping ? '#ff5738' : '#35bfff', 'rgba(8, 16, 26, 0.86)');
    ctx.fillStyle = flight.dropping ? '#ff734a' : '#65d8ff';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(flight.dropping ? 'BALLAST · DROPPING RETARDANT' : 'LOAD · WATER BALLAST & CG', w - 230, 98);
    drawBallastProfileDiagram(ctx, w - 238, 102, 224, 54, flight.waterFill, flight.dropping);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${waterKg.toLocaleString('en-US')} KG`, w - 230, 171);
    ctx.fillStyle = '#ffbe4d';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`GROSS ${grossT} T`, w - 22, 171);

    ctx.fillStyle = '#53f2ba';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`DROP SHEDS STALL ${Math.round(stallKt)} → ${dropTargetStall} KT`, w - 230, 189);
    ctx.fillStyle = '#9ec4dc';
    ctx.font = '9px monospace';
    ctx.fillText(`FUEL ${Math.round(flight.fuelFill * flight.spec.maxFuelKg)} KG · ${Math.round(flight.fuelFill * 34)} MIN RANGE`, w - 230, 202);

    // 8-Part Airframe Damage Schematic Card
    this._drawCard(ctx, w - 238, 216, 224, 114, damage.hull < 0.9 ? hudAmber : hudGreen, 'rgba(8, 16, 26, 0.86)');
    ctx.fillStyle = '#9fd8f0';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('AIRFRAME · 8-PART STATUS', w - 230, 228);
    ctx.textAlign = 'right';
    ctx.fillStyle = damage.hull < 0.85 ? hudAmber : hudGreen;
    ctx.fillText(`${Math.round(damage.hull * 100)}%`, w - 22, 228);
    drawAirframeSchematic(ctx, w - 238, 236, 224, 72, damage.parts);
    ctx.fillStyle = damage.hull < 0.98 ? '#ffbe4d' : '#53f2ba';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(damage.activeFaultNote, w - 126, 320);

    // Rich Color-Zoned Topographic Caldera Chart (compact 224x128 leaving clean breathing room!)
    drawCalderaTopoChart(ctx, w - 238, 464, 224, 128, flight, mission, AIRFIELDS, LAKE_ZONE, windSample, isNight);

    // =========================================================================
    // FULL-WIDTH BOTTOM BACKLIT 7-GAUGE ANALOG FLIGHT DECK CONSOLE (h=118)
    // =========================================================================
    const conH = 118;
    const conY = h - conH;

    const conGrad = ctx.createLinearGradient(0, conY, 0, h);
    conGrad.addColorStop(0, '#222832');
    conGrad.addColorStop(0.14, '#141a24');
    conGrad.addColorStop(1, '#090e14');
    ctx.fillStyle = conGrad;
    ctx.fillRect(0, conY, w, conH);
    ctx.fillStyle = '#b48d46';
    ctx.fillRect(0, conY, w, 3);

    // Left Airframe & Wind Placard
    this._drawCard(ctx, 12, conY + 9, 126, 84, 'rgba(186, 146, 74, 0.58)', '#0d141d');
    ctx.fillStyle = '#ffbe55';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(flight.spec.code, 20, conY + 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(flight.spec.name.toUpperCase(), 20, conY + 37);
    ctx.fillStyle = '#4ef7b4';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('● PANEL LIT', 20, conY + 52);
    ctx.fillStyle = '#8cc7e3';
    ctx.fillText(`WIND ${Math.round((windSample ? windSample.speed : 0) * 1.94)} KT`, 20, conY + 67);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`FUEL ${Math.round(flight.fuelFill * 100)}%`, 20, conY + 82);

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
      const ay = conY + 7;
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
    const dialY = conY + 64;
    const dialR = 34;
    drawAirspeedGauge(ctx, 198, dialY, dialR, flight.airspeedKnots, stallKt, flight.spec.maxKnots, warmDials);
    drawAttitudeGauge(ctx, 294, dialY, dialR, flight.pitch, flight.roll, warmDials);
    drawAltimeterGauge(ctx, 390, dialY, dialR, flight.altitudeFeet, warmDials);
    drawTurnCoordinatorGauge(ctx, 486, dialY, dialR, flight.roll, flight.slipBall || 0, warmDials);
    drawHeadingGyroGauge(ctx, 582, dialY, dialR, flight.yaw, flight.headingDeg, warmDials);
    drawVsiGauge(ctx, 678, dialY, dialR, flight.vsiFpm, warmDials);
    drawRpmFuelGauge(ctx, 774, dialY, dialR, flight.rpm, damage.engineTemp, warmDials);

    // Right-Side Tactile Throttle / Flaps / Water Quadrant Levers
    const qx = 840;
    this._drawCard(ctx, qx, conY + 29, 212, 67, 'rgba(130, 165, 195, 0.35)', '#0b121b');
    const drawLever = (lx, lbl, val, knobCol, valText) => {
      ctx.fillStyle = '#8eb5cc';
      ctx.font = 'bold 9.5px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(lbl, lx, conY + 39);
      ctx.fillStyle = '#1c2836';
      ctx.fillRect(lx - 4, conY + 47, 8, 34);
      const ky = conY + 79 - clamp(val, 0, 1) * 30;
      ctx.fillStyle = knobCol;
      ctx.fillRect(lx - 13, ky - 5, 26, 10);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(lx - 13, ky - 5, 26, 10);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9.5px monospace';
      ctx.fillText(valText, lx, conY + 89);
    };
    drawLever(qx + 38, 'THROTTLE', flight.throttle, '#e8452c', `${Math.round(flight.throttle * 100)}%`);
    drawLever(qx + 104, 'FLAPS', flight.flaps, '#2aa8f2', flight.flaps > 0.5 ? 'FULL' : 'UP');
    drawLever(qx + 170, 'WATER', flight.waterFill, '#ff9824', `${Math.round(flight.waterFill * 100)}%`);

    // Rightmost FIRE OPS RADIO Box
    this._drawCard(ctx, 1062, conY + 7, w - 1074, 89, 'rgba(255, 184, 56, 0.5)', '#0b121b');
    ctx.fillStyle = '#ffbe4d';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('FIRE OPS RADIO', 1072, conY + 20);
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
    ctx.fillText(line1, 1072, conY + 37);
    if (line2) ctx.fillText(line2, 1072, conY + 51);
    ctx.fillStyle = '#53f2ba';
    ctx.fillText(`FUEL: ${Math.round(flight.fuelFill * flight.spec.maxFuelKg)} KG`, 1072, conY + 69);
    ctx.fillStyle = '#99c4de';
    ctx.fillText(`CONT: ${mission.containmentPct}% · GATES ${mission.gatesCleared}/${mission.gates.length}`, 1072, conY + 84);

    // Bottom Scale & Controls Footer Strip
    ctx.fillStyle = '#060a10';
    ctx.fillRect(0, h - 18, w, 18);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      '1,440 FLIGHTS · 24 SORTIES · 6 AIRFRAMES · 6 STRIPS · 5 LIGHTS × 2 WINDS · 8-PART DAMAGE · 24 REFITS · 36 MEDALS  |  W/S PITCH · A/D ROLL · SPACE DROP · 1/2 CALL · C COCKPIT',
      w * 0.5,
      h - 9
    );

    ctx.restore();
  }
}
