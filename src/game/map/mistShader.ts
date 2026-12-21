import { TILE_SIZE } from '../../data';
import { BAYER_4X4, VOID_MIST_EDGE_BIAS_WORLD, ZONE_MIST_CONFIG } from '../core/zoneMist';

type Rgb = readonly [number, number, number];

/** `lower` is the opaque fog sea; `upper` is the translucent vapor veil above the protruding tops. */
export type MistPass = 'lower' | 'upper';

const UPPER_VEIL_MAX_ALPHA = 0.66;

function lerpRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const mix = (i: 0 | 1 | 2) => Math.round(a[i] + (b[i] - a[i]) * t);
  return [mix(0), mix(1), mix(2)];
}

const glslFloat = (value: number): string => value.toFixed(6);
const glslRgb = (rgb: Rgb): string => `vec3(${rgb.map((c) => glslFloat(c / 255)).join(', ')})`;

/** Passes the position inside the quad (in mist cells from its top-left corner) to the fragment. */
export const MIST_VERTEX_SHADER = `
precision highp float;
attribute vec2 inPosition;
uniform mat4 uProjectionMatrix;
uniform mat4 uViewMatrix;
varying vec2 vLocal;
void main() {
  gl_Position = uProjectionMatrix * uViewMatrix * vec4(inPosition, 1.0, 1.0);
  vLocal = inPosition;
}
`;

/**
 * The approved Cold Slate mist, computed on the GPU: every fragment is one world-locked cell
 * of `uCellSize` world pixels, drawn into a small texture that is then enlarged on screen.
 *
 * - `iChannel0`: noise (`R` deep, `G` mid, `B` upper), repeating every 128 noise units.
 * - `iChannel1`: signed distances of Zones 2, 3, 4 (`R`, `G`, `B`).
 * - `iChannel2`: signed distances of the outer `VOID` (`R`) and Zone 5 (`G`).
 */
export function createMistFragmentShader(pass: MistPass): string {
  const { deep, mid, bright, crest } = ZONE_MIST_CONFIG.palette;
  const bayerRow = (y: number) =>
    BAYER_4X4.slice(y * 4, y * 4 + 4)
      .map(glslFloat)
      .join(', ');

  const lowerPass = `
  float alphaStep = combined >= 0.999 ? 6.0 : clamp(floor(combined * 6.0 + dither + 0.5), 0.0, 6.0);
  if (alphaStep < 0.5) discard;
  float cloud = clamp((n1 * 0.48 + n2 * 0.52 - 0.22) / 0.56, 0.0, 1.0);
  float band = clamp(floor(cloud * 3.0 + dither + 0.5), 0.0, 3.0);
  vec3 color = band < 0.5 ? ${glslRgb(deep)}
    : band < 1.5 ? ${glslRgb(lerpRgb(deep, mid, 0.65))}
    : band < 2.5 ? ${glslRgb(lerpRgb(mid, bright, 0.35))}
    : ${glslRgb(bright)};
  float alpha = alphaStep / 6.0;`;

  const upperPass = `
  if (combined <= 0.08) discard;
  float n3 = noiseAt(world * 0.24 - uUpperOffset).b;
  float density = clamp((n3 * 0.62 + n2 * 0.38 - 0.36) / 0.42, 0.0, 1.0);
  if (density <= 0.0) discard;
  float veilStep = min(floor(density * combined * 5.0 + dither + 0.5), 5.0);
  if (veilStep < 0.5) discard;
  float band = clamp(floor(density * 2.0 + dither + 0.5), 0.0, 2.0);
  vec3 color = band < 0.5 ? ${glslRgb(bright)}
    : band < 1.5 ? ${glslRgb(lerpRgb(bright, crest, 0.5))}
    : ${glslRgb(crest)};
  float alpha = veilStep / 5.0 * ${glslFloat(UPPER_VEIL_MAX_ALPHA)};`;

  return `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D iChannel0;
uniform sampler2D iChannel1;
uniform sampler2D iChannel2;
uniform vec2 uOriginCell;
uniform float uCellSize;
uniform vec2 uGridSize;
uniform vec4 uZoneLevels;
uniform vec2 uDeepOffset;
uniform vec2 uMidOffset;
uniform vec2 uUpperOffset;
varying vec2 vLocal;

vec4 noiseAt(vec2 p) {
  return texture2D(iChannel0, (p + 0.5) / ${glslFloat(ZONE_MIST_CONFIG.noiseSize)});
}

vec4 oneHot(float i) {
  return vec4(equal(vec4(0.0, 1.0, 2.0, 3.0), vec4(i)));
}

float shoreAlpha(float sd, float wave) {
  float edge = clamp((sd + wave + 54.0) / 40.0, 0.0, 1.0);
  return max(edge, clamp((sd - 4.0) * 0.1, 0.0, 1.0));
}

void main() {
  vec2 cell = uOriginCell + floor(vLocal);
  vec2 world = (cell + 0.5) * uCellSize;

  vec2 grid = world / ${glslFloat(TILE_SIZE / 2)};
  vec2 gridUv = (grid + 0.5) / uGridSize;
  vec3 zones234 = texture2D(iChannel1, gridUv).rgb * 255.0 - 128.0;
  vec2 voidZone5 = texture2D(iChannel2, gridUv).rg * 255.0 - 128.0;
  vec4 zoneSd = vec4(zones234, voidZone5.g);
  float voidSd = voidZone5.r + ${glslFloat(VOID_MIST_EDGE_BIAS_WORLD)};
  if (grid.x < 0.0 || grid.y < 0.0 || grid.x > uGridSize.x - 1.0 || grid.y > uGridSize.y - 1.0) {
    voidSd = 999.0;
    zoneSd = vec4(-999.0);
  }
  zoneSd = mix(vec4(-999.0), zoneSd, step(0.004, uZoneLevels));

  float maxSd = max(voidSd, max(max(zoneSd.x, zoneSd.y), max(zoneSd.z, zoneSd.w)));
  if (maxSd <= -96.0) discard;

  float n1 = noiseAt(world * 0.2 - uDeepOffset).r;
  float n2 = noiseAt(world * 0.28 - uMidOffset).g;
  float wave = (n2 - 0.5) * 52.0 + (n1 - 0.5) * 28.0;
  float wisp = n1 * 0.45 + n2 * 0.55;

  // Permanent VOID mist and every locked Zone merge seamlessly; unlocking Zones dissolve in wisps.
  float clearness = 1.0 - shoreAlpha(voidSd, wave);
  vec4 dissolve = clamp((wisp - 1.0 + uZoneLevels * 1.35) / 0.35, 0.0, 1.0);
  dissolve = max(dissolve, step(0.999, uZoneLevels));
  clearness *= 1.0 - shoreAlpha(zoneSd.x, wave) * dissolve.x;
  clearness *= 1.0 - shoreAlpha(zoneSd.y, wave) * dissolve.y;
  clearness *= 1.0 - shoreAlpha(zoneSd.z, wave) * dissolve.z;
  clearness *= 1.0 - shoreAlpha(zoneSd.w, wave) * dissolve.w;
  float combined = 1.0 - clearness;
  if (combined <= 0.01) discard;

  mat4 bayer = mat4(
    ${[0, 1, 2, 3].map(bayerRow).join(',\n    ')}
  );
  vec2 ditherCell = mod(cell, 4.0);
  float dither = (dot(bayer * oneHot(ditherCell.y), oneHot(ditherCell.x)) / 16.0 - 0.5)
    * ${glslFloat(ZONE_MIST_CONFIG.ditherStrength)};
${pass === 'lower' ? lowerPass : upperPass}
  gl_FragColor = vec4(color * alpha, alpha);
}
`;
}
