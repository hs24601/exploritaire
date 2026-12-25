// What every page with a 3D view needs: something to build the scene and keep it alive, and words that stay over a place in it.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { readLevel, type Level } from './engine/quality';

interface Pinned { pin(pin: { el: HTMLElement; at: [x: number, z: number]; up: number }): () => void }
/** Words that stay over a place in the scene as the camera moves. */
export function Pin({ scene, x, z, up, children }: { scene: Pinned | null; x: number; z: number; up: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => (scene && ref.current ? scene.pin({ el: ref.current, at: [x, z], up }) : undefined), [scene, x, z, up]);
  return <div className="f3-pin" ref={ref}>{children}</div>;
}

interface Drawn { resize(wide: number, tall: number, covered: number): void; start(): void; hold(still: boolean): void; dispose(): void }
/** Builds the scene once its pictures are in, and again if the graphics chip is taken away. round belongs in the canvas's key. */
export function useScene<T extends Drawn>(host: RefObject<HTMLElement | null>, canvas: RefObject<HTMLCanvasElement | null>, make: (canvas: HTMLCanvasElement, level: Level, calm: boolean) => Promise<T>, handle: string) {
  const [scene, setScene] = useState<T | null>(null), [trouble, setTrouble] = useState(false);
  // Phones take the graphics chip away from a page in the background, or from one that asks too much. The scene is built again either way, lighter in the second case.
  const [round, setRound] = useState(0), level = useRef<Level>(readLevel()), build = useRef(make);
  build.current = make;
  useEffect(() => {
    let made: T | null = null, gone = false, watch: ResizeObserver | null = null;
    const drawing = canvas.current!;
    const again = () => { document.removeEventListener('visibilitychange', again); if (gone) return; if (document.hidden) document.addEventListener('visibilitychange', again); else { setScene(null); setRound(n => n + 1); } };
    const lost = (event: Event) => { event.preventDefault(); if (gone) return; if (!document.hidden) level.current = 'low'; made?.hold(true); again(); };
    drawing.addEventListener('webglcontextlost', lost);
    build.current(drawing, level.current, matchMedia('(prefers-reduced-motion: reduce)').matches).then(ready => {
      if (gone || !host.current) { ready.dispose(); return; }
      const view = host.current;
      made = ready;
      const fit = () => ready.resize(view.clientWidth, view.clientHeight, view.parentElement!.querySelector<HTMLElement>('.fw-tray')?.offsetHeight ?? 0);
      watch = new ResizeObserver(fit);
      watch.observe(view);
      fit();
      if (!(import.meta.env.DEV && new URLSearchParams(location.search).has('hold'))) made.start();
      if (import.meta.env.DEV) (window as unknown as Record<string, unknown>)[handle] = made;
      setScene(made);
    }).catch(error => { console.error(error); if (!gone) setTrouble(true); });
    return () => { gone = true; document.removeEventListener('visibilitychange', again); drawing.removeEventListener('webglcontextlost', lost); watch?.disconnect(); made?.dispose(); };
  }, [round]);
  return { scene, trouble, round };
}
