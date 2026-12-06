import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

/** Presentation only: callers commit game state exactly once through their usual play path. */
export function useReceiptFlight(host: RefObject<HTMLElement | null>) {
  const [busy, setBusy] = useState(false);
  const [traveling, setTraveling] = useState(false);
  const active = useRef<{ animation: Animation | null; clone: HTMLElement | null } | null>(null);
  const busyRef = useRef(false);
  const cancel = useCallback(() => {
    const previous = active.current;
    active.current = null;
    previous?.animation?.cancel();
    previous?.clone?.remove();
    busyRef.current = false;
    setBusy(false);
    setTraveling(false);
  }, []);
  const fly = useCallback((source: HTMLElement | null, target: HTMLElement | null, from?: HTMLElement | null) => {
    cancel();
    const root = host.current;
    if (!source || !target || !root) return;
    const start = (from ?? source).getBoundingClientRect();
    const end = target.getBoundingClientRect();
    if (!start.width || !start.height || !end.width || !end.height) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const flight = { animation: null as Animation | null, clone: null as HTMLElement | null };
    active.current = flight;
    busyRef.current = true;
    setBusy(true);
    setTraveling(!reduced);
    const finish = () => {
      if (active.current !== flight) return;
      setTraveling(false);
      flight.clone?.remove();
      active.current = null;
      busyRef.current = false;
      setBusy(false);
    };
    const land = () => {
      if (active.current !== flight) return;
      setTraveling(false);
      flight.clone?.remove();
      flight.clone = null;
      if (!target.isConnected) { finish(); return; }
      flight.animation = target.animate(reduced ? [
        { opacity: .65, boxShadow: '0 0 0 2px #ffdf9d' }, { opacity: 1, boxShadow: '0 0 0 0 #ffdf9d00' },
      ] : [
        { transform: 'scale(1)', boxShadow: '0 0 0 2px #ffe3a3, 0 0 20px #ffdc8b99' },
        { transform: 'scale(1.07)', offset: .3 },
        { transform: 'scale(1)', boxShadow: '0 0 0 7px #ffdf9d00, 0 0 0 #ffdc8b00' },
      ], { duration: reduced ? 120 : 140, easing: 'ease-out' });
      flight.animation.finished.then(finish, finish);
    };
    if (reduced) { land(); return; }
    const clone = ((from?.firstElementChild as HTMLElement | null) ?? source).cloneNode(true) as HTMLElement;
    clone.removeAttribute('id');
    clone.removeAttribute('style');
    clone.removeAttribute('disabled');
    clone.classList.remove('sp-card', 'is-covered', 'is-legal', 'vg-aspen-playable');
    clone.classList.add('receipt-flight');
    clone.setAttribute('aria-hidden', 'true');
    clone.inert = true;
    Object.assign(clone.style, { position: 'fixed', zIndex: '1000', pointerEvents: 'none', margin: '0',
      left: `${start.left}px`, top: `${start.top}px`, width: `${start.width}px`, height: `${start.height}px`,
      visibility: 'visible', opacity: '1', transform: 'none' });
    root.append(clone);
    flight.clone = clone;
    const x = end.left + (end.width - start.width) / 2 - start.left;
    const y = end.top + (end.height - start.height) / 2 - start.top;
    const scale = Math.min(end.width / start.width, end.height / start.height);
    flight.animation = clone.animate([
      { transform: 'translate(0, 0) scale(1)' },
      { transform: `translate(${x * .55}px, ${y * .55 - 18}px) scale(${1 + (scale - 1) * .55})`, offset: .55 },
      { transform: `translate(${x}px, ${y}px) scale(${scale})` },
    ], { duration: 180, easing: 'cubic-bezier(.22,.65,.4,1)', fill: 'forwards' });
    flight.animation.finished.then(land, finish);
  }, [host, cancel]);
  useEffect(() => {
    window.addEventListener('resize', cancel);
    window.addEventListener('blur', cancel);
    const hidden = () => { if (document.hidden) cancel(); };
    document.addEventListener('visibilitychange', hidden);
    return () => { cancel(); window.removeEventListener('resize', cancel); window.removeEventListener('blur', cancel); document.removeEventListener('visibilitychange', hidden); };
  }, [cancel]);
  return { fly, cancel, busy, traveling, busyRef };
}
