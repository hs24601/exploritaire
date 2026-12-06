import { useLayoutEffect, useRef, type RefObject } from 'react';

type ReadCamera = () => Record<string, unknown>;
// Stable across Vite's versioned module imports while authoring live shots.
const CAMERA_READ: unique symbol = Symbol.for('exploritaire.camera.read');
const CAMERA_CONTROL: unique symbol = Symbol.for('exploritaire.camera.control');
export interface MapCameraFrame { worldFocus: { x: number; y: number }; zoom: number }
export interface MapCameraControl {
  readFrame: () => MapCameraFrame;
  applyFrame: (frame: MapCameraFrame) => void;
  inputRevision: () => number;
}
interface CameraTelemetryElement extends HTMLElement {
  [CAMERA_READ]?: ReadCamera;
  [CAMERA_CONTROL]?: MapCameraControl;
}

/** Register a live camera reader without publishing state every animation frame. */
export function registerCameraTelemetry(element: HTMLElement, name: string, read: ReadCamera, control?: MapCameraControl) {
  const node = element as CameraTelemetryElement;
  node[CAMERA_READ] = read;
  if (control) node[CAMERA_CONTROL] = control;
  element.dataset.cameraTelemetry = name;
  return () => {
    if (node[CAMERA_READ] !== read) return;
    delete node[CAMERA_READ]; delete node[CAMERA_CONTROL]; delete node.dataset.cameraTelemetry;
  };
}

export function useCameraTelemetry(element: RefObject<HTMLElement | null>, name: string, read: ReadCamera,
  control?: Omit<MapCameraControl, 'inputRevision'>) {
  const latest = useRef({ read, control }); latest.current = { read, control };
  useLayoutEffect(() => {
    const node = element.current;
    if (!node) return;
    let revision = 0;
    const input = (event: Event) => {
      if (event instanceof PointerEvent && event.type === 'pointermove' && !event.buttons) return;
      if (event instanceof KeyboardEvent && !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '-', '=', 'Home'].includes(event.key)) return;
      revision++;
    };
    const events = ['pointerdown', 'pointermove', 'wheel', 'keydown'];
    for (const event of events) node.addEventListener(event, input, { capture: true });
    const unregister = registerCameraTelemetry(node, name, () => latest.current.read(), control ? {
      readFrame: () => latest.current.control!.readFrame(), applyFrame: frame => latest.current.control!.applyFrame(frame),
      inputRevision: () => revision,
    } : undefined);
    return () => { unregister(); for (const event of events) node.removeEventListener(event, input, { capture: true }); };
  }, [element, name]);
}

export function mapCameraControl(scope: HTMLElement): MapCameraControl | undefined {
  const element = scope.querySelector<CameraTelemetryElement>('[data-camera-telemetry="village-map"]');
  return element?.[CAMERA_CONTROL];
}

export function captureCameraTelemetry(scope: HTMLElement | null, context: Record<string, unknown>) {
  const elements = scope ? [scope, ...scope.querySelectorAll<HTMLElement>('[data-camera-telemetry]')] : [];
  return {
    schema: 'exploritaire.camera-capture.v1', capturedAt: new Date().toISOString(), url: location.href,
    viewport: { width: innerWidth, height: innerHeight, devicePixelRatio }, context,
    cameras: elements.flatMap(element => {
      const read = (element as CameraTelemetryElement)[CAMERA_READ];
      if (!read) return [];
      const box = element.getBoundingClientRect();
      return [{ name: element.dataset.cameraTelemetry, screenRect: { x: box.x, y: box.y, width: box.width, height: box.height }, ...read() }];
    }),
  };
}

export function cameraTelemetryJSON(value: unknown) {
  return JSON.stringify(value, (_key, item) => typeof item === 'number' ? Math.round(item * 1e6) / 1e6 : item, 2);
}
