import { useCardJumbo } from '../proto/components/CardJumbo';
import { TradingCard } from '../proto/components/TradingCard';
import { ActorCardArt } from '../proto/components/DetailsCardViewer';
import { ACTOR_HOLO_ART } from '../proto/art/actorCardArt';
import { bitePower, maxHp, MEMORY_NAMES, xpNeeded, type Game, type MemoryKind } from './game';

export function useKinDetails(game: Game) {
  const viewer = useCardJumbo();
  return { isOpen: !!viewer?.isOpen, open: (anchor: HTMLElement) => {
    anchor.focus({ preventScroll: true });
    viewer?.open({ title: 'Hero', content: <TradingCard id="seamless-hero" title="Hero" state="jumbo" className="sp-kin-jumbo" hideBody
      art={<ActorCardArt sprite={ACTOR_HOLO_ART.hero} label="Hero" />} badge={`Lv. ${game.heroLevel}`} badgeLabel={`Level ${game.heroLevel}`}
      belowCard={<section className="sp-kin-details" aria-label="Hero progression" tabIndex={0}>
        <div className="sp-kin-stats"><span>Level <strong>{game.heroLevel}</strong></span><span>Max HP <strong>{maxHp(game)}</strong></span><span>Bite power <strong>+{bitePower(game)}</strong></span></div>
        <label>Experience <progress max={xpNeeded(game.heroLevel)} value={game.heroXp} /> {game.heroXp}/{xpNeeded(game.heroLevel)}</label>
        <p>{game.hp}/{maxHp(game)} HP · Bite +{bitePower(game)}</p>
        <p>A kin foundation takes one turn before dawn each day. Receipt remembered activities to practice; greet dawn to gain that experience and the previous day’s direct bonus. Memory cards grant experience, never duplicate resources or discoveries.</p>
        <p>Each level adds 2 max HP. Levels 3, 5, 7 and onward add 1 Bite power. The next level costs {xpNeeded(game.heroLevel)} XP.</p>
        <p>Today’s kin turn: {game.kinUsedDay === game.day ? 'complete' : 'available before dawn'}. Pending practice: {game.kinPendingXp} XP. Night bonus: {game.nightBonus} XP.</p>
        <h3>Memories of yesterday</h3>
        <ul>{(Object.keys(MEMORY_NAMES) as MemoryKind[]).filter(kind => game.memories[kind] > 0).map(kind => <li key={kind}>{MEMORY_NAMES[kind]} ×{game.memories[kind]}</li>)}</ul>
        {!Object.values(game.memories).some(Boolean) && <p>No previous-day memories yet.</p>}
        <p>Practice receipts grant 1 XP; recalled activity cards grant 2 XP. The direct night bonus is capped at 6 XP per activity, plus 2 XP for a day with accomplishments.</p>
        {game.nightReport && <p>Last dawn: +{game.nightReport.xp} XP · {game.nightReport.levels} levels gained · {game.nightReport.receipts} practice receipts.</p>}
      </section>} /> });
  } };
}
