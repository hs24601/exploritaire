// The golf table: the tableau, then the play row (stock, kin foundations, the idea
// slot and any slime), then the hand. Cards are dragged (or tapped) onto a
// foundation. No legal-move highlights (GAME.md): a wrong drop just shakes.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react';
import { useDrag } from '../../village/ui/drag';
import { Icon } from '../../village/ui/icons';
import { BUILDING_ICON } from '../../village/ui/buildingArt';
import {
  BUILDINGS, ELEMENTS, ELEMENT_NAME, KIN, SHIFT, TIME, canPlayPile, canUseHand, drawMinutes, firstTarget, ownerFights, ownerName,
  pileTop, type HandCard, type HandDrop, type IdleState, type Owner, type Target,
} from '../rules/idle';
import { EL_ICON, HandFace, IdleCard, SlimeBlob, handTip, needsText } from './IdleCard';

/** Playing cards are 63:88 (GAME.md). */
const RATIO = 88 / 63;
const FAN = 0.3;
const GAP = 12;
/** Kin name row over each foundation, and shift pips under it. */
const HEAD_H = 34;
const FOOT_H = 18;
const HAND_SCALE = 0.86;
const MAX_DEPTH = 4;
const ROW_GAP = 6;
const COL_PAD = 14;
/** Narrowest play-row column: a portrait, a five-letter name and the liked-element icon. */
const COL_MIN = 118;

interface Props {
  state: IdleState;
  onPlay: (pile: number, t: Target) => void;
  onDraw: (t: Target) => void;
  onHand: (id: number, drop: HandDrop) => void;
  onShelve: () => void;
}

function useBox(ref: React.RefObject<HTMLElement | null>) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return box;
}

function durationLabel(m: number) {
  if (m === 0) return 'no time';
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h}h ${r}m` : `${h}h`;
}

/** Drops on the board, read from data-drop / data-index. */
function dropOf(t: { drop: string; index: number }): HandDrop | null {
  switch (t.drop) {
    case 'foundation': return { kind: 'foundation', index: t.index };
    case 'idea': return { kind: 'idea' };
    case 'idea-slot': return { kind: 'idea-slot' };
    case 'pile': return { kind: 'pile', index: t.index };
    case 'board': return { kind: 'use' };
    default: return null;
  }
}
const asTarget = (d: HandDrop | null): Target | null => (d && (d.kind === 'foundation' || d.kind === 'idea') ? d : null);

export function IdleBoard({ state, onPlay, onDraw, onHand, onShelve }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const box = useBox(ref);
  const { begin, dragging, over } = useDrag();
  const [shake, setShake] = useState<string | null>(null);
  useEffect(() => {
    if (!shake) return;
    const t = setTimeout(() => setShake(null), 360);
    return () => clearTimeout(t);
  }, [shake]);

  const combat = !!state.combat;
  const cols = state.piles.length;
  const slots = 1 + state.foundations.length + 1 + (combat ? 1 : 0);
  // Card width: the widest row (tableau, play row or hand) and the three stacked rows must fit.
  // Play-row columns are a little wider than their card so the kin's name fits over it.
  const fitW = Math.min(
    (box.w - (cols - 1) * GAP - 8) / cols,
    (box.w - (slots - 1) * ROW_GAP - 8) / slots - COL_PAD,
    (box.w - 4 * GAP - 40) / (5 * HAND_SCALE),
  );
  const tall = RATIO * (1 + (MAX_DEPTH - 1) * FAN) + RATIO + RATIO * HAND_SCALE;
  const fitH = (box.h - HEAD_H - FOOT_H - 3 * 18 - 12) / tall;
  const w = Math.max(48, Math.min(124, Math.floor(Math.min(fitW, fitH))));
  const h = Math.round(w * RATIO);
  const size: CSSProperties = { width: w, height: h };
  const hw = Math.round(w * HAND_SCALE), hh = Math.round(hw * RATIO);
  const step = Math.max(h * FAN, 26);
  const colW = Math.max(w + COL_PAD, COL_MIN);

  const tryPile = (i: number, t: Target | null) => {
    if (t && canPlayPile(state, i, t)) onPlay(i, t);
    else setShake(`pile-${i}`);
  };
  const pressPile = (i: number) => (e: RPointerEvent) => {
    const card = pileTop(state.piles[i]);
    if (!card || card.hidden || card.slime) return;
    begin(e, { kind: 'card', id: i, width: w, height: h, anchor: 'top-left', ghost: <IdleCard card={card} style={size} combat={combat} /> },
      (_p, t) => tryPile(i, asTarget(dropOf(t))),
      () => tryPile(i, firstTarget(state, card)));
  };

  const pressStock = (e: RPointerEvent) => {
    if (state.stock.length === 0) return;
    const back = <div className={`vg-card is-back il-stock-back`} style={size} />;
    begin(e, { kind: 'stock', id: 'stock', width: w, height: h, anchor: 'top-left', ghost: back },
      (_p, t) => { const target = asTarget(dropOf(t)); if (target) onDraw(target); else setShake('stock'); },
      () => onDraw({ kind: 'foundation', index: 0 }));
  };

  const tryHand = (c: HandCard, d: HandDrop | null) => {
    if (d && canUseHand(state, c.id, d)) onHand(c.id, d);
    else setShake(`hand-${c.id}`);
  };
  const tapHand = (c: HandCard) => {
    if (c.kind === 'number') return tryHand(c, firstTarget(state, c));
    if (c.kind === 'idea') return tryHand(c, { kind: 'idea-slot' });
    if (c.kind === 'peek' || c.kind === 'sundial') return tryHand(c, { kind: 'use' });
    setShake(`hand-${c.id}`);
  };
  const pressHand = (c: HandCard) => (e: RPointerEvent) => {
    begin(e, { kind: 'hand', id: c.id, width: hw, height: hh, anchor: 'top-left', ghost: <HandFace card={c} style={{ width: hw, height: hh }} /> },
      (_p, t) => tryHand(c, dropOf(t)),
      () => tapHand(c));
  };

  const isOver = (drop: string, index = -1) => over?.drop === drop && (index < 0 || over.index === index);
  const lifted = (kind: string, id: string | number) => dragging?.kind === kind && dragging.id === id;
  const digging = dragging?.kind === 'hand' && state.hand.find(c => c.id === dragging.id)?.kind === 'dig';

  const pileView = (i: number) => {
    const pile = state.piles[i];
    return (
      <div key={i} className={`vg-pile il-pile${digging && isOver('pile', i) ? ' is-over' : ''}`} style={{ width: w, height: h + (MAX_DEPTH - 1) * step }}
        data-drop="pile" data-index={i}>
        {pile.length === 0 && <div className="vg-slot" style={size} />}
        {pile.map((c, k) => {
          const isTop = k === pile.length - 1;
          return (
            <div key={c.id} className={`vg-pile-card${isTop ? ' vg-pile-top' : ''}${isTop && shake === `pile-${i}` ? ' is-shake' : ''}${isTop && lifted('card', i) ? ' is-lifted' : ''}`}
              style={{ ...size, top: k * step }} onPointerDown={isTop ? pressPile(i) : undefined} data-receipt-source={isTop ? `pile-${i}` : undefined}
              title={isTop && !c.hidden ? 'Tap or drag onto a foundation one rank away' : undefined} data-tooltip-action={isTop || undefined}>
              <IdleCard card={c} style={size} combat={combat} />
            </div>
          );
        })}
      </div>
    );
  };

  const pop = (at: 'idea' | number) => state.pop && state.pop.at === at
    ? <span key={state.pop.id} className={`il-pop${state.pop.text.startsWith('−') ? ' is-strike' : ''}`}>{state.pop.text}</span> : null;

  const ownerTitle = (o: Owner) => o === 'hearth'
    ? `Hearth: fills in while fewer than two kin are awake. Pays plain yields${combat ? ` and strikes for ${ownerFights(o)}` : ''}. Every ${SHIFT} receipts it hands you a Sundial.`
    : `${KIN[o].name} (${KIN[o].night ? 'night owl' : 'works by day'}): ${ELEMENT_NAME[KIN[o].likes]} pays double here${combat ? `; strikes for ${ownerFights(o)}` : ''}. Every ${SHIFT} receipts: +2 ${ELEMENT_NAME[KIN[o].likes]} and ${KIN[o].giftText}.`;

  // Portrait and shift pips sit inside the foundation's card frame (GAME.md: foundation sizing).
  const foundationView = (i: number) => {
    const f = state.foundations[i];
    const o = f.owner;
    return (
      <div key={o} className="il-fcol" style={{ width: colW }}>
        <div className="il-fhead" style={{ height: HEAD_H }} title={ownerTitle(o)}>
          <span className="il-fname">{ownerName(o)}</span>
          {o !== 'hearth' && <Icon name={EL_ICON[KIN[o].likes]} size={18} className={`il-likes is-${KIN[o].likes}`} />}
        </div>
        <div className={`vg-foundation il-foundation${isOver('foundation', i) ? ' is-over' : ''}`} data-drop="foundation" data-index={i} style={size} title={ownerTitle(o)}>
          {f.top ? <IdleCard key={f.top.id} card={f.top} style={size} className="is-landed is-foundation" /> : <WildSlot style={size} />}
          <span className="il-fbadge" style={{ width: Math.round(w * 0.36), height: Math.round(w * 0.36) }} aria-hidden="true">
            {o === 'hearth' ? <Icon name="flame" size={Math.round(w * 0.22)} /> : <img src={KIN[o].portrait} alt="" draggable={false} />}
          </span>
          <span className="il-shift" role="meter" aria-label={`Shift ${f.shift} of ${SHIFT}`} aria-valuenow={f.shift} aria-valuemin={0} aria-valuemax={SHIFT}>
            {Array.from({ length: SHIFT }, (_, k) => <i key={k} className={k < f.shift ? 'is-filled' : undefined} />)}
          </span>
          {pop(i)}
        </div>
        <span style={{ height: FOOT_H }} />
      </div>
    );
  };

  const ideaView = () => {
    const slot = state.idea;
    if (!slot) {
      return (
        <div className="il-fcol" style={{ width: colW }}>
          <div className="il-fhead is-idea" style={{ height: HEAD_H }}><Icon name="appeal" size={20} /><span className="il-fname">Idea</span></div>
          <div className={`il-idea-empty${isOver('idea-slot') ? ' is-over' : ''}`} data-drop="idea-slot" style={size}
            title="Drop an idea card here. It becomes a foundation; fill it and the kin build it.">
            <Icon name="appeal" size={Math.round(w * 0.3)} />
          </div>
          <span style={{ height: FOOT_H }} />
        </div>
      );
    }
    const d = BUILDINGS[slot.building];
    return (
      <div className="il-fcol" style={{ width: colW }}>
        <div className="il-fhead is-idea" style={{ height: HEAD_H }} title={`${d.name}: ${d.effect} Kin build it for ${needsText(d.cost)}. Tap to return it to your hand.`}>
          <button type="button" className="il-idea-name" onClick={onShelve}>
            <Icon name={BUILDING_ICON[slot.building]} size={20} /><span className="il-fname">{d.name}</span>
          </button>
        </div>
        <div className={`vg-foundation il-foundation is-idea${isOver('idea') ? ' is-over' : ''}`} data-drop="idea" style={size}>
          {slot.top ? <IdleCard key={slot.top.id} card={slot.top} style={size} className="is-landed is-foundation" /> : <WildSlot style={size} />}
          {pop('idea')}
        </div>
        <span className="il-needs" style={{ height: FOOT_H }}>
          {ELEMENTS.filter(e => d.needs[e]).map(e => (
            <span key={e} className={`il-need is-${e}${(slot.got[e] ?? 0) >= d.needs[e]! ? ' is-met' : ''}`} title={`${ELEMENT_NAME[e]} receipts`}>
              <Icon name={EL_ICON[e]} size={16} />{slot.got[e] ?? 0}/{d.needs[e]}
            </span>
          ))}
        </span>
      </div>
    );
  };

  const slimeView = () => {
    const c = state.combat!;
    return (
      <div className="il-fcol is-threat" style={{ width: colW }}>
        <div className="il-fhead is-threat" style={{ height: HEAD_H }}><span className="il-fname">Slime</span></div>
        <div className="il-threat" style={size} title="A slime is attacking. Receipts on kin foundations strike it instead of paying. Each stock draw it eats 2 of your largest store.">
          <SlimeBlob className="is-attacking" />
        </div>
        <span className="il-hp" style={{ height: FOOT_H }} role="meter" aria-label={`Slime ${c.hp} of ${c.max} HP`}>
          <i style={{ width: `${(100 * c.hp) / c.max}%` }} /><b>{c.hp} HP</b>
        </span>
      </div>
    );
  };

  const drawCost = drawMinutes(state);
  const empty = state.stock.length === 0;
  return (
    <div className={`il-board${combat ? ' is-combat' : ''}`} ref={ref} data-drop="board">
      {box.w > 0 && (
        <>
          <div className="vg-tableau il-tableau" style={{ gap: GAP }}>{state.piles.map((_, i) => pileView(i))}</div>
          <div className="il-playrow" style={{ gap: ROW_GAP }}>
            <div className="il-fcol" style={{ width: colW }}>
              <div className="il-fhead" style={{ height: HEAD_H }}><Icon name="clock" size={18} /><span className="il-fname">{empty ? 'Redeal' : `Stock ${state.stock.length}`}</span></div>
              {empty
                ? <button type="button" className="il-redeal" style={size} onClick={() => onDraw({ kind: 'foundation', index: 0 })}
                    title={`The stock is spent: deal a fresh tableau (${durationLabel(TIME.redeal)})`}>
                    <span>New deal</span><span className="il-cost">{durationLabel(TIME.redeal)}</span>
                  </button>
                : <div className={`il-stock${shake === 'stock' ? ' is-shake' : ''}${lifted('stock', 'stock') ? ' is-lifted' : ''}`} style={size} onPointerDown={pressStock}
                    title={`Drag the stock onto a foundation to turn a card there (tap: onto the first). Takes ${durationLabel(drawCost)} and breaks the chain.`} data-tooltip-action>
                    <div className="vg-card is-back il-stock-back" style={size} />
                  </div>}
              <span className={`il-cost-line${drawCost === 0 ? ' is-free' : ''}`} style={{ height: FOOT_H }}>{empty ? '' : durationLabel(drawCost)}</span>
            </div>
            {state.foundations.map((_, i) => foundationView(i))}
            {ideaView()}
            {combat && slimeView()}
          </div>
          <div className="il-hand" style={{ minHeight: hh, gap: Math.round(GAP * 0.8) }} aria-label="Your hand">
            {state.hand.map(c => (
              <div key={c.id} className={`il-hand-card${shake === `hand-${c.id}` ? ' is-shake' : ''}${lifted('hand', c.id) ? ' is-lifted' : ''}`}
                style={{ width: hw, height: hh }} onPointerDown={pressHand(c)} title={handTip(c)} data-tooltip-action data-receipt-source={`hand-${c.id}`}>
                <HandFace card={c} style={{ width: hw, height: hh }} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function WildSlot({ style }: { style: CSSProperties }) {
  return <div className="il-wild-slot" style={style} title="Wild: any card lands here"><span>★</span><span>Any card</span></div>;
}
