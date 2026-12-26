/** Layout rules, measured in the page. Each returns short problem texts. */

export interface Problem {
  rule: 'off-screen' | 'scroll' | 'overflow' | 'small-button' | 'overlap' | 'missing';
  text: string;
}

const MIN_TOUCH_BUTTON_PX = 40;
const HUD_GROUPS = [
  '.phase-row',
  '.hud-resources',
  '.hud-top-right',
  '.toast',
  '.dev-zone-panel',
  '.build-hint-pill',
  '.vitals-group',
  '.build-bar',
  '.action-bar',
  // Row by row: a corner is not a rectangle.
  '.corner-left .corner-top',
  '.corner-left .corner-main',
  '.corner-right .corner-top',
  '.corner-right .corner-main',
];
const MIN_CORNER_BUTTON_PX = 44;
const TEXT_BOXES = 'button, h2, h3, p, li, span, strong, label, .vital-bar';

function nameOf(element: Element): string {
  const text = (element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 30);
  const kind = element.classList[0] ?? element.tagName.toLowerCase();
  return text ? `.${kind} "${text}"` : `.${kind}`;
}

/** Pictures that did not load. */
function missingImages(root: Element): Problem[] {
  return [...root.querySelectorAll('img')]
    .filter((image) => image.naturalWidth === 0)
    .map((image) => ({ rule: 'missing', text: `no picture at ${image.getAttribute('src')}` }));
}

const isShown = (element: Element) => element.getClientRects().length > 0;

function outside(inner: DOMRect, outer: { left: number; top: number; right: number; bottom: number }) {
  return Math.max(
    outer.left - inner.left,
    outer.top - inner.top,
    inner.right - outer.right,
    inner.bottom - outer.bottom,
  );
}

const screenRect = () => ({ left: 0, top: 0, right: innerWidth, bottom: innerHeight });

/** The widest gap between the HUD and the free part of the screen, which starts beside the camera. */
const MAX_LEFT_GAP_PX = 30;

/** Text wider or taller than its box, or sticking out of its button. */
function textOverflow(root: Element): Problem[] {
  const problems: Problem[] = [];
  for (const element of root.querySelectorAll<HTMLElement>(TEXT_BOXES)) {
    if (!isShown(element)) continue;
    // Buttons are judged by where their text ends up: their scroll size also counts decorations
    // such as the dot for new gear. Headings get slack, as glyphs exceed a tight line height.
    const isButton = element.matches('button');
    const wide = !isButton && element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 1;
    const tall =
      element.matches('h2, h3') &&
      element.clientHeight > 0 &&
      element.scrollHeight > element.clientHeight + 3;
    let escapes = 0;
    if (isButton) {
      const range = document.createRange();
      const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      for (let node = texts.nextNode(); node; node = texts.nextNode()) {
        range.selectNodeContents(node);
        const rect = range.getBoundingClientRect();
        if (rect.width > 0) escapes = Math.max(escapes, outside(rect, element.getBoundingClientRect()));
      }
    }
    if (wide || tall || escapes > 1.5) {
      problems.push({ rule: 'overflow', text: `text does not fit ${nameOf(element)}` });
    }
  }
  return problems;
}

/** Checks the topmost dialog; the ones below it only for staying on the screen. */
export function checkDialog(isTouch: boolean): Problem[] {
  const backdrops = [...document.querySelectorAll('.dialog-backdrop')];
  const backdrop = backdrops.at(-1);
  const card = backdrop?.querySelector('.dialog-card');
  if (!backdrop || !card) return [{ rule: 'missing', text: 'no dialog on screen' }];
  const problems: Problem[] = [];

  for (const each of backdrops) {
    const rect = each.querySelector('.dialog-card')!.getBoundingClientRect();
    const shift = Math.abs(rect.left - (innerWidth - rect.right));
    if (shift > 1) {
      problems.push({ rule: 'off-screen', text: `dialog is ${Math.round(shift)} px off centre` });
    }
    const over = outside(rect, screenRect());
    if (over > 0.5) {
      problems.push({ rule: 'off-screen', text: `dialog is ${Math.ceil(over)} px off the screen` });
    }
  }

  // Only a long list of owned things may scroll; anything else hides content.
  for (const element of [document.documentElement, backdrop, ...backdrop.querySelectorAll('*')]) {
    if (element.classList.contains('is-long-list') || !isShown(element)) continue;
    const hidden = element.scrollHeight - element.clientHeight;
    const style = getComputedStyle(element);
    const clips = element === document.documentElement || /auto|scroll|hidden/.test(style.overflowY);
    if (clips && element.clientHeight > 0 && hidden > 1) {
      problems.push({ rule: 'scroll', text: `.${element.classList[0] ?? element.tagName} scrolls by ${hidden} px` });
    }
  }

  problems.push(...textOverflow(backdrop), ...missingImages(backdrop));

  if (isTouch) {
    for (const button of backdrop.querySelectorAll('button')) {
      const { height } = button.getBoundingClientRect();
      if (isShown(button) && height < MIN_TOUCH_BUTTON_PX - 0.5) {
        problems.push({ rule: 'small-button', text: `${nameOf(button)} is ${Math.round(height)} px high` });
      }
    }
  }
  return problems;
}

/** What a group really covers: its box can be stretched far past its content. */
function contentRect(group: Element): DOMRect | null {
  const parts = group.matches('.build-hint-pill, .toast') ? [group] : [...group.children];
  const rects = parts.filter(isShown).map((part) => part.getBoundingClientRect());
  if (rects.length === 0) return null;
  const left = Math.min(...rects.map((r) => r.left));
  const top = Math.min(...rects.map((r) => r.top));
  return new DOMRect(
    left,
    top,
    Math.max(...rects.map((r) => r.right)) - left,
    Math.max(...rects.map((r) => r.bottom)) - top,
  );
}

export function checkHud(): Problem[] {
  const hud = document.querySelector('.hud-layer');
  if (!hud) return [{ rule: 'missing', text: 'no HUD on screen' }];
  const problems: Problem[] = [];
  const groups = HUD_GROUPS.flatMap((selector) => {
    const element = hud.querySelector(selector);
    const rect = element && contentRect(element);
    return rect ? [{ selector, rect }] : [];
  });

  groups.forEach(({ selector, rect }, i) => {
    const over = outside(rect, screenRect());
    if (over > 0.5) {
      problems.push({ rule: 'off-screen', text: `${selector} is ${Math.ceil(over)} px off the screen` });
    }
    for (const other of groups.slice(i + 1)) {
      const x = Math.min(rect.right, other.rect.right) - Math.max(rect.left, other.rect.left);
      const y = Math.min(rect.bottom, other.rect.bottom) - Math.max(rect.top, other.rect.top);
      if (x > 1 && y > 1) {
        problems.push({
          rule: 'overlap',
          text: `${selector} and ${other.selector} overlap by ${Math.round(x)}×${Math.round(y)} px`,
        });
      }
    }
  });
  const freeLeft = parseFloat(getComputedStyle(document.getElementById('ui-root')!).paddingLeft);
  const gap = groups.find(({ selector }) => selector === '.phase-row')!.rect.left - freeLeft;
  if (gap < 0 || gap > MAX_LEFT_GAP_PX) {
    problems.push({ rule: 'off-screen', text: `top left group is ${Math.round(gap)} px from the edge` });
  }
  for (const button of hud.querySelectorAll('.corner button')) {
    const { width, height } = button.getBoundingClientRect();
    if (Math.min(width, height) < MIN_CORNER_BUTTON_PX - 0.5) {
      const size = `${Math.round(width)}×${Math.round(height)}`;
      problems.push({ rule: 'small-button', text: `${nameOf(button)} is ${size} px` });
    }
  }
  return [...problems, ...textOverflow(hud), ...missingImages(hud)];
}
