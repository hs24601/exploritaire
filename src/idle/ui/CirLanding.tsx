import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createCombatCameraControls } from '../../proto/combatCameraControls';
import { createFireballEffect } from '../../book/fireballEffect';
import { fireballFlight, fireballPowerProfile } from '../../book/fireballPower';
import { meteorCastFrame } from '../../book/meteorCast';
import { KIN } from '../rules/idle';

const FLIGHT = 1.15;
const PROFILE = fireballPowerProfile(0);
const STARS = [[-3, 2], [-2, 3.5], [-.65, 2.8], [.25, 4.3], [1.4, 3.1], [2.7, 3.8], [3.5, 2.25], [1, 1.3]];

export function CirLanding({ field, onImpact, onDone }: {
  field: React.RefObject<HTMLDivElement | null>;
  onImpact: () => void;
  onDone: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const meteor = useRef<HTMLImageElement>(null);
  const stars = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const layer = canvas.current!;
    const sprite = meteor.current!;
    const constellation = stars.current!;
    let renderer: THREE.WebGLRenderer | undefined;
    let effect: ReturnType<typeof createFireballEffect> | undefined;
    const camera = new THREE.PerspectiveCamera(36, 1, .1, 120);
    const controls = createCombatCameraControls(camera);
    const scene = new THREE.Scene();
    const space = new THREE.Group();
    scene.add(space);
    const points = STARS.map(([x, y]) => new THREE.Vector3(x, y, -5));
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const starInk = new THREE.PointsMaterial({ color: '#d9ceee', size: .12, transparent: true });
    const lineInk = new THREE.LineBasicMaterial({ color: '#8d82ae', transparent: true });
    space.add(new THREE.Points(geometry, starInk), new THREE.LineLoop(geometry, lineInk));
    if (!reduced) {
      try {
        renderer = new THREE.WebGLRenderer({ canvas: layer, alpha: true, antialias: true });
        renderer.setClearColor(0x000000, 0);
        effect = createFireballEffect(`${import.meta.env.BASE_URL}assets/runtime/spells/fireball/shader-v1/`);
      } catch { /* The DOM flight remains available without WebGL. */ }
    }
    const start = performance.now();
    controls.update(4, start, true);
    controls.frame({ id: 'cir-stars', name: 'Cir sky reveal', position: [0, 2, 10], target: [0, 2.8, -5], durationMs: 1200 }, start);
    let raf = 0, impacted = false, launched = false, returning = false, last = start, width = 0, height = 0;
    const tick = (now: number) => {
      const board = field.current;
      if (!board) { raf = requestAnimationFrame(tick); return; }
      const bounds = board.getBoundingClientRect(), age = (now - start) / 1000;
      const target = board.querySelector('.il-foundation')?.getBoundingClientRect() ?? bounds;
      const frame = meteorCastFrame(age, FLIGHT, reduced);
      const land = { x: target.x + target.width / 2, y: target.y + target.height / 2 };
      const origin = { x: bounds.left + bounds.width * .78, y: bounds.top + bounds.height * .16 };
      const path = fireballFlight(frame.flight * FLIGHT, FLIGHT, origin, land, reduced);
      layer.style.clipPath = `inset(${bounds.top}px ${innerWidth - bounds.right}px ${innerHeight - bounds.bottom}px ${bounds.left}px)`;
      if (renderer && (width !== innerWidth || height !== innerHeight)) {
        width = innerWidth; height = innerHeight;
        renderer.setSize(width, height, false);
      }
      if (!returning && frame.stage === 'meteor') {
        returning = true;
        controls.frame({ id: 'cir-landing', name: 'Cir impact', position: [0, 7, 15], target: [0, 0, 0], durationMs: FLIGHT * 1000 }, now);
      }
      camera.aspect = bounds.width / Math.max(1, bounds.height);
      camera.updateProjectionMatrix();
      controls.update(age, now, reduced);
      starInk.opacity = frame.stars;
      lineInk.opacity = frame.stars * .46;
      constellation.style.opacity = renderer ? '0' : String(frame.stars);
      if (renderer) {
        renderer.autoClear = false;
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, width, height);
        renderer.clear();
        renderer.setViewport(bounds.left, height - bounds.bottom, bounds.width, bounds.height);
        renderer.render(scene, camera);
        renderer.setViewport(0, 0, width, height);
        if (effect && ['meteor', 'impact'].includes(frame.stage)) {
          const to = { x: land.x / width, y: land.y / height };
          if (!launched) {
            effect.start({ x: origin.x / width, y: origin.y / height }, to, PROFILE, reduced);
            launched = true;
          }
          effect.update(Math.min(.05, (now - last) / 1000), PROFILE);
          effect.present({ x: path.x / width, y: path.y / height, scale: .55 + frame.flight * .45,
            angle: Math.atan2(origin.y - land.y, land.x - origin.x),
            phase: frame.stage === 'meteor' ? 'flight' : 'impact', impactAge: frame.impactAge, progress: frame.flight });
          try { effect.render(renderer, true); } catch { /* Retain the DOM projectile if the shader is unavailable. */ }
        }
      }
      sprite.hidden = frame.stage !== 'meteor';
      sprite.style.transform = `translate(${path.x - bounds.left}px, ${path.y - bounds.top}px) translate(-50%, -50%)`;
      last = now;
      if (!impacted && frame.flight === 1) { impacted = true; onImpact(); }
      if (frame.stage === 'done') onDone();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      effect?.dispose();
      geometry.dispose(); starInk.dispose(); lineInk.dispose();
      renderer?.dispose();
    };
  }, [field, onImpact, onDone]);

  return <div className="il-cir-landing" aria-hidden="true">
    <canvas ref={canvas} />
    <svg ref={stars} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
      <path d="M15 32 26 17 40 25 48 9 58 22 73 14 84 32 55 45Z" />
      {[[15, 32], [26, 17], [40, 25], [48, 9], [58, 22], [73, 14], [84, 32], [55, 45]].map(([x,y]) =>
        <circle key={x} cx={x} cy={y} r="1" />)}
    </svg>
    <img ref={meteor} src={KIN.cir.portrait} alt="" draggable={false} hidden />
  </div>;
}
