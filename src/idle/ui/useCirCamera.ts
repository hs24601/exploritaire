import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import { applyMeteorCamera, cinematicEase, type MeteorCameraTrack } from '../../book/meteorCamera';
import { meteorCastDuration, meteorCastFrame } from '../../book/meteorCast';
import { createFireballEffect } from '../../book/fireballEffect';
import { fireballPowerProfile } from '../../book/fireballPower';
import { createCinematicSky } from '../../book/cinematicSky';
import { mapCameraControl, registerCameraTelemetry, type MapCameraControl, type MapCameraFrame } from '../../village/ui/cameraTelemetry';
import { CIR_LANDING_SHOT, landingShotProgress } from '../cirShots';

const FLIGHT = 1.6;
const CINEMATIC_DURATION_SCALE = 3;
const SKY_ANGLE = THREE.MathUtils.degToRad(70);
/** One perspective camera projects the interactive sky/map and the Woods shader meteor. */
export function useCirCamera({ host, sky, ground, down, casting, puzzling, onImpact, onDone }: {
  host: React.RefObject<HTMLDivElement | null>; sky: React.RefObject<HTMLDivElement | null>;
  ground: React.RefObject<HTMLDivElement | null>; down: boolean; casting: boolean; puzzling: boolean;
  onImpact: () => void; onDone: () => void;
}) {
  const live = useRef({ down, casting, puzzling, onImpact, onDone });
  live.current = { down, casting, puzzling, onImpact, onDone };
  useLayoutEffect(() => {
    const root = host.current!, skyElement = sky.current!, groundElement = ground.current!;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .1, 20000);
    const css = new CSS3DRenderer();
    css.domElement.className = 'il-camera-projection';
    root.append(css.domElement);
    const backdrop = createCinematicSky();
    const backdropCanvas = document.createElement('canvas'); backdropCanvas.className = 'il-camera-sky'; root.prepend(backdropCanvas);
    let skyRenderer: THREE.WebGLRenderer | undefined;
    try { skyRenderer = new THREE.WebGLRenderer({ canvas: backdropCanvas, antialias: false }); skyRenderer.setPixelRatio(1); } catch { /* The opening's canvas sky remains available. */ }
    const skyObject = new CSS3DObject(skyElement), groundObject = new CSS3DObject(groundElement);
    scene.add(skyObject, groundObject);
    const canvas = document.createElement('canvas'); canvas.className = 'il-meteor-canvas'; root.append(canvas);
    let renderer: THREE.WebGLRenderer | undefined;
    let effect: ReturnType<typeof createFireballEffect> | undefined;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) {
      try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
        renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
        renderer.setClearColor(0, 0);
        effect = createFireballEffect(`${import.meta.env.BASE_URL}assets/runtime/spells/fireball/shader-v1/`, { transparentComposite: true });
      } catch { /* Reduced-motion-style impact remains available without a GPU. */ }
    }
    root.dataset.skyRenderer = skyRenderer ? 'shader' : 'canvas';
    let dropAt = performance.now() - 10000;
    const ripple = (event: PointerEvent) => {
      if (live.current.down || live.current.casting) return;
      const box = root.getBoundingClientRect();
      backdrop.skyMaterial.uniforms.dropPoint.value.set((event.clientX - box.x) / box.width, 1 - (event.clientY - box.y) / box.height);
      dropAt = performance.now();
    };
    root.addEventListener('pointerdown', ripple);
    const profile = fireballPowerProfile(0);
    let width = 0, height = 0, distance = 0, last = performance.now(), raf = 0;
    let desiredDown = live.current.down, view = desiredDown ? 0 : 1, tweenFrom = view, tweenAge = 1.2;
    let wasCasting = false, age = 0, track: MeteorCameraTrack | null = null, impacted = false, started = false;
    const neutral = new THREE.Quaternion(), elevated = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), SKY_ANGLE);
    const landingCameraFrom = new THREE.Quaternion();
    let landingFrom: MapCameraFrame | null = null, landingControl: MapCameraControl | undefined;
    let landingStarted = false, landingProgress = 0, landingRevision = 0, landingInterrupted = false;
    const unregisterTelemetry = registerCameraTelemetry(root, 'cir-cinematic', () => ({
      projection: 'perspective', units: 'CSS pixels; angles in degrees',
      view: root.dataset.cameraView ?? (live.current.down ? 'ground' : 'sky'),
      position: camera.position.toArray(), quaternion: camera.quaternion.toArray(),
      rotationDegrees: [camera.rotation.x, camera.rotation.y, camera.rotation.z].map(THREE.MathUtils.radToDeg),
      lookAt: camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(distance)).toArray(),
      up: camera.up.toArray(), fovDegrees: camera.fov, aspect: camera.aspect, near: camera.near, far: camera.far,
      viewport: { width, height }, skyAngleDegrees: THREE.MathUtils.radToDeg(SKY_ANGLE),
      cinematic: { active: live.current.casting, stage: root.dataset.castStage ?? null,
        sequenceSeconds: age, elapsedSeconds: age * (reduced || !effect ? 1 : CINEMATIC_DURATION_SCALE),
        durationScale: reduced || !effect ? 1 : CINEMATIC_DURATION_SCALE,
        flightSeconds: FLIGHT, viewBlend: view },
      landingShot: { durationMs: CIR_LANDING_SHOT.durationMs, progress: landingProgress,
        interrupted: landingInterrupted, target: CIR_LANDING_SHOT },
      planes: { sky: { position: skyObject.position.toArray(), quaternion: skyObject.quaternion.toArray() },
        ground: { position: groundObject.position.toArray(), width: parseFloat(groundElement.style.width) || width,
          height: parseFloat(groundElement.style.height) || height } },
      meteor: live.current.casting && track ? { head: track.head.toArray(), target: track.target.toArray(), effect: effect?.diagnostics ?? null } : null,
    }));
    const layout = () => {
      const box = root.getBoundingClientRect(); width = box.width; height = box.height;
      if (!width || !height) return;
      css.setSize(width, height); renderer?.setSize(width, height, false); skyRenderer?.setSize(width, height, false);
      distance = height / (2 * Math.tan(THREE.MathUtils.degToRad(50) / 2));
      camera.aspect = width / height; camera.updateProjectionMatrix();
      skyElement.style.width = `${width}px`; skyElement.style.height = `${height}px`;
      skyObject.position.set(0, Math.sin(SKY_ANGLE) * distance, -Math.cos(SKY_ANGLE) * distance);
      skyObject.rotation.x = SKY_ANGLE;
    };
    let skyTransform = '', groundTransform = '', plainKey = '';
    const renderScene = (plain: 'sky' | 'ground' | null = null) => {
      const key = plain ? [plain, width, height, live.current.puzzling, groundElement.style.width, groundElement.style.height].join(':') : '';
      if (key && key === plainKey) return;
      plainKey = key;
      skyElement.style.transform = skyTransform; groundElement.style.transform = groundTransform;
      for (const element of [skyElement, groundElement]) {
        element.style.left = '0'; element.style.top = '0'; element.style.zIndex = '';
        element.style.visibility = 'visible'; element.style.pointerEvents = 'auto';
      }
      css.render(scene, camera);
      skyTransform = skyElement.style.transform; groundTransform = groundElement.style.transform;
      if (plain) {
        // Resolve the landed plane to pixel-aligned DOM: native card hit regions and
        // text stay exact at rest. The same object rejoins the camera during travel.
        const active = plain === 'sky' ? skyElement : groundElement;
        const hidden = plain === 'sky' ? groundElement : skyElement;
        root.append(active); active.style.transform = 'none'; active.style.zIndex = '2';
        active.style.left = plain === 'ground' ? `${width - parseFloat(active.style.width)}px` : '0';
        active.style.top = plain === 'ground' ? `${height - parseFloat(active.style.height)}px` : '0';
        hidden.style.visibility = 'hidden'; hidden.style.pointerEvents = 'none';
      }
    };
    const observer = new ResizeObserver(layout); observer.observe(root); layout();
    const render = (now: number) => {
      const dt = Math.min(.25, (now - last) / 1000); last = now;
      const current = live.current;
      let feather = 0;
      const compact = width <= 600;
      const gw = current.puzzling && !compact ? width * .6 : width;
      const gh = current.puzzling && compact ? height * .5 : height;
      groundElement.style.width = `${gw}px`; groundElement.style.height = `${gh}px`;
      groundObject.position.set((width - gw) / 2, -(height - gh) / 2, -distance);
      if (current.casting && !wasCasting) {
        const from = camera.clone();
        // Measure the real landing tile with the ground camera, preserving the current shot.
        camera.quaternion.copy(neutral); camera.fov = 50; camera.updateProjectionMatrix(); renderScene();
        const bounds = groundElement.querySelector('.vg-map-guide')?.getBoundingClientRect();
        const target = new THREE.Vector3(bounds ? bounds.x + bounds.width / 2 - width / 2 : 0,
          bounds ? height / 2 - bounds.y - bounds.height / 2 : 0, -distance);
        camera.copy(from);
        const skyPoint = skyObject.position.clone();
        track = { from, sky: skyPoint, start: skyPoint.clone(), target, head: skyPoint.clone() };
        age = 0; impacted = false; started = false;
        landingFrom = null; landingControl = undefined; landingStarted = false;
        landingProgress = 0; landingInterrupted = false;
      }
      wasCasting = current.casting;
      if (current.casting && track) {
        canvas.style.visibility = 'visible';
        const staticImpact = reduced || !effect;
        const durationScale = staticImpact ? 1 : CINEMATIC_DURATION_SCALE;
        const castDt = dt / durationScale;
        age += castDt;
        const frame = meteorCastFrame(age, FLIGHT, reduced || !effect);
        applyMeteorCamera(camera, track, frame);
        landingProgress = landingShotProgress(age * durationScale, meteorCastDuration(FLIGHT, staticImpact) * durationScale, staticImpact);
        if (landingProgress > 0) {
          if (!landingStarted) {
            landingStarted = true; landingCameraFrom.copy(camera.quaternion);
          }
          if (!landingControl) {
            landingControl = mapCameraControl(groundElement);
            landingFrom = landingControl?.readFrame() ?? null;
            landingRevision = landingControl?.inputRevision() ?? 0;
          }
          const blend = cinematicEase(landingProgress);
          camera.quaternion.slerpQuaternions(landingCameraFrom, neutral, blend);
          if (landingControl && landingFrom) {
            if (landingControl.inputRevision() !== landingRevision) landingInterrupted = true;
            if (!landingInterrupted) landingControl.applyFrame({
              worldFocus: { x: THREE.MathUtils.lerp(landingFrom.worldFocus.x, CIR_LANDING_SHOT.worldFocus.x, blend),
                y: THREE.MathUtils.lerp(landingFrom.worldFocus.y, CIR_LANDING_SHOT.worldFocus.y, blend) },
              zoom: THREE.MathUtils.lerp(landingFrom.zoom, CIR_LANDING_SHOT.zoom, blend),
            });
          }
        }
        root.dataset.castStage = frame.stage;
        feather = 25 * (1 - cinematicEase(landingProgress));
        skyElement.style.setProperty('--cir-stars', String(frame.stars));
        if (renderer && effect) {
          renderer.clear();
          if (['meteor', 'impact'].includes(frame.stage)) {
            const point = track.head.clone().project(camera), next = track.head.clone().lerp(track.target, .01).project(camera);
            if (!started) { effect.start({ x: .5, y: .5 }, { x: .5, y: .5 }, profile, false); started = true; }
            effect.update(castDt, profile);
            const token = groundElement.querySelector('.vg-map-guide img')?.getBoundingClientRect();
            const tokenSize = token ? Math.min(token.width, token.height) : 32;
            const viewportScale = Math.max(.45, Math.min(1, width / 1000, height / 750));
            // Include the expanding impact ring and trail in the landing envelope.
            const landingScale = Math.min(.12, tokenSize * .55 / (12 * profile.radius * viewportScale));
            const arrival = cinematicEase(THREE.MathUtils.clamp((frame.flight - .78) / .22, 0, 1));
            const distanceScale = Math.max(.08, Math.min(1, camera.position.distanceTo(track.target) / Math.max(.01, camera.position.distanceTo(track.head))));
            const collapse = frame.stage === 'impact' ? .05 + .95 * Math.pow(1 - Math.min(1, frame.impactAge / .55), 2) : 1;
            effect.present({ x: (point.x + 1) / 2, y: (1 - point.y) / 2,
              scale: THREE.MathUtils.lerp(distanceScale, landingScale, arrival) * collapse,
              angle: Math.atan2((next.y - point.y) * height, (next.x - point.x) * width),
              phase: frame.stage === 'meteor' ? 'flight' : 'impact', impactAge: frame.impactAge, progress: frame.flight });
            effect.render(renderer, true);
          }
        }
        if (!impacted && ['impact', 'settle', 'done'].includes(frame.stage)) { impacted = true; current.onImpact(); }
        if (frame.stage === 'done') {
          view = 0; desiredDown = true; tweenAge = 1.2; camera.quaternion.copy(neutral);
          current.onDone();
        }
      } else {
        delete root.dataset.castStage; canvas.style.visibility = 'hidden';
        groundElement.style.maskImage = '';
        if (current.down !== desiredDown) { desiredDown = current.down; tweenFrom = view; tweenAge = 0; }
        tweenAge = Math.min(1.2, tweenAge + dt);
        view = THREE.MathUtils.lerp(tweenFrom, desiredDown ? 0 : 1, reduced ? 1 : cinematicEase(tweenAge / 1.2));
        camera.quaternion.slerpQuaternions(neutral, elevated, view);
        camera.fov = 50; camera.updateProjectionMatrix();
        if (view > .001 && view < .999) feather = 25 * Math.min(1, view * 3);
      }
      groundElement.style.maskImage = feather > 0
        ? `linear-gradient(to right, transparent, #000 ${feather}%, #000 ${100 - feather}%, transparent), linear-gradient(to bottom, transparent, #000 ${feather}%, #000 ${100 - feather}%, transparent)`
        : '';
      groundElement.style.maskComposite = 'intersect';
      skyObject.visible = true;
      groundObject.visible = true;
      renderScene(current.casting ? null : view < .001 ? 'ground' : view > .999 ? 'sky' : null);
      if (skyRenderer) {
        backdrop.skyMaterial.uniforms.alpha.value = 1;
        backdrop.skyMaterial.uniforms.clock.value = reduced ? 0 : now / 1000;
        backdrop.skyMaterial.uniforms.aspect.value = width / height;
        backdrop.skyMaterial.uniforms.rise.value = camera.rotation.x / SKY_ANGLE;
        backdrop.skyMaterial.uniforms.dropAge.value = reduced ? 10 : (now - dropAt) / 1000;
        skyRenderer.render(backdrop.cosmos, backdrop.quadCamera);
      }
      root.dataset.cameraView = current.casting ? 'casting' : view < .001 ? 'ground' : view > .999 ? 'sky' : 'panning';
      raf = requestAnimationFrame(render);
    };
    // Project before the first paint, including a blank opening's sky-only posture.
    camera.quaternion.copy(live.current.down ? neutral : elevated); renderScene(live.current.down ? 'ground' : 'sky');
    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf); observer.disconnect(); unregisterTelemetry(); root.removeEventListener('pointerdown', ripple); effect?.dispose(); renderer?.dispose(); backdrop.dispose(); skyRenderer?.dispose();
      // Restore React-owned children before removing the imperative projection wrappers.
      root.append(skyElement, groundElement); css.domElement.remove(); canvas.remove(); backdropCanvas.remove();
    };
  }, [host, sky, ground]);
}
