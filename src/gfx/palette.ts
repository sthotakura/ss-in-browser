/** Per-region colours. All art is generated from these. */
export interface RegionPalette {
  skyTop: string;
  skyBottom: string;
  far: string;
  mid: string;
  near: string;
  tileBase: string;
  tileDark: string;
  tileLight: string;
  /** Top-edge trim (moss, wood rail, frost...). */
  tileEdge: string;
  tileDetail: string;
  oneway: string;
  spike: string;
  accent: string;
  mote: string;
  water: string;
  vignette: string;
}

export const PALETTES: Record<string, RegionPalette> = {
  hollowLoom: {
    skyTop: '#140d0a',
    skyBottom: '#2e1d14',
    far: '#24170f',
    mid: '#36231a',
    near: '#120b07',
    tileBase: '#3f2c20',
    tileDark: '#22170f',
    tileLight: '#5c4230',
    tileEdge: '#9a6c3e',
    tileDetail: '#b08a52',
    oneway: '#8a6038',
    spike: '#c9b8a0',
    accent: '#ffb347',
    mote: '#ffcf80',
    water: '#5a7a90',
    vignette: '#0a0503',
  },
  mossbriar: {
    skyTop: '#0e1812',
    skyBottom: '#2a3a2e',
    far: '#1b2a20',
    mid: '#26392a',
    near: '#0b140d',
    tileBase: '#2e3a28',
    tileDark: '#18211a',
    tileLight: '#46583a',
    tileEdge: '#79a050',
    tileDetail: '#d88ea8',
    oneway: '#6b7f45',
    spike: '#c8a0b0',
    accent: '#e8a0b8',
    mote: '#d8f0a0',
    water: '#4a7a6a',
    vignette: '#040a06',
  },
  spindleMines: {
    skyTop: '#04060c',
    skyBottom: '#0e1424',
    far: '#0b1020',
    mid: '#121a2e',
    near: '#03050a',
    tileBase: '#1c2232',
    tileDark: '#0c1018',
    tileLight: '#2c3650',
    tileEdge: '#46668a',
    tileDetail: '#5ff0ff',
    oneway: '#4a5a70',
    spike: '#9ad8e8',
    accent: '#5ff0ff',
    mote: '#9ff8ff',
    water: '#2a4a6a',
    vignette: '#000000',
  },
  glasswater: {
    skyTop: '#0b2226',
    skyBottom: '#1f4a4e',
    far: '#16363a',
    mid: '#1e4448',
    near: '#071618',
    tileBase: '#264a4e',
    tileDark: '#13292c',
    tileLight: '#3f6e72',
    tileEdge: '#b8eaea',
    tileDetail: '#e8ffff',
    oneway: '#7ab8b8',
    spike: '#d8f4f4',
    accent: '#e8ffff',
    mote: '#c8ffff',
    water: '#5ac8d0',
    vignette: '#020a0b',
  },
  weftspire: {
    skyTop: '#100820',
    skyBottom: '#2c1a46',
    far: '#1c1230',
    mid: '#2a1c42',
    near: '#0a0614',
    tileBase: '#30244a',
    tileDark: '#1a1229',
    tileLight: '#4c3a6c',
    tileEdge: '#d0a84c',
    tileDetail: '#ffd76a',
    oneway: '#a88848',
    spike: '#e8d0a0',
    accent: '#ffd76a',
    mote: '#ffe8a0',
    water: '#6a5a9a',
    vignette: '#05020a',
  },
  gym: {
    skyTop: '#121418',
    skyBottom: '#23262e',
    far: '#1a1c22',
    mid: '#22252c',
    near: '#0a0b0e',
    tileBase: '#3a3e48',
    tileDark: '#22252c',
    tileLight: '#555a66',
    tileEdge: '#8a90a0',
    tileDetail: '#ffb347',
    oneway: '#7a8090',
    spike: '#d0d0d8',
    accent: '#ffb347',
    mote: '#c0c8d8',
    water: '#5a7a90',
    vignette: '#000000',
  },
};

export function paletteFor(region: string): RegionPalette {
  return PALETTES[region] ?? (PALETTES.hollowLoom as RegionPalette);
}

/** Wren's colours. */
export const WREN = {
  body: '#f4e6c8',
  bodyShade: '#d8c4a0',
  hood: '#c9a77a',
  hoodShade: '#9c7c55',
  outline: '#1a120c',
  eye: '#2a1a10',
  core: '#ffb347',
  coreHot: '#fff0b0',
  tassel: '#e0c090',
  bead: '#ffb347',
  leg: '#5a4030',
  needle: '#e8e0d0',
};

/** Mix two #rrggbb colours. */
export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}
