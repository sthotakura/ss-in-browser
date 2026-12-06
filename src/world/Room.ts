import { TILE } from '../config/display';
import type { Entity } from '../entities/Entity';
import type { AnchorPoint } from '../entities/player/PlayerAbilities';
import type { Platform } from '../physics/Body';
import { T, TileMap } from '../physics/TileMap';
import type { RoomData } from './RoomLoader';
import type { Placement, World } from './World';

/** Runtime room: tile map (with world-aware edges) + live entities. */
export class Room {
  readonly id: string;
  readonly data: RoomData;
  readonly map: TileMap;
  entities: Entity[] = [];
  readonly platforms: Platform[] = [];
  readonly anchors: AnchorPoint[] = [];
  /** Hits taken by each breakable tile group (key = group id). */
  readonly breakHits = new Map<string, number>();
  lightRadius: number | null = null;
  /** Player light radius override from a darkZone entity. */
  darkness: number;

  constructor(
    readonly placement: Placement,
    world: World,
  ) {
    this.id = placement.id;
    this.data = placement.data;
    this.map = TileMap.fromRows(this.data.tiles);
    const { wx, wy, w, h, isolated } = placement;
    this.map.outside = (tx, ty) => {
      if (!isolated) {
        const t = world.tileAt(wx + tx, wy + ty);
        if (t !== null) return t;
      }
      // No neighbour: walls left/right/top; the bottom is an open pit.
      return ty >= h && tx >= 0 && tx < w ? T.EMPTY : T.SOLID;
    };
    this.darkness = this.data.dark ? 0.94 : 0;
  }

  get pxW(): number {
    return this.data.w * TILE;
  }
  get pxH(): number {
    return this.data.h * TILE;
  }
  get region(): string {
    return this.data.region;
  }
}
