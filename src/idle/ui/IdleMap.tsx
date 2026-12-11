import { useMemo, useRef, useState } from 'react';
import { MAP_TILES } from '../../village/rules/map';
import { newGame as newVillageGame } from '../../village/rules/game';
import { VillageMap, type MapViewChoice } from '../../village/ui/VillageMap';
import { dayLength } from '../../village/rules/village';
import { useDrag } from '../../village/ui/drag';
import { useStageLayout } from '../../village/ui/layout';
import { DAY_MINUTES, CIR_CONSTELLATION_ART, canSummonCir, type IdleState } from '../rules/idle';

const INITIAL_MAP = newVillageGame(20261124);
const ignore = () => {};

export function IdleMap({ state, view, minutes, armed, onSummon, onMove }: { state: IdleState; view: MapViewChoice; minutes: number; armed: boolean; onSummon: (tile: number) => void; onMove: (tile: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const layout = useStageLayout(ref);
  const { dragging } = useDrag();
  const [selected, setSelected] = useState<number | null>(null);
  const village = useMemo(() => {
    const plots = INITIAL_MAP.village.plots.slice();
    for (const building of state.buildings) plots[building.tile] = building.building;
    return { ...INITIAL_MAP.village, plots, resources: { lumber: state.res.wood, food: state.res.food, stone: state.res.stone } };
  }, [state.buildings, state.res]);
  const game = { ...INITIAL_MAP, village, day: state.day, minutes: minutes * dayLength(village) / DAY_MINUTES, parties: [] };
  const veiled = !!state.awakening && !state.awakening.cirPlayed && !state.awakening.cleared;
  const aiming = armed || dragging?.kind === 'summon-cir';
  const opening = state.awakening;
  const guide = opening?.cirPlayed && opening.tile !== null ? { tile: opening.tile, name: 'Cir', portrait: CIR_CONSTELLATION_ART, target: opening.journeyStage === 1 ? 31 : 29 } : undefined;
  const placementTiles = useMemo(() => aiming
    ? new Set(Array.from({ length: MAP_TILES }, (_, tile) => tile).filter(tile => canSummonCir(state, tile)))
    : undefined, [aiming, state]);
  const select = (tile: number) => {
    if (armed) onSummon(tile);
    else if (guide) onMove(tile);
    else if (!veiled) setSelected(previous => previous === tile ? null : tile);
  };

  return (
    <div className={`il-map-wrap il-map${veiled ? ' is-veiled' : ''}${aiming ? ' is-armed' : ''}`} ref={ref}>
      {layout && <VillageMap view={view} showWorksites={false} veiled={veiled} veiledPlacement={false} placementTiles={undefined} guide={guide} journey={null} game={game} layout={layout} mini={false}
        placing={null} aim={null} selected={selected} denPlacement={false} partyTile={null} selectedKin={null}
        onTile={select} onHover={ignore} onFeature={ignore} onWanderer={ignore} onParty={ignore} onKin={ignore} onGroup={ignore} onPartyDrop={ignore} onMini={ignore} />}
      <header className="vg-scene-title il-scene-title"><h1><em>Lost Glen</em></h1></header>
    </div>
  );
}
