import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import type { Rank } from '../village/rules/golf';
import { nextRound, playCard, chooseFoundation, availableColumns, roster, foundationRank, worldMinutes, maxHp, MEMORY_NAMES, FOUNDATION_NAMES, SAVE_KEY, type Game, type Stage } from './game';
import { newSession, restoreSession, advanceSession, restartSession, type RestartScope } from './restarts';
import { DragLayer, useDrag } from '../village/ui/drag';
import { PuzzleAtmosphere } from '../village/ui/PuzzleAtmosphere';
import { AspenTree } from '../village/ui/AspenView';
import { Icon } from '../village/ui/icons';
import { ProgressionPanels, SLIME, type ActionEffect } from './ProgressionPanels';
import { CardJumboProvider } from '../proto/components/CardJumbo';
import { useKinDetails } from './useKinDetails';
import { useAutoSolve } from './useAutoSolve';
import { useReceiptFlight } from '../components/useReceiptFlight';
import '../village/village.css';
import './seamless.css';

const label = (rank: Rank) => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }[rank as 1 | 11 | 12 | 13] ?? rank);
const initialSeed = Number(new URLSearchParams(location.search).get('seed')) || 42;
const preview = new URLSearchParams(location.search).has('seed');
const HERO = '/assets/runtime/kin/hero/expressions/emojis/open-eyed/hero_emoji_happy.png';
const ART = '/assets/runtime/environment/watercolor/v1/';
const names = FOUNDATION_NAMES;

function FoundationFace({ kind, rank }: { kind: keyof typeof names; rank: Rank }) {
  return <><span className="vg-aspen-card sp-foundation-face">
    {kind === 'hero' ? <img src={HERO} alt="" draggable={false} /> : kind === 'berries' ? <img src={`${ART}berry-patch-sprite-v2.png`} alt="" draggable={false} /> : kind === 'aspen' ? <img src="/assets/runtime/village/locations/v1/location-birch-stand-v1.png" alt="" draggable={false} /> : kind === 'combat' ? <img src={SLIME} alt="" draggable={false} /> : kind === 'camp' ? <img src="/assets/runtime/village/buildings/v1/building-campfire-v1.png" alt="" draggable={false} /> : <span className="sp-scent-icon"><Icon name="leaf" size={38} /></span>}
    <strong className="vg-aspen-rank">{label(rank)}</strong>
  </span><span className="sp-foundation-name">{names[kind]}</span></>;
}
function Forest({ trail }: { trail: boolean }) {
  return <div className={`sp-forest${trail ? ' has-trail' : ''}`} aria-hidden="true">
    {trail && <svg className="sp-trail" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M51 0 C29 22 71 31 52 53 S30 75 43 110" /><path className="sp-trail-light" d="M51 0 C29 22 71 31 52 53 S30 75 43 110" /></svg>}
    {[[-6, 29, 34], [73, 27, 35], [6, 34, 21], [66, 34, 22], [-13, 49, 38], [80, 47, 34]].map(([x, y, width], i) =>
      <img className="sp-tree" key={i} src={`${ART}woods-cluster-sprite-v1.png`} alt="" style={{ left: `${x}%`, top: `${y}%`, width: `${width}%`, '--tree-opacity': i < 4 ? .75 : .95 } as CSSProperties} />)}
    {Array.from({ length: 9 }, (_, i) => <img className="sp-underbrush" key={i} src={`${ART}berry-patch-sprite-empty-v1.png`} alt="" style={{ left: `${i % 2 ? 72 + i : i * 2}%`, top: `${58 + i * 4}%`, width: `${8 + i % 3 * 3}%` }} />)}
  </div>;
}
function SeamlessProgression() {
  const [session, setSession] = useState(() => {
    if (!preview) { try { const saved = restoreSession(localStorage.getItem(SAVE_KEY)); if (saved) return saved; } catch { /* Storage may be unavailable. */ } }
    return newSession(initialSeed);
  });
  const game = session.game;
  const kinDetails = useKinDetails(game);
  const host = useRef<HTMLElement>(null);
  const flight = useReceiptFlight(host);
  const [previousRank, setPreviousRank] = useState(game.rank);
  const [previousEnemyHp, setPreviousEnemyHp] = useState(0);
  const [previousTreeHp, setPreviousTreeHp] = useState(game.treeHp);
  const [receiptLabel, setReceiptLabel] = useState('');
  const [saveFailed, setSaveFailed] = useState(false);
  const [message, setMessage] = useState('');
  const board = useRef<HTMLElement>(null);
  const focusAfterPlay = useRef(false);
  const { begin, dragging, over } = useDrag();
  const legal = availableColumns(game);
  const { tableau, rank, receipts, round } = game;
  // Preserve the receiving foundation until the final trail card has landed.
  const receivingStage: Partial<Record<Stage, Stage>> = { reward: 'scent', 'grove-reward': 'grove-trail', harvest: 'activities', victory: 'activities', recovery: 'activities' };
  const stage = flight.busy ? receivingStage[game.stage] ?? game.stage : game.stage;
  const scent = stage === 'scent';
  const activeKind = scent ? 'scent' : stage === 'grove-trail' ? 'trail' : game.selected;
  const sceneTitle = scent ? 'A Scent on the Trail' : stage === 'opening' ? 'Forest Verge' : stage === 'kin' ? 'Before Dawn' : stage === 'paths' ? 'At the Crossroads' : stage === 'grove-trail' ? 'Silverleaf Trail' : game.route === 'ridge' ? 'Bramble Crossing' : game.route === 'grove' ? 'Aspen Grove' : 'Berry Patch';
  useEffect(() => {
    if (preview) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(session)); setSaveFailed(false); }
    catch { setSaveFailed(true); }
  }, [session]);
  useEffect(() => {
    if (!focusAfterPlay.current || flight.busy) return;
    focusAfterPlay.current = false;
    const next = ['.sp-card.is-legal', '.sp-ability:not(:disabled)', '.sp-choice:not(:disabled)', '.sp-path-card:not(:disabled)', '.sp-end:not(:disabled)']
      .map(selector => board.current?.querySelector<HTMLButtonElement>(selector)).find(Boolean);
    next?.focus({ preventScroll: true });
  }, [game, flight.busy]);
  useEffect(() => {
    const cancel = (event: KeyboardEvent) => { if (event.key === 'Escape') window.dispatchEvent(new Event('pointercancel')); };
    window.addEventListener('keydown', cancel);
    return () => window.removeEventListener('keydown', cancel);
  }, []);
  const commit = (next: Game) => {
    if (next === game) return;
    window.dispatchEvent(new Event('pointercancel'));
    focusAfterPlay.current = true;
    setSession(advanceSession(session, next));
  };
  const play = (column: number) => {
    if (flight.busyRef.current) return;
    const next = playCard(game, column);
    if (next === game) return;
    setPreviousRank(game.rank);
    setPreviousEnemyHp(game.battle?.hp ?? 0);
    setPreviousTreeHp(game.treeHp);
    setReceiptLabel(`${label(next.rank)} → ${activeKind ? names[activeKind] : 'foundation'}`);
    flight.fly(board.current?.querySelector<HTMLElement>(`.sp-card[data-column="${column}"].is-exposed`) ?? null,
      board.current?.querySelector<HTMLElement>('[data-drop="seamless-foundation"] > .sp-foundation-face') ?? null,
      document.querySelector<HTMLElement>('.vg-ghost'));
    setMessage(next.scentFound && !game.scentFound ? 'Discovered: Scent of Berries. Your clue is ready for the next turn.' : next.stage === 'reward' ? 'Discovered: Berry Patch. Added to your recurring foundations.' : next.stage === 'grove-reward' ? 'Discovered: Aspen Grove.' : next.stage === 'harvest' ? 'Timber! Collect the wood.' : `${label(next.rank)} receipted to ${activeKind ? names[activeKind] : 'the foundation'}.`);
    commit(next);
  };
  const bank = () => {
    const next = nextRound(game);
    flight.cancel();
    setMessage(next.heroLevel > game.heroLevel ? `Hero · Lv. ${next.heroLevel}` : next.nightReport !== game.nightReport ? `Hero +${next.nightReport?.xp ?? 0} XP` : '');
    commit(next);
  };
  const auto = useAutoSolve(game, !legal.length || !!dragging || kinDetails.isOpen, play, flight.busy);
  const inspectHero = (anchor: HTMLElement) => { auto.stop(); flight.cancel(); kinDetails.open(anchor); };
  const restart = (scope: RestartScope) => {
    auto.stop();
    flight.cancel();
    window.dispatchEvent(new Event('pointercancel'));
    focusAfterPlay.current = true;
    setMessage(`${scope[0].toUpperCase() + scope.slice(1)} restarted.`);
    setSession(restartSession(session, scope));
  };
  const manual = (next: Game, effect?: ActionEffect) => {
    if (next === game || flight.busyRef.current) return;
    auto.stop();
    if (effect) {
      setPreviousRank(game.rank); setPreviousEnemyHp(game.battle?.hp ?? 0);
      setReceiptLabel(effect === 'bite' ? 'Bite → Bramble Slime' : effect === 'brace' ? 'Guard ready' : 'Hero recovers 3 HP');
      setMessage(effect === 'bite' ? next.stage === 'victory' ? 'The crossing is safe. Trail Camp blueprint earned.' : `Bite deals ${(game.battle?.hp ?? 0) - (next.battle?.hp ?? 0)} damage. Hero has ${next.hp} HP.` : effect === 'brace' ? `${next.battle?.guard ?? 0} guard ready for the next counterattack.` : `Hero recovers to ${next.hp} HP.`);
      flight.fly(host.current?.querySelector<HTMLElement>(`[data-ability="${effect}"]`) ?? null,
        host.current?.querySelector<HTMLElement>(effect === 'bite' ? '.sp-enemy-art' : '.sp-hero-art') ?? null);
    } else { flight.cancel(); setMessage(''); }
    commit(next);
  };
  const minutes = worldMinutes(game);
  const preDawn = stage === 'kin' || stage === 'opening';
  const specialPanel = ['paths', 'grove-reward', 'harvest', 'victory', 'recovery'].includes(stage);
  return <main className={`sp-app is-${stage}${flight.busy ? ' is-receipting' : ''}`} ref={host}>
    <PuzzleAtmosphere clock={{ day: preDawn ? Math.max(1, game.day - 1) : game.day, minutes: preDawn ? 1380 : minutes, night: preDawn, daylight: 840 }} aspen><Forest trail={stage !== 'opening'} /></PuzzleAtmosphere>
    <header className="sp-hud"><span>Seamless Progression</span><span className="sp-calendar">Day {game.day} · {preDawn ? 'Pre-dawn' : ['Morning', 'Afternoon', 'Evening'][game.period]}</span><span className="sp-round">Round {round}</span><span className="sp-resource"><Icon name="food" size={17} />{game.berries}</span><span className="sp-wood"><Icon name="lumber" size={17} />{game.wood}</span><span className="sp-health">♥ {game.hp}/{maxHp(game)}</span>
      <button type="button" className="sp-kin-token" aria-label="Inspect Hero" aria-haspopup="dialog" onClick={event => inspectHero(event.currentTarget)}><img src={HERO} alt="" />Lv. {game.heroLevel}</button>
      <div className="sp-restarts" role="group" aria-label="Restart">
        {(['turn', 'round', 'day', 'full'] as const).map(scope => <button type="button" key={scope} className="sp-restart" aria-label={`Restart ${scope}`}
          title={scope === 'full' ? 'Restart the entire run from Hero’s opening' : !session.checkpoints[scope] ? `Available when a new ${scope} begins` : `Restore the start of this ${scope}`}
          disabled={scope !== 'full' && !session.checkpoints[scope]} onClick={() => restart(scope)}>{scope[0].toUpperCase() + scope.slice(1)}</button>)}
      </div>
      <button type="button" className="vg-iconbtn sp-auto" data-auto-solve aria-label="Auto-solve" aria-keyshortcuts="Control" disabled={!legal.length || !!dragging}
        title="Auto: tap for the best next card, hold to keep playing. Or tap / hold Ctrl."
        onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); auto.press('pointer'); }}
        onPointerUp={() => auto.release('pointer')} onPointerCancel={() => auto.stop()} onLostPointerCapture={() => auto.release('pointer')}
        onClick={event => { if (event.detail === 0) { auto.press('keyboard'); auto.release('keyboard'); } }}><Icon name="chain" size={18} /></button>
    </header>
    <div className="sp-scene"><header className="vg-scene-title"><h1>{sceneTitle}</h1></header>
      {stage === 'activities' && game.selected === 'combat' && game.battle && <section className="sp-encounter" aria-label="Bramble Slime"><div className="sp-combat-hero"><button type="button" className="sp-hero-inspect" aria-label="Inspect Hero in combat" aria-haspopup="dialog" onClick={event => inspectHero(event.currentTarget)}><img className="sp-hero-art" src={HERO} alt="Hero" draggable={false} /></button><strong>Hero</strong><span>{game.hp}/{maxHp(game)} HP · {game.battle.guard} guard</span></div><img className="sp-enemy-art" src={SLIME} alt="Bramble Slime" draggable={false} /><strong>Bramble Slime</strong><meter min={0} max={game.battle.max} value={flight.traveling ? previousEnemyHp || game.battle.hp : game.battle.hp} aria-label="Enemy HP" /><span>{game.battle.hp}/{game.battle.max} HP</span></section>}
      {game.selected === 'aspen' && (stage === 'activities' || stage === 'harvest') && <>
        <div className="sp-tree-work"><Icon name="forest" size={24} /><span>{flight.traveling ? previousTreeHp : game.treeHp}/6 tree health</span><meter min={0} max={6} value={flight.traveling ? previousTreeHp : game.treeHp} aria-label="Tree health" /></div>
        <div className={`sp-aspen-target${stage === 'harvest' ? ' is-felled' : ''}`} aria-hidden="true"><AspenTree hp={flight.traveling ? previousTreeHp : game.treeHp} maxHp={6} index={game.round} selected disabled pickup={false} onSelect={() => {}} /></div>
      </>}
    </div>
    <section className="sp-board" aria-label="Golf solitaire tableau" ref={board}>
      {stage !== 'reward' && !specialPanel && <div className="sp-tableau" aria-label={scent ? 'Scent trail, 12 cards' : 'Seven-column tableau'}>{tableau.columns.map((cards, column) => <div className="sp-column" key={column}>
        {cards.map((card, row) => {
          const exposed = row === cards.length - 1;
          const playable = exposed && legal.includes(column);
          const dig = card.kind === 'dig';
          const leaf = card.kind === 'sap';
          return <button type="button" className={`vg-aspen-card sp-card${exposed ? ' is-exposed' : ' is-covered'}${playable ? ' is-legal vg-aspen-playable' : ''}${dig ? ' is-dig' : ''}${leaf ? ' is-leaf' : ''}`}
            key={card.id} style={{ '--row': row, visibility: dragging?.id === card.id ? 'hidden' : undefined } as CSSProperties}
            disabled={!playable || flight.busy} aria-hidden={!exposed} data-column={column} data-row={row}
            aria-label={`${dig ? 'Dig, ' : leaf ? 'Silver leaf, ' : card.memory ? `${MEMORY_NAMES[card.memory]} memory, ` : ''}rank ${label(card.rank)}, column ${column + 1}${playable ? ', playable' : ''}`}
            onClick={event => { if (event.detail === 0) play(column); }}
            onPointerDown={event => begin(event, { kind: 'seamless-card', id: card.id,
              width: event.currentTarget.offsetWidth, height: event.currentTarget.offsetHeight,
              ghost: <span className="vg-aspen-card sp-drag-card"><span className="vg-aspen-rank">{label(card.rank)}</span>{(dig || leaf) && <span className="sp-dig-label">{dig ? 'Dig' : 'Leaf'}</span>}{card.memory && <span className="sp-memory-mark" aria-hidden="true"><Icon name={card.memory === 'berries' ? 'berries' : card.memory === 'aspen' ? 'forest' : card.memory === 'dig' ? 'quarry' : card.memory === 'camp' ? 'bed' : card.memory === 'combat' ? 'chain' : 'leaf'} size={12} /></span>}</span> },
              (_, target) => { if (target.drop === 'seamless-foundation') play(column); }, () => play(column))}>
            <span className="vg-aspen-rank">{label(card.rank)}</span>{(dig || leaf) && <span className="sp-dig-label">{dig ? 'Dig' : 'Leaf'}</span>}{card.memory && <span className="sp-memory-mark" data-memory={card.memory} aria-hidden="true"><Icon name={card.memory === 'berries' ? 'berries' : card.memory === 'aspen' ? 'forest' : card.memory === 'dig' ? 'quarry' : card.memory === 'camp' ? 'bed' : card.memory === 'combat' ? 'chain' : 'leaf'} size={12} /></span>}
          </button>;
        })}
      </div>)}</div>}
      {stage === 'reward' && <section className="sp-discovery" aria-label="Berry Patch discovered"><span>DISCOVERED</span><h2>Berry Patch</h2><div className="sp-foundation"><FoundationFace kind="berries" rank={game.berryRank} /></div><p>A place to gather. Ready again each round.</p><button type="button" className="vg-btn sp-end" onClick={bank}>Begin next round</button></section>}
      {stage !== 'reward' && !specialPanel && <div className="sp-foundation-row">
        {activeKind && (activeKind === 'hero' ? <button type="button" className={`sp-foundation sp-kin-foundation${over?.drop === 'seamless-foundation' ? ' is-over' : ''}`} data-drop="seamless-foundation" aria-label={`Hero foundation, ${label(flight.traveling ? previousRank : rank)}`} aria-haspopup="dialog" onClick={event => inspectHero(event.currentTarget)}><FoundationFace kind="hero" rank={flight.traveling ? previousRank : rank} /><small>Lv. {game.heroLevel}</small></button> : <div className={`sp-foundation${dragging ? ' is-ready' : ''}${over?.drop === 'seamless-foundation' ? ' is-over' : ''}`} data-drop="seamless-foundation" aria-label={`${names[activeKind]} foundation, ${label(flight.traveling ? previousRank : rank)}`}><FoundationFace kind={activeKind} rank={flight.traveling ? previousRank : rank} /></div>)}
        {stage === 'opening' && game.scentFound && !flight.busy && <div className="sp-clue"><span>Next turn</span><div className="sp-foundation"><FoundationFace kind="scent" rank={1} /></div></div>}
        {stage === 'activities' && !game.selected && <div className="sp-roster" aria-label="Available foundations">{roster(game).map(id => <button className={`sp-choice${game.used.includes(id) ? '' : ' is-available'}`} type="button" key={id} disabled={game.used.includes(id)} aria-label={`Choose ${names[id]}${game.used.includes(id) ? ', used this round' : ''}`} onClick={() => { setMessage(''); commit(chooseFoundation(game, id)); }}><FoundationFace kind={id} rank={foundationRank(game, id)} /><small>{game.used.includes(id) ? 'Used this round' : 'Ready'}</small></button>)}</div>}
        <div className="sp-turn"><strong>{scent ? `${receipts} / 12` : `${receipts} ${receipts === 1 ? 'receipt' : 'receipts'}`}</strong>
          {scent || stage === 'grove-trail' ? null : stage === 'kin' ? <button type="button" className="vg-btn sp-end" disabled={flight.busy} onClick={bank}>Greet dawn</button> : stage === 'opening' ? <button type="button" className="vg-btn sp-end" disabled={!game.scentFound || flight.busy} onClick={bank}>End Hero’s turn</button> : game.selected ? <button type="button" className="vg-btn sp-end" disabled={flight.busy} title={game.selected === 'combat' ? 'Leave the encounter. Enemy wounds persist; unspent charge is lost.' : 'Keep this foundation’s rank and end its turn'} onClick={bank}>{game.selected === 'combat' ? 'Retreat' : `End ${names[game.selected]}’s turn`}</button> : roster(game).every(id => game.used.includes(id)) ? <button type="button" className="vg-btn sp-end" onClick={bank}>Begin next round</button> : null}
        </div>
      </div>}
      <ProgressionPanels game={game} stage={stage} busy={flight.busy} onAction={manual} onContinue={bank} face={(kind, value) => <FoundationFace kind={kind} rank={value} />} />
      <p className="sp-feedback" role="status">{flight.busy ? receiptLabel : message}</p>
      {saveFailed && <p className="sp-save-error" role="status">Progress could not be saved on this device.</p>}
    </section>
  </main>;
}
createRoot(document.getElementById('root')!).render(<CardJumboProvider><DragLayer><SeamlessProgression /></DragLayer></CardJumboProvider>);
