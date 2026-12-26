// npm run art:blueprint -- <order>
// Prepares the attachments of a wall kit order: the blueprint to paint over and the style reference.
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { CANVAS, CANVAS_SCALE, LAYOUT } from './wallKitLayout.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const inRoot = (file) => path.resolve(ROOT, file);
const number = process.argv[2];
const text = (await readFile(inRoot('docs/art-samples/ORDERS.md'), 'utf8')).replaceAll('\r\n', '\n');
const section = text.split(/^## /m).find((part) => part.startsWith(`Order ${number}:`));
const recipe = section?.match(/```json\n([\s\S]*?)\n```/);
const plan = recipe && JSON.parse(recipe[1])[0].blueprint;
if (!plan) {
  console.error(`art:blueprint: order ${number} has no "blueprint" in its recipe`);
  process.exit(1);
}

const px = (native) => native * CANVAS_SCALE;
const COPING = px(31);
const PLINTH = px(12);
const PILASTER = px(30);
const SPINE = px(36);
const PROUD = 6;
const [coping, facade, light] = plan.colours;
const shapes = [];
const rect = (x0, y0, x1, y1, fill) =>
  shapes.push(`<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="${fill}"/>`);

/** One pointed or round arch between two half columns; three of them fill one square exactly. */
function arch(x, width, top, bottom, skull) {
  const side = px(4);
  const [x0, x1, middle] = [x + side, x + width - side, x + width / 2];
  const crown = top + px(9);
  const spring = top + px(28);
  const curve =
    plan.arches === 'round'
      ? `A ${(x1 - x0) / 2} ${spring - crown} 0 0 1 ${x1} ${spring}`
      : `Q ${x0} ${crown + px(8)} ${middle} ${crown} Q ${x1} ${crown + px(8)} ${x1} ${spring}`;
  shapes.push(`<path d="M ${x0} ${bottom} V ${spring} ${curve} V ${bottom} Z" fill="${light}"/>`);
  if (skull) shapes.push(`<circle cx="${middle}" cy="${top + px(42)}" r="${px(9)}" fill="${coping}"/>`);
}

/** Front of a wall from its coping down, with `bays` arches of equal width. */
function front(x0, top, x1, bottom, bays = 0, skulls = []) {
  rect(x0, top, x1, bottom, facade);
  rect(x0, bottom - PLINTH, x1, bottom, coping);
  if (!plan.arches) return;
  const width = (x1 - x0) / bays;
  for (let i = 0; i < bays; i++) arch(x0 + i * width, width, top, bottom - PLINTH, skulls.includes(i));
}

function pillar(x0, top, x1, bottom) {
  const inset = px(7);
  rect(x0 + inset, top, x1 - inset, bottom, facade);
  rect(x0, top, x1, top + COPING, coping);
  rect(x0 + 6, bottom - PLINTH, x1 - 6, bottom, coping);
}

{
  const [x0, y0, x1, y1] = LAYOUT.run;
  front(x0, y0 + COPING, x1, y1, 6, plan.skulls);
  rect(x0, y0, x1, y0 + COPING, coping);
}
for (const name of ['westEnd', 'eastEnd']) {
  const [x0, y0, x1, y1] = LAYOUT[name];
  const [from, to] = name === 'westEnd' ? [x0 + PILASTER, x1] : [x0, x1 - PILASTER];
  const top = y0 + PROUD;
  front(from, top + COPING, to, y1, 2);
  rect(from, top, to, top + COPING, coping);
  const [post0, post1] = name === 'westEnd' ? [x0, from] : [to, x1];
  rect(post0, y0, post1, y1, facade);
  rect(post0, y0, post1, y0 + COPING, coping);
  rect(post0, y1 - PLINTH, post1, y1, coping);
}
rect(...LAYOUT.column, coping);
{
  const [x0, y0, x1, y1] = LAYOUT.southEnd;
  rect(x0, y0, x1, y1, facade);
  rect(x0, y0, x1, y0 + px(48), coping);
  rect(x0, y1 - PLINTH, x1, y1, coping);
}
/** Width of the arm that lies inside the square; the rest of the drawing is cut off later. */
const ARM = px(46);
for (const [name, spineAt] of [['southEast', 0], ['teeSouth', 0.5], ['southWest', 1]]) {
  const [x0, y0, x1] = LAYOUT[name];
  const spine = x0 + (x1 - x0 - SPINE) * spineAt;
  const bottom = y0 + px(138);
  if (spineAt < 1) {
    front(spine + SPINE, y0 + COPING, spine + SPINE + ARM, bottom, 1);
    rect(spine + SPINE + ARM, y0 + COPING, x1, bottom, facade);
    rect(spine + SPINE + ARM, bottom - PLINTH, x1, bottom, coping);
  }
  if (spineAt > 0) {
    front(spine - ARM, y0 + COPING, spine, bottom, 1);
    rect(x0, y0 + COPING, spine - ARM, bottom, facade);
    rect(x0, bottom - PLINTH, spine - ARM, bottom, coping);
  }
  rect(x0, y0, x1, y0 + COPING, coping);
  rect(spine, y0, spine + SPINE, LAYOUT[name][3], coping);
}
for (const [name, spineAt] of [['northEast', 0], ['teeNorth', 0.5], ['northWest', 1]]) {
  const [x0, y0, x1, y1] = LAYOUT[name];
  const spine = x0 + (x1 - x0 - SPINE) * spineAt;
  const top = y1 - px(138);
  rect(x0, top, x1, y1, facade);
  rect(x0, y1 - PLINTH, x1, y1, coping);
  if (spineAt === 0.5) {
    const middle = (x0 + x1) / 2;
    front(middle - px(64), top + COPING, middle + px(64), y1, 3);
  } else {
    const from = spineAt === 0 ? spine + SPINE : spine - ARM;
    front(from, top + COPING, from + ARM, y1, 1);
  }
  rect(x0, top, x1, top + COPING, coping);
  rect(spine, y0, spine + SPINE, top + COPING, coping);
}
if (plan.pillar) pillar(...LAYOUT.pillar);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS}" height="${CANVAS}">
<rect width="${CANVAS}" height="${CANVAS}" fill="#ff00ff"/><g shape-rendering="crispEdges">${shapes.join('')}</g></svg>`;
const outDir = inRoot(`docs/art-samples/work/order-${number}`);
await mkdir(path.join(outDir, 'refs'), { recursive: true });
const style = path.join(outDir, 'refs', 'style.png');
const blueprint = path.join(outDir, 'blueprint.png');
const [left, top, width, height] = plan.style.crop;
await Promise.all([
  sharp(Buffer.from(svg)).removeAlpha().png().toFile(blueprint),
  sharp(inRoot(plan.style.from))
    .extract({ left, top, width, height })
    .resize(width * 3, height * 3, { kernel: 'nearest' })
    .png()
    .toFile(style),
]);
console.log(`Style:     ${style}\nBlueprint: ${blueprint}`);
