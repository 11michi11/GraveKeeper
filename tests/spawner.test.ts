import { describe, expect, it } from 'vitest';
import { SPAWN_CONFIG, type ZoneId } from '../src/data';
import type { GraveRecord } from '../src/game/core/graves';
import {
  buildSpawnClusters,
  createNightSpawnerState,
  stepNightSpawner,
} from '../src/game/core/spawner';

function makeGrave(
  plotId: string,
  tileX: number,
  tileY: number,
  zoneId: ZoneId = 1,
  consecrated = false,
): GraveRecord {
  return {
    plotId,
    zoneId,
    tileX,
    tileY,
    plotTier: 1,
    consecrated,
    zombieArchetype: 'shambler',
    toolWeakeningPct: 0,
  };
}

describe('staggered cluster grave spawner', () => {
  it('completes immediately when there are zero active unconsecrated graves', () => {
    const emptyState = createNightSpawnerState([]);
    expect(emptyState.isComplete).toBe(true);
    expect(emptyState.pendingClusters).toHaveLength(0);
    expect(emptyState.totalExpectedZombies).toBe(0);

    const onlyConsecrated = createNightSpawnerState([
      makeGrave('g1', 40, 30, 1, true),
      makeGrave('g2', 42, 30, 1, true),
    ]);
    expect(onlyConsecrated.isComplete).toBe(true);
    expect(onlyConsecrated.totalExpectedZombies).toBe(0);
  });

  it('clusters 12 graves spatially into groups of 3-6 with zero drops or duplicates', () => {
    // Three spatially distinct 4-grave pockets
    const graves: GraveRecord[] = [
      // West pocket
      makeGrave('w1', 35, 22),
      makeGrave('w2', 36, 22),
      makeGrave('w3', 35, 23),
      makeGrave('w4', 36, 23),
      // East pocket
      makeGrave('e1', 57, 22),
      makeGrave('e2', 58, 22),
      makeGrave('e3', 57, 23),
      makeGrave('e4', 58, 23),
      // South pocket
      makeGrave('s1', 46, 35),
      makeGrave('s2', 47, 35),
      makeGrave('s3', 46, 36),
      makeGrave('s4', 47, 36),
    ];

    const clusters = buildSpawnClusters(graves);
    expect(clusters.length).toBeGreaterThanOrEqual(2);

    const seenIds = new Set<string>();
    for (const cluster of clusters) {
      expect(cluster.length).toBeGreaterThanOrEqual(SPAWN_CONFIG.clusterMinSize);
      expect(cluster.length).toBeLessThanOrEqual(SPAWN_CONFIG.clusterMaxSize);
      for (const grave of cluster) {
        expect(seenIds.has(grave.plotId)).toBe(false);
        seenIds.add(grave.plotId);
      }
    }
    expect(seenIds.size).toBe(12);

    // Confirm nearby graves were grouped together (first cluster is all west pocket)
    const firstClusterPrefixes = new Set(clusters[0]!.map((g) => g.plotId[0]));
    expect(firstClusterPrefixes.size).toBe(1);
    expect(firstClusterPrefixes.has('w')).toBe(true);
  });

  it('telegraphs for 1.5s before erupting graves', () => {
    const graves = [
      makeGrave('g1', 40, 25),
      makeGrave('g2', 41, 25),
      makeGrave('g3', 42, 25),
    ];

    let state = createNightSpawnerState(graves);
    expect(state.isComplete).toBe(false);

    // First step starts telegraphing immediately at t = 0
    const step0 = stepNightSpawner(state, 0, 0);
    state = step0.state;
    expect(step0.startedTelegraphs).toHaveLength(3);
    expect(step0.spawnedGraves).toHaveLength(0);
    expect(state.activeTelegraphs).toHaveLength(3);

    // At t = 1.0s, still telegraphing
    const step1 = stepNightSpawner(state, 1.0, 0);
    state = step1.state;
    expect(step1.spawnedGraves).toHaveLength(0);
    expect(state.activeTelegraphs).toHaveLength(3);
    expect(state.isComplete).toBe(false);

    // At t = 1.5s, all 3 erupt and spawner completes
    const step2 = stepNightSpawner(state, 0.5, 0);
    state = step2.state;
    expect(step2.spawnedGraves).toHaveLength(3);
    expect(state.spawnedCount).toBe(3);
    expect(state.activeTelegraphs).toHaveLength(0);
    expect(state.isComplete).toBe(true);
  });

  it('paces bursts by 4.5s when >= 3 zombies are alive and triggers early when < 3 alive', () => {
    const graves = [
      makeGrave('a1', 35, 22),
      makeGrave('a2', 36, 22),
      makeGrave('a3', 35, 23),
      makeGrave('a4', 36, 23),
      makeGrave('b1', 55, 22),
      makeGrave('b2', 56, 22),
      makeGrave('b3', 55, 23),
      makeGrave('b4', 56, 23),
    ];

    // Branch 1: >= 3 zombies alive -> waits full 4.5s burst interval
    let pacedState = createNightSpawnerState(graves);
    const startPaced = stepNightSpawner(pacedState, 0, 0);
    pacedState = startPaced.state;
    expect(startPaced.startedTelegraphs).toHaveLength(4);

    // Finish first telegraph (1.5s) while 4 zombies are already alive
    const afterTelegraph = stepNightSpawner(pacedState, SPAWN_CONFIG.telegraphDurationSec, 4);
    pacedState = afterTelegraph.state;
    expect(afterTelegraph.spawnedGraves).toHaveLength(4);
    expect(afterTelegraph.startedTelegraphs).toHaveLength(0);

    // 2.0s later (total 3.5s < 4.5s), still holding next burst while 4 alive
    const waitStep = stepNightSpawner(pacedState, 2.0, 4);
    pacedState = waitStep.state;
    expect(waitStep.startedTelegraphs).toHaveLength(0);
    expect(pacedState.pendingClusters).toHaveLength(1);

    // 1.0s later (total 4.5s), next burst triggers
    const burstStep = stepNightSpawner(pacedState, 1.0, 4);
    pacedState = burstStep.state;
    expect(burstStep.startedTelegraphs).toHaveLength(4);
    expect(pacedState.pendingClusters).toHaveLength(0);
    expect(pacedState.isComplete).toBe(false);

    // Finish second telegraph -> complete
    const finishPaced = stepNightSpawner(pacedState, SPAWN_CONFIG.telegraphDurationSec, 4);
    expect(finishPaced.spawnedGraves).toHaveLength(4);
    expect(finishPaced.state.spawnedCount).toBe(8);
    expect(finishPaced.state.isComplete).toBe(true);

    // Branch 2: < 3 zombies alive and no active telegraphs -> triggers early burst immediately
    let earlyState = createNightSpawnerState(graves);
    earlyState = stepNightSpawner(earlyState, 0, 0).state;
    const earlyTrigger = stepNightSpawner(earlyState, SPAWN_CONFIG.telegraphDurationSec, 2);
    expect(earlyTrigger.spawnedGraves).toHaveLength(4);
    expect(earlyTrigger.startedTelegraphs).toHaveLength(4);
    expect(earlyTrigger.state.pendingClusters).toHaveLength(0);
    expect(earlyTrigger.state.isComplete).toBe(false);
  });
});
