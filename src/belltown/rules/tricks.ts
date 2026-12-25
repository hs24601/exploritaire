// What a deal can be up to: a boss at the table, or the season it is dealt in. One trick at a time, and every one of them can be read off the cards.
// Pure: it knows columns and cards, and nothing of the town or the road.
import { COLUMNS, front, noise, step, type Rank, type Table } from '../../hollow/rules/table';

/** The bosses'. split: a slimed card bursts over the cards beside it. spore: cards with spores grow a step with every card played. dark: cards lie face down.
 *  stone: columns are walled up until the streak is long enough. root: columns are held until the one beside them is played.
 *  The seasons'. bud: what waits at the front swells. fly: fireflies hop along the row. sheaf: like upon like counts more. frost: held like roots, and worth double once it thaws. */
export type TrickKind = 'split' | 'spore' | 'dark' | 'stone' | 'root' | 'bud' | 'fly' | 'sheaf' | 'frost';
export interface Trick { kind: TrickKind; n: number }
export type Held = 'dark' | 'stone' | 'root' | 'frost';
export interface Hold { by: Held; /** The streak that opens it. */ need?: number }
/** What a shift remembers about its cards. */
export interface Deal {
  trick?: Trick;
  /** Why a column cannot be played, by column. */
  holds?: (Hold | null)[];
  /** Halves, which do not burst again. */
  halves?: number[];
  /** Cards that have lost their load, and cards that count twice. */
  spent?: number[]; felled?: number[];
  /** How often a card has swollen. */
  buds?: Record<number, number>;
  /** Where the first firefly sits, and how many of a kind have come in a row. */
  fly?: number; sheaf?: number;
}
export const TRICKS: Record<TrickKind, { name: string; tells: string }> = {
  split: { name: 'Slime', tells: 'A slimed card bursts. Its halves land on the cards beside it' },
  spore: { name: 'Spores', tells: 'A card with spores grows by one with every card you play' },
  dark: { name: 'Moonlight', tells: 'Play beside a card that lies face down to light it, or turn it over and lose its load' },
  stone: { name: 'Walls', tells: 'A streak as long as the number brings the wall down, and what is behind it counts double' },
  root: { name: 'Roots', tells: 'Play the column beside the roots to free it. They grow back with every stock card' },
  bud: { name: 'Buds', tells: 'Cards that wait at the front grow each time you turn up the stock' },
  fly: { name: 'Fireflies', tells: 'Fireflies hop one column on with every card. Under one, a card counts three times' },
  sheaf: { name: 'Sheaves', tells: 'Cards of one kind in a row count more and more' },
  frost: { name: 'Frost', tells: 'Play beside the ice to thaw it. What was under it counts double' },
};
/** One card in this many, for each step of the trick, comes up slimed or with spores. */
const SHARE = 0.13;
/** The streaks that bring the walls down, one for each. */
export const WALLS = [4, 7, 10] as const;
export const SWELL = 0.5, SWELLS = 3, LIT = 3, APART = 3, SHEAF = 0.5, SHEAVES = 3;
/** However bad it gets, this many columns stay open. */
const OPEN = 4;

const hold = (table: Table, holds: (Hold | null)[]): Table => ({ ...table, bound: holds.map(h => !!h) });
/** Close n more columns. */
function shut(holds: (Hold | null)[], n: number, by: Held, seed: number) {
  const next = holds.slice();
  for (let k = 0; k < n; k++) {
    const open = next.flatMap((h, c) => (h ? [] : [c]));
    if (open.length <= OPEN) break;
    // Apart from one another, so that each can be reached from two sides.
    const apart = open.filter(c => !next[c - 1] && !next[c + 1]), from = apart.length ? apart : open;
    next[from[Math.floor(noise(seed, k) * from.length)]] = { by, ...(by === 'stone' ? { need: WALLS[Math.min(WALLS.length - 1, k)] } : {}) };
  }
  return next;
}
const HOLDS: Partial<Record<TrickKind, Held>> = { dark: 'dark', stone: 'stone', root: 'root', frost: 'frost' };

/** The line steps up: whatever the deal is under takes hold of it. */
export function lay<T extends Deal>(table: Table, shift: T, seed: number): { table: Table; shift: T } {
  const { trick } = shift, none = Array<Hold | null>(COLUMNS).fill(null), by = trick && HOLDS[trick.kind], holds = by ? shut(none, trick.n, by, seed) : none;
  return { table: hold(table, holds), shift: { ...shift, holds, ...(trick?.kind === 'fly' ? { fly: Math.floor(noise(seed, 3) * COLUMNS) } : {}) } };
}
/** A stock card is turned: roots, frost and the dark come back, and buds swell. */
export function turned<T extends Deal>(table: Table, shift: T, seed: number): { table: Table; shift: T } {
  const { trick, holds = [] } = shift, kind = trick?.kind;
  if (kind === 'root' || kind === 'dark' || kind === 'frost') { const next = shut(holds, holds.filter(Boolean).length < trick!.n ? 1 : 0, HOLDS[kind]!, seed); return { table: hold(table, next), shift: { ...shift, holds: next } }; }
  if (kind === 'bud') { const buds = { ...shift.buds }; for (let c = 0; c < COLUMNS; c++) { const card = front(table, c); if (card) buds[card.id] = Math.min(SWELLS, (buds[card.id] ?? 0) + 1); } return { table, shift: { ...shift, buds } }; }
  return { table, shift };
}
/** Whether a card is slimed or has spores on it. */
export const marked = ({ trick, halves }: Deal, seed: number, id: number): 'split' | 'spore' | null => (trick && (trick.kind === 'split' || trick.kind === 'spore') && !halves?.includes(id) && noise(seed ^ 0x3b7d, id) < SHARE * trick.n ? trick.kind : null);
export const half = (rank: Rank) => Math.ceil(rank / 2) as Rank;
/** Where the fireflies sit. */
export const flies = ({ trick, fly }: Deal): number[] => (trick?.kind === 'fly' && fly !== undefined ? Array.from({ length: trick.n }, (_, k) => (fly + k * APART) % COLUMNS) : []);
/** How many times over the trick makes this front card count. */
export function lifts(deal: Deal, table: Table, id: number, like: boolean): number {
  const { trick, buds, sheaf = 0 } = deal;
  if (deal.spent?.includes(id)) return 0;
  const by = trick?.kind === 'bud' ? 1 + SWELL * (buds?.[id] ?? 0) : trick?.kind === 'sheaf' && like ? 1 + SHEAF * Math.min(SHEAVES, sheaf) : trick?.kind === 'fly' && flies(deal).some(c => front(table, c)?.id === id) ? LIT : 1;
  return by * (deal.felled?.includes(id) ? 2 : 1);
}

/** A card has left this column and the streak stands at run: neighbours come free, slime bursts, spores grow, walls fall and fireflies move on.
 *  was is the shift before the card, and table the one that take() left behind. */
export function after<T extends Deal>(table: Table, shift: T, seed: number, column: number, card: { id: number; rank: Rank }, run: number, like: boolean): { table: Table; shift: T } {
  const { trick, holds = [] } = shift;
  if (!trick && !holds.some(Boolean)) return { table, shift };
  let next = { ...shift }, felled = shift.felled ?? [];
  if (holds.some(Boolean)) {
    const free = holds.map((h, c): Hold | null => {
      if (!h) return null;
      if (h.by === 'stone' ? run < h.need! : Math.abs(c - column) > 1) return h;
      if (h.by === 'stone') felled = [...felled, ...table.columns[c].map(one => one.id)];
      if (h.by === 'frost') felled = [...felled, front(table, c)!.id];
      return null;
    });
    table = hold(table, free); next = { ...next, holds: free, felled };
  }
  if (trick?.kind === 'split' && marked(shift, seed, card.id) && card.rank > 1) {
    let { cursor } = table; const columns = table.columns.slice(), halves = [...(shift.halves ?? [])];
    for (const c of [column - 1, column + 1]) if (columns[c]) { halves.push(cursor); columns[c] = [...columns[c].slice(1), { id: cursor++, rank: half(card.rank) }]; }
    table = { ...table, columns, cursor }; next = { ...next, halves };
  }
  if (trick?.kind === 'spore') table = { ...table, columns: table.columns.map((cards, c) => { const last = cards.length - 1; return c !== column && marked(shift, seed, cards[last].id) ? [...cards.slice(0, last), { ...cards[last], rank: step(cards[last].rank, 1) }] : cards; }) };
  if (trick?.kind === 'fly') next = { ...next, fly: ((shift.fly ?? 0) + 1) % COLUMNS };
  if (trick?.kind === 'sheaf') next = { ...next, sheaf: like ? (shift.sheaf ?? 0) + 1 : 1 };
  return { table, shift: next };
}
/** Turn a card over by hand: it can be played, but the moonlight has drunk its load. */
export function light<T extends Deal>(table: Table, shift: T, column: number): { table: Table; shift: T } | null {
  if (shift.holds?.[column]?.by !== 'dark') return null;
  const holds = shift.holds.map((h, c) => (c === column ? null : h));
  return { table: hold(table, holds), shift: { ...shift, holds, spent: [...(shift.spent ?? []), front(table, column)!.id] } };
}
