// Reflective ocean & alpine glacial lake surface with Beer-Lambert depth absorption,
// animated multi-wave normals, Fresnel sky/sun reflection, and amphibious scoop wake.

const WATER_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;

uniform mat4 uViewProj;
uniform mat4 uLightViewProj;

out vec3 vWorldPos;
out vec4 vLightPos;

void main() {
  vWorldPos = aPos;
  vLightPos = uLightViewProj * vec4(aPos, 1.0);
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

const WATER_FRAG = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec4 vLightPos;

out vec4 outColor;

uniform sampler2D uDepthMap;
uniform sampler2D uShadowMap;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uZenithColor;
uniform vec3 uHorizonColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uWaterDeep;
uniform vec3 uWaterShallow;
uniform float uTime;
uniform float uWorldHalf;
uniform float uTurb;
uniform float uLightningFlash;
uniform vec3 uAircraftPos;
uniform float uScooping;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float waveNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

vec3 waterNormal(vec2 p, float t, float chop) {
  float s1 = sin(p.x * 0.14 + t * 1.45 + p.y * 0.06) * 0.5;
  float s2 = cos(p.y * 0.19 - t * 1.18 + p.x * 0.09) * 0.4;
  float n1 = waveNoise(p * 0.11 + vec2(t * 0.35, -t * 0.24));
  float n2 = waveNoise(p * 0.28 - vec2(t * 0.52, t * 0.41));
  float eps = 0.45;
  float nx = (waveNoise((p + vec2(eps, 0.0)) * 0.11 + vec2(t * 0.35, -t * 0.24)) - n1) * 1.6
           + (waveNoise((p + vec2(eps, 0.0)) * 0.28 - vec2(t * 0.52, t * 0.41)) - n2) * 0.9
           + s1 * 0.06;
  float nz = (waveNoise((p + vec2(0.0, eps)) * 0.11 + vec2(t * 0.35, -t * 0.24)) - n1) * 1.6
           + (waveNoise((p + vec2(0.0, eps)) * 0.28 - vec2(t * 0.52, t * 0.41)) - n2) * 0.9
           + s2 * 0.06;
  float scale = 0.08 + chop * 0.14;
  return normalize(vec3(-nx * scale, 1.0, -nz * scale));
}

float sampleShadow(vec4 lightPos) {
  vec3 proj = lightPos.xyz / lightPos.w * 0.5 + 0.5;
  if (proj.x < 0.0 || proj.x > 1.0 || proj.y < 0.0 || proj.y > 1.0 || proj.z > 1.0) return 1.0;
  float current = proj.z - 0.0012;
  float d = texture(uShadowMap, proj.xy).r;
  return current > d ? 0.42 : 1.0;
}

void main() {
  vec2 uv = (vWorldPos.xz + uWorldHalf) / (uWorldHalf * 2.0);
  // Baked normalized depth (0 at shoreline, 1 at >= 24m depth)
  float depthNorm = (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0)
    ? texture(uDepthMap, uv).r
    : 1.0;
  float depthMeters = depthNorm * 24.0;

  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 N = waterNormal(vWorldPos.xz, uTime, uTurb);
  vec3 sunDir = normalize(uSunDir);

  // Beer-Lambert exponential depth absorption (shallow turquoise -> deep alpine sapphire)
  vec3 absorption = exp(-vec3(0.32, 0.12, 0.06) * depthMeters);
  vec3 bodyColor = mix(uWaterDeep, uWaterShallow, clamp(absorption.g * 0.95 + 0.08, 0.0, 1.0));

  // Planar-style sky & cloud reflection via Schlick Fresnel
  vec3 R = reflect(-V, N);
  float rElev = clamp(R.y, 0.0, 1.0);
  vec3 reflSky = mix(uHorizonColor * 1.08, uZenithColor * 1.15, pow(rElev, 0.52));
  // Subtle reflected cloud streaks
  float cloudRefl = waveNoise(vWorldPos.xz * 0.0045 + R.xz * 2.4 + vec2(uTime * 0.03, 0.0));
  reflSky += uSunColor * smoothstep(0.55, 0.85, cloudRefl) * 0.14;
  reflSky += vec3(0.55, 0.72, 1.1) * uLightningFlash * 0.65;

  float ndv = max(0.0, dot(N, V));
  float fresnel = 0.035 + 0.965 * pow(1.0 - ndv, 4.6);

  // Crisp glistening sun specular trail on water waves
  vec3 H = normalize(sunDir + V);
  float specTight = pow(max(0.0, dot(N, H)), 240.0) * 3.4;
  float specBroad = pow(max(0.0, dot(N, H)), 24.0) * 0.34;
  float shadow = sampleShadow(vLightPos);

  vec3 color = mix(bodyColor, reflSky, clamp(fresnel * 0.92, 0.05, 0.92));
  color += uSunColor * (specTight + specBroad) * shadow;

  // Crisp shoreline foam where terrain approaches sea level
  float shoreWave = sin(depthMeters * 2.8 - uTime * 3.2) * 0.5 + 0.5;
  float shoreFoam = (1.0 - smoothstep(0.2, 2.2, depthMeters)) * (0.45 + 0.55 * shoreWave);
  // Whitecap foam in stormy winds
  float whitecap = smoothstep(0.76, 0.94, waveNoise(vWorldPos.xz * 0.16 + vec2(uTime * 0.8, 0.0))) * uTurb * 0.42;

  // Dynamic amphibious hull skim wake around aircraft
  float scoopFoam = 0.0;
  if (uScooping > 0.05) {
    float dAir = length(vWorldPos.xz - uAircraftPos.xz);
    scoopFoam = exp(-dAir * 0.032) * (0.65 + 0.35 * sin(dAir * 0.9 - uTime * 14.0)) * uScooping;
  }

  float totalFoam = clamp(shoreFoam * 0.72 + whitecap + scoopFoam, 0.0, 1.0);
  color = mix(color, uHorizonColor * 0.4 + vec3(0.68, 0.74, 0.78), totalFoam);

  // Distance fog blending smoothly into sky horizon
  float dist = length(vWorldPos - uCamPos);
  float fog = 1.0 - exp(-pow(dist * uFogDensity, 1.45));
  color = mix(color, uFogColor, clamp(fog, 0.0, 0.96));

  // Soft shoreline alpha feathering
  float alpha = smoothstep(0.0, 0.35, depthMeters + 0.15);
  outColor = vec4(color, alpha);
}
`;

export class WaterRenderer {
  constructor(gl, compileProgram, terrain) {
    this.gl = gl;
    this.worldHalf = terrain.halfSize;
    this.program = compileProgram(WATER_VERT, WATER_FRAG, 'Water');
    this.u = {
      viewProj: gl.getUniformLocation(this.program, 'uViewProj'),
      lightViewProj: gl.getUniformLocation(this.program, 'uLightViewProj'),
      depthMap: gl.getUniformLocation(this.program, 'uDepthMap'),
      shadowMap: gl.getUniformLocation(this.program, 'uShadowMap'),
      camPos: gl.getUniformLocation(this.program, 'uCamPos'),
      sunDir: gl.getUniformLocation(this.program, 'uSunDir'),
      sunColor: gl.getUniformLocation(this.program, 'uSunColor'),
      zenithColor: gl.getUniformLocation(this.program, 'uZenithColor'),
      horizonColor: gl.getUniformLocation(this.program, 'uHorizonColor'),
      fogColor: gl.getUniformLocation(this.program, 'uFogColor'),
      fogDensity: gl.getUniformLocation(this.program, 'uFogDensity'),
      waterDeep: gl.getUniformLocation(this.program, 'uWaterDeep'),
      waterShallow: gl.getUniformLocation(this.program, 'uWaterShallow'),
      time: gl.getUniformLocation(this.program, 'uTime'),
      worldHalf: gl.getUniformLocation(this.program, 'uWorldHalf'),
      turb: gl.getUniformLocation(this.program, 'uTurb'),
      lightningFlash: gl.getUniformLocation(this.program, 'uLightningFlash'),
      aircraftPos: gl.getUniformLocation(this.program, 'uAircraftPos'),
      scooping: gl.getUniformLocation(this.program, 'uScooping'),
    };
    this._buildWaterPlane();
    this._bakeDepthTexture(terrain);
  }

  _buildWaterPlane() {
    const gl = this.gl;
    const ext = 6500;
    const verts = new Float32Array([
      -ext, 0, -ext,
      -ext, 0,  ext,
       ext, 0,  ext,
      -ext, 0, -ext,
       ext, 0,  ext,
       ext, 0, -ext,
    ]);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  _bakeDepthTexture(terrain) {
    const gl = this.gl;
    const size = 192;
    const pixels = new Uint8Array(size * size * 4);
    for (let j = 0; j < size; j++) {
      const z = -terrain.halfSize + (j / (size - 1)) * terrain.halfSize * 2;
      for (let i = 0; i < size; i++) {
        const x = -terrain.halfSize + (i / (size - 1)) * terrain.halfSize * 2;
        const h = terrain.getHeight(x, z);
        const depth = Math.max(0, Math.min(1, -h / 24.0));
        const val = Math.round(depth * 255);
        const idx = (j * size + i) * 4;
        pixels[idx] = val;
        pixels[idx + 1] = val;
        pixels[idx + 2] = val;
        pixels[idx + 3] = 255;
      }
    }
    this.depthTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.depthTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  render(viewProj, lightViewProj, shadowTex, camPos, weatherSystem, flight) {
    const gl = this.gl;
    const p = weatherSystem.preset;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.depthTex);
    gl.uniform1i(this.u.depthMap, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.uniform1i(this.u.shadowMap, 1);

    gl.uniformMatrix4fv(this.u.viewProj, false, viewProj);
    gl.uniformMatrix4fv(this.u.lightViewProj, false, lightViewProj);
    gl.uniform3fv(this.u.camPos, camPos);
    gl.uniform3fv(this.u.sunDir, p.sunDir);
    gl.uniform3fv(this.u.sunColor, p.sunColor);
    gl.uniform3fv(this.u.zenithColor, p.zenithColor);
    gl.uniform3fv(this.u.horizonColor, p.horizonColor);
    gl.uniform3fv(this.u.fogColor, p.fogColor);
    gl.uniform1f(this.u.fogDensity, p.fogDensity);
    gl.uniform3fv(this.u.waterDeep, p.waterDeepColor);
    gl.uniform3fv(this.u.waterShallow, p.waterShallowColor);
    gl.uniform1f(this.u.time, weatherSystem.time);
    gl.uniform1f(this.u.worldHalf, this.worldHalf);
    gl.uniform1f(this.u.turb, p.turbulence);
    gl.uniform1f(this.u.lightningFlash, weatherSystem.lightningFlash);
    gl.uniform3fv(this.u.aircraftPos, flight.pos);
    gl.uniform1f(this.u.scooping, flight.scooping || flight.onWater ? 1.0 : 0.0);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }
}
