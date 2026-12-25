import { TRADES, type Trade } from '../rules/data';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** A card's token goes over to the pile it adds to, once for each time the streak counts it. */
export function flyTokens(host: HTMLElement | null, mark: Element | null, was: Record<Trade, number>, now: Record<Trade, number>) {
  const trade = TRADES.find(t => now[t] > was[t]), to = trade && host?.querySelector(`.bt-got [data-trade="${trade}"] img`), art = mark?.querySelector('img');
  if (!host || !to || !art || calm()) return;
  const a = art.getBoundingClientRect(), b = to.getBoundingClientRect(), printed = Number(mark!.textContent) || 1, times = Math.min(4, Math.round((now[trade] - was[trade]) / printed));
  for (let i = 0; i < times; i++) {
    const coin = art.cloneNode() as HTMLElement, dx = b.left - a.left, dy = b.top - a.top;
    coin.className = 'bt-flying'; coin.removeAttribute('style');
    Object.assign(coin.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${b.width}px`, height: `${b.height}px` });
    host.append(coin);
    const lift = -46 - i * 16;
    coin.animate([{ transform: 'translate(0, 0) scale(1)' }, { transform: `translate(${dx * 0.35}px, ${dy * 0.35 + lift}px) scale(1.35)`, offset: 0.45 }, { transform: `translate(${dx}px, ${dy}px) scale(.9)` }], { duration: 430 + i * 70, delay: i * 45, easing: 'cubic-bezier(.4, 0, .5, 1)', fill: 'backwards' }).finished.finally(() => coin.remove());
  }
}
