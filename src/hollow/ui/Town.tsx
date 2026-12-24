// Hollow by day: one painted map where every place is a door into the table.
import { useEffect, useState, type CSSProperties, type PointerEvent } from 'react';
import { useDrag } from '../../village/ui/drag';
import { BUILDINGS, BUILDING_IDS, CROPS, CROP_IDS, GOODS, GOOD_NAMES, KIN, LOTS, PARTY, SITES, maxStamina, type BuildingId, type CropId, type KinId, type SiteId } from '../rules/data';
import { appeal, beds, buildBlocker, built, combos, isReady, siteOpen, sowBlocker, type Town } from '../rules/town';
import { build, rested, sleep, sow, type Game } from '../rules/game';
import { Art, CostRow, Face, GoodIcon, Icon, Pips, PlotArt, buildingArt, plotName } from './bits';
import { Sheet, type SheetId } from './Sheets';
import type { Act } from './Table';

type Pick = { kind: 'build'; id: BuildingId } | { kind: 'seed'; id: CropId } | null;
const at = (x: number, y: number) => ({ '--x': x, '--y': y }) as CSSProperties;
/** Where each lot sits: grid steps from the Haven tree, which stands on grid square (3, 1). */
const lotAt = (lot: number) => at(LOTS[lot].x - 3, LOTS[lot].y - 1);
/** Where kin loiter, in map units from the centre line: the path below the buildings. */
const STROLLS = [[-250, 566], [-140, 582], [-40, 562], [70, 580], [180, 564], [280, 584]];
const PLACES: Record<SiteId | 'cave', { name: string; art: string }> = {
  field: { name: 'The Field', art: '' }, grove: { name: 'The Grove', art: 'woods' }, quarry: { name: 'The Quarry', art: 'quarry' }, cave: { name: 'The Underroot', art: 'cave' },
};

/** Who would go if you didn't pick: whoever is at home there, then whoever is freshest. */
function usual(town: Town, id: SheetId): KinId[] {
  const fresh = [...town.kin].sort((a, b) => b.stamina - a.stamina);
  if (id === 'cave') return fresh.slice(0, PARTY[town.light]).map(k => k.id);
  if (id !== 'field' && id !== 'grove' && id !== 'quarry') return [];
  const free = fresh.filter(k => !k.worked);
  return (free.find(k => KIN[k.id].home === id) ?? free[0]) ? [(free.find(k => KIN[k.id].home === id) ?? free[0]).id] : [];
}
/** Facilities not built yet, plus homes, which can always be repeated. */
const hand = (town: Town) => BUILDING_IDS.filter(id => BUILDINGS[id].light <= town.light && (BUILDINGS[id].beds || !built(town, id)));

export function TownView({ game, act, live, tools }: { game: Game; act: Act; live: () => Game; tools: React.ReactNode }) {
  const { town } = game;
  const drag = useDrag();
  const [sheet, setSheet] = useState<SheetId | null>(null);
  const [crew, setCrew] = useState<KinId[]>([]);
  const [pick, setPick] = useState<Pick>(null);
  const close = () => { setSheet(null); setCrew([]); };
  const open = (id: SheetId, crew = usual(town, id)) => { setPick(null); setSheet(id); setCrew(crew); };

  // Sweeping a seed across the plots plants as it goes.
  const sweeping = drag.dragging?.kind === 'seed' ? drag.dragging.id as CropId : null;
  useEffect(() => { if (sweeping && drag.over?.drop === 'plot') act(g => sow(g, sweeping, drag.over!.index)); }, [sweeping, drag.over, act]);
  useEffect(() => {
    const down = (event: KeyboardEvent) => { if (event.key === 'Escape') { setPick(null); close(); } };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);
  useEffect(() => {
    // Put the seed or plan down once it can't be used any more.
    if (pick?.kind === 'seed' && sowBlocker(town, pick.id)) setPick(null);
    if (pick?.kind === 'build' && buildBlocker(town, pick.id)) setPick(null);
  }, [town, pick]);

  const dragPlan = (event: PointerEvent, id: BuildingId) => drag.begin(event, { kind: 'build', id, ghost: <Art name={buildingArt(id)} className="hl-plan-ghost" />, width: 96, height: 96 },
    (_, to) => { if (to.drop === 'lot') { act(g => build(g, id, to.index)); setPick(null); } }, () => setPick(old => (old?.kind === 'build' && old.id === id ? null : { kind: 'build', id })));
  const dragSeed = (event: PointerEvent, id: CropId) => drag.begin(event, { kind: 'seed', id, ghost: <GoodIcon good={id} />, width: 56, height: 56 },
    (_, to) => { if (to.drop === 'plot') act(g => sow(g, id, to.index)); }, () => setPick(old => (old?.kind === 'seed' && old.id === id ? null : { kind: 'seed', id })));
  const dragKin = (event: PointerEvent, id: KinId) => drag.begin(event, { kind: 'kin', id, ghost: <Art name={`${id}-stand`} className="hl-kin-ghost" />, width: 80, height: 110 },
    (_, to) => {
      if (to.drop !== 'site') return;
      const place = (['field', 'grove', 'quarry', 'cave'] as const)[to.index];
      if (place !== 'cave' && (!siteOpen(town, place) || !rested(town).some(k => k.id === id))) return;
      open(place, sheet === place && !crew.includes(id) ? [...crew, id] : [id]);
    });

  const buildHand = hand(town);
  const picked = pick?.kind === 'build' ? pick.id : null;
  const dusk = 1 - rested(town).length / town.kin.length;
  const done = !rested(town).length;
  const links = combos(town.lots);
  const site = (id: SiteId | 'cave', index: number) => {
    const shut = id !== 'cave' && !siteOpen(town, id);
    return <button key={id} type="button" className={`hl-site is-${id}${shut ? ' is-shut' : ''}${drag.over?.drop === 'site' && drag.over.index === index ? ' is-over' : ''}`} data-drop={shut ? undefined : 'site'} data-index={index} disabled={shut}
      onClick={() => open(id)}>{PLACES[id].art && <Art name={PLACES[id].art} />}<span className="hl-sign">{shut ? <><Icon name="moon" />Light {SITES[id as SiteId].light}</> : PLACES[id].name}</span></button>;
  };

  return <div className={`hl-town is-light-${town.light}${town.won ? ' is-won' : ''}`} style={{ '--dusk': dusk } as CSSProperties}>
    <div className="hl-map">
      <Art name="ridge" className="hl-ridge" />
      <span className="hl-glade" />
      {site('cave', 3)}
      {site('quarry', 2)}
      {site('grove', 1)}

      <div className="hl-lots">
        {links.map(link => <span key={link.name} className="hl-combo" style={at((LOTS[link.at[0]].x + LOTS[link.at[1]].x) / 2 - 3, (LOTS[link.at[0]].y + LOTS[link.at[1]].y) / 2 - 1)} title={`${link.name}: +${link.appeal} appeal`}>{link.name}</span>)}
        {LOTS.map((lot, i) => {
          if (lot.light > town.light) return null;
          const id = town.lots[i];
          if (id) return <button key={i} type="button" className="hl-building" style={lotAt(i)} title={BUILDINGS[id].name} aria-label={BUILDINGS[id].name} onClick={() => open(`lot-${i}`)}><Art name={buildingArt(id)} /></button>;
          return <button key={i} type="button" className={`hl-lot${picked ? ' is-wanted' : ''}${drag.over?.drop === 'lot' && drag.over.index === i ? ' is-over' : ''}`} style={lotAt(i)} data-drop="lot" data-index={i} aria-label={`Empty lot ${i + 1}`} tabIndex={picked ? 0 : -1}
            onClick={() => { if (picked) { act(g => build(g, picked, i)); setPick(null); } }} />;
        })}
        <button type="button" className={`hl-haven is-light-${town.light}${town.won ? ' is-won' : ''}`} onClick={() => open('tree')} aria-label={`The Haven tree, light ${town.light}`}><Art name="haven" /><span className="hl-sign"><Icon name="sun" />Light {town.light}</span></button>
      </div>

      <section className={`hl-site is-field${drag.over?.drop === 'site' && drag.over.index === 0 ? ' is-over' : ''}`} data-drop="site" data-index={0} aria-label="The Field">
        <div className="hl-plots">{town.plots.map((plot, i) => <button key={i} type="button" className="hl-plot" data-drop={sweeping || pick?.kind === 'seed' ? 'plot' : 'site'} data-index={sweeping || pick?.kind === 'seed' ? i : 0} aria-label={`Plot ${i + 1}: ${plotName(plot)}`} title={plotName(plot)}
          onClick={() => { if (pick?.kind === 'seed') act(g => sow(g, pick.id, i)); else open('field'); }}><PlotArt plot={plot} /></button>)}</div>
        <button type="button" className="hl-sign" onClick={() => open('field')}>{PLACES.field.name}</button>
        <div className="hl-seeds">{CROP_IDS.filter(id => CROPS[id].light <= town.light && (!CROPS[id].seeded || town.seeds > 0)).map(id =>
          <button key={id} type="button" className={`hl-seed${pick?.kind === 'seed' && pick.id === id ? ' is-picked' : ''}`} title={`${CROPS[id].name}: ${CROPS[id].nights} watered night${CROPS[id].nights > 1 ? 's' : ''}, gives ${CROPS[id].yield}`} aria-label={`Sow ${CROPS[id].name}`}
            onPointerDown={event => dragSeed(event, id)} onKeyDown={event => { if (event.key === 'Enter') setPick({ kind: 'seed', id }); }}><GoodIcon good={id} /><b>{CROPS[id].seeded ? town.seeds : <><Icon name="moon" />{CROPS[id].nights}</>}</b></button>)}</div>
      </section>

      <div className="hl-gate"><Art name="gate" />
        {town.guests.map((guest, i) => <button key={guest.id} type="button" className={`hl-guest${isReady(guest) ? ' is-ready' : ''}`} style={{ '--i': i } as CSSProperties} onClick={() => open(`guest-${guest.id}`)} aria-label={`${KIN[guest.id].name} at the gate`}>
          <Art name={`${guest.id}-stand`} /><Pips n={guest.hearts} of={KIN[guest.id].hearts} kind="heart" /></button>)}
      </div>
      {town.kin.map((kin, i) => <button key={kin.id} type="button" className={`hl-stroller${kin.worked ? ' is-worked' : ''}`} tabIndex={-1} aria-hidden="true" style={{ ...at(STROLLS[i][0], STROLLS[i][1]), '--i': i } as CSSProperties}
        onPointerDown={event => dragKin(event, kin.id)} onClick={() => open(`kin-${kin.id}`)}><Art name={`${kin.id}-stand`} /></button>)}
      <span className="hl-dark" />
      <span className="hl-dusk" />
      {town.rain && <span className="hl-rain" />}
    </div>

    <header className="hl-top">
      <h1>Hollow<small>Day {town.day}{town.rain ? ', rain' : ''}</small></h1>
      <ul className="hl-goods" aria-label="Stores">{GOODS.filter(good => game.town.goods[good] || !['pumpkin', 'starbloom', 'stone'].includes(good)).map(good =>
        <li key={good} title={GOOD_NAMES[good]}><GoodIcon good={good} /><b key={town.goods[good]}>{town.goods[good]}</b></li>)}
        <li className="is-appeal" title="Appeal draws guests and travellers"><Icon name="flower" /><b key={appeal(town)}>{appeal(town)}</b></li>
        <li title="Kin and beds"><Icon name="bed" /><b>{town.kin.length}/{beds(town)}</b></li></ul>
      <div className="hl-tools">{tools}</div>
    </header>

    <footer className="hl-shelf">
      <div className="hl-roster" aria-label="Kin">{town.kin.map(kin => <button key={kin.id} type="button" className={`hl-token${kin.worked ? ' is-worked' : ''}`} title={`${KIN[kin.id].name}. ${KIN[kin.id].trait}`}
        aria-label={`${KIN[kin.id].name}, ${kin.stamina} stamina${kin.worked ? ', done for the day' : ''}`} onPointerDown={event => dragKin(event, kin.id)} onKeyDown={event => { if (event.key === 'Enter') open(`kin-${kin.id}`); }} onClick={() => open(`kin-${kin.id}`)}>
        <Face id={kin.id} className={kin.hungry || kin.sore ? 'is-low' : ''} /><Pips n={kin.stamina} of={Math.min(6, maxStamina(kin.id, kin.xp))} kind="stamina" /></button>)}</div>
      <div className="hl-hand" style={{ '--n': buildHand.length } as CSSProperties} aria-label="Things to build">{buildHand.map(id => {
        const short = !!buildBlocker(town, id);
        return <button key={id} type="button" className={`hl-plan${short ? ' is-short' : ''}${picked === id ? ' is-picked' : ''}`} title={`${BUILDINGS[id].name}: ${BUILDINGS[id].text}`} aria-label={`Build ${BUILDINGS[id].name}`}
          onPointerDown={event => { if (!short) dragPlan(event, id); }} onKeyDown={event => { if (event.key === 'Enter' && !short) setPick({ kind: 'build', id }); }}>
          <Art name={buildingArt(id)} /><b>{BUILDINGS[id].name}</b><CostRow cost={BUILDINGS[id].cost} have={town.goods} /></button>;
      })}</div>
      <button type="button" className={`hl-button is-night${done ? ' is-main' : ''}`} onClick={() => act(sleep)}><Icon name="moon" />Sleep</button>
    </footer>
    {picked && <p className="hl-hint"><b>{BUILDINGS[picked].name}</b>{BUILDINGS[picked].text}{BUILDINGS[picked].appeal ? <span><Icon name="flower" />+{BUILDINGS[picked].appeal}</span> : null}</p>}
    {sheet && <Sheet id={sheet} game={game} act={act} live={live} crew={crew} setCrew={setCrew} close={close} />}
  </div>;
}
