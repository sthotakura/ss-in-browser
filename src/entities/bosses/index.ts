import { BobbinWarden } from './BobbinWarden';
import { Chorister } from './Chorister';
import { Gearjaw } from './Gearjaw';
import { Thornmother } from './Thornmother';
import { Unraveler } from './Unraveler';
import { registerBoss } from './bossRegistry';

registerBoss('bobbinWarden', (d) => new BobbinWarden(d));
registerBoss('thornmother', (d) => new Thornmother(d));
registerBoss('gearjaw', (d) => new Gearjaw(d));
registerBoss('chorister', (d) => new Chorister(d));
registerBoss('unraveler', (d) => new Unraveler(d));
