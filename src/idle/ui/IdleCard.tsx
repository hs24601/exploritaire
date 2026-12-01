// Cards for idle golf. Tableau cards reuse the village's material card faces
// (bark for wood, cream with a berry for food, slate for stone). Combat turns the
// faces into blade variants; hand cards add the utility and idea faces.
import type { CSSProperties, ReactNode } from 'react';
import { Icon, type IconName } from '../../village/ui/icons';
import { BUILDING_ICON } from '../../village/ui/buildingArt';
import { BUILDINGS, ELEMENT_NAME, handName, rankLabel, type Element, type HandCard, type ICard } from '../rules/idle';

export const EL_CLASS: Record<Element, string> = { wood: 'is-forest', food: 'is-berries', stone: 'is-quarry' };
export const EL_ICON: Record<Element, IconName> = { wood: 'lumber', food: 'food', stone: 'stone' };

export function IdleCard({ card, style, combat, className = '' }: { card: ICard; style?: CSSProperties; combat?: boolean; className?: string }) {
  if (card.hidden) return <div className={`vg-card is-back ${EL_CLASS[card.el]} ${className}`} style={style} aria-label="Face-down card" />;
  if (card.slime) {
    return (
      <div className={`vg-card il-slime-card ${className}`} style={style} aria-label="A slime">
        <SlimeBlob />
      </div>
    );
  }
  const label = rankLabel(card.rank);
  return (
    <div className={`vg-card ${EL_CLASS[card.el]}${combat ? ' il-combat' : ''} ${className}`}
      style={{ ...style, '--bark-x': `${(card.id * 37) % 100}%` } as CSSProperties}
      aria-label={`${label} of ${ELEMENT_NAME[card.el]}${combat ? ', a strike' : ''}`} data-rank={card.rank}>
      <span className="vg-card-rank">{label}</span>
      <Icon name={EL_ICON[card.el]} className="vg-card-glyph" size={28} />
      {combat && <BladeIcon className="il-blade" />}
    </div>
  );
}

export function SlimeBlob({ className = '' }: { className?: string }) {
  return (
    <svg className={`il-slime-blob ${className}`} viewBox="0 0 64 52" aria-hidden="true">
      <path d="M6 46c-4 0-5-5-1-8 3-12 10-30 27-30s24 18 27 30c4 3 3 8-1 8z" fill="#7ccf6a" stroke="#2f6b2b" strokeWidth="2.5" />
      <path d="M16 30c2-9 7-14 14-15" fill="none" stroke="#c8f3b8" strokeWidth="3" strokeLinecap="round" />
      <circle cx="24" cy="32" r="4" fill="#173a19" /><circle cx="40" cy="32" r="4" fill="#173a19" />
      <circle cx="25.5" cy="30.5" r="1.3" fill="#fff" /><circle cx="41.5" cy="30.5" r="1.3" fill="#fff" />
      <path d="M27 40q5 4 10 0" fill="none" stroke="#173a19" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function BladeIcon({ className, size = 24 }: { className?: string; size?: number }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14.5 3.5H20.5V9.5L9 21 3 15z" /><path d="M5 13l6 6" /><path d="M3.5 20.5l2-2" />
    </svg>
  );
}

const UTILITY: Record<Exclude<HandCard['kind'], 'number' | 'idea'>, { icon: ReactNode; tip: string }> = {
  wild: { icon: <span className="il-wild-star">★</span>, tip: 'Wild: drop on a foundation so it takes any card next.' },
  dig: { icon: <DigIcon />, tip: 'Dig: drop on a column to swap its front card with its back card.' },
  peek: { icon: <Icon name="sun" size={34} />, tip: 'Peek: tap to turn every face-down card face up.' },
  sundial: { icon: <Icon name="clock" size={34} />, tip: 'Sundial: tap so your next stock draw takes no time.' },
};

function DigIcon() {
  return (
    <svg width={34} height={34} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 4l6 6" /><path d="M17 7l-7.5 7.5" /><path d="M9.5 14.5c-2 0-5 1-5.5 5.5 4.5-.5 5.5-3.5 5.5-5.5z" />
    </svg>
  );
}

export function handTip(c: HandCard): string {
  if (c.kind === 'number') return `${handName(c)}: drag onto a foundation it fits, like a tableau card.`;
  if (c.kind === 'idea') {
    const d = BUILDINGS[c.building];
    return `${d.name} idea: drop on the idea slot, then receive ${needsText(d.needs)} on it. ${d.effect}`;
  }
  return UTILITY[c.kind].tip;
}

export const needsText = (needs: Partial<Record<Element, number>>) =>
  (Object.keys(needs) as Element[]).map(e => `${needs[e]} ${ELEMENT_NAME[e]}`).join(' and ');

export function HandFace({ card, style }: { card: HandCard; style?: CSSProperties }) {
  if (card.kind === 'number') return <IdleCard card={{ id: card.id, rank: card.rank, el: card.el }} style={style} />;
  if (card.kind === 'idea') {
    const d = BUILDINGS[card.building];
    return (
      <div className="vg-card il-hand-face is-idea" style={style} aria-label={`${d.name} idea`}>
        <span className="il-hand-kicker">Idea</span>
        <Icon name={BUILDING_ICON[card.building]} size={34} className="il-hand-icon" />
        <span className="il-hand-name">{d.name}</span>
      </div>
    );
  }
  const u = UTILITY[card.kind];
  return (
    <div className={`vg-card il-hand-face is-${card.kind}`} style={style} aria-label={handName(card)}>
      <span className="il-hand-icon">{u.icon}</span>
      <span className="il-hand-name">{handName(card)}</span>
    </div>
  );
}
