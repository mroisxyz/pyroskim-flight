// Fullscreen Rayleigh/Mie sky dome and raymarched Perlin-Worley volumetric clouds for PYROSKIM.

const SKY_VERT = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.9999, 1.0);
}
`;

const SKY_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSunGlowColor;
uniform vec3 uZenithColor;
uniform vec3 uHorizonColor;
uniform vec3 uCloudTint;
uniform float uTime;
uniform float uCloudCoverage;
uniform float uCloudDensity;
uniform float uCloudDarkness;
uniform float uNightFactor;
uniform float uLightningFlash;
uniform vec3 uLightningPos;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float valueNoise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
      mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x),
      f.y
    ),
    mix(
      mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
      mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x),
      f.y
    ),
    f.z
  );
}

// Perlin-Worley hybrid volumetric cloud FBM
float cloudFbm(vec3 p) {
  float n = 0.0;
  float amp = 0.52;
  for (int i = 0; i < 4; i++) {
    float v = valueNoise3(p);
    // Worley-style billowing ridge sharpening
    float billow = 1.0 - abs(v * 2.0 - 1.0);
    n += amp * mix(v, billow * billow, 0.42);
    p = p * 2.04 + vec3(13.7, 7.3, 19.1);
    amp *= 0.48;
  }
  return n;
}

float sampleCloudDensity(vec3 pos, float hFrac) {
  vec3 q = pos * vec3(0.00072, 0.0017, 0.00072) + vec3(uTime * 0.014, 0.0, -uTime * 0.008);
  float base = cloudFbm(q);
  float detail = valueNoise3(q * 3.1 + vec3(4.2, 1.9, 8.7));
  float sculpted = base - (1.0 - detail) * 0.16;
  float heightProfile = smoothstep(0.0, 0.20, hFrac) * (1.0 - smoothstep(0.58, 1.0, hFrac));
  float thresh = mix(0.62, 0.30, uCloudCoverage);
  float d = smoothstep(thresh, thresh + 0.24, sculpted) * heightProfile;
  return d * uCloudDensity;
}

float hgPhase(float cosTheta, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (4.0 * 3.14159 * pow(max(0.05, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  vec4 farClip = uInvViewProj * vec4(ndc, 1.0, 1.0);
  vec3 worldFar = farClip.xyz / farClip.w;
  vec3 rd = normalize(worldFar - uCamPos);

  float elev = clamp(rd.y, 0.0, 1.0);
  vec3 sunDir = normalize(uSunDir);
  float sunDot = dot(rd, sunDir);

  // Rayleigh + Mie atmospheric gradient
  vec3 sky = mix(uHorizonColor, uZenithColor, pow(elev, 0.56));
  // Warm horizon atmospheric scatter band
  float horizonBand = exp(-abs(rd.y) * 9.5);
  sky += uSunGlowColor * horizonBand * (0.28 + 0.35 * max(0.0, sunDot));

  // Mie solar aureole + crisp HDR sun disc
  float mie = pow(max(0.0, sunDot), 7.0) * 0.48 + pow(max(0.0, sunDot), 64.0) * 1.15;
  sky += uSunGlowColor * mie * (1.0 - uNightFactor * 0.72);
  float sunDisc = smoothstep(0.9991, 0.9997, sunDot) * (1.0 - uNightFactor * 0.85);
  sky += uSunColor * sunDisc * 4.5;

  // Faint stars in twilight/storm upper zenith
  if (uNightFactor > 0.35 && rd.y > 0.08) {
    vec3 starCell = floor(rd * 260.0);
    float s = hash31(starCell);
    float starMask = smoothstep(0.9965, 0.9995, s) * smoothstep(0.08, 0.42, rd.y) * (uNightFactor - 0.35);
    sky += vec3(0.85, 0.92, 1.0) * starMask * 1.6;
  }

  // Raymarch volumetric cloud deck between y = 260m and y = 690m for rich visible cumulus layers
  if (rd.y > 0.01) {
    float cBottom = 260.0;
    float cTop = 690.0;
    float t0 = max(0.0, (cBottom - uCamPos.y) / rd.y);
    float t1 = max(t0, (cTop - uCamPos.y) / rd.y);
    t1 = min(t1, 7800.0);

    if (t1 > t0 + 10.0 && t0 < 6800.0) {
      const int STEPS = 20;
      float dt = (t1 - t0) / float(STEPS);
      float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      float t = t0 + dt * jitter;

      float trans = 1.0;
      vec3 lightAccum = vec3(0.0);
      float phase = mix(hgPhase(sunDot, 0.65), hgPhase(sunDot, -0.22), 0.35);

      for (int i = 0; i < STEPS; i++) {
        vec3 p = uCamPos + rd * t;
        float hFrac = clamp((p.y - cBottom) / (cTop - cBottom), 0.0, 1.0);
        float dens = sampleCloudDensity(p, hFrac);

        if (dens > 0.006) {
          vec3 sp = p + sunDir * 105.0;
          float shFrac = clamp((sp.y - cBottom) / (cTop - cBottom), 0.0, 1.0);
          float sDens = sampleCloudDensity(sp, shFrac);
          float beer = exp(-sDens * (2.2 + uCloudDarkness * 2.6));
          float powder = 1.0 - exp(-dens * 2.8);
          float sunLit = mix(beer, beer * (0.42 + 1.45 * powder), 0.58);

          vec3 cloudBottomCol = mix(uZenithColor * 0.45, uHorizonColor * 0.38, 0.45);
          vec3 cloudTopCol = mix(uHorizonColor * 0.72, uZenithColor * 1.15 + vec3(0.22), 0.55);
          vec3 ambientCloud = mix(cloudBottomCol, cloudTopCol, hFrac);
          vec3 directCloud = uSunColor * uCloudTint * (0.32 + 1.18 * phase) * sunLit;

          if (uLightningFlash > 0.01) {
            float lDist = length(p - uLightningPos);
            float lGlow = exp(-lDist * 0.0022) * uLightningFlash;
            directCloud += vec3(0.62, 0.80, 1.30) * lGlow * 2.6;
          }

          vec3 col = ambientCloud * (1.0 - uCloudDarkness * 0.48) + directCloud;
          float alpha = 1.0 - exp(-dens * dt * 0.0062);
          lightAccum += trans * col * alpha;
          trans *= (1.0 - alpha);
          if (trans < 0.03) break;
        }
        t += dt;
      }

      float cloudDistFade = exp(-t0 * 0.00016);
      vec3 finalCloud = mix(uHorizonColor * (1.0 - trans), lightAccum, cloudDistFade);
      sky = sky * trans + finalCloud;
    }
  } else {
    sky = mix(uHorizonColor, uHorizonColor * 0.52, clamp(-rd.y * 4.5, 0.0, 1.0));
  }

  outColor = vec4(clamp(sky, vec3(0.0), vec3(10.0)), 1.0);
}
`;

export class VolumetricSkyRenderer {
  constructor(gl, compileProgram) {
    this.gl = gl;
    this.program = compileProgram(SKY_VERT, SKY_FRAG, 'VolumetricSky');
    this.vao = gl.createVertexArray();
    this.u = {
      invViewProj: gl.getUniformLocation(this.program, 'uInvViewProj'),
      camPos: gl.getUniformLocation(this.program, 'uCamPos'),
      sunDir: gl.getUniformLocation(this.program, 'uSunDir'),
      sunColor: gl.getUniformLocation(this.program, 'uSunColor'),
      sunGlowColor: gl.getUniformLocation(this.program, 'uSunGlowColor'),
      zenithColor: gl.getUniformLocation(this.program, 'uZenithColor'),
      horizonColor: gl.getUniformLocation(this.program, 'uHorizonColor'),
      cloudTint: gl.getUniformLocation(this.program, 'uCloudTint'),
      time: gl.getUniformLocation(this.program, 'uTime'),
      cloudCoverage: gl.getUniformLocation(this.program, 'uCloudCoverage'),
      cloudDensity: gl.getUniformLocation(this.program, 'uCloudDensity'),
      cloudDarkness: gl.getUniformLocation(this.program, 'uCloudDarkness'),
      nightFactor: gl.getUniformLocation(this.program, 'uNightFactor'),
      lightningFlash: gl.getUniformLocation(this.program, 'uLightningFlash'),
      lightningPos: gl.getUniformLocation(this.program, 'uLightningPos'),
    };
  }

  render(invViewProj, camPos, weatherSystem) {
    const gl = this.gl;
    const p = weatherSystem.preset;
    gl.depthMask(false);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.uniformMatrix4fv(this.u.invViewProj, false, invViewProj);
    gl.uniform3fv(this.u.camPos, camPos);
    gl.uniform3fv(this.u.sunDir, p.sunDir);
    gl.uniform3fv(this.u.sunColor, p.sunColor);
    gl.uniform3fv(this.u.sunGlowColor, p.sunGlowColor);
    gl.uniform3fv(this.u.zenithColor, p.zenithColor);
    gl.uniform3fv(this.u.horizonColor, p.horizonColor);
    gl.uniform3fv(this.u.cloudTint, p.cloudTint);
    gl.uniform1f(this.u.time, weatherSystem.time);
    gl.uniform1f(this.u.cloudCoverage, p.cloudCoverage);
    gl.uniform1f(this.u.cloudDensity, p.cloudDensity);
    gl.uniform1f(this.u.cloudDarkness, p.cloudDarkness);
    gl.uniform1f(this.u.nightFactor, p.nightFactor);
    gl.uniform1f(this.u.lightningFlash, weatherSystem.lightningFlash);
    gl.uniform3fv(this.u.lightningPos, weatherSystem.lightningPos);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
  }
}
