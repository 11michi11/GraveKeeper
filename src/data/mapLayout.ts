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
import { getZoneById } from './zones';

export interface MultiTileFootprint {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface StationPlacement extends MultiTileFootprint {
  id: StationId;
  name: string;
  textureKey: string;
}

export interface PlotPlacement {
  plotId: string;
  zoneId: ZoneId;
  x: number;
  y: number;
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

interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface ZoneBlueprint {
  id: ZoneId;
  seed: number;
  interiorRects: readonly Rect[];
  mainPaths: readonly Rect[];
}

const ORTHO_DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** Courtyard interior bounds (x 38..57, y 40..55); its perimeter walls lie one tile outside. */
export const COURTYARD_RECT: Readonly<Rect> = { x0: 38, y0: 40, x1: 57, y1: 55 };
const isStructuralWallTile = (tile: MapTile | null): boolean =>
  tile !== null && tile.type === 'WALL' && !tile.smallStructure;

/**
 * True when a grave or monument at (x, y) would read as a missing piece of wall: it sits between
 * two walls (2 tiles away on both sides) that do not both run across its line. Monuments are
 * stricter, as they are wall-sized stone: not even a single wall end may point straight at them.
 */
export function isAlignedWithWall(
  tileAt: (x: number, y: number) => MapTile | null,
  x: number,
  y: number,
): boolean {
  const wall = (wx: number, wy: number): boolean => isStructuralWallTile(tileAt(wx, wy));
  return (
    [
      [1, 0],
      [0, 1],
    ] as const
  ).some(([dx, dy]) => {
    const isMonument = tileAt(x, y)?.smallStructure !== undefined;
    const sides = [-1, 1].map((dir) => {
      const wx = x + dx * 2 * dir;
      const wy = y + dy * 2 * dir;
      const before = wall(wx + dy, wy + dx);
      const after = wall(wx - dy, wy - dx);
      return {
        wall: wall(wx, wy),
        pointsHere: wall(wx, wy) && !before && !after && wall(wx + dx * dir, wy + dy * dir),
        runsAcross: before && after,
      };
    });
    return (
      (isMonument && sides.some((side) => side.pointsHere)) ||
      (sides.every((side) => side.wall) && !sides.every((side) => side.runsAcross))
    );
  });
}

const COURTYARD_PERIMETER_WALL: WallVariant = 'stone_wall';
/** Minimum Chebyshev distance from a grave plot to any main avenue tile and to the Zone edge. */
export const PLOT_EDGE_CLEARANCE_TILES = 3;
/** Squared spacing beyond which extra distance no longer matters when spreading items. */
const SPREAD_CAP_SQ = 25;
/** Score penalty per wall tile opened to make a grave or monument stand free. */
const OPENED_WALL_COST = 5;
/** Monuments per interior tile of a Zone. */
const MONUMENT_RATE = 0.02;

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

function coordKey(x: number, y: number): string {
  return `${x},${y}`;
}

function shuffleInPlace<T>(items: T[], rand: () => number): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = items[i]!;
    items[i] = items[j]!;
    items[j] = tmp;
  }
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
        setTile(st.x + dx, st.y + dy, 'STATION', { stationId: st.id });
      }
    }
  }

  // 2. Define 5 Gated Zones & Their Main Cobblestone Avenues
  const zoneBlueprints: readonly ZoneBlueprint[] = [
    {
      // Zone 1 — Old Parish Yard (North, 28x19 = 532 tiles, 10 plots)
      id: 1,
      seed: 101101,
      interiorRects: [{ x0: 34, y0: 20, x1: 61, y1: 38 }],
      mainPaths: [
        { x0: 47, y0: 20, x1: 48, y1: 38 }, // Central N-S spine
        { x0: 46, y0: 37, x1: 49, y1: 38 }, // Archway landing from Courtyard
        { x0: 47, y0: 20, x1: 49, y1: 20 }, // North Zone 5 center gate landing
        { x0: 36, y0: 29, x1: 59, y1: 30 }, // Central E-W parish avenue
        { x0: 36, y0: 20, x1: 36, y1: 38 }, // West side lane (Zone 4 <-> Zone 5 west gate)
        { x0: 35, y0: 38, x1: 36, y1: 38 }, // Zone 4 gate landing
        { x0: 36, y0: 20, x1: 37, y1: 20 }, // Zone 5 west gate landing
        { x0: 59, y0: 20, x1: 59, y1: 38 }, // East side lane (Zone 2 <-> Zone 5 east gate)
        { x0: 59, y0: 38, x1: 60, y1: 38 }, // Zone 2 gate landing
        { x0: 58, y0: 20, x1: 59, y1: 20 }, // Zone 5 east gate landing
      ],
    },
    {
      // Zone 2 — East Orchard (East, 28x22 = 616 tiles, 15 plots)
      id: 2,
      seed: 202202,
      interiorRects: [{ x0: 59, y0: 40, x1: 86, y1: 61 }],
      mainPaths: [
        { x0: 59, y0: 48, x1: 84, y1: 49 }, // Main E-W orchard avenue from Courtyard gate (58,48)
        { x0: 59, y0: 47, x1: 59, y1: 49 }, // Courtyard gate landing
        { x0: 59, y0: 40, x1: 60, y1: 47 }, // North connector to Zone 1 gate
        { x0: 62, y0: 50, x1: 63, y1: 61 }, // South connector to Zone 3 gate
        { x0: 72, y0: 42, x1: 73, y1: 59 }, // Mid N-S orchard cross-avenue
        { x0: 83, y0: 42, x1: 83, y1: 59 }, // Outer east orchard promenade
      ],
    },
    {
      // Zone 3 — South Crypts (South, 20x6 vestibule + 40x24 hall = 1080 tiles, 20 plots)
      id: 3,
      seed: 303303,
      interiorRects: [
        { x0: 38, y0: 57, x1: 57, y1: 62 },
        { x0: 28, y0: 63, x1: 67, y1: 86 },
      ],
      mainPaths: [
        { x0: 47, y0: 57, x1: 48, y1: 84 }, // Central N-S crypt avenue
        { x0: 47, y0: 57, x1: 48, y1: 57 }, // Courtyard south gate landing (1:1 match with 2-wide gate)
        { x0: 40, y0: 59, x1: 55, y1: 60 }, // Upper vestibule crossway
        { x0: 30, y0: 73, x1: 65, y1: 74 }, // Main E-W crypt boulevard
        { x0: 32, y0: 63, x1: 33, y1: 84 }, // West wing avenue (Zone 4 gate)
        { x0: 62, y0: 63, x1: 63, y1: 84 }, // East wing avenue (Zone 2 gate)
      ],
    },
    {
      // Zone 4 — West Ossuary (West, 32x22 = 704 tiles, 25 plots)
      id: 4,
      seed: 404404,
      interiorRects: [{ x0: 5, y0: 40, x1: 36, y1: 61 }],
      mainPaths: [
        { x0: 7, y0: 48, x1: 36, y1: 49 }, // Main E-W ossuary avenue
        { x0: 36, y0: 47, x1: 36, y1: 49 }, // Courtyard west gate landing
        { x0: 35, y0: 40, x1: 36, y1: 47 }, // North connector to Zone 1 gate
        { x0: 32, y0: 50, x1: 33, y1: 61 }, // South connector to Zone 3 gate
        { x0: 20, y0: 42, x1: 21, y1: 59 }, // Mid N-S ossuary hall
        { x0: 8, y0: 42, x1: 9, y1: 59 }, // Outer west ossuary lane
      ],
    },
    {
      // Zone 5 — Outer Catacombs (Far North, 56x15 = 840 tiles, 30 plots)
      id: 5,
      seed: 505505,
      interiorRects: [{ x0: 20, y0: 4, x1: 75, y1: 18 }],
      mainPaths: [
        { x0: 22, y0: 10, x1: 73, y1: 11 }, // Grand E-W catacomb spine
        { x0: 47, y0: 6, x1: 48, y1: 18 }, // Center gate avenue
        { x0: 47, y0: 18, x1: 49, y1: 18 }, // Center gate landing
        { x0: 36, y0: 6, x1: 37, y1: 18 }, // West gate avenue
        { x0: 58, y0: 6, x1: 59, y1: 18 }, // East gate avenue
        { x0: 24, y0: 6, x1: 24, y1: 16 }, // Far west catacomb wing
        { x0: 71, y0: 6, x1: 71, y1: 16 }, // Far east catacomb wing
      ],
    },
  ];

  // Lay down outer perimeter walls for every zone using each zone's single wallVariant
  for (const bp of zoneBlueprints) {
    const { wallVariant } = getZoneById(bp.id).theme;
    for (const rect of bp.interiorRects) {
      addPerimeterBorder(rect, wallVariant);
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

  // 3. Build each Zone's ~50% Structural Maze Interior
  for (const bp of zoneBlueprints) {
    const zoneDef = getZoneById(bp.id);
    const theme = zoneDef.theme;
    const rand = mulberry32(bp.seed);

    // Collect exact interior tile set for this zone
    const interiorSet = new Set<string>();
    const interiorCoords: TileCoord[] = [];
    for (const rect of bp.interiorRects) {
      for (let y = rect.y0; y <= rect.y1; y++) {
        for (let x = rect.x0; x <= rect.x1; x++) {
          const key = coordKey(x, y);
          if (!interiorSet.has(key)) {
            interiorSet.add(key);
            interiorCoords.push({ x, y });
          }
        }
      }
    }

    // Initialize entire zone interior as WALL with the zone's single wallVariant
    for (const { x, y } of interiorCoords) {
      setTile(x, y, 'WALL', {
        zoneId: bp.id,
        wallVariant: theme.wallVariant,
        floorKind: 'dirt',
      });
    }

    const walkableSet = new Set<string>();
    const walkableCoords: TileCoord[] = [];

    const carveAlley = (x: number, y: number, floorKind: FloorKind): void => {
      const key = coordKey(x, y);
      if (!interiorSet.has(key)) {
        return;
      }
      setTile(x, y, 'ALLEY', { zoneId: bp.id, floorKind });
      if (!walkableSet.has(key)) {
        walkableSet.add(key);
        walkableCoords.push({ x, y });
      }
    };

    // 3a. Carve main cobblestone avenues ('path')
    for (const pathRect of bp.mainPaths) {
      for (let y = pathRect.y0; y <= pathRect.y1; y++) {
        for (let x = pathRect.x0; x <= pathRect.x1; x++) {
          carveAlley(x, y, 'path');
        }
      }
    }

    // 3b. Lattice maze with strictly single-tile walls (never a solid 2x2 block of WALL/PLOT).
    // Every 2x2 window of the zone interior contains at least one "cell" tile that stays open,
    // so no solid 2x2 can ever form; cells sit at even offsets of each interior rect plus its
    // last row/column, which also keeps the rows/columns touching a perimeter wall free of
    // wall runs (adjacent areas share one 1-tile boundary wall; maze walls meet it only as
    // single-tile T-joins). Cells are joined into one 4-connected region by a seeded
    // recursive-backtracker over the units (cells + reserved avenues), then extra loop passages
    // or single-tile fill walls steer the obstacle density to ~50%.
    const avenueKeys = new Set<string>(walkableSet);
    const rectOfTile = (x: number, y: number): Rect | undefined =>
      bp.interiorRects.find((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1);

    // Per-axis cell coordinates of one rect. Cells sit every 2nd tile from each border so the
    // tiles touching a perimeter wall never form wall runs. When the extent is even, a "seam"
    // (a 2-wide band that follows the longest 2-wide avenue) takes up the parity slip: the
    // lattice is anchored at the near border on one side and at the far border on the other.
    interface AxisProfile {
      cells: Set<number>;
      seam: Set<number>;
    }
    const buildAxisProfile = (
      lo: number,
      hi: number,
      lanes: ReadonlyArray<{ a: number; overlap: number }>,
    ): AxisProfile => {
      const cells = new Set<number>();
      const seam = new Set<number>();
      if ((hi - lo + 1) % 2 === 1) {
        for (let v = lo; v <= hi; v += 2) cells.add(v);
        return { cells, seam };
      }
      let best: { a: number; overlap: number } | null = null;
      for (const lane of lanes) {
        if (lane.a >= lo + 2 && lane.a + 1 <= hi - 2 && (!best || lane.overlap > best.overlap)) {
          best = lane;
        }
      }
      if (best) {
        seam.add(best.a);
        seam.add(best.a + 1);
        cells.add(best.a);
        cells.add(best.a + 1);
        for (let v = lo; v <= best.a - 1; v += 2) cells.add(v);
        for (let v = hi; v >= best.a + 2; v -= 2) cells.add(v);
      } else {
        for (let v = lo; v <= hi; v += 2) cells.add(v);
        cells.add(hi);
      }
      return { cells, seam };
    };
    const rectProfiles = new Map<Rect, { xs: AxisProfile; ys: AxisProfile }>();
    for (const r of bp.interiorRects) {
      const xLanes: Array<{ a: number; overlap: number }> = [];
      const yLanes: Array<{ a: number; overlap: number }> = [];
      for (const path of bp.mainPaths) {
        const overlapY = Math.min(path.y1, r.y1) - Math.max(path.y0, r.y0) + 1;
        const overlapX = Math.min(path.x1, r.x1) - Math.max(path.x0, r.x0) + 1;
        if (path.x1 - path.x0 === 1 && overlapY > 0) xLanes.push({ a: path.x0, overlap: overlapY });
        if (path.y1 - path.y0 === 1 && overlapX > 0) yLanes.push({ a: path.y0, overlap: overlapX });
      }
      rectProfiles.set(r, {
        xs: buildAxisProfile(r.x0, r.x1, xLanes),
        ys: buildAxisProfile(r.y0, r.y1, yLanes),
      });
    }
    const isSeamTile = (x: number, y: number): boolean => {
      const r = rectOfTile(x, y);
      const profile = r ? rectProfiles.get(r) : undefined;
      return profile !== undefined && (profile.xs.seam.has(x) || profile.ys.seam.has(y));
    };
    const isLatticeOpen = (x: number, y: number): boolean => {
      const r = rectOfTile(x, y);
      const profile = r ? rectProfiles.get(r) : undefined;
      if (!profile) return false;
      if (profile.xs.seam.has(x) || profile.ys.seam.has(y)) return true;
      return profile.xs.cells.has(x) && profile.ys.cells.has(y);
    };

    const isOpenAt = (x: number, y: number): boolean => getRawTile(x, y)?.type === 'ALLEY';
    const isObstacleAt = (x: number, y: number): boolean => {
      const t = getRawTile(x, y);
      return t !== null && (t.type === 'WALL' || t.type === 'PLOT');
    };
    const openGround = (x: number, y: number): void => {
      setTile(x, y, 'ALLEY', { zoneId: bp.id, floorKind: 'dirt' });
    };
    const closeGround = (x: number, y: number): void => {
      setTile(x, y, 'WALL', {
        zoneId: bp.id,
        wallVariant: theme.wallVariant,
        floorKind: 'dirt',
      });
    };

    // A lattice cell is opened only where some 2x2 window containing it would otherwise be
    // solid (windows already broken by an avenue tile or an earlier cell need no extra cell).
    const latticeCells: TileCoord[] = [];
    for (const { x, y } of interiorCoords) {
      if (isLatticeOpen(x, y) && !isOpenAt(x, y)) {
        latticeCells.push({ x, y });
      }
    }
    const windowNeedsCell = (x: number, y: number): boolean => {
      for (const [ox, oy] of [
        [0, 0],
        [-1, 0],
        [0, -1],
        [-1, -1],
      ] as const) {
        let solid = true;
        for (const [qx, qy] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ] as const) {
          const tx = x + ox + qx;
          const ty = y + oy + qy;
          if (tx === x && ty === y) continue;
          if (!isObstacleAt(tx, ty)) {
            solid = false;
            break;
          }
        }
        if (solid) return true;
      }
      return false;
    };
    const skippedCells: TileCoord[] = [];
    for (const c of latticeCells) {
      if (isSeamTile(c.x, c.y) || windowNeedsCell(c.x, c.y)) {
        openGround(c.x, c.y);
      } else {
        skippedCells.push(c);
      }
    }

    // Union-find over open tiles
    const parent = new Map<number, number>();
    const idOf = (x: number, y: number): number => y * MAP_WIDTH + x;
    const find = (a: number): number => {
      let root = a;
      while (parent.get(root) !== root) {
        root = parent.get(root)!;
      }
      let cur = a;
      while (parent.get(cur) !== root) {
        const next = parent.get(cur)!;
        parent.set(cur, root);
        cur = next;
      }
      return root;
    };
    const union = (a: number, b: number): void => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) {
        parent.set(ra, rb);
      }
    };
    for (const { x, y } of interiorCoords) {
      if (isOpenAt(x, y)) {
        parent.set(idOf(x, y), idOf(x, y));
      }
    }
    for (const { x, y } of interiorCoords) {
      if (!isOpenAt(x, y)) continue;
      if (isOpenAt(x + 1, y) && parent.has(idOf(x + 1, y))) union(idOf(x, y), idOf(x + 1, y));
      if (isOpenAt(x, y + 1) && parent.has(idOf(x, y + 1))) union(idOf(x, y), idOf(x, y + 1));
    }

    const openNeighborRoots = (x: number, y: number): number[] => {
      const roots: number[] = [];
      for (const [dx, dy] of ORTHO_DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (interiorSet.has(coordKey(nx, ny)) && isOpenAt(nx, ny)) {
          const root = find(idOf(nx, ny));
          if (!roots.includes(root)) roots.push(root);
        }
      }
      return roots;
    };
    const openPassage = (x: number, y: number): void => {
      const roots = openNeighborRoots(x, y);
      openGround(x, y);
      parent.set(idOf(x, y), idOf(x, y));
      for (const root of roots) {
        union(idOf(x, y), root);
      }
    };

    // Passage candidates: closed interior tiles that bridge >= 2 distinct open units
    interface Passage {
      x: number;
      y: number;
      units: number[];
    }
    const passages: Passage[] = [];
    const passagesByUnit = new Map<number, Passage[]>();
    for (const { x, y } of interiorCoords) {
      if (isOpenAt(x, y)) continue;
      const units = openNeighborRoots(x, y);
      if (units.length < 2) continue;
      const passage: Passage = { x, y, units };
      passages.push(passage);
      for (const u of units) {
        let list = passagesByUnit.get(u);
        if (!list) {
          list = [];
          passagesByUnit.set(u, list);
        }
        list.push(passage);
      }
    }
    for (const list of passagesByUnit.values()) {
      shuffleInPlace(list, rand);
    }

    // Seeded recursive-backtracker over units, starting at the first reserved avenue tile
    const firstAvenue = [...avenueKeys][0];
    const startCoord = firstAvenue ?? coordKey(interiorCoords[0]!.x, interiorCoords[0]!.y);
    const [startX, startY] = startCoord.split(',').map(Number) as [number, number];
    const unitStack: number[] = [find(idOf(startX!, startY!))];
    const unitCursor = new Map<number, number>();
    while (unitStack.length > 0) {
      const unit = unitStack[unitStack.length - 1]!;
      const list = passagesByUnit.get(unit) ?? [];
      let cursor = unitCursor.get(unit) ?? 0;
      let advanced = false;
      while (cursor < list.length) {
        const passage = list[cursor]!;
        cursor += 1;
        if (isOpenAt(passage.x, passage.y)) continue;
        const roots = openNeighborRoots(passage.x, passage.y);
        const here = find(unit);
        const other = passage.units.find((u) => find(u) !== here);
        if (other === undefined || roots.length < 2) continue;
        openPassage(passage.x, passage.y);
        unitStack.push(other);
        advanced = true;
        break;
      }
      unitCursor.set(unit, cursor);
      if (!advanced) {
        unitStack.pop();
      }
    }
    // Kruskal sweep: join any component the backtracker could not reach through its own units
    const sweep = [...passages];
    shuffleInPlace(sweep, rand);
    for (const passage of sweep) {
      if (!isOpenAt(passage.x, passage.y) && openNeighborRoots(passage.x, passage.y).length >= 2) {
        openPassage(passage.x, passage.y);
      }
    }

    // Safety net: if skipping cells ever split the ground, restore the full lattice and rejoin
    const countComponents = (): number => {
      const roots = new Set<number>();
      for (const { x, y } of interiorCoords) {
        if (isOpenAt(x, y)) roots.add(find(idOf(x, y)));
      }
      return roots.size;
    };
    if (countComponents() > 1) {
      for (const c of skippedCells) {
        if (!isOpenAt(c.x, c.y)) {
          parent.set(idOf(c.x, c.y), idOf(c.x, c.y));
          openGround(c.x, c.y);
          for (const [dx, dy] of ORTHO_DIRS) {
            if (isOpenAt(c.x + dx, c.y + dy) && parent.has(idOf(c.x + dx, c.y + dy))) {
              union(idOf(c.x, c.y), idOf(c.x + dx, c.y + dy));
            }
          }
        }
      }
      const rejoin = interiorCoords.filter(({ x, y }) => !isOpenAt(x, y));
      shuffleInPlace(rejoin, rand);
      for (const c of rejoin) {
        if (!isOpenAt(c.x, c.y) && openNeighborRoots(c.x, c.y).length >= 2) {
          openPassage(c.x, c.y);
        }
      }
    }

    const countWallTiles = (): number => {
      let n = 0;
      for (const { x, y } of interiorCoords) {
        if (getRawTile(x, y)?.type === 'WALL') n += 1;
      }
      return n;
    };
    const targetObstacles = Math.round(interiorCoords.length * 0.5);
    let wallCount = countWallTiles();

    // Too dense: open extra straight-through passages (adds loops for kiting)
    if (wallCount > targetObstacles) {
      const loopCandidates = interiorCoords.filter(({ x, y }) => {
        if (isOpenAt(x, y)) return false;
        const horizontal = isOpenAt(x - 1, y) && isOpenAt(x + 1, y);
        const vertical = isOpenAt(x, y - 1) && isOpenAt(x, y + 1);
        return horizontal || vertical;
      });
      shuffleInPlace(loopCandidates, rand);
      for (const c of loopCandidates) {
        if (wallCount <= targetObstacles) break;
        const horizontal = isOpenAt(c.x - 1, c.y) && isOpenAt(c.x + 1, c.y);
        const vertical = isOpenAt(c.x, c.y - 1) && isOpenAt(c.x, c.y + 1);
        if (!isOpenAt(c.x, c.y) && (horizontal || vertical)) {
          openPassage(c.x, c.y);
          wallCount -= 1;
        }
      }
    }

    // Too sparse: add single-tile fill walls that keep every rule (no 2x2, one connected region)
    if (wallCount < targetObstacles) {
      const ring: ReadonlyArray<readonly [number, number]> = [
        [0, -1],
        [1, -1],
        [1, 0],
        [1, 1],
        [0, 1],
        [-1, 1],
        [-1, 0],
        [-1, -1],
      ];
      const createsSolidBlock = (x: number, y: number): boolean => {
        for (const [ox, oy] of [
          [0, 0],
          [-1, 0],
          [0, -1],
          [-1, -1],
        ] as const) {
          const bx = x + ox;
          const by = y + oy;
          let solid = true;
          for (const [qx, qy] of [
            [0, 0],
            [1, 0],
            [0, 1],
            [1, 1],
          ] as const) {
            const tx = bx + qx;
            const ty = by + qy;
            if (tx === x && ty === y) continue;
            if (!isObstacleAt(tx, ty)) {
              solid = false;
              break;
            }
          }
          if (solid) return true;
        }
        return false;
      };
      const isSimplePoint = (x: number, y: number): boolean => {
        const open = ring.map(([dx, dy]) => isOpenAt(x + dx, y + dy));
        if (open.every(Boolean)) return true;
        const arcOf: number[] = new Array<number>(8).fill(-1);
        let arc = -1;
        const start = open.findIndex((o) => !o);
        for (let k = 1; k <= 8; k++) {
          const i = (start + k) % 8;
          if (!open[i]) continue;
          const prev = (i + 7) % 8;
          if (!open[prev]) arc += 1;
          arcOf[i] = arc;
        }
        let seen = -2;
        for (const i of [0, 2, 4, 6]) {
          if (!open[i]) continue;
          if (seen === -2) seen = arcOf[i]!;
          else if (arcOf[i] !== seen) return false;
        }
        return true;
      };

      for (let pass = 0; pass < 6 && wallCount < targetObstacles; pass++) {
        const fillCandidates = interiorCoords.filter(
          ({ x, y }) => isOpenAt(x, y) && !avenueKeys.has(coordKey(x, y)),
        );
        shuffleInPlace(fillCandidates, rand);
        let added = 0;
        for (const c of fillCandidates) {
          if (wallCount >= targetObstacles) break;
          if (createsSolidBlock(c.x, c.y) || !isSimplePoint(c.x, c.y)) continue;
          closeGround(c.x, c.y);
          wallCount += 1;
          added += 1;
        }
        if (added === 0) break;
      }
    }

    // Rebuild the walkable bookkeeping from the final ground
    walkableSet.clear();
    walkableCoords.length = 0;
    for (const { x, y } of interiorCoords) {
      const t = getRawTile(x, y);
      if (t && t.type === 'ALLEY') {
        t.floorKind = avenueKeys.has(coordKey(x, y)) ? 'path' : 'dirt';
        walkableSet.add(coordKey(x, y));
        walkableCoords.push({ x, y });
      }
    }

    // 3d. Place exact plot count on interior WALL tiles adjacent to walkable ALLEY tiles, strictly
    // inside the quarters between avenues: never beside an avenue, in the wall lining a quarter,
    // or along the Zone edge
    const isInsideQuarter = (x: number, y: number): boolean => {
      const reach = PLOT_EDGE_CLEARANCE_TILES - 1;
      for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
          if (!interiorSet.has(coordKey(x + dx, y + dy))) {
            return false;
          }
          const near = getRawTile(x + dx, y + dy);
          if (near?.type === 'ALLEY' && near.floorKind === 'path') {
            return false;
          }
        }
      }
      return true;
    };

    // Graves and monuments must never read as a piece of wall. Both are placed through
    // placeFreeStanding: the spot gets walkable ground on all 4 sides (touching walls are
    // opened), never lines up with a nearby wall end (see isAlignedWithWall), and never cuts off any ground.
    const isStructuralWallAt = (x: number, y: number): boolean => isStructuralWallTile(getRawTile(x, y));
    const freeStanding: TileCoord[] = [];
    const isGroundConnected = (): boolean => {
      const start = interiorCoords.find((c) => isOpenAt(c.x, c.y));
      if (!start) return true;
      const seen = new Set<string>([coordKey(start.x, start.y)]);
      const queue: TileCoord[] = [start];
      for (let i = 0; i < queue.length; i++) {
        const c = queue[i]!;
        for (const [dx, dy] of ORTHO_DIRS) {
          const key = coordKey(c.x + dx, c.y + dy);
          if (!seen.has(key) && interiorSet.has(key) && isOpenAt(c.x + dx, c.y + dy)) {
            seen.add(key);
            queue.push({ x: c.x + dx, y: c.y + dy });
          }
        }
      }
      return interiorCoords.every((c) => !isOpenAt(c.x, c.y) || seen.has(coordKey(c.x, c.y)));
    };
    /** Walls to open so that (x, y) stands free, or null when the spot cannot stand free. */
    const wallsToOpen = (x: number, y: number): TileCoord[] | null => {
      const here = getRawTile(x, y);
      if (!isStructuralWallAt(x, y) && !(here?.type === 'ALLEY' && here.floorKind === 'dirt')) {
        return null;
      }
      const walls: TileCoord[] = [];
      for (const [dx, dy] of ORTHO_DIRS) {
        const n = { x: x + dx, y: y + dy };
        if (!interiorSet.has(coordKey(n.x, n.y))) return null;
        if (isStructuralWallAt(n.x, n.y)) {
          walls.push(n);
        } else if (!isOpenAt(n.x, n.y)) {
          return null;
        }
      }
      return walls;
    };
    const placeFreeStanding = (x: number, y: number, place: () => void): boolean => {
      const walls = wallsToOpen(x, y);
      if (!walls) return false;
      const before = new Map<string, MapTile>();
      const remember = (c: TileCoord): void => {
        before.set(coordKey(c.x, c.y), { ...getRawTile(c.x, c.y)! });
      };
      remember({ x, y });
      for (const w of walls) {
        remember(w);
        openGround(w.x, w.y);
      }
      // Wall blocks left with no wall neighbor would look like debris, so open them as well
      for (const w of walls) {
        for (const [dx, dy] of ORTHO_DIRS) {
          const n = { x: w.x + dx, y: w.y + dy };
          if (
            (n.x !== x || n.y !== y) &&
            interiorSet.has(coordKey(n.x, n.y)) &&
            isStructuralWallAt(n.x, n.y) &&
            !ORTHO_DIRS.some(([ex, ey]) => isStructuralWallAt(n.x + ex, n.y + ey))
          ) {
            remember(n);
            openGround(n.x, n.y);
          }
        }
      }
      place();
      freeStanding.push({ x, y });
      if (!freeStanding.some((c) => isAlignedWithWall(getRawTile, c.x, c.y)) && isGroundConnected()) {
        return true;
      }
      freeStanding.pop();
      for (const tile of before.values()) {
        Object.assign(getRawTile(tile.x, tile.y)!, {
          smallStructure: undefined,
          plotId: undefined,
          wallVariant: undefined,
          ...tile,
        });
      }
      return false;
    };
    /** Places `count` items on the best-scoring spots; items keep `minGap` Chebyshev distance. */
    const placeSpread = (
      candidates: TileCoord[],
      count: number,
      minGap: number,
      place: (x: number, y: number) => void,
    ): TileCoord[] => {
      const chosen: TileCoord[] = [];
      const rejected = new Set<string>();
      while (chosen.length < count) {
        let best: TileCoord | null = null;
        let bestScore = Number.NEGATIVE_INFINITY;
        for (const cand of candidates) {
          if (rejected.has(coordKey(cand.x, cand.y))) continue;
          let spread = SPREAD_CAP_SQ;
          let tooClose = false;
          for (const p of chosen) {
            const dx = Math.abs(cand.x - p.x);
            const dy = Math.abs(cand.y - p.y);
            tooClose ||= Math.max(dx, dy) < minGap;
            spread = Math.min(spread, dx * dx + dy * dy);
          }
          const walls = tooClose ? null : wallsToOpen(cand.x, cand.y);
          if (!walls) continue;
          const score = spread - walls.length * OPENED_WALL_COST;
          if (score > bestScore) {
            bestScore = score;
            best = cand;
          }
        }
        if (!best) break;
        const { x, y } = best;
        if (placeFreeStanding(x, y, () => place(x, y))) {
          chosen.push(best);
        } else {
          rejected.add(coordKey(x, y));
        }
      }
      return chosen;
    };

    const plotCandidates = interiorCoords.filter((c) => isInsideQuarter(c.x, c.y));
    shuffleInPlace(plotCandidates, rand);
    const chosenPlots = placeSpread(plotCandidates, zoneDef.plotsAdded, 1, (x, y) =>
      setTile(x, y, 'PLOT', { zoneId: bp.id, floorKind: 'dirt' }),
    );

    // Sort plots top-to-bottom, left-to-right for clean, predictable plot IDs
    chosenPlots.sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x));
    for (let i = 0; i < chosenPlots.length; i++) {
      const p = chosenPlots[i]!;
      const plotId = `z${bp.id}_p${i + 1}`;
      plots.push({ plotId, zoneId: bp.id, x: p.x, y: p.y });
      setTile(p.x, p.y, 'PLOT', {
        zoneId: bp.id,
        plotId,
        floorKind: 'dirt',
      });
    }

    // 3e. Style interior WALL tiles with the Zone's single wallVariant & 1x1 smallStructures
    const interiorWalls: TileCoord[] = [];
    for (const c of interiorCoords) {
      const tile = getRawTile(c.x, c.y);
      if (tile && tile.type === 'WALL') {
        interiorWalls.push(c);
      }
    }

    // Assign single Zone wallVariant and matching underlying floorKind
    for (const c of interiorWalls) {
      let adjacentFloor: FloorKind = 'dirt';
      let touchesPath = false;
      let touchesDirt = false;
      for (const [dx, dy] of ORTHO_DIRS) {
        const nt = getRawTile(c.x + dx, c.y + dy);
        if (nt && nt.type === 'ALLEY') {
          if (nt.floorKind === 'dirt') {
            touchesDirt = true;
          } else {
            touchesPath = true;
          }
        }
      }
      if (touchesPath && !touchesDirt) {
        adjacentFloor = 'path';
      }

      setTile(c.x, c.y, 'WALL', {
        zoneId: bp.id,
        wallVariant: theme.wallVariant,
        floorKind: adjacentFloor,
      });
    }

    // A 1x1 monument is ordinary open ground with a statue on it. It only becomes cobblestone
    // when it sits inside a paved lane (>= 2 path alley neighbors, no dirt alley neighbor);
    // otherwise it stays dirt so it never forms an isolated square cobble patch.
    const resolveMonumentFloorKind = (x: number, y: number): FloorKind => {
      let pathNeighbors = 0;
      let dirtNeighbors = 0;
      for (const [dx, dy] of ORTHO_DIRS) {
        const nt = getRawTile(x + dx, y + dy);
        if (nt && nt.type === 'ALLEY') {
          if (nt.floorKind === 'path') {
            pathNeighbors += 1;
          } else {
            dirtNeighbors += 1;
          }
        }
      }
      return pathNeighbors >= 2 && dirtNeighbors === 0 ? 'path' : 'dirt';
    };

    // Place free-standing 1x1 smallStructures, at least 3 tiles apart
    const placeMonument = (x: number, y: number): void => {
      const kindIndex = Math.floor(rand() * theme.smallStructures.length);
      setTile(x, y, 'WALL', {
        zoneId: bp.id,
        wallVariant: theme.wallVariant,
        smallStructure: theme.smallStructures[kindIndex] ?? theme.smallStructures[0]!,
        floorKind: resolveMonumentFloorKind(x, y),
      });
    };

    const monumentCandidates = [...interiorCoords];
    shuffleInPlace(monumentCandidates, rand);
    placeSpread(
      monumentCandidates,
      Math.round(interiorCoords.length * MONUMENT_RATE),
      3,
      placeMonument,
    );
    // Openings and monuments changed the ground, so refresh the walkable list for the decals
    walkableCoords.length = 0;
    walkableCoords.push(...interiorCoords.filter((c) => isOpenAt(c.x, c.y)));

    // 3f. Scatter flat walkable non-blocking floorDecals (~20% of ALLEY tiles)
    const dirtPool = DECAL_POOLS_DIRT[bp.id];
    const pathPool = DECAL_POOLS_PATH[bp.id];
    for (const c of walkableCoords) {
      const tile = getRawTile(c.x, c.y);
      if (!tile || tile.type !== 'ALLEY') {
        continue;
      }
      const chance = tile.floorKind === 'dirt' ? 0.24 : 0.16;
      if (rand() < chance) {
        const pool = tile.floorKind === 'dirt' ? dirtPool : pathPool;
        const decal = pool[Math.floor(rand() * pool.length)] ?? pool[0]!;
        tile.floorDecal = decal;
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
    ['cypress_tree', 27, 86, 0.46],
    ['cypress_tree', 68, 86, 0.46],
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
