// Driving camera: five presets (0 close chase, 1 far chase, 2 bumper, 3 hood, 4 cinematic drift) plus a
// free orbit the player drags on empty screen (src/input/cameraTouch.js). The drag offsets yaw, pitch and
// zoom from the preset; after release the view keeps spinning a little (inertia). Parked, it stays where
// it was left. Driving, it waits a moment and then springs home (critically damped, exact for any frame
// time, shortest way round, faster at speed); a new touch stops the return at once. The chase follows the
// car's heading smoothly, lifts over crests and descents so the slope ahead shows, and never goes under
// the sand, through rocks and walls (cameraCollide.js) or inside the car. Showroom camera for the menu.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { CAMERA, SHOWROOM } from '../config/constants.js';
import { sampleGrid } from '../world/dunes.js';
import { terrainLift, obstacleHit } from './cameraCollide.js';

export const CAMERA_MODES = 5;
const DEF = { autoReturn: true, returnSpeed: 1, sensitivity: 1, distance: 1, height: 1, stiffness: 1, horizon: true, invertY: false };
const O = CAMERA.orbit, C = CAMERA.collide;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// Critically damped spring toward 0, solved exactly over dt (so 30 and 60 fps move the same way).
export function springStep(x, v, w, dt) {
  const e = Math.exp(-w * dt), k = v + w * x;
  return [(x + k * dt) * e, (v - w * k * dt) * e];
}

export function createCameraRig(camera, grid, settings = {}) {
  const opt = (k) => (settings && settings[k] !== undefined ? settings[k] : DEF[k]);
  const fwd = new THREE.Vector3(), look = new THREE.Vector3(), want = new THREE.Vector3(), pivot = new THREE.Vector3();
  const carUp = new THREE.Vector3(), q = new THREE.Quaternion(), WORLD_UP = new THREE.Vector3(0, 1, 0);
  const solid = [...(grid.obstacles || []), ...(grid.ledges || []).map((l) => ({ x: l.x, y: l.y, z: l.z, w: 6 * l.s[0], h: 4.4 * l.s[1], d: 3.8 * l.s[2], yaw: l.yaw }))];
  let mode = 0, first = true;
  const off = { yaw: 0, pitch: 0, zoom: 0 }, vel = { yaw: 0, pitch: 0, zoom: 0 };
  let held = false, sinceRelease = 9, dragYaw = 0, dragPitch = 0, returning = false;
  let baseYaw = 0, carY = 0, climb = 0, lift = 0, pull = 1;
  const isOff = () => Math.abs(off.yaw) > 0.002 || Math.abs(off.pitch) > 0.002 || Math.abs(off.zoom) > 0.002;
  const seatMode = () => mode === 2 || mode === 3;

  // Moves the offsets one frame: follow the finger, coast after release, or spring home while driving.
  function stepOffsets(dt, speed) {
    if (held) {
      const k = ease(20, dt);
      vel.yaw += (dragYaw / dt - vel.yaw) * k;
      vel.pitch += (dragPitch / dt - vel.pitch) * k;
      dragYaw = dragPitch = 0; sinceRelease = 0;
      return;
    }
    if (sinceRelease === 0) { // just let go: a flick keeps a gentle spin
      vel.yaw = clamp(vel.yaw, -O.maxSpin, O.maxSpin); vel.pitch = clamp(vel.pitch, -O.maxSpin, O.maxSpin);
    }
    sinceRelease += dt;
    const moving = Math.abs(speed) > O.stillSpeed;
    if (!returning && opt('autoReturn') && moving && sinceRelease > O.returnDelay && isOff()) {
      returning = true;
      off.yaw = wrap(off.yaw); // shortest way home
    }
    if (returning && !moving) returning = false; // parked again: stay where it got to
    if (returning) {
      const w = O.returnRate * opt('returnSpeed') * (1 + Math.abs(speed) / O.returnFast);
      [off.yaw, vel.yaw] = springStep(off.yaw, vel.yaw, w, dt);
      [off.pitch, vel.pitch] = springStep(off.pitch, vel.pitch, w, dt);
      [off.zoom, vel.zoom] = springStep(off.zoom, vel.zoom, w, dt);
      if (!isOff() && Math.abs(vel.yaw) + Math.abs(vel.pitch) + Math.abs(vel.zoom) < 0.01) {
        off.yaw = off.pitch = off.zoom = 0; vel.yaw = vel.pitch = vel.zoom = 0; returning = false;
      }
      return;
    }
    const d = Math.exp(-O.inertia * dt), share = (1 - d) / O.inertia;
    off.yaw += vel.yaw * share; off.pitch += vel.pitch * share;
    vel.yaw *= d; vel.pitch *= d; vel.zoom = 0;
  }

  // Seat views: from the bumper or over the hood; a drag turns the head and returns the same way.
  function seat(pose, seats) {
    const cfg = { ...(mode === 2 ? CAMERA.bumper : CAMERA.hood), ...seats?.[mode === 2 ? 'bumper' : 'hood'] };
    off.pitch = clamp(off.pitch, -O.seatPitch, O.seatPitch);
    const p = new THREE.Vector3(cfg.x, cfg.y, cfg.z).applyQuaternion(q).add(new THREE.Vector3(pose.x, pose.y, pose.z));
    camera.position.copy(p);
    if (opt('horizon')) {
      const yaw = Math.atan2(fwd.x, fwd.z) + off.yaw;
      const pitch = clamp(Math.asin(clamp(fwd.y, -1, 1)) + cfg.tilt + off.pitch, -1.3, 1.3);
      camera.up.copy(WORLD_UP);
      camera.lookAt(p.x + Math.sin(yaw) * Math.cos(pitch), p.y + Math.sin(pitch), p.z + Math.cos(yaw) * Math.cos(pitch));
    } else {
      camera.up.copy(WORLD_UP);
      camera.quaternion.copy(q);
      camera.rotateX(cfg.tilt);
      camera.rotateOnWorldAxis(carUp, off.yaw);
      camera.rotateX(off.pitch);
    }
  }

  function chase(pose, dt, info) {
    const cfg = mode === 1 ? CAMERA.far : mode === 4 ? CAMERA.drift : CAMERA;
    const flatLen = Math.hypot(fwd.x, fwd.z);
    const heading = flatLen > 0.05 ? Math.atan2(fwd.x, fwd.z) : baseYaw;
    let target = heading;
    const v = info.vel;
    if (mode === 4 && v && Math.hypot(v.x, v.z) > 3 && v.x * fwd.x + v.z * fwd.z > 0) {
      target = heading + wrap(Math.atan2(v.x, v.z) - heading) * CAMERA.drift.travelShare;
    }
    const stiff = (cfg.stiffness ?? CAMERA.stiffness) * opt('stiffness');
    const nosePitch = Math.asin(clamp(fwd.y, -1, 1));
    const climbWant = nosePitch > 0 ? nosePitch * CAMERA.climb.lift : -nosePitch * CAMERA.climb.dip;
    if (first) { baseYaw = target; carY = pose.y; climb = climbWant; lift = 0; pull = 1; }
    baseYaw = wrap(baseYaw + wrap(target - baseYaw) * ease(stiff, dt));
    carY += (pose.y - carY) * ease(CAMERA.heightSmooth, dt);
    climb += (climbWant - climb) * ease(CAMERA.climb.smooth, dt);

    const height = cfg.height * opt('height');
    const elev0 = Math.atan2(height, cfg.distance) + climb;
    off.pitch = clamp(off.pitch, O.minElev - elev0, O.maxElev - elev0);
    off.zoom = clamp(off.zoom, Math.log(O.zoomMin), Math.log(O.zoomMax));
    const dist = Math.max(C.minDist, Math.hypot(cfg.distance, height) * opt('distance') * Math.exp(off.zoom));
    const yaw = baseYaw + Math.PI + off.yaw, elev = elev0 + off.pitch;
    // Look a little ahead of the car in the chase; centre on the car while orbiting.
    const ahead = CAMERA.lookAhead * Math.max(0, 1 - (Math.abs(wrap(off.yaw)) + Math.abs(off.pitch)) / 0.6);
    look.set(pose.x + Math.sin(baseYaw) * ahead, carY + (mode === 1 ? 1.0 : CAMERA.aimHeight), pose.z + Math.cos(baseYaw) * ahead);
    // The orbit turns around the car itself (same framing as the classic chase: distance back, height up).
    want.set(pose.x + Math.sin(yaw) * Math.cos(elev) * dist, carY + Math.sin(elev) * dist, pose.z + Math.cos(yaw) * Math.cos(elev) * dist);
    pivot.set(pose.x, carY + CAMERA.aimHeight, pose.z);

    // Rocks and walls pull the camera in at once; it eases back out when the way is clear.
    const hit = obstacleHit(solid, pivot, want, C.boxPad);
    const wantPull = hit < 1 ? Math.max(0.15, hit - 0.25 / dist) : 1;
    pull = wantPull < pull || first ? wantPull : pull + (wantPull - pull) * ease(C.release, dt);
    want.sub(pivot).multiplyScalar(pull).add(pivot);
    // Sand between the car and the camera lifts it at once and lets it down slowly.
    const needLift = terrainLift(grid, pivot, want, C.ground, C.samples);
    lift = needLift > lift || first ? needLift : lift + (needLift - lift) * ease(C.release, dt);
    want.y += lift;
    want.y = Math.max(want.y, sampleGrid(grid, grid.heights, want.x, want.z) + C.ground);

    camera.position.copy(want);
    if (opt('horizon')) camera.up.copy(WORLD_UP);
    else camera.up.copy(WORLD_UP).lerp(carUp, 0.35).normalize();
    camera.lookAt(look);
  }

  let shake = 0, shakeAt = 0;
  return {
    get mode() { return mode; },
    get free() { return held || isOff(); },
    get returning() { return returning; },
    get offsets() { return { ...off }; },
    setMode(m) {
      mode = ((Math.round(m) % CAMERA_MODES) + CAMERA_MODES) % CAMERA_MODES;
      first = true; returning = false; held = false;
      off.yaw = off.pitch = off.zoom = 0; vel.yaw = vel.pitch = vel.zoom = 0;
    },
    orbitBegin() { held = true; returning = false; vel.yaw = vel.pitch = vel.zoom = 0; dragYaw = dragPitch = 0; },
    orbitDrag(dx, dy, viewH) {
      const s = opt('sensitivity') / Math.max(1, viewH);
      const dYaw = -dx * s * O.yawPerScreen, dPitch = dy * s * O.pitchPerScreen * (opt('invertY') ? -1 : 1);
      off.yaw += dYaw; off.pitch += dPitch; dragYaw += dYaw; dragPitch += dPitch;
      if (!held) { sinceRelease = 0; returning = false; }
    },
    orbitZoom(factor) {
      if (seatMode() || !(factor > 0)) return;
      off.zoom = clamp(off.zoom - Math.log(factor), Math.log(O.zoomMin), Math.log(O.zoomMax));
      vel.zoom = 0;
      if (!held) { sinceRelease = 0; returning = false; }
    },
    // A crash throws the view about for a moment. k: how hard, 0..1.
    jolt(k) { shake = Math.max(shake, Math.min(1, k)); shakeAt = 0; },
    orbitEnd() { held = false; sinceRelease = 0; },
    update(pose, dt, info = {}) {
      dt = Math.max(1e-4, dt);
      q.set(pose.qx, pose.qy, pose.qz, pose.qw);
      fwd.set(0, 0, -1).applyQuaternion(q);
      carUp.set(0, 1, 0).applyQuaternion(q);
      stepOffsets(dt, info.speed ?? 0);
      if (seatMode()) seat(pose, info.seats); else chase(pose, dt, info);
      if (shake > 0.01) {
        const J = CAMERA.jolt, a = (shakeAt += dt) * J.hz * 2 * Math.PI;
        camera.position.y += Math.sin(a) * J.move * shake; camera.rotateZ(Math.sin(a * 0.73 + 1) * J.roll * shake);
        shake *= Math.exp(-J.fade * dt);
      }
      first = false;
    },
  };
}

// Frame the actual garage build beside the title. Use a separate camera so
// the menu crop never affects the driver's saved camera or its smoothing.
// half: the car's half length (m); groundAt(x, z): the sand's height, which the camera stays above.
export function createShowroomCamera(pose, half = 2.35, groundAt = () => -Infinity) {
  const cfg = SHOWROOM;
  const camera = new THREE.PerspectiveCamera(cfg.fov, 1, 0.1, 1200);
  function resize(aspect) {
    const frame = aspect >= 1.25 ? cfg.wide : cfg.tall;
    const distance = cfg.distance * Math.max(1, half / 2.35) * Math.max(frame.minScale, frame.width / aspect);
    const x = pose.x + distance * Math.sin(cfg.azimuth), z = pose.z - distance * Math.cos(cfg.azimuth);
    camera.position.set(x, Math.max(pose.y + cfg.height, groundAt(x, z) + cfg.clear), z);
    camera.lookAt(pose.x, pose.y + cfg.aimHeight, pose.z);
    camera.setViewOffset(aspect, 1, frame.offsetX * aspect, frame.offsetY, aspect, 1);
  }
  return { camera, resize };
}
