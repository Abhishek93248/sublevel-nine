// Each minigame is one class here plus one room in client/rooms/.
import { Belts } from './belts.js';
import { BlowOff } from './blowoff.js';
import { ColourCall } from './colourcall.js';
import { FuseRun } from './fuserun.js';
import { HotCore } from './hotcore.js';
import { LoadTest } from './loadtest.js';
import { PowerGrid } from './powergrid.js';
import { Searchlight } from './searchlight.js';
import { Sweeper } from './sweeper.js';
import { WeightLimit } from './weightlimit.js';

export const GAMES = Object.fromEntries([LoadTest, BlowOff, Sweeper, FuseRun, HotCore, Belts, Searchlight, WeightLimit, PowerGrid, ColourCall].map((G) => [G.id, G]));
export const GAME_IDS = Object.keys(GAMES);
