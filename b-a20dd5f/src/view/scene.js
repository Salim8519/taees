// Renderer, scene, low sunset sun, hemisphere light, fog and the gradient sky dome.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { makeSky, SUN_DIR, HORIZON } from './sky.js';
import { sampleGrid } from '../world/dunes.js';

export function createScene(canvas, light) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const horizon = light ? new THREE.Color(light.horizon) : HORIZON;
  const direction = light ? new THREE.Vector3(...light.sun).normalize() : SUN_DIR;
  // The dunes haze the sand in its own shader (sky.js); this fog only touches flags, dust and the car there.
  scene.fog = light?.fog ? new THREE.Fog(horizon, 18, light.fog) : new THREE.Fog(horizon, 60, 1500);
  scene.background = horizon.clone();

  const hemi = new THREE.HemisphereLight(light?.fill ?? '#b9d3f5', light?.bounce ?? '#d99a66', light ? 1.65 : 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(light ? '#ffdfb5' : '#ffd9ab', light?.strength ?? 4.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera;
  const reach = light?.haze ? 24 : light ? 20 : 10; // open dunes: only the car casts, so spend the map on a crisp shadow
  sc.left = sc.bottom = -reach; sc.right = sc.top = reach; sc.near = 1; sc.far = 120;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  const sky = makeSky(horizon, direction, light);
  // Reflections for shiny things (the car paint and glass): the same sky, blurred once at start.
  const envScene = new THREE.Scene();
  envScene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let env = pmrem.fromScene(envScene, 0.02, 0.1, 2000).texture;
  pmrem.dispose();
  scene.add(sky);

  const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 3000);

  return {
    THREE, renderer, scene, camera, sun,
    get env() { return env; },
    // Put the dunes around the start in the reflections too, so the paint mirrors sand and skyline.
    reflect(ground, at, grid) {
      const probe = new THREE.Scene(), eye = new THREE.Vector3(at.x + 0.7, sampleGrid(grid, grid.heights, at.x, at.z) + 1.6, at.z + 0.6); // off the grid lines: a vertex straight below the camera gives NaN pixels (L025)
      // Plain tinted sand: the photo textures are still loading, and a missing normal map poisons the probe.
      const plain = new THREE.MeshLambertMaterial({ vertexColors: true });
      ground.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) probe.add(new THREE.Mesh(o.geometry, plain)); });
      probe.add(sky, new THREE.HemisphereLight(hemi.color, hemi.groundColor, hemi.intensity));
      const light2 = new THREE.DirectionalLight(sun.color, sun.intensity);
      light2.position.copy(direction);
      probe.add(light2);
      const baker = new THREE.PMREMGenerator(renderer);
      env = baker.fromScene(probe, 0.015, 0.1, 2500, { position: eye }).texture;
      scene.add(sky);
      baker.dispose(); plain.dispose();
    },
    // Keep the shadow box centred on the player.
    follow(pos) {
      sun.target.position.copy(pos);
      sun.position.copy(pos).addScaledVector(direction, 60);
    },
    resize(w, h, dpr) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
  };
}
