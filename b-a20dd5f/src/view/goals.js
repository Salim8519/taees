// Goal flags on dune tops: a pole, a plain coloured flag and a ring on the sand. No symbols.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';

export function createGoal(x, y, z, color) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 5, 6), new THREE.MeshLambertMaterial({ color: '#f5f0e6' }));
  pole.position.y = 2.5;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.lineTo(1.8, -0.45); shape.lineTo(0, -0.9); shape.closePath();
  const flag = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.25 }));
  flag.position.y = 5;
  const ring = new THREE.Mesh(new THREE.RingGeometry(5.5, 6.2, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.15;
  g.add(pole, flag, ring);
  g.position.set(x, y, z);
  let t = 0;
  return {
    group: g,
    update(dt) { t += dt; flag.rotation.y = Math.sin(t * 2.2) * 0.35; },
    setActive(on) { g.visible = on; },
  };
}
