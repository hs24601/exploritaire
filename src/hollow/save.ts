import { KIN_IDS, LOTS, type Light } from './rules/data';
import { addGoods, dawn, emptyGoods } from './rules/town';
import { enter, newGame, startDelve, startShift, type Game } from './rules/game';
import { drawRoute, nextRooms } from './rules/delve';

export const SAVE_KEY = 'exploritaire.hollow.v1';

/** Reads a save back, or null when it is missing or from another shape of the game. */
export function restore(raw: string | null): Game | null {
  if (!raw) return null;
  try {
    const game = JSON.parse(raw) as Game;
    const town = game?.town;
    const sound = game?.version === 1 && Number.isFinite(game.seed) && Number.isFinite(game.beat)
      && town?.plots?.length === 7 && town.trees?.length === 7 && town.seams?.length === 7 && town.lots?.length === LOTS.length
      && Array.isArray(town.kin) && town.kin.length > 1 && town.kin.every(k => KIN_IDS.includes(k.id) && Number.isFinite(k.stamina))
      && [1, 2, 3].includes(town.light) && Object.values(town.goods).every(n => Number.isFinite(n) && n >= 0)
      && (!(game.shift || game.delve) || game.bout?.table?.columns?.length === 7);
    return sound ? { ...game, fx: [] } : null;
  } catch { return null; }
}
export function load(): Game | null { try { return restore(localStorage.getItem(SAVE_KEY)); } catch { return null; } }
export function save(game: Game) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(game)); } catch { /* Private windows may refuse storage; the game still plays. */ } }

/** Starting points for playtests: ?state=field|delve|village|boss. They never touch the save. */
export function checkpoint(name: string, seed: number): Game {
  let game = newGame(seed);
  if (name === 'field') return startShift(game, 'field', ['hero']);
  if (name === 'delve') return enter(startDelve(game, ['hero', 'mochi'], ['turnip']), nextRooms(startDelve(game, ['hero', 'mochi'], ['turnip']).delve!)[0].lane);
  if (name !== 'village' && name !== 'boss') return game;
  const late = name === 'boss';
  const light: Light = late ? 3 : 2;
  const town = {
    ...game.town, day: late ? 11 : 6, light, seeds: 2, freed: [],
    goods: addGoods(emptyGoods(), { turnip: 8, berry: 12, pumpkin: 5, starbloom: 3, wood: 34, stone: 26, ember: late ? 4 : 9 }),
    lots: LOTS.map((_, i) => (['bench', 'campfire', 'leanto', null, 'stall', 'burrow', late ? 'well' : null, late ? 'burrow' : 'rack', null, null, null] as const)[i] ?? null),
    kin: KIN_IDS.slice(0, late ? 6 : 4).map((id, i) => ({ id, stamina: 5, rank: ((i * 3) % 13 + 1) as 1, xp: late ? 110 : 45, worked: false, hungry: false, sore: false })),
    guests: late ? [] : [{ id: 'cir' as const, hearts: 4, gifted: false }],
  };
  game = { ...game, town: dawn(town, seed).town };
  if (!late) return game;
  // One floor above the Old Root.
  const down = startDelve(game, ['hero', 'dem', 'cir'], ['pumpkin', 'starbloom'], true);
  const floors = drawRoute(down.delve!.seed, 3, true);
  return enter({ ...down, delve: { ...down.delve!, floors, floor: 6, lane: floors[5][0].lane, start: 4 } }, 1);
}
