/** Shared helpers of the scenarios. The game is the real one; only time and input are faked. */
import { GameBridge, type GameIntent } from '../../../src/bridge';
import {
  TILE_SIZE,
  type ConsecrationMethod,
  type DefenseLevel,
  type DefenseType,
  type InputState,
  type WeaponId,
  type ZombieArchetypeId,
} from '../../../src/data';
import { createGame } from '../../../src/game/createGame';
import { changeDefenseStack } from '../../../src/game/core/defenses';
import { addGun } from '../../../src/game/core/gear';
import { placeDefense, type GraveRecord } from '../../../src/game/core/graves';
import { createNightSpawnerState } from '../../../src/game/core/spawner';
import { refreshUnlockedZones } from '../../../src/game/scenes/gameplay/runState';

export type Scenario = (sim: Sim) => void | Promise<void>;
export type PagePoint = { clientX: number; clientY: number };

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

let randomCalls = 0;

/** Fixed random numbers, so spread, drops and telegraphs repeat on every run. */
function seedRandom(seed: number): void {
  randomCalls = 0;
  Math.random = () => {
    randomCalls++;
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
  aliasScene(scene);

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
    rareToolId: null,
  });

  const report = { checks: 0, failures: [] as string[], shots: [] as [string, string][] };

  // Every message has to be readable in the short time it is shown.
  let lastToastId = 0;
  bridge.subscribeState(() => {
    for (const { id, text } of bridge.getState().toasts) {
      if (id <= lastToastId) continue;
      lastToastId = id;
      if (text.length > 45 && !text.startsWith('[QA]')) {
        report.failures.push(`message is longer than 45 characters: ${text}`);
      }
    }
  });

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
      return scene.nightCombat.horde.list;
    },
    run: () => scene.dayState,
    hud: () => bridge.getState().hud,
    dialog: () => bridge.getState().activeDialog as any,
    toast: () => bridge.getState().toasts.at(-1),

    get phase(): string {
      return scene.phase;
    },
    get bullets(): any[] {
      return scene.nightCombat.projectiles.bullets;
    },
    get bile(): any[] {
      return scene.nightCombat.projectiles.bileOrbs;
    },
    get loot(): any[] {
      return scene.nightCombat.loot.drops;
    },
    get floatingTexts(): any[] {
      return scene.nightCombat.effects.floatingTexts;
    },
    /** Graves that are glowing before a zombie erupts. */
    get telegraphs(): any[] {
      return scene.nightCombat.spawnerState.activeTelegraphs;
    },
    keeper: () => ({ x: scene.playerX, y: scene.playerY, hp: scene.keeperHp, mana: scene.keeperMana }),
    setKeeper({ hp, mana }: { hp?: number; mana?: number }) {
      if (hp !== undefined) scene.keeperHp = hp;
      if (mana !== undefined) scene.keeperMana = mana;
      scene.syncHudFromState();
    },
    defensesOnMap: (): number => scene.mapRenderer.defenseSprites.size,
    cooldowns: (): Record<string, number> => scene.skillRuntime.cooldowns,
    /** Lets a spitter's bile fly at a point, without the line of sight check. */
    spit(zombie: any, x: number, y: number) {
      scene.nightCombat.projectiles.spawnBile(zombie, x, y);
    },

    /** Starts the fixed random numbers again. */
    seed: seedRandom,
    randomCalls: () => randomCalls,
    /**
     * Runs `action` with the loot rolls of every kill set to `value`: 0 gives every drop, 0.999
     * none. Only the kill itself is affected, because Phaser needs real random numbers for texts.
     */
    withLootRoll(value: number, action: () => void) {
      const horde = scene.nightCombat.horde;
      const kill = horde.killAt;
      horde.killAt = (...args: unknown[]) => {
        const random = Math.random;
        Math.random = () => value;
        try {
          kill.apply(horde, args);
        } finally {
          Math.random = random;
        }
      };
      try {
        action();
      } finally {
        horde.killAt = kill;
      }
    },

    /** A real funeral on the n-th plot of Zone 1. */
    funeral(n: number, consecrationMethod: ConsecrationMethod = 'none') {
      const target = map.plots.filter((p: any) => p.zoneId === 1)[n];
      go({ type: 'PERFORM_FUNERAL', tileX: target.x, tileY: target.y, plotTier: 1, consecrationMethod });
      frame();
    },
    /** Fills the first Zone 1 plots with graves of the given zombies, without funerals. */
    occupy(archetypes: ZombieArchetypeId[]) {
      const plots = map.plots.filter((p: any) => p.zoneId === 1);
      const graves = archetypes.map((archetype, i) => {
        const { plotId, x, y } = plots[i];
        return [plotId, { ...graveOf(archetype), plotId, tileX: x, tileY: y }] as const;
      });
      sim.give({ graves: new Map(graves), funeralsDoneToday: 1 });
    },

    /** Holds the trigger at the zombie closest to the Keeper. */
    shootNearest(move: InputState['move'] = { x: 0, y: 0 }) {
      const { x, y } = sim.keeper();
      const distance = (z: any) => Math.hypot(z.x - x, z.y - y);
      const target = [...sim.zombies].sort((a, b) => distance(a) - distance(b))[0];
      sim.aim(target ? Math.atan2(target.y - y, target.x - x) : null);
      fakeInput = { ...fakeInput, move };
    },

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
    /** Page position of a world point; the camera is brought up to date first. */
    onScreen(x: number, y: number): PagePoint {
      const camera = scene.cameras.main;
      camera.preRender();
      const rect = game.canvas.getBoundingClientRect();
      const scale = rect.width / scene.scale.width;
      return {
        clientX: rect.left + (x - camera.worldView.x) * camera.zoom * scale,
        clientY: rect.top + (y - camera.worldView.y) * camera.zoom * scale,
      };
    },
    /** A real mouse event; `target` other than the canvas stands for a HUD button. */
    mouse(type: 'mousemove' | 'mousedown' | 'mouseup', at: PagePoint, button = 0, target: Element = game.canvas) {
      const held = type === 'mouseup' || type === 'mousemove' ? 0 : button === 2 ? 2 : 1;
      target.dispatchEvent(
        new MouseEvent(type, {
          ...at,
          screenX: at.clientX,
          screenY: at.clientY,
          button,
          buttons: held,
          bubbles: true,
        }),
      );
    },
    touch(type: 'touchstart' | 'touchmove' | 'touchend', identifier: number, at: PagePoint) {
      const target = game.canvas;
      const point = new Touch({ identifier, target, ...at, pageX: at.clientX, pageY: at.clientY });
      target.dispatchEvent(
        new TouchEvent(type, {
          changedTouches: [point],
          touches: type === 'touchend' ? [] : [point],
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    /** A short key press, seen by the next frame. */
    tapKey(key: string, hold = false) {
      const keyCode = key.toUpperCase().charCodeAt(0);
      const send = (type: string) =>
        window.dispatchEvent(new KeyboardEvent(type, { key, keyCode, bubbles: true }));
      send('keydown');
      frame();
      if (!hold) send('keyup');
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
    placeDefense(type: DefenseType, tiles = 0, level: DefenseLevel = 1): string {
      // The best held piece is placed first, so nothing better than `level` may be held here.
      const stock = scene.dayState.defenseInventory;
      sim.give({ defenseInventory: changeDefenseStack(stock, type, level, 1) });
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
      night.horde.spawn(graveOf(archetype), 1, scene.getEffectiveUnlockedZones());
      const zombie = night.horde.list.at(-1);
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

/** Maps the names the scenarios use to where the scene keeps these things now. */
function aliasScene(scene: any): void {
  const run = scene.run;
  const alias = (name: string, target: () => any, key: string) =>
    Object.defineProperty(scene, name, {
      get: () => target()[key],
      set: (value) => (target()[key] = value),
    });
  alias('playerX', () => run.keeper, 'x');
  alias('playerY', () => run.keeper, 'y');
  alias('keeperHp', () => run.keeper, 'hp');
  alias('keeperMana', () => run.keeper, 'mana');
  alias('facing', () => run.keeper, 'facing');
  alias('phase', () => run, 'phase');
  alias('skillRuntime', () => scene.skills, 'runtime');
  // A patched day state may open a Zone.
  Object.defineProperty(scene, 'dayState', {
    get: () => run.day,
    set: (day) => {
      run.day = day;
      refreshUnlockedZones(run);
    },
  });
  scene.getEffectiveUnlockedZones = () => run.unlockedZones;
  scene.syncKeeperTransform = () => scene.keeperView.sync(run.keeper.x, run.keeper.y);
  scene.handleBeginNight = () => scene.nightFlow.beginNight();
  scene.completeDawn = (peaceful: boolean) => scene.nightFlow.completeDawn(peaceful);
}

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
