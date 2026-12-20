// True 3D cockpit interior geometry (braced canopy frame, riveted glare shield, moving yoke,
// dual throttle levers, overhead annunciators) + live 1024x512 lit 6-pack avionics & glass MFD.

import { clamp, DEG2RAD, mat4Identity, mat4Perspective } from './math.js';
import { MeshBuilder } from './airframes.js';
import { AIRFIELDS, LAKE_ZONE } from './terrain.js';

const DASH_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUv;

uniform mat4 uProj;
uniform mat4 uModel;

out vec2 vUv;

void main() {
  vUv = aUv;
  gl_Position = uProj * uModel * vec4(aPos, 1.0);
}
`;

const DASH_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uDashTex;
uniform float uBacklight;

void main() {
  vec4 tex = texture(uDashTex, vUv);
  // Emissive backlit cockpit gauges trigger clean subtle HDR bloom!
  vec3 col = tex.rgb * (1.0 + uBacklight * 0.65);
  outColor = vec4(col, 1.0);
}
`;

export class Cockpit3DRenderer {
  constructor(gl, compileProgram, uploadPbrMesh) {
    this.gl = gl;
    this.uploadPbrMesh = uploadPbrMesh;
    this.dashProgram = compileProgram(DASH_VERT, DASH_FRAG, 'CockpitDashboard');
    this.uProj = gl.getUniformLocation(this.dashProgram, 'uProj');
    this.uModel = gl.getUniformLocation(this.dashProgram, 'uModel');
    this.uDashTex = gl.getUniformLocation(this.dashProgram, 'uDashTex');
    this.uBacklight = gl.getUniformLocation(this.dashProgram, 'uBacklight');

    // Offscreen 1024x512 canvas for razor-sharp glowing 6-pack + glass MFD instrumentation
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 512;
    this.ctx = this.canvas.getContext('2d');

    this.dashTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.dashTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this._buildCockpitMeshes();
    this._buildDashboardQuad();
  }

  _buildCockpitMeshes() {
    // 1. Fixed 3D cockpit canopy frame, glare shield coaming, overhead annunciators, side sills & pedestal
    const frame = new MeshBuilder();
    const darkMetal = [0.11, 0.13, 0.16];
    const gunmetal = [0.18, 0.21, 0.25];
    const matteCoaming = [0.08, 0.09, 0.11];
    const brassAccent = [0.76, 0.56, 0.22];
    const mMetal = [0.55, 0.42, 0];
    const mMatte = [0.15, 0.78, 0];

    // Sculpted glare shield coaming raised slightly so ALL 6 glowing dials + MFD are 100% visible!
    frame.addBox(0, -0.125, -0.96, 2.25, 0.055, 0.44, matteCoaming, mMatte, 0, 0.05);
    frame.addBox(0, -0.48, -1.04, 2.35, 0.72, 0.14, darkMetal, mMetal);
    // Side cabin walls & armrests sealing bottom corners completely with zero exterior gaps
    frame.addBox(-1.02, -0.34, -0.58, 0.34, 0.62, 1.24, gunmetal, mMetal);
    frame.addBox( 1.02, -0.34, -0.58, 0.34, 0.62, 1.24, gunmetal, mMetal);
    // Lower throttle center console pedestal
    frame.addBox(0.38, -0.70, -0.80, 0.28, 0.26, 0.50, darkMetal, mMetal);
    // Guarded red water-drop master switch & amber fire-boss annunciator on glare shield
    frame.addBox(-0.44, -0.082, -0.84, 0.09, 0.036, 0.065, [0.92, 0.16, 0.12], [0.2, 0.35, 0.75]);
    frame.addBox( 0.44, -0.082, -0.84, 0.10, 0.032, 0.060, [0.98, 0.68, 0.14], [0.2, 0.30, 1.15]);

    // Panoramic braced 3D windscreen canopy frame (angled A-pillars + upper arch + twin corner struts — runway centerline 100% clear!)
    frame.addBox(-0.88, 0.26, -0.86, 0.075, 0.88, 0.09, gunmetal, mMetal, -0.24, 0.10);
    frame.addBox( 0.88, 0.26, -0.86, 0.075, 0.88, 0.09, gunmetal, mMetal,  0.24, 0.10);
    frame.addBox(-0.56, 0.48, -0.94, 0.045, 0.32, 0.05, darkMetal, mMetal, -0.68, 0.08);
    frame.addBox( 0.56, 0.48, -0.94, 0.045, 0.32, 0.05, darkMetal, mMetal,  0.68, 0.08);
    frame.addBox( 0.00, 0.61, -0.82, 1.72, 0.11, 0.30, darkMetal, mMetal);

    // Overhead annunciator & magnetic wet compass mounted high at top center (above runway sightline)
    frame.addBox(0.00, 0.50, -0.90, 0.12, 0.095, 0.10, darkMetal, mMetal);
    frame.addBox(0.00, 0.50, -0.845, 0.085, 0.038, 0.02, [0.15, 0.95, 0.72], [0, 0.2, 2.2]);
    // Overhead illuminated status switches (Green NAV, Amber PUMP, Cyan RADAR, Red DROP)
    frame.addBox(-0.42, 0.56, -0.76, 0.10, 0.028, 0.04, [0.16, 0.96, 0.45], [0, 0.2, 2.0]);
    frame.addBox(-0.26, 0.56, -0.76, 0.10, 0.028, 0.04, [1.0, 0.72, 0.12], [0, 0.2, 2.2]);
    frame.addBox( 0.26, 0.56, -0.76, 0.10, 0.028, 0.04, [0.22, 0.82, 1.0], [0, 0.2, 2.0]);
    frame.addBox( 0.42, 0.56, -0.76, 0.10, 0.028, 0.04, [0.95, 0.22, 0.18], [0, 0.2, 1.8]);
    // Rivet trim accents along glare shield edge
    for (let i = -7; i <= 7; i++) {
      frame.addBox(i * 0.11, -0.095, -0.76, 0.014, 0.010, 0.014, brassAccent, mMetal);
    }

    // Subtle sculpted exterior nose cowling & painted red cowling stripes visible below windscreen
    frame.addBox(0, -0.22, -1.62, 1.05, 0.16, 1.05, [0.15, 0.17, 0.20], mMetal, 0, 0.07);
    frame.addBox(-0.50, -0.20, -1.62, 0.08, 0.11, 1.02, [0.85, 0.20, 0.14], [0.25, 0.35, 0], 0, 0.07);
    frame.addBox( 0.50, -0.20, -1.62, 0.08, 0.11, 1.02, [0.85, 0.20, 0.14], [0.25, 0.35, 0], 0, 0.07);

    this.frameMesh = this.uploadPbrMesh(frame.finalize());

    // 2. Animated pilot control yoke (pitches & rolls live with flight.controls)
    const yoke = new MeshBuilder();
    yoke.addBox(0, 0, 0, 0.12, 0.08, 0.18, darkMetal, mMetal);
    yoke.addBox(0, -0.02, 0.04, 0.46, 0.045, 0.055, gunmetal, mMetal);
    yoke.addBox(-0.22, 0.08, 0.04, 0.048, 0.22, 0.055, [0.12, 0.12, 0.14], mMatte, 0.12);
    yoke.addBox( 0.22, 0.08, 0.04, 0.048, 0.22, 0.055, [0.12, 0.12, 0.14], mMatte, -0.12);
    yoke.addBox(-0.22, 0.17, 0.06, 0.032, 0.032, 0.032, [0.95, 0.22, 0.15], [0, 0.2, 1.6]); // Red drop trigger button!
    this.yokeMesh = this.uploadPbrMesh(yoke.finalize());

    // 3. Animated dual throttle levers on center pedestal
    const levers = new MeshBuilder();
    levers.addBox(-0.04, 0.09, 0, 0.018, 0.18, 0.02, [0.76, 0.78, 0.82], [0.8, 0.25, 0]);
    levers.addBox( 0.04, 0.09, 0, 0.018, 0.18, 0.02, [0.76, 0.78, 0.82], [0.8, 0.25, 0]);
    levers.addBox( 0.00, 0.18, 0, 0.14, 0.038, 0.042, [0.10, 0.10, 0.12], mMatte);
    levers.addBox( 0.09, 0.14, 0.02, 0.038, 0.038, 0.038, [0.14, 0.56, 0.92], [0.2, 0.3, 0.6]);
    this.leverMesh = this.uploadPbrMesh(levers.finalize());
  }

  _buildDashboardQuad() {
    const gl = this.gl;
    // Wide crisp 3D instrument panel positioned completely above the bottom viewport edge!
    const x0 = -0.84, x1 = 0.84;
    const y0 = -0.57, y1 = -0.155;
    const zTop = -0.955;
    const zBot = -0.925;
    const verts = new Float32Array([
      x0, y0, zBot, 0, 1,
      x1, y0, zBot, 1, 1,
      x1, y1, zTop, 1, 0,
      x0, y0, zBot, 0, 1,
      x1, y1, zTop, 1, 0,
      x0, y1, zTop, 0, 0,
    ]);
    this.dashVao = gl.createVertexArray();
    gl.bindVertexArray(this.dashVao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 5 * 4, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 5 * 4, 3 * 4);
    gl.bindVertexArray(null);
  }

  _drawDialFace(ctx, cx, cy, r, title) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
    ctx.fillStyle = '#1b2029';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#384354';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    const grad = ctx.createRadialGradient(cx, cy - r * 0.2, r * 0.1, cx, cy, r);
    grad.addColorStop(0, '#101822');
    grad.addColorStop(1, '#060a10');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.fillStyle = '#7bb4cf';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(title, cx, cy + r * 0.56);
    ctx.restore();
  }

  _updateDashboardTexture(flight, mission, damage, windSample) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Brushed slate aluminum cockpit panel plate
    ctx.fillStyle = '#10141b';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#253040';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    // Subtle panel divider lines & corner rivets
    ctx.strokeStyle = '#1e2736';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(475, 16); ctx.lineTo(475, h - 16);
    ctx.moveTo(760, 16); ctx.lineTo(760, h - 16);
    ctx.stroke();

    // --- LEFT 6-PACK FLIGHT INSTRUMENTS (2 rows x 3 columns) ---
    // 1. AIRSPEED INDICATOR (top-left)
    const drawASI = (cx, cy, r) => {
      this._drawDialFace(ctx, cx, cy, r, 'AIRSPEED KT');
      ctx.save();
      ctx.translate(cx, cy);
      // Green normal arc + amber caution + red Vne
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#1cc878';
      ctx.beginPath(); ctx.arc(0, 0, r - 10, -Math.PI * 0.65, Math.PI * 0.25); ctx.stroke();
      ctx.strokeStyle = '#f5a623';
      ctx.beginPath(); ctx.arc(0, 0, r - 10, Math.PI * 0.25, Math.PI * 0.52); ctx.stroke();
      ctx.strokeStyle = '#ff3b30';
      ctx.beginPath(); ctx.arc(0, 0, r - 10, Math.PI * 0.52, Math.PI * 0.68); ctx.stroke();

      for (let k = 0; k <= 220; k += 20) {
        const a = -Math.PI * 0.8 + (k / 220) * Math.PI * 1.65;
        ctx.strokeStyle = '#d8f3ff';
        ctx.lineWidth = k % 40 === 0 ? 2.5 : 1.3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - 16), Math.sin(a) * (r - 16));
        ctx.lineTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
        ctx.stroke();
      }
      const needleA = -Math.PI * 0.8 + (clamp(flight.airspeedKnots, 0, 220) / 220) * Math.PI * 1.65;
      ctx.rotate(needleA);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(r - 14, 0); ctx.stroke();
      ctx.fillStyle = '#ff7b29';
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#53f2c8';
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(flight.airspeedKnots)}`, cx, cy + 28);
    };

    // 2. ARTIFICIAL HORIZON / ATTITUDE INDICATOR (top-center)
    const drawAI = (cx, cy, r) => {
      this._drawDialFace(ctx, cx, cy, r, 'ATTITUDE');
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r - 5, 0, Math.PI * 2);
      ctx.clip();
      ctx.translate(cx, cy);
      ctx.rotate(-flight.roll);
      const pitchShift = clamp(flight.pitch / (32 * DEG2RAD), -1, 1) * (r * 0.85);
      // Sky blue & warm earth ground
      ctx.fillStyle = '#1b78c8';
      ctx.fillRect(-r * 2, -r * 2 + pitchShift, r * 4, r * 2);
      ctx.fillStyle = '#754621';
      ctx.fillRect(-r * 2, pitchShift, r * 4, r * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-r, pitchShift); ctx.lineTo(r, pitchShift); ctx.stroke();
      // Pitch bars
      ctx.lineWidth = 1.6;
      for (const deg of [-20, -10, 10, 20]) {
        const py = pitchShift - (deg / 32) * (r * 0.85);
        const bw = Math.abs(deg) === 10 ? 18 : 28;
        ctx.beginPath(); ctx.moveTo(-bw, py); ctx.lineTo(bw, py); ctx.stroke();
      }
      ctx.restore();
    // Fixed bold orange aircraft wing bars + bank pointer on Attitude Indicator
      ctx.strokeStyle = '#ff9524';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 10, cy); ctx.lineTo(cx - 10, cy + 7);
      ctx.moveTo(cx + 34, cy); ctx.lineTo(cx + 10, cy); ctx.lineTo(cx + 10, cy + 7);
      ctx.stroke();
      ctx.fillStyle = '#ffcf40';
      ctx.beginPath(); ctx.arc(cx, cy, 4.2, 0, Math.PI * 2); ctx.fill();
    };

    // 3. ALTIMETER (top-right)
    const drawALT = (cx, cy, r) => {
      this._drawDialFace(ctx, cx, cy, r, 'ALTITUDE FT');
      ctx.save();
      ctx.translate(cx, cy);
      for (let t = 0; t < 10; t++) {
        const a = -Math.PI * 0.5 + (t / 10) * Math.PI * 2;
        ctx.strokeStyle = '#d8f3ff';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - 15), Math.sin(a) * (r - 15));
        ctx.lineTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
        ctx.stroke();
      }
      const ft = flight.altitudeFeet;
      const a1000 = -Math.PI * 0.5 + ((ft % 10000) / 10000) * Math.PI * 2;
      const a100 = -Math.PI * 0.5 + ((ft % 1000) / 1000) * Math.PI * 2;
      ctx.strokeStyle = '#7de6ff';
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a1000) * (r * 0.52), Math.sin(a1000) * (r * 0.52)); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a100) * (r - 14), Math.sin(a100) * (r - 14)); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#53f2c8';
      ctx.font = 'bold 15px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(ft)}`, cx, cy + 28);
    };

    // 4. ENGINE TORQUE / RPM (bottom-left)
    const drawRPM = (cx, cy, r) => {
      this._drawDialFace(ctx, cx, cy, r, 'TORQUE %');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#253549';
      ctx.beginPath(); ctx.arc(0, 0, r - 12, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
      const fillA = Math.PI * 0.75 + clamp(flight.rpm, 0, 1) * Math.PI * 1.5;
      ctx.strokeStyle = flight.rpm > 0.88 ? '#ff8b2b' : '#26e2a5';
      ctx.beginPath(); ctx.arc(0, 0, r - 12, Math.PI * 0.75, fillA); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(flight.rpm * 100)}%`, cx, cy + 6);
    };

    // 5. HSI HEADING GYRO + ILS LOCALIZER (bottom-center)
    const drawHSI = (cx, cy, r) => {
      this._drawDialFace(ctx, cx, cy, r, 'HDG / ILS');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-flight.yaw);
      const dirs = [['N', 0], ['E', Math.PI * 0.5], ['S', Math.PI], ['W', Math.PI * 1.5]];
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const [ch, ang] of dirs) {
        ctx.fillStyle = ch === 'N' ? '#ff6a3d' : '#d8f3ff';
        ctx.fillText(ch, Math.sin(ang) * (r - 16), -Math.cos(ang) * (r - 16));
      }
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        ctx.strokeStyle = '#6087a6';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(Math.sin(a) * (r - 8), -Math.cos(a) * (r - 8));
        ctx.lineTo(Math.sin(a) * (r - 2), -Math.cos(a) * (r - 2));
        ctx.stroke();
      }
      ctx.restore();
      // Glowing cyan ILS localizer needle pointing toward runway
      ctx.strokeStyle = '#38f5ff';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, cy - r + 20); ctx.lineTo(cx, cy + r - 22); ctx.stroke();
      ctx.fillStyle = '#ff9d2e';
      ctx.fillRect(cx - 18, cy - 11, 36, 18);
      ctx.fillStyle = '#071018';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${String(Math.round(flight.headingDeg)).padStart(3, '0')}`, cx, cy + 3);
    };

    // 6. VERTICAL SPEED INDICATOR (bottom-right)
    const drawVSI = (cx, cy, r) => {
      this._drawDialFace(ctx, cx, cy, r, 'VSI FPM');
      ctx.save();
      ctx.translate(cx, cy);
      const norm = clamp(flight.vsiFpm / 2000, -1, 1);
      const a = Math.PI + norm * Math.PI * 0.72;
      ctx.strokeStyle = '#7bb4cf';
      ctx.lineWidth = 1.5;
      for (let s = -2; s <= 2; s++) {
        const ta = Math.PI + (s / 2) * Math.PI * 0.72;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ta) * (r - 16), Math.sin(ta) * (r - 16));
        ctx.lineTo(Math.cos(ta) * (r - 5), Math.sin(ta) * (r - 5));
        ctx.stroke();
      }
      ctx.strokeStyle = norm < -0.45 ? '#ff5b4d' : '#53f2c8';
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (r - 14), Math.sin(a) * (r - 14)); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#d8f3ff';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${flight.vsiFpm >= 0 ? '+' : ''}${Math.round(flight.vsiFpm)}`, cx, cy + 28);
    };

    drawASI(92, 136, 66);
    drawAI(242, 136, 70);
    drawALT(392, 136, 66);
    drawRPM(92, 330, 66);
    drawHSI(242, 330, 70);
    drawVSI(392, 330, 66);

    // --- CENTER GLASS MFD: LIVE THERMAL WILDFIRE & TERRAIN APPROACH RADAR ---
    const mx = 494, my = 32, mw = 248, mh = 376;
    ctx.fillStyle = '#041219';
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = '#25b5d8';
    ctx.lineWidth = 3;
    ctx.strokeRect(mx, my, mw, mh);

    ctx.fillStyle = '#4be5ff';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('MFD · THERMAL & ILS MAP', mx + 12, my + 24);

    // Radar sweep rings
    const rcx = mx + mw * 0.5;
    const rcy = my + mh * 0.52;
    ctx.strokeStyle = 'rgba(56, 215, 255, 0.25)';
    ctx.lineWidth = 1.4;
    for (const rr of [36, 72, 108]) {
      ctx.beginPath(); ctx.arc(rcx, rcy, rr, 0, Math.PI * 2); ctx.stroke();
    }

    const scale = 0.068;
    const toRadar = (wx, wz) => {
      const dx = wx - flight.pos[0];
      const dz = wz - flight.pos[2];
      const c = Math.cos(flight.yaw);
      const s = Math.sin(flight.yaw);
      const rx = dx * c + dz * s;
      const ry = -dx * s + dz * c;
      return [rcx + rx * scale, rcy + ry * scale];
    };

    ctx.save();
    ctx.beginPath(); ctx.rect(mx + 4, my + 34, mw - 8, mh - 102); ctx.clip();

    // Lake scoop zone blob
    const [lkx, lky] = toRadar(LAKE_ZONE.cx, LAKE_ZONE.cz);
    ctx.fillStyle = 'rgba(30, 175, 240, 0.35)';
    ctx.beginPath(); ctx.ellipse(lkx, lky, 22, 32, -flight.yaw, 0, Math.PI * 2); ctx.fill();

    // Airfield runways on MFD
    for (const af of AIRFIELDS) {
      const [ax, ay] = toRadar(af.x, af.z);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(af.headingRad - flight.yaw);
      ctx.fillStyle = '#42f59b';
      ctx.fillRect(-3, -18, 6, 36);
      ctx.restore();
    }

    // Active wildfire thermal blobs
    for (const f of mission.fires) {
      if (f.intensity <= 0.04) continue;
      const [fx, fy] = toRadar(f.x, f.z);
      const g = ctx.createRadialGradient(fx, fy, 2, fx, fy, 16);
      g.addColorStop(0, 'rgba(255, 220, 80, 0.95)');
      g.addColorStop(0.5, 'rgba(255, 80, 20, 0.72)');
      g.addColorStop(1, 'rgba(255, 30, 10, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(fx, fy, 16, 0, Math.PI * 2); ctx.fill();
    }

    // Active target corridor gates
    for (const gt of mission.gates) {
      if (gt.cleared) continue;
      const [gx, gy] = toRadar(gt.x, gt.z);
      ctx.strokeStyle = '#ffcf48';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(gx, gy, 7, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    // Own aircraft triangle symbol in center of MFD
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(rcx, rcy - 9);
    ctx.lineTo(rcx - 7, rcy + 7);
    ctx.lineTo(rcx + 7, rcy + 7);
    ctx.closePath();
    ctx.fill();

    // MFD bottom live telemetry strip
    ctx.fillStyle = '#092230';
    ctx.fillRect(mx + 6, my + mh - 64, mw - 12, 58);
    ctx.fillStyle = '#90ecff';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`SORTIE ${mission.sortie.number} · CONT ${mission.containmentPct}%`, mx + 14, my + mh - 42);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`WIND ${Math.round((windSample ? windSample.speed : 0) * 1.94)} KT · ${flight.gearDown ? 'GEAR DN' : 'GEAR UP'}`, mx + 14, my + mh - 18);

    // --- RIGHT SYSTEMS PANEL: WATER BALLAST, FUEL, HULL, ANNUNCIATORS ---
    const sx = 780, sy = 76, sw = 216;
    const drawBar = (y, label, frac, color, valueText) => {
      ctx.fillStyle = '#a8c6dc';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(label, sx, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(valueText, sx + sw, y);
      ctx.fillStyle = '#141e2b';
      ctx.fillRect(sx, y + 7, sw, 18);
      ctx.fillStyle = color;
      ctx.fillRect(sx + 2, y + 9, Math.max(0, (sw - 4) * clamp(frac, 0, 1)), 14);
      ctx.strokeStyle = '#39526b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx, y + 7, sw, 18);
    };

    drawBar(sy + 8, 'WATER TANK', flight.waterFill, flight.dropping ? '#ff5733' : '#26c6ff', `${Math.round(flight.waterFill * 100)}%`);
    drawBar(sy + 58, 'FUEL RESERVE', flight.fuelFill, flight.fuelFill < 0.2 ? '#ff4757' : '#2ed573', `${Math.round(flight.fuelFill * 100)}%`);
    drawBar(sy + 108, 'AIRFRAME HULL', damage.hull, damage.hull < 0.4 ? '#ff4757' : '#4ee4a5', `${Math.round(damage.hull * 100)}%`);
    drawBar(sy + 158, 'ENG TEMP', damage.engineTemp, damage.thermalWarning ? '#ff5b37' : '#ffa502', `${Math.round(320 + damage.engineTemp * 540)}°C`);

    // Glowing cockpit warning / status annunciator lamps
    const lamps = [
      ['SCOOP RDY', flight.spec.canScoop && flight.waterFill < 0.95, '#26d4ff'],
      ['DROP ARMED', flight.waterFill > 0.05, '#ff7f2a'],
      ['FLAPS FULL', flight.flaps > 0.5, '#3be898'],
      ['STALL WARN', flight.stalling, '#ff3545'],
      ['GEAR LOCK', flight.gearDown, '#3be898'],
      ['FIRE HEAT', damage.thermalWarning, '#ff4d2e'],
    ];
    for (let i = 0; i < lamps.length; i++) {
      const [txt, on, col] = lamps[i];
      const lx = sx + (i % 2) * 112;
      const ly = sy + 214 + Math.floor(i / 2) * 39;
      ctx.fillStyle = on ? col : '#161e28';
      ctx.fillRect(lx, ly, 102, 28);
      ctx.strokeStyle = on ? '#ffffff' : '#2d3b4d';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lx, ly, 102, 28);
      ctx.fillStyle = on ? '#061018' : '#4a5c70';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(txt, lx + 51, ly + 18);
    }

    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.dashTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.canvas);
  }

  render(aspect, flight, mission, damage, windSample, weatherSystem, drawPbrMeshFn) {
    const gl = this.gl;
    this._updateDashboardTexture(flight, mission, damage, windSample);

    // Clear depth buffer so 3D cockpit sits cleanly in front of exterior world with zero terrain clipping
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);

    const proj = mat4Perspective(62 * DEG2RAD, aspect, 0.08, 20.0);
    // Subtle G-load & engine vibration head micro-sway
    const vib = Math.sin(flight.propAngle * 1.4) * 0.0018 * flight.rpm;
    const swayX = -flight.controls.roll * 0.025;
    const swayY = -flight.controls.pitch * 0.018 + vib;

    const frameModel = mat4Identity();
    frameModel[12] = swayX;
    frameModel[13] = swayY;

    // Draw 3D cockpit metal frame, canopy pillars, overhead console & glare shield using main PBR shader
    drawPbrMeshFn(this.frameMesh, frameModel, proj);

    // Draw moving pilot yoke positioned cleanly at bottom-left without blocking top 6-pack gauges
    const yokeRoll = -flight.controls.roll * 0.55;
    const yokePitchZ = -0.68 - flight.controls.pitch * 0.055;
    const cr = Math.cos(yokeRoll);
    const sr = Math.sin(yokeRoll);
    const yokeModel = mat4Identity();
    yokeModel[0] = cr * 0.82;  yokeModel[1] = sr * 0.82;
    yokeModel[4] = -sr * 0.82; yokeModel[5] = cr * 0.82;
    yokeModel[10] = 0.82;
    yokeModel[12] = -0.34 + swayX;
    yokeModel[13] = -0.50 + swayY;
    yokeModel[14] = yokePitchZ;
    drawPbrMeshFn(this.yokeMesh, yokeModel, proj);

    // Draw dual throttle levers tilting forward on lower-right pedestal
    const thAngle = -0.45 + flight.throttle * 0.85;
    const ct = Math.cos(thAngle);
    const st = Math.sin(thAngle);
    const leverModel = mat4Identity();
    leverModel[5] = ct * 0.82;  leverModel[6] = st * 0.82;
    leverModel[9] = -st * 0.82; leverModel[10] = ct * 0.82;
    leverModel[0] = 0.82;
    leverModel[12] = 0.36 + swayX;
    leverModel[13] = -0.58 + swayY;
    leverModel[14] = -0.74;
    drawPbrMeshFn(this.leverMesh, leverModel, proj);

    // Draw live lit 6-pack & MFD dashboard texture quad
    gl.useProgram(this.dashProgram);
    gl.bindVertexArray(this.dashVao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.dashTex);
    gl.uniform1i(this.uDashTex, 0);
    gl.uniformMatrix4fv(this.uProj, false, proj);
    gl.uniformMatrix4fv(this.uModel, false, frameModel);
    gl.uniform1f(this.uBacklight, 0.45 + weatherSystem.preset.nightFactor * 0.65);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
  }
}
