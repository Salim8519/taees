// The winch rope from the bumper to its hold, with a strap round the tree or rock, or a steel stake in the
// ground. It hangs a little while slack and goes straight under load.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';

const PARTS = 10;
export function createRope() {
  const group = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: '#8f9396', metalness: 0.7, roughness: 0.45 }), cloth = new THREE.MeshLambertMaterial({ color: '#c9742c' });
  const line = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 7), new THREE.MeshLambertMaterial({ color: '#d8c9a8' }), PARTS);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 6, 20).rotateX(Math.PI / 2), cloth);
  const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.03, 1.1, 8), steel);
  line.frustumCulled = false; line.castShadow = true;
  group.add(line, strap, stake);
  group.visible = false;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), way = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), m = new THREE.Matrix4(), size = new THREE.Vector3(1, 1, 1);
  return { group,
    // hook: where the rope leaves the car. winch: state.winch from src/sim/winch.js.
    update(hook, winch) {
      group.visible = !!winch?.on;
      if (!winch?.on) return;
      const end = winch.anchor, far = Math.hypot(end.x - hook.x, end.z - hook.z), sag = 0.05 * far * (1 - Math.min(1, winch.load * 4));
      const at = (k, out) => out.set(hook.x + (end.x - hook.x) * k, hook.y + (end.y - hook.y) * k - sag * 4 * k * (1 - k), hook.z + (end.z - hook.z) * k);
      for (let i = 0; i < PARTS; i++) {
        at(i / PARTS, a); at((i + 1) / PARTS, b);
        way.subVectors(b, a); size.y = way.length();
        q.setFromUnitVectors(up, way.divideScalar(size.y));
        line.setMatrixAt(i, m.compose(a.add(b).multiplyScalar(0.5), q, size));
      }
      line.instanceMatrix.needsUpdate = true;
      strap.visible = !end.stake; stake.visible = end.stake;
      strap.position.set(end.x, end.y, end.z);
      stake.position.set(end.x, end.y + 0.1, end.z);
    } };
}
