// A worker's look: [lamp, suit, cage, number]
export const LAMPS = [['Amber', '#ffa63d'], ['Ice', '#8fd4ff'], ['Red', '#ff4a36'], ['Violet', '#b07cff'], ['White', '#fff1d8'], ['Pink', '#ff7fb0']];
export const SUITS = [['Khaki', '#7d7355'], ['Navy', '#39485c'], ['Rust', '#87452a'], ['Grey', '#6b6d6b'], ['Olive', '#4f5a3a']];
export const CAGES = ['Bars', 'Mesh', 'Visor'];
export const LOOK_PARTS = [['Lamp', LAMPS.map((x) => x[0])], ['Overalls', SUITS.map((x) => x[0])], ['Guard', CAGES], ['Number', null]];
export const LOOK_SIZES = [LAMPS.length, SUITS.length, CAGES.length, 100];
