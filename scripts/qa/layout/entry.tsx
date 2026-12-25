/** Renders the real UI with sample states and walks through everything that can be selected. */
import { render } from 'preact';
import { GameBridge } from '../../../src/bridge';
import '../../../src/ui/styles.css';
import { App } from '../../../src/ui/App';
import { checkDialog, checkHud, type Problem } from './checks';
import { baseHud, dialogStates, hudStates } from './states';

interface View {
  view: string;
  problems: Problem[];
}

const bridge = new GameBridge();
const dialogs = dialogStates();
const huds = hudStates();

/** Long enough for Preact to render and run its effects. */
const settle = () =>
  new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done))));

const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(`.dialog-backdrop ${selector}`)];

async function select(selector: string, index: number): Promise<string> {
  const element = all(selector)[index]!;
  element.click();
  await settle();
  return (element.firstElementChild ?? element).textContent!.trim();
}

/** Clicks through tabs, gear slots, items and choices; yields every resulting view. */
async function* walkDialog(isTouch: boolean): AsyncGenerator<View> {
  const measure = (view: string): View => ({ view, problems: checkDialog(isTouch) });
  yield measure('opened');
  for (let tab = 0; tab < Math.max(1, all('.shop-tab').length); tab++) {
    const tabName = all('.shop-tab').length ? await select('.shop-tab', tab) : '';
    for (let slot = 0; slot < Math.max(1, all('.gear-slot').length); slot++) {
      if (all('.gear-slot').length) await select('.gear-slot', slot);
      const items = all('.shop-item').length;
      for (let item = 0; item < Math.max(1, items); item++) {
        const itemName = items ? await select('.shop-item', item) : '';
        const path = [tabName, itemName].filter(Boolean).join(' › ') || 'opened';
        yield measure(path);
        // Selling asks for a second tap with a longer label.
        const sell = all('.shop-action').find((button) => button.textContent!.startsWith('Sell'));
        if (sell && !(sell as HTMLButtonElement).disabled) {
          sell.click();
          await settle();
          yield measure(`${path} › selling`);
        }
      }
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
    await settle();
    yield { view: 'shown', problems: checkHud() };
    return;
  }
  bridge.updateHud({ ...baseHud(), inputMode: isTouch ? 'touch' : 'desktop' });
  bridge.setDialog(dialogs[name]!);
  await settle();
  yield* walkDialog(isTouch);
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
  open(name: string, isTouch: boolean) {
    views = walk(name, isTouch);
  },
  async next() {
    const { value, done } = await views!.next();
    return done ? null : value;
  },
};
