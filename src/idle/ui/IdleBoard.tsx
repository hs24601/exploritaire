// The worksite table: the active site's tableau, then the play row (stock, the crew's
// foundations, the idea slot and any slime), then the hand. A compact panel beside the
// village. Cards are dragged (or tapped) onto a foundation. No legal-move highlights
// (GAME.md): a wrong drop just shakes.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react';
import { useDrag } from '../../village/ui/drag';
import { Icon } from '../../village/ui/icons';
import { BUILDING_ICON } from '../../village/ui/buildingArt';
import {
  BUILDINGS, KIN, SHIFT_GIFT, SITES, canPlayPile, canUseHand, firstTarget, ideaHere, pileTop, traitLevel, traitName,
  type HandCard, type HandDrop, type IdleState, type KinId, type Target,
} from '../rules/idle';
import { HandFace, IdleCard, SITE_CLASS, SlimeBlob, handTip } from './IdleCard';

/** Playing cards are 63:88 (GAME.md). */
const RATIO = 88 / 63;
const FAN = 0.3;
const GAP = 8;
const HEAD_H = 26;
const FOOT_H = 18;
const HAND_SCALE = 0.86;
/** Hand cards keep their names readable at 16px. */
const HAND_MIN_W = 66;
const MAX_DEPTH = 4;
const ROW_GAP = 6;
const COL_PAD = 10;
const COL_MIN = 76;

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

  const table = state.table;
  const combat = !!state.combat;
  const cols = table?.piles.length ?? 7;
  const showIdea = !!table && (ideaHere(state) || (!state.idea && state.hand.some(h => h.kind === 'idea' && BUILDINGS[h.building].site === table.site)));
  const slots = 1 + (table?.foundations.length ?? 1) + (showIdea ? 1 : 0) + (combat ? 1 : 0);
  const fitW = Math.min(
    (box.w - (cols - 1) * GAP - 4) / cols,
    (box.w - (slots - 1) * ROW_GAP - 4) / slots - COL_PAD,
  );
  const tall = RATIO * (1 + (MAX_DEPTH - 1) * FAN) + RATIO + RATIO * HAND_SCALE;
  const fitH = (box.h - HEAD_H - FOOT_H - 2 * 12 - 16) / tall;
  const w = Math.max(44, Math.min(112, Math.floor(Math.min(fitW, fitH))));
  const h = Math.round(w * RATIO);
  const size: CSSProperties = { width: w, height: h };
  const hw = Math.max(HAND_MIN_W, Math.round(w * HAND_SCALE)), hh = Math.round(hw * RATIO);
  const step = Math.max(h * FAN, 24);
  const colW = Math.max(w + COL_PAD, COL_MIN);

  const tryPile = (i: number, t: Target | null) => {
    if (t && canPlayPile(state, i, t)) onPlay(i, t);
    else setShake(`pile-${i}`);
  };
  const pressPile = (i: number) => (e: RPointerEvent) => {
    const card = table && pileTop(table.piles[i]);
    if (!card || card.hidden || card.slime) return;
    begin(e, { kind: 'card', id: i, width: w, height: h, anchor: 'top-left', ghost: <IdleCard card={card} style={size} combat={combat} /> },
      (_p, t) => tryPile(i, asTarget(dropOf(t))),
      () => tryPile(i, firstTarget(state, card)));
  };
  const pressStock = (e: RPointerEvent) => {
    if (!table?.stock.length) return;
    begin(e, { kind: 'stock', id: 'stock', width: w, height: h, anchor: 'top-left', ghost: <div className={`vg-card is-back ${SITE_CLASS[table.site]}`} style={size} /> },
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
    if (c.kind === 'peek' || c.kind === 'stock') return tryHand(c, { kind: 'use' });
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
  const pop = (at: 'idea' | number) => state.pop && state.pop.at === at
    ? <span key={state.pop.id} className={`il-pop${state.pop.text.startsWith('−') ? ' is-strike' : ''}`}>{state.pop.text}</span> : null;

  const kinTitle = (k: KinId) => {
    const site = table!.site;
    const level = traitLevel(state.skills, k, site);
    return `${KIN[k].name}${level ? `, ${traitName(site, level)}` : ''}: ${KIN[k].likes.includes(site) ? 'likes this work (+1 per receipt)' : 'pays 1 per receipt'}${combat ? `; strikes for ${KIN[k].fights}` : ''}. Every ${SHIFT_GIFT} receipts: ${KIN[k].giftText}.`;
  };

  const pileView = (i: number) => {
    const pile = table!.piles[i];
    return (
      <div key={i} className={`vg-pile il-pile${digging && isOver('pile', i) ? ' is-over' : ''}`} style={{ width: w, height: h + (MAX_DEPTH - 1) * step }} data-drop="pile" data-index={i}>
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

  const foundationView = (i: number) => {
    const f = table!.foundations[i];
    const level = traitLevel(state.skills, f.kin, table!.site);
    return (
      <div key={f.kin} className="il-fcol" style={{ width: colW }}>
        <div className="il-fhead" style={{ height: HEAD_H }} title={kinTitle(f.kin)}>
          <span className="il-fname">{KIN[f.kin].name}</span>
        </div>
        <div className={`vg-foundation il-foundation${isOver('foundation', i) ? ' is-over' : ''}`} data-drop="foundation" data-index={i} style={size} title={kinTitle(f.kin)}>
          {f.top ? <IdleCard key={f.top.id} card={f.top} style={size} className="is-landed is-foundation" /> : <WildSlot style={size} />}
          {level > 0 && <span className="il-trait" aria-label={traitName(table!.site, level)}>{'★'.repeat(level)}</span>}
          <span className="il-fbadge" style={{ width: Math.round(w * 0.38), height: Math.round(w * 0.38) }} aria-hidden="true">
            <img src={KIN[f.kin].portrait} alt="" draggable={false} />
          </span>
          <span className="il-shift" role="meter" aria-label={`Stride ${f.shift} of ${SHIFT_GIFT}`} aria-valuenow={f.shift} aria-valuemin={0} aria-valuemax={SHIFT_GIFT}>
            {Array.from({ length: SHIFT_GIFT }, (_, k) => <i key={k} className={k < f.shift ? 'is-filled' : undefined} />)}
          </span>
          {pop(i)}
        </div>
      </div>
    );
  };

  const ideaView = () => {
    const slot = ideaHere(state) ? state.idea : null;
    if (!slot) {
      return (
        <div className="il-fcol" style={{ width: colW }}>
          <div className="il-fhead is-idea" style={{ height: HEAD_H }}><span className="il-fname">Idea</span></div>
          <div className={`il-idea-empty${isOver('idea-slot') ? ' is-over' : ''}`} data-drop="idea-slot" style={size}
            title="Play an idea for this site here. It becomes a foundation; fill it and the kin build it.">
            <Icon name="appeal" size={Math.round(w * 0.32)} />
          </div>
        </div>
      );
    }
    const d = BUILDINGS[slot.building];
    return (
      <div className="il-fcol" style={{ width: colW }}>
        <div className="il-fhead is-idea" style={{ height: HEAD_H }} title={`${d.name}: ${d.effect} Tap to return it to your hand.`}>
          <button type="button" className="il-idea-name" onClick={onShelve}><Icon name={BUILDING_ICON[slot.building]} size={18} /><span className="il-fname">{d.name}</span></button>
        </div>
        <div className={`vg-foundation il-foundation is-idea${isOver('idea') ? ' is-over' : ''}`} data-drop="idea" style={size} title={`${d.name}: ${slot.got} of ${d.needs} cards`}>
          {slot.top ? <IdleCard key={slot.top.id} card={slot.top} style={size} className="is-landed is-foundation" /> : <WildSlot style={size} />}
          <span className="il-idea-count">{slot.got}/{d.needs}</span>
          {pop('idea')}
        </div>
      </div>
    );
  };

  const slimeView = () => {
    const c = state.combat!;
    return (
      <div className="il-fcol is-threat" style={{ width: colW }}>
        <div className="il-fhead is-threat" style={{ height: HEAD_H }}><span className="il-fname">Slime</span></div>
        <div className="il-threat" style={size} title="A slime is attacking. The crew's receipts strike it instead of paying. Each draw it eats 2 of your largest store.">
          <SlimeBlob className="is-attacking" />
          <span className="il-hp" role="meter" aria-label={`Slime ${c.hp} of ${c.max} HP`}><i style={{ width: `${(100 * c.hp) / c.max}%` }} /><b>{c.hp}</b></span>
        </div>
      </div>
    );
  };

  return (
    <div className={`il-board${combat ? ' is-combat' : ''}`} ref={ref} data-drop="board">
      {box.w > 0 && table && (
        <>
          <div className="vg-tableau il-tableau" style={{ gap: GAP }}>{table.piles.map((_, i) => pileView(i))}</div>
          <div className="il-playrow" style={{ gap: ROW_GAP }}>
            <div className="il-fcol" style={{ width: colW }}>
              <div className="il-fhead" style={{ height: HEAD_H }}><span className="il-fname">Stock</span></div>
              {table.stock.length
                ? <div className={`il-stock${shake === 'stock' ? ' is-shake' : ''}${lifted('stock', 'stock') ? ' is-lifted' : ''}`} style={size} onPointerDown={pressStock}
                    title={`Drag the stock onto a foundation to turn a card there (tap: onto the first). Spends the crew's daylight and breaks the chain.`} data-tooltip-action>
                    <div className={`vg-card is-back ${SITE_CLASS[table.site]}`} style={size} />
                    <span className="il-stock-n">{table.stock.length}</span>
                  </div>
                : <div className="vg-slot il-stock-empty" style={size} title="The stock is spent" />}
            </div>
            {table.foundations.map((_, i) => foundationView(i))}
            {showIdea && ideaView()}
            {combat && slimeView()}
          </div>
          <div className="il-hand" style={{ minHeight: hh, gap: GAP }} aria-label="Your hand">
            {state.hand.map(c => (
              <div key={c.id} className={`il-hand-card${shake === `hand-${c.id}` ? ' is-shake' : ''}${lifted('hand', c.id) ? ' is-lifted' : ''}${c.kind === 'idea' && BUILDINGS[c.building].site !== table.site ? ' is-elsewhere' : ''}`}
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
  return <div className="il-wild-slot" style={style} title="Wild: any card lands here"><span>★</span></div>;
}

export const siteName = (s: IdleState) => (s.table ? SITES[s.table.site].name : '');
