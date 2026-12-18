import {
  MAP_HEIGHT,
  MAP_WIDTH,
  type EnvPropKind,
  type SectionId,
  type StationId,
  type TileCoord,
  type TileType,
} from './types';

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
  sectionId: SectionId;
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
  sectionId?: SectionId;
  stationId?: StationId;
  plotId?: string;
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

export function tileIndex(x: number, y: number, width = MAP_WIDTH): number {
  return y * width + x;
}

export function getTileAt(map: GraveyardMapData, x: number, y: number): MapTile | null {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) {
    return null;
  }
  return map.tiles[tileIndex(x, y, map.width)] ?? null;
}

export function isTileWalkable(
  tile: MapTile | null,
  unlockedSection: SectionId,
): boolean {
  if (!tile) {
    return false;
  }
  if (tile.type === 'CHAPEL_FLOOR' || tile.type === 'ALLEY') {
    return true;
  }
  if (tile.type === 'GATE' && tile.sectionId !== undefined) {
    return tile.sectionId <= unlockedSection;
  }
  return false;
}

function hash2D(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function createGraveyardMap(): GraveyardMapData {
  const tiles: MapTile[] = [];
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      tiles.push({ x, y, type: 'VOID' });
    }
  }

  const setTile = (
    x: number,
    y: number,
    type: TileType,
    extra?: Partial<Pick<MapTile, 'sectionId' | 'stationId' | 'plotId'>>,
  ) => {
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
    sectionId?: SectionId,
  ) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        setTile(x, y, type, sectionId ? { sectionId } : undefined);
      }
    }
  };

  const carveWalledZone = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    floorType: 'CHAPEL_FLOOR' | 'ALLEY',
    sectionId?: SectionId,
  ) => {
    fillRect(x0 - 1, y0 - 1, x1 + 1, y1 + 1, 'WALL');
    fillRect(x0, y0, x1, y1, floorType, sectionId);
  };

  const plots: PlotPlacement[] = [];
  const plotCounters: Record<SectionId, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

  const addPlot = (sectionId: SectionId, x: number, y: number) => {
    plotCounters[sectionId] += 1;
    const plotId = `s${sectionId}_p${plotCounters[sectionId]}`;
    plots.push({ plotId, sectionId, x, y });
    setTile(x, y, 'PLOT', { sectionId, plotId });
  };

  const addWallLine = (x0: number, y0: number, x1: number, y1: number) => {
    fillRect(x0, y0, x1, y1, 'WALL');
  };

  const addGate = (x0: number, y0: number, x1: number, y1: number, sectionId: SectionId) => {
    fillRect(x0, y0, x1, y1, 'GATE', sectionId);
  };

  // 1. Central Chapel Courtyard (20x16: x 38..57, y 40..55)
  carveWalledZone(38, 40, 57, 55, 'CHAPEL_FLOOR');

  const chapelBuilding: MultiTileFootprint = {
    x: 44,
    y: 44,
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

  // 5 Multi-Square Daytime Stations around the Chapel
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
      id: 'chapel_altar',
      name: 'Chapel Altar',
      x: 47,
      y: 50,
      width: 2,
      height: 2,
      textureKey: 'station_chapel_altar',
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

  // 2. Section 1 — North Yard (10 plots; 28x19: x 34..61, y 20..38)
  carveWalledZone(34, 20, 61, 38, 'ALLEY', 1);

  addWallLine(36, 29, 44, 29);
  addWallLine(51, 29, 59, 29);
  addWallLine(45, 22, 45, 26);
  addWallLine(50, 22, 50, 26);
  addWallLine(45, 32, 45, 36);
  addWallLine(50, 32, 50, 36);

  const s1Plots: Array<[number, number]> = [
    [37, 33],
    [40, 33],
    [43, 35],
    [52, 33],
    [55, 33],
    [58, 35],
    [37, 24],
    [41, 24],
    [54, 24],
    [58, 24],
  ];
  for (const [px, py] of s1Plots) {
    addPlot(1, px, py);
  }

  // 3. Section 2 — East Orchard (15 plots; 28x22: x 59..86, y 40..61)
  carveWalledZone(59, 40, 86, 61, 'ALLEY', 2);

  addWallLine(67, 42, 67, 46);
  addWallLine(67, 51, 67, 59);
  addWallLine(76, 42, 76, 48);
  addWallLine(76, 53, 76, 59);
  addWallLine(61, 50, 65, 50);
  addWallLine(78, 50, 84, 50);

  const s2Plots: Array<[number, number]> = [
    [62, 43],
    [64, 43],
    [62, 46],
    [70, 43],
    [73, 43],
    [70, 47],
    [79, 43],
    [83, 43],
    [81, 47],
    [62, 54],
    [64, 57],
    [70, 54],
    [73, 57],
    [79, 55],
    [83, 57],
  ];
  for (const [px, py] of s2Plots) {
    addPlot(2, px, py);
  }

  // 4. Section 3 — South Crypts (20 plots)
  carveWalledZone(28, 63, 67, 86, 'ALLEY', 3);
  carveWalledZone(38, 57, 57, 62, 'ALLEY', 3);
  fillRect(38, 62, 57, 63, 'ALLEY', 3);

  addWallLine(41, 66, 41, 72);
  addWallLine(54, 66, 54, 72);
  addWallLine(41, 77, 41, 84);
  addWallLine(54, 77, 54, 84);
  addWallLine(30, 74, 38, 74);
  addWallLine(57, 74, 65, 74);

  const s3Plots: Array<[number, number]> = [
    [41, 59],
    [44, 59],
    [51, 59],
    [54, 59],
    [31, 66],
    [35, 66],
    [33, 70],
    [31, 78],
    [35, 78],
    [33, 82],
    [45, 68],
    [50, 68],
    [45, 73],
    [50, 73],
    [45, 80],
    [50, 80],
    [60, 66],
    [64, 66],
    [60, 78],
    [64, 82],
  ];
  for (const [px, py] of s3Plots) {
    addPlot(3, px, py);
  }

  // 5. Section 4 — West Ossuary (25 plots; 32x22: x 5..36, y 40..61)
  carveWalledZone(5, 40, 36, 61, 'ALLEY', 4);

  addWallLine(14, 42, 14, 47);
  addWallLine(14, 52, 14, 59);
  addWallLine(25, 42, 25, 47);
  addWallLine(25, 52, 25, 59);
  addWallLine(7, 50, 12, 50);
  addWallLine(17, 50, 22, 50);
  addWallLine(28, 50, 34, 50);

  const s4Plots: Array<[number, number]> = [
    [8, 43],
    [11, 43],
    [8, 46],
    [11, 46],
    [17, 43],
    [20, 43],
    [23, 43],
    [17, 46],
    [22, 46],
    [28, 43],
    [31, 43],
    [34, 43],
    [30, 46],
    [8, 54],
    [11, 54],
    [8, 58],
    [11, 58],
    [17, 54],
    [20, 54],
    [23, 54],
    [18, 58],
    [22, 58],
    [28, 54],
    [32, 54],
    [30, 58],
  ];
  for (const [px, py] of s4Plots) {
    addPlot(4, px, py);
  }

  // 6. Section 5 — Outer Catacombs (30 plots; 56x15: x 20..75, y 4..18)
  carveWalledZone(20, 4, 75, 18, 'ALLEY', 5);

  for (const wallX of [29, 38, 47, 57, 66]) {
    addWallLine(wallX, 7, wallX, 14);
  }

  const s5Plots: Array<[number, number]> = [
    [23, 7],
    [26, 7],
    [23, 11],
    [26, 11],
    [24, 15],
    [32, 7],
    [35, 7],
    [32, 11],
    [35, 11],
    [33, 15],
    [41, 7],
    [44, 7],
    [41, 11],
    [44, 11],
    [42, 15],
    [50, 7],
    [54, 7],
    [50, 11],
    [54, 11],
    [52, 15],
    [60, 7],
    [63, 7],
    [60, 11],
    [63, 11],
    [61, 15],
    [69, 7],
    [72, 7],
    [69, 11],
    [72, 11],
    [70, 15],
  ];
  for (const [px, py] of s5Plots) {
    addPlot(5, px, py);
  }

  // 7. Gateways & Connectors
  fillRect(46, 39, 49, 39, 'ALLEY', 1); // Open archway to Section 1
  addGate(58, 47, 58, 49, 2);
  addGate(59, 39, 60, 39, 2);
  addGate(47, 56, 49, 56, 3);
  addGate(62, 62, 63, 62, 3);
  addGate(32, 62, 33, 62, 3);
  addGate(37, 47, 37, 49, 4);
  addGate(35, 39, 36, 39, 4);
  addGate(47, 19, 49, 19, 5);
  addGate(36, 19, 37, 19, 5);
  addGate(58, 19, 59, 19, 5);

  const courtyardLanterns: TileCoord[] = [
    { x: 43, y: 44 },
    { x: 52, y: 44 },
    { x: 43, y: 50 },
    { x: 52, y: 50 },
    { x: 45, y: 39 },
    { x: 50, y: 39 },
  ];

  // 8. Rich Dark Gothic Forest Framing & Divider Props (on VOID / decorative WALL anchors)
  const envProps: EnvPropPlacement[] = [];
  for (let y = 2; y < MAP_HEIGHT - 2; y += 2) {
    for (let x = 2; x < MAP_WIDTH - 2; x += 2) {
      const tile = tiles[tileIndex(x, y)];
      if (!tile || tile.type !== 'VOID') {
        continue;
      }
      // Place trees & boulders within 7 tiles of graveyard walls for rich forest rim
      let nearPlayable = false;
      for (let dy = -6; dy <= 6 && !nearPlayable; dy += 2) {
        for (let dx = -6; dx <= 6; dx += 2) {
          const nt = tiles[tileIndex(x + dx, y + dy)];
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
        envProps.push({ kind: 'oak_tree', x, y, scale: 0.45 + (h * 0.6) });
      } else if (h < 0.46) {
        envProps.push({ kind: 'cypress_tree', x, y, scale: 0.46 + ((h - 0.24) * 0.5) });
      } else if (h < 0.56) {
        envProps.push({ kind: 'boulder', x, y, scale: 0.42 + ((h - 0.46) * 0.8) });
      }
    }
  }

  // Accent dark cypresses & boulders on select internal divider wall posts
  const wallAccents: Array<[EnvPropKind, number, number, number]> = [
    ['cypress_tree', 36, 29, 0.44],
    ['boulder', 44, 29, 0.44],
    ['cypress_tree', 59, 29, 0.44],
    ['boulder', 51, 29, 0.44],
    ['oak_tree', 45, 22, 0.42],
    ['oak_tree', 50, 22, 0.42],
    ['cypress_tree', 67, 42, 0.46],
    ['boulder', 76, 59, 0.45],
    ['oak_tree', 41, 66, 0.45],
    ['oak_tree', 54, 66, 0.45],
  ];
  for (const [kind, x, y, scale] of wallAccents) {
    envProps.push({ kind, x, y, scale });
  }

  return {
    width: MAP_WIDTH,
    height: MAP_HEIGHT,
    tiles,
    chapelBuilding,
    stations,
    plots,
    spawnTile: { x: 48, y: 53 },
    courtyardLanterns,
    envProps,
  };
}
