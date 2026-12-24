import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DragLayer } from '../village/ui/drag';
import { flourishEvery, newGame, type Game } from './rules/game';
import { checkpoint, load, save } from './save';
import { Icon, usePops } from './ui/bits';
import { Morning, Won } from './ui/Morning';
import { isMuted, setMuted, sound } from './ui/sound';
import { TableView } from './ui/Table';
import { TownView } from './ui/Town';
import './hollow.css';
import './table.css';

const params = new URLSearchParams(location.search);
const preview = params.has('seed') || params.has('state');
const freshSeed = () => Math.floor(Math.random() * 2 ** 31);
const start = (): Game => (preview ? checkpoint(params.get('state') ?? '', Number(params.get('seed')) || 42) : load() ?? newGame(freshSeed()));

function listen(before: Game, after: Game) {
  const ran = after.bout && before.bout && after.bout.receipts > before.bout.receipts;
  if (ran) sound.card(after.bout!.run || before.bout!.run + 1, (before.bout!.run + 1) % flourishEvery(before) === 0);
  else if (after.bout && before.bout && after.bout.draws > before.bout.draws) sound.draw();
  if (after.fx.some(fx => fx.tone === 'hurt')) sound.hurt();
  if (after.town.lots !== before.town.lots || after.town.plots !== before.town.plots && !after.shift) sound.build();
  if (after.town.light !== before.town.light || after.town.kin.length > before.town.kin.length || after.town.won !== before.town.won) sound.glad();
}

function Hollow() {
  const [game, setGame] = useState(start);
  const now = useRef(game);
  const live = useCallback(() => now.current, []);
  const act = useCallback((move: (game: Game) => Game) => {
    const before = now.current, after = move(before);
    if (after === before) return false;
    now.current = after;
    setGame(after);
    if (!preview) save(after);
    listen(before, after);
    return true;
  }, []);
  const pops = usePops(game);
  const [menu, setMenu] = useState(false);
  const [sure, setSure] = useState(false);
  const [quiet, setQuiet] = useState(isMuted);
  const [cheered, setCheered] = useState(game.town.won);
  useEffect(() => { if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__hollow = { live, act }; }, [live, act]);

  const tools = <>
    <button type="button" className="hl-tool" aria-label={quiet ? 'Sound on' : 'Sound off'} title={quiet ? 'Sound on' : 'Sound off'} onClick={() => { setMuted(!quiet); setQuiet(!quiet); }}><Icon name={quiet ? 'mute' : 'sound'} /></button>
    <button type="button" className="hl-tool" aria-label="Menu" title="Menu" aria-expanded={menu} onClick={() => { setMenu(!menu); setSure(false); }}><Icon name="menu" /></button>
  </>;
  return <main className="hl-app">
    {game.bout ? <TableView game={game} act={act} live={live} pops={pops} tools={tools} /> : <TownView game={game} act={act} live={live} tools={tools} />}
    {game.morning && <Morning game={game} act={act} />}
    {game.town.won && !cheered && !game.bout && <Won game={game} onClose={() => setCheered(true)} />}
    {menu && <div className="hl-veil is-menu" onPointerDown={event => { if (event.target === event.currentTarget) setMenu(false); }}><section className="hl-sheet is-menu" role="dialog" aria-modal="true" aria-label="Menu">
      <button type="button" className="hl-close" aria-label="Close" onClick={() => setMenu(false)}><Icon name="close" /></button>
      <h2>Hollow</h2>
      <ul className="hl-news"><li><Icon name="paw" />{game.stats.receipts} {game.stats.receipts === 1 ? 'card' : 'cards'} played</li><li><Icon name="bolt" />Longest run {game.stats.bestRun}</li><li><Icon name="stairs" />Deepest floor {game.stats.deepest}</li></ul>
      {sure ? <><p className="hl-fact">Start over from day 1?</p><button type="button" className="hl-button is-main" onClick={() => { act(() => newGame(freshSeed())); setCheered(false); setMenu(false); }}>Start over</button></>
        : <button type="button" className="hl-button is-quiet" onClick={() => setSure(true)}>New game</button>}
    </section></div>}
  </main>;
}

createRoot(document.getElementById('root')!).render(<DragLayer><Hollow /></DragLayer>);
