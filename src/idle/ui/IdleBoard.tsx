// The worksite table: the active site's tableau above the play row (the crew's
// foundations, the idea slot and any slime), in a compact panel beside the
// village. Cards are dragged (or tapped) onto a foundation. No legal-move highlights
// (GAME.md): a wrong drop just shakes.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react';
import { useDrag } from '../../village/ui/drag';
import { Icon } from '../../village/ui/icons';
import { BUILDING_ICON } from '../../village/ui/buildingArt';
import {
  BUILDINGS, KIN, SHIFT_GIFT, SITES, canPlayPile, canUseHand, firstTarget, ideaHere, pileTop, traitLevel, traitName,
  type HandDrop, type IdleState, type KinId, type Target,
} from '../rules/idle';
import { IdleCard, SlimeBlob } from './IdleCard';

/** Playing cards are 63:88 (GAME.md). */
const RATIO = 88 / 63;
const FAN = 0.3;
const HEAD_H = 26;
const MAX_DEPTH = 4;
const ROW_GAP = 6;
const BOARD_GAP = 14;
const COL_GAP = 4;
const MIN_STEP = 18;

interface Props {
  state: IdleState;
  ripple?: boolean;
  onPlay: (pile: number, t: Target) => void;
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

export function dropOf(t: { drop: string; index: number }): HandDrop | null {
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

export function IdleBoard({ state, ripple, onPlay, onShelve }: Props) {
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
  const showIdea = ideaHere(state) || state.hand.some(h => h.kind === 'idea' && canUseHand(state, h.id, { kind: 'idea-slot' }));
  const slots = (table?.foundations.length ?? 0) + (showIdea ? 1 : 0) + (combat ? 1 : 0);
  const gap = Math.min(8, box.w / 40);
  const colPadding = Math.min(10, box.w / 32);
  const fitW = Math.min(
    (box.w - (cols - 1) * gap) / cols,
    slots ? (box.w - (slots - 1) * ROW_GAP) / slots - colPadding : Infinity,
  );
  const stackSteps = MAX_DEPTH - 1;
  const cardSpace = box.h - HEAD_H - COL_GAP - BOARD_GAP - 8;
  const fitH = Math.min(
    cardSpace / (RATIO * (2 + stackSteps * FAN)),
    (cardSpace - stackSteps * MIN_STEP) / (2 * RATIO),
  );
  const w = Math.max(0, Math.min(112, Math.floor(Math.min(fitW, fitH))));
  const h = w * RATIO;
  const size: CSSProperties = { width: w, height: h };
  const step = Math.max(h * FAN, MIN_STEP);
  const colW = w + colPadding;

  const tryPile = (i: number, t: Target | null) => {
    if (t && canPlayPile(state, i, t)) onPlay(i, t);
    else setShake(`pile-${i}`);
  };
  const pressPile = (i: number) => (e: RPointerEvent) => {
    const card = table && pileTop(table.piles[i]);
    if (!card || card.hidden || card.slime) return;
    begin(e, { kind: 'card', id: i, width: w, height: h, anchor: 'top-left', ghost: <IdleCard showGlyph={!state.awakening} card={card} style={size} combat={combat} /> },
      (_p, t) => tryPile(i, asTarget(dropOf(t))),
      () => tryPile(i, firstTarget(state, card)));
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
              style={{ ...size, top: k * step, '--ripple-delay': `${Math.round((MAX_DEPTH - k + Math.abs(i - (cols - 1) / 2)) * 75)}ms` } as CSSProperties} onPointerDown={isTop ? pressPile(i) : undefined} data-receipt-source={isTop ? `pile-${i}` : undefined}
              title={isTop && !c.hidden ? 'Tap or drag onto a foundation one rank away' : undefined} data-tooltip-action={isTop || undefined}>
              <IdleCard showGlyph={!state.awakening} card={c} style={size} combat={combat} />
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
          {f.top ? <IdleCard showGlyph={!state.awakening} key={f.top.id} card={f.top} style={size} className="is-landed is-foundation" /> : <WildSlot style={size} />}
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
          {slot.top ? <IdleCard showGlyph={!state.awakening} key={slot.top.id} card={slot.top} style={size} className="is-landed is-foundation" /> : <WildSlot style={size} />}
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
        <div className="il-threat" style={size} title="A slime is attacking. The crew's receipts strike it instead of paying.">
          <SlimeBlob className="is-attacking" />
          <span className="il-hp" role="meter" aria-label={`Slime ${c.hp} of ${c.max} HP`}><i style={{ width: `${(100 * c.hp) / c.max}%` }} /><b>{c.hp}</b></span>
        </div>
      </div>
    );
  };

  return (
    <div className={`il-board${combat ? ' is-combat' : ''}${w < 42 ? ' is-compact' : ''}${ripple ? ' is-rippling' : ''}`}
      ref={ref} data-drop="board" style={{ gap: BOARD_GAP }}>
      {w > 0 && table && (
        <>
          <div className="vg-tableau il-tableau" style={{ gap }}>{table.piles.map((_, i) => pileView(i))}</div>
          {slots > 0 && <div className="il-playrow" style={{ gap: ROW_GAP }}>
            {table.foundations.map((_, i) => foundationView(i))}
            {showIdea && ideaView()}
            {combat && slimeView()}
          </div>}
        </>
      )}
    </div>
  );
}

function WildSlot({ style }: { style: CSSProperties }) {
  return <div className="il-wild-slot" style={style} title="Wild: any card lands here"><span>★</span></div>;
}

export const siteName = (s: IdleState) => (s.table ? SITES[s.table.site].name : '');
