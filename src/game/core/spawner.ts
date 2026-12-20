import { SPAWN_CONFIG } from '../../data';
import type { GraveRecord } from './graves';

export interface GraveTelegraphEntry {
  readonly grave: GraveRecord;
  readonly remainingSec: number;
  readonly durationSec: number;
}

export interface NightSpawnerState {
  readonly pendingClusters: readonly (readonly GraveRecord[])[];
  readonly activeTelegraphs: readonly GraveTelegraphEntry[];
  readonly nextBurstTimerSec: number;
  readonly totalExpectedZombies: number;
  readonly spawnedCount: number;
  readonly isComplete: boolean;
}

export interface SpawnerStepResult {
  readonly state: NightSpawnerState;
  readonly startedTelegraphs: readonly GraveRecord[];
  readonly spawnedGraves: readonly GraveRecord[];
}

function compareGravesDeterministically(a: GraveRecord, b: GraveRecord): number {
  if (a.zoneId !== b.zoneId) return a.zoneId - b.zoneId;
  if (a.tileY !== b.tileY) return a.tileY - b.tileY;
  if (a.tileX !== b.tileX) return a.tileX - b.tileX;
  return a.plotId.localeCompare(b.plotId);
}

function chooseClusterSize(remaining: number): number {
  const { clusterMinSize, clusterMaxSize } = SPAWN_CONFIG;
  if (remaining <= clusterMaxSize) {
    return remaining;
  }

  const targetSize = Math.min(clusterMaxSize, clusterMinSize + 1);
  if (remaining - targetSize < clusterMinSize) {
    return remaining - clusterMinSize;
  }
  return targetSize;
}

export function buildSpawnClusters(
  activeGraves: readonly GraveRecord[],
): readonly (readonly GraveRecord[])[] {
  if (activeGraves.length === 0) {
    return [];
  }

  const remaining = [...activeGraves].sort(compareGravesDeterministically);
  const clusters: GraveRecord[][] = [];

  while (remaining.length > 0) {
    const seed = remaining.shift()!;
    const clusterSize = chooseClusterSize(remaining.length + 1);

    if (clusterSize <= 1 || remaining.length === 0) {
      clusters.push([seed]);
      continue;
    }

    remaining.sort((a, b) => {
      const da = (a.tileX - seed.tileX) ** 2 + (a.tileY - seed.tileY) ** 2;
      const db = (b.tileX - seed.tileX) ** 2 + (b.tileY - seed.tileY) ** 2;
      if (da !== db) return da - db;
      return compareGravesDeterministically(a, b);
    });

    const neighbors = remaining.splice(0, clusterSize - 1);
    clusters.push([seed, ...neighbors]);

    // Keep future seeds deterministically ordered by zone/tile/plotId
    remaining.sort(compareGravesDeterministically);
  }

  return clusters;
}

export function createNightSpawnerState(
  activeGraves: readonly GraveRecord[],
): NightSpawnerState {
  const unconsecrated = activeGraves.filter((grave) => !grave.consecrated);
  const pendingClusters = buildSpawnClusters(unconsecrated);

  return {
    pendingClusters,
    activeTelegraphs: [],
    nextBurstTimerSec: 0,
    totalExpectedZombies: unconsecrated.length,
    spawnedCount: 0,
    isComplete: pendingClusters.length === 0,
  };
}

export function stepNightSpawner(
  state: NightSpawnerState,
  dtSec: number,
  livingZombieCount: number,
): SpawnerStepResult {
  const dt = Math.max(0, dtSec);
  const spawnedGraves: GraveRecord[] = [];
  const startedTelegraphs: GraveRecord[] = [];

  const nextActiveTelegraphs: GraveTelegraphEntry[] = [];
  let nextSpawnedCount = state.spawnedCount;

  for (const entry of state.activeTelegraphs) {
    const remainingSec = entry.remainingSec - dt;
    if (remainingSec <= 0) {
      spawnedGraves.push(entry.grave);
      nextSpawnedCount += 1;
    } else {
      nextActiveTelegraphs.push({
        ...entry,
        remainingSec,
      });
    }
  }

  let nextPendingClusters = state.pendingClusters;
  let nextBurstTimerSec = state.nextBurstTimerSec;

  if (nextPendingClusters.length > 0) {
    nextBurstTimerSec -= dt;

    const timerReady = nextBurstTimerSec <= 0;
    const earlyBurstReady =
      livingZombieCount < SPAWN_CONFIG.earlyBurstThresholdAlive &&
      nextActiveTelegraphs.length === 0;

    if (timerReady || earlyBurstReady) {
      const [cluster, ...rest] = nextPendingClusters;
      nextPendingClusters = rest;

      for (const grave of cluster!) {
        nextActiveTelegraphs.push({
          grave,
          remainingSec: SPAWN_CONFIG.telegraphDurationSec,
          durationSec: SPAWN_CONFIG.telegraphDurationSec,
        });
        startedTelegraphs.push(grave);
      }

      nextBurstTimerSec = SPAWN_CONFIG.burstIntervalSec;
    }
  }

  const isComplete = nextPendingClusters.length === 0 && nextActiveTelegraphs.length === 0;

  return {
    state: {
      pendingClusters: nextPendingClusters,
      activeTelegraphs: nextActiveTelegraphs,
      nextBurstTimerSec,
      totalExpectedZombies: state.totalExpectedZombies,
      spawnedCount: nextSpawnedCount,
      isComplete,
    },
    startedTelegraphs,
    spawnedGraves,
  };
}
