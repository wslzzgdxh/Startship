import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { createHardware } from './hardware.js';
import { createEngineInspection } from './engine-inspection.js';
import { createEffects } from './effects.js';
import { addEngineGlow } from './engine-glow.js';
import { createCabinCamera } from './cabin-camera.js';
import { structureViews } from './flight15-footage.js';
import { createFlight15Earth } from './flight15-earth.js';
import {
  flight15Times as T,
  flight15Spec as spec,
  sampleFlight15Track,
  flight15Engines,
  trackIntervalSpeed,
} from './flight15.js';
import { flight15VisualState, geographyForView } from './flight15-visual-state.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;

function satellites(ship) {
  const bus = new THREE.MeshStandardMaterial({ color: 0xaaa9a3, roughness: 0.44, metalness: 0.52 });
  const cells = new THREE.MeshStandardMaterial({ color: 0x25394c, roughness: 0.4, metalness: 0.53 });
  const group = new THREE.Group();
  const buses = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, 0.31, 3.2), bus, 26);
  const panels = new THREE.InstancedMesh(new THREE.BoxGeometry(2.1, 0.035, 3.03), cells, 26);
  buses.frustumCulled = panels.frustumCulled = false;
  group.add(buses, panels);
  ship.add(group);
  const object = new THREE.Object3D();
  return (t) => {
    group.visible = t >= T.deploy && t <= T.deployEnd + 720;
    if (!group.visible) return;
    let draw = 0;
    for (let i = 0; i < 26; i++) {
      // Individual deployment timestamps are unpublished. Distribute the
      // visual releases over the official interval; vehicles drift out of view.
      const elapsed = t - lerp(T.deploy, T.deployEnd, i / 25);
      if (elapsed < 0 || elapsed > 720) continue;
      object.position.set(
        4.55 * Math.sin(2.05) + elapsed * 0.21,
        29.8 - elapsed * 0.026,
        4.55 * Math.cos(2.05) - elapsed * 0.095,
      );
      object.rotation.set(elapsed * 0.0015, 2.05 + elapsed * 0.001, elapsed * 0.0013);
      object.updateMatrix();
      buses.setMatrixAt(draw, object.matrix);
      object.translateY(0.177);
      object.updateMatrix();
      panels.setMatrixAt(draw, object.matrix);
      draw++;
    }
    buses.count = panels.count = draw;
    buses.instanceMatrix.needsUpdate = panels.instanceMatrix.needsUpdate = true;
  };
}

function entryGlow(ship) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { strength: { value: 0 }, elapsed: { value: 0 } },
    vertexShader: `varying vec3 p,n,eye;
      void main(){p=position;vec4 mv=modelViewMatrix*vec4(position,1.);
      n=normalMatrix*normal;eye=-mv.xyz;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float strength,elapsed;varying vec3 p,n,eye;
      void main(){float rim=pow(1.-abs(dot(normalize(n),normalize(eye))),1.45);
      float windward=smoothstep(-.35,.8,dot(normalize(p.xz+vec2(.0001)),vec2(-.95,.31)));
      float rolls=.77+.12*sin(.64*p.y+12.*elapsed+.8*p.z)+.06*sin(1.38*p.y-6.*elapsed);
      gl_FragColor=vec4(mix(vec3(.96,.12,.016),vec3(1.,.49,.16),rim), strength*rolls*(.13+.86*rim)*windward);
      #include <colorspace_fragment>
      }`,
  });
  const profile = [
    [4.78, 0.2],
    [4.89, 10],
    [4.94, 28],
    [4.68, 33],
    [4.38, 36],
    [3.87, 39],
    [3.03, 43],
    [1.95, 46.5],
    [0.45, 49.7],
    [0.02, 50.5],
  ];
  const shell = new THREE.Mesh(
    new THREE.LatheGeometry(
      profile.map(([r, h]) => new THREE.Vector2(r, h)),
      52,
    ),
    material,
  );
  ship.add(shell);
  return (t, h) => {
    const intensity =
      smooth(t, T.entry, T.entry + 100) *
      (1 - smooth(t, T.catch - 500, T.catch - 215)) *
      (1 - smooth(h, 67000, 97000));
    shell.visible = intensity > 0.001;
    material.uniforms.strength.value = intensity;
    material.uniforms.elapsed.value = t;
  };
}

export function createFlight15World(mount) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setSize(3840, 2160, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  mount.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', 'Flight 15 三维任务视窗');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x7791ad);
  const defaultFov = 38;
  const observer = new THREE.PerspectiveCamera(defaultFov, 16 / 9, 0.25, 30000);
  const orbit = new OrbitControls(observer, renderer.domElement);
  orbit.enablePan = false;
  orbit.minDistance = 12;
  orbit.maxDistance = 1200;
  orbit.maxPolarAngle = Math.PI * 0.54;
  let dirty = true,
    disposed = false;
  const invalidate = () => {
    dirty = true;
  };
  orbit.addEventListener('change', invalidate);
  renderer.domElement.addEventListener('webglcontextrestored', invalidate);
  const crewView = createCabinCamera(renderer.domElement, invalidate);
  crewView.camera.aspect = observer.aspect;
  crewView.camera.updateProjectionMatrix();
  const manager = new THREE.LoadingManager(invalidate, invalidate);
  const { pad, ship, booster, cockpit, setArms, setFlightPose } = createHardware({
    version3: true,
    towerHeight: spec.tower.heightM,
  });
  ship.scale.y = spec.ship.heightM / 50;
  booster.scale.y = spec.booster.heightM / 71;
  const site = new THREE.Group();
  site.add(pad);
  scene.add(site, booster, ship);
  const updateEarth = createFlight15Earth(scene, site, manager);
  const fxGroup = new THREE.Group();
  const effects = createEffects(fxGroup);
  scene.add(fxGroup);
  const { inspection, update: inspectEngines } = createEngineInspection(booster, ship, cockpit);
  const boostGlow = addEngineGlow(booster, 'booster'),
    shipGlow = addEngineGlow(ship, 'ship');
  const deploy = satellites(ship),
    heat = entryGlow(ship);
  const ambient = new THREE.HemisphereLight(0xdce9f9, 0x8e7f70, 1.2);
  const sun = new THREE.DirectionalLight(0xffe5be, 3);
  const bounce = new THREE.DirectionalLight(0xb8cfe9, 0.54);
  bounce.position.set(35, 20, 85);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -112, right: 112, top: 120, bottom: -120, near: 1, far: 600 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.08;
  sun.shadow.mapSize.set(1536, 1536);
  scene.add(ambient, sun, sun.target, bounce);
  new HDRLoader(manager).load(import.meta.env.BASE_URL + 'assets/pad-reflections.hdr', (map) => {
    if (disposed) {
      map.dispose();
      return;
    }
    map.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = map;
    invalidate();
  });

  const anchor = v(0, 0, 0),
    previousTarget = v(0, 0, 0),
    center = v(0, 0, 0),
    offset = v(0, 0, 0);
  const catchEye = v(0.07, -0.075, 1),
    followEye = v(0, 0, 0),
    previousEye = v(0, 0, 0),
    cameraTurn = new THREE.Quaternion();
  let previousKey = '',
    previousFocus = '',
    previousScale = 1,
    reset = true,
    bearing = 0;
  const sight = v(0, 0, 0);
  function resetView() {
    reset = true;
    crewView.reset();
    invalidate();
  }
  function render(
    seconds,
    mode = 'wide',
    seat = 'commander',
    boardingTime = 0,
    force = false,
    monitor = 'booster',
    detail = null,
  ) {
    if (disposed || !mount.clientWidth) return false;
    const boarding = mode === 'boarding',
      cabin = mode === 'cabin' || boarding;
    const t = boarding ? T.start : THREE.MathUtils.clamp(seconds, T.start, T.catch);
    const inspecting = mode === 'engine';
    const preset = structureViews[detail];
    const key = mode + '/' + seat + '/' + t + '/' + (boarding ? boardingTime : inspecting ? monitor : detail);
    if (!dirty && key === previousKey && !force) return false;
    const state = flight15VisualState(t);
    const isShip =
      cabin || mode === 'ship' || t >= T.boosterOcean + 8 || (mode !== 'booster' && t >= T.boosterOcean + 5);
    const tracked = isShip ? state.ship : state.booster;
    const stacked = t < T.staging;
    const nearPad = stacked && t < 18,
      final = t > T.catch - 35 && isShip;
    const focus =
      mode + '/' + (cabin ? seat : inspecting ? monitor : (detail ?? (isShip ? 'ship' : 'booster')));
    // Subtract the tracked position before passing meshes to the GPU. This
    // preserves sub-centimetre precision for the cabin eye and the landing lugs.
    anchor.set(tracked.x, tracked.y, tracked.z);
    site.position.copy(anchor).multiplyScalar(-1);
    fxGroup.position.copy(site.position);
    site.visible = anchor.length() < 37000;
    const place = (mesh, body) => {
      mesh.position.set(body.x, body.y, body.z).sub(anchor);
      mesh.rotation.set(0, body.roll ?? 0, body.angle, 'ZYX');
    };
    place(booster, state.booster);
    place(ship, state.ship);
    ship.visible = stacked || isShip || ship.position.length() < 18000;
    booster.visible = t <= T.boosterOcean + 1 && (stacked || !isShip || booster.position.length() < 18000);
    setFlightPose(t, {
      finActivity: smooth(t, T.staging + 35, T.staging + 88),
      flapActivity: smooth(t, T.entry - 60, T.entry + 110) * (1 - smooth(t, T.flip, T.catch)),
    });
    setArms(1 - smooth(t, T.catch - 3, T.catch));
    cockpit.setBoarding(
      boarding ? boardingTime : null,
      mode === 'cabin' && ['commander', 'pilot'].includes(seat) ? seat : null,
    );
    const { booster: boostEng, ship: shipEng } = flight15Engines(t);
    boostGlow(t, boostEng);
    shipGlow(t, shipEng);
    deploy(t);
    heat(t, state.ship.y);
    effects.update(t, {
      booster: v(state.booster.x, state.booster.y, state.booster.z),
      ship: v(state.ship.x, state.ship.y, state.ship.z),
      seaLevel: -anchor.y,
      boosterAngle: state.booster.angle,
      shipAngle: state.ship.angle,
      boostPower: boostEng / 33,
      shipPower: shipEng / 6,
      water: t < 12 && !boarding ? smooth(t, -17, -12) * (1 - smooth(t, 4, 12)) : 0,
    });
    if (reset || focus !== previousFocus) {
      observer.fov = preset?.fov ?? defaultFov;
      observer.updateProjectionMatrix();
      orbit.enabled = !cabin;
      orbit.maxPolarAngle = inspecting ? Math.PI - 0.001 : Math.PI * 0.54;
      orbit.minDistance = inspecting ? 5 : 12;
      crewView.setActive(cabin);
    }
    const camera = cabin ? crewView.camera : observer;
    if (cabin) {
      const pose = boarding
        ? cockpit.boardingView(boardingTime)
        : seat === 'exterior'
          ? cockpit.exterior
          : seat === 'overview'
            ? cockpit.overview
            : (cockpit.seats[seat] ?? cockpit.seats.commander);
      crewView.place(ship, pose, !boarding && seat === 'exterior');
    } else if (inspecting) {
      inspection.environment = scene.environment;
      inspectEngines(t, monitor, boostEng, shipEng);
      if (reset || focus !== previousFocus) {
        orbit.target.set(0, 1, 0);
        observer.position.set(2, -18, 6);
        orbit.update();
      }
    } else {
      const release = smooth(t, T.staging, T.staging + 5);
      const ascent = smooth(t, 0, 12);
      const height = mode === 'wide' && !isShip ? lerp(lerp(55, 61, ascent), 33, release) : isShip ? 25 : 33;
      center.set(-height * Math.sin(tracked.angle), height * Math.cos(tracked.angle), 0);
      const towerFrame = final ? smooth(t, T.catch - 35, T.catch - 4) : 0;
      // Include both tower arms and the contact point on the ship at recovery.
      center.lerp(v(-10, 25, 0), towerFrame);
      if (preset) center.fromArray(preset.center);
      const size =
        preset?.distance ??
        (mode === 'wide'
          ? lerp(lerp(lerp(245, 228, ascent), 148, release), 153, towerFrame)
          : isShip
            ? lerp(101, 107, towerFrame)
            : 140);
      // Ease into a side elevation so the retracted bridge stays clear of
      // the ship in projection. Rotate the existing orbit by the change in
      // framing to preserve a user's relative viewing angle and zoom.
      if (preset) followEye.fromArray(preset.eye);
      else followEye.set(0.51, lerp(0.095, 0.27, smooth(t, 10, 26)), 1).lerp(catchEye, towerFrame);
      followEye.normalize();
      if (reset || focus !== previousFocus) {
        offset.copy(followEye).multiplyScalar(size);
      } else {
        offset
          .copy(observer.position)
          .sub(previousTarget)
          .multiplyScalar(size / previousScale);
        if (isShip && !preset) offset.applyQuaternion(cameraTurn.setFromUnitVectors(previousEye, followEye));
      }
      previousEye.copy(followEye);
      orbit.target.copy(center);
      observer.position.copy(center).add(offset);
      if (preset) {
        // Let long lenses look up from ground level without orbiting through the pad.
        orbit.maxPolarAngle = Math.acos(
          THREE.MathUtils.clamp((2 - anchor.y - center.y) / offset.length(), -1, 0),
        );
      }
      orbit.update();
      previousTarget.copy(center);
      previousScale = size;
    }
    const geo = geographyForView(t, tracked, isShip);
    // Include camera separation from the tracked body when viewing from the tower.
    const heightKm = (anchor.y + camera.position.y) / 1000;
    const returning = isShip && t > T.entry;
    const localSun = updateEarth(t, geo, heightKm, returning);
    const daylight = smooth(localSun.y, -0.14, 0.18);
    // Diffuse light under the return cloud deck, visible in both tower views.
    const overcast = returning ? 1 - smooth(heightKm, 1.9, 3.1) : 0;
    scene.environmentIntensity = lerp(0.8, 0.36, overcast);
    ambient.intensity = lerp(0.45, 1.22, daylight);
    sun.color.setRGB(
      1,
      lerp(0.68, 0.93, smooth(localSun.y, 0, 0.6)),
      lerp(0.48, 0.86, smooth(localSun.y, 0, 0.6)),
    );
    sun.intensity = lerp(0.26, 3, daylight) * (1 - 0.81 * overcast);
    sun.castShadow = site.visible && anchor.length() < 2500;
    sun.target.position.set(0, nearPad ? 52 : 18, 0);
    sun.position.copy(localSun).multiplyScalar(290).add(sun.target.position);
    // Match the ground display's position-derived average, never the zero-filled speed column.
    const fix = sampleFlight15Track(t);
    cockpit.update(t, {
      shipAngle: state.ship.angle,
      shipEngines: shipEng,
      estimatedSpeed: true,
      shipSpeed: trackIntervalSpeed(t),
      shipAlt: fix ? Math.round(fix.altitudeKm) : null,
    });
    camera.getWorldDirection(sight);
    bearing = THREE.MathUtils.radToDeg(Math.atan2(sight.x, -sight.z));
    renderer.render(inspecting ? inspection : scene, camera);
    previousKey = key;
    previousFocus = focus;
    reset = false;
    dirty = false;
    return true;
  }
  return {
    render,
    resetView,
    getBearing: () => bearing,
    dispose() {
      disposed = true;
      orbit.dispose();
      renderer.domElement.removeEventListener('webglcontextrestored', invalidate);
      const geometries = new Set(),
        materials = new Set(),
        textures = new Set();
      for (const root of [scene, inspection])
        root.traverse((o) => {
          if (o.geometry) geometries.add(o.geometry);
          if (o.material)
            for (const m of [].concat(o.material)) {
              materials.add(m);
              for (const value of Object.values(m)) if (value?.isTexture) textures.add(value);
              for (const uniform of Object.values(m.uniforms || {}))
                if (uniform.value?.isTexture) textures.add(uniform.value);
            }
        });
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const texture of textures) texture.dispose();
      scene.environment?.dispose();
      sun.shadow.map?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
