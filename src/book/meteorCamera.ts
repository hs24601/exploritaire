import * as THREE from 'three';
import { type meteorCastFrame } from './meteorCast';

export interface MeteorCameraTrack {
  from: THREE.PerspectiveCamera;
  sky: THREE.Vector3;
  start: THREE.Vector3;
  target: THREE.Vector3;
  head: THREE.Vector3;
}
export const cinematicEase = (t: number) => t * t * (3 - 2 * t);

/** Woods Meteo's camera: reveal the sky, then follow an accelerating world-space head. */
export function applyMeteorCamera(camera: THREE.PerspectiveCamera, meteor: MeteorCameraTrack,
  frame: ReturnType<typeof meteorCastFrame>): THREE.Vector3 {
  camera.position.copy(meteor.from.position);
  const aim = meteor.sky.clone();
  if (['meteor', 'impact', 'settle'].includes(frame.stage)) {
    meteor.head.lerpVectors(meteor.start, meteor.target, frame.flight * frame.flight);
    aim.lerp(meteor.head, cinematicEase(Math.min(1, frame.flight * 4)));
  }
  const shot = camera.clone();
  shot.up.set(0, 1, 0); shot.lookAt(aim);
  camera.quaternion.slerpQuaternions(meteor.from.quaternion, shot.quaternion, cinematicEase(frame.pan));
  camera.fov = THREE.MathUtils.lerp(meteor.from.fov, 58, cinematicEase(frame.pan) * (1 - frame.flight));
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  return aim;
}
