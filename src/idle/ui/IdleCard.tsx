// Cards for idle golf. Tableau cards reuse the village's material card faces
// (bark for wood, cream with a berry for food, slate for stone). Combat turns the
// faces into blade variants; hand cards add the utility and idea faces.
import type { CSSProperties, ReactNode } from 'react';
import { Icon, type IconName } from '../../village/ui/icons';
import { BUILDING_ICON } from '../../village/ui/buildingArt';
import { BUILDINGS, SITES, handName, rankLabel, type HandCard, type ICard, type SiteId } from '../rules/idle';

export const SITE_CLASS: Record<SiteId, string> = { forest: 'is-forest', berries: 'is-berries', quarry: 'is-quarry', pond: 'il-pond' };
export const SITE_ICON: Record<SiteId, IconName> = { forest: 'forest', berries: 'berries', quarry: 'quarry', pond: 'well' };
export const RES_ICON = { wood: 'lumber', food: 'food', stone: 'stone' } as const satisfies Record<string, IconName>;

/** A fish, for pond cards (the village icon set has none). */
export function FishIcon({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12c3-4.5 8-6 12-3.5L20 6v12l-5-2.5C11 18 6 16.5 3 12z" /><circle cx="7.5" cy="11" r="0.9" fill="currentColor" />
    </svg>
  );
}

export function SiteGlyph({ site, className, size = 28 }: { site: SiteId; className?: string; size?: number }) {
  return site === 'pond' ? <FishIcon className={className} size={size} /> : <Icon name={site === 'forest' ? 'lumber' : site === 'berries' ? 'food' : 'stone'} className={className} size={size} />;
}

export function IdleCard({ card, style, combat, className = '', showGlyph = true }: { card: ICard; style?: CSSProperties; combat?: boolean; className?: string; showGlyph?: boolean }) {
  if (card.hidden) return <div className={`vg-card is-back ${SITE_CLASS[card.site]} ${className}`} style={style} aria-label="Face-down card" />;
  if (card.slime) {
    return (
      <div className={`vg-card il-slime-card ${className}`} style={style} aria-label="A slime">
        <SlimeBlob />
      </div>
    );
  }
  const label = rankLabel(card.rank);
  return (
    <div className={`vg-card ${SITE_CLASS[card.site]}${combat ? ' il-combat' : ''} ${className}`}
      style={{ ...style, '--bark-x': `${(card.id * 37) % 100}%` } as CSSProperties}
      aria-label={`${label}, ${SITES[card.site].name}${combat ? ', a strike' : ''}`} data-rank={card.rank}>
      <span className="vg-card-rank">{label}</span>
      {showGlyph && <SiteGlyph site={card.site} className="vg-card-glyph" />}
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

const UTILITY: Record<Exclude<HandCard['kind'], 'number' | 'idea' | 'hero' | 'cir'>, { icon: ReactNode; tip: string }> = {
  wild: { icon: <span className="il-wild-star">★</span>, tip: 'Wild: drop on a foundation so it takes any card next.' },
  dig: { icon: <DigIcon />, tip: 'Dig: drop on a column to swap its front card with its back card.' },
  peek: { icon: <Icon name="sun" size={30} />, tip: 'Peek: tap to turn every face-down card face up.' },
  stock: { icon: <Icon name="clock" size={30} />, tip: 'Second Wind: tap to add up to two Wilds to your hand.' },
};

function DigIcon() {
  return (
    <svg width={30} height={30} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 4l6 6" /><path d="M17 7l-7.5 7.5" /><path d="M9.5 14.5c-2 0-5 1-5.5 5.5 4.5-.5 5.5-3.5 5.5-5.5z" />
    </svg>
  );
}

export function handTip(c: Exclude<HandCard, { kind: 'hero' | 'cir' }>): string {
  if (c.kind === 'number') return `${handName(c)}: drag onto any site's foundation it fits, like a tableau card.`;
  if (c.kind === 'idea') {
    const d = BUILDINGS[c.building];
    return `${d.name} idea: play it on the idea slot at the ${SITES[d.site].name}, then receive ${d.needs} cards on it. The kin build it for ${Object.entries(d.cost).map(([r, n]) => `${n} ${r}`).join(' and ')}. ${d.effect}`;
  }
  return UTILITY[c.kind].tip;
}


export function HandFace({ card, style }: { card: Exclude<HandCard, { kind: 'hero' | 'cir' }>; style?: CSSProperties }) {
  if (card.kind === 'number') {
    return (
      <div className="vg-card il-hand-face is-number" style={style} aria-label={handName(card)}>
        <span className="vg-card-rank">{rankLabel(card.rank)}</span>
        <span className="il-hand-name">Spare</span>
      </div>
    );
  }
  if (card.kind === 'idea') {
    const d = BUILDINGS[card.building];
    return (
      <div className="vg-card il-hand-face is-idea" style={style} aria-label={`${d.name} idea`}>
        <span className="il-hand-kicker">Idea</span>
        <Icon name={BUILDING_ICON[card.building]} size={28} className="il-hand-icon" />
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
