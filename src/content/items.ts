/** Shop stock and item definitions. */
export interface ShopItem {
  id: string;
  name: string;
  desc: string;
  price: number;
  /** 'item' adds to save.items; 'fragment' gives a Spool Fragment; 'mapPin' reveals the whole map. */
  kind: 'item' | 'fragment' | 'mapPin';
}

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: 'shopFragment1',
    name: 'Spool Fragment',
    desc: 'A quarter of a spool. Four make +1 max health.',
    price: 120,
    kind: 'fragment',
  },
  {
    id: 'shopFragment2',
    name: 'Spool Fragment',
    desc: 'Another quarter spool, wound tight.',
    price: 300,
    kind: 'fragment',
  },
  {
    id: 'mapPin',
    name: "Cartographer's Pin",
    desc: 'Marks every room of the world on your map.',
    price: 80,
    kind: 'mapPin',
  },
  {
    id: 'temperedSpindle',
    name: 'Tempered Spindle',
    desc: 'A harder needle. Spindle Strike deals 2 damage.',
    price: 450,
    kind: 'item',
  },
];

export const ITEM_NAMES: Record<string, string> = {
  temperedSpindle: 'Tempered Spindle',
  mapPin: "Cartographer's Pin",
};

export const ITEM_DESCS: Record<string, string> = {
  temperedSpindle: 'Spindle Strike deals 2 damage.',
  mapPin: 'Every room is drawn on your map.',
};
