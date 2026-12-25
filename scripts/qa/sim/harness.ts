/** Shared helpers of the scenarios. The game is the real one; only time and input are faked. */
import { GameBridge, type GameIntent } from '../../../src/bridge';
import {
  TILE_SIZE,
  type DefenseType,
  type InputState,
  type WeaponId,
  type ZombieArchetypeId,
} from '../../../src/data';
import { createGame } from '../../../src/game/createGame';
import { addGun } from '../../../src/game/core/gear';
import { placeDefense, type GraveRecord } from '../../../src/game/core/graves';
import { createNightSpawnerState } from '../../../src/game/core/spawner';

export type Scenario = (sim: Sim) => void | Promise<void>;

const FRAME_MS = 1000 / 60;

const IDLE_INPUT: InputState = {
  move: { x: 0, y: 0 },
  aim: { x: 0, y: 0 },
  aimWorld: null,
  hasAimInput: false,
  isFiring: false,
  skillTriggers: [false, false, false, false],
  potionTriggers: { hp: false, mana: false },
  pauseTriggered: false,
  inputMode: 'desktop',
};

/** Fixed random numbers, so spread, drops and telegraphs repeat on every run. */
function seedRandom(seed: number): void {
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// The scene's private parts are used on purpose: scenarios set up situations directly.
async function boot() {
  localStorage.clear();
  seedRandom(1);
  document.body.style.margin = '0';
  const root = document.getElementById('game-root')!;
  root.style.cssText = 'width:100vw;height:100vh';

  const bridge = new GameBridge();
  const game: any = createGame(root, bridge);
  while (!bridge.getState().ready) await sleep(20);
  let scene: any;
  while (!(scene = game.scene.getScene('GameplayScene'))?.nightCombat) await sleep(20);
  game.loop.sleep();

  const realSample = scene.inputManager.sample.bind(scene.inputManager);
  let fakeInput: InputState = IDLE_INPUT;
  const useFakeInput = () => {
    scene.inputManager.sample = () => fakeInput;
  };
  useFakeInput();

  let clock = performance.now();
  const frame = () => game.headlessStep((clock += FRAME_MS), FRAME_MS);
  const go = (intent: GameIntent) => bridge.dispatchIntent(intent);
  go({ type: 'START_NEW_RUN' });
  frame();

  const map = scene.map;
  const alley = findAlley(map);
  const centre = { x: (alley.x + 0.5) * TILE_SIZE, y: (alley.y + 0.5) * TILE_SIZE };
  const plot = map.plots[0];
  const graveOf = (archetype: ZombieArchetypeId): GraveRecord => ({
    plotId: plot.plotId,
    zoneId: 1,
    tileX: plot.x,
    tileY: plot.y,
    plotTier: 1,
    consecrated: false,
    zombieArchetype: archetype,
    toolWeakeningPct: 0,
  });

  const report = { checks: 0, failures: [] as string[], shots: [] as [string, string][] };

  const sim = {
    game,
    scene,
    bridge,
    map,
    report,
    go,
    frame,
    sleep,
    /** A straight row of nine free alley squares in Zone 1; positions are relative to its middle. */
    alley,
    centre,
    get night() {
      return scene.nightCombat;
    },
    get zombies(): any[] {
      return scene.nightCombat.zombies;
    },
    run: () => scene.dayState,
    hud: () => bridge.getState().hud,
    dialog: () => bridge.getState().activeDialog as any,
    toast: () => bridge.getState().toasts.at(-1),

    /** Overwrites parts of the run, e.g. money or learned skills. */
    give(patch: Record<string, unknown>) {
      scene.dayState = { ...scene.dayState, ...patch };
      scene.syncHudFromState();
    },

    step(seconds: number, each?: () => void) {
      for (let i = 0; i < Math.round(seconds * 60); i++) {
        frame();
        each?.();
      }
    },

    input(patch: Partial<InputState>) {
      fakeInput = { ...IDLE_INPUT, ...patch };
    },
    aim(angleRad: number | null) {
      sim.input(
        angleRad === null
          ? {}
          : {
              aim: { x: Math.cos(angleRad), y: Math.sin(angleRad) },
              hasAimInput: true,
              isFiring: true,
              inputMode: 'touch',
            },
      );
    },
    useRealInput() {
      scene.inputManager.sample = realSample;
    },

    placeKeeper(dx: number, dy = 0) {
      scene.playerX = centre.x + dx;
      scene.playerY = centre.y + dy;
      scene.syncKeeperTransform();
    },
    keeperX: () => scene.playerX - centre.x,

    openStation(id: string) {
      scene.openStationDialog(map.stations.find((station: any) => station.id === id));
    },

    /** Places a defense on the alley square `tiles` to the right of the middle. */
    placeDefense(type: DefenseType, tiles = 0): string {
      const stock = scene.dayState.defenseInventory;
      sim.give({ defenseInventory: { ...stock, [type]: stock[type] + 1 } });
      const result = placeDefense(scene.dayState, map, alley.x + tiles, alley.y, type);
      if (!result.ok) throw new Error(result.reason);
      scene.dayState = result.state;
      scene.mapRenderer.setPlacedDefense(result.defense);
      scene.refreshDynamicLightSources();
      return result.defense.key;
    },

    /** A night on which nothing spawns by itself and Dawn never comes. */
    beginNight(weaponId?: WeaponId, level = 1) {
      sim.input({});
      scene.nightCombat.reset();
      scene.phase = 'day';
      if (weaponId) {
        const run = addGun(scene.dayState, weaponId);
        const gun = { ...run.guns.at(-1)!, level };
        sim.give({ guns: [...run.guns.slice(0, -1), gun], equippedGunId: gun.id });
      }
      sim.give({ graves: new Map([[plot.plotId, graveOf('shambler')]]), funeralsDoneToday: 1 });
      bridge.setDialog(null);
      scene.handleBeginNight();
      // An eruption that takes forever keeps the night from being complete.
      scene.nightCombat.spawnerState = {
        ...createNightSpawnerState([]),
        isComplete: false,
        activeTelegraphs: [{ grave: graveOf('shambler'), remainingSec: 1e9, durationSec: 1e9 }],
      };
    },

    spawn(
      archetype: ZombieArchetypeId,
      dx: number,
      dy = 0,
      options: { still?: boolean; harmless?: boolean; hp?: number } = {},
    ): any {
      const night = scene.nightCombat;
      night.spawnZombieFromGrave(graveOf(archetype), 1, scene.getEffectiveUnlockedZones());
      const zombie = night.zombies.at(-1);
      zombie.x = centre.x + dx;
      zombie.y = centre.y + dy;
      if (options.still) zombie.stats = { ...zombie.stats, speedPx: 0 };
      if (options.harmless) zombie.stats = { ...zombie.stats, damage: 0 };
      if (options.hp) {
        zombie.hp = options.hp;
        zombie.stats = { ...zombie.stats, maxHp: options.hp };
      }
      return zombie;
    },

    check(label: string, passed: boolean, detail?: unknown) {
      report.checks++;
      if (!passed) {
        report.failures.push(detail === undefined ? label : `${label} (got ${JSON.stringify(detail)})`);
      }
    },
    equal(label: string, actual: unknown, expected: unknown) {
      sim.check(
        `${label}: expected ${JSON.stringify(expected)}`,
        JSON.stringify(actual) === JSON.stringify(expected),
        actual,
      );
    },
    near(label: string, actual: number, expected: number, tolerance: number) {
      sim.check(`${label}: expected ${expected} ±${tolerance}`, Math.abs(actual - expected) <= tolerance, actual);
    },

    /** Picture of the game canvas, saved to `qa-shots/`. */
    async snapshot(label: string) {
      const image = new Promise<HTMLImageElement>((resolve) => game.renderer.snapshot(resolve));
      scene.cameras.main.centerOn(scene.playerX, scene.playerY);
      game.step((clock += FRAME_MS), FRAME_MS);
      report.shots.push([label, (await image).src]);
    },
  };
  return sim;
}

export type Sim = Awaited<ReturnType<typeof boot>>;

function findAlley(map: any): { x: number; y: number } {
  const isFree = (x: number, y: number) => map.tiles[y * map.width + x]?.type === 'ALLEY';
  const tile = map.tiles.find(
    (t: any) => t.zoneId === 1 && [-4, -3, -2, -1, 0, 1, 2, 3, 4].every((dx) => isFree(t.x + dx, t.y)),
  );
  if (!tile) throw new Error('No straight alley of nine squares in Zone 1');
  return { x: tile.x, y: tile.y };
}

export function expose(scenarios: Record<string, Scenario>): void {
  (window as any).qa = {
    async run(name: string) {
      const sim = await boot();
      try {
        await scenarios[name]!(sim);
      } catch (error: any) {
        sim.report.failures.push(`crashed: ${error?.stack ?? error}`);
      }
      // A picture of where it went wrong.
      if (sim.report.failures.length > 0) await sim.snapshot('failure').catch(() => {});
      return sim.report;
    },
  };
}
