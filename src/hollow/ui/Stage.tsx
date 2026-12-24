// What the cards are about: seven places above the seven columns, or the foes standing across them.
import { useEffect, useRef, type CSSProperties } from 'react';
import { COLUMNS } from '../rules/table';
import { FOES, KIN, type FoeId, type KinId } from '../rules/data';
import { SEAM_DEPTH, TREE_HP } from '../rules/data';
import { foeIn, intentOf, type Delve, type Foe } from '../rules/delve';
import type { Game } from '../rules/game';
import { isRipe, type Town } from '../rules/town';
import { Art, GoodIcon, Icon, PlotArt, Pops, plotName, type Glyph, type Pop } from './bits';

const LANES = Array.from({ length: COLUMNS }, (_, i) => i);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export interface Spot { column: number; hops: number }

function Place({ game, column }: { game: Game; column: number }) {
  const { town, shift, delve } = game;
  if (delve) {
    const pot = delve.pots[column];
    return <span className={`hl-prop${pot.hp <= 0 ? ' is-done' : ''}`}><Art name={pot.hp > 0 ? 'pot' : 'shards'} className={`hl-pot is-${pot.hp}`} /></span>;
  }
  if (shift!.site === 'field') return <span className="hl-prop"><PlotArt plot={town.plots[column]} /></span>;
  if (shift!.site === 'grove') {
    const tree = town.trees[column];
    return <span className="hl-prop">{tree.hp > 0 ? <Art name="pine" className={`hl-tree is-${tree.hp}`} /> : <Art name="stump" className="hl-stump" />}</span>;
  }
  const seam = town.seams[column];
  return <span className="hl-prop">{seam.left > 0 ? <span className="hl-seam">{range(Math.ceil(seam.left / 2)).map(i => <Art key={i} name="boulder" className={`is-${i}`} />)}</span> : <Art name="rubble" className="hl-rubble" />}</span>;
}

/** The next job waiting at a place, and how much of it is left. */
function chip(game: Game, column: number): { icon: Glyph; n: number; label: string } | null {
  const { town, shift, delve } = game;
  if (delve) {
    const pot = delve.pots[column];
    return pot.hp > 0 ? { icon: 'dig', n: pot.hp, label: `${pot.hp} to dig` } : null;
  }
  if (shift!.site === 'grove') return town.trees[column].hp > 0 ? { icon: 'axe', n: town.trees[column].hp, label: `Tree, ${town.trees[column].hp} of ${TREE_HP} to fell` } : null;
  if (shift!.site === 'quarry') return town.seams[column].left > 0 ? { icon: 'pick', n: town.seams[column].left, label: `Seam, ${town.seams[column].left} of ${SEAM_DEPTH} left` } : null;
  return fieldChip(town, column);
}
function fieldChip(town: Town, column: number): { icon: Glyph; n: number; label: string } | null {
  const plot = town.plots[column], label = plotName(plot);
  if (isRipe(plot)) return { icon: 'basket', n: plot.left, label };
  if (plot.crop && !plot.wet) return { icon: 'drop', n: 1, label };
  return plot.rich < 2 ? { icon: 'dig', n: 2 - plot.rich, label } : null;
}

export function Kin({ id, spot, seat, of }: { id: KinId; spot?: Spot; seat: number; of: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const hops = spot?.hops ?? 0;
  useEffect(() => {
    if (!hops || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    ref.current?.firstElementChild?.animate([{ transform: 'none' }, { transform: 'translateY(-26%) rotate(-5deg)', offset: 0.45 }, { transform: 'scale(1.06, .94)', offset: 0.85 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
  }, [hops]);
  const at = spot?.column ?? (COLUMNS / (of + 1)) * (seat + 1) - 0.5;
  return <span ref={ref} className="hl-kin" style={{ '--at': at, zIndex: 6 + seat } as CSSProperties}><Art name={`${id}-stand`} className={`is-${id}`} alt={KIN[id].name} /></span>;
}

const FOE_ART: Record<FoeId, string> = { slime: 'slime', gloom: 'slime', thirst: 'slime', khadling: 'khadling', khadroot: 'khadroot', oldroot: 'oldroot' };
const INTENT: Record<string, { icon: Glyph; say: (n: number) => string }> = {
  strike: { icon: 'claw', say: n => `Strikes for ${n}` },
  slam: { icon: 'slam', say: n => `Slams for ${n} and churns its columns` },
  bind: { icon: 'root', say: n => `Roots ${n} column${n > 1 ? 's' : ''}` },
  drain: { icon: 'drain', say: n => `Drains ${n} stamina` },
};
function FoeView({ foe, at, pops }: { foe: Foe; at: number; pops: Pop[] }) {
  const def = FOES[foe.id], intent = intentOf(foe), says = INTENT[intent.verb];
  const mine = pops.filter(pop => pop.foe === at);
  const hit = [...mine].reverse().find(pop => pop.tone === 'hit' || pop.tone === 'break');
  return <div className={`hl-foe is-${foe.id}${foe.broken ? ' is-broken' : ''}${foe.hp <= 0 ? ' is-down' : ''}`} style={{ '--from': foe.lanes[0], '--span': foe.lanes.length } as CSSProperties}>
    <Art key={hit?.key} name={FOE_ART[foe.id]} className={`hl-foe-art${hit ? ' is-hit' : ''}`} alt={def.name} />
    {foe.hp > 0 && <div className="hl-foe-bar">
      <span className={`hl-intent is-${intent.verb}${!foe.broken && foe.fuse <= 2 ? ' is-near' : ''}`} title={foe.broken ? 'Broken: takes double, and loses its next move' : `${says.say(intent.n)} in ${foe.fuse} beats. A card is 1 beat, a draw is 3.`}>
        <Icon name={foe.broken ? 'star' : says.icon} />{!foe.broken && <b>{intent.n}</b>}<em aria-label={`${foe.fuse} beats`}>{foe.fuse}</em>
      </span>
      <span className="hl-foe-life">
        <span className="hl-bar is-foe" title={`${def.name}: ${foe.hp} of ${foe.max} HP`}><i style={{ width: `${100 * foe.hp / foe.max}%` }} /><b>{foe.hp}</b></span>
        <span className="hl-bar is-poise" title={foe.broken ? 'Broken' : `${foe.poise} more hits to break it`}><i style={{ width: `${foe.broken ? 0 : 100 * foe.poise / foe.maxPoise}%` }} /></span>
      </span>
    </div>}
    <Pops pops={mine.filter(pop => pop.column === undefined)} />
  </div>;
}

export function Stage({ game, crew, spots, pops, armed, onPlace }: { game: Game; crew: KinId[]; spots: Partial<Record<KinId, Spot>>; pops: Pop[]; armed: boolean; onPlace: (column: number) => void }) {
  const { shift, delve } = game;
  const fight = delve?.stage === 'fight';
  const working = !!shift || delve?.stage === 'cache';
  return <div className={`hl-stage is-${shift?.site ?? 'underroot'}`}>
    <div className="hl-lanes">
      {LANES.map(column => {
        const next = working ? chip(game, column) : null;
        const at = fight ? foeIn(delve as Delve, column) : -1;
        return <div key={column} className={`hl-lane${fight ? (at < 0 ? ' is-open' : ' is-foe') : ''}${armed ? ' is-target' : ''}`} style={{ '--at': column } as CSSProperties}
          data-drop="place" data-index={column} onClick={armed ? () => onPlace(column) : undefined}>
          {working && <Place game={game} column={column} />}
          {working && <span className={`hl-chip${next ? '' : ' is-done'}`} title={next?.label ?? 'Nothing left here'}>{next && <><Icon name={next.icon} />{next.n > 1 && next.n}</>}</span>}
          {delve?.stage === 'cache' && delve.pots[column].hp > 0 && <span className="hl-pot-good"><GoodIcon good={delve.pots[column].good} />{delve.pots[column].n}</span>}
          {fight && at < 0 && <span className="hl-chip is-guard" title="Open ground: cards here raise guard"><Icon name="shield" /></span>}
          <Pops pops={pops.filter(pop => pop.column === column)} />
        </div>;
      })}
      {fight && delve!.foes.map((foe, at) => <FoeView key={at} foe={foe} at={at} pops={pops} />)}
      {crew.map((id, seat) => <Kin key={id} id={id} spot={spots[id]} seat={seat} of={crew.length} />)}
    </div>
  </div>;
}
