import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createHardware, createPayloadRack } from './hardware.js';
import { createEnvironment } from './environment.js';
import { createEffects } from './effects.js';
import { createFlightFX } from './flightfx.js';
import { createCabinCamera } from './cabin-camera.js';
import { addEngineGlow } from './engine-glow.js';
import { CATCH, STAGING, sample } from './mission.js';
import { geoAt, launchSiteFrame } from './geography.js';

const clamp = THREE.MathUtils.clamp;
const v = (x, y, z) => new THREE.Vector3(x, y, z);
export function createWorld(mount) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  mount.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', '可旋转、可缩放的 Starship 与发射场三维模型');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.2, 60000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.minDistance = 8;
  controls.maxDistance = 1200;
  controls.rotateSpeed = 0.65;
  controls.zoomSpeed = 0.85;
  let dirty = true,
    lastTime = NaN,
    previousFocus = null;
  const invalidate = () => {
    dirty = true;
  };
  controls.addEventListener('change', invalidate);
  THREE.DefaultLoadingManager.onLoad = invalidate;
  THREE.DefaultLoadingManager.onProgress = invalidate;
  renderer.domElement.addEventListener('webglcontextrestored', invalidate);
  const crewView = createCabinCamera(renderer.domElement, invalidate);
  const sight = new THREE.Vector3();
  const { pad, booster, ship, cockpit, setArms, setFlightPose } = createHardware();
  const site = new THREE.Group();
  site.add(pad);
  scene.add(site, booster, ship);
  const env = createEnvironment(scene, renderer, site);
  const effects = createEffects(scene);
  const flightFX = createFlightFX(scene);
  // A detached visual copy follows its own brief track after boostback.
  const ringRelease = 224;
  const ring = booster.userData.hotRing;
  const freeRing = ring.clone();
  let releaseAngle;
  const releasePoint = new THREE.Vector3(), releaseDrift = new THREE.Vector3();
  function updateReleasePose() {
    const state = sample(ringRelease);
    const base = v(...state.booster);
    releaseAngle = state.boosterAngle;
    releasePoint.copy(ring.position).applyAxisAngle(v(0, 0, 1), releaseAngle).add(base);
    releaseDrift.fromArray(sample(ringRelease + 1).booster).sub(base);
  }
  updateReleasePose();
  freeRing.visible = false;
  scene.add(freeRing);
  const inspection = new THREE.Scene();
  inspection.background = new THREE.Color(0x222b31);
  inspection.add(new THREE.HemisphereLight(0xf7f9ff, 0xc7beb0, 2.2));
  const workLight = new THREE.DirectionalLight(0xffdfad, 3);
  workLight.position.set(15, -40, 15);
  inspection.add(workLight);
  const detailBooster = booster.clone(),
    detailShip = ship.clone();
  detailBooster.position.set(0, 0, 0);
  detailShip.position.set(0, 0, 0);
  const boosterBells = addEngineGlow(booster, 'booster'),
    shipBells = addEngineGlow(ship, 'ship');
  const inspectionBoosterBells = addEngineGlow(detailBooster, 'booster'),
    inspectionShipBells = addEngineGlow(detailShip, 'ship');
  let rack;
  inspection.add(detailBooster, detailShip);
  const grid = new THREE.GridHelper(100, 50, 0x56636a, 0x343e44);
  grid.rotation.x = Math.PI / 2;
  grid.position.z = -9;
  inspection.add(grid);
  let cameraMode = 'wide',
    station = 'commander',
    inspectStage = 'booster',
    reframe = true,
    previousTarget = null,
    previousCatchOffset = null;
  const framingRotation = new THREE.Quaternion();
  const oldHeading = new THREE.Vector3(), newHeading = new THREE.Vector3();
  let width = 0,
    height = 0;
  const observer = new ResizeObserver(() => {
    const w = mount.clientWidth,
      h = mount.clientHeight;
    if (!w || !h) return;
    if (w === width && h === height) return;
    invalidate();
    width = w;
    height = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    crewView.camera.aspect = w / h;
    crewView.camera.updateProjectionMatrix();
  });
  observer.observe(mount);
  return {
    setCamera(which) {
      cameraMode = which;
      controls.enabled = which !== 'cabin';
      crewView.setActive(which === 'cabin');
      reframe = true;
      previousTarget = null;
      invalidate();
    },
    setCrewStation(which) {
      station = which;
      crewView.reset();
    },
    setStage(which) {
      if (inspectStage !== which && cameraMode === 'engine') reframe = true;
      inspectStage = which;
      invalidate();
    },
    forceFrame() {
      reframe = true;
      invalidate();
    },
    invalidateDynamics() {
      updateReleasePose();
      invalidate();
    },
    render(t, s) {
      if (!mount.clientWidth || (lastTime === t && !dirty)) return;
      booster.position.fromArray(s.booster);
      ship.position.fromArray(s.ship);
      booster.rotation.z = s.boosterAngle;
      ship.rotation.set(0, Math.PI * THREE.MathUtils.smoothstep(t, 2000, 2850), s.shipAngle, 'ZYX');
      setFlightPose(t);
      setArms(s.arms);
      boosterBells(t, s.boosterEngines);
      shipBells(t, s.shipEngines);
      inspectionBoosterBells(t, s.boosterEngines);
      inspectionShipBells(t, s.shipEngines);
      const sinceRelease = t - ringRelease;
      ring.visible = sinceRelease < 0;
      freeRing.visible = sinceRelease >= 0 && sinceRelease < 38;
      if (freeRing.visible) {
        freeRing.position.copy(releasePoint).addScaledVector(releaseDrift, sinceRelease);
        freeRing.position.y -= 0.22 * sinceRelease * sinceRelease;
        freeRing.position.z -= 0.9 * sinceRelease;
        freeRing.rotation.set(0.11 * sinceRelease, 0, releaseAngle + 0.14 * sinceRelease);
      }
      const inspectionMode = ['engine', 'rack'].includes(cameraMode);
      const inCabin = cameraMode === 'cabin';
      const activeCamera = inCabin ? crewView.camera : camera;
      const target = v(0, 0, 0),
        offset = v(0, 0, 0);
      let focus, catchOffset = null;
      if (inCabin) {
        const exterior = station === 'exterior';
        crewView.place(ship, exterior ? cockpit.exterior : cockpit.seats[station], exterior);
        focus = 'cabin';
      } else if (inspectionMode) {
        inspection.environment = scene.environment;
        detailBooster.visible = cameraMode === 'engine' && inspectStage === 'booster';
        detailShip.visible = cameraMode === 'engine' && inspectStage === 'ship';
        if (cameraMode === 'rack' && !rack) {
          rack = createPayloadRack();
          inspection.add(rack);
        }
        if (rack) rack.visible = cameraMode === 'rack';
        target.set(0, cameraMode === 'rack' ? 3 : 1, 0);
        if (cameraMode === 'engine') offset.set(2, -19, 6);
        else offset.set(11, 6, 13);
        focus = 'inspect';
        controls.maxPolarAngle = Math.PI - 0.001;
        controls.minDistance = 5;
      } else {
        controls.maxPolarAngle = Math.PI * 0.505;
        controls.minDistance = 16;
        const broad = cameraMode === 'wide';
        if (broad && t < 18) {
          const u = clamp(Math.max(0, t) / 18, 0, 1);
          target.set(-4, 72 + (s.booster[1] - 17) * 0.7, 0);
          offset.set(97, 12 + u * 12, 236);
          focus = 'pad';
        } else if (broad && t >= 395 && t < 440) {
          // Open up the chase shot to include the tower as the booster arrives.
          const headX = booster.position.x - 71 * Math.sin(s.boosterAngle);
          const headY = booster.position.y + 71 * Math.cos(s.boosterAngle);
          const upper = Math.max(152, headY + 8);
          const lower = Math.min(92, booster.position.y - 12);
          const towerTarget = v((headX - 19) / 2, (upper + lower) / 2, booster.position.z / 2);
          const span = Math.max(upper - lower, (Math.abs(headX + 19) + 24) / camera.aspect);
          const distance = 0.64 * span / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
          const approach = THREE.MathUtils.smoothstep(t, 395, 402);
          target.copy(booster.position);
          target.x -= 34 * Math.sin(s.boosterAngle);
          target.y += 34 * Math.cos(s.boosterAngle);
          target.lerp(towerTarget, approach);
          offset.set(75, 24, 168).lerp(v(0.38, 0.025, 0.92).setLength(distance), approach);
          catchOffset = offset;
          focus = 'tower';
        } else {
          const followShip = cameraMode === 'ship' || (broad && t >= 440);
          const angle = followShip ? s.shipAngle : s.boosterAngle;
          const center = followShip ? 24 : broad && t < 165 ? 53 : 34;
          target.copy(followShip ? ship.position : booster.position);
          target.x -= Math.sin(angle) * center;
          target.y += Math.cos(angle) * center;
          if (broad && t < 165) offset.set(95, 22, 232);
          else if (broad) offset.set(75, 24, 168);
          else if (followShip) offset.set(47, 7, 98);
          else offset.set(54, 12, 125);
          focus = followShip ? 'ship' : 'booster';
          if (broad && focus === 'booster' && t >= 165) catchOffset = offset;
        }
      }
      // Move both the orbit center and eye by the same amount to preserve the user's angle and zoom.
      if (!inCabin) {
        const followFocus = focus === 'tower' ? 'booster' : focus;
        if (reframe || !previousTarget || followFocus !== previousFocus) {
          camera.position.copy(target).add(offset);
          reframe = false;
        } else {
          camera.position.add(target.clone().sub(previousTarget));
          if (catchOffset && previousCatchOffset && !catchOffset.equals(previousCatchOffset)) {
            oldHeading.copy(previousCatchOffset).normalize();
            newHeading.copy(catchOffset).normalize();
            framingRotation.setFromUnitVectors(oldHeading, newHeading);
            camera.position.sub(target).applyQuaternion(framingRotation)
              .multiplyScalar(catchOffset.length() / previousCatchOffset.length()).add(target);
          }
        }
        controls.target.copy(target);
        previousCatchOffset = catchOffset;
        previousTarget = target;
        previousFocus = followFocus;
        controls.update();
      }
      if (inspectionMode) renderer.render(inspection, camera);
      else {
        const stage = inCabin || focus === 'ship' ? 'ship' : 'booster';
        const geo = geoAt(t, stage);
        // Until separation, both cameras view the same stack above the same pad.
        const anchor = t <= STAGING ? s.booster : s[stage];
        const { offset, cameraHeightKm, viewGeo } = launchSiteFrame(geo, anchor, activeCamera.position);
        site.position.fromArray(offset);
        // The DEM includes a 47.5 km apron of distant haze around the surveyed area.
        site.visible = site.position.distanceTo(activeCamera.position) < activeCamera.far + 68000;
        if (stage === 'ship' && t >= CATCH) booster.position.add(site.position);
        booster.visible = stage !== 'ship' || t < CATCH || site.visible;
        cockpit.update(t, s);
        env.update(activeCamera, cameraHeightKm);
        effects.update(t, { ...s, booster: booster.position, ship: ship.position });
        flightFX.update(t, s, activeCamera, stage, viewGeo, cameraHeightKm);
        renderer.render(scene, activeCamera);
      }
      lastTime = t;
      dirty = false;
      let bearing = controls.getAzimuthalAngle();
      if (inCabin) {
        activeCamera.getWorldDirection(sight);
        bearing = Math.atan2(sight.x, -sight.z);
      }
      return {
        bearing: THREE.MathUtils.radToDeg(bearing),
        focus,
        drawCalls: renderer.info.render.calls,
      };
    },
  };
}
