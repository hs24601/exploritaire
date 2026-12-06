import { useEffect, useState, type PointerEvent as RPointerEvent } from 'react';
import { computeFanPositions, HAND_CARD_SCALE, HAND_HOVER_SCALE } from '../../components/handFan';
import { ACTOR_HOLO_ART } from '../../proto/art/actorCardArt';
import { ActorCardArt } from '../../proto/components/DetailsCardViewer';
import { TradingCard } from '../../proto/components/TradingCard';
import { useKinJumbo } from '../../village/ui/useKinJumbo';
import { useDrag } from '../../village/ui/drag';
import { BUILDINGS, CIR_CONSTELLATION_ART, KIN, canUseHand, firstTarget, type HandCard, type HandDrop, type IdleState } from '../rules/idle';
import { dropOf } from './IdleBoard';
import { HandFace, handTip } from './IdleCard';

const hw = 76 * HAND_CARD_SCALE;
const hh = hw * 88 / 63;
const size = { width: hw, height: hh };

export function IdleHand({ state, onHand, armed, onArm, onSummon, onPlayStellarCir }: { state: IdleState; onHand: (id: number, drop: HandDrop) => void; armed: boolean; onArm: () => void; onSummon: (tile: number) => void; onPlayStellarCir?: (id: number) => void }) {
  const inspectKin = useKinJumbo();
  const { begin, dragging, over } = useDrag();
  const [shake, setShake] = useState<string | null>(null);
  useEffect(() => {
    if (!shake) return;
    const timeout = setTimeout(() => setShake(null), 360);
    return () => clearTimeout(timeout);
  }, [shake]);
  const table = state.table;
  const liftedId = dragging && ['hand', 'stellar-cir', 'summon-cir'].includes(dragging.kind) ? dragging.id : null;
  const fanCards = state.hand.filter(card => card.id !== liftedId || over?.drop === 'hand-return');
  const spread = Math.min(hw * .82, 265 / Math.max(1, state.hand.length - 1));
  const positions = computeFanPositions(fanCards.length, spread * .85, spread);

  const tryHand = (c: HandCard, d: HandDrop | null) => {
    if (d && canUseHand(state, c.id, d)) onHand(c.id, d);
    else setShake(`hand-${c.id}`);
  };
  const tapHand = (c: HandCard) => {
    if (c.kind === 'number') return tryHand(c, firstTarget(state, c));
    if (c.kind === 'idea') return tryHand(c, { kind: 'idea-slot' });
    if (c.kind === 'peek' || c.kind === 'stock') return tryHand(c, { kind: 'use' });
    setShake(`hand-${c.id}`);
  };
  const pressHand = (c: Exclude<HandCard, { kind: 'hero' | 'cir' }>) => (e: RPointerEvent) => {
    begin(e, { kind: 'hand', id: c.id, ...size, anchor: 'top-left', ghost: <HandFace card={c} style={size} /> },
      (_p, t) => tryHand(c, dropOf(t)),
      () => tapHand(c));
  };

  return (
    <div className="il-hand" style={{ '--hand-hover-scale': HAND_HOVER_SCALE } as React.CSSProperties} aria-label="Your hand" data-drop="hand-return">
      {state.hand.map(card => {
        const { x, y, rotation } = positions[Math.max(0, fanCards.findIndex(c => c.id === card.id))] ?? { x: 0, y: 0, rotation: 0 };
        const lifted = dragging?.kind === 'hand' && dragging.id === card.id;
        const stellar = card.kind === 'cir' && onPlayStellarCir;
        const summonable = !stellar && card.kind === 'cir' && state.awakening?.tile === null;
        const elsewhere = card.kind === 'idea' && BUILDINGS[card.building].site !== table?.site;
        return (
          <div key={card.id} className="il-hand-position" style={{ ...size, visibility: card.id === liftedId ? 'hidden' : undefined, transform: `translate(${x - hw / 2}px, ${y}px) rotate(${rotation}deg)` }}>
            {card.kind === 'hero' || card.kind === 'cir' ? (
              <button type="button" className="il-kin-card" aria-label={stellar ? 'Play Cir' : summonable ? 'Play Cir onto the map' : `Inspect ${card.kind === 'cir' ? 'Cir' : 'Hero'} holocard`}
                aria-pressed={summonable ? armed : undefined} aria-haspopup={summonable || stellar ? undefined : 'dialog'}
                onPointerDown={stellar ? event => begin(event, { kind: 'stellar-cir', id: card.id, ...size,
                  ghost: <img className="il-cir-ghost" src={CIR_CONSTELLATION_ART} alt="" /> },
                  (_payload, target) => { if (target.drop === 'stellar-cir' || target.drop === 'tile' || target.drop === 'sapling') stellar(card.id); }, () => stellar(card.id))
                  : summonable ? event => begin(event, { kind: 'summon-cir', id: card.id, ...size, anchor: 'top-left', trackHover: false,
                  ghost: <img className="il-cir-ghost" src={KIN.cir.portrait} alt="" /> },
                  (_payload, target) => { if (target.drop === 'tile') onSummon(target.index); }) : undefined}
                onClick={event => stellar ? (event.detail === 0 && stellar(card.id)) : summonable ? onArm() : inspectKin(card.kind, event.currentTarget)}>
                <TradingCard id={`idle-${card.kind}`} title={card.kind === 'cir' ? 'Cir' : 'Hero'} hideBody interactive={false}
                  art={card.kind === 'cir' ? <img className="il-kin-card-art" src={stellar ? CIR_CONSTELLATION_ART : KIN.cir.portrait} alt="Cir" draggable={false} />
                    : <ActorCardArt sprite={ACTOR_HOLO_ART.hero} label="Hero" />} />
              </button>
            ) : <div className={`il-hand-card${shake === `hand-${card.id}` ? ' is-shake' : ''}${lifted ? ' is-lifted' : ''}${elsewhere ? ' is-elsewhere' : ''}`}
              style={size} onPointerDown={pressHand(card)} title={handTip(card)} data-tooltip-action data-receipt-source={`hand-${card.id}`}>
              <HandFace card={card} style={size} />
            </div>}
          </div>
        );
      })}
    </div>
  );
}
