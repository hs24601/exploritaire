// The two things a blow leaves in the air: the bright arc behind a blade, and what is thrown. Motions move them, like everything else in a fight.
import * as THREE from 'three';
import { facing } from '../../furrow3d/engine/kin';
import { REST, read, type Mover } from './moves';

/** Drawn on a card that faces the view: a crescent from over the shoulder to the ground in front. */
export class Arc implements Mover {
  pose = REST; readonly at = new THREE.Vector3(); size = 1;
  private readonly uniforms = { uSweep: { value: 0 }, uOn: { value: 0 }, uHue: { value: new THREE.Color('#fff2c8') } };
  readonly mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.ShaderMaterial({
    uniforms: this.uniforms, transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vP; void main() { vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`
      varying vec2 vP; uniform float uSweep, uOn; uniform vec3 uHue;
      void main() {
        float far = length(vP), round = (degrees(atan(vP.x, vP.y)) + 62.) / 205.; // 0 over the shoulder, 1 by the ground
        float head = uSweep * 1.12, behind = clamp((head - round) / .8, 0., 1.);
        float lit = step(round, head) * step(0., round) * step(round, 1.) * pow(1. - behind, 1.3), wide = .48 * lit * smoothstep(0., .3, round + .04);
        float edge = smoothstep(.9 - wide, .9 - wide * .2, far) * smoothstep(.93, .9, far);
        float solid = edge * sqrt(lit) * uOn;
        gl_FragColor = vec4((uHue + .45 * smoothstep(.8, .9, far)) * solid, solid * .7); // More paint than light, so it shows on bright grass too.
      }`,
  }));
  constructor() { this.mesh.layers.set(1); this.mesh.renderOrder = 7; this.mesh.visible = false; this.mesh.frustumCulled = false; }
  hue(hex: string) { this.uniforms.uHue.value.set(hex); }
  update() {
    const on = read(this, 'o'); this.mesh.visible = on > 0.01; if (!this.mesh.visible) return;
    this.uniforms.uOn.value = on; this.uniforms.uSweep.value = read(this, 'sweep');
    this.mesh.position.copy(this.at); this.mesh.rotation.y = facing.value; this.mesh.scale.setScalar(this.size);
  }
}

/** Something on its way from one place to another, in a low curve. It draws nothing itself: trail is told where it is, every frame it flies. */
export class Bolt implements Mover {
  pose = REST; readonly from = new THREE.Vector3(); readonly to = new THREE.Vector3(); private readonly at = new THREE.Vector3();
  update(trail: (at: THREE.Vector3) => void) {
    if (read(this, 'o') < 0.5) return;
    const go = read(this, 'go'); this.at.lerpVectors(this.from, this.to, go); this.at.y += Math.sin(go * Math.PI) * 0.35; trail(this.at);
  }
}
