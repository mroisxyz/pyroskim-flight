// PYROSKIM v2 Aviation HUD & Full-Width Backlit Flight Deck Console:
// High-contrast ALT / SPD / HDG callouts, live mid-sortie [1]/[2] tactical decisions,
// dynamic water ballast & stall shift readout, 6-part airframe schematic, projected 3D landmark
// callouts, and tactile backlit 7-gauge bottom flight deck console + throttle/flap levers.

import { clamp, normalizeHeadingDeg, RAD2DEG } from './math.js';
import { AIRFIELDS, LAKE_ZONE } from './terrain.js';
import {
  drawAirframeSchematic,
  drawAirspeedGauge,
  drawAltimeterGauge,
  drawAttitudeGauge,
  drawHeadingGyroGauge,
  drawRpmFuelGauge,
  drawTurnCoordinatorGauge,
  drawVsiGauge,
} from './instruments.js';

export class FlightHud {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  resize(w, h) {
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  clear() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  _projectWorldToScreen(worldPos, viewProj, w, h) {
    if (!viewProj) return null;
    const x = worldPos[0], y = worldPos[1], z = worldPos[2];
    const cx = viewProj[0] * x + viewProj[4] * y + viewProj[8] * z + viewProj[12];
    const cy = viewProj[1] * x + viewProj[5] * y + viewProj[9] * z + viewProj[13];
    const cw = viewProj[3] * x + viewProj[7] * y + viewProj[11] * z + viewProj[15];
    if (cw <= 1.0) return null;
    const sx = (cx / cw * 0.5 + 0.5) * w;
    const sy = (0.5 - cy / cw * 0.5) * h;
    if (sx < 290 || sx > w - 275 || sy < 74 || sy > h - 155) return null;
    return [sx, sy];
  }

  _drawCard(ctx, x, y, w, h, borderCol = 'rgba(92, 188, 228, 0.55)', bg = 'rgba(8, 15, 24, 0.82)') {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x, y, w, h);
  }

  render(flight, mission, damage, windSample, weatherSystem, cameraMode, extras = {}) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (cameraMode === 'hangar') return;

    const isCockpit = cameraMode === 'cockpit';
    const isNight = weatherSystem.preset.nightFactor > 0.6;
    const decisions = extras.decisions || null;
    const workshop = extras.workshop || null;
    const viewProj = extras.viewProj || null;

    const hudGreen = '#4ef7b4';
    const hudCyan = '#4ee2ff';
    const hudAmber = '#ffb838';
    const hudRed = '#ff5147';
    const stallKt = flight.getStallSpeedKnots(damage);

    ctx.save();
    ctx.textBaseline = 'middle';

    // =========================================================================
    // 1. TOP BRAND / HOOK HEADER + COMPASS HEADING TAPE
    // =========================================================================
    ctx.fillStyle = 'rgba(7, 13, 21, 0.84)';
    ctx.fillRect(0, 0, w, 34);
    ctx.strokeStyle = 'rgba(255, 168, 66, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(0, 34); ctx.lineTo(w, 34); ctx.stroke();

    ctx.fillStyle = '#ffb247';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('PYROSKIM', 16, 17);
    ctx.fillStyle = '#d5eaf8';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('EVERY TON YOU SCOOP MAKES HER HEAVIER · DROP LIGHTENS STALL', 102, 17);

    // Center Compass Tape overlapping top bar cleanly
    const hdgW = 280;
    const hdgX = (w - hdgW) * 0.5;
    this._drawCard(ctx, hdgX, 4, hdgW, 28, 'rgba(78, 226, 255, 0.65)', 'rgba(6, 14, 22, 0.94)');
    const hdg = flight.headingDeg;
    const pxPerDeg = 2.8;
    ctx.save();
    ctx.beginPath(); ctx.rect(hdgX + 2, 4, hdgW - 4, 28); ctx.clip();
    const startDeg = Math.floor((hdg - 48) / 5) * 5;
    for (let d = startDeg; d <= hdg + 48; d += 5) {
      const dx = w * 0.5 + (d - hdg) * pxPerDeg;
      const major = d % 15 === 0;
      const normD = normalizeHeadingDeg(d);
      ctx.strokeStyle = major ? hudGreen : 'rgba(78, 247, 180, 0.4)';
      ctx.lineWidth = major ? 1.6 : 1.0;
      ctx.beginPath(); ctx.moveTo(dx, 32); ctx.lineTo(dx, major ? 22 : 26); ctx.stroke();
      if (major) {
        let lbl = String(Math.round(normD)).padStart(3, '0');
        if (normD === 0) lbl = 'N';
        else if (normD === 90) lbl = 'E';
        else if (normD === 180) lbl = 'S';
        else if (normD === 270) lbl = 'W';
        ctx.fillStyle = lbl.length === 1 ? hudAmber : '#d6f4ff';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(lbl, dx, 13);
      }
    }
    ctx.restore();

    // Center HDG crisp readout badge
    this._drawCard(ctx, w * 0.5 - 40, 32, 80, 22, hudGreen, '#071420');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`HDG ${String(Math.round(hdg)).padStart(3, '0')}°`, w * 0.5, 43);

    // Top-right airmanship & score
    ctx.textAlign = 'right';
    ctx.fillStyle = '#53f2ba';
    ctx.font = 'bold 11px monospace';
    const airLabel = workshop ? workshop.getAirmanshipLabel() : 'ON THE NUMBERS ×3';
    ctx.fillText(`${airLabel}  ·  SORTIE ${mission.sortie.number}/24  ·  SCORE ${mission.score}`, w - 16, 17);

    // =========================================================================
    // 2. IN-WORLD PROJECTED LANDMARK TAGS (Chase & Storm views)
    // =========================================================================
    if (!isCockpit && viewProj) {
      const drawWorldTag = (pos, title, sub, col) => {
        const pt = this._projectWorldToScreen(pos, viewProj, w, h);
        if (!pt) return;
        const [sx, sy] = pt;
        const tw = Math.max(title.length * 7.2, sub.length * 6.5) + 18;
        ctx.save();
        ctx.fillStyle = 'rgba(7, 14, 22, 0.80)';
        ctx.fillRect(sx - tw * 0.5, sy - 34, tw, 30);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.4;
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
      if (mission.fires.length > 0) {
        drawWorldTag([LAKE_ZONE.cx + 105, 8, LAKE_ZONE.cz + 105], 'MIRROR LAKE', 'SCOOP ZONE · 6.2T', '#46d8ff');
      }
    }

    // =========================================================================
    // 3. LEFT COLUMN: HUGE SPEED CARD + SORTIE CHECKLIST + TACTICAL [1]/[2] DECISION
    // =========================================================================
    // Big Speed Card
    this._drawCard(ctx, 16, 44, 152, 68, flight.stalling ? hudRed : hudGreen, 'rgba(8, 16, 26, 0.86)');
    ctx.fillStyle = '#7ecae6';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('AIRSPEED', 26, 56);
    ctx.fillStyle = flight.stalling ? hudRed : '#4ef7b4';
    ctx.textAlign = 'right';
    ctx.fillText(flight.stalling ? 'STALL!' : 'IN BAND', 158, 56);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(flight.airspeedKnots)}`, 24, 82);
    ctx.fillStyle = '#9ac6df';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('KT', 96, 87);

    const cleanEmptyStall = flight.spec.stallKnotsEmpty * (1 - flight.flaps * 0.14);
    const stallDelta = Math.max(0, Math.round(stallKt - cleanEmptyStall));
    ctx.fillStyle = stallDelta > 6 ? hudAmber : '#8ab8d0';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(`STALL ${Math.round(stallKt)} KT (+${stallDelta} BALLAST)`, 24, 103);

    if (!isCockpit) {
      // Sortie Objective Checklist Card
      this._drawCard(ctx, 16, 120, 240, 78, 'rgba(255, 148, 58, 0.65)', 'rgba(8, 16, 26, 0.84)');
      ctx.fillStyle = '#ff9d42';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`SORTIE ${mission.sortie.number} · ${mission.sortie.name.toUpperCase()}`, 25, 134);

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
      ctx.font = 'bold 10.5px monospace';
      for (let i = 0; i < checks.length; i++) {
        const [done, txt] = checks[i];
        ctx.fillStyle = done ? '#4ef7b4' : '#dceef8';
        ctx.fillText(`${done ? '☑' : '☐'} ${txt}`, 25, 154 + i * 16);
      }

      // LIVE MID-SORTIE TACTICAL DECISION CARD ([1] vs [2])!
      if (decisions && decisions.active) {
        const dec = decisions.active;
        const dy = 208;
        this._drawCard(ctx, 16, dy, 240, 148, '#ff9d3b', 'rgba(11, 17, 26, 0.92)');
        ctx.fillStyle = 'rgba(255, 132, 42, 0.25)';
        ctx.fillRect(17, dy + 1, 238, 24);
        ctx.fillStyle = '#ffb547';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`YOUR CALL · ${dec.header}`, 24, dy + 13);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(`${Math.max(1, Math.ceil(dec.timer))}s`, 248, dy + 13);

        ctx.fillStyle = '#cfe5f4';
        ctx.font = '10px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(dec.context, 24, dy + 37);

        const drawOpt = (oy, num, opt) => {
          ctx.fillStyle = 'rgba(20, 34, 50, 0.88)';
          ctx.fillRect(24, oy, 224, 44);
          ctx.strokeStyle = opt.color;
          ctx.lineWidth = 1.4;
          ctx.strokeRect(24, oy, 224, 44);
          ctx.fillStyle = opt.color;
          ctx.fillRect(29, oy + 7, 20, 20);
          ctx.fillStyle = '#071018';
          ctx.font = 'bold 13px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(num, 39, oy + 17);

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 11px monospace';
          ctx.textAlign = 'left';
          ctx.fillText(opt.title, 56, oy + 15);
          ctx.fillStyle = '#a8cce0';
          ctx.font = '10px monospace';
          ctx.fillText(opt.detail, 56, oy + 32);
        };

        drawOpt(dy + 48, '1', dec.option1);
        drawOpt(dy + 98, '2', dec.option2);
      }
    }

    // =========================================================================
    // 4. RIGHT COLUMN: HUGE ALTITUDE CARD + BALLAST WEIGHT SHIFT + 6-PART AIRFRAME + RADAR
    // =========================================================================
    this._drawCard(ctx, w - 168, 44, 152, 68, hudGreen, 'rgba(8, 16, 26, 0.86)');
    ctx.fillStyle = '#7ecae6';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('ALTITUDE', w - 158, 56);
    ctx.textAlign = 'right';
    ctx.fillStyle = flight.vsiFpm < -500 ? hudRed : hudCyan;
    ctx.fillText(`${flight.vsiFpm >= 0 ? '+' : ''}${Math.round(flight.vsiFpm)} FPM`, w - 26, 56);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(flight.altitudeFeet)}`, w - 160, 82);
    ctx.fillStyle = '#9ac6df';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('FT', w - 62, 87);

    ctx.fillStyle = '#8ab8d0';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(`AGL ${Math.round(flight.aglMeters * 3.28)} FT · ${flight.gearDown ? 'GEAR DN' : 'GEAR UP'}`, w - 160, 103);

    if (!isCockpit) {
      // Dynamic Water Ballast Weight & Stall Shift Card
      const bw = 224;
      const bx = w - bw - 16;
      this._drawCard(ctx, bx, 120, bw, 76, flight.dropping ? '#ff5938' : '#35ccff', 'rgba(8, 16, 26, 0.86)');
      ctx.fillStyle = flight.dropping ? '#ff7c52' : '#4be3ff';
      ctx.font = 'bold 10.5px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(flight.dropping ? 'BALLAST · DROPPING RETARDANT' : 'WATER BALLAST · MASS & STALL', bx + 10, 133);

      const waterKg = Math.round(flight.getWaterMassKg());
      const grossT = (flight.getTotalMassKg() / 1000).toFixed(1);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(`${waterKg.toLocaleString('en-US')} KG`, bx + 10, 152);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`GROSS ${grossT} T`, bx + bw - 10, 152);

      // Tank fill bar
      ctx.fillStyle = '#132232';
      ctx.fillRect(bx + 10, 162, bw - 20, 11);
      ctx.fillStyle = flight.dropping ? '#ff5233' : '#29c8ff';
      ctx.fillRect(bx + 11, 163, Math.max(0, (bw - 22) * flight.waterFill), 9);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#9fd4eb';
      ctx.font = 'bold 9.5px monospace';
      ctx.fillText(`DROP LIGHTENS -> STALL ${Math.round(stallKt)} → ${Math.round(cleanEmptyStall)} KT`, bx + 10, 185);

      // 6-Part Per-Component Airframe Damage Schematic Card
      this._drawCard(ctx, bx, 204, bw, 122, damage.hull < 0.9 ? '#ff9638' : 'rgba(78, 247, 180, 0.55)', 'rgba(8, 16, 26, 0.86)');
      ctx.fillStyle = '#ffb547';
      ctx.font = 'bold 10.5px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('AIRFRAME · 6-PART STATUS', bx + 10, 217);
      ctx.textAlign = 'right';
      ctx.fillStyle = damage.hull < 0.85 ? '#ff9638' : '#4ef7b4';
      ctx.fillText(`${Math.round(damage.hull * 100)}%`, bx + bw - 10, 217);

      drawAirframeSchematic(ctx, bx + 4, 226, bw - 8, 72, damage.parts);

      ctx.fillStyle = damage.hull < 0.92 ? '#ff8b42' : '#7ae8bc';
      ctx.font = 'bold 9.5px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(damage.activeFaultNote.slice(0, 33), bx + bw * 0.5, 315);

      // Tactical Valley Mini-Map Radar Card
      const rSize = 102;
      const rx = w - rSize - 16;
      const ry = 334;
      this._drawCard(ctx, rx, ry, rSize, rSize, 'rgba(75, 227, 255, 0.55)', 'rgba(6, 16, 24, 0.86)');
      const rcx = rx + rSize * 0.5;
      const rcy = ry + rSize * 0.5;
      ctx.strokeStyle = 'rgba(75, 227, 255, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(rcx, rcy, 22, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(rcx, rcy, 44, 0, Math.PI * 2); ctx.stroke();

      const scale = 0.042;
      const mapPt = (wx, wz) => {
        const dx = wx - flight.pos[0];
        const dz = wz - flight.pos[2];
        const c = Math.cos(flight.yaw);
        const s = Math.sin(flight.yaw);
        return [rcx + (dx * c + dz * s) * scale, rcy + (-dx * s + dz * c) * scale];
      };

      ctx.save();
      ctx.beginPath(); ctx.rect(rx + 2, ry + 2, rSize - 4, rSize - 4); ctx.clip();
      const [lx, ly] = mapPt(LAKE_ZONE.cx, LAKE_ZONE.cz);
      ctx.fillStyle = 'rgba(38, 185, 245, 0.38)';
      ctx.beginPath(); ctx.ellipse(lx, ly, 12, 20, -flight.yaw, 0, Math.PI * 2); ctx.fill();
      for (const af of AIRFIELDS) {
        const [ax, ay] = mapPt(af.x, af.z);
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(af.headingRad - flight.yaw);
        ctx.fillStyle = '#48f59a';
        ctx.fillRect(-2, -10, 4, 20);
        ctx.restore();
      }
      for (const f of mission.fires) {
        if (f.intensity <= 0.04) continue;
        const [fx, fy] = mapPt(f.x, f.z);
        ctx.fillStyle = 'rgba(255, 110, 35, 0.90)';
        ctx.beginPath(); ctx.arc(fx, fy, 5.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(rcx, rcy - 6); ctx.lineTo(rcx - 4.5, rcy + 4.5); ctx.lineTo(rcx + 4.5, rcy + 4.5);
      ctx.closePath();
      ctx.fill();
    }

    // Center Flight Path Reticle
    const cx = w * 0.5;
    const cy = isCockpit ? h * 0.34 : h * 0.44;
    ctx.strokeStyle = hudGreen;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
    ctx.moveTo(cx - 18, cy); ctx.lineTo(cx - 6.5, cy);
    ctx.moveTo(cx + 6.5, cy); ctx.lineTo(cx + 18, cy);
    ctx.moveTo(cx, cy - 6.5); ctx.lineTo(cx, cy - 14);
    ctx.stroke();

    // =========================================================================
    // 5. FULL-WIDTH BACKLIT 7-GAUGE FLIGHT DECK CONSOLE (Chase & Storm views!)
    // =========================================================================
    if (!isCockpit) {
      const conH = 122;
      const conY = h - conH;
      const conGrad = ctx.createLinearGradient(0, conY, 0, h);
      conGrad.addColorStop(0, '#222b37');
      conGrad.addColorStop(0.14, '#151c25');
      conGrad.addColorStop(1, '#0b1017');
      ctx.fillStyle = conGrad;
      ctx.fillRect(0, conY, w, conH);

      // Top brushed-brass bezel rim along instrument deck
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

      // Top Glowing Annunciator Row above the 7 Analog Dials
      const partFaults = [
        ['R WING FAULT', damage.parts.rightWing],
        ['L WING FAULT', damage.parts.leftWing],
        ['TAIL FAULT', damage.parts.tail],
        ['ENG FAULT', damage.parts.engine],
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

      // 7 Backlit Analog Flight Instruments (warm vintage gold in golden/dawn, sharp night-lit in storm!)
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

      // Right-Side Tactile Throttle & Flaps Quadrant Levers + Fuel Bar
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

      // Rightmost ATC Radio & Fuel Status Box (clean word-wrapping, never splits words!)
      this._drawCard(ctx, 1062, conY + 8, w - 1074, 92, 'rgba(255, 184, 56, 0.5)', '#0b121b');
      ctx.fillStyle = '#ffbe4d';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('FIRE OPS RADIO', 1072, conY + 22);
      ctx.fillStyle = '#e5f5ff';
      ctx.font = 'bold 10px monospace';
      const words = mission.radioLog.split(' ');
      let line1 = '', line2 = '';
      for (const wd of words) {
        if ((line1 + ' ' + wd).trim().length <= 26 && line2 === '') {
          line1 = (line1 + ' ' + wd).trim();
        } else if ((line2 + ' ' + wd).trim().length <= 26) {
          line2 = (line2 + ' ' + wd).trim();
        }
      }
      ctx.fillText(line1, 1072, conY + 39);
      ctx.fillText(line2, 1072, conY + 53);
      ctx.fillStyle = '#4ef7b4';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`FUEL: ${Math.round(flight.fuelFill * flight.spec.maxFuelKg)} KG`, 1072, conY + 73);
      ctx.fillStyle = '#8cc7e3';
      ctx.fillText(`CONT: ${mission.containmentPct}% · GATES ${mission.gatesCleared}/${mission.gates.length}`, 1072, conY + 88);

      // Ultra-crisp Scale & Controls Footer Strip at the very bottom
      ctx.fillStyle = '#060a10';
      ctx.fillRect(0, h - 18, w, 18);
      ctx.fillStyle = '#f2c166';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        '384 FLIGHTS (24 SORTIES × 4 AIRFRAMES × 4 WEATHERS) · 6-PART DAMAGE · 18 REFITS · 30 MEDALS   |   W/S PITCH · A/D ROLL · SHIFT/CTRL THR · SPACE DROP · 1/2 CALL · C COCKPIT',
        w * 0.5,
        h - 9,
      );
    }

    ctx.restore();
  }
}
