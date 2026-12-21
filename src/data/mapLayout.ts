import {
  MAP_HEIGHT,
  MAP_WIDTH,
  type EnvPropKind,
  type FloorDecalKind,
  type FloorKind,
  type SmallStructureKind,
  type StationId,
  type TileCoord,
  type TileType,
  type WallVariant,
  type ZoneId,
} from './types';
import { PLAN_MONUMENTS, ZONE_PLANS, type ZonePlanArea } from './zonePlans';
import { getZoneById } from './zones';

export interface MultiTileFootprint {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The footprint covers the whole drawn station and can be clicked anywhere. Only its front
 * `STATION_BASE_ROWS` rows are solid; the rows behind are roof or arch and can be walked behind.
 */
export interface StationPlacement extends MultiTileFootprint {
  id: StationId;
  name: string;
  textureKey: string;
}

/** `x`, `y` is the top-left square of the grave. */
export interface PlotPlacement extends MultiTileFootprint {
  plotId: string;
  zoneId: ZoneId;
}

export interface EnvPropPlacement {
  kind: EnvPropKind;
  x: number;
  y: number;
  scale: number;
}

export interface MapTile {
  x: number;
  y: number;
  type: TileType;
  zoneId?: ZoneId;
  stationId?: StationId;
  plotId?: string;
  floorKind?: FloorKind;
  wallVariant?: WallVariant;
  smallStructure?: SmallStructureKind;
  floorDecal?: FloorDecalKind;
  /** Stone pillar standing on an end tile of a vertical gate: always solid, even once unlocked. */
  gatePillar?: boolean;
}

export interface GraveyardMapData {
  width: number;
  height: number;
  tiles: MapTile[];
  chapelBuilding: MultiTileFootprint;
  stations: readonly StationPlacement[];
  plots: readonly PlotPlacement[];
  spawnTile: TileCoord;
  courtyardLanterns: readonly TileCoord[];
  envProps: readonly EnvPropPlacement[];
}

/** Solid rows at the front (south) of every station footprint. */
export const STATION_BASE_ROWS = 1;

interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const ORTHO_DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** Courtyard interior bounds (x 38..57, y 40..55); its perimeter walls lie one tile outside. */
export const COURTYARD_RECT: Readonly<Rect> = { x0: 38, y0: 40, x1: 57, y1: 55 };

const COURTYARD_PERIMETER_WALL: WallVariant = 'stone_wall';

const DIRT_DECAL_CHANCE = 0.24;
const PATH_DECAL_CHANCE = 0.16;

const DECAL_POOLS_DIRT: Record<ZoneId, readonly FloorDecalKind[]> = {
  1: ['fern', 'weeds', 'leaves', 'moss', 'pebbles', 'bones'],
  2: ['leaves', 'fern', 'weeds', 'moss', 'pebbles'],
  3: ['bones', 'skull', 'moss', 'pebbles', 'crack', 'weeds'],
  4: ['skull', 'bones', 'pebbles', 'crack', 'moss'],
  5: ['skull', 'bones', 'crack', 'pebbles', 'moss'],
};

const DECAL_POOLS_PATH: Record<ZoneId, readonly FloorDecalKind[]> = {
  1: ['crack', 'pebbles', 'leaves', 'moss'],
  2: ['leaves', 'crack', 'pebbles', 'moss'],
  3: ['crack', 'pebbles', 'bones', 'skull', 'moss'],
  4: ['crack', 'bones', 'skull', 'pebbles'],
  5: ['crack', 'skull', 'bones', 'pebbles'],
};

export function tileIndex(x: number, y: number, width = MAP_WIDTH): number {
  return y * width + x;
}

export function getTileAt(map: GraveyardMapData, x: number, y: number): MapTile | null {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) {
    return null;
  }
  return map.tiles[tileIndex(x, y, map.width)] ?? null;
}

export function isTileWalkable(tile: MapTile | null, unlockedZone: ZoneId): boolean {
  if (!tile || tile.gatePillar) {
    return false;
  }
  if (tile.type === 'CHAPEL_FLOOR' || tile.type === 'ALLEY') {
    return true;
  }
  if (tile.type === 'GATE' && tile.zoneId !== undefined) {
    return tile.zoneId <= unlockedZone;
  }
  return false;
}

export function doesTileBlockProjectiles(
  tile: MapTile | null,
  unlockedZone: ZoneId,
): boolean {
  if (!tile) {
    return true;
  }
  switch (tile.type) {
    case 'WALL':
    case 'CHAPEL_BUILDING':
    case 'STATION':
      return true;
    case 'GATE':
      return tile.gatePillar === true || (tile.zoneId !== undefined && tile.zoneId > unlockedZone);
    case 'CHAPEL_FLOOR':
    case 'ALLEY':
    case 'PLOT':
    case 'VOID':
      return false;
  }
}

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function planAreaRect({ x0, y0, rows }: ZonePlanArea): Rect {
  return { x0, y0, x1: x0 + rows[0]!.length - 1, y1: y0 + rows.length - 1 };
}

export function createGraveyardMap(): GraveyardMapData {
  const tiles: MapTile[] = [];
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      tiles.push({ x, y, type: 'VOID' });
    }
  }

  const getRawTile = (x: number, y: number): MapTile | null => {
    if (x < 0 || y < 0 || x >= MAP_WIDTH || y >= MAP_HEIGHT) {
      return null;
    }
    return tiles[tileIndex(x, y)] ?? null;
  };

  const setTile = (
    x: number,
    y: number,
    type: TileType,
    extra?: Partial<
      Pick<
        MapTile,
        | 'zoneId'
        | 'stationId'
        | 'plotId'
        | 'floorKind'
        | 'wallVariant'
        | 'smallStructure'
        | 'floorDecal'
      >
    >,
  ): void => {
    if (x < 0 || y < 0 || x >= MAP_WIDTH || y >= MAP_HEIGHT) {
      return;
    }
    tiles[tileIndex(x, y)] = { x, y, type, ...extra };
  };

  const fillRect = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    type: TileType,
    extra?: Partial<
      Pick<
        MapTile,
        | 'zoneId'
        | 'stationId'
        | 'plotId'
        | 'floorKind'
        | 'wallVariant'
        | 'smallStructure'
        | 'floorDecal'
      >
    >,
  ): void => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        setTile(x, y, type, extra);
      }
    }
  };

  const addPerimeterBorder = (rect: Rect, wallVariant: WallVariant): void => {
    for (let y = rect.y0 - 1; y <= rect.y1 + 1; y++) {
      for (let x = rect.x0 - 1; x <= rect.x1 + 1; x++) {
        const onEdge =
          x === rect.x0 - 1 || x === rect.x1 + 1 || y === rect.y0 - 1 || y === rect.y1 + 1;
        if (!onEdge) {
          continue;
        }
        const existing = getRawTile(x, y);
        if (!existing || existing.type === 'VOID' || existing.type === 'WALL') {
          setTile(x, y, 'WALL', { wallVariant });
        }
      }
    }
  };

  // 1. Central Spacious Chapel Courtyard (20x16: x 38..57, y 40..55, centerline x = 48.0)
  addPerimeterBorder(COURTYARD_RECT, COURTYARD_PERIMETER_WALL);
  fillRect(
    COURTYARD_RECT.x0,
    COURTYARD_RECT.y0,
    COURTYARD_RECT.x1,
    COURTYARD_RECT.y1,
    'CHAPEL_FLOOR',
  );

  // Chapel solid foundation (44..51, 44..47) leaves 4 walkable north rows (y=40..43) behind the Chapel & 8 front plaza rows (y=48..55)
  const chapelBuilding: MultiTileFootprint = {
    x: 44,
    y: 44,
    width: 8,
    height: 4,
  };
  fillRect(
    chapelBuilding.x,
    chapelBuilding.y,
    chapelBuilding.x + chapelBuilding.width - 1,
    chapelBuilding.y + chapelBuilding.height - 1,
    'CHAPEL_BUILDING',
  );

  // 5 Multi-Square Daytime Stations with generous spacing around the Chapel & Medallion Plaza
  const stations: StationPlacement[] = [
    {
      id: 'blacksmith',
      name: 'Blacksmith Forge',
      x: 39,
      y: 42,
      width: 3,
      height: 2,
      textureKey: 'station_blacksmith',
    },
    {
      id: 'weapons_master',
      name: 'Weapons Master Pavilion',
      x: 54,
      y: 42,
      width: 3,
      height: 2,
      textureKey: 'station_weapons_master',
    },
    {
      id: 'sacrificial_altar',
      name: 'Sacrificial Altar',
      x: 39,
      y: 52,
      width: 2,
      height: 2,
      textureKey: 'station_sacrificial_altar',
    },
    {
      id: 'chapel_altar',
      name: 'Chapel Altar',
      x: 43,
      y: 52,
      width: 2,
      height: 2,
      textureKey: 'station_chapel_altar',
    },
    {
      id: 'chapel_bell',
      name: 'Chapel Bell',
      x: 55,
      y: 52,
      width: 2,
      height: 2,
      textureKey: 'station_chapel_bell',
    },
  ];

  for (const st of stations) {
    for (let dy = 0; dy < st.height; dy++) {
      for (let dx = 0; dx < st.width; dx++) {
        const isBase = dy >= st.height - STATION_BASE_ROWS;
        setTile(st.x + dx, st.y + dy, isBase ? 'STATION' : 'CHAPEL_FLOOR', { stationId: st.id });
      }
    }
  }

  // 2. Zones: a 1-tile perimeter wall around every hand-drawn plan area
  for (const plan of ZONE_PLANS) {
    const { wallVariant } = getZoneById(plan.id).theme;
    for (const area of plan.areas) {
      addPerimeterBorder(planAreaRect(area), wallVariant);
    }
  }

  // Re-assert Courtyard stone perimeter walls so the Sanctuary border stays consistently stone_wall
  addPerimeterBorder(COURTYARD_RECT, COURTYARD_PERIMETER_WALL);

  const registerGatewayRect = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    type: 'GATE' | 'ALLEY',
    zoneId: ZoneId,
  ): void => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        setTile(x, y, type, { zoneId, floorKind: 'path' });
      }
    }
  };

  // Open archway from Courtyard north wall into Zone 1 (centered on x = 48.0)
  registerGatewayRect(46, 39, 49, 39, 'ALLEY', 1);
  // Zone 2 gates (includes required tile (58, 48))
  registerGatewayRect(58, 47, 58, 49, 'GATE', 2);
  registerGatewayRect(59, 39, 60, 39, 'GATE', 2);
  // Zone 3 gates (South Courtyard gate is 2x1 centered on x = 48.0)
  registerGatewayRect(47, 56, 48, 56, 'GATE', 3);
  registerGatewayRect(62, 62, 63, 62, 'GATE', 3);
  // Zone 4 gates (cross-zone gate with Zone 3 uses zoneId 4 for strict progressive gating)
  registerGatewayRect(37, 47, 37, 49, 'GATE', 4);
  registerGatewayRect(35, 39, 36, 39, 'GATE', 4);
  registerGatewayRect(32, 62, 33, 62, 'GATE', 4);
  // Zone 5 gates along north border of Zone 1
  registerGatewayRect(47, 19, 49, 19, 'GATE', 5);
  registerGatewayRect(36, 19, 37, 19, 'GATE', 5);
  registerGatewayRect(58, 19, 59, 19, 'GATE', 5);

  // The pillars of the two vertical Courtyard gates stand on the first and last tile of the opening
  for (const [x, y] of [
    [58, 47],
    [58, 49],
    [37, 47],
    [37, 49],
  ] as const) {
    getRawTile(x, y)!.gatePillar = true;
  }

  const plots: PlotPlacement[] = [];

  // 3. Fill every Zone from its hand-drawn plan (see zonePlans.ts)
  for (const plan of ZONE_PLANS) {
    const { wallVariant } = getZoneById(plan.id).theme;
    const interior: TileCoord[] = [];
    const zonePlots: TileCoord[] = [];

    for (const { x0, y0, rows } of plan.areas) {
      rows.forEach((row, dy) => {
        [...row].forEach((symbol, dx) => {
          const x = x0 + dx;
          const y = y0 + dy;
          interior.push({ x, y });
          if (symbol === ':' || symbol === '.') {
            setTile(x, y, 'ALLEY', {
              zoneId: plan.id,
              floorKind: symbol === ':' ? 'path' : 'dirt',
            });
          } else if (symbol === 'P') {
            zonePlots.push({ x, y });
          } else {
            const smallStructure = PLAN_MONUMENTS[symbol];
            if (symbol !== '#' && !smallStructure) {
              throw new Error(`Unknown symbol "${symbol}" in Zone ${plan.id} plan at (${x}, ${y})`);
            }
            setTile(x, y, 'WALL', {
              zoneId: plan.id,
              wallVariant,
              floorKind: 'dirt',
              ...(smallStructure ? { smallStructure } : {}),
            });
          }
        });
      });
    }

    // Plot ids run top-to-bottom, left-to-right
    zonePlots.sort((a, b) => a.y - b.y || a.x - b.x);
    const isPlot = (x: number, y: number) => zonePlots.some((p) => p.x === x && p.y === y);
    let plotCount = 0;
    for (const { x, y } of zonePlots) {
      if (getRawTile(x, y)?.type === 'PLOT') {
        continue; // already part of a bigger grave
      }
      // Touching `P` squares form one rectangular grave
      let width = 1;
      let height = 1;
      while (isPlot(x + width, y)) width += 1;
      while (isPlot(x, y + height)) height += 1;
      plotCount += 1;
      const plotId = `z${plan.id}_p${plotCount}`;
      plots.push({ plotId, zoneId: plan.id, x, y, width, height });
      for (let ty = y; ty < y + height; ty++) {
        for (let tx = x; tx < x + width; tx++) {
          setTile(tx, ty, 'PLOT', { zoneId: plan.id, plotId, floorKind: 'dirt' });
        }
      }
    }

    // Walls that touch only cobblestone stand on cobblestone; all others stand on dirt
    for (const { x, y } of interior) {
      const tile = getRawTile(x, y);
      if (tile?.type !== 'WALL' || tile.smallStructure) {
        continue;
      }
      const floors = ORTHO_DIRS.map(([dx, dy]) => getRawTile(x + dx, y + dy))
        .filter((t) => t?.type === 'ALLEY')
        .map((t) => t?.floorKind);
      if (floors.length > 0 && floors.every((kind) => kind === 'path')) {
        tile.floorKind = 'path';
      }
    }

    // Scatter flat, walkable floor decals
    const rand = mulberry32(plan.decalSeed);
    for (const { x, y } of interior) {
      const tile = getRawTile(x, y);
      if (tile?.type !== 'ALLEY') {
        continue;
      }
      const isDirt = tile.floorKind === 'dirt';
      if (rand() < (isDirt ? DIRT_DECAL_CHANCE : PATH_DECAL_CHANCE)) {
        const pool = (isDirt ? DECAL_POOLS_DIRT : DECAL_POOLS_PATH)[plan.id];
        tile.floorDecal = pool[Math.floor(rand() * pool.length)]!;
      }
    }
  }

  // 4. Courtyard Lantern Posts (6 symmetric lanterns along x=45 & x=50, centered on x=48.0)
  const courtyardLanterns: TileCoord[] = [
    { x: 45, y: 40 },
    { x: 50, y: 40 },
    { x: 45, y: 48 },
    { x: 50, y: 48 },
    { x: 45, y: 55 },
    { x: 50, y: 55 },
  ];

  // 5. Environmental Trees & Boulders on VOID forest rim and select outer perimeter WALL posts
  const envProps: EnvPropPlacement[] = [];
  for (let y = 2; y < MAP_HEIGHT - 2; y += 2) {
    for (let x = 2; x < MAP_WIDTH - 2; x += 2) {
      const tile = getRawTile(x, y);
      if (!tile || tile.type !== 'VOID') {
        continue;
      }
      let nearPlayable = false;
      for (let dy = -6; dy <= 6 && !nearPlayable; dy += 2) {
        for (let dx = -6; dx <= 6; dx += 2) {
          const nt = getRawTile(x + dx, y + dy);
          if (nt && nt.type !== 'VOID') {
            nearPlayable = true;
            break;
          }
        }
      }
      if (!nearPlayable) {
        continue;
      }
      const h = hash2D(x, y);
      if (h < 0.24) {
        envProps.push({ kind: 'oak_tree', x, y, scale: 0.45 + h * 0.6 });
      } else if (h < 0.46) {
        envProps.push({ kind: 'cypress_tree', x, y, scale: 0.46 + (h - 0.24) * 0.5 });
      } else if (h < 0.56) {
        envProps.push({ kind: 'boulder', x, y, scale: 0.42 + (h - 0.46) * 0.8 });
      }
    }
  }

  // Accent cypresses & boulders on select outer perimeter wall corners (never on smallStructures)
  const perimeterAccents: ReadonlyArray<readonly [EnvPropKind, number, number, number]> = [
    ['cypress_tree', 33, 20, 0.44],
    ['cypress_tree', 62, 20, 0.44],
    ['cypress_tree', 33, 38, 0.44],
    ['cypress_tree', 62, 38, 0.44],
    ['oak_tree', 87, 45, 0.45],
    ['oak_tree', 87, 56, 0.45],
    ['boulder', 27, 63, 0.44],
    ['boulder', 68, 63, 0.44],
    ['cypress_tree', 27, 81, 0.46],
    ['cypress_tree', 68, 81, 0.46],
    ['boulder', 4, 44, 0.44],
    ['boulder', 4, 57, 0.44],
    ['cypress_tree', 19, 4, 0.46],
    ['cypress_tree', 76, 4, 0.46],
  ];

  for (const [kind, x, y, scale] of perimeterAccents) {
    const tile = getRawTile(x, y);
    if (tile && tile.type === 'WALL' && !tile.smallStructure && tile.zoneId === undefined) {
      envProps.push({ kind, x, y, scale });
    }
  }

  return {
    width: MAP_WIDTH,
    height: MAP_HEIGHT,
    tiles,
    chapelBuilding,
    stations,
    plots,
    spawnTile: { x: 48, y: 51 },
    courtyardLanterns,
    envProps,
  };
}
