// npm run art:import -- <order> [--try <picture>]
// Cuts an approved Nano Banana picture into game files, following the recipe in ORDERS.md.
// With --try nothing in public/ changes: it only shows how a candidate would look in the game.
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { cleanUp, countResidue, cutOut, getMargins, mirror, place, tint } from './convert.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const ORDERS = 'docs/art-samples/ORDERS.md';
const MIN_SHEET_MARGIN_PX = 6;
const PREVIEW_COLUMNS = 4;

const inRoot = (file) => path.resolve(ROOT, file);
const fail = (message) => {
  console.error(`art:import: ${message}`);
  process.exit(1);
};

async function readOrder(number) {
  const text = (await readFile(inRoot(ORDERS), 'utf8')).replaceAll('\r\n', '\n');
  const section = text.split(/^## /m).find((part) => part.startsWith(`Order ${number}:`));
  const row = text.split('\n').find((line) => line.startsWith(`| ${number} |`));
  if (!section || !row) fail(`no order ${number} in ${ORDERS}`);
  const recipe = section.match(/```json\n([\s\S]*?)\n```/);
  if (!recipe) fail(`order ${number} has no recipe; see scripts/art/README.md`);
  return { status: row.split('|')[6].trim(), parts: JSON.parse(recipe[1]) };
}

async function readPixels(file, channels) {
  const image = channels === 3 ? sharp(file).removeAlpha() : sharp(file).ensureAlpha();
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

const toImage = (data, width, height) => sharp(data, { raw: { width, height, channels: 4 } });

/** All cells of one part of a recipe, in the order in which the game needs them. */
async function convertPart(part, source) {
  const image = await readPixels(source, 3);
  const [columns, rows] = part.grid;
  const [width, height] = part.size;
  const kind = part.sheet ? 'sheet' : 'images';
  const key = part.key === 'none' ? null : part.key;
  const total = columns * rows;
  const names = part.sheet
    ? Array.from({ length: total }, (_, i) => `R${Math.floor(i / columns) + 1}C${(i % columns) + 1}`)
    : part.cells;
  if (names.length !== total) fail(`${total} cells in the grid, but ${names.length} in "cells"`);

  const cells = names.flatMap((name, index) => {
    if (name === null) return [];
    const swap = (part.swap ?? []).find((pair) => pair.includes(name));
    const from = swap ? names.indexOf(swap.find((other) => other !== name)) : index;
    const edge = (n, count, length) => Math.round((n * length) / count);
    const x = edge(from % columns, columns, image.width);
    const y = edge(Math.floor(from / columns), rows, image.height);
    const area = {
      x,
      y,
      width: edge((from % columns) + 1, columns, image.width) - x,
      height: edge(Math.floor(from / columns) + 1, rows, image.height) - y,
    };
    // Never stretched: a cell of another shape gets empty sides.
    const fit = Math.min(width / area.width, height / area.height);
    const scale = fit * (part.scale ?? 1);
    const keepColours = part.keepColours?.includes(name) ?? false;

    const cell = cutOut(image, area, key, { band: 2 + Math.round(1 / scale), keepColours });
    for (const { cell: target, area: box, colour } of part.tints ?? []) {
      if (target === name) tint(cell, box, colour);
    }
    const margins = getMargins(cell.pixels, cell.width, cell.height);
    const offsetX = (width - area.width * scale) / 2;
    let offsetY = (height - area.height * scale) / 2;
    if (part.feetRow !== undefined && margins) {
      offsetY = part.feetRow - (area.height - margins.bottom) * scale;
    }
    const pixels = place(cell, width, height, scale, offsetX, offsetY, key !== null);
    if (key) cleanUp(pixels, width, height, key, { kind, keepColours });
    const mayTouchEdge = part.touchesEdge?.includes(name) ?? false;
    return [
      { name, pixels, width, height, key, kind, keepColours, mayTouchEdge, image, area, source: margins },
    ];
  });
  // Rows count from 1, and a sheet has no skipped cells.
  for (const [from, to] of part.mirrorRows ?? []) {
    for (let column = 0; column < columns; column++) {
      const { pixels } = cells[(from - 1) * columns + column];
      cells[(to - 1) * columns + column].pixels = Buffer.from(mirror(pixels, width, height));
    }
  }
  return cells;
}

function inspect({ name, pixels, width, height, key, kind, keepColours, mayTouchEdge, source }) {
  const margins = getMargins(pixels, width, height);
  if (!margins) return { problems: [`${name}: the cell is empty`], notes: [] };
  if (!key) return { problems: [], notes: [] };
  const problems = [];
  const notes = [];
  if (!mayTouchEdge) {
    if (Math.min(...Object.values(source)) === 0) problems.push(`${name}: the art touches the edge of its cell`);
    const smallest = Math.min(...Object.values(margins));
    if (smallest === 0) problems.push(`${name}: the art is cut off at the edge of the game file`);
  }
  const residue = keepColours ? 0 : countResidue(pixels, key);
  if (residue > 0) problems.push(`${name}: ${residue} pixels still show the ${key} background`);
  if (kind === 'sheet' && Math.min(margins.left, margins.right, margins.top) < MIN_SHEET_MARGIN_PX) {
    notes.push(`${name}: less than ${MIN_SHEET_MARGIN_PX} px free at a side`);
  }
  return { problems, notes };
}

/** Joins the cells of a sheet into one picture. */
function joinSheet(cells, columns) {
  const { width, height } = cells[0];
  const rows = Math.ceil(cells.length / columns);
  const data = Buffer.alloc(width * columns * height * rows * 4);
  cells.forEach(({ pixels }, i) => {
    for (let y = 0; y < height; y++) {
      const to = ((Math.floor(i / columns) * height + y) * columns + (i % columns)) * width * 4;
      pixels.copy(data, to, y * width * 4, (y + 1) * width * 4);
    }
  });
  return { data, width: width * columns, height: height * rows };
}

async function save({ data, width, height }, file) {
  const before = existsSync(file) ? await readPixels(file, 4) : null;
  if (before && before.width === width && before.data.equals(data)) return false;
  await mkdir(path.dirname(file), { recursive: true });
  await toImage(data, width, height).png({ compressionLevel: 9 }).toFile(file);
  return true;
}

async function ground(part, width, height) {
  const canvas = sharp({ create: { width, height, channels: 4, background: '#262b38' } });
  if (!part.ground) return canvas.png().toBuffer();
  // World squares are 64 px, drawn with 128 px of art.
  const tile = await sharp(inRoot(part.ground)).resize(128, 128).toBuffer();
  return canvas.composite([{ input: tile, tile: true }]).png().toBuffer();
}

/** Every cell: original, result at the same size, and (icons) the size of a slot on a phone. */
async function drawComparison(cells, part, file) {
  const boxHeight = 320;
  const boxWidth = Math.round((boxHeight * cells[0].width) / cells[0].height);
  const thumb = part.sheet ? 0 : 44;
  const stepX = boxWidth * 2 + thumb + 12;
  const stepY = boxHeight + 8;
  const layers = [];
  for (const [i, { image, area, pixels, width, height }] of cells.entries()) {
    const left = (i % PREVIEW_COLUMNS) * stepX;
    const top = Math.floor(i / PREVIEW_COLUMNS) * stepY;
    const original = await sharp(image.data, {
      raw: { width: image.width, height: image.height, channels: 3 },
    })
      .extract({ left: area.x, top: area.y, width: area.width, height: area.height })
      .resize(boxWidth, boxHeight, { fit: 'contain', background: '#000' })
      .png()
      .toBuffer();
    const result = await toImage(pixels, width, height)
      .resize(boxWidth, boxHeight, { kernel: 'nearest' })
      .png()
      .toBuffer();
    layers.push({ input: original, left, top }, { input: result, left: left + boxWidth, top });
    if (thumb) {
      const small = await toImage(pixels, width, height).resize(thumb, thumb, { fit: 'inside' }).png().toBuffer();
      layers.push({ input: small, left: left + boxWidth * 2, top });
    }
  }
  const width = stepX * Math.min(PREVIEW_COLUMNS, cells.length);
  const height = stepY * Math.ceil(cells.length / PREVIEW_COLUMNS);
  await sharp(await ground(part, width, height)).composite(layers).png().toFile(file);
}

/** All rows of a sheet walking at once, beside the sheet it has to match. */
async function drawAnimation(cells, part, file) {
  const [columns, rows] = part.grid;
  const { width, height } = cells[0];
  const sheets = [joinSheet(cells, columns)];
  if (part.beside) sheets.push(await readPixels(inRoot(part.beside), 4));
  const frameWidth = width * rows;
  const frameHeight = height * sheets.length;
  const back = await ground(part, frameWidth, frameHeight);
  const frames = await Promise.all(
    Array.from({ length: columns }, async (_, column) => {
      const layers = [];
      for (const [line, sheet] of sheets.entries()) {
        for (let row = 0; row < rows; row++) {
          const input = await toImage(sheet.data, sheet.width, sheet.height)
            .extract({ left: column * width, top: row * height, width, height })
            .png()
            .toBuffer();
          layers.push({ input, left: row * width, top: line * height });
        }
      }
      return sharp(back).composite(layers).raw().toBuffer();
    }),
  );
  await sharp(Buffer.concat(frames), {
    raw: { width: frameWidth, height: frameHeight * columns, channels: 4, pageHeight: frameHeight },
  })
    .gif({ delay: Array(columns).fill(part.frameMs ?? 120), loop: 0 })
    .toFile(file);
}

const [number, flag, candidate, ...rest] = process.argv.slice(2);
if (!/^\d+$/.test(number ?? '') || rest.length > 0 || (flag && (flag !== '--try' || !candidate))) {
  fail('usage: npm run art:import -- <order> [--try <picture>]');
}
const { status, parts } = await readOrder(number);
if (!candidate && !/^(Approved|Integrated)$/.test(status)) {
  fail(`order ${number} is "${status}", not Approved. To look at a candidate: --try <picture>`);
}
const sources = new Set(parts.map((part) => part.source));
if (candidate && sources.size > 1) fail('--try works only for orders cut from one picture');

const outDir = inRoot(`docs/art-samples/work/order-${number}/import`);
await mkdir(outDir, { recursive: true });
const problems = [];
const notes = [];
const results = [];
for (const [index, part] of parts.entries()) {
  const source = candidate ? path.resolve(candidate) : inRoot(part.source);
  if (!existsSync(source)) fail(`no picture at ${source}`);
  const cells = await convertPart(part, source);
  for (const cell of cells) {
    const found = inspect(cell);
    problems.push(...found.problems);
    notes.push(...found.notes);
  }
  results.push({ part, cells });
  const suffix = parts.length > 1 ? `-${index + 1}` : '';
  await drawComparison(cells, part, path.join(outDir, `compare${suffix}.png`));
  console.log(`Compare: ${path.join(outDir, `compare${suffix}.png`)}`);
  if (part.sheet) {
    await drawAnimation(cells, part, path.join(outDir, `walk${suffix}.gif`));
    console.log(`Moving:  ${path.join(outDir, `walk${suffix}.gif`)}`);
  }
}
for (const note of notes) console.log(`NOTE ${note}`);
for (const problem of problems) console.log(`FAIL ${problem}`);

if (problems.length > 0) {
  console.log(`art:import FAIL (${problems.length}): no game file was changed`);
  process.exitCode = 1;
} else if (candidate) {
  console.log('art:import PASS: candidate only, no game file was changed');
} else {
  let changed = 0;
  let files = 0;
  for (const { part, cells } of results) {
    const outputs = part.sheet
      ? [[part.sheet, joinSheet(cells, part.grid[0])]]
      : cells.map((cell) => [
          part.out.replace('{name}', cell.name),
          { data: cell.pixels, width: cell.width, height: cell.height },
        ]);
    for (const [file, picture] of outputs) {
      files++;
      if (await save(picture, inRoot(file))) {
        changed++;
        console.log(`Wrote ${file}`);
      }
    }
  }
  console.log(`art:import PASS: ${files} files, ${changed} changed`);
}
