import type { Atlas } from '../atlas';
import { makeCanvas, ctx2d } from '../canvas';
import { disc, ellipse, line, outline, px, rect, poly, type G } from '../draw';

const OUT = '#140c08';

function add(
  atlas: Atlas,
  key: string,
  w: number,
  h: number,
  fn: (g: G) => void,
  o: { outline?: string | null; ax?: number; ay?: number } = {},
): void {
  const c = makeCanvas(w, h);
  fn(ctx2d(c));
  if (o.outline !== null) outline(c, o.outline ?? OUT);
  atlas.add(key, c, o.ax ?? w / 2, o.ay ?? h);
}

interface NpcLook {
  robe: string;
  shade: string;
  hat: string;
  face: string;
  accent: string;
  /** 0 round hat, 1 tall hat, 2 hood, 3 wide brim */
  hatStyle: number;
  /** props: 0 none, 1 pack, 2 staff, 3 lantern */
  prop: number;
}

const LOOKS: Record<string, NpcLook> = {
  merchant: {
    robe: '#7a4a6a',
    shade: '#55304a',
    hat: '#c08840',
    face: '#e8d8c0',
    accent: '#ffcf60',
    hatStyle: 3,
    prop: 1,
  },
  lorekeeper: {
    robe: '#5a5a7a',
    shade: '#3a3a54',
    hat: '#8a8ab0',
    face: '#d8d0c0',
    accent: '#d8d0ff',
    hatStyle: 2,
    prop: 2,
  },
  gardener: {
    robe: '#4a6a3a',
    shade: '#30482a',
    hat: '#a8c070',
    face: '#e0d8b8',
    accent: '#e8a0b8',
    hatStyle: 3,
    prop: 2,
  },
  miner: {
    robe: '#5a5048',
    shade: '#3a342e',
    hat: '#c0a040',
    face: '#d8c8b0',
    accent: '#5ff0ff',
    hatStyle: 0,
    prop: 3,
  },
  diver: {
    robe: '#3a6a70',
    shade: '#24484c',
    hat: '#a8d8d8',
    face: '#e0f0f0',
    accent: '#e8ffff',
    hatStyle: 0,
    prop: 0,
  },
  weaver: {
    robe: '#5a3a7a',
    shade: '#3c2654',
    hat: '#d0a84c',
    face: '#e8d8f0',
    accent: '#ffd76a',
    hatStyle: 1,
    prop: 2,
  },
};

function drawNpc(g: G, L: NpcLook, f: number): void {
  const b = f; // breathing
  // robe
  poly(
    g,
    [
      [5, 26],
      [8, 10 + b],
      [14, 10 + b],
      [17, 26],
    ],
    L.shade,
  );
  poly(
    g,
    [
      [6, 26],
      [9, 11 + b],
      [13, 11 + b],
      [15, 26],
    ],
    L.robe,
  );
  // head
  disc(g, 11, 8 + b, 3.5, L.face);
  px(g, 12, 8 + b, '#2a1a10');
  px(g, 10, 8 + b, '#2a1a10');
  switch (L.hatStyle) {
    case 0:
      ellipse(g, 11, 5 + b, 4.5, 2.5, L.hat);
      px(g, 11, 3 + b, L.accent);
      break;
    case 1:
      rect(g, 8, 0 + b, 6, 5, L.hat);
      rect(g, 6, 5 + b, 10, 1, L.hat);
      break;
    case 2:
      ellipse(g, 11, 7 + b, 5, 5, L.hat);
      ellipse(g, 11.5, 8.5 + b, 3, 3, L.face);
      px(g, 12, 8 + b, '#2a1a10');
      px(g, 10, 8 + b, '#2a1a10');
      break;
    default:
      rect(g, 4, 5 + b, 14, 1, L.hat);
      ellipse(g, 11, 4 + b, 3.5, 2, L.hat);
  }
  if (L.prop === 1) {
    rect(g, 15, 12 + b, 5, 8, '#8a6a40');
    rect(g, 16, 13 + b, 3, 2, L.accent);
  } else if (L.prop === 2) {
    line(g, 18, 6, 18, 26, '#8a6a48');
    px(g, 18, 5, L.accent);
  } else if (L.prop === 3) {
    line(g, 16, 14 + b, 18, 16 + b, '#6a5a48');
    rect(g, 17, 16 + b, 3, 4, L.accent);
  }
}

export function buildProps(atlas: Atlas): void {
  // Glimmer beads
  const sizes: [string, number][] = [
    ['small', 2],
    ['mid', 2.6],
    ['big', 3.3],
  ];
  for (const [name, r] of sizes) {
    for (let f = 0; f < 4; f++) {
      add(
        atlas,
        `glimmer.${name}.${f}`,
        9,
        9,
        (g) => {
          disc(g, 4.5, 4.5, r, '#e8a838');
          disc(g, 4.2, 4.2, r - 0.8, '#ffd86a');
          if (f === 0) px(g, 3, 3, '#ffffff');
          if (f === 2) px(g, 5, 3, '#fff8d0');
        },
        { ay: 8 },
      );
    }
  }
  // Lost Skein: a tangle of glowing thread
  add(atlas, 'skein.0', 16, 16, (g) => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      const dx = Math.cos(a) * 6;
      const dy = Math.sin(a) * 6;
      line(g, 8 - dx, 8 - dy, 8 + dx, 8 + dy, i % 2 ? '#e8a838' : '#ffd890');
    }
    ellipse(g, 8, 8, 2.5, 6, '#ffd890');
    disc(g, 8, 8, 2, '#fff2c8');
  });
  // Glimmer cache: a wrapped bundle
  for (let f = 0; f < 2; f++) {
    add(atlas, `cache.${f}`, 18, 16, (g) => {
      ellipse(g, 9, 9, 7, 6, '#8a6a42');
      ellipse(g, 9, 8, 6, 5, '#b08a58');
      line(g, 3, 6, 15, 12, '#e0c088');
      line(g, 3, 12, 15, 6, '#e0c088');
      rect(g, 7, 1, 4, 3, '#8a6a42');
      if (f) {
        line(g, 6, 9, 9, 13, OUT);
        line(g, 11, 4, 13, 8, OUT);
      }
      px(g, 9, 9, '#ffd86a');
    });
  }
  // Spool fragment: quarter of a spool
  add(atlas, 'fragment.0', 14, 14, (g) => {
    disc(g, 7, 7, 6, '#f4e6c8');
    disc(g, 7, 7, 4, '#ffb347');
    disc(g, 7, 7, 1.5, '#fff0c0');
    g.clearRect(0, 7, 7, 7);
  });
  // Bounce pod
  for (let f = 0; f < 2; f++) {
    add(atlas, `pod.${f}`, 18, 12, (g) => {
      const sy = f ? 0.6 : 1;
      ellipse(g, 9, 12 - 5 * sy, 7, 5 * sy, '#c87898');
      ellipse(g, 9, 11 - 5 * sy, 5, 3 * sy, '#f0a8c0');
      px(g, 9, 11 - 7 * sy, '#ffffff');
      rect(g, 4, 11, 10, 1, '#5a7a3a');
    });
  }
  // Rest spindle (inactive / active) × 4 glow frames
  for (let a = 0; a < 2; a++) {
    for (let f = 0; f < 4; f++) {
      add(atlas, `spindle.${a}.${f}`, 22, 30, (g) => {
        rect(g, 4, 27, 14, 3, '#5a4030');
        rect(g, 6, 25, 10, 2, '#7a5a40');
        rect(g, 10, 6, 2, 19, '#9a7450');
        // the wound thread
        ellipse(g, 11, 15, 5, 7, a ? '#ffcf80' : '#c0a070');
        for (let i = 0; i < 5; i++) rect(g, 6, 10 + i * 2 + (f % 2), 10, 1, a ? '#ffe8b0' : '#d8c090');
        // finial
        disc(g, 11, 4, 2.5, a ? '#ffb347' : '#a08060');
        if (a && f % 2 === 0) px(g, 11, 3, '#ffffff');
      });
    }
  }
  // NPCs
  for (const [name, look] of Object.entries(LOOKS)) {
    for (let f = 0; f < 2; f++) add(atlas, `npc.${name}.${f}`, 22, 28, (g) => drawNpc(g, look, f));
  }
  // Sign + lore tablet
  add(atlas, 'sign.0', 16, 18, (g) => {
    rect(g, 7, 8, 2, 10, '#6a4a30');
    rect(g, 1, 2, 14, 8, '#9a7450');
    rect(g, 3, 4, 10, 1, '#5a3e28');
    rect(g, 3, 6, 7, 1, '#5a3e28');
  });
  add(atlas, 'lore.0', 16, 18, (g) => {
    poly(
      g,
      [
        [2, 18],
        [2, 4],
        [8, 0],
        [14, 4],
        [14, 18],
      ],
      '#5a5a6e',
    );
    poly(
      g,
      [
        [4, 17],
        [4, 5],
        [8, 2],
        [12, 5],
        [12, 17],
      ],
      '#7a7a90',
    );
    for (let i = 0; i < 4; i++) rect(g, 5, 7 + i * 3, 6, 1, '#c8c8ff');
  });
  // Door (elevator / boss door)
  add(atlas, 'door.0', 22, 34, (g) => {
    rect(g, 1, 2, 20, 32, '#3a2a20');
    rect(g, 3, 4, 16, 30, '#1a120c');
    rect(g, 10, 4, 2, 30, '#5a4030');
    disc(g, 11, 2, 3, '#c09050');
    px(g, 11, 2, '#ffe090');
  });
  // Ability shrine (unused / used)
  for (let u = 0; u < 2; u++) {
    add(atlas, `shrine.${u}`, 26, 34, (g) => {
      poly(
        g,
        [
          [2, 34],
          [5, 12],
          [13, 2],
          [21, 12],
          [24, 34],
        ],
        u ? '#3a3440' : '#4a4058',
      );
      poly(
        g,
        [
          [6, 33],
          [8, 14],
          [13, 6],
          [18, 14],
          [20, 33],
        ],
        u ? '#4a4450' : '#6a5a80',
      );
      disc(g, 13, 12, 4, u ? '#5a5060' : '#fff1c4');
      for (let i = 0; i < 3; i++) rect(g, 9, 20 + i * 4, 8, 1, u ? '#5a5060' : '#d8c8ff');
    });
  }
  // Anchor (idle, in-range ×2)
  for (let f = 0; f < 3; f++) {
    add(atlas, `anchor.${f}`, 14, 14, (g) => {
      disc(g, 7, 7, 5, f ? '#fff6d8' : '#a89878');
      disc(g, 7, 7, 3, f === 1 ? '#ffb347' : f === 2 ? '#ffe08a' : '#6a5a48');
      rect(g, 6, 0, 2, 2, '#a89878');
    });
  }
  // Lever (up / pulled)
  for (let f = 0; f < 2; f++) {
    add(atlas, `lever.${f}`, 14, 20, (g) => {
      rect(g, 2, 16, 10, 4, '#5a4a3a');
      if (f) line(g, 7, 16, 12, 10, '#c0a070');
      else line(g, 7, 16, 2, 6, '#c0a070');
      disc(g, f ? 12 : 2, f ? 10 : 6, 2, f ? '#7a9a5a' : '#c05a3a');
    });
  }
  // Moving platform pieces
  for (let i = 0; i < 3; i++) {
    add(
      atlas,
      `platform.${i}`,
      16,
      8,
      (g) => {
        rect(g, 0, 0, 16, 6, '#7a6248');
        rect(g, 0, 0, 16, 2, '#b08e62');
        rect(g, 0, 6, 16, 2, '#4a3828');
        if (i === 0) rect(g, 0, 0, 1, 8, '#4a3828');
        if (i === 2) rect(g, 15, 0, 1, 8, '#4a3828');
        px(g, 4, 3, '#4a3828');
        px(g, 12, 3, '#4a3828');
      },
      { outline: null },
    );
  }
  add(
    atlas,
    'crumble.0',
    16,
    8,
    (g) => {
      rect(g, 0, 0, 16, 7, '#8a7a60');
      rect(g, 0, 0, 16, 2, '#b0a080');
      line(g, 4, 2, 6, 6, '#5a4a38');
      line(g, 11, 1, 10, 6, '#5a4a38');
    },
    { outline: null },
  );
  for (let f = 0; f < 2; f++)
    add(atlas, `rock.${f}`, 16, 16, (g) => {
      poly(
        g,
        [
          [2, 2],
          [14, 1],
          [15, 8],
          [8, 15],
          [1, 9],
        ],
        '#6a5e52',
      );
      poly(
        g,
        [
          [4, 3],
          [12, 3],
          [12, 8],
          [7, 12],
          [3, 8],
        ],
        f ? '#8a7e70' : '#948878',
      );
    });
  // Lamps and crystals (light sources)
  for (let f = 0; f < 2; f++) {
    add(atlas, `lamp.${f}`, 12, 16, (g) => {
      line(g, 6, 0, 6, 4, '#4a3a2a');
      rect(g, 3, 4, 6, 8, '#6a4a2a');
      rect(g, 4, 5, 4, 6, f ? '#ffd27a' : '#ffbe55');
      rect(g, 2, 12, 8, 2, '#4a3a2a');
    });
    add(atlas, `crystal.${f}`, 14, 16, (g) => {
      poly(
        g,
        [
          [3, 16],
          [2, 8],
          [5, 2],
          [7, 9],
          [7, 16],
        ],
        '#3ab8d0',
      );
      poly(
        g,
        [
          [7, 16],
          [8, 6],
          [11, 0],
          [12, 9],
          [11, 16],
        ],
        f ? '#8ff8ff' : '#5ff0ff',
      );
      px(g, 10, 4, '#ffffff');
    });
    add(atlas, `seed.${f}`, 8, 8, (g) => {
      disc(g, 4, 4, 3, '#8ac048');
      px(g, 3 + f, 3, '#e8ffb0');
    });
    add(atlas, `bobbin.${f}`, 10, 10, (g) => {
      rect(g, 2, 1 + f, 6, 2, '#d0a060');
      rect(g, 3, 3, 4, 4, '#ffcf80');
      rect(g, 2, 7 - f, 6, 2, '#d0a060');
    });
    add(atlas, `thornseed.${f}`, 10, 10, (g) => {
      disc(g, 5, 5, 3, '#a04a6a');
      line(g, 5, 0, 5, 10, '#d07898');
      line(g, 0, 5, 10, 5, '#d07898');
      px(g, 5, 5, f ? '#ffd0e0' : '#ffffff');
    });
    add(atlas, `ember.${f}`, 8, 8, (g) => {
      disc(g, 4, 4, 3, '#ff8a3a');
      disc(g, 4, 4, 1.5, f ? '#fff0a0' : '#ffd060');
    });
    add(atlas, `spark.${f}`, 8, 8, (g) => {
      disc(g, 4, 4, 2.5, '#e0c0ff');
      px(g, 4, 4, '#ffffff');
    });
    add(atlas, `note.${f}`, 10, 12, (g) => {
      disc(g, 3.5, 8.5, 2.5, f ? '#bfe8ff' : '#9ad8ff');
      rect(g, 5, 1, 1, 8, '#9ad8ff');
      rect(g, 6, 1, 3, 2 - f, '#9ad8ff');
      px(g, 3, 8, '#ffffff');
    });
    add(atlas, `knot.${f}`, 10, 10, (g) => {
      disc(g, 5, 5, 3.5, '#5a2a5a');
      line(g, 1, 2 + f, 9, 8 - f, '#ff8ad0');
      line(g, 1, 8 - f, 9, 2 + f, '#ffb8e8');
      px(g, 5, 5, '#ffffff');
    });
  }
}
