/**
 * Drives the real Blacksmith (taps, Esc, the upgrade slot, mouse drag and drop) and the Equipment
 * tab of the Keeper Screen.
 */
import type { ActiveDialog, GameBridge, GameIntent } from '../../../src/bridge';
import type { DaySimulationState } from '../../../src/game/core/graves';
import { applyGearAction } from '../../../src/game/core/loadout';
import { applyShopAction } from '../../../src/game/core/shop';

type Station = Extract<ActiveDialog, { kind: 'station' }>;

const find = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector);
const item = (key: string) => find<HTMLButtonElement>(`[data-item="${key}"]`);
const good = (name: string) => find<HTMLButtonElement>(`[data-good="${name}"]`);

function pointer(target: Element, type: string, pointerType: string, x: number, y: number) {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerType,
      button: 0,
      clientX: x,
      clientY: y,
    }),
  );
}

function center(element: Element) {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
}

/** Presses on `from`, moves to `to` and lets go there. */
export function createDrag(settle: () => Promise<void>) {
  return async function drag(
    from: Element,
    to: Element | { x: number; y: number },
    pointerType = 'mouse',
    release = true,
  ) {
    from.scrollIntoView({ block: 'nearest' });
    const start = center(from);
    pointer(from, 'pointerdown', pointerType, start.x, start.y);
    const end = to instanceof Element ? center(to) : to;
    const target = document.elementFromPoint(end.x, end.y) ?? document.body;
    pointer(target, 'pointermove', pointerType, end.x, end.y);
    await settle();
    if (!release) return;
    pointer(target, 'pointerup', pointerType, end.x, end.y);
    // A browser clicks after a mouse drag; that click must not open anything.
    if (pointerType === 'mouse') {
      from.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    }
    await settle();
  };
}

export async function runInteractions(
  bridge: GameBridge,
  sample: Station,
  settle: () => Promise<void>,
): Promise<{ checks: number; failures: string[] }> {
  const failures: string[] = [];
  let checks = 0;
  const check = (what: string, ok: boolean) => {
    checks++;
    if (!ok) failures.push(what);
  };
  const run = () => (bridge.getState().activeDialog as Station).run;
  const station = () => find('.smithy');
  const itemDialog = () => find('.is-item-dialog');
  const slot = () => find('button.upgrade-slot');
  const notice = () => find('.screen-notice')?.textContent ?? '';
  const click = async (element: HTMLElement | null, what: string) => {
    if (!element) {
      check(`${what} is there`, false);
      return;
    }
    element.click();
    await settle();
  };
  const action = () => find<HTMLButtonElement>('.is-item-dialog .shop-action');
  const closeItem = () => click(find('.is-item-dialog .dialog-close-btn'), 'the red X');
  const tab = (index: number) =>
    click(document.querySelectorAll<HTMLElement>('.smithy .shop-tab')[index] ?? null, 'the tab');
  const escape = async (target: Element = document.body) => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }),
    );
    await settle();
  };
  const open = async (patch: Partial<Station['run']> = {}) => {
    bridge.setDialog(null);
    await settle();
    bridge.setDialog({ ...sample, run: { ...sample.run, ...patch } });
    await settle();
  };
  const dragFrom = createDrag(settle);
  const drag = async (from: Element | null, ...rest: [Element | { x: number; y: number }, string?, boolean?]) => {
    if (from) await dragFrom(from, ...rest);
    else check('the thing to drag is there', false);
  };
  const left = () => find('.smithy-left')!;
  const right = () => find('.smithy-right')!;

  const stopIntents = bridge.onIntent((intent: GameIntent) => {
    if (intent.type !== 'SHOP_ACTION') return;
    const dialog = bridge.getState().activeDialog as Station;
    const result = applyShopAction(dialog.run, intent.action, dialog.unlockedZone);
    if (result.ok) bridge.setDialog({ ...dialog, run: result.state });
  });
  // Stands for the game's own `Esc` listener on the window.
  let gameSawEscape = 0;
  const gameListener = (event: KeyboardEvent) => {
    if (event.key === 'Escape') gameSawEscape++;
  };
  window.addEventListener('keydown', gameListener);

  // Taps.
  await open();
  let { gold } = run().wallet;
  await click(good('HP Potion'), 'the HP Potion good');
  await click(action(), 'Buy');
  check('buy by tap adds a potion', run().potions.hp === 3);
  check('buy by tap takes 25 Gold', run().wallet.gold === gold - 25);
  check('the dialog stays open after buying a supply', itemDialog() !== null);
  await closeItem();
  check('the red X closes only the item dialog', itemDialog() === null && station() !== null);

  await click(item('potion:hp'), 'the potion');
  await click(action(), 'Sell');
  check('a supply sells at once', run().potions.hp === 2);
  check('the dialog stays open while the stack lasts', itemDialog() !== null);
  await click(action(), 'Sell');
  await click(action(), 'Sell');
  check('the dialog closes with the last piece', run().potions.hp === 0 && itemDialog() === null);

  gold = run().wallet.gold;
  await click(item('gun:2'), 'the bought gun');
  await click(action(), 'Sell');
  check('one tap on Sell sells the gun', run().guns.length === 1 && run().wallet.gold === gold + 80);
  check('the dialog closes after a gun sale', itemDialog() === null);

  await click(item('gun:1'), 'the Revolver');
  check('a starting item cannot be sold', action()?.disabled === true);
  gameSawEscape = 0;
  await escape();
  check('Esc closes the item dialog only', itemDialog() === null && station() !== null);
  check('the game does not see that Esc', gameSawEscape === 0);
  await escape();
  check('the next Esc closes the screen', station() === null);

  await open();
  await click(good('Blunderbuss'), 'the Blunderbuss good');
  await click(action(), 'Buy');
  check('the dialog closes after buying a gun', run().guns.length === 3 && itemDialog() === null);

  // The upgrade slot.
  await open();
  await tab(1);
  await click(item('gun:1'), 'the Revolver');
  await click(action(), 'Upgrade');
  check('the item moves into the slot', slot()?.ariaLabel?.includes('Revolver') === true);
  check('the slotted item leaves the grid', item('gun:1') === null && itemDialog() === null);
  await click(item('own_spade'), 'the own spade');
  await click(action(), 'Upgrade');
  check('a second item swaps with it', item('gun:1') !== null && item('own_spade') === null);
  await click(find('.upgrade-bench .shop-action'), 'Upgrade');
  check('the own spade upgrades while a rare spade is in use', run().funeralToolLevel === 1);
  check('it stays in the slot', slot()?.ariaLabel?.includes('Iron Spade') === true);
  await click(slot(), 'the slot');
  check('tapping the slot takes the item out', slot() === null && item('own_spade') !== null);

  await click(item('potion:hp'), 'the potion');
  check('a potion cannot enter the slot', action()?.disabled === true);
  await closeItem();

  await click(item('defense:iron_spikes:1'), 'the spikes');
  await click(action(), 'Upgrade');
  check('one piece leaves the stack', !item('defense:iron_spikes:1')?.textContent?.includes('×'));
  await click(find('.upgrade-bench .shop-action'), 'Upgrade');
  const middle = center(slot()!);
  const bench = center(find('.upgrade-bench')!);
  check(
    'the slot is in the middle of the tab',
    Math.abs(middle.x - bench.x) <= 1 && Math.abs(middle.y - bench.y) <= 1,
  );
  check('that piece gains a level', run().defenseInventory.iron_spikes.join() === '1,1,0,0,0');
  check('the slot shows the new level', slot()?.textContent?.includes('Lv 2') === true);
  await tab(0);
  await tab(1);
  check('changing the tab clears the slot', slot() === null);

  // Mouse drag and drop.
  await open();
  gold = run().wallet.gold;
  await drag(good('HP Potion'), right());
  check('dragging a good to the inventory buys one', run().potions.hp === 3);
  check('a drag opens no dialog', itemDialog() === null);
  await drag(item('potion:hp'), left());
  check('dragging a supply to the shop sells one', run().potions.hp === 2 && itemDialog() === null);
  await drag(item('gun:2'), left());
  check('a dragged gun is not sold at once', run().guns.length === 2);
  check('a dragged gun asks first', action()?.textContent === 'Sell for 80 Gold?');
  await closeItem();
  check('closing the question keeps the gun', run().guns.length === 2);
  await drag(item('gun:2'), left());
  await click(action(), 'the confirm');
  check('the confirm sells the dragged gun', run().guns.length === 1 && itemDialog() === null);
  await open();

  const refused = async (what: string, from: Element | null, to: Element, reason: string) => {
    const before = JSON.stringify([run().wallet, run().guns, run().potions, run().ownedRareTools]);
    await drag(from, to);
    const after = JSON.stringify([run().wallet, run().guns, run().potions, run().ownedRareTools]);
    check(`${what}: nothing changes`, before === after && itemDialog() === null);
    check(`${what}: says "${reason}" (got "${notice()}")`, notice() === reason);
  };
  await refused('selling the Revolver', item('gun:1'), left(), 'Cannot be sold');
  await refused('selling a spade in use', item('rare_spade:blessed_spade'), left(), 'In use');
  await refused('buying a locked gun', good('Crossbow'), right(), 'Opens in Zone 3');
  await tab(1);
  await refused('slotting a potion', item('potion:hp'), left(), 'Cannot be upgraded');
  await drag(item('gun:2'), left());
  check('dragging an item to the bench slots it', slot() !== null && item('gun:2') === null);
  await drag(slot(), right());
  check('dragging the slot item back takes it out', slot() === null && item('gun:2') !== null);
  await open({ wallet: { ...sample.run.wallet, gold: 0 } });
  await refused('buying without money', good('HP Potion'), right(), 'Not enough Gold');

  await open();
  await drag(good('HP Potion'), { x: 2, y: 2 });
  check('a drop beside the screen closes nothing', station() !== null && run().potions.hp === 2);
  await drag(good('HP Potion'), right(), 'mouse', false);
  check('a ghost follows the pointer', find('.drag-ghost') !== null);
  await escape();
  check('Esc during a drag cancels only the drag', find('.drag-ghost') === null && station() !== null);
  pointer(right(), 'pointerup', 'mouse', center(right()).x, center(right()).y);
  await settle();
  check('a cancelled drag buys nothing', run().potions.hp === 2);

  // Touch has taps only.
  await open();
  const before = JSON.stringify([run().wallet, run().potions]);
  await drag(good('HP Potion'), right(), 'touch');
  await drag(item('potion:hp'), left(), 'touch');
  await drag(item('gun:2'), left(), 'touch');
  check(
    'touch gestures do nothing',
    JSON.stringify([run().wallet, run().potions]) === before &&
      itemDialog() === null &&
      find('.drag-ghost') === null &&
      notice() === '',
  );

  window.removeEventListener('keydown', gameListener);
  stopIntents();
  bridge.setDialog(null);
  await settle();
  return { checks, failures };
}

export async function runKeeperInteractions(
  bridge: GameBridge,
  sample: DaySimulationState,
  settle: () => Promise<void>,
): Promise<{ checks: number; failures: string[] }> {
  const failures: string[] = [];
  let checks = 0;
  const check = (what: string, ok: boolean) => {
    checks++;
    if (!ok) failures.push(`Keeper: ${what}`);
  };
  type Player = Extract<ActiveDialog, { kind: 'player' }>;
  const run = () => (bridge.getState().activeDialog as Player).run;
  const open = async (canChange: boolean) => {
    bridge.setDialog(null);
    await settle();
    bridge.setDialog({ kind: 'player', run: sample, unlockedZone: 2, canChange });
    await settle();
  };
  const click = async (selector: string) => {
    const element = find(selector);
    check(`${selector} is there`, element !== null);
    element?.click();
    await settle();
  };
  const action = () => find<HTMLButtonElement>('.is-item-dialog .shop-action');
  const itemDialog = () => find('.is-item-dialog');
  const slotName = (slot: string) => find(`[data-slot="${slot}"]`)?.ariaLabel?.match(/: (.*), Lv/)?.[1];
  const press = async (key: string, code: string) => {
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true }),
    );
    await settle();
  };
  const closeItem = () => click('.is-item-dialog .dialog-close-btn');

  // By day nothing but the Equip button changes anything.
  const stopIntents = bridge.onIntent((intent: GameIntent) => {
    const dialog = bridge.getState().activeDialog as Player;
    if (intent.type !== 'GEAR_ACTION' || !dialog.canChange) return;
    const next = applyGearAction(dialog.run, intent.action);
    if (next) bridge.setDialog({ ...dialog, run: next });
  });

  await open(true);
  const height = () => find('.dialog-card')!.getBoundingClientRect().height;
  const equipmentHeight = height();
  await click('.is-keeper .shop-tab:nth-child(2)');
  check('no skill is selected at first', find('.shop-item.is-selected, .shop-slot.is-selected') === null);
  check('both tabs have the same height', height() === equipmentHeight);
  await click('.is-keeper .shop-tab:nth-child(1)');

  await click('[data-item="gun:2"]');
  await click('.is-item-dialog .shop-action');
  check('Equip takes the other gun', run().equippedGunId === 2 && slotName('Gun') === 'Blunderbuss');
  check('the item dialog closes after Equip', itemDialog() === null);
  await click('[data-slot="Gun"]');
  check('a gun in use cannot be equipped again', action()?.disabled === true);
  check('its button says why', action()?.textContent === 'In use');
  await closeItem();

  await click('[data-item="own_spade"]');
  await click('.is-item-dialog .shop-action');
  check('the own spade replaces the rare one', run().equippedRareTool === null);
  check('the Spade slot shows it', slotName('Spade') === 'Rusty Spade');
  await click('[data-item="rare_spade:blessed_spade"]');
  await click('.is-item-dialog .shop-action');
  check('a rare spade can be equipped', run().equippedRareTool === 'blessed_spade');
  await click('[data-slot="Spade"]');
  check('a spade in use has no Put away', action()?.textContent === 'In use' && action()!.disabled);
  await closeItem();

  for (const key of ['potion:hp', 'defense:iron_spikes:1']) {
    await click(`[data-item="${key}"]`);
    check(`${key} has no button`, itemDialog() !== null && action() === null);
    check(`${key} shows the count`, itemDialog()!.textContent!.includes('You have 2'));
    await closeItem();
  }

  // Mouse drag and drop.
  const drag = createDrag(settle);
  const notice = () => find('.screen-notice')?.textContent ?? '';
  const one = (selector: string) => find(selector)!;
  await drag(one('[data-item="gun:1"]'), one('.equipment-keeper'));
  check('a gun dropped on the Keeper is equipped', run().equippedGunId === 1 && itemDialog() === null);
  await drag(one('[data-slot="Gun"]'), one('[data-item="gun:2"]'));
  check('the gun in use swaps with the one it is dropped on', run().equippedGunId === 2);
  await drag(one('[data-slot="Spade"]'), one('[data-item="own_spade"]'));
  check('the spade in use swaps with the own spade', run().equippedRareTool === null);
  await drag(one('[data-item="rare_spade:blessed_spade"]'), one('[data-slot="Spade"]'));
  check('a rare spade dropped on its slot is equipped', run().equippedRareTool === 'blessed_spade');
  const before = run();
  await drag(one('[data-slot="Gun"]'), one('[data-item="own_spade"]'));
  check('a gun does not swap with a spade', run() === before && notice() === 'Drop it on another gun');
  await drag(one('[data-item="potion:hp"]'), one('.equipment-keeper'));
  check('a potion cannot be equipped', run() === before && notice() === 'Cannot be equipped');
  await open(true); // without the ghost that is still snapping back
  await drag(one('[data-item="gun:2"]'), one('.equipment-keeper'), 'touch');
  check('touch gestures equip nothing', run() === sample && find('.drag-ghost') === null);

  await click('[data-item="gun:1"]');
  await press('Escape', 'Escape');
  check('Esc closes the item dialog only', itemDialog() === null && find('.equipment') !== null);
  await press('Escape', 'Escape');
  check('the next Esc closes the screen', find('.equipment') === null);

  // Night: the same screen, view only.
  await open(false);
  await click('[data-item="gun:2"]');
  check('at night Equip is disabled', action()?.disabled === true);
  check('the button says why at night', action()?.textContent === 'Only by day');
  action()?.click();
  await settle();
  await closeItem();
  await drag(one('[data-item="gun:2"]'), one('.equipment-keeper'));
  check('a drop at night says why', notice() === 'Only by day');
  check('night changes nothing', run() === sample);
  await press('i', 'KeyI');
  check('I closes the whole screen', find('.equipment') === null && itemDialog() === null);

  stopIntents();
  bridge.setDialog(null);
  await settle();
  return { checks, failures };
}

/** The message queue on the real screen: one at a time, each for 1.5 s. */
export async function runMessages(
  bridge: GameBridge,
  settle: () => Promise<void>,
): Promise<{ checks: number; failures: string[] }> {
  const shown = () => [...document.querySelectorAll('.toast')].map((e) => e.textContent).join('|');
  const times: number[] = [];
  const seen: string[] = [];
  const start = performance.now();
  for (const text of ['One', 'Two', 'One', 'Three']) bridge.pushToast(text);
  await settle();
  while (performance.now() - start < 6000) {
    if (seen.at(-1) !== shown()) {
      seen.push(shown());
      times.push(performance.now());
    }
    if (shown() === '') break;
    await new Promise((done) => setTimeout(done, 10));
  }
  const failures: string[] = [];
  if (seen.join() !== 'One,Two,Three,') failures.push(`Messages: shown as "${seen.join()}"`);
  const lengths = times.slice(1).map((t, i) => Math.round(t - times[i]!));
  if (!lengths.every((ms) => ms > 1300 && ms < 1800)) {
    failures.push(`Messages: stayed for ${lengths.join(', ')} ms`);
  }
  return { checks: 2, failures };
}

/** Esc while a skill is targeted cancels it and leaves the pause menu closed. */
export async function runTargetingEsc(
  bridge: GameBridge,
  settle: () => Promise<void>,
): Promise<{ checks: number; failures: string[] }> {
  const sent: string[] = [];
  const unsubscribe = bridge.onIntent((intent) => sent.push(intent.type));
  bridge.setDialog(null);
  bridge.updateHud({ targetingSkillId: 'hallowed_chains' });
  await settle();
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));
  await settle();
  unsubscribe();
  bridge.updateHud({ targetingSkillId: null });
  const failures =
    sent.join() === 'CANCEL_SKILL_TARGET' ? [] : [`Targeting: Esc sent "${sent.join()}"`];
  return { checks: 1, failures };
}

/** The corners on touch: where a touch passes to the canvas, and that a press acts once. */
export async function runTouchCorners(
  bridge: GameBridge,
  settle: () => Promise<void>,
): Promise<{ checks: number; failures: string[] }> {
  const failures: string[] = [];
  let checks = 0;
  if (!matchMedia('(pointer: coarse)').matches) return { checks, failures };
  const check = (what: string, ok: boolean) => {
    checks++;
    if (!ok) failures.push(`Corners: ${what}`);
  };
  const rect = (selector: string) => find(selector)!.getBoundingClientRect();
  const hitAt = (x: number, y: number) => document.elementFromPoint(x, y)!;
  const onHud = (x: number, y: number) => hitAt(x, y).closest('.hud-layer') !== null;
  const inGap = (x: number, y: number) => onHud(x, y) && hitAt(x, y).closest('button') === null;
  const skillSlots = bridge.getState().hud.skillSlots;
  const filled = (...indexes: number[]) =>
    skillSlots.map((slot) =>
      indexes.includes(slot.slotIndex)
        ? { ...slot, skillId: 'shovel_sweep' as const, name: 'Shovel Sweep', isReady: true }
        : { ...slot, skillId: null, name: null },
    ) as typeof skillSlots;
  const slotRect = (side: 'left' | 'right', index: number) =>
    document
      .querySelectorAll(`.corner-${side} .skill-slot`)
      [index]!.getBoundingClientRect();

  bridge.setDialog(null);
  bridge.updateHud({
    inputMode: 'touch',
    phase: 'night',
    targetingSkillId: null,
    potions: { hp: 1, mana: 1 },
    skillSlots: filled(1, 2, 3),
  });
  await settle();
  const empty = slotRect('left', 0);
  check('an empty slot lets touches through', !onHud(empty.x + empty.width / 2, empty.y + empty.height / 2));
  const potion = rect('.corner-left .potion-btn');
  check('beside the potion lets touches through', !onHud(potion.right + 20, potion.y + potion.height / 2));
  check('below a potion over an empty slot lets touches through', !onHud(potion.x + 20, potion.bottom + 4));
  const [s3, s4] = [slotRect('right', 0), slotRect('right', 1)];
  check('the gap between two skills is caught', inGap((s3.right + s4.left) / 2, s3.y + s3.height / 2));
  const mana = rect('.corner-right .potion-btn');
  check('the gap below a potion is caught', inGap(mana.x + mana.width / 2, (mana.bottom + s4.top) / 2));
  bridge.updateHud({ targetingSkillId: 'hallowed_chains' });
  await settle();
  const [cancel, cast] = [rect('.target-cancel'), rect('.target-cast')];
  check('the gap between Cancel and Cast is caught', inGap((cancel.right + cast.left) / 2, cast.y + 20));
  check('no Mana Potion while aiming', find('.potion-mana') === null);

  const sent: unknown[] = [];
  const unsubscribe = bridge.onIntent((intent) => {
    if (intent.type === 'SELECT_BUILD_DEFENSE') sent.push(intent.defenseType);
  });
  bridge.updateHud({
    phase: 'day',
    targetingSkillId: null,
    activeBuildDefense: null,
    defenseInventory: { iron_spikes: 2, lantern_post: 0 },
  });
  await settle();
  // What a tap sends: the press, then a click that counts it.
  const press = async (selector: string) => {
    const button = find(selector)!;
    pointer(button, 'pointerdown', 'touch', 0, 0);
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    await settle();
  };
  await press('.corner-left .build-slot');
  check('a press on a structure selects it once', sent.join() === 'iron_spikes');
  sent.length = 0;
  await press('.corner-right .build-slot');
  check('a press on a structure with none left does nothing', sent.length === 0);
  bridge.updateHud({ activeBuildDefense: 'iron_spikes' });
  await settle();
  await press('.build-cancel-btn');
  check('a press on Cancel cancels once', sent.length === 1 && sent[0] === null);

  unsubscribe();
  bridge.updateHud({ activeBuildDefense: null, inputMode: 'desktop', skillSlots });
  await settle();
  return { checks, failures };
}
