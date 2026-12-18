import Phaser from 'phaser';
import { HI_RES_TILE_PX } from '../../data';

type DrawFn = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function makeTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: DrawFn,
): void {
  if (scene.textures.exists(key)) {
    return;
  }
  const canvasTex = scene.textures.createCanvas(key, width, height);
  if (!canvasTex) {
    return;
  }
  const ctx = canvasTex.getContext();
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);
  draw(ctx, width, height);
  canvasTex.refresh();
}

function drawRoundedStone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  highlight: string,
  shadow: string,
  outline = '#14171d',
): void {
  const r = Math.min(5, Math.floor(Math.min(w, h) / 3));
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  // Dark RPG outline
  ctx.fillStyle = outline;
  path();
  ctx.fill();

  // Base fill inset by 2px
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  // Top highlight bevel
  ctx.fillStyle = highlight;
  ctx.fillRect(x + 3, y + 2, w - 6, 3);
  ctx.fillRect(x + 2, y + 3, 2, Math.max(2, h - 8));
  // Bottom shadow bevel
  ctx.fillStyle = shadow;
  ctx.fillRect(x + 3, y + h - 5, w - 6, 3);
}

function drawGrassTuft(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dark: string,
  mid: string,
  tip: string,
): void {
  ctx.fillStyle = dark;
  ctx.fillRect(x - 3, y, 7, 3);
  ctx.fillStyle = mid;
  ctx.fillRect(x - 3, y - 3, 2, 4);
  ctx.fillRect(x, y - 5, 2, 6);
  ctx.fillRect(x + 3, y - 3, 2, 4);
  ctx.fillStyle = tip;
  ctx.fillRect(x - 3, y - 4, 2, 2);
  ctx.fillRect(x, y - 6, 2, 2);
  ctx.fillRect(x + 3, y - 4, 2, 2);
}

/**
 * Generates high-resolution (128x128 px per 64x64 world square) seamless dark gothic
 * terrain, wrought-iron fencing, gates, and axis-aligned burial plot textures that
 * harmonize with the preloaded 32-bit pixel art PNG sprites in public/assets/sprites/.
 */
export function generateHiResTerrainTextures(scene: Phaser.Scene): void {
  const S = HI_RES_TILE_PX; // 128

  // 1. Dark Mossy Graveyard Turf (2 seamless variants for organic variety)
  for (const variant of [0, 1] as const) {
    makeTexture(scene, `tile_turf_${variant}`, S, S, (ctx) => {
      const rand = mulberry32(variant === 0 ? 104729 : 334913);
      ctx.fillStyle = '#1f2b23';
      ctx.fillRect(0, 0, S, S);

      // Soft organic mossy patches
      for (let i = 0; i < 48; i++) {
        const px = Math.floor(rand() * S);
        const py = Math.floor(rand() * S);
        const pw = 8 + Math.floor(rand() * 20);
        const ph = 6 + Math.floor(rand() * 14);
        ctx.fillStyle = rand() > 0.5 ? '#253329' : '#1a241d';
        ctx.fillRect(px, py, pw, ph);
      }

      // Fine dithered pixel speckles
      for (let i = 0; i < 160; i++) {
        const px = Math.floor(rand() * S);
        const py = Math.floor(rand() * S);
        ctx.fillStyle = rand() > 0.55 ? '#2d3f31' : '#161f19';
        ctx.fillRect(px, py, 2, 2);
      }

      // Layered grass tufts (inspired by reference RPG turf, kept dark gothic)
      for (let i = 0; i < 14; i++) {
        const gx = 8 + Math.floor(rand() * (S - 16));
        const gy = 10 + Math.floor(rand() * (S - 16));
        drawGrassTuft(ctx, gx, gy, '#141d17', '#2b3d2f', '#3d5440');
      }

      // Occasional tiny pebbles or muted twilight wildflowers
      for (let i = 0; i < 4; i++) {
        const rx = 6 + Math.floor(rand() * (S - 12));
        const ry = 6 + Math.floor(rand() * (S - 12));
        if (rand() < 0.65) {
          drawRoundedStone(ctx, rx, ry, 7, 5, '#464b54', '#636975', '#2c3038');
        } else {
          ctx.fillStyle = '#161d18';
          ctx.fillRect(rx - 1, ry + 1, 5, 3);
          ctx.fillStyle = rand() > 0.5 ? '#8a6b9e' : '#a88c4f';
          ctx.fillRect(rx, ry - 1, 3, 3);
        }
      }
    });
  }

  // 2. Organic Rounded Cobblestone Alley (2 variants, 128x128)
  for (const variant of [0, 1] as const) {
    makeTexture(scene, `tile_alley_${variant}`, S, S, (ctx) => {
      const rand = mulberry32(variant === 0 ? 77113 : 99371);
      // Dark damp earth mortar base
      ctx.fillStyle = '#1b1e23';
      ctx.fillRect(0, 0, S, S);

      // Subtle mossy mortar undertones
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = '#232f27';
        ctx.fillRect(
          Math.floor(rand() * S),
          Math.floor(rand() * S),
          8 + Math.floor(rand() * 14),
          6 + Math.floor(rand() * 10),
        );
      }

      // Irregular rounded cobblestones (matching reference pebble road craft, dark gothic slate)
      const palette: Array<[string, string, string]> = [
        ['#3c414d', '#545b6b', '#282c36'],
        ['#454a56', '#5f6678', '#2e323d'],
        ['#363b45', '#4c5261', '#242830'],
        ['#4b4c54', '#666873', '#31333b'],
      ];

      const rowHeights = [22, 20, 22, 20, 22, 22];
      let curY = 0;
      for (let r = 0; r < rowHeights.length; r++) {
        const rh = rowHeights[r] ?? 20;
        let curX = (r % 2) * -10;
        while (curX < S) {
          const sw = 18 + Math.floor(rand() * 14);
          const sh = rh - 2 - Math.floor(rand() * 3);
          const py = curY + Math.floor(rand() * 2);
          const colors = palette[Math.floor(rand() * palette.length)] ?? palette[0]!;
          drawRoundedStone(ctx, curX + 1, py + 1, sw - 2, sh, colors[0], colors[1], colors[2]);
          curX += sw;
        }
        curY += rh;
      }

      // Tiny moss sprigs tucked in cobble crevices
      for (let i = 0; i < 10; i++) {
        const mx = 6 + Math.floor(rand() * (S - 12));
        const my = 6 + Math.floor(rand() * (S - 12));
        ctx.fillStyle = '#2a3d2e';
        ctx.fillRect(mx, my, 4, 3);
        ctx.fillStyle = '#3b5440';
        ctx.fillRect(mx + 1, my, 2, 2);
      }
    });
  }

  // 3. Weathered Gothic Chapel Courtyard Flagstone (128x128)
  makeTexture(scene, 'tile_chapel_floor', S, S, (ctx) => {
    const rand = mulberry32(55123);
    ctx.fillStyle = '#181b22';
    ctx.fillRect(0, 0, S, S);

    const slabs: Array<[number, number, number, number, string, string, string]> = [
      [2, 2, 60, 60, '#363b47', '#4e5566', '#252933'],
      [66, 2, 60, 60, '#323742', '#495061', '#222630'],
      [2, 66, 60, 60, '#313641', '#484f60', '#21252f'],
      [66, 66, 60, 60, '#393e4a', '#525a6b', '#272b36'],
    ];

    for (const [x, y, w, h, fill, hi, sh] of slabs) {
      drawRoundedStone(ctx, x, y, w, h, fill, hi, sh, '#151820');
      // Fine stone weathering & hairline crack
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = rand() > 0.5 ? '#434957' : '#2a2e38';
        ctx.fillRect(
          x + 6 + Math.floor(rand() * (w - 12)),
          y + 6 + Math.floor(rand() * (h - 12)),
          3,
          2,
        );
      }
      ctx.fillStyle = '#1f232c';
      ctx.fillRect(x + 14, y + 18, 12, 2);
      ctx.fillRect(x + 25, y + 19, 2, 8);
    }

    // Lichen & moss in mortar cross
    drawGrassTuft(ctx, 64, 34, '#18241c', '#2b3e30', '#3d5742');
    drawGrassTuft(ctx, 28, 65, '#18241c', '#2b3e30', '#3d5742');
  });

  // 4. Gothic Stone Parapet + Wrought-Iron Fence Wall (128x128)
  makeTexture(scene, 'tile_wall', S, S, (ctx) => {
    // Mossy turf shows behind the fence bars (just like the reference wooden fence!)
    ctx.fillStyle = '#1d2821';
    ctx.fillRect(0, 0, S, S);
    drawGrassTuft(ctx, 22, 26, '#141d17', '#2a3c2e', '#3c533f');
    drawGrassTuft(ctx, 96, 30, '#141d17', '#2a3c2e', '#3c533f');

    // Ground drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fillRect(0, 114, S, 14);

    // Lower chiseled gothic stone wall
    drawRoundedStone(ctx, 0, 62, 64, 56, '#3b404d', '#585f70', '#262a33', '#13161c');
    drawRoundedStone(ctx, 64, 62, 64, 56, '#363b47', '#525869', '#232730', '#13161c');
    // Capstone ledge
    drawRoundedStone(ctx, 0, 52, 128, 16, '#505769', '#70798f', '#323745', '#13161c');
    // Moss creeping on wall cap
    ctx.fillStyle = '#2c4030';
    ctx.fillRect(16, 54, 18, 5);
    ctx.fillRect(88, 55, 22, 6);
    ctx.fillStyle = '#3f5944';
    ctx.fillRect(18, 54, 12, 3);
    ctx.fillRect(92, 55, 14, 3);

    // Horizontal wrought-iron rails
    ctx.fillStyle = '#11141a';
    ctx.fillRect(0, 18, S, 8);
    ctx.fillRect(0, 40, S, 7);
    ctx.fillStyle = '#363c4a';
    ctx.fillRect(0, 20, S, 3);
    ctx.fillRect(0, 42, S, 2);

    // Vertical wrought-iron pickets with gothic spearheads
    for (let x = 10; x < S - 4; x += 18) {
      ctx.fillStyle = '#11141a';
      ctx.fillRect(x - 1, 10, 8, 44);
      ctx.fillStyle = '#2d3240';
      ctx.fillRect(x + 1, 10, 4, 44);
      ctx.fillStyle = '#5d657a';
      ctx.fillRect(x + 1, 10, 2, 44);
      // Spearhead finial
      ctx.fillStyle = '#11141a';
      ctx.fillRect(x - 2, 6, 10, 7);
      ctx.fillStyle = '#737d96';
      ctx.fillRect(x, 4, 6, 7);
      ctx.fillStyle = '#a4aec7';
      ctx.fillRect(x + 2, 2, 2, 5);
    }
  });

  // 5. Locked Section Wrought-Iron Gate (128x128)
  makeTexture(scene, 'tile_gate_locked', S, S, (ctx) => {
    // Dark horizontal crossbars
    ctx.fillStyle = '#12151c';
    ctx.fillRect(0, 24, S, 12);
    ctx.fillRect(0, 90, S, 12);
    ctx.fillStyle = '#3b4252';
    ctx.fillRect(0, 26, S, 5);
    ctx.fillRect(0, 92, S, 5);

    // Heavy iron gate spears
    for (let x = 10; x < S - 4; x += 16) {
      ctx.fillStyle = '#12151c';
      ctx.fillRect(x - 1, 8, 9, 114);
      ctx.fillStyle = '#404759';
      ctx.fillRect(x + 1, 8, 5, 112);
      ctx.fillStyle = '#78829c';
      ctx.fillRect(x + 1, 8, 2, 112);
      ctx.fillStyle = '#aeb7cf';
      ctx.fillRect(x + 2, 2, 3, 8);
    }

    // Heavy iron chains & tarnished gold padlock
    ctx.fillStyle = '#12151c';
    ctx.fillRect(28, 54, 72, 12);
    ctx.fillStyle = '#70788c';
    ctx.fillRect(30, 56, 68, 7);
    // Shackle
    ctx.fillStyle = '#14171f';
    ctx.fillRect(46, 34, 36, 26);
    ctx.fillStyle = '#99722a';
    ctx.fillRect(50, 38, 28, 20);
    ctx.fillStyle = '#181c24';
    ctx.fillRect(56, 44, 16, 14);
    // Padlock body
    drawRoundedStone(ctx, 44, 52, 40, 34, '#c4933b', '#edc66d', '#7d5b1f', '#14171f');
    ctx.fillStyle = '#291c09';
    ctx.fillRect(60, 62, 8, 8);
    ctx.fillRect(62, 68, 4, 10);
  });

  // 6. Axis-Aligned High-Detail Empty Grave Plot (128x128)
  makeTexture(scene, 'tile_plot_empty', S, S, (ctx) => {
    const rand = mulberry32(88421);
    // Soft contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(4, 10, 120, 116);

    // Chiseled stone curb framing the plot
    drawRoundedStone(ctx, 6, 6, 116, 116, '#4c5261', '#6c7487', '#2e333d', '#14171d');

    // Freshly dug dark graveyard earth inside
    ctx.fillStyle = '#181310';
    ctx.fillRect(18, 18, 92, 92);
    ctx.fillStyle = '#2e231c';
    ctx.fillRect(20, 20, 88, 88);

    // Rich organic soil mottling, furrows & small pebbles
    for (let i = 0; i < 65; i++) {
      const sx = 22 + Math.floor(rand() * 80);
      const sy = 22 + Math.floor(rand() * 80);
      ctx.fillStyle = rand() > 0.5 ? '#3a2c23' : '#241b15';
      ctx.fillRect(sx, sy, 4 + Math.floor(rand() * 8), 3 + Math.floor(rand() * 5));
    }
    // Subtle dug soil ridges
    for (const ry of [36, 56, 76, 94]) {
      ctx.fillStyle = '#211813';
      ctx.fillRect(24, ry, 80, 3);
      ctx.fillStyle = '#443429';
      ctx.fillRect(26, ry - 2, 76, 2);
    }
    for (let i = 0; i < 7; i++) {
      const px = 24 + Math.floor(rand() * 74);
      const py = 24 + Math.floor(rand() * 74);
      drawRoundedStone(ctx, px, py, 7, 5, '#525763', '#6e7585', '#343840');
    }

    // 4 carved gothic corner bollards
    for (const [cx, cy] of [
      [2, 2],
      [104, 2],
      [2, 104],
      [104, 104],
    ] as const) {
      drawRoundedStone(ctx, cx, cy, 22, 22, '#5a6173', '#848ea6', '#363b47', '#13161c');
      ctx.fillStyle = '#9aa5bf';
      ctx.fillRect(cx + 5, cy + 4, 12, 3);
    }

    // Moss tufts along curb corners
    drawGrassTuft(ctx, 26, 20, '#18241c', '#2c4030', '#425e46');
    drawGrassTuft(ctx, 100, 108, '#18241c', '#2c4030', '#425e46');
  });

  // 7. Occupied Graves (Tiers 1, 2, 3 & Consecrated) — 128x128
  makeTexture(scene, 'tile_grave_t1', S, S, (ctx) => {
    drawRoundedStone(ctx, 6, 6, 116, 116, '#454a57', '#636a7a', '#2c303a');
    ctx.fillStyle = '#292019';
    ctx.fillRect(18, 18, 92, 92);
    // Earth burial mound
    drawRoundedStone(ctx, 24, 54, 80, 48, '#4a382a', '#634c3a', '#30241b', '#1b1410');
    // Weathered timber cross
    drawRoundedStone(ctx, 56, 12, 16, 60, '#6e4e35', '#916a4a', '#473221', '#1a120c');
    drawRoundedStone(ctx, 36, 26, 56, 14, '#6e4e35', '#916a4a', '#473221', '#1a120c');
  });

  makeTexture(scene, 'tile_grave_t2', S, S, (ctx) => {
    drawRoundedStone(ctx, 6, 6, 116, 116, '#4b515e', '#6d7587', '#2f343d');
    drawRoundedStone(ctx, 20, 58, 88, 48, '#555c6b', '#757e91', '#353a45');
    // Carved gothic tombstone
    drawRoundedStone(ctx, 36, 14, 56, 54, '#6b7385', '#949eb5', '#424854');
    ctx.fillStyle = '#353a45';
    ctx.fillRect(46, 28, 36, 4);
    ctx.fillRect(50, 38, 28, 4);
    ctx.fillRect(54, 48, 20, 4);
  });

  makeTexture(scene, 'tile_grave_t3', S, S, (ctx) => {
    drawRoundedStone(ctx, 6, 6, 116, 116, '#4a505e', '#6f788c', '#2d313b');
    drawRoundedStone(ctx, 14, 18, 100, 92, '#60687a', '#8690a8', '#3c424f');
    // Heavy iron straps & embossed cross
    ctx.fillStyle = '#20242e';
    ctx.fillRect(14, 38, 100, 8);
    ctx.fillRect(14, 82, 100, 8);
    drawRoundedStone(ctx, 56, 26, 16, 72, '#8d97b0', '#b8c3de', '#555d70');
    drawRoundedStone(ctx, 38, 50, 52, 14, '#8d97b0', '#b8c3de', '#555d70');
  });

  makeTexture(scene, 'tile_grave_consecrated', S, S, (ctx) => {
    drawRoundedStone(ctx, 6, 6, 116, 116, '#35495c', '#54738f', '#202e3b');
    drawRoundedStone(ctx, 18, 54, 92, 52, '#7d8ca1', '#adc0db', '#4f5a6b');
    // Radiant golden consecrated cross
    drawRoundedStone(ctx, 56, 10, 16, 66, '#d9aa4c', '#fae19c', '#8c6922', '#291f0b');
    drawRoundedStone(ctx, 36, 28, 56, 14, '#d9aa4c', '#fae19c', '#8c6922', '#291f0b');
  });

  // 8. Iron Spikes Defense (128x128)
  makeTexture(scene, 'defense_spikes', S, S, (ctx) => {
    ctx.fillStyle = 'rgba(15, 18, 24, 0.5)';
    ctx.fillRect(16, 16, 96, 96);
    const pts = [
      [34, 34],
      [82, 34],
      [58, 60],
      [34, 86],
      [82, 86],
    ] as const;
    for (const [x, y] of pts) {
      drawRoundedStone(ctx, x - 8, y - 4, 24, 18, '#4a505e', '#737c91', '#262a33');
      ctx.fillStyle = '#14171f';
      ctx.fillRect(x, y - 16, 8, 18);
      ctx.fillStyle = '#b4c0db';
      ctx.fillRect(x + 2, y - 14, 4, 14);
      ctx.fillStyle = '#f2f6ff';
      ctx.fillRect(x + 3, y - 14, 2, 6);
    }
  });
}
