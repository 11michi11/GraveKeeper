/** Renders the real UI with sample states and walks through everything that can be selected. */
import { render } from 'preact';
import { GameBridge } from '../../../src/bridge';
import '../../../src/ui/styles.css';
import { App } from '../../../src/ui/App';
import { checkDialog, checkHud, type Problem } from './checks';
import {
  createDrag,
  runInteractions,
  runKeeperInteractions,
  runMessages,
  runTargetingEsc,
  runTouchCorners,
} from './interact';
import { baseHud, blacksmithSample, dialogStates, hudStates } from './states';

interface View {
  view: string;
  problems: Problem[];
  /** Saves an extra picture of this view under this name. */
  shot?: string;
}

/** 45 characters, the limit for messages. */
const LONGEST_MESSAGE = 'Your bag is full, so the Spade was sold here.';

const bridge = new GameBridge();
const dialogs = dialogStates();
const huds = hudStates();

/** Long enough for Preact to render and run its effects, and for pictures to load. */
const settle = async () => {
  await new Promise<void>((done) =>
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done))),
  );
  await Promise.all([...document.images].map((image) => image.decode().catch(() => {})));
};

const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(`.dialog-backdrop ${selector}`)];

async function select(selector: string, index: number): Promise<string> {
  const element = all(selector)[index]!;
  element.click();
  await settle();
  return (element.firstElementChild ?? element).textContent!.trim();
}

const one = (selector: string) => document.querySelector<HTMLElement>(selector);

async function tap(selector: string | HTMLElement | null) {
  (typeof selector === 'string' ? one(selector) : selector)?.click();
  await settle();
}

/** Both tabs, the item dialog of every good and item, and the slot with each upgradable item. */
async function* walkBlacksmith(isTouch: boolean): AsyncGenerator<View> {
  const shots = new Set<string>();
  const measure = (view: string, shot?: string): View => {
    const isNew = shot !== undefined && !shots.has(shot);
    if (isNew) shots.add(shot);
    return { view, problems: checkDialog(isTouch), shot: isNew ? shot : undefined };
  };
  const nameIn = (element: HTMLElement) => element.getAttribute('aria-label')!.split(',')[0]!;
  const keys = () => all('[data-item]').map((element) => element.dataset.item!);
  const closeItem = () => tap('.is-item-dialog .dialog-close-btn');

  yield measure('Shop', 'shop');
  for (let index = 0; index < all('[data-good]').length; index++) {
    const name = nameIn(all('[data-good]')[index]!);
    await tap(all('[data-good]')[index]!);
    yield measure(`Shop › buy ${name}`, `buy-${name}`);
    await closeItem();
  }
  for (const key of keys()) {
    await tap(`[data-item="${key}"]`);
    yield measure(`Shop › ${key}`, `item-${key.split(':')[0]}`);
    await closeItem();
  }

  await tap(all('.shop-tab')[1]!);
  yield measure('Upgrade', 'upgrade-empty');
  for (const key of keys()) {
    await tap(`[data-item="${key}"]`);
    yield measure(`Upgrade › ${key}`, `upgrade-dialog-${key.split(':')[0]}`);
    const enter = one('.is-item-dialog .shop-action') as HTMLButtonElement;
    if (enter.disabled) {
      await closeItem();
      continue;
    }
    await tap(enter);
    yield measure(`Upgrade › slot ${key}`, `upgrade-slot-${key.split(':')[0]}`);
    await tap('button.upgrade-slot');
  }

  // For the pictures: a drag under way, and the reason of a refused one.
  if (!isTouch) {
    await tap(all('.shop-tab')[0]!);
    const drag = createDrag(settle);
    await drag(all('[data-item]')[0]!, one('.smithy-left')!, 'mouse', false);
    yield measure('dragging', 'dragging');
    window.dispatchEvent(new Event('blur'));
    await settle();
    await drag(all('[data-item]')[0]!, one('.smithy-left')!);
    await closeItem();
  }
  await tap(all('.shop-tab')[0]!);
  const revolver = all('[data-item]').find((element) => nameIn(element) === 'Revolver')!;
  await createDrag(settle)(revolver, one('.smithy-left')!);
  yield measure('refused drag', 'refused');
  if (!isTouch) {
    const gun = one('[data-item^="gun:"]:not(.is-in-use)');
    if (gun) {
      await createDrag(settle)(gun, one('.smithy-left')!);
      yield measure('dragged gun asks', 'selling');
    }
  }
}

/** Every slot and item dialog of the Equipment tab, then every skill. */
async function* walkKeeper(isTouch: boolean): AsyncGenerator<View> {
  const shots = new Set<string>();
  const measure = (view: string, shot?: string): View => {
    const isNew = shot !== undefined && !shots.has(shot);
    if (isNew) shots.add(shot);
    return { view, problems: checkDialog(isTouch), shot: isNew ? shot : undefined };
  };
  const selectors = [
    ...all('[data-slot]').map((element) => `[data-slot="${element.dataset.slot}"]`),
    ...all('[data-item]').map((element) => `[data-item="${element.dataset.item}"]`),
  ];
  yield measure('Equipment', 'equipment');
  for (const selector of selectors) {
    await tap(selector);
    const kind = selector.split(/["=:]/)[2]!;
    yield measure(`Equipment › ${selector}`, `item-${kind}`);
    await tap('.is-item-dialog .dialog-close-btn');
  }
  await tap(all('.shop-tab')[1]!);
  yield measure('Skills', 'skills-none');
  for (let item = 0; item < all('.shop-item').length; item++) {
    const name = await select('.shop-item', item);
    yield measure(`Skills › ${name}`, 'skills');
  }
}

/** Clicks through tabs, items and choices; yields every resulting view. */
async function* walkDialog(isTouch: boolean): AsyncGenerator<View> {
  const measure = (view: string): View => ({ view, problems: checkDialog(isTouch) });
  yield measure('opened');
  for (let tab = 0; tab < Math.max(1, all('.shop-tab').length); tab++) {
    const tabName = all('.shop-tab').length ? await select('.shop-tab', tab) : '';
    const items = all('.shop-item').length;
    for (let item = 0; item < Math.max(1, items); item++) {
      const itemName = items ? await select('.shop-item', item) : '';
      yield measure([tabName, itemName].filter(Boolean).join(' › ') || 'opened');
    }
  }
  for (let pill = 0; pill < all('.consecration-pill').length; pill++) {
    if ((all('.consecration-pill')[pill] as HTMLButtonElement).disabled) continue;
    yield measure(await select('.consecration-pill', pill));
  }
}

async function* walk(name: string, isTouch: boolean): AsyncGenerator<View> {
  bridge.setDialog(null);
  await settle();
  const hud = huds[name];
  if (hud) {
    bridge.updateHud({ ...baseHud(), inputMode: isTouch ? 'touch' : 'desktop', ...hud });
    bridge.pushToast(LONGEST_MESSAGE);
    await settle();
    yield { view: 'shown', problems: checkHud() };
    for (const { id } of bridge.getState().toasts) bridge.dismissToast(id);
    return;
  }
  bridge.updateHud({ ...baseHud(), inputMode: isTouch ? 'touch' : 'desktop' });
  bridge.setDialog(dialogs[name]!);
  await settle();
  const walkScreen = one('.smithy') ? walkBlacksmith : one('.equipment') ? walkKeeper : walkDialog;
  yield* walkScreen(isTouch);
}

// Opening animations would otherwise be measured half way.
const still = document.createElement('style');
still.textContent = '*, *::before, *::after { animation: none !important; transition: none !important; }';
document.head.appendChild(still);
document.getElementById('game-root')!.style.background = '#2a3a2a';
bridge.setLoadProgress(1, true);
bridge.setScreen('playing');
render(<App bridge={bridge} />, document.getElementById('ui-root')!);

let views: AsyncGenerator<View> | null = null;
(window as any).qa = {
  names: [...Object.keys(dialogs), ...Object.keys(huds)],
  isTouchDevice: () => matchMedia('(pointer: coarse)').matches,
  async interact() {
    bridge.updateHud(baseHud());
    const smithy = await runInteractions(bridge, blacksmithSample(), settle);
    const keeper = await runKeeperInteractions(bridge, blacksmithSample().run, settle);
    const messages = await runMessages(bridge, settle);
    const esc = await runTargetingEsc(bridge, settle);
    const corners = await runTouchCorners(bridge, settle);
    const all = [smithy, keeper, messages, esc, corners];
    return {
      checks: all.reduce((sum, result) => sum + result.checks, 0),
      failures: all.flatMap((result) => result.failures),
    };
  },
  open(name: string, isTouch: boolean) {
    views = walk(name, isTouch);
  },
  async next() {
    const { value, done } = await views!.next();
    return done ? null : value;
  },
};
