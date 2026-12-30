// Each minigame is one class here plus one room in client/rooms/.
import { Assembly } from './assembly.js';
import { BadBatch } from './badbatch.js';
import { Belts } from './belts.js';
import { BlowOff } from './blowoff.js';
import { Blueprint } from './blueprint.js';
import { Canteen } from './canteen.js';
import { ColourCall } from './colourcall.js';
import { Escalator } from './escalator.js';
import { Freight } from './freight.js';
import { FuseRun } from './fuserun.js';
import { HotCore } from './hotcore.js';
import { Loading } from './loading.js';
import { LoadTest } from './loadtest.js';
import { Lungs } from './lungs.js';
import { Mines } from './mines.js';
import { PowerGrid } from './powergrid.js';
import { Ricochet } from './ricochet.js';
import { Scrapfall } from './scrapfall.js';
import { Searchlight } from './searchlight.js';
import { Sorting } from './sorting.js';
import { Sweeper } from './sweeper.js';
import { Turret } from './turret.js';
import { WeightLimit } from './weightlimit.js';

const table = (list) => Object.fromEntries(list.map((G) => [G.id, G]));
const SHIFT = table([LoadTest, Freight, Mines, HotCore, Ricochet, Scrapfall, BadBatch, Loading, Turret, Assembly, Escalator, Sorting, Canteen, Lungs, Blueprint]);
// Earlier, simpler games. They no longer come up in a shift, but ?game=<id> still plays them.
const SPARE = table([BlowOff, Sweeper, FuseRun, Belts, Searchlight, WeightLimit, PowerGrid, ColourCall]);
export const GAMES = { ...SHIFT, ...SPARE };
export const GAME_IDS = Object.keys(SHIFT);
