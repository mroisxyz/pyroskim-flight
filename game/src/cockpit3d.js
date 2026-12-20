// True 3D cockpit interior geometry (braced canopy frame, riveted gunmetal glare shield,
// curved pilot yoke gripped by gloved hands, moving dual throttle/flap levers, overhead compass)
// + live 1024x512 backlit warm-brass 6-pack avionics & glass MFD thermal/ILS radar.

import { clamp, DEG2RAD, mat4Identity, mat4Perspective } from './math.js';
import { MeshBuilder } from './airframes.js';
import { AIRFIELDS, LAKE_ZONE } from './terrain.js';
import {
  drawAirspeedGauge,
  drawAltimeterGauge,
  drawAttitudeGauge,
  drawHeadingGyroGauge,
  drawRpmFuelGauge,
  drawVsiGauge,
} from './instruments.js';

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
  vec3 col = tex.rgb * (0.95 + uBacklight * 0.42);
  outColor = vec4(clamp(col, vec3(0.0), vec3(4.0)), 1.0);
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
    const frame = new MeshBuilder();
    const darkMetal = [0.11, 0.13, 0.16];
    const gunmetal = [0.19, 0.22, 0.27];
    const matteCoaming = [0.08, 0.09, 0.11];
    const brassAccent = [0.84, 0.64, 0.26];
    const mMetal = [0.58, 0.38, 0];
    const mMatte = [0.15, 0.78, 0];

    // Sculpted riveted glare shield coaming + sealed side cabin walls
    frame.addBox(0, -0.115, -0.96, 2.28, 0.055, 0.44, matteCoaming, mMatte, 0, 0.05);
    frame.addBox(0, -0.48, -1.04, 2.38, 0.74, 0.14, darkMetal, mMetal);
    frame.addBox(-1.02, -0.34, -0.58, 0.34, 0.62, 1.24, gunmetal, mMetal);
    frame.addBox( 1.02, -0.34, -0.58, 0.34, 0.62, 1.24, gunmetal, mMetal);
    frame.addBox(0.38, -0.70, -0.80, 0.28, 0.26, 0.50, darkMetal, mMetal);

    // Guarded red water-drop master switch & glowing amber caution lamp on glare shield
    frame.addBox(-0.46, -0.072, -0.84, 0.095, 0.036, 0.065, [0.92, 0.16, 0.12], [0.2, 0.35, 0.85]);
    frame.addBox( 0.46, -0.072, -0.84, 0.105, 0.032, 0.060, [0.98, 0.68, 0.14], [0.2, 0.30, 1.25]);

    // Panoramic braced 3D canopy frame (angled A-pillars + corner braces + top header arch)
    frame.addBox(-0.88, 0.26, -0.86, 0.075, 0.88, 0.09, gunmetal, mMetal, -0.24, 0.10);
    frame.addBox( 0.88, 0.26, -0.86, 0.075, 0.88, 0.09, gunmetal, mMetal,  0.24, 0.10);
    frame.addBox(-0.56, 0.48, -0.94, 0.045, 0.32, 0.05, darkMetal, mMetal, -0.68, 0.08);
    frame.addBox( 0.56, 0.48, -0.94, 0.045, 0.32, 0.05, darkMetal, mMetal,  0.68, 0.08);
    frame.addBox( 0.00, 0.61, -0.82, 1.72, 0.11, 0.30, darkMetal, mMetal);

    // Overhead magnetic wet compass & illuminated switch bank
    frame.addBox(0.00, 0.50, -0.90, 0.12, 0.095, 0.10, darkMetal, mMetal);
    frame.addBox(0.00, 0.50, -0.845, 0.085, 0.038, 0.02, [0.15, 0.95, 0.72], [0, 0.2, 2.2]);
    frame.addBox(-0.42, 0.56, -0.76, 0.10, 0.028, 0.04, [0.16, 0.96, 0.45], [0, 0.2, 2.0]);
    frame.addBox(-0.26, 0.56, -0.76, 0.10, 0.028, 0.04, [1.0, 0.72, 0.12], [0, 0.2, 2.2]);
    frame.addBox( 0.26, 0.56, -0.76, 0.10, 0.028, 0.04, [0.22, 0.82, 1.0], [0, 0.2, 2.0]);
    frame.addBox( 0.42, 0.56, -0.76, 0.10, 0.028, 0.04, [0.95, 0.22, 0.18], [0, 0.2, 1.8]);
    for (let i = -7; i <= 7; i++) {
      frame.addBox(i * 0.11, -0.085, -0.76, 0.015, 0.010, 0.015, brassAccent, mMetal);
    }

    // Subtle exterior nose cowling & vermilion stripe visible just ahead of glare shield
    frame.addBox(0, -0.22, -1.62, 1.05, 0.16, 1.05, [0.15, 0.17, 0.20], mMetal, 0, 0.07);
    frame.addBox(-0.50, -0.20, -1.62, 0.08, 0.11, 1.02, [0.88, 0.20, 0.14], [0.25, 0.35, 0], 0, 0.07);
    frame.addBox( 0.50, -0.20, -1.62, 0.08, 0.11, 1.02, [0.88, 0.20, 0.14], [0.25, 0.35, 0], 0, 0.07);

    this.frameMesh = this.uploadPbrMesh(frame.finalize());

    // 2. Sculpted pilot control yoke gripped by tan-leather aviator gloves!
    const yoke = new MeshBuilder();
    const gloveLeather = [0.52, 0.34, 0.19];
    const cuffCol = [0.18, 0.22, 0.26];
    yoke.addBox(0, 0, 0, 0.14, 0.085, 0.18, darkMetal, mMetal);
    yoke.addBox(0, -0.02, 0.04, 0.48, 0.048, 0.055, gunmetal, mMetal);
    yoke.addBox(-0.23, 0.08, 0.04, 0.050, 0.22, 0.055, [0.10, 0.10, 0.12], mMatte, 0.12);
    yoke.addBox( 0.23, 0.08, 0.04, 0.050, 0.22, 0.055, [0.10, 0.10, 0.12], mMatte, -0.12);
    // Gloved aviator hands wrapped firmly around left & right yoke grips
    yoke.addBox(-0.25, 0.09, 0.07, 0.095, 0.12, 0.09, gloveLeather, mMatte, 0.12);
    yoke.addBox( 0.25, 0.09, 0.07, 0.095, 0.12, 0.09, gloveLeather, mMatte, -0.12);
    yoke.addBox(-0.27, -0.01, 0.11, 0.085, 0.09, 0.12, cuffCol, mMatte, 0.10);
    yoke.addBox( 0.27, -0.01, 0.11, 0.085, 0.09, 0.12, cuffCol, mMatte, -0.10);
    // Glowing red water-drop thumb button on left horn
    yoke.addBox(-0.22, 0.18, 0.06, 0.032, 0.032, 0.032, [0.98, 0.22, 0.14], [0, 0.2, 2.0]);
    this.yokeMesh = this.uploadPbrMesh(yoke.finalize());

    // 3. Dual throttle & flap control levers on pedestal
    const levers = new MeshBuilder();
    levers.addBox(-0.04, 0.09, 0, 0.018, 0.18, 0.02, [0.76, 0.78, 0.82], [0.8, 0.25, 0]);
    levers.addBox( 0.04, 0.09, 0, 0.018, 0.18, 0.02, [0.76, 0.78, 0.82], [0.8, 0.25, 0]);
    levers.addBox( 0.00, 0.18, 0, 0.14, 0.040, 0.044, [0.88, 0.22, 0.16], mMatte);
    levers.addBox( 0.09, 0.14, 0.02, 0.040, 0.040, 0.040, [0.16, 0.62, 0.96], [0.2, 0.3, 0.6]);
    this.leverMesh = this.uploadPbrMesh(levers.finalize());
  }

  _buildDashboardQuad() {
    const gl = this.gl;
    const x0 = -0.86, x1 = 0.86;
    const y0 = -0.57, y1 = -0.145;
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

  _updateDashboardTexture(flight, mission, damage, windSample) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Warm brushed dark walnut/gunmetal textured aviation instrument plate
    const plateGrad = ctx.createLinearGradient(0, 0, 0, h);
    plateGrad.addColorStop(0, '#1e242d');
    plateGrad.addColorStop(0.5, '#151a22');
    plateGrad.addColorStop(1, '#0e1218');
    ctx.fillStyle = plateGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal brushed-metal grain lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    for (let y = 12; y < h; y += 8) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    ctx.strokeStyle = '#364559';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    // Brass-stamped cockpit placard right beneath glare shield!
    ctx.fillStyle = '#e5cfa0';
    ctx.fillRect(156, 38, 174, 24);
    ctx.strokeStyle = '#6c5228';
    ctx.lineWidth = 2;
    ctx.strokeRect(156, 38, 174, 24);
    ctx.fillStyle = '#181410';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${flight.spec.code} · PYROSKIM`, 243, 50);

    // --- LEFT 6-PACK BACKLIT WARM-BRASS FLIGHT INSTRUMENTS ---
    const stallKt = flight.getStallSpeedKnots(damage);
    drawAirspeedGauge(ctx, 92, 152, 66, flight.airspeedKnots, stallKt, flight.spec.maxKnots, true);
    drawAttitudeGauge(ctx, 243, 152, 69, flight.pitch, flight.roll, true);
    drawAltimeterGauge(ctx, 394, 152, 66, flight.altitudeFeet, true);
    drawRpmFuelGauge(ctx, 92, 336, 66, flight.rpm, damage.engineTemp, true);
    drawHeadingGyroGauge(ctx, 243, 336, 69, flight.yaw, flight.headingDeg, true);
    drawVsiGauge(ctx, 394, 336, 66, flight.vsiFpm, true);

    // --- CENTER GLASS MFD: THERMAL WILDFIRE & ILS APPROACH RADAR ---
    const mx = 492, my = 56, mw = 250, mh = 374;
    ctx.fillStyle = '#04131c';
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = '#2cc8ea';
    ctx.lineWidth = 3;
    ctx.strokeRect(mx, my, mw, mh);

    ctx.fillStyle = '#53eaff';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('MFD · THERMAL & ILS RADAR', mx + 12, my + 22);

    const rcx = mx + mw * 0.5;
    const rcy = my + mh * 0.50;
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
      return [rcx + (dx * c + dz * s) * scale, rcy + (-dx * s + dz * c) * scale];
    };

    ctx.save();
    ctx.beginPath(); ctx.rect(mx + 4, my + 34, mw - 8, mh - 102); ctx.clip();
    const [lkx, lky] = toRadar(LAKE_ZONE.cx, LAKE_ZONE.cz);
    ctx.fillStyle = 'rgba(30, 175, 240, 0.35)';
    ctx.beginPath(); ctx.ellipse(lkx, lky, 22, 32, -flight.yaw, 0, Math.PI * 2); ctx.fill();

    for (const af of AIRFIELDS) {
      const [ax, ay] = toRadar(af.x, af.z);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(af.headingRad - flight.yaw);
      ctx.fillStyle = '#42f59b';
      ctx.fillRect(-3, -18, 6, 36);
      ctx.restore();
    }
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
    for (const gt of mission.gates) {
      if (gt.cleared) continue;
      const [gx, gy] = toRadar(gt.x, gt.z);
      ctx.strokeStyle = '#ffcf48';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(gx, gy, 7, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(rcx, rcy - 9); ctx.lineTo(rcx - 7, rcy + 7); ctx.lineTo(rcx + 7, rcy + 7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#092230';
    ctx.fillRect(mx + 6, my + mh - 64, mw - 12, 58);
    ctx.fillStyle = '#90ecff';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`SORTIE ${mission.sortie.number} · PAPI 2W / 2R`, mx + 14, my + mh - 42);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`WIND ${Math.round((windSample ? windSample.speed : 0) * 1.94)} KT · ${flight.gearDown ? 'GEAR DN' : 'GEAR UP'}`, mx + 14, my + mh - 18);

    // --- RIGHT SYSTEMS PANEL: BALLAST, FUEL, 6-PART WARNING ANNUNCIATORS ---
    const sx = 768, sy = 76, sw = 228;
    const drawBar = (y, label, frac, color, valueText) => {
      ctx.fillStyle = '#c8deee';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(label, sx, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(valueText, sx + sw, y);
      ctx.fillStyle = '#111924';
      ctx.fillRect(sx, y + 8, sw, 18);
      ctx.fillStyle = color;
      ctx.fillRect(sx + 2, y + 10, Math.max(0, (sw - 4) * clamp(frac, 0, 1)), 14);
      ctx.strokeStyle = '#405872';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx, y + 8, sw, 18);
    };

    drawBar(sy + 8, 'WATER BALLAST', flight.waterFill, flight.dropping ? '#ff5733' : '#26c6ff', `${Math.round(flight.getWaterMassKg())} KG`);
    drawBar(sy + 58, 'FUEL RESERVE', flight.fuelFill, flight.fuelFill < 0.22 ? '#ff4757' : '#2ed573', `${Math.round(flight.fuelFill * 100)}%`);
    drawBar(sy + 108, 'AIRFRAME (6-PT)', damage.hull, damage.hull < 0.7 ? '#ffb838' : '#4ee4a5', `${Math.round(damage.hull * 100)}%`);
    drawBar(sy + 158, 'OIL / ENG TEMP', damage.engineTemp, damage.thermalWarning ? '#ff5b37' : '#ffa502', `${Math.round(310 + damage.engineTemp * 540)}°C`);

    // Master Warning Annunciator Panel
    const lamps = [
      ['PAPI ON GS', true, '#2fe898'],
      ['FLAPS FULL', flight.flaps > 0.5, '#ffb838'],
      ['GEAR LOCK', flight.gearDown, '#2fe898'],
      ['R WING 78%', damage.parts.rightWing < 0.9, '#ff5938'],
      ['SCOOP RDY', flight.spec.canScoop, '#26d4ff'],
      ['STALL WARN', flight.stalling, '#ff3545'],
    ];
    for (let i = 0; i < lamps.length; i++) {
      const [txt, on, col] = lamps[i];
      const lx = sx + (i % 2) * 116;
      const ly = sy + 214 + Math.floor(i / 2) * 39;
      ctx.fillStyle = on ? col : '#151d27';
      ctx.fillRect(lx, ly, 110, 29);
      ctx.strokeStyle = on ? '#ffffff' : '#2c3a4c';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(lx, ly, 110, 29);
      ctx.fillStyle = on ? '#071018' : '#4b5e73';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(txt, lx + 55, ly + 15);
    }

    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.dashTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.canvas);
  }

  render(aspect, flight, mission, damage, windSample, weatherSystem, drawPbrMeshFn) {
    const gl = this.gl;
    this._updateDashboardTexture(flight, mission, damage, windSample);

    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);

    const proj = mat4Perspective(62 * DEG2RAD, aspect, 0.08, 20.0);
    const vib = Math.sin(flight.propAngle * 1.4) * 0.0016 * flight.rpm;
    const swayX = -flight.controls.roll * 0.024;
    const swayY = -flight.controls.pitch * 0.016 + vib;

    const frameModel = mat4Identity();
    frameModel[12] = swayX;
    frameModel[13] = swayY;
    drawPbrMeshFn(this.frameMesh, frameModel, proj);

    // Moving pilot yoke with gloved hands positioned clearly in lower-left foreground
    const yokeRoll = -flight.controls.roll * 0.52;
    const yokePitchZ = -0.74 - flight.controls.pitch * 0.055;
    const cr = Math.cos(yokeRoll);
    const sr = Math.sin(yokeRoll);
    const yokeModel = mat4Identity();
    yokeModel[0] = cr * 0.80;  yokeModel[1] = sr * 0.80;
    yokeModel[4] = -sr * 0.80; yokeModel[5] = cr * 0.80;
    yokeModel[10] = 0.80;
    yokeModel[12] = -0.26 + swayX;
    yokeModel[13] = -0.44 + swayY;
    yokeModel[14] = yokePitchZ;
    drawPbrMeshFn(this.yokeMesh, yokeModel, proj);

    const thAngle = -0.45 + flight.throttle * 0.85;
    const ct = Math.cos(thAngle);
    const st = Math.sin(thAngle);
    const leverModel = mat4Identity();
    leverModel[5] = ct * 0.82;  leverModel[6] = st * 0.82;
    leverModel[9] = -st * 0.82; leverModel[10] = ct * 0.82;
    leverModel[0] = 0.82;
    leverModel[12] = 0.34 + swayX;
    leverModel[13] = -0.49 + swayY;
    leverModel[14] = -0.74;
    drawPbrMeshFn(this.leverMesh, leverModel, proj);

    gl.useProgram(this.dashProgram);
    gl.bindVertexArray(this.dashVao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.dashTex);
    gl.uniform1i(this.uDashTex, 0);
    gl.uniformMatrix4fv(this.uProj, false, proj);
    gl.uniformMatrix4fv(this.uModel, false, frameModel);
    gl.uniform1f(this.uBacklight, 0.35 + weatherSystem.preset.nightFactor * 0.65);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
  }
}
