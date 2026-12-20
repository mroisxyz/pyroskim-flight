// Crisp 2D Canvas aviation HUD overlay for PYROSKIM:
// High-legibility ALT / SPD / HDG tapes, pitch ladder & flight-path vector, glowing mini-horizon,
// water ballast & fuel gauges, tactical fire/runway radar, PAPI callout, and ATC radio strip.

import { clamp, DEG2RAD, normalizeHeadingDeg, RAD2DEG } from './math.js';
import { AIRFIELDS, LAKE_ZONE } from './terrain.js';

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

  render(flight, mission, damage, windSample, weatherSystem, cameraMode) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (cameraMode === 'hangar') return;

    const isCockpit = cameraMode === 'cockpit';
    const hudGreen = '#4ff7b8';
    const hudCyan = '#4be3ff';
    const hudAmber = '#ffb838';
    const hudRed = '#ff4b4b';

    ctx.save();
    ctx.textBaseline = 'middle';

    // =========================================================================
    // 1. TOP-CENTER HEADING COMPASS TAPE (HDG)
    // =========================================================================
    const hdgW = 340;
    const hdgX = (w - hdgW) * 0.5;
    const hdgY = 18;
    ctx.fillStyle = 'rgba(7, 15, 24, 0.62)';
    ctx.fillRect(hdgX, hdgY, hdgW, 34);
    ctx.strokeStyle = 'rgba(75, 227, 255, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(hdgX, hdgY, hdgW, 34);

    const hdg = flight.headingDeg;
    const pxPerDeg = 3.2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(hdgX + 2, hdgY, hdgW - 4, 34);
    ctx.clip();

    const startDeg = Math.floor((hdg - 55) / 5) * 5;
    for (let d = startDeg; d <= hdg + 55; d += 5) {
      const dx = w * 0.5 + (d - hdg) * pxPerDeg;
      const major = d % 15 === 0;
      const normD = normalizeHeadingDeg(d);
      ctx.strokeStyle = major ? hudGreen : 'rgba(79, 247, 184, 0.45)';
      ctx.lineWidth = major ? 1.8 : 1.0;
      ctx.beginPath();
      ctx.moveTo(dx, hdgY + 34);
      ctx.lineTo(dx, hdgY + (major ? 22 : 27));
      ctx.stroke();

      if (major) {
        let lbl = String(Math.round(normD)).padStart(3, '0');
        if (normD === 0) lbl = 'N';
        else if (normD === 90) lbl = 'E';
        else if (normD === 180) lbl = 'S';
        else if (normD === 270) lbl = 'W';
        ctx.fillStyle = (lbl.length === 1) ? hudAmber : '#d8f6ff';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(lbl, dx, hdgY + 12);
      }
    }

    // Active objective bearing marker on heading tape
    const obj = mission.getActiveObjective(flight);
    if (obj) {
      const toObjDeg = normalizeHeadingDeg(Math.atan2(obj.pos[0] - flight.pos[0], -(obj.pos[2] - flight.pos[2])) * RAD2DEG);
      let diff = ((toObjDeg - hdg + 540) % 360) - 180;
      const bx = clamp(w * 0.5 + diff * pxPerDeg, hdgX + 10, hdgX + hdgW - 10);
      ctx.fillStyle = obj.kind === 'fire' ? '#ff6933' : hudAmber;
      ctx.beginPath();
      ctx.moveTo(bx, hdgY + 32);
      ctx.lineTo(bx - 6, hdgY + 23);
      ctx.lineTo(bx + 6, hdgY + 23);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Center HDG numeric readout pill
    ctx.fillStyle = '#071420';
    ctx.fillRect(w * 0.5 - 42, hdgY + 34, 84, 24);
    ctx.strokeStyle = hudGreen;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(w * 0.5 - 42, hdgY + 34, 84, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`HDG ${String(Math.round(hdg)).padStart(3, '0')}°`, w * 0.5, hdgY + 46);

    // =========================================================================
    // 2. CENTER PITCH LADDER & FLIGHT PATH VECTOR (Glass HUD)
    // =========================================================================
    const cx = w * 0.5;
    const cy = isCockpit ? h * 0.34 : h * 0.48;
    if (!isCockpit) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-flight.roll);
      const pitchPxPerDeg = 5.4;
      const pitchDeg = flight.pitch * RAD2DEG;

      for (let p = -20; p <= 20; p += 10) {
        const y = (pitchDeg - p) * pitchPxPerDeg;
        if (Math.abs(y) > 125) continue;
        ctx.strokeStyle = p === 0 ? 'rgba(79, 247, 184, 0.72)' : 'rgba(79, 247, 184, 0.44)';
        ctx.lineWidth = p === 0 ? 1.8 : 1.3;
        if (p < 0) ctx.setLineDash([6, 4]);
        else ctx.setLineDash([]);
        const half = p === 0 ? 74 : 46;
        ctx.beginPath();
        ctx.moveTo(-half, y); ctx.lineTo(-18, y);
        ctx.moveTo(18, y); ctx.lineTo(half, y);
        ctx.stroke();
        ctx.setLineDash([]);
        if (p !== 0) {
          ctx.fillStyle = 'rgba(79, 247, 184, 0.78)';
          ctx.font = 'bold 11px monospace';
          ctx.textAlign = 'right';
          ctx.fillText(`${p > 0 ? '+' : ''}${p}`, -half - 6, y);
          ctx.textAlign = 'left';
          ctx.fillText(`${p > 0 ? '+' : ''}${p}`, half + 6, y);
        }
      }
      ctx.restore();
    }

    // Center Flight Path Velocity Vector reticle (crisp, non-obstructive)
    ctx.strokeStyle = hudGreen;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.moveTo(cx - 20, cy); ctx.lineTo(cx - 7, cy);
    ctx.moveTo(cx + 7, cy); ctx.lineTo(cx + 20, cy);
    ctx.moveTo(cx, cy - 7); ctx.lineTo(cx, cy - 15);
    ctx.stroke();

    // =========================================================================
    // 3. LEFT AIRSPEED TAPE (SPD) & RIGHT ALTITUDE TAPE (ALT)
    // =========================================================================
    const tapeH = isCockpit ? 176 : 228;
    const tapeY = isCockpit ? 88 : (h - tapeH) * 0.47;
    const spdX = 34;
    const altX = w - 122;

    // Airspeed Tape
    ctx.fillStyle = 'rgba(7, 15, 24, 0.60)';
    ctx.fillRect(spdX, tapeY, 84, tapeH);
    ctx.strokeStyle = 'rgba(79, 247, 184, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(spdX, tapeY, 84, tapeH);

    const kts = flight.airspeedKnots;
    const stallKts = flight.getStallSpeedKnots();
    ctx.save();
    ctx.beginPath(); ctx.rect(spdX, tapeY + 2, 84, tapeH - 4); ctx.clip();
    const spdMidY = tapeY + tapeH * 0.5;
    const pxPerKt = 2.6;
    const startK = Math.floor((kts - 45) / 10) * 10;
    for (let k = Math.max(0, startK); k <= kts + 45; k += 10) {
      const y = spdMidY - (k - kts) * pxPerKt;
      ctx.strokeStyle = k <= stallKts ? hudRed : hudGreen;
      ctx.lineWidth = k % 20 === 0 ? 1.8 : 1.0;
      ctx.beginPath(); ctx.moveTo(spdX + 68, y); ctx.lineTo(spdX + 82, y); ctx.stroke();
      if (k % 20 === 0) {
        ctx.fillStyle = k <= stallKts ? hudRed : '#d6f7ff';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`${k}`, spdX + 62, y);
      }
    }
    ctx.restore();

    // Crisp SPD Callout Box
    ctx.fillStyle = '#071420';
    ctx.fillRect(spdX - 4, spdMidY - 17, 94, 34);
    ctx.strokeStyle = flight.stalling ? hudRed : hudGreen;
    ctx.lineWidth = 2.0;
    ctx.strokeRect(spdX - 4, spdMidY - 17, 94, 34);
    ctx.fillStyle = '#7de6ff';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('SPD', spdX + 3, spdMidY - 7);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(kts)} KT`, spdX + 84, spdMidY + 5);

    // Throttle mini-readout under SPD tape
    ctx.fillStyle = 'rgba(7, 15, 24, 0.72)';
    ctx.fillRect(spdX, tapeY + tapeH + 6, 84, 24);
    ctx.fillStyle = hudAmber;
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`THR ${Math.round(flight.throttle * 100)}%`, spdX + 42, tapeY + tapeH + 18);

    // Altitude Tape
    ctx.fillStyle = 'rgba(7, 15, 24, 0.60)';
    ctx.fillRect(altX, tapeY, 88, tapeH);
    ctx.strokeStyle = 'rgba(79, 247, 184, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(altX, tapeY, 88, tapeH);

    const altFt = flight.altitudeFeet;
    ctx.save();
    ctx.beginPath(); ctx.rect(altX, tapeY + 2, 88, tapeH - 4); ctx.clip();
    const altMidY = tapeY + tapeH * 0.5;
    const pxPerFt = 0.34;
    const startFt = Math.floor((altFt - 320) / 50) * 50;
    for (let f = Math.max(0, startFt); f <= altFt + 320; f += 50) {
      const y = altMidY - (f - altFt) * pxPerFt;
      ctx.strokeStyle = hudGreen;
      ctx.lineWidth = f % 100 === 0 ? 1.8 : 1.0;
      ctx.beginPath(); ctx.moveTo(altX + 2, y); ctx.lineTo(altX + 16, y); ctx.stroke();
      if (f % 100 === 0) {
        ctx.fillStyle = '#d6f7ff';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`${f}`, altX + 22, y);
      }
    }
    ctx.restore();

    // Crisp ALT Callout Box
    ctx.fillStyle = '#071420';
    ctx.fillRect(altX - 6, altMidY - 17, 98, 34);
    ctx.strokeStyle = hudGreen;
    ctx.lineWidth = 2.0;
    ctx.strokeRect(altX - 6, altMidY - 17, 98, 34);
    ctx.fillStyle = '#7de6ff';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('ALT', altX + 1, altMidY - 7);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(altFt)} FT`, altX + 86, altMidY + 5);

    // Vertical Speed (VSI) under ALT tape
    ctx.fillStyle = 'rgba(7, 15, 24, 0.72)';
    ctx.fillRect(altX, tapeY + tapeH + 6, 88, 24);
    ctx.fillStyle = flight.vsiFpm < -500 ? hudRed : hudCyan;
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${flight.vsiFpm >= 0 ? '+' : ''}${Math.round(flight.vsiFpm)} FPM`, altX + 44, tapeY + tapeH + 18);

    // =========================================================================
    // 4. TOP-LEFT MISSION BRIEFING & CONTAINMENT PILL + TOP-RIGHT SCORE/AIRCRAFT
    // =========================================================================
    ctx.fillStyle = 'rgba(7, 15, 24, 0.74)';
    ctx.fillRect(22, 18, 304, 58);
    ctx.strokeStyle = 'rgba(255, 134, 56, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(22, 18, 304, 58);

    ctx.fillStyle = '#ff9842';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`SORTIE ${mission.sortie.number} · ${mission.sortie.name.toUpperCase()}`, 34, 34);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(obj ? obj.label : 'RTB KESTREL BASE', 34, 56);

    // Top-right airframe, weather & score pill
    ctx.fillStyle = 'rgba(7, 15, 24, 0.74)';
    ctx.fillRect(w - 306, 18, 284, 58);
    ctx.strokeStyle = 'rgba(75, 227, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(w - 306, 18, 284, 58);

    ctx.fillStyle = hudCyan;
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${flight.spec.code} ${flight.spec.name.toUpperCase()} · ${weatherSystem.preset.shortName}`, w - 294, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`SCORE ${mission.score}`, w - 294, 56);
    ctx.textAlign = 'right';
    ctx.fillStyle = hudAmber;
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`CAM: ${cameraMode.toUpperCase()} [C]`, w - 34, 56);

    // =========================================================================
    // 5. BOTTOM-LEFT ILLUMINATED INSTRUMENTS, WATER BALLAST & FUEL CLUSTER
    //    (In cockpit view, the physical 3D cockpit already displays these!)
    // =========================================================================
    if (!isCockpit) {
      const panelX = 22;
      const panelY = h - 142;
      const panelW = 356;
      const panelH = 120;
      ctx.fillStyle = 'rgba(7, 15, 24, 0.78)';
      ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = 'rgba(79, 247, 184, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(panelX, panelY, panelW, panelH);

      // Lit Mini Artificial Horizon Instrument Sphere
      const hx = panelX + 58;
      const hy = panelY + 60;
      const hr = 44;
      ctx.save();
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.clip();
      ctx.translate(hx, hy);
      ctx.rotate(-flight.roll);
      const ps = clamp(flight.pitch / (32 * DEG2RAD), -1, 1) * hr;
      ctx.fillStyle = '#156ec0';
      ctx.fillRect(-hr * 2, -hr * 2 + ps, hr * 4, hr * 2);
      ctx.fillStyle = '#6c3e1c';
      ctx.fillRect(-hr * 2, ps, hr * 4, hr * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-hr, ps); ctx.lineTo(hr, ps); ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = '#63a9cc';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ff9830';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx - 18, hy); ctx.lineTo(hx - 5, hy);
      ctx.moveTo(hx + 5, hy); ctx.lineTo(hx + 18, hy);
      ctx.stroke();

      // Bars for WATER TANK, FUEL, HULL + status badges
      const bx = panelX + 116;
      const bw = 222;
      const drawMeter = (y, label, frac, col, rightTxt) => {
        ctx.fillStyle = '#a8cadf';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(label, bx, y);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(rightTxt, bx + bw, y);
        ctx.fillStyle = 'rgba(20, 34, 48, 0.9)';
        ctx.fillRect(bx, y + 7, bw, 11);
        ctx.fillStyle = col;
        ctx.fillRect(bx + 1, y + 8, Math.max(0, (bw - 2) * clamp(frac, 0, 1)), 9);
      };

      const waterStatus = flight.dropping
        ? `${Math.round(flight.waterFill * 100)}% DROPPING`
        : flight.scooping
          ? `${Math.round(flight.waterFill * 100)}% SCOOPING`
          : `${Math.round(flight.waterFill * 100)}% (${Math.round(flight.waterFill * flight.spec.maxWaterKg)} KG)`;
      drawMeter(panelY + 20, 'WATER TANK', flight.waterFill, flight.dropping ? '#ff5938' : '#26c8ff', waterStatus);
      drawMeter(panelY + 50, 'FUEL', flight.fuelFill, flight.fuelFill < 0.2 ? hudRed : '#2ed573', `${Math.round(flight.fuelFill * 100)}%`);
      drawMeter(panelY + 80, 'HULL / TEMP', damage.hull, damage.thermalWarning ? '#ff5938' : '#52ebaa', `${Math.round(damage.hull * 100)}% · ${Math.round(320 + damage.engineTemp * 540)}°C`);

      // Compact system pills along bottom
      const pills = [
        [flight.gearDown ? 'GEAR DN' : 'GEAR UP', flight.gearDown ? hudGreen : '#6e8499'],
        [flight.flaps > 0.5 ? 'FLAPS' : 'CLEAN', flight.flaps > 0.5 ? hudAmber : '#6e8499'],
        [`WIND ${Math.round((windSample ? windSample.speed : 0) * 1.94)} KT`, hudCyan],
      ];
      let px = bx;
      for (const [txt, col] of pills) {
        ctx.fillStyle = 'rgba(14, 26, 38, 0.9)';
        ctx.fillRect(px, panelY + 98, 70, 17);
        ctx.fillStyle = col;
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(txt, px + 35, panelY + 107);
        px += 76;
      }

      // =======================================================================
      // 6. BOTTOM-RIGHT TACTICAL MINI-RADAR + ATC RADIO TICKER
      // =======================================================================
      const radSize = 120;
      const radX = w - radSize - 22;
      const radY = h - radSize - 22;
      ctx.fillStyle = 'rgba(6, 16, 24, 0.80)';
      ctx.fillRect(radX, radY, radSize, radSize);
      ctx.strokeStyle = 'rgba(75, 227, 255, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(radX, radY, radSize, radSize);

      const rcx = radX + radSize * 0.5;
      const rcy = radY + radSize * 0.5;
      ctx.strokeStyle = 'rgba(75, 227, 255, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(rcx, rcy, 24, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(rcx, rcy, 48, 0, Math.PI * 2); ctx.stroke();

      const scale = 0.044;
      const mapPt = (wx, wz) => {
        const dx = wx - flight.pos[0];
        const dz = wz - flight.pos[2];
        const c = Math.cos(flight.yaw);
        const s = Math.sin(flight.yaw);
        return [rcx + (dx * c + dz * s) * scale, rcy + (-dx * s + dz * c) * scale];
      };

      ctx.save();
      ctx.beginPath(); ctx.rect(radX + 2, radY + 2, radSize - 4, radSize - 4); ctx.clip();
      const [lx, ly] = mapPt(LAKE_ZONE.cx, LAKE_ZONE.cz);
      ctx.fillStyle = 'rgba(38, 185, 245, 0.35)';
      ctx.beginPath(); ctx.ellipse(lx, ly, 13, 21, -flight.yaw, 0, Math.PI * 2); ctx.fill();

      for (const af of AIRFIELDS) {
        const [ax, ay] = mapPt(af.x, af.z);
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(af.headingRad - flight.yaw);
        ctx.fillStyle = '#48f59a';
        ctx.fillRect(-2, -11, 4, 22);
        ctx.restore();
      }
      for (const f of mission.fires) {
        if (f.intensity <= 0.04) continue;
        const [fx, fy] = mapPt(f.x, f.z);
        ctx.fillStyle = 'rgba(255, 110, 35, 0.85)';
        ctx.beginPath(); ctx.arc(fx, fy, 6, 0, Math.PI * 2); ctx.fill();
      }
      for (const g of mission.gates) {
        if (g.cleared) continue;
        const [gx, gy] = mapPt(g.x, g.z);
        ctx.strokeStyle = hudAmber;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(gx, gy, 4.5, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(rcx, rcy - 6); ctx.lineTo(rcx - 5, rcy + 5); ctx.lineTo(rcx + 5, rcy + 5);
      ctx.closePath();
      ctx.fill();

      // ATC Radio Ticker Bar neatly nestled between bottom-left instruments and bottom-right radar
      const radioX = panelX + panelW + 14;
      const radioW = radX - radioX - 14;
      if (radioW > 220) {
        ctx.fillStyle = 'rgba(7, 15, 24, 0.72)';
        ctx.fillRect(radioX, h - 46, radioW, 24);
        ctx.strokeStyle = 'rgba(255, 184, 56, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(radioX, h - 46, radioW, 24);
        ctx.fillStyle = '#ffe5ad';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(mission.radioLog.slice(0, 62), radioX + radioW * 0.5, h - 34);
      }
    }

    // Center-top caution banner ONLY when actively warning (Stall / Thermal / Scoop)
    if (flight.stalling || damage.thermalWarning || flight.scooping) {
      const msg = flight.stalling
        ? 'STALL WARNING · NOSE DOWN / ADD THROTTLE'
        : damage.thermalWarning
          ? 'THERMAL CAUTION · PULL UP FROM FIRE CORE'
          : `LAKE SCOOPING ACTIVE · ${Math.round(flight.waterFill * 100)}%`;
      const col = flight.scooping ? hudCyan : hudRed;
      ctx.fillStyle = 'rgba(12, 18, 28, 0.84)';
      ctx.fillRect(cx - 180, 84, 360, 26);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(cx - 180, 84, 360, 26);
      ctx.fillStyle = col;
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(msg, cx, 97);
    }

    ctx.restore();
  }
}
