// GPU-batched 3D volumetric particle & storm FX engine: wildfire flames, rising smoke plumes,
// cascading water/retardant drop curtain, lake skim spray, steam, rain streaks, and lightning bolts.

import { clamp, createRng } from './math.js';

const PARTICLE_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec3 aCenter;
layout(location = 2) in vec4 aColor;
layout(location = 3) in vec3 aParams; // x: size, y: rot, z: kind (0 smoke/water, 1 flame/ember, 2 rainstreak)

uniform mat4 uViewProj;
uniform vec3 uCamRight;
uniform vec3 uCamUp;

out vec2 vUv;
out vec4 vColor;
out float vKind;

void main() {
  float sz = aParams.x;
  float rot = aParams.y;
  float kind = aParams.z;
  float c = cos(rot);
  float s = sin(rot);
  vec2 rc = vec2(aCorner.x * c - aCorner.y * s, aCorner.x * s + aCorner.y * c);
  vec3 worldPos;
  if (kind > 1.5) {
    // Stretched vertical rain streak
    worldPos = aCenter + uCamRight * (aCorner.x * sz * 0.12) + vec3(0.18, 1.0, 0.08) * (aCorner.y * sz * 2.8);
  } else {
    worldPos = aCenter + uCamRight * (rc.x * sz) + uCamUp * (rc.y * sz);
  }
  vUv = aCorner * 0.5 + 0.5;
  vColor = aColor;
  vKind = kind;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}
`;

const PARTICLE_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
in vec4 vColor;
in float vKind;

out vec4 outColor;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float alpha = 0.0;
  vec3 col = vColor.rgb;

  if (vKind > 1.5) {
    // Crisp slanted rain streak
    float line = exp(-abs(p.x) * 5.0) * (1.0 - abs(p.y));
    alpha = line * vColor.a;
  } else if (vKind > 0.5) {
    // Sculpted flickering wildfire flame tongue (deep crimson-orange base -> warm amber core, crisp edges)
    if (r > 1.0) discard;
    float taper = smoothstep(0.95, 0.0, length(vec2(p.x * (1.35 + vUv.y * 0.9), p.y * 0.86)));
    float flicker = 0.80 + 0.20 * sin(p.x * 11.0 + vUv.y * 8.0);
    float core = exp(-r * r * 6.5);
    alpha = clamp(taper * flicker * vColor.a, 0.0, 0.95);
    col = mix(vec3(0.82, 0.10, 0.02), vColor.rgb, clamp(taper * 1.10, 0.0, 1.0));
    col = mix(col, vec3(1.85, 0.92, 0.20), core * 0.52);
  } else {
    // Soft volumetric billow (smoke, crimson fire-retardant curtain, white mist, steam)
    if (r > 1.0) discard;
    float puff = pow(max(0.0, 1.0 - r * r), 1.75);
    float billow = 0.80 + 0.20 * sin(p.x * 5.0 + p.y * 4.0);
    float topLit = 0.72 + 0.36 * vUv.y;
    col = vColor.rgb * topLit;
    alpha = puff * billow * vColor.a;
  }

  if (alpha < 0.012) discard;
  outColor = vec4(clamp(col, vec3(0.0), vec3(4.2)), clamp(alpha, 0.0, 1.0));
}
`;

const BOLT_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
uniform mat4 uViewProj;
void main() {
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

const BOLT_FRAG = `#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 outColor;
void main() {
  outColor = uColor;
}
`;

const MAX_PARTICLES = 2400;

export class ParticleSystem {
  constructor(gl, compileProgram) {
    this.gl = gl;
    this.rng = createRng(7717);
    this.particles = [];
    this.rainParticles = [];
    this.boltVertices = new Float32Array(720 * 3);
    this.boltVertexCount = 0;

    this.program = compileProgram(PARTICLE_VERT, PARTICLE_FRAG, 'Particles');
    this.u = {
      viewProj: gl.getUniformLocation(this.program, 'uViewProj'),
      camRight: gl.getUniformLocation(this.program, 'uCamRight'),
      camUp: gl.getUniformLocation(this.program, 'uCamUp'),
    };

    this.boltProgram = compileProgram(BOLT_VERT, BOLT_FRAG, 'LightningBolt');
    this.uBoltViewProj = gl.getUniformLocation(this.boltProgram, 'uViewProj');
    this.uBoltColor = gl.getUniformLocation(this.boltProgram, 'uColor');

    this._initBuffers();
  }

  _initBuffers() {
    const gl = this.gl;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);

    const quad = new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]);
    const quadVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Interleaved per-instance float buffer: center(3) + color(4) + params(3) = 10 floats
    this.instanceData = new Float32Array(MAX_PARTICLES * 10);
    this.instanceVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceVbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.instanceData.byteLength, gl.DYNAMIC_DRAW);

    const stride = 10 * 4;
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 0);
    gl.vertexAttribDivisor(1, 1);

    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 3 * 4);
    gl.vertexAttribDivisor(2, 1);

    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 3, gl.FLOAT, false, stride, 7 * 4);
    gl.vertexAttribDivisor(3, 1);
    gl.bindVertexArray(null);

    // Lightning bolt line-strip VAO
    this.boltVao = gl.createVertexArray();
    gl.bindVertexArray(this.boltVao);
    this.boltVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.boltVbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.boltVertices.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  clear() {
    this.particles.length = 0;
  }

  spawn(p) {
    if (this.particles.length >= MAX_PARTICLES - 260) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  emitSteamBurst(x, y, z) {
    for (let i = 0; i < 4; i++) {
      this.spawn({
        x: x + (this.rng() - 0.5) * 14,
        y: y + this.rng() * 6,
        z: z + (this.rng() - 0.5) * 14,
        vx: (this.rng() - 0.5) * 7,
        vy: 8 + this.rng() * 10,
        vz: (this.rng() - 0.5) * 7,
        size: 10 + this.rng() * 12,
        grow: 9,
        age: 0,
        life: 2.4 + this.rng() * 1.4,
        r: 0.94, g: 0.95, b: 0.98, a: 0.56,
        rot: this.rng() * Math.PI * 2,
        kind: 0,
        gravity: -1.5,
      });
    }
  }

  emitWaterDrop(flight) {
    const basis = flight.getBasis();
    const bay = flight.spec.dropBayOffset;
    const bx = flight.pos[0] + basis.right[0] * bay[0] + basis.up[0] * bay[1] - basis.forward[0] * bay[2];
    const by = flight.pos[1] + basis.right[1] * bay[0] + basis.up[1] * bay[1] - basis.forward[1] * bay[2];
    const bz = flight.pos[2] + basis.right[2] * bay[0] + basis.up[2] * bay[1] - basis.forward[2] * bay[2];

    for (let i = 0; i < 12; i++) {
      const isRetardant = this.rng() < 0.72;
      const spread = (this.rng() - 0.5) * 1.35;
      this.spawn({
        x: bx + basis.right[0] * spread + (this.rng() - 0.5) * 0.7,
        y: by - 0.8 - this.rng() * 1.1,
        z: bz + basis.right[2] * spread + (this.rng() - 0.5) * 0.7,
        vx: flight.vel[0] * 0.42 + (this.rng() - 0.5) * 2.2,
        vy: -16 - this.rng() * 10,
        vz: flight.vel[2] * 0.42 + (this.rng() - 0.5) * 2.2,
        size: 1.05 + this.rng() * 0.95,
        grow: 1.45,
        age: 0,
        life: 1.55 + this.rng() * 0.55,
        // Sleek vivid Phos-Chek vermilion-crimson liquid curtain + crisp aerated white mist (never puffy!)
        r: isRetardant ? 1.24 : 0.94,
        g: isRetardant ? 0.14 : 0.97,
        b: isRetardant ? 0.10 : 1.0,
        a: isRetardant ? 0.92 : 0.62,
        rot: this.rng() * Math.PI * 2,
        kind: 0,
        gravity: 22.0,
      });
    }
  }

  emitLakeScoopSpray(flight) {
    const basis = flight.getBasis();
    for (let i = 0; i < 6; i++) {
      const side = (this.rng() < 0.5 ? -1 : 1) * (1.5 + this.rng() * 2.5);
      this.spawn({
        x: flight.pos[0] + basis.right[0] * side - basis.forward[0] * 3.5,
        y: 1.2 + this.rng() * 1.4,
        z: flight.pos[2] + basis.right[2] * side - basis.forward[2] * 3.5,
        vx: flight.vel[0] * 0.25 + basis.right[0] * side * 3.2,
        vy: 6.5 + this.rng() * 6.5,
        vz: flight.vel[2] * 0.25 + basis.right[2] * side * 3.2,
        size: 3.8 + this.rng() * 3.5,
        grow: 8.0,
        age: 0,
        life: 1.4 + this.rng() * 0.7,
        r: 0.92, g: 0.96, b: 1.0, a: 0.65,
        rot: this.rng() * Math.PI * 2,
        kind: 0,
        gravity: 9.5,
      });
    }
  }

  rebuildLightningBolt(topPos, camRight = [1, 0, 0]) {
    // Multi-segment jagged storm lightning bolt with fine atmospheric forks
    let ptr = 0;
    const segments = 24;
    let x = topPos[0], y = topPos[1], z = topPos[2];
    const groundY = 12;
    const rng = createRng(Math.floor(topPos[0] * 17 + topPos[2] * 11 + 43));
    const pushQuad = (ax, ay, az, bx, by, bz, halfW) => {
      if (ptr + 18 > this.boltVertices.length) return;
      const rx = camRight[0] * halfW;
      const rz = camRight[2] * halfW;
      this.boltVertices[ptr++] = ax - rx; this.boltVertices[ptr++] = ay; this.boltVertices[ptr++] = az - rz;
      this.boltVertices[ptr++] = ax + rx; this.boltVertices[ptr++] = ay; this.boltVertices[ptr++] = az + rz;
      this.boltVertices[ptr++] = bx + rx; this.boltVertices[ptr++] = by; this.boltVertices[ptr++] = bz + rz;
      this.boltVertices[ptr++] = ax - rx; this.boltVertices[ptr++] = ay; this.boltVertices[ptr++] = az - rz;
      this.boltVertices[ptr++] = bx + rx; this.boltVertices[ptr++] = by; this.boltVertices[ptr++] = bz + rz;
      this.boltVertices[ptr++] = bx - rx; this.boltVertices[ptr++] = by; this.boltVertices[ptr++] = bz - rz;
    };
    let driftX = 0, driftZ = 0;
    for (let i = 1; i <= segments; i++) {
      const f = i / segments;
      driftX = driftX * 0.65 + (rng() - 0.5) * 34;
      driftZ = driftZ * 0.65 + (rng() - 0.5) * 28;
      const nx = topPos[0] + driftX * Math.sin(f * Math.PI);
      const ny = topPos[1] * (1 - f) + groundY * f;
      const nz = topPos[2] + driftZ * Math.sin(f * Math.PI);
      pushQuad(x, y, z, nx, ny, nz, 2.3 - f * 1.1);
      if (i === 5 || i === 10 || i === 15) {
        let bx = nx, by = ny, bz = nz;
        const dirX = (i === 10 ? 1 : -1) * (18 + rng() * 24);
        const dirZ = (rng() - 0.5) * 24;
        for (let b = 0; b < 4; b++) {
          const bnx = bx + dirX * 0.45 + (rng() - 0.5) * 14;
          const bny = by - 22 - rng() * 14;
          const bnz = bz + dirZ * 0.45 + (rng() - 0.5) * 14;
          pushQuad(bx, by, bz, bnx, bny, bnz, 1.15 - b * 0.22);
          bx = bnx; by = bny; bz = bnz;
        }
      }
      x = nx; y = ny; z = nz;
    }
    this.boltVertexCount = ptr / 3;
  }

  update(dt, flight, fires, weatherSystem, terrain) {
    const preset = weatherSystem.preset;
    const wx = preset.windBase[0];
    const wz = preset.windBase[2];

    // Emit roaring 3D wildfire flames, dark smoke columns & glowing embers
    for (let i = 0; i < fires.length; i++) {
      const f = fires[i];
      if (f.intensity <= 0.03) continue;
      // Crisp crimson-orange wildfire flames hugging the burning treeline (sharp silhouette, never fuzzy!)
      const flameCount = Math.ceil(f.intensity * 2);
      for (let k = 0; k < flameCount; k++) {
        const ang = this.rng() * Math.PI * 2;
        const dist = Math.sqrt(this.rng()) * f.radius * 0.74;
        const fx = f.x + Math.cos(ang) * dist;
        const fz = f.z + Math.sin(ang) * dist;
        const fy = terrain.getHeight(fx, fz);
        this.spawn({
          x: fx,
          y: fy + 1.8 + this.rng() * 3.0,
          z: fz,
          vx: wx * 0.20 + (this.rng() - 0.5) * 2.5,
          vy: 7.5 + this.rng() * 7.5 * f.intensity,
          vz: wz * 0.20 + (this.rng() - 0.5) * 2.5,
          size: 2.5 + this.rng() * 2.8 * f.intensity,
          grow: -1.1,
          age: 0,
          life: 0.58 + this.rng() * 0.34,
          r: 1.52, g: 0.24 + this.rng() * 0.20, b: 0.03, a: 0.90,
          rot: (this.rng() - 0.5) * 0.25,
          kind: 1,
          gravity: -3.8,
        });
      }

      // Towering dramatic charcoal wildfire smoke columns curling cleanly upward into the alpine sky
      if (this.rng() < 0.78) {
        const ang = this.rng() * Math.PI * 2;
        const dist = this.rng() * f.radius * 0.58;
        const sx = f.x + Math.cos(ang) * dist;
        const sz = f.z + Math.sin(ang) * dist;
        const sy = terrain.getHeight(sx, sz);
        const warmUnder = this.rng() < 0.24;
        this.spawn({
          x: sx,
          y: sy + 14 + this.rng() * 10,
          z: sz,
          vx: wx * 0.55 + (this.rng() - 0.5) * 3.5,
          vy: 18 + this.rng() * 11 * f.intensity,
          vz: wz * 0.55 + (this.rng() - 0.5) * 3.5,
          size: 9.5 + this.rng() * 7.5,
          grow: 6.2,
          age: 0,
          life: 4.4 + this.rng() * 2.2,
          r: warmUnder ? 0.42 : 0.08,
          g: warmUnder ? 0.16 : 0.09,
          b: warmUnder ? 0.08 : 0.11,
          a: 0.68,
          rot: this.rng() * Math.PI * 2,
          kind: 0,
          gravity: -1.4,
        });
      }

      // Rising hot ember sparks (tight crisp glowing flecks)
      if (this.rng() < 0.35) {
        const ang = this.rng() * Math.PI * 2;
        const dist = this.rng() * f.radius * 0.8;
        this.spawn({
          x: f.x + Math.cos(ang) * dist,
          y: f.y + 6 + this.rng() * 14,
          z: f.z + Math.sin(ang) * dist,
          vx: wx * 0.8 + (this.rng() - 0.5) * 11,
          vy: 14 + this.rng() * 16,
          vz: wz * 0.8 + (this.rng() - 0.5) * 11,
          size: 0.9 + this.rng() * 1.0,
          grow: -0.25,
          age: 0,
          life: 1.5 + this.rng() * 1.0,
          r: 2.5, g: 0.95, b: 0.18, a: 0.9,
          rot: 0,
          kind: 1,
          gravity: -2.0,
        });
      }
    }

    // Active water drop & lake scoop effects
    if (flight.dropping) {
      this.emitWaterDrop(flight);
    }
    if (flight.scooping || flight.onWater) {
      this.emitLakeScoopSpray(flight);
    }

    // Sleek fine wingtip condensation ribbons during crisp banking turns (never thick tubes!)
    if (!flight.onGround && Math.abs(flight.roll) > 0.14 && flight.airspeedKnots > 75) {
      const basis = flight.getBasis();
      for (const tip of flight.spec.wingtipOffsets) {
        const tx = flight.pos[0] + basis.right[0] * tip[0] + basis.up[0] * tip[1] - basis.forward[0] * tip[2];
        const ty = flight.pos[1] + basis.right[1] * tip[0] + basis.up[1] * tip[1] - basis.forward[1] * tip[2];
        const tz = flight.pos[2] + basis.right[2] * tip[0] + basis.up[2] * tip[1] - basis.forward[2] * tip[2];
        this.spawn({
          x: tx, y: ty, z: tz,
          vx: wx * 0.10, vy: 0, vz: wz * 0.10,
          size: 0.42, grow: 0.48, age: 0, life: 0.65,
          r: 0.96, g: 0.98, b: 1.0, a: 0.22,
          rot: 0, kind: 0, gravity: 0,
        });
      }
    }

    // Advance particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.size = Math.max(0.5, p.size + p.grow * dt);
      p.rot += dt * 0.35;
    }

    // Rebuild lightning bolt geometry if storm lightning is active
    if (weatherSystem.lightningFlash > 0.1) {
      this.rebuildLightningBolt(weatherSystem.lightningPos);
    } else {
      this.boltVertexCount = 0;
    }
  }

  render(viewProj, camPos, camRight, camUp, weatherSystem) {
    const gl = this.gl;
    const rainOn = weatherSystem.preset.rainIntensity > 0.05;

    // 1. Render 3D forked lightning ribbon in storm weather
    if (weatherSystem.lightningFlash > 0.12) {
      this.rebuildLightningBolt(weatherSystem.lightningPos, camRight);
      if (this.boltVertexCount > 0) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.depthMask(false);
        gl.useProgram(this.boltProgram);
        gl.bindVertexArray(this.boltVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.boltVbo);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.boltVertices.subarray(0, this.boltVertexCount * 3));
        gl.uniformMatrix4fv(this.uBoltViewProj, false, viewProj);
        const glow = 2.0 + weatherSystem.lightningFlash * 2.6;
        gl.uniform4f(this.uBoltColor, 0.72 * glow, 0.88 * glow, 1.35 * glow, clamp(weatherSystem.lightningFlash, 0, 1));
        gl.drawArrays(gl.TRIANGLES, 0, this.boltVertexCount);
        gl.bindVertexArray(null);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    }

    // 2. Pack alpha-blended particles (smoke, water drop, steam, spray, rain) and additive flames separately
    const fillBatch = (kindFilter, includeRain) => {
      let count = 0;
      const data = this.instanceData;
      for (let i = 0; i < this.particles.length && count < MAX_PARTICLES; i++) {
        const p = this.particles[i];
        if ((p.kind === 1) !== kindFilter) continue;
        const lifeT = p.age / p.life;
        const fade = Math.sin(clamp(lifeT, 0, 1) * Math.PI);
        const alpha = p.a * fade;
        if (alpha <= 0.01) continue;
        const off = count * 10;
        data[off] = p.x;
        data[off + 1] = p.y;
        data[off + 2] = p.z;
        data[off + 3] = p.r;
        data[off + 4] = p.g;
        data[off + 5] = p.b;
        data[off + 6] = alpha;
        data[off + 7] = p.size;
        data[off + 8] = p.rot;
        data[off + 9] = p.kind;
        count++;
      }

      if (includeRain && rainOn) {
        const rainCount = 210;
        const t = weatherSystem.time;
        for (let r = 0; r < rainCount && count < MAX_PARTICLES; r++) {
          const rx = ((r * 37.3 + Math.sin(r) * 19) % 120) - 60;
          const rz = ((r * 53.7 + Math.cos(r * 2.1) * 23) % 120) - 60;
          const ry = ((((r * 19.1 - t * 62) % 70) + 70) % 70) - 25;
          const off = count * 10;
          data[off] = camPos[0] + rx;
          data[off + 1] = camPos[1] + ry;
          data[off + 2] = camPos[2] + rz;
          data[off + 3] = 0.72;
          data[off + 4] = 0.84;
          data[off + 5] = 0.98;
          data[off + 6] = 0.34 * weatherSystem.preset.rainIntensity;
          data[off + 7] = 1.65;
          data[off + 8] = 0;
          data[off + 9] = 2;
          count++;
        }
      }
      return count;
    };

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.uniformMatrix4fv(this.u.viewProj, false, viewProj);
    gl.uniform3fv(this.u.camRight, camRight);
    gl.uniform3fv(this.u.camUp, camUp);
    gl.depthMask(false);
    gl.enable(gl.BLEND);

    // Pass A: Volumetric smoke, water/retardant drop curtain, spray, steam, rain
    const alphaCount = fillBatch(false, true);
    if (alphaCount > 0) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instanceData.subarray(0, alphaCount * 10));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, alphaCount);
    }

    // Pass B: Alpha-blended rich orange-gold wildfire flames & glowing embers (never overflows into blinding white!)
    const addCount = fillBatch(true, false);
    if (addCount > 0) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instanceData.subarray(0, addCount * 10));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, addCount);
    }

    gl.bindVertexArray(null);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
}
