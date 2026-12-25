import {
  TILE_SIZE,
  type GraveyardMapData,
  type Phase,
  type ZoneId,
} from '../../data';

export type LightingMood = 'day' | 'dusk' | 'night';

export const LIGHTING_TRANSITION_DURATION_SEC = 1.5;

export interface LightingMoodPreset {
  readonly overlayR: number;
  readonly overlayG: number;
  readonly overlayB: number;
  readonly overlayAlpha: number;
  /** `0..1` glow & cutout strength for lanterns, Chapel windows, braziers, grave candles. */
  readonly warmLightIntensity: number;
  /** Multiplier applied to light cutout radius. */
  readonly lightRadiusScale: number;
}

export const LIGHTING_PRESETS: Readonly<Record<LightingMood, LightingMoodPreset>> = {
  day: {
    overlayR: 22,
    overlayG: 26,
    overlayB: 40,
    overlayAlpha: 0,
    warmLightIntensity: 0.12,
    lightRadiusScale: 0.72,
  },
  dusk: {
    overlayR: 38,
    overlayG: 24,
    overlayB: 52,
    overlayAlpha: 0.34,
    warmLightIntensity: 0.76,
    lightRadiusScale: 0.94,
  },
  night: {
    overlayR: 10,
    overlayG: 16,
    overlayB: 34,
    overlayAlpha: 0.62,
    warmLightIntensity: 1.0,
    lightRadiusScale: 1.08,
  },
};

export interface LightingState {
  readonly mood: LightingMood;
  readonly overlayR: number;
  readonly overlayG: number;
  readonly overlayB: number;
  readonly overlayAlpha: number;
  readonly warmLightIntensity: number;
  readonly lightRadiusScale: number;
  readonly flickerPhaseSec: number;
}

export type LightSourceKind =
  | 'keeper_lantern'
  | 'chapel_window'
  | 'courtyard_lantern'
  | 'lantern_post'
  | 'consecrated_grave'
  | 'brazier'
  | 'skill';

export interface WorldLightSource {
  readonly id: string;
  readonly kind: LightSourceKind;
  readonly worldX: number;
  readonly worldY: number;
  readonly radiusWorld: number;
  readonly warmColor: readonly [number, number, number];
  readonly intensity: number;
  readonly flickerAmp: number;
  readonly flickerSpeed: number;
  readonly phaseOffset: number;
}

const SNAP_EPSILON = 0.001;

/**
 * Resolves the target lighting mood from game phase, in-game clock hours, and optional QA override.
 */
export function resolveTargetLightingMood(
  phase: Phase,
  clockHours: number,
  overrideMood?: LightingMood | null,
  duskStartHour = 20,
): LightingMood {
  if (overrideMood === 'day' || overrideMood === 'dusk' || overrideMood === 'night') {
    return overrideMood;
  }
  if (phase === 'night') {
    return 'night';
  }
  if (clockHours >= duskStartHour) {
    return 'dusk';
  }
  return 'day';
}

/**
 * Creates a fresh lighting state initialized exactly to `LIGHTING_PRESETS[initialMood]`.
 */
export function createLightingState(initialMood: LightingMood = 'day'): LightingState {
  const preset = LIGHTING_PRESETS[initialMood];
  return {
    mood: initialMood,
    overlayR: preset.overlayR,
    overlayG: preset.overlayG,
    overlayB: preset.overlayB,
    overlayAlpha: preset.overlayAlpha,
    warmLightIntensity: preset.warmLightIntensity,
    lightRadiusScale: preset.lightRadiusScale,
    flickerPhaseSec: 0,
  };
}

function lerpSnap(current: number, target: number, alpha: number): number {
  const next = current + (target - current) * alpha;
  return Math.abs(target - next) < SNAP_EPSILON ? target : next;
}

/**
 * Smoothly advances lighting overlay color, opacity, warm light intensity, and radius scale
 * toward `LIGHTING_PRESETS[targetMood]` over ~`LIGHTING_TRANSITION_DURATION_SEC` (1.5 s).
 */
export function stepLightingState(
  state: LightingState,
  targetMood: LightingMood,
  dtSec: number,
): LightingState {
  const safeDt = Math.max(0, dtSec);
  const preset = LIGHTING_PRESETS[targetMood];
  const alpha =
    safeDt <= 0
      ? 0
      : Math.min(1, 1 - Math.exp((-safeDt * 3.8) / LIGHTING_TRANSITION_DURATION_SEC));

  return {
    mood: targetMood,
    overlayR: lerpSnap(state.overlayR, preset.overlayR, alpha),
    overlayG: lerpSnap(state.overlayG, preset.overlayG, alpha),
    overlayB: lerpSnap(state.overlayB, preset.overlayB, alpha),
    overlayAlpha: lerpSnap(state.overlayAlpha, preset.overlayAlpha, alpha),
    warmLightIntensity: lerpSnap(state.warmLightIntensity, preset.warmLightIntensity, alpha),
    lightRadiusScale: lerpSnap(state.lightRadiusScale, preset.lightRadiusScale, alpha),
    flickerPhaseSec: state.flickerPhaseSec + safeDt,
  };
}

/**
 * Evaluates deterministic organic candle/lantern flicker in `[1 - flickerAmp, 1 + flickerAmp]`.
 */
export function evaluateLightFlicker(source: WorldLightSource, timeSec: number): number {
  const wave =
    Math.sin(timeSec * source.flickerSpeed + source.phaseOffset) * 0.65 +
    Math.sin(timeSec * source.flickerSpeed * 1.73 + source.phaseOffset * 2.1) * 0.35;
  return 1 + wave * source.flickerAmp;
}

function deterministicPhase(index: number, seed: number): number {
  const raw = Math.sin((index + 1) * 12.9898 + seed * 78.233) * 43758.5453;
  return (raw - Math.floor(raw)) * Math.PI * 2;
}

/**
 * Collects static ambient/architectural warm light sources from the graveyard map:
 * - Chapel facade rose window & warm side stained-glass windows
 * - All Courtyard lanterns (`map.courtyardLanterns`)
 * - Glowing `brazier` monuments inside currently unlocked zones
 */
export function collectStaticMapLightSources(
  map: GraveyardMapData,
  unlockedZones: ReadonlySet<ZoneId>,
): WorldLightSource[] {
  const sources: WorldLightSource[] = [];

  // Chapel facade rose window & side stained-glass windows anchored to the Chapel building footprint.
  const chapel = map.chapelBuilding;
  const centerX = (chapel.x + chapel.width * 0.5) * TILE_SIZE;
  const facadeY = (chapel.y + chapel.height - 1.1) * TILE_SIZE;
  const sideY = (chapel.y + chapel.height - 2.3) * TILE_SIZE;
  const sideInsetX = (chapel.width * 0.5 - 1.2) * TILE_SIZE;

  sources.push(
    {
      id: 'chapel_window_rose',
      kind: 'chapel_window',
      worldX: centerX,
      worldY: (chapel.y + chapel.height - 1.85) * TILE_SIZE,
      radiusWorld: 210,
      warmColor: [255, 200, 118],
      intensity: 0.92,
      flickerAmp: 0.035,
      flickerSpeed: 2.1,
      phaseOffset: 0.4,
    },
    {
      id: 'chapel_window_front_west',
      kind: 'chapel_window',
      worldX: centerX - 1.8 * TILE_SIZE,
      worldY: facadeY,
      radiusWorld: 175,
      warmColor: [255, 200, 118],
      intensity: 0.85,
      flickerAmp: 0.03,
      flickerSpeed: 2.3,
      phaseOffset: 1.7,
    },
    {
      id: 'chapel_window_front_east',
      kind: 'chapel_window',
      worldX: centerX + 1.8 * TILE_SIZE,
      worldY: facadeY,
      radiusWorld: 175,
      warmColor: [255, 200, 118],
      intensity: 0.85,
      flickerAmp: 0.03,
      flickerSpeed: 2.2,
      phaseOffset: 3.1,
    },
    {
      id: 'chapel_window_side_west',
      kind: 'chapel_window',
      worldX: centerX - sideInsetX,
      worldY: sideY,
      radiusWorld: 170,
      warmColor: [255, 200, 118],
      intensity: 0.78,
      flickerAmp: 0.03,
      flickerSpeed: 1.9,
      phaseOffset: 4.2,
    },
    {
      id: 'chapel_window_side_east',
      kind: 'chapel_window',
      worldX: centerX + sideInsetX,
      worldY: sideY,
      radiusWorld: 170,
      warmColor: [255, 200, 118],
      intensity: 0.78,
      flickerAmp: 0.03,
      flickerSpeed: 2.0,
      phaseOffset: 5.5,
    },
  );

  // Courtyard lanterns.
  for (let i = 0; i < map.courtyardLanterns.length; i++) {
    const coord = map.courtyardLanterns[i]!;
    sources.push({
      id: `courtyard_lantern_${coord.x}_${coord.y}`,
      kind: 'courtyard_lantern',
      worldX: (coord.x + 0.5) * TILE_SIZE,
      worldY: (coord.y + 0.5) * TILE_SIZE,
      radiusWorld: 165,
      warmColor: [255, 198, 110],
      intensity: 0.92,
      flickerAmp: 0.06,
      flickerSpeed: 4.2,
      phaseOffset: deterministicPhase(i, 7),
    });
  }

  // Glowing brazier monuments in unlocked zones only.
  let brazierIdx = 0;
  for (const tile of map.tiles) {
    if (
      tile.smallStructure === 'brazier' &&
      tile.zoneId !== undefined &&
      unlockedZones.has(tile.zoneId)
    ) {
      sources.push({
        id: `brazier_${tile.x}_${tile.y}`,
        kind: 'brazier',
        worldX: (tile.x + 0.5) * TILE_SIZE,
        worldY: (tile.y + 0.5) * TILE_SIZE,
        radiusWorld: 150,
        warmColor: [255, 152, 74],
        intensity: 0.95,
        flickerAmp: 0.09,
        flickerSpeed: 5.6,
        phaseOffset: deterministicPhase(brazierIdx++, 19),
      });
    }
  }

  return sources;
}

/**
 * Creates the dynamic warm light source anchored to the Gravekeeper's belt lantern.
 */
export function createKeeperLanternSource(worldX: number, worldY: number): WorldLightSource {
  return {
    id: 'keeper_lantern',
    kind: 'keeper_lantern',
    worldX,
    worldY,
    radiusWorld: 235,
    warmColor: [255, 206, 128],
    intensity: 1.0,
    flickerAmp: 0.045,
    flickerSpeed: 3.8,
    phaseOffset: 0.9,
  };
}

/**
 * Creates a soft golden candle light source for a consecrated grave plot.
 */
export function createConsecratedGraveLightSource(
  plotId: string,
  tileX: number,
  tileY: number,
): WorldLightSource {
  return {
    id: `consecrated_grave_${plotId}`,
    kind: 'consecrated_grave',
    worldX: (tileX + 0.5) * TILE_SIZE,
    worldY: (tileY + 0.5) * TILE_SIZE,
    radiusWorld: 105,
    warmColor: [255, 224, 148],
    intensity: 0.72,
    flickerAmp: 0.07,
    flickerSpeed: 4.8,
    phaseOffset: deterministicPhase(tileX * 31 + tileY * 17, 29),
  };
}

/**
 * Creates a bright warm light source for a player-placed Lantern Post defense.
 */
export function createLanternPostLightSource(
  key: string,
  tileX: number,
  tileY: number,
  radiusTiles = 2.6,
): WorldLightSource {
  return {
    id: `lantern_post_${key}`,
    kind: 'lantern_post',
    worldX: (tileX + 0.5) * TILE_SIZE,
    worldY: (tileY + 0.5) * TILE_SIZE,
    radiusWorld: radiusTiles * TILE_SIZE,
    warmColor: [255, 210, 126],
    intensity: 0.96,
    flickerAmp: 0.055,
    flickerSpeed: 4.4,
    phaseOffset: deterministicPhase(tileX * 13 + tileY * 41, 37),
  };
}
