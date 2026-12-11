// Receipt flights (GAME.md standing rule): every accepted receipt flies the source card to the
// receiving foundation, the same way for tap, drag, Ctrl and the Auto button. The flight is a
// clone laid over the page; the rules resolve at once and a following receipt may cut it short.
// Reduced motion skips it. Stock draws and rejected moves never fly.
let current: Animation | null = null;

export function cancelFlight() { current?.cancel(); }

/** Call before the state changes, while the source card is still on the table. */
export function flyReceipt(sourceSelector: string, targetSelector: string) {
  current?.cancel();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const source = document.querySelector<HTMLElement>(sourceSelector);
  const target = document.querySelector(targetSelector);
  const face = source?.querySelector<HTMLElement>('.vg-card') ?? source;
  if (!face || !target) return;
  // A drag drops from its ghost, not from the card's home.
  const ghost = document.querySelector('.vg-ghost.is-corner-anchored');
  const start = (ghost ?? face).getBoundingClientRect();
  const end = target.getBoundingClientRect();
  if (!start.width || !start.height || !end.width || !end.height) return;
  const clone = face.cloneNode(true) as HTMLElement;
  clone.setAttribute('aria-hidden', 'true');
  clone.inert = true;
  clone.classList.add('il-flight');
  Object.assign(clone.style, { left: `${start.left}px`, top: `${start.top}px`, width: `${start.width}px`, height: `${start.height}px` });
  document.body.append(clone);
  const x = end.left + (end.width - start.width) / 2 - start.left;
  const y = end.top + (end.height - start.height) / 2 - start.top;
  const scale = Math.min(end.width / start.width, end.height / start.height);
  const animation = clone.animate([
    { transform: 'translate(0, 0) scale(1)' },
    { transform: `translate(${x * .55}px, ${y * .55 - 20}px) scale(${1 + (scale - 1) * .55})`, offset: .55 },
    { transform: `translate(${x}px, ${y}px) scale(${scale})` },
  ], { duration: 180, easing: 'cubic-bezier(.22, .65, .4, 1)' });
  current = animation;
  const clean = () => { clone.remove(); if (current === animation) current = null; };
  animation.onfinish = clean;
  animation.oncancel = clean;
}

export const targetSelector = (t: { kind: 'foundation'; index: number } | { kind: 'idea' }) =>
  t.kind === 'idea' ? '[data-drop="idea"]' : `[data-drop="foundation"][data-index="${t.index}"]`;
