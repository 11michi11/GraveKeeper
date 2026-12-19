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

const COURTYARD_RECT: Rect = { x0: 38, y0: 40, x1: 57, y1: 55 };
const COURTYARD_PERIMETER_WALL: WallVariant = 'stone_wall';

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
  if (!tile) {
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
      return tile.zoneId !== undefined && tile.zoneId > unlockedZone;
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

  // 1. Central Spacious Chapel Courtyard (20x16: x 38..57, y 40..55)
  addPerimeterBorder(COURTYARD_RECT, COURTYARD_PERIMETER_WALL);
  fillRect(
    COURTYARD_RECT.x0,
    COURTYARD_RECT.y0,
    COURTYARD_RECT.x1,
    COURTYARD_RECT.y1,
    'CHAPEL_FLOOR',
  );

  // Chapel shifted North (44..51, 42..47) leaving 2 north rows (y=40..41) & 8 front plaza rows (y=48..55)
  const chapelBuilding: MultiTileFootprint = {
    x: 44,
    y: 42,
    width: 8,
    height: 6,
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
        { x0: 47, y0: 57, x1: 49, y1: 57 }, // Courtyard south gate landing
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

  // Record gate & archway coordinates before interior generation so plots stay clear of gateways
  const gatewayTiles = new Set<string>();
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
        gatewayTiles.add(coordKey(x, y));
      }
    }
  };

  // Open archway from Courtyard north wall into Zone 1
  registerGatewayRect(46, 39, 49, 39, 'ALLEY', 1);
  // Zone 2 gates (includes required tile (58, 48))
  registerGatewayRect(58, 47, 58, 49, 'GATE', 2);
  registerGatewayRect(59, 39, 60, 39, 'GATE', 2);
  // Zone 3 gates
  registerGatewayRect(47, 56, 49, 56, 'GATE', 3);
  registerGatewayRect(62, 62, 63, 62, 'GATE', 3);
  // Zone 4 gates (cross-zone gate with Zone 3 uses zoneId 4 for strict progressive gating)
  registerGatewayRect(37, 47, 37, 49, 'GATE', 4);
  registerGatewayRect(35, 39, 36, 39, 'GATE', 4);
  registerGatewayRect(32, 62, 33, 62, 'GATE', 4);
  // Zone 5 gates along north border of Zone 1
  registerGatewayRect(47, 19, 49, 19, 'GATE', 5);
  registerGatewayRect(36, 19, 37, 19, 'GATE', 5);
  registerGatewayRect(58, 19, 59, 19, 'GATE', 5);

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

    const countWalkableNeighbors = (x: number, y: number): number => {
      let count = 0;
      for (const [dx, dy] of ORTHO_DIRS) {
        if (walkableSet.has(coordKey(x + dx, y + dy))) {
          count += 1;
        }
      }
      return count;
    };

    // Target 50% walkable / 50% obstacle (WALL + PLOT) inside the zone
    const targetWalkable = Math.round(interiorCoords.length * 0.5);

    // 3b. Seeded Growing-Tree Maze Branch Carver ('dirt') for structured winding corridors & alcoves
    const active: TileCoord[] = [];
    const dirOrder: Array<readonly [number, number]> = [...ORTHO_DIRS];

    const growFromActive = (): void => {
      while (active.length > 0 && walkableSet.size < targetWalkable - 1) {
        const pickIdx = rand() < 0.72 ? active.length - 1 : Math.floor(rand() * active.length);
        const cur = active[pickIdx]!;
        shuffleInPlace(dirOrder, rand);

        let carved = false;
        for (const [dx, dy] of dirOrder) {
          const mx = cur.x + dx;
          const my = cur.y + dy;
          const ex = cur.x + dx * 2;
          const ey = cur.y + dy * 2;
          const mKey = coordKey(mx, my);
          const eKey = coordKey(ex, ey);

          if (!interiorSet.has(mKey) || !interiorSet.has(eKey)) {
            continue;
          }
          if (walkableSet.has(mKey) || walkableSet.has(eKey)) {
            continue;
          }
          if (countWalkableNeighbors(mx, my) !== 1) {
            continue;
          }
          const endNeighbors = countWalkableNeighbors(ex, ey);
          const allowLoop = endNeighbors === 1 && rand() < 0.14;
          if (endNeighbors !== 0 && !allowLoop) {
            continue;
          }

          carveAlley(mx, my, 'dirt');
          carveAlley(ex, ey, 'dirt');
          active.push({ x: ex, y: ey });
          carved = true;
          break;
        }

        if (!carved) {
          active.splice(pickIdx, 1);
        }
      }
    };

    // Seed maze roots off existing walkable lanes in multiple deterministic passes
    for (let pass = 0; pass < 4 && walkableSet.size < targetWalkable - 1; pass++) {
      const seeds = [...walkableCoords];
      shuffleInPlace(seeds, rand);

      for (const root of seeds) {
        if (walkableSet.size >= targetWalkable - 1) {
          break;
        }
        shuffleInPlace(dirOrder, rand);
        for (const [dx, dy] of dirOrder) {
          const mx = root.x + dx;
          const my = root.y + dy;
          const ex = root.x + dx * 2;
          const ey = root.y + dy * 2;
          const mKey = coordKey(mx, my);
          const eKey = coordKey(ex, ey);

          if (!interiorSet.has(mKey) || !interiorSet.has(eKey)) {
            continue;
          }
          if (walkableSet.has(mKey) || walkableSet.has(eKey)) {
            continue;
          }
          if (countWalkableNeighbors(mx, my) !== 1 || countWalkableNeighbors(ex, ey) !== 0) {
            continue;
          }

          carveAlley(mx, my, 'dirt');
          carveAlley(ex, ey, 'dirt');
          active.push({ x: ex, y: ey });
          growFromActive();
          break;
        }
      }
    }

    // 3c. Carve crisp 1-tile tactical dead-end alcoves ('dirt') up to exact targetWalkable
    if (walkableSet.size < targetWalkable) {
      const alcoveCandidates = interiorCoords.filter(
        (c) => !walkableSet.has(coordKey(c.x, c.y)) && countWalkableNeighbors(c.x, c.y) === 1,
      );
      shuffleInPlace(alcoveCandidates, rand);
      for (const c of alcoveCandidates) {
        if (walkableSet.size >= targetWalkable) {
          break;
        }
        if (!walkableSet.has(coordKey(c.x, c.y)) && countWalkableNeighbors(c.x, c.y) === 1) {
          carveAlley(c.x, c.y, 'dirt');
        }
      }
    }

    // Fallback: if still slightly below targetWalkable, open narrow connector pockets
    if (walkableSet.size < targetWalkable) {
      const extraCandidates = interiorCoords.filter(
        (c) => !walkableSet.has(coordKey(c.x, c.y)) && countWalkableNeighbors(c.x, c.y) === 2,
      );
      shuffleInPlace(extraCandidates, rand);
      for (const c of extraCandidates) {
        if (walkableSet.size >= targetWalkable) {
          break;
        }
        if (!walkableSet.has(coordKey(c.x, c.y)) && countWalkableNeighbors(c.x, c.y) <= 2) {
          carveAlley(c.x, c.y, 'dirt');
        }
      }
    }

    // 3d. Place exact plot count on interior WALL tiles adjacent to walkable ALLEY tiles
    const isNearGateway = (x: number, y: number): boolean => {
      for (const [dx, dy] of ORTHO_DIRS) {
        if (gatewayTiles.has(coordKey(x + dx, y + dy))) {
          return true;
        }
      }
      return false;
    };

    interface PlotCandidate {
      x: number;
      y: number;
      dirtNeighbors: number;
    }

    const plotCandidates: PlotCandidate[] = [];
    for (const c of interiorCoords) {
      if (walkableSet.has(coordKey(c.x, c.y))) {
        continue;
      }
      if (isNearGateway(c.x, c.y)) {
        continue;
      }
      let walkableNeighbors = 0;
      let dirtNeighbors = 0;
      for (const [dx, dy] of ORTHO_DIRS) {
        const nt = getRawTile(c.x + dx, c.y + dy);
        if (nt && nt.type === 'ALLEY' && nt.zoneId === bp.id) {
          walkableNeighbors += 1;
          if (nt.floorKind === 'dirt') {
            dirtNeighbors += 1;
          }
        }
      }
      if (walkableNeighbors > 0) {
        plotCandidates.push({ x: c.x, y: c.y, dirtNeighbors });
      }
    }

    shuffleInPlace(plotCandidates, rand);

    // Greedy farthest-point sampling for even distribution across the entire zone
    const chosenPlots: TileCoord[] = [];
    const chosenPlotKeys = new Set<string>();
    const plotsNeeded = zoneDef.plotsAdded;

    if (plotCandidates.length > 0 && plotsNeeded > 0) {
      const first =
        plotCandidates.find((p) => p.dirtNeighbors > 0) ?? plotCandidates[0]!;
      chosenPlots.push({ x: first.x, y: first.y });
      chosenPlotKeys.add(coordKey(first.x, first.y));
    }

    while (chosenPlots.length < plotsNeeded) {
      let bestCandidate: PlotCandidate | null = null;
      let bestScore = -1;

      for (const cand of plotCandidates) {
        const key = coordKey(cand.x, cand.y);
        if (chosenPlotKeys.has(key)) {
          continue;
        }
        let minDistSq = Number.POSITIVE_INFINITY;
        for (const p of chosenPlots) {
          const dx = cand.x - p.x;
          const dy = cand.y - p.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < minDistSq) {
            minDistSq = distSq;
          }
        }
        // Slight preference for earthy dirt niches while maximizing spread
        const score = minDistSq + (cand.dirtNeighbors > 0 ? 1.5 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestCandidate = cand;
        }
      }

      if (!bestCandidate) {
        break;
      }
      chosenPlots.push({ x: bestCandidate.x, y: bestCandidate.y });
      chosenPlotKeys.add(coordKey(bestCandidate.x, bestCandidate.y));
    }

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
    const structureKeys = new Set<string>();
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

    // Place 1x1 smallStructures on corridor-facing pillars, corners & alcove endpoints
    const wallCandidates = [...interiorWalls];
    shuffleInPlace(wallCandidates, rand);
    const targetStructures = Math.max(8, Math.round(interiorWalls.length * 0.16));

    const hasAdjacentStructure = (x: number, y: number): boolean => {
      for (const [dx, dy] of ORTHO_DIRS) {
        if (structureKeys.has(coordKey(x + dx, y + dy))) {
          return true;
        }
      }
      return false;
    };

    const countWallNeighbors = (x: number, y: number): number => {
      let count = 0;
      for (const [dx, dy] of ORTHO_DIRS) {
        const nt = getRawTile(x + dx, y + dy);
        if (nt && nt.type === 'WALL') {
          count += 1;
        }
      }
      return count;
    };

    // Pass 1: standalone pillars & wall endpoints (<= 1 wall neighbor) facing alleys
    // Pass 2: wall corners & corridor accents (<= 2 wall neighbors) facing alleys
    for (const maxWallNeighbors of [1, 2] as const) {
      for (const c of wallCandidates) {
        if (structureKeys.size >= targetStructures) {
          break;
        }
        const key = coordKey(c.x, c.y);
        if (structureKeys.has(key) || hasAdjacentStructure(c.x, c.y)) {
          continue;
        }
        if (countWalkableNeighbors(c.x, c.y) === 0) {
          continue;
        }
        if (countWallNeighbors(c.x, c.y) > maxWallNeighbors) {
          continue;
        }
        const tile = getRawTile(c.x, c.y);
        if (!tile || tile.type !== 'WALL') {
          continue;
        }
        const kindIndex = Math.floor(rand() * theme.smallStructures.length);
        const smallStructure = theme.smallStructures[kindIndex] ?? theme.smallStructures[0]!;
        tile.smallStructure = smallStructure;
        structureKeys.add(key);
      }
    }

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

  // 4. Courtyard Lantern Posts (6 well-balanced lanterns on open CHAPEL_FLOOR, clear of walkways/stations/medallion)
  const courtyardLanterns: TileCoord[] = [
    { x: 45, y: 48 },
    { x: 50, y: 48 },
    { x: 45, y: 40 },
    { x: 50, y: 40 },
    { x: 45, y: 55 },
    { x: 51, y: 55 },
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
