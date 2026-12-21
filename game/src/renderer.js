// Photorealistic WebGL2 HDR rendering pipeline for PYROSKIM:
// 2048px PCF directional shadow map, Cook-Torrance GGX PBR shader, triplanar terrain with
// micro-bump & wildfire burn scars, instanced 3D pine forest, airfields with live PAPI glideslope
// lights, volumetric sky/clouds, Beer-Lambert water, 3D particles, true 3D cockpit, and 2-pass
// separable HDR bloom with ACES Filmic tone mapping.

import {
  clamp,
  DEG2RAD,
  mat4FromBasisAndPos,
  mat4Identity,
  mat4Invert,
  mat4LookAt,
  mat4Multiply,
  mat4Ortho,
  mat4Perspective,
  mat4TranslateRotateScale,
  v3Add,
  v3Normalize,
  v3Scale,
  v3Sub,
} from './math.js';
import { AIRFRAMES, buildAirframeMeshes, MeshBuilder } from './airframes.js';
import { AIRFIELDS, LIGHTHOUSE_POS } from './terrain.js';
import { VolumetricSkyRenderer } from './clouds.js';
import { WaterRenderer } from './water.js';
import { ParticleSystem } from './particles.js';
import { Cockpit3DRenderer } from './cockpit3d.js';

const SHADOW_SIZE = 2048;

const SHADOW_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
uniform mat4 uLightViewProj;
uniform mat4 uModel;
void main() {
  gl_Position = uLightViewProj * uModel * vec4(aPos, 1.0);
}
`;

const SHADOW_FRAG = `#version 300 es
precision highp float;
void main() {}
`;

const TERRAIN_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;

uniform mat4 uViewProj;
uniform mat4 uLightViewProj;

out vec3 vWorldPos;
out vec3 vNormal;
out vec4 vLightPos;

void main() {
  vWorldPos = aPos;
  vNormal = aNormal;
  vLightPos = uLightViewProj * vec4(aPos, 1.0);
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

const TERRAIN_FRAG = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in vec4 vLightPos;

out vec4 outColor;

uniform sampler2D uShadowMap;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAmbientSky;
uniform vec3 uAmbientGround;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uValleyMistColor;
uniform float uValleyMistDensity;
uniform float uLightningFlash;
uniform float uTime;
uniform int uFireCount;
uniform vec4 uFires[6]; // xyz: pos, w: intensity

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float triplanarDetail(vec3 p, vec3 n, float scale) {
  vec3 w = pow(abs(n), vec3(4.0));
  w /= max(0.001, w.x + w.y + w.z);
  float nx = noise2(p.yz * scale);
  float ny = noise2(p.xz * scale);
  float nz = noise2(p.xy * scale);
  return nx * w.x + ny * w.y + nz * w.z;
}

float sampleShadowPCF(vec4 lightPos, vec3 N, vec3 L) {
  vec3 proj = lightPos.xyz / lightPos.w * 0.5 + 0.5;
  if (proj.x < 0.001 || proj.x > 0.999 || proj.y < 0.001 || proj.y > 0.999 || proj.z > 0.999) return 1.0;
  float bias = max(0.0018 * (1.0 - dot(N, L)), 0.00055);
  vec2 texel = vec2(1.0 / 2048.0);
  float lit = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      float d = texture(uShadowMap, proj.xy + vec2(float(x), float(y)) * texel).r;
      lit += (proj.z - bias <= d) ? 1.0 : 0.0;
    }
  }
  return lit / 9.0;
}

void main() {
  vec3 N = normalize(vNormal);
  float h = vWorldPos.y;
  float slope = 1.0 - N.y;

  // Triplanar micro-bump & multi-frequency surface variation (natural organic rock instead of uniform stripes)
  float dFine = triplanarDetail(vWorldPos, N, 0.095);
  float dMed = triplanarDetail(vWorldPos, N, 0.024);
  float strata = sin(vWorldPos.y * 0.14 + dMed * 6.5 + dFine * 3.0) * 0.5 + 0.5;

  // Micro-bump normal perturbation for crisp rock/turf relief
  vec3 bump = vec3(
    triplanarDetail(vWorldPos + vec3(1.5, 0.0, 0.0), N, 0.095) - dFine,
    0.0,
    triplanarDetail(vWorldPos + vec3(0.0, 0.0, 1.5), N, 0.095) - dFine
  );
  // Blend smooth interpolated normal with crisp faceted screen-space normal so alpine slopes & cliffs pop!
  vec3 flatN = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
  N = normalize(mix(N, flatN, 0.34));
  N = normalize(N - bump * (0.36 + slope * 0.72));

  // Rich stylized-photoreal alpine biome palette: sunlit meadows, emerald valleys, warm terraced fields & slate crags
  float dMicro = triplanarDetail(vWorldPos, N, 0.24);
  float terrace = smoothstep(0.32, 0.68, fract(h * 0.032 + dMed * 0.8));
  vec3 wetShore = vec3(0.46, 0.38, 0.26) * (0.85 + 0.25 * dFine); // Crisp golden-pebble caldera lakeshore!
  vec3 pineGrass = mix(vec3(0.08, 0.26, 0.10), vec3(0.18, 0.38, 0.14), dMed) * (0.86 + 0.28 * dMicro);
  vec3 dryMeadow = mix(vec3(0.34, 0.36, 0.14), vec3(0.46, 0.34, 0.16), terrace * 0.5 + dFine * 0.5) * (0.88 + 0.22 * dMicro);
  vec3 granite = mix(vec3(0.19, 0.20, 0.24), vec3(0.42, 0.40, 0.39), dFine * 0.45 + strata * 0.35 + dMed * 0.20);
  vec3 snow = vec3(0.92, 0.95, 1.0) * (0.94 + 0.06 * dMicro);

  vec3 albedo = mix(pineGrass, dryMeadow, smoothstep(0.46, 0.80, dMed));
  albedo = mix(wetShore, albedo, smoothstep(0.6, 6.5, h));
  float cliffMask = smoothstep(0.14, 0.42, slope + (dMed - 0.5) * 0.14);
  albedo = mix(albedo, granite, cliffMask);
  float snowMask = smoothstep(115.0, 172.0, h + (dMed - 0.5) * 28.0) * (1.0 - smoothstep(0.38, 0.66, slope));
  albedo = mix(albedo, snow, snowMask);

  // Wildfire burn scars & glowing ground embers around active fire cells
  vec3 fireLight = vec3(0.0);
  float charMask = 0.0;
  float emberGlow = 0.0;
  for (int i = 0; i < 6; i++) {
    if (i >= uFireCount) break;
    vec3 fp = uFires[i].xyz;
    float inten = uFires[i].w;
    float dist = length(vWorldPos.xz - fp.xz);
    float scar = (1.0 - smoothstep(14.0, 72.0, dist + (dMed - 0.5) * 26.0));
    charMask = max(charMask, scar * clamp(inten + 0.35, 0.0, 1.0));
    if (inten > 0.03) {
      float flicker = 0.85 + 0.15 * sin(uTime * 11.0 + float(i) * 2.3 + dFine * 6.0);
      float atten = exp(-dist * 0.017) * inten * flicker;
      fireLight += vec3(3.4, 1.15, 0.25) * atten * (0.45 + 0.55 * max(0.0, N.y));
      float cracks = smoothstep(0.58, 0.86, dFine) * (1.0 - smoothstep(6.0, 42.0, dist));
      emberGlow += cracks * inten * flicker * 2.4;
    }
  }
  albedo = mix(albedo, vec3(0.06, 0.055, 0.05), clamp(charMask * 0.88, 0.0, 0.9));

  // Direct sunlight + PCF shadows + hemisphere sky/ground ambient
  vec3 L = normalize(uSunDir);
  vec3 V = normalize(uCamPos - vWorldPos);
  float ndl = max(0.0, dot(N, L));
  float shadow = sampleShadowPCF(vLightPos, N, L);
  vec3 hemi = mix(uAmbientGround, uAmbientSky, N.y * 0.5 + 0.5);
  hemi += vec3(0.45, 0.60, 0.95) * uLightningFlash * 0.55;

  // Subtle specular sheen on snow and wet rock
  vec3 H = normalize(L + V);
  float specPower = mix(18.0, 54.0, snowMask);
  float specStr = mix(0.04, 0.26, snowMask) + (1.0 - smoothstep(0.0, 6.0, h)) * 0.16;
  float spec = pow(max(0.0, dot(N, H)), specPower) * specStr * shadow;

  vec3 color = albedo * (hemi + uSunColor * ndl * shadow + fireLight) + uSunColor * spec;
  color += vec3(2.8, 0.72, 0.14) * emberGlow;

  // Distance fog + height-dependent valley aerial perspective mist
  float dist = length(vWorldPos - uCamPos);
  float distFog = 1.0 - exp(-pow(max(0.0, dist * uFogDensity), 1.38));
  float valleyBand = exp(-max(0.0, h - 10.0) * 0.015) * (1.0 - exp(-dist * 0.00085)) * uValleyMistDensity;
  color = mix(color, uValleyMistColor, clamp(valleyBand, 0.0, 0.75));
  color = mix(color, uFogColor, clamp(distFog, 0.0, 0.95));

  outColor = vec4(clamp(color, vec3(0.0), vec3(8.0)), 1.0);
}
`;

const PBR_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in vec3 aMat; // x: metallic, y: roughness, z: emissive

uniform mat4 uViewProj;
uniform mat4 uModel;
uniform mat4 uLightViewProj;

out vec3 vWorldPos;
out vec3 vLocalPos;
out vec3 vNormal;
out vec3 vColor;
out vec3 vMat;
out vec4 vLightPos;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vLocalPos = aPos;
  vNormal = normalize(mat3(uModel) * aNormal);
  vColor = aColor;
  vMat = aMat;
  vLightPos = uLightViewProj * wp;
  gl_Position = uViewProj * wp;
}
`;

const PBR_FRAG = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vLocalPos;
in vec3 vNormal;
in vec3 vColor;
in vec3 vMat;
in vec4 vLightPos;

out vec4 outColor;

uniform sampler2D uShadowMap;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAmbientSky;
uniform vec3 uAmbientGround;
uniform vec3 uHorizonColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uLightningFlash;
uniform float uApplyFog;
uniform int uFireCount;
uniform vec4 uFires[6];

const float PI = 3.14159265;

float sampleShadowPCF(vec4 lightPos, vec3 N, vec3 L) {
  vec3 proj = lightPos.xyz / lightPos.w * 0.5 + 0.5;
  if (proj.x < 0.001 || proj.x > 0.999 || proj.y < 0.001 || proj.y > 0.999 || proj.z > 0.999) return 1.0;
  float bias = max(0.0014 * (1.0 - dot(N, L)), 0.0004);
  vec2 texel = vec2(1.0 / 2048.0);
  float lit = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      float d = texture(uShadowMap, proj.xy + vec2(float(x), float(y)) * texel).r;
      lit += (proj.z - bias <= d) ? 1.0 : 0.0;
    }
  }
  return lit / 9.0;
}

// Cook-Torrance GGX PBR BRDF
vec3 pbrDirect(vec3 N, vec3 V, vec3 L, vec3 lightCol, vec3 albedo, float metallic, float roughness) {
  vec3 H = normalize(V + L);
  float ndl = max(dot(N, L), 0.0);
  float ndv = max(dot(N, V), 0.001);
  float ndh = max(dot(N, H), 0.0);
  float hdv = max(dot(H, V), 0.0);

  float a = roughness * roughness;
  float a2 = a * a;
  float denomD = (ndh * ndh * (a2 - 1.0) + 1.0);
  float D = a2 / max(0.0001, PI * denomD * denomD);

  float k = (roughness + 1.0) * (roughness + 1.0) / 8.0;
  float gV = ndv / (ndv * (1.0 - k) + k);
  float gL = ndl / (ndl * (1.0 - k) + k);
  float G = gV * gL;

  vec3 F0 = mix(vec3(0.04), albedo, metallic);
  vec3 F = F0 + (1.0 - F0) * pow(clamp(1.0 - hdv, 0.0, 1.0), 5.0);

  vec3 spec = (D * G * F) / max(0.001, 4.0 * ndv * ndl);
  vec3 kD = (vec3(1.0) - F) * (1.0 - metallic);
  return (kD * albedo / PI + spec) * lightCol * ndl;
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(uSunDir);

  // Crisp riveted aviation panel-line seams & subtle dark-silhouette rim definition so every aircraft looks built!
  float panelLine = smoothstep(0.93, 0.99, abs(sin(vLocalPos.z * 3.4))) * 0.14
                  + smoothstep(0.94, 0.995, abs(sin(vLocalPos.x * 2.8))) * 0.11;
  vec3 albedo = vColor * (1.0 - panelLine * (1.0 - step(0.5, vMat.z)));
  float metallic = clamp(vMat.x, 0.0, 1.0);
  float roughness = clamp(vMat.y + panelLine * 0.25, 0.06, 0.96);
  float emissive = vMat.z;

  float shadow = uApplyFog > 0.5 ? sampleShadowPCF(vLightPos, N, L) : 1.0;

  // Direct sun Cook-Torrance GGX lighting
  vec3 color = pbrDirect(N, V, L, uSunColor * shadow, albedo, metallic, roughness);

  // Dynamic wildfire orange under-glow on aircraft belly & nearby structures
  if (uApplyFog > 0.5) {
    for (int i = 0; i < 6; i++) {
      if (i >= uFireCount) break;
      vec3 toFire = uFires[i].xyz - vWorldPos;
      float d = length(toFire);
      float inten = uFires[i].w;
      if (inten > 0.05 && d < 320.0) {
        vec3 fl = toFire / max(1.0, d);
        float atten = exp(-d * 0.011) * inten;
        color += pbrDirect(N, V, fl, vec3(3.2, 1.05, 0.24) * atten, albedo, metallic, roughness);
      }
    }
  }

  // Sky / Ground hemisphere IBL + glossy reflection for canopy glass & metallic skins
  vec3 R = reflect(-V, N);
  vec3 envRefl = mix(uAmbientGround * 1.15, mix(uHorizonColor, uAmbientSky * 1.6, clamp(R.y * 1.4, 0.0, 1.0)), smoothstep(-0.2, 0.25, R.y));
  envRefl += vec3(0.55, 0.72, 1.15) * uLightningFlash * 0.65;
  vec3 F0 = mix(vec3(0.04), albedo, metallic);
  float ndv = max(dot(N, V), 0.0);
  vec3 Fenv = F0 + (max(vec3(1.0 - roughness), F0) - F0) * pow(1.0 - ndv, 4.5);
  vec3 hemiDiffuse = mix(uAmbientGround, uAmbientSky, N.y * 0.5 + 0.5) * albedo * (1.0 - metallic);

  color += hemiDiffuse * 0.92 + envRefl * Fenv * (1.0 - roughness * 0.55);
  // Subtle handcrafted architectural contour darkening at grazing edges (zero flat plastic look at thumbnail size!)
  float rimInk = smoothstep(0.30, 0.05, ndv) * (1.0 - step(0.4, emissive));
  color *= (1.0 - rimInk * 0.36);
  color += vColor * emissive;

  if (uApplyFog > 0.5) {
    float dist = length(vWorldPos - uCamPos);
    float fog = 1.0 - exp(-pow(max(0.0, dist * uFogDensity), 1.4));
    color = mix(color, uFogColor, clamp(fog, 0.0, 0.92));
  }

  outColor = vec4(clamp(color, vec3(0.0), vec3(8.0)), 1.0);
}
`;

const TREE_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in vec4 aInstPosScale; // xyz pos, w scale
layout(location = 4) in vec2 aInstRotHue;   // x rot, y hueShift

uniform mat4 uViewProj;
uniform float uTime;

out vec3 vWorldPos;
out vec3 vNormal;
out vec3 vColor;

void main() {
  float c = cos(aInstRotHue.x);
  float s = sin(aInstRotHue.x);
  vec3 p = aPos * aInstPosScale.w;
  // Subtle wind sway near tree crown
  float sway = sin(uTime * 1.8 + aInstPosScale.x * 0.05 + aInstPosScale.z * 0.05) * max(0.0, aPos.y - 2.0) * 0.04;
  vec3 rp = vec3(p.x * c - p.z * s + sway, p.y, p.x * s + p.z * c);
  vec3 rn = vec3(aNormal.x * c - aNormal.z * s, aNormal.y, aNormal.x * s + aNormal.z * c);
  vWorldPos = aInstPosScale.xyz + rp;
  vNormal = normalize(rn);
  // Blend deep alpine emerald conifer foliage with warm golden-amber alpine larches
  if (aInstRotHue.y > 0.30 && aPos.y > 2.8) {
    vColor = mix(vec3(0.76, 0.44, 0.08), vec3(0.92, 0.62, 0.14), clamp((aInstRotHue.y - 0.30) * 2.5, 0.0, 1.0));
  } else {
    vColor = aColor * (1.0 + vec3(aInstRotHue.y * 0.5, aInstRotHue.y, -aInstRotHue.y * 0.4));
  }
  gl_Position = uViewProj * vec4(vWorldPos, 1.0);
}
`;

const TREE_FRAG = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in vec3 vColor;

out vec4 outColor;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAmbientSky;
uniform vec3 uAmbientGround;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform int uFireCount;
uniform vec4 uFires[6];

void main() {
  vec3 N = normalize(vNormal);
  vec3 L = normalize(uSunDir);
  float ndl = max(0.0, dot(N, L));
  vec3 hemi = mix(uAmbientGround, uAmbientSky, N.y * 0.5 + 0.5);

  vec3 col = vColor;
  vec3 fireGlow = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    if (i >= uFireCount) break;
    float d = length(vWorldPos.xz - uFires[i].xz);
    float inten = uFires[i].w;
    if (d < 85.0) {
      float charAmt = (1.0 - smoothstep(12.0, 56.0, d)) * clamp(inten + 0.25, 0.0, 1.0);
      col = mix(col, vec3(0.09, 0.06, 0.05), charAmt * 0.85);
      fireGlow += vec3(3.0, 1.0, 0.2) * exp(-d * 0.032) * inten;
    }
  }

  vec3 lit = col * (hemi + uSunColor * ndl * 0.85 + fireGlow);
  float dist = length(vWorldPos - uCamPos);
  float fog = 1.0 - exp(-pow(dist * uFogDensity, 1.4));
  lit = mix(lit, uFogColor, clamp(fog, 0.0, 0.94));
  outColor = vec4(lit, 1.0);
}
`;

const FULLSCREEN_VERT = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const BLOOM_EXTRACT_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uSceneTex;
void main() {
  vec3 c = texture(uSceneTex, vUv).rgb;
  // Guard against any non-finite texels so bloom never produces black NaN blocks
  if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0);
  c = clamp(c, vec3(0.0), vec3(8.0));
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float soft = smoothstep(1.32, 2.35, lum);
  outColor = vec4(c * soft, 1.0);
}
`;

const BLOOM_BLUR_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uTex;
uniform vec2 uDir;
void main() {
  vec3 sum = texture(uTex, vUv).rgb * 0.227027;
  vec2 d1 = uDir * 1.384615;
  vec2 d2 = uDir * 3.230769;
  sum += texture(uTex, vUv + d1).rgb * 0.316216;
  sum += texture(uTex, vUv - d1).rgb * 0.316216;
  sum += texture(uTex, vUv + d2).rgb * 0.070270;
  sum += texture(uTex, vUv - d2).rgb * 0.070270;
  outColor = vec4(sum, 1.0);
}
`;

const COMPOSITE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uSceneTex;
uniform sampler2D uBloomTex;
uniform float uBloomStrength;
uniform float uExposure;

vec3 acesFilmic(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec3 hdr = texture(uSceneTex, vUv).rgb;
  vec3 bloom = texture(uBloomTex, vUv).rgb;
  if (any(isnan(hdr)) || any(isinf(hdr))) hdr = vec3(0.0);
  if (any(isnan(bloom)) || any(isinf(bloom))) bloom = vec3(0.0);
  vec3 col = (clamp(hdr, vec3(0.0), vec3(12.0)) + clamp(bloom, vec3(0.0), vec3(4.0)) * uBloomStrength) * uExposure;
  col = acesFilmic(col);
  // Subtle cinematic edge vignette that keeps instruments clean
  vec2 q = vUv - 0.5;
  float vig = 1.0 - dot(q, q) * 0.28;
  col *= clamp(vig, 0.75, 1.0);
  // sRGB gamma
  col = pow(max(vec3(0.0), col), vec3(1.0 / 2.2));
  outColor = vec4(col, 1.0);
}
`;

export class WebGL2FlightRenderer {
  constructor(canvas, terrain, subsystems = {}) {
    this.canvas = canvas;
    this.terrain = terrain;
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    if (!gl) {
      throw new Error('WebGL2 is required to render PYROSKIM.');
    }
    this.gl = gl;
    this.hasFloatColor = !!gl.getExtension('EXT_color_buffer_float');
    gl.getExtension('OES_texture_float_linear');

    this.width = canvas.width || 1280;
    this.height = canvas.height || 720;

    this.compileProgram = this.compileProgram.bind(this);
    this.uploadPbrMesh = this.uploadPbrMesh.bind(this);

    this._initPrograms();
    this._initShadowMap();
    this._initPostFBOs(this.width, this.height);
    this._uploadTerrain(terrain);
    this._uploadForest(terrain);
    this._buildAirfieldStructures();
    this._buildLakesideVillage(terrain);
    this._buildGateMesh();
    this._buildAllAirframes();

    const SkyCtor = subsystems.VolumetricSkyRenderer || VolumetricSkyRenderer;
    const WaterCtor = subsystems.WaterRenderer || WaterRenderer;
    const ParticleCtor = subsystems.ParticleSystem || ParticleSystem;
    const CockpitCtor = subsystems.Cockpit3DRenderer || Cockpit3DRenderer;
    this.sky = new SkyCtor(gl, this.compileProgram);
    this.water = new WaterCtor(gl, this.compileProgram, terrain);
    this.particles = new ParticleCtor(gl, this.compileProgram);
    this.cockpit = new CockpitCtor(gl, this.compileProgram, this.uploadPbrMesh);
    this.fsVao = gl.createVertexArray();
  }

  compileProgram(vertSrc, fragSrc, label) {
    const gl = this.gl;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(sh);
        throw new Error(`${label} shader compile error: ${log}`);
      }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, vertSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(`${label} program link error: ${gl.getProgramInfoLog(prog)}`);
    }
    return prog;
  }

  _initPrograms() {
    const gl = this.gl;
    this.shadowProg = this.compileProgram(SHADOW_VERT, SHADOW_FRAG, 'Shadow');
    this.uShadow = {
      lightViewProj: gl.getUniformLocation(this.shadowProg, 'uLightViewProj'),
      model: gl.getUniformLocation(this.shadowProg, 'uModel'),
    };

    this.terrainProg = this.compileProgram(TERRAIN_VERT, TERRAIN_FRAG, 'Terrain');
    this.uTerrain = {
      viewProj: gl.getUniformLocation(this.terrainProg, 'uViewProj'),
      lightViewProj: gl.getUniformLocation(this.terrainProg, 'uLightViewProj'),
      shadowMap: gl.getUniformLocation(this.terrainProg, 'uShadowMap'),
      camPos: gl.getUniformLocation(this.terrainProg, 'uCamPos'),
      sunDir: gl.getUniformLocation(this.terrainProg, 'uSunDir'),
      sunColor: gl.getUniformLocation(this.terrainProg, 'uSunColor'),
      ambientSky: gl.getUniformLocation(this.terrainProg, 'uAmbientSky'),
      ambientGround: gl.getUniformLocation(this.terrainProg, 'uAmbientGround'),
      fogColor: gl.getUniformLocation(this.terrainProg, 'uFogColor'),
      fogDensity: gl.getUniformLocation(this.terrainProg, 'uFogDensity'),
      valleyMistColor: gl.getUniformLocation(this.terrainProg, 'uValleyMistColor'),
      valleyMistDensity: gl.getUniformLocation(this.terrainProg, 'uValleyMistDensity'),
      lightningFlash: gl.getUniformLocation(this.terrainProg, 'uLightningFlash'),
      time: gl.getUniformLocation(this.terrainProg, 'uTime'),
      fireCount: gl.getUniformLocation(this.terrainProg, 'uFireCount'),
      fires: gl.getUniformLocation(this.terrainProg, 'uFires'),
    };

    this.pbrProg = this.compileProgram(PBR_VERT, PBR_FRAG, 'PBR');
    this.uPbr = {
      viewProj: gl.getUniformLocation(this.pbrProg, 'uViewProj'),
      model: gl.getUniformLocation(this.pbrProg, 'uModel'),
      lightViewProj: gl.getUniformLocation(this.pbrProg, 'uLightViewProj'),
      shadowMap: gl.getUniformLocation(this.pbrProg, 'uShadowMap'),
      camPos: gl.getUniformLocation(this.pbrProg, 'uCamPos'),
      sunDir: gl.getUniformLocation(this.pbrProg, 'uSunDir'),
      sunColor: gl.getUniformLocation(this.pbrProg, 'uSunColor'),
      ambientSky: gl.getUniformLocation(this.pbrProg, 'uAmbientSky'),
      ambientGround: gl.getUniformLocation(this.pbrProg, 'uAmbientGround'),
      horizonColor: gl.getUniformLocation(this.pbrProg, 'uHorizonColor'),
      fogColor: gl.getUniformLocation(this.pbrProg, 'uFogColor'),
      fogDensity: gl.getUniformLocation(this.pbrProg, 'uFogDensity'),
      lightningFlash: gl.getUniformLocation(this.pbrProg, 'uLightningFlash'),
      applyFog: gl.getUniformLocation(this.pbrProg, 'uApplyFog'),
      fireCount: gl.getUniformLocation(this.pbrProg, 'uFireCount'),
      fires: gl.getUniformLocation(this.pbrProg, 'uFires'),
    };

    this.treeProg = this.compileProgram(TREE_VERT, TREE_FRAG, 'Forest');
    this.uTree = {
      viewProj: gl.getUniformLocation(this.treeProg, 'uViewProj'),
      time: gl.getUniformLocation(this.treeProg, 'uTime'),
      camPos: gl.getUniformLocation(this.treeProg, 'uCamPos'),
      sunDir: gl.getUniformLocation(this.treeProg, 'uSunDir'),
      sunColor: gl.getUniformLocation(this.treeProg, 'uSunColor'),
      ambientSky: gl.getUniformLocation(this.treeProg, 'uAmbientSky'),
      ambientGround: gl.getUniformLocation(this.treeProg, 'uAmbientGround'),
      fogColor: gl.getUniformLocation(this.treeProg, 'uFogColor'),
      fogDensity: gl.getUniformLocation(this.treeProg, 'uFogDensity'),
      fireCount: gl.getUniformLocation(this.treeProg, 'uFireCount'),
      fires: gl.getUniformLocation(this.treeProg, 'uFires'),
    };

    this.bloomExtractProg = this.compileProgram(FULLSCREEN_VERT, BLOOM_EXTRACT_FRAG, 'BloomExtract');
    this.uExtractScene = gl.getUniformLocation(this.bloomExtractProg, 'uSceneTex');

    this.bloomBlurProg = this.compileProgram(FULLSCREEN_VERT, BLOOM_BLUR_FRAG, 'BloomBlur');
    this.uBlurTex = gl.getUniformLocation(this.bloomBlurProg, 'uTex');
    this.uBlurDir = gl.getUniformLocation(this.bloomBlurProg, 'uDir');

    this.compositeProg = this.compileProgram(FULLSCREEN_VERT, COMPOSITE_FRAG, 'Composite');
    this.uCompScene = gl.getUniformLocation(this.compositeProg, 'uSceneTex');
    this.uCompBloom = gl.getUniformLocation(this.compositeProg, 'uBloomTex');
    this.uCompBloomStrength = gl.getUniformLocation(this.compositeProg, 'uBloomStrength');
    this.uCompExposure = gl.getUniformLocation(this.compositeProg, 'uExposure');
  }

  _initShadowMap() {
    const gl = this.gl;
    this.shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  _createColorTarget(w, h, withDepth) {
    const gl = this.gl;
    const internal = this.hasFloatColor ? gl.RGBA16F : gl.RGBA8;
    const type = this.hasFloatColor ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, gl.RGBA, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

    let depthRb = null;
    if (withDepth) {
      depthRb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, depthRb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRb);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fbo, tex, depthRb, w, h };
  }

  _initPostFBOs(w, h) {
    const bw = Math.max(128, Math.floor(w / 2));
    const bh = Math.max(72, Math.floor(h / 2));
    this.hdrTarget = this._createColorTarget(w, h, true);
    this.bloomA = this._createColorTarget(bw, bh, false);
    this.bloomB = this._createColorTarget(bw, bh, false);
  }

  resize(w, h) {
    if (w <= 0 || h <= 0) return;
    if (this.width === w && this.height === h) return;
    this.width = w;
    this.height = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this._initPostFBOs(w, h);
  }

  uploadPbrMesh(data) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const bindAttr = (loc, arr, size) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    bindAttr(0, data.positions, 3);
    bindAttr(1, data.normals, 3);
    bindAttr(2, data.colors, 3);
    bindAttr(3, data.materials, 3);

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: data.indices.length };
  }

  _uploadTerrain(terrain) {
    const gl = this.gl;
    const geo = terrain.buildTerrainGeometry();
    this.terrainVao = gl.createVertexArray();
    gl.bindVertexArray(this.terrainVao);

    const vboP = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vboP);
    gl.bufferData(gl.ARRAY_BUFFER, geo.positions, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    const vboN = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vboN);
    gl.bufferData(gl.ARRAY_BUFFER, geo.normals, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    this.terrainIndexCount = geo.indices.length;
  }

  _uploadForest(terrain) {
    const gl = this.gl;
    // Procedural multi-tiered 3D alpine conifer tree prototype
    const b = new MeshBuilder();
    const trunk = [0.24, 0.16, 0.10];
    const pineA = [0.09, 0.21, 0.10];
    const pineB = [0.12, 0.26, 0.12];
    const pineC = [0.15, 0.30, 0.15];
    b.addBox(0, 2.2, 0, 0.9, 4.6, 0.9, trunk);

    const addConeTier = (y0, y1, r, col) => {
      const segs = 6;
      const apex = [0, y1, 0];
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        const p0 = [Math.cos(a0) * r, y0, Math.sin(a0) * r];
        const p1 = [Math.cos(a1) * r, y0, Math.sin(a1) * r];
        b.addTri(p1, p0, apex, col);
      }
    };
    addConeTier(3.2, 9.6, 4.4, pineA);
    addConeTier(6.8, 13.4, 3.4, pineB);
    addConeTier(10.5, 16.8, 2.2, pineC);
    const proto = b.finalize();

    this.treeVao = gl.createVertexArray();
    gl.bindVertexArray(this.treeVao);

    const bind = (loc, arr, size) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    bind(0, proto.positions, 3);
    bind(1, proto.normals, 3);
    bind(2, proto.colors, 3);

    const trees = terrain.trees;
    this.treeInstanceCount = trees.length;
    const posScale = new Float32Array(trees.length * 4);
    const rotHue = new Float32Array(trees.length * 2);
    for (let i = 0; i < trees.length; i++) {
      const t = trees[i];
      posScale[i * 4] = t.x;
      posScale[i * 4 + 1] = t.y;
      posScale[i * 4 + 2] = t.z;
      posScale[i * 4 + 3] = t.scale;
      rotHue[i * 2] = t.rot;
      rotHue[i * 2 + 1] = t.hueShift;
    }

    const bufPS = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufPS);
    gl.bufferData(gl.ARRAY_BUFFER, posScale, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(3, 1);

    const bufRH = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufRH);
    gl.bufferData(gl.ARRAY_BUFFER, rotHue, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 2, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(4, 1);

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, proto.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    this.treeIndexCount = proto.indices.length;
  }

  _buildAirfieldStructures() {
    this.airfieldMeshes = [];
    this.papiLightMeshes = {
      red: this.uploadPbrMesh((() => {
        const b = new MeshBuilder();
        b.addBox(0, 0.85, 0, 2.4, 1.4, 1.4, [0.14, 0.16, 0.19], [0.4, 0.5, 0]);
        b.addBox(0, 0.98, 0, 2.1, 1.05, 1.65, [1.0, 0.14, 0.08], [0, 0.1, 6.2]);
        return b.finalize();
      })()),
      white: this.uploadPbrMesh((() => {
        const b = new MeshBuilder();
        b.addBox(0, 0.85, 0, 2.4, 1.4, 1.4, [0.14, 0.16, 0.19], [0.4, 0.5, 0]);
        b.addBox(0, 0.98, 0, 2.1, 1.05, 1.65, [1.0, 0.98, 0.90], [0, 0.1, 6.6]);
        return b.finalize();
      })()),
    };

    const mAsphalt = [0.06, 0.84, 0];
    const mConcrete = [0.08, 0.78, 0];
    const mPaint = [0.08, 0.65, 0.04];
    const mMetal = [0.55, 0.36, 0];

    for (const af of AIRFIELDS) {
      const b = new MeshBuilder();
      const L = af.length;
      const W = af.width;
      const halfL = L * 0.5;
      const halfW = W * 0.5;

      if (af.isWaterStrip) {
        // Mirror Dock Water Strip W-01: floating high-vis orange/white seaplane lane buoys
        for (let z = -halfL; z <= halfL; z += 75) {
          b.addBox(-halfW * 0.5, 0.7, z, 2.2, 1.6, 2.2, [0.98, 0.42, 0.10], mPaint);
          b.addBox(-halfW * 0.5, 1.8, z, 0.9, 0.9, 0.9, [1.0, 0.92, 0.65], [0, 0.1, 3.8]);
          b.addBox( halfW * 0.5, 0.7, z, 2.2, 1.6, 2.2, [0.98, 0.42, 0.10], mPaint);
          b.addBox( halfW * 0.5, 1.8, z, 0.9, 0.9, 0.9, [1.0, 0.92, 0.65], [0, 0.1, 3.8]);
        }
        const model = mat4TranslateRotateScale([af.x, 0.0, af.z], af.headingRad, 0, 0);
        this.airfieldMeshes.push({ airfield: af, mesh: this.uploadPbrMesh(b.finalize()), model });
        continue;
      }

      // Main paved asphalt runway slab & shoulder border
      b.addBox(0, 0.18, 0, W + 8, 0.36, L + 14, [0.22, 0.23, 0.24], mConcrete);
      b.addBox(0, 0.25, 0, W, 0.30, L, [0.10, 0.11, 0.12], mAsphalt);

      // Painted white threshold piano keys + BIG BOLD geometric runway numbers ("09" / "27") readable from cockpit!
      for (const end of [-1, 1]) {
        const tz = end * (halfL - 16);
        for (let k = -4; k <= 4; k++) {
          if (k === 0) continue;
          b.addBox(k * 3.4, 0.44, tz, 2.1, 0.05, 22, [0.98, 0.99, 0.96], [0.05, 0.5, 0.14]);
        }
        // Extra-bold painted runway threshold numeral block ("09") so cockpit short-final pops unmistakably!
        const nz = end * (halfL - 44);
        const mNum = [0.05, 0.5, 0.14];
        // Left digit "0"
        b.addBox(-7.4, 0.445, nz, 1.6, 0.05, 17.5, [0.98, 0.99, 0.96], mNum);
        b.addBox(-1.8, 0.445, nz, 1.6, 0.05, 17.5, [0.98, 0.99, 0.96], mNum);
        b.addBox(-4.6, 0.445, nz - 7.9, 7.2, 0.05, 1.8, [0.98, 0.99, 0.96], mNum);
        b.addBox(-4.6, 0.445, nz + 7.9, 7.2, 0.05, 1.8, [0.98, 0.99, 0.96], mNum);
        // Right digit "9"
        b.addBox(2.2, 0.445, nz - 3.9, 1.6, 0.05, 9.5, [0.98, 0.99, 0.96], mNum);
        b.addBox(7.8, 0.445, nz, 1.6, 0.05, 17.5, [0.98, 0.99, 0.96], mNum);
        b.addBox(5.0, 0.445, nz - 7.9, 7.2, 0.05, 1.8, [0.98, 0.99, 0.96], mNum);
        b.addBox(5.0, 0.445, nz, 7.2, 0.05, 1.8, [0.98, 0.99, 0.96], mNum);
        b.addBox(5.0, 0.445, nz + 7.9, 7.2, 0.05, 1.8, [0.98, 0.99, 0.96], mNum);

        b.addBox(-9.0, 0.44, end * (halfL - 76), 4.0, 0.05, 24, [0.96, 0.97, 0.94], mNum);
        b.addBox( 9.0, 0.44, end * (halfL - 76), 4.0, 0.05, 24, [0.96, 0.97, 0.94], mNum);
      }

      // Dashed centerline stripes along full runway
      for (let z = -halfL + 44; z <= halfL - 44; z += 26) {
        b.addBox(0, 0.43, z, 0.95, 0.04, 14, [0.94, 0.94, 0.92], mPaint);
      }
      // Side edge white stripes
      b.addBox(-halfW + 1.2, 0.43, 0, 0.75, 0.04, L - 10, [0.88, 0.89, 0.88], mPaint);
      b.addBox( halfW - 1.2, 0.43, 0, 0.75, 0.04, L - 10, [0.88, 0.89, 0.88], mPaint);

      // Bright HDR runway edge lights, green threshold lights, and approach lead-in rabbit lights
      for (let z = -halfL; z <= halfL; z += 36) {
        const isLastZone = Math.abs(z) > halfL - 75;
        const edgeCol = isLastZone ? [1.0, 0.74, 0.22] : [0.95, 0.97, 1.0];
        b.addBox(-halfW - 2.4, 0.85, z, 0.95, 0.95, 0.95, edgeCol, [0, 0.1, 4.2]);
        b.addBox( halfW + 2.4, 0.85, z, 0.95, 0.95, 0.95, edgeCol, [0, 0.1, 4.2]);
      }
      for (const end of [-1, 1]) {
        for (let x = -halfW + 3; x <= halfW - 3; x += 6) {
          b.addBox(x, 0.85, end * (halfL + 2), 0.95, 0.95, 0.95, [0.16, 1.0, 0.46], [0, 0.1, 4.6]);
        }
        // Extended approach centerline lead-in strobe bars
        for (let s = 1; s <= 4; s++) {
          const az = end * (halfL + s * 32);
          b.addBox(0, 1.05, az, s === 2 ? 12 : 3.2, 0.9, 0.9, [1.0, 0.96, 0.86], [0, 0.1, 5.0]);
        }
      }

      // Hangar, apron tarmac, fire-retardant tanks & Air Traffic Control tower
      if (af.hasHangar) {
        const ax = af.apronOffset[1]; // Lateral side of runway
        const az = af.apronOffset[0];
        // Concrete apron pad + taxiway connector + yellow parking lines
        b.addBox(ax, 0.24, az, 96, 0.30, 128, [0.28, 0.29, 0.30], mConcrete);
        b.addBox(ax * 0.5, 0.24, az + 24, Math.abs(ax), 0.30, 22, [0.16, 0.17, 0.18], mAsphalt);
        b.addBox(ax * 0.5, 0.42, az + 24, Math.abs(ax) - 4, 0.04, 0.7, [0.96, 0.76, 0.12], mPaint);
        b.addBox(ax - 8, 0.42, az, 0.7, 0.04, 58, [0.96, 0.76, 0.12], mPaint);

        // Warm open-bay wooden/red-timber & steel fire-base hangar with glowing interior lamps & sliding barn doors!
        const hx = ax + 34;
        const hz = az - 4;
        // Back wall + side walls + warm illuminated hangar interior backdrop (no flat black rectangle!)
        b.addBox(hx + 15.5, 8.2, hz, 2.5, 16.4, 46, [0.46, 0.34, 0.22], mConcrete); // Warm wood-lit interior back wall
        b.addBox(hx + 13.8, 5.2, hz, 0.6, 5.4, 22, [0.22, 0.24, 0.28], mMetal); // Tool pegboard wall
        b.addBox(hx, 8.2, hz - 22, 34, 16.4, 2.2, [0.74, 0.22, 0.14], mMetal); // Vermilion north side wall
        b.addBox(hx, 8.2, hz + 22, 34, 16.4, 2.2, [0.74, 0.22, 0.14], mMetal); // Vermilion south side wall
        b.addBox(hx, 17.5, hz, 37.5, 2.6, 49.5, [0.76, 0.20, 0.14], mMetal); // Vermilion fire-base roof fascia
        b.addBox(hx - 17.1, 14.4, hz, 0.6, 1.4, 46.5, [0.96, 0.72, 0.12], mPaint); // Amber safety beam
        b.addBox(hx - 16.6, 6.2, hz - 20.5, 1.2, 12.2, 8.5, [0.68, 0.18, 0.12], mMetal); // Open sliding red hangar door L
        b.addBox(hx - 16.6, 6.2, hz + 20.5, 1.2, 12.2, 8.5, [0.68, 0.18, 0.12], mMetal); // Open sliding red hangar door R
        // Glowing warm-gold hanging industrial hangar bay lamps + workbench inside!
        for (const lz of [-11, 0, 11]) {
          b.addBox(hx - 4, 13.8, hz + lz, 2.4, 0.9, 2.4, [1.0, 0.86, 0.48], [0, 0.2, 5.2]);
          b.addBox(hx + 6, 13.8, hz + lz, 2.4, 0.9, 2.4, [1.0, 0.82, 0.44], [0, 0.2, 4.6]);
        }
        // Spare emerald-and-gold aircraft wing resting on a rolling workshop mechanic dolly on the apron!
        b.addBox(ax + 2, 1.25, az + 14, 10.5, 0.45, 2.2, [0.14, 0.44, 0.24], mPaint);
        b.addBox(ax + 2, 1.28, az + 14, 2.2, 0.48, 2.25, [0.96, 0.72, 0.12], mPaint);
        b.addBox(ax + 2, 0.55, az + 14, 6.4, 0.45, 1.8, [0.24, 0.27, 0.31], mMetal); // Rolling dolly frame
        // Crisp painted apron safety box lines around parked aircraft
        b.addBox(ax - 12, 0.42, az + 26, 48, 0.04, 0.8, [0.96, 0.76, 0.12], mPaint);
        b.addBox(ax - 12, 0.42, az - 24, 48, 0.04, 0.8, [0.96, 0.76, 0.12], mPaint);

        // Control Tower with glowing cyan observation cab + red roof obstruction beacon
        const tx = ax + 24;
        const tz = az + 46;
        b.addBox(tx, 10.5, tz, 9.5, 21, 9.5, [0.58, 0.59, 0.56], mConcrete);
        b.addBox(tx, 23.0, tz, 13.0, 4.4, 13.0, [0.16, 0.65, 0.86], [0.5, 0.15, 1.65]);
        b.addBox(tx, 26.0, tz, 14.2, 1.6, 14.2, [0.22, 0.24, 0.28], mMetal);
        b.addBox(tx, 29.0, tz, 1.0, 4.2, 1.0, [0.75, 0.78, 0.82], mMetal);
        b.addBox(tx, 31.6, tz, 1.5, 1.5, 1.5, [1.0, 0.16, 0.12], [0, 0.1, 5.2]);

        // Red & white wildfire retardant storage tanks beside hangar
        for (let t = 0; t < 3; t++) {
          const sx = ax + 26;
          const sz = az - 44 - t * 12;
          b.addBox(sx, 5.2, sz, 7.6, 10.4, 7.6, t === 1 ? [0.86, 0.20, 0.14] : [0.88, 0.88, 0.86], mMetal);
          b.addBox(sx, 10.8, sz, 8.0, 0.8, 8.0, [0.94, 0.72, 0.14], mMetal);
        }

        // Orange-and-white airfield windsock pole
        b.addBox(ax - 36, 4.8, az + 32, 0.45, 9.6, 0.45, [0.84, 0.84, 0.84], mMetal);
        b.addBox(ax - 33.8, 9.0, az + 32, 4.2, 1.2, 1.2, [0.98, 0.42, 0.10], [0.1, 0.6, 0.15]);

        // Apron ground-crew fire-boss mechanics, fuel bowser truck & yellow tow tractor so the hangar feels alive!
        b.addBox(ax + 8, 1.1, az - 18, 3.4, 1.5, 5.2, [0.95, 0.72, 0.12], mMetal); // Tow tug body
        b.addBox(ax + 8, 2.2, az - 17, 2.4, 1.2, 2.4, [0.15, 0.18, 0.22], mMetal); // Tug cab
        // Red & white AvGas / Phos-Chek refueling bowser truck parked by hangar edge
        b.addBox(ax + 12, 1.6, az + 24, 3.2, 2.0, 7.2, [0.88, 0.18, 0.14], mMetal);
        b.addBox(ax + 12, 1.4, az + 19.2, 3.0, 1.9, 2.4, [0.94, 0.92, 0.88], mMetal);
        b.addBox(ax + 12, 2.9, az + 24, 2.4, 0.4, 5.4, [0.96, 0.74, 0.14], mPaint);
        for (const [mx, mz, vest] of [[ax + 4, az - 10, [0.98, 0.46, 0.10]], [ax + 10, az + 12, [0.95, 0.82, 0.14]], [ax - 2, az + 14, [0.98, 0.46, 0.10]]]) {
          b.addBox(mx, 0.85, mz, 0.55, 1.15, 0.42, [0.18, 0.22, 0.28], mConcrete);
          b.addBox(mx, 1.72, mz, 0.68, 0.85, 0.48, vest, mPaint);
          b.addBox(mx, 2.42, mz, 0.44, 0.44, 0.44, [0.86, 0.68, 0.54], mConcrete);
          b.addBox(mx, 2.66, mz, 0.52, 0.22, 0.52, [0.96, 0.24, 0.14], mPaint);
        }
      }

      const model = mat4TranslateRotateScale([af.x, af.elevation, af.z], af.headingRad, 0, 0);
      this.airfieldMeshes.push({ airfield: af, mesh: this.uploadPbrMesh(b.finalize()), model });
    }

    // Coastal Stormwatch Lighthouse with bright glowing lantern room + dramatic warning beacon bar
    const lh = new MeshBuilder();
    lh.addBox(0, 7, 0, 8.2, 14, 8.2, [0.94, 0.94, 0.92], mConcrete);
    lh.addBox(0, 17, 0, 6.8, 8, 6.8, [0.88, 0.16, 0.14], mConcrete);
    lh.addBox(0, 24, 0, 5.8, 7, 5.8, [0.94, 0.94, 0.92], mConcrete);
    lh.addBox(0, 29.8, 0, 5.6, 5.2, 5.6, [1.0, 0.94, 0.65], [0, 0.1, 6.8]);
    lh.addBox(0, 34.0, 0, 6.8, 3.0, 6.8, [0.84, 0.16, 0.14], mMetal);
    this.lighthouseMesh = this.uploadPbrMesh(lh.finalize());
    this.lighthouseModel = mat4TranslateRotateScale(LIGHTHOUSE_POS, 0, 0, 0);
  }

  _buildLakesideVillage(terrain) {
    // Recognizable lakeside timber settlement ("Mirror Lake Village") at the base of Pinecrest Ridge
    // giving immediate visual scale & emotional stakes to stopping the approaching wildfire!
    const b = new MeshBuilder();
    const cabinSpots = [
      [58, -162, 0.2], [82, -178, -0.3], [46, -196, 0.4], [74, -214, 0.1],
      [104, -195, -0.15], [64, -242, 0.25], [96, -248, -0.2], [44, -275, 0.05],
    ];
    const mWood = [0.08, 0.76, 0];
    const mRoof = [0.12, 0.62, 0];
    const mWin = [0.0, 0.2, 2.8];
    for (let i = 0; i < cabinSpots.length; i++) {
      const [cx, cz] = cabinSpots[i];
      const cy = Math.max(2.5, terrain.getHeight(cx, cz));
      const w = 11 + (i % 3) * 3.5;
      const d = 9 + ((i + 1) % 2) * 3.5;
      const h = 6.5 + (i % 2) * 2.2;
      const wallCol = i % 2 === 0 ? [0.76, 0.68, 0.56] : [0.62, 0.42, 0.28];
      const roofCol = i % 3 === 0 ? [0.68, 0.20, 0.16] : [0.24, 0.28, 0.34];
      b.addBox(cx, cy + h * 0.5 - 1.2, cz, w, h, d, wallCol, mWood);
      b.addBox(cx, cy + h - 0.6, cz, w + 2.2, 2.2, d + 2.2, roofCol, mRoof);
      // Warm glowing cabin windows visible in twilight/golden hour
      b.addBox(cx, cy + h * 0.55 - 1.0, cz + d * 0.51, w * 0.55, 1.8, 0.3, [1.0, 0.82, 0.42], mWin);
      b.addBox(cx - w * 0.51, cy + h * 0.55 - 1.0, cz, 0.3, 1.8, d * 0.45, [1.0, 0.82, 0.42], mWin);
    }
    // Wooden seaplane timber dock extending into Mirror Caldera Lake + Fire Lookout Tower on ridge spur
    b.addBox(12, 0.9, -225, 42, 1.2, 8.5, [0.46, 0.32, 0.20], mWood);
    b.addBox(-8, 3.2, -225, 2.2, 5.2, 2.2, [0.95, 0.32, 0.14], mWood);
    b.addBox(-8, 6.2, -225, 1.4, 1.4, 1.4, [1.0, 0.82, 0.32], [0, 0.1, 4.0]);
    this.villageMesh = this.uploadPbrMesh(b.finalize());
    this.villageModel = mat4Identity();
  }

  _buildGateMesh() {
    // Sleek golden-amber segmented aviation drop / approach corridor reticle (crisp, never bulky)
    const b = new MeshBuilder();
    const segs = 16;
    const r = 24;
    const colRing = [1.0, 0.72, 0.18];
    const colCorner = [0.22, 0.96, 0.86];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 0.68) / segs) * Math.PI * 2;
      const am = (a0 + a1) * 0.5;
      const len = 2 * r * Math.sin((a1 - a0) * 0.5);
      const cx = Math.cos(am) * r;
      const cy = Math.sin(am) * r;
      const isCardinal = i % 4 === 0;
      b.addBox(cx, cy, 0, isCardinal ? 1.15 : 0.85, len, 0.95, isCardinal ? colCorner : colRing, [0, 0.1, isCardinal ? 3.2 : 2.1], am);
    }
    this.gateMesh = this.uploadPbrMesh(b.finalize());
  }

  _buildAllAirframes() {
    this.airframeMeshes = {};
    for (const spec of AIRFRAMES) {
      const built = buildAirframeMeshes(spec);
      this.airframeMeshes[spec.id] = {
        body: this.uploadPbrMesh(built.body),
        gear: this.uploadPbrMesh(built.gear),
        props: this.uploadPbrMesh(built.props),
      };
    }
  }

  _packFiresUniform(fires) {
    const arr = new Float32Array(6 * 4);
    const count = Math.min(6, fires.length);
    for (let i = 0; i < count; i++) {
      const f = fires[i];
      arr[i * 4] = f.x;
      arr[i * 4 + 1] = f.y;
      arr[i * 4 + 2] = f.z;
      arr[i * 4 + 3] = f.intensity;
    }
    return { count, arr };
  }

  _buildAircraftMatrices(flight) {
    const basis = flight.getBasis();
    const bodyModel = mat4FromBasisAndPos(basis.right, basis.up, basis.forward, flight.pos);
    return { bodyModel, basis };
  }

  render(camera, flight, mission, weatherSystem, damageSystem, windSample, cameraMode) {
    const gl = this.gl;
    const p = weatherSystem.preset;
    const aspect = this.width / this.height;
    const proj = mat4Perspective(camera.fovDeg * DEG2RAD, aspect, 0.6, 9500);
    const view = mat4LookAt(camera.eye, camera.target, camera.up);
    const viewProj = mat4Multiply(proj, view);
    this.lastViewProj = viewProj;
    const invViewProj = mat4Invert(viewProj);

    // Build directional shadow matrix focused cleanly around the aircraft
    const shadowExtent = cameraMode === 'hangar' ? 48 : 300;
    const focusCenter = flight.pos;
    const sunEye = v3Add(focusCenter, v3Scale(p.sunDir, 680));
    const lightView = mat4LookAt(sunEye, focusCenter, [0, 1, 0]);
    const lightProj = mat4Ortho(-shadowExtent, shadowExtent, -shadowExtent, shadowExtent, 80, 1550);
    const lightViewProj = mat4Multiply(lightProj, lightView);

    const { bodyModel } = this._buildAircraftMatrices(flight);
    const activeMesh = this.airframeMeshes[flight.spec.id] || this.airframeMeshes.cinderhawk;
    const firesU = this._packFiresUniform(mission.fires);
    const identity = mat4Identity();

    // =========================================================================
    // PASS 1: 2048x2048 DIRECTIONAL SHADOW MAP
    // =========================================================================
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    gl.useProgram(this.shadowProg);
    gl.uniformMatrix4fv(this.uShadow.lightViewProj, false, lightViewProj);

    // Terrain shadow caster
    gl.uniformMatrix4fv(this.uShadow.model, false, identity);
    gl.bindVertexArray(this.terrainVao);
    gl.drawElements(gl.TRIANGLES, this.terrainIndexCount, gl.UNSIGNED_INT, 0);

    // Airfields & Hangars shadow casters
    for (const afm of this.airfieldMeshes) {
      gl.uniformMatrix4fv(this.uShadow.model, false, afm.model);
      gl.bindVertexArray(afm.mesh.vao);
      gl.drawElements(gl.TRIANGLES, afm.mesh.count, gl.UNSIGNED_INT, 0);
    }

    // Player Aircraft shadow caster
    gl.uniformMatrix4fv(this.uShadow.model, false, bodyModel);
    gl.bindVertexArray(activeMesh.body.vao);
    gl.drawElements(gl.TRIANGLES, activeMesh.body.count, gl.UNSIGNED_INT, 0);
    if (flight.gearDown) {
      gl.bindVertexArray(activeMesh.gear.vao);
      gl.drawElements(gl.TRIANGLES, activeMesh.gear.count, gl.UNSIGNED_INT, 0);
    }

    // =========================================================================
    // PASS 2: HDR MAIN SCENE RENDER TARGET
    // =========================================================================
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.hdrTarget.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(p.fogColor[0], p.fogColor[1], p.fogColor[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);

    // 2A. Atmospheric Sky & Raymarched Volumetric Perlin-Worley Clouds
    this.sky.render(invViewProj, camera.eye, weatherSystem);

    // 2B. Triplanar PBR Alpine Terrain + Burn Scars
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.useProgram(this.terrainProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.uniform1i(this.uTerrain.shadowMap, 0);
    gl.uniformMatrix4fv(this.uTerrain.viewProj, false, viewProj);
    gl.uniformMatrix4fv(this.uTerrain.lightViewProj, false, lightViewProj);
    gl.uniform3fv(this.uTerrain.camPos, camera.eye);
    gl.uniform3fv(this.uTerrain.sunDir, p.sunDir);
    gl.uniform3fv(this.uTerrain.sunColor, p.sunColor);
    gl.uniform3fv(this.uTerrain.ambientSky, p.ambientSky);
    gl.uniform3fv(this.uTerrain.ambientGround, p.ambientGround);
    gl.uniform3fv(this.uTerrain.fogColor, p.fogColor);
    gl.uniform1f(this.uTerrain.fogDensity, p.fogDensity);
    gl.uniform3fv(this.uTerrain.valleyMistColor, p.valleyMistColor);
    gl.uniform1f(this.uTerrain.valleyMistDensity, p.valleyMistDensity);
    gl.uniform1f(this.uTerrain.lightningFlash, weatherSystem.lightningFlash);
    gl.uniform1f(this.uTerrain.time, weatherSystem.time);
    gl.uniform1i(this.uTerrain.fireCount, firesU.count);
    gl.uniform4fv(this.uTerrain.fires, firesU.arr);

    gl.bindVertexArray(this.terrainVao);
    gl.drawElements(gl.TRIANGLES, this.terrainIndexCount, gl.UNSIGNED_INT, 0);

    // 2C. Instanced 3D Conifer Forest
    gl.useProgram(this.treeProg);
    gl.uniformMatrix4fv(this.uTree.viewProj, false, viewProj);
    gl.uniform1f(this.uTree.time, weatherSystem.time);
    gl.uniform3fv(this.uTree.camPos, camera.eye);
    gl.uniform3fv(this.uTree.sunDir, p.sunDir);
    gl.uniform3fv(this.uTree.sunColor, p.sunColor);
    gl.uniform3fv(this.uTree.ambientSky, p.ambientSky);
    gl.uniform3fv(this.uTree.ambientGround, p.ambientGround);
    gl.uniform3fv(this.uTree.fogColor, p.fogColor);
    gl.uniform1f(this.uTree.fogDensity, p.fogDensity);
    gl.uniform1i(this.uTree.fireCount, firesU.count);
    gl.uniform4fv(this.uTree.fires, firesU.arr);
    gl.bindVertexArray(this.treeVao);
    gl.drawElementsInstanced(gl.TRIANGLES, this.treeIndexCount, gl.UNSIGNED_INT, 0, this.treeInstanceCount);

    // 2D. PBR Pass: Airfields, Live PAPI Lights, Lighthouse, Tactical Corridor Gates & Aircraft
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.pbrProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.uniform1i(this.uPbr.shadowMap, 0);
    gl.uniformMatrix4fv(this.uPbr.viewProj, false, viewProj);
    gl.uniformMatrix4fv(this.uPbr.lightViewProj, false, lightViewProj);
    gl.uniform3fv(this.uPbr.camPos, camera.eye);
    gl.uniform3fv(this.uPbr.sunDir, p.sunDir);
    gl.uniform3fv(this.uPbr.sunColor, p.sunColor);
    gl.uniform3fv(this.uPbr.ambientSky, p.ambientSky);
    gl.uniform3fv(this.uPbr.ambientGround, p.ambientGround);
    gl.uniform3fv(this.uPbr.horizonColor, p.horizonColor);
    gl.uniform3fv(this.uPbr.fogColor, p.fogColor);
    gl.uniform1f(this.uPbr.fogDensity, p.fogDensity);
    gl.uniform1f(this.uPbr.lightningFlash, weatherSystem.lightningFlash);
    gl.uniform1f(this.uPbr.applyFog, 1.0);
    gl.uniform1i(this.uPbr.fireCount, firesU.count);
    gl.uniform4fv(this.uPbr.fires, firesU.arr);

    const drawPbr = (mesh, model) => {
      gl.uniformMatrix4fv(this.uPbr.model, false, model);
      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
    };

    // Draw all paved airfields + dynamic 4-light PAPI glideslope indicators
    for (const afm of this.airfieldMeshes) {
      drawPbr(afm.mesh, afm.model);
      if (!afm.airfield.isWaterStrip) {
        this._renderPapiForAirfield(afm.airfield, flight, drawPbr);
      }
    }

    // Coastal Lighthouse & Lakeside Timber Village
    drawPbr(this.lighthouseMesh, this.lighthouseModel);
    drawPbr(this.villageMesh, this.villageModel);

    // In Hangar mode, display THREE fleet aircraft parked cleanly across Kestrel apron!
    if (cameraMode === 'hangar') {
      const mate1Id = flight.spec.id === 'cinderhawk' ? 'thundercrest' : 'cinderhawk';
      const mate2Id = flight.spec.id === 'ridgewing' ? 'ashhound' : 'ridgewing';
      const mate1 = this.airframeMeshes[mate1Id];
      const mate2 = this.airframeMeshes[mate2Id];
      if (mate1) {
        const m1 = mat4TranslateRotateScale([64, 20.48, 558], -0.24, 0.02, 0);
        drawPbr(mate1.body, m1);
        drawPbr(mate1.gear, m1);
      }
      if (mate2) {
        const m2 = mat4TranslateRotateScale([106, 20.55, 566], -0.58, 0.02, 0);
        drawPbr(mate2.body, m2);
        drawPbr(mate2.gear, m2);
      }
    }

    // Tactical approach / drop corridor rings (hidden in cockpit short-final so painted runway 09 & PAPI shine unobstructed!)
    if (cameraMode !== 'cockpit') {
      for (let i = 0; i < mission.gates.length; i++) {
        const g = mission.gates[i];
        if (g.cleared) continue;
        const gModel = mat4TranslateRotateScale([g.x, g.y, g.z], g.yaw, 0, Math.sin(weatherSystem.time * 0.9 + i) * 0.08);
        drawPbr(this.gateMesh, gModel);
      }
    }

    // Draw Player Aircraft (skip fuselage body in cockpit mode to avoid blocking windscreen)
    if (cameraMode !== 'cockpit') {
      drawPbr(activeMesh.body, bodyModel);
      if (flight.gearDown) {
        drawPbr(activeMesh.gear, bodyModel);
      }
      if (flight.spec.engineType !== 'twin-jet') {
        for (let i = 0; i < flight.spec.propOffsets.length; i++) {
          const [px, py, pz] = flight.spec.propOffsets[i];
          const ang = flight.propAngle * (i % 2 === 0 ? 1 : -1) + i * 0.7;
          const c = Math.cos(ang);
          const s = Math.sin(ang);
          const loc = mat4Identity();
          loc[0] = c;  loc[1] = s;
          loc[4] = -s; loc[5] = c;
          loc[12] = px;
          loc[13] = py;
          loc[14] = pz;
          const propWorld = mat4Multiply(bodyModel, loc);
          drawPbr(activeMesh.props, propWorld);
        }
      }
    }

    // 2E. Planar/Fresnel Reflective Water with Beer-Lambert Depth
    this.water.render(viewProj, lightViewProj, this.shadowTex, camera.eye, weatherSystem, flight);

    // 2F. 3D Volumetric Wildfire Flames, Smoke Plumes, Retardant Drop Curtain, Spray, Rain & Lightning
    const camRight = v3Normalize([view[0], view[4], view[8]]);
    const camUp = v3Normalize([view[1], view[5], view[9]]);
    this.particles.render(viewProj, camera.eye, camRight, camUp, weatherSystem);

    // 2G. True 3D Cockpit Interior (rendered in camera-local space with fresh depth)
    if (cameraMode === 'cockpit') {
      gl.useProgram(this.pbrProg);
      gl.uniform1f(this.uPbr.applyFog, 0.0);
      gl.uniform3fv(this.uPbr.camPos, [0, 0, 0]);
      // Transform sun into aircraft local space so cockpit canopy frame gets real directional sunlight!
      const b = flight.getBasis();
      const localSun = [
        p.sunDir[0] * b.right[0] + p.sunDir[1] * b.right[1] + p.sunDir[2] * b.right[2],
        p.sunDir[0] * b.up[0] + p.sunDir[1] * b.up[1] + p.sunDir[2] * b.up[2],
        -(p.sunDir[0] * b.forward[0] + p.sunDir[1] * b.forward[1] + p.sunDir[2] * b.forward[2]),
      ];
      gl.uniform3fv(this.uPbr.sunDir, v3Normalize(localSun));

      const drawCockpitPbr = (mesh, model, cockpitProj) => {
        gl.useProgram(this.pbrProg);
        gl.uniformMatrix4fv(this.uPbr.viewProj, false, cockpitProj);
        gl.uniformMatrix4fv(this.uPbr.model, false, model);
        gl.bindVertexArray(mesh.vao);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
      };

      // Also draw spinning twin propeller discs visible through left/right windscreen!
      this._renderCockpitExternalProps(flight, aspect, drawCockpitPbr);

      this.cockpit.render(aspect, flight, mission, damageSystem, windSample, weatherSystem, drawCockpitPbr);
    }

    // =========================================================================
    // PASS 3: 2-PASS SEPARABLE HDR BLOOM + ACES FILMIC TONE MAPPING
    // =========================================================================
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(this.fsVao);

    // 3A. Bright-pass extract into bloomA
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.fbo);
    gl.viewport(0, 0, this.bloomA.w, this.bloomA.h);
    gl.useProgram(this.bloomExtractProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.hdrTarget.tex);
    gl.uniform1i(this.uExtractScene, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 3B. Horizontal Gaussian blur (bloomA -> bloomB)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomB.fbo);
    gl.useProgram(this.bloomBlurProg);
    gl.bindTexture(gl.TEXTURE_2D, this.bloomA.tex);
    gl.uniform1i(this.uBlurTex, 0);
    gl.uniform2f(this.uBlurDir, 1.5 / this.bloomA.w, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 3C. Vertical Gaussian blur (bloomB -> bloomA)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.fbo);
    gl.bindTexture(gl.TEXTURE_2D, this.bloomB.tex);
    gl.uniform2f(this.uBlurDir, 0, 1.5 / this.bloomA.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 3D. Final Composite to Default Screen Backbuffer (ACES Filmic + Vignette + Gamma)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(this.compositeProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.hdrTarget.tex);
    gl.uniform1i(this.uCompScene, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.bloomA.tex);
    gl.uniform1i(this.uCompBloom, 1);
    gl.uniform1f(this.uCompBloomStrength, p.bloomStrength);
    gl.uniform1f(this.uCompExposure, p.exposure);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindVertexArray(null);
  }

  _renderPapiForAirfield(af, flight, drawPbr) {
    // 4-light Precision Approach Path Indicator positioned left of touchdown zone (both approaches visible!)
    const cosH = Math.cos(af.headingRad);
    const sinH = Math.sin(af.headingRad);
    const halfL = af.length * 0.5;
    for (const endSign of [-1, 1]) {
      const baseLocalZ = endSign * (halfL - 48);
      const tx = af.x + (-sinH) * baseLocalZ;
      const tz = af.z + (cosH) * baseLocalZ;
      const horizDist = Math.max(40, Math.hypot(flight.pos[0] - tx, flight.pos[2] - tz));
      const altDiff = Math.max(0, flight.pos[1] - af.elevation);
      const glideDeg = Math.atan2(altDiff, horizDist) * (180 / Math.PI);

      // Standard PAPI thresholds around 3.5° alpine approach: 2 WHITE / 2 RED = ON GLIDEPATH
      const thresholds = [2.4, 3.3, 4.4, 5.5];
      for (let i = 0; i < 4; i++) {
        const lx = -(af.width * 0.5 + 6.5 + i * 3.6) * endSign;
        const wx = af.x + cosH * lx - sinH * baseLocalZ;
        const wz = af.z + sinH * lx + cosH * baseLocalZ;
        const isWhite = glideDeg >= thresholds[i];
        const model = mat4TranslateRotateScale([wx, af.elevation + 0.55, wz], af.headingRad, 0, 0);
        drawPbr(isWhite ? this.papiLightMeshes.white : this.papiLightMeshes.red, model);
      }
    }
  }

  _renderCockpitExternalProps(flight, aspect, drawCockpitPbr) {
    // Render sleek spinning 4-blade propellers cleanly visible on the outer wing nacelles through cockpit glass
    const proj = mat4Perspective(62 * DEG2RAD, aspect, 0.1, 40.0);
    const activeMesh = this.airframeMeshes[flight.spec.id] || this.airframeMeshes.cinderhawk;
    const isSingle = flight.spec.propOffsets.length === 1;
    for (let i = 0; i < flight.spec.propOffsets.length; i++) {
      const [px] = flight.spec.propOffsets[i];
      const ang = flight.propAngle * (i % 2 === 0 ? 1 : -1) + i * 0.9;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const scale = isSingle ? 0.58 : 0.62;
      const m = mat4Identity();
      m[0] = c * scale;  m[1] = s * scale;
      m[4] = -s * scale; m[5] = c * scale;
      m[10] = scale;
      m[12] = isSingle ? 0.0 : (px < 0 ? -2.35 : 2.35);
      m[13] = isSingle ? -0.14 : 0.04;
      m[14] = isSingle ? -3.15 : -3.85;
      drawCockpitPbr(activeMesh.props, m, proj);
    }
  }
}
