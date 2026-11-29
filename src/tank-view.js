import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createVolumeSolver } from './tank-volume.js';
import { addBoosterInterior } from './booster-interior.js';
import { RING_RELEASE } from './mission.js';
import { layouts, radius, cap, workingFill, tankProfile } from './tank-layout.js';

const TAU = Math.PI * 2;
const cyan = 0x38cbf0;
const amber = 0xffa958;

// Render the two pieces of the liquid boundary. The free surface is a wave
// along its own tangent and is trimmed to the curved vessel. The vessel skin
// is trimmed by exactly the same interface, including at vertical or inverted
// orientations. The physical boundary stays closed without dividing by n.y.
function createTankVolume(radius, height, cap, color, booster, inwardFloor) {
  const tank = new THREE.Group();
  const stem = height / 2 - cap;
  const solve = createVolumeSolver(radius, height, cap, { inwardFloor });
  const skin = revolved(tankProfile(radius, height, cap, inwardFloor), 80);
  const patch = new THREE.PlaneGeometry(2, 2, 64, 1);
  skin.setAttribute('freeFace', new THREE.Float32BufferAttribute(new Float32Array(skin.attributes.position.count), 1));
  patch.setAttribute('freeFace', new THREE.Float32BufferAttribute(new Float32Array(patch.attributes.position.count).fill(1), 1));
  // A flat cut face closes the liquid volume where the overview removes its near half.
  const surfaces = [skin, patch];
  if (booster) {
    const section = new THREE.PlaneGeometry(2 * radius, height);
    section.setAttribute('freeFace', new THREE.Float32BufferAttribute(new Float32Array(4).fill(2), 1));
    surfaces.push(section);
  }
  const geometry = mergeGeometries(surfaces);
  surfaces.forEach((surface) => surface.dispose());
  const uniforms = {
    cutaway: { value: false }, inwardFloor: { value: inwardFloor },
    radius: { value: radius }, cap: { value: cap }, stem: { value: stem },
    level: { value: 0 }, halfSpan: { value: radius }, up: { value: new THREE.Vector2(0, 1) },
    modes: { value: new THREE.Vector2() }, dye: { value: new THREE.Color(color) },
  };
  const surface = `
    uniform float radius, cap, stem, level, halfSpan;
    uniform vec2 up, modes;
    const float pi = 3.14159265;
    vec2 tangent() { return vec2(up.y, -up.x); }
    float displacement(float s) {
      float k = pi * s / halfSpan;
      return radius * (modes.x * sin(k/2.) + modes.y * cos(k));
    }`;
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute float freeFace;
      varying float vFace;
      varying vec3 point, skinNormal;
      ${surface}
      void main() {
        vFace = freeFace;
        skinNormal = normal;
        point = position;
        if (freeFace > .5 && freeFace < 1.5) {
          float s = position.x * halfSpan;
          point.xy = tangent()*s + up*(level + displacement(s));
          point.z = -position.y*radius;
        }
        gl_Position = projectionMatrix*modelViewMatrix*vec4(point,1.);
      }`,
    fragmentShader: `
      uniform vec3 dye;
      uniform bool inwardFloor, cutaway;
      uniform mat4 modelMatrix;
      varying float vFace;
      varying vec3 point, skinNormal;
      ${surface}
      void main() {
        float s = dot(tangent(), point.xy);
        float elevation = dot(up, point.xy) - level - displacement(s);
        bool section = vFace > 1.5;
        if ((section && !cutaway) || (!section && cutaway && point.z > 0.)) discard;
        float dome = max(0., (inwardFloor ? point.y : abs(point.y))-stem)/cap;
        float wall = dot(point.xz,point.xz)/(radius*radius) + dome*dome;
        bool free = vFace > .5 && !section;
        if (section || free) {
          float r2 = dot(point.xz, point.xz) / (radius * radius);
          float bottom = -stem - cap + cap * sqrt(max(0., 1.-r2));
          if (wall > 1. || (inwardFloor && point.y < bottom)) discard;
        }
        if (!free && elevation > 0.) discard;
        vec3 localNormal = normalize(skinNormal);
        if (free) {
          float k = pi*s/halfSpan;
          float slope = radius*pi/halfSpan*(.5*modes.x*cos(k/2.) - modes.y*sin(k));
          localNormal = normalize(vec3(up - tangent()*slope, 0.));
        }
        vec3 N = normalize(mat3(modelMatrix)*localNormal);
        vec3 eye = vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
        float lit = max(0.,dot(N,normalize(vec3(-.43,.76,.49))));
        float fresnel = pow(1. - clamp(abs(dot(N,eye)),0.,1.), 2.4);
        float band = exp(-pow((dot(N,normalize(vec3(-.63,.05,.78))) - .98)/.055,2.));
        vec3 rgb = dye*(.22+.54*lit) + vec3(.09,.14,.16)*fresnel;
        rgb += (.18*dye + vec3(.10,.11,.12))*band;
        if (free) {
          vec3 lamp = vec3(up*7. - tangent()*2.3, -7.) - vec3(point.xy-up*level, point.z);
          vec3 softbox = normalize(mat3(modelMatrix)*lamp);
          float glint = pow(max(0.,dot(N, normalize(eye+softbox))), 34.);
          rgb = mix(dye*(.66+.28*lit), vec3(.86,.95,1.), min(.92,.15+.40*fresnel+.62*glint));
          rgb += vec3(.13,.15,.16)*smoothstep(.82,1.,wall)*(.3+.7*glint);
        } else {
          float edge = 1. - smoothstep(.003*radius,.037*radius, -elevation);
          rgb = mix(rgb,mix(dye,vec3(.92,1.,1.),.58), edge*.92);
        }
        gl_FragColor = vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const liquidMesh = new THREE.Mesh(geometry, material);
  liquidMesh.frustumCulled = false;
  tank.add(liquidMesh);
  function update(fraction, state) {
    const result = solve(fraction * workingFill, state.normal, state.modes);
    uniforms.level.value = result.level;
    uniforms.halfSpan.value = result.halfSpan;
    uniforms.up.value.fromArray(state.normal);
    uniforms.modes.value.fromArray(state.modes);
    liquidMesh.visible = fraction > 0;
    return result.anchor;
  }
  return { tank, liquidMesh, update, cutaway: uniforms.cutaway };
}

function revolved(profile, n = 48) {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    n,
  );
}

function addShipHeaderTanks(body) {
  function reservoir(y, profile, color) {
    const shell = new THREE.Mesh(
      revolved(profile),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.32, depthWrite: false }),
    );
    shell.position.y = y;
    shell.renderOrder = 2;
    body.add(shell);

    const fillProfile = profile.filter(([, height]) => height <= 0);
    fillProfile.push([0, 0]);
    const fill = new THREE.Mesh(revolved(fillProfile), new THREE.MeshStandardMaterial({ color }));
    fill.position.y = y;
    body.add(fill);
  }

  function transferLine(points, color) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0.6)));
    body.add(new THREE.Mesh(
      new THREE.TubeGeometry(curve, 40, 0.14, 8),
      new THREE.MeshBasicMaterial({ color }),
    ));
  }

  reservoir(43.5, [[0, -1.65], [0.84, -1.42], [1.45, -0.82], [1.55, 0], [1.24, 0.9], [0.63, 2], [0, 2.25]], cyan);
  reservoir(37.6, [[0, -1.48], [0.95, -1.12], [1.35, -0.6], [1.47, 0], [1.35, 0.6], [0.95, 1.12], [0, 1.48]], amber);
  transferLine([[1.1, 42.6], [2.23, 40], [3.32, 34], [3.56, 22], [3.56, 8], [2.85, 6], [0.85, 5.7]], cyan);
  transferLine([[1.27, 37.6], [2.26, 36.9], [2.83, 34.6], [3, 29]], amber);
}

function createStage(stage) {
  const booster = stage === 'booster';
  const layout = layouts[stage];
  const height = layout.length;
  const root = new THREE.Group(),
    body = new THREE.Group();
  root.add(body);
  body.position.y = -height / 2;
  const edges = [],
    details = [];
  function line(a, b) {
    edges.push(...a, ...b);
  }
  function ring(r, y, steps = 56) {
    for (let i = 0; i < steps; i++) {
      const a = (TAU * i) / steps,
        b = (TAU * (i + 1)) / steps;
      line([r * Math.cos(a), y, r * Math.sin(a)], [r * Math.cos(b), y, r * Math.sin(b)]);
    }
  }
  function band(r, y, h) {
    details.push(new THREE.CylinderGeometry(r, r, h, 48, 1, true).translate(0, y, 0));
  }
  const profile = booster
    ? [
        [4.5, 1.65],
        [4.5, 67.6],
        [4.15, 68.05],
        [0, 68.55],
      ]
    : [
        [4.5, 0.45],
        [4.5, 29],
        [4.4, 33],
        [4.0, 37],
        [3.32, 41],
        [2.41, 44.5],
        [1.33, 47.5],
        [0.39, 49.35],
        [0, 50],
      ];
  const glass = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    vertexShader: `varying vec3 n, ray; varying float h;
      void main(){vec4 mv=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal);
      ray=vec3(0.,0.,1.); h=position.y; gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec3 n, ray; varying float h;
      void main(){float rim=pow(1.-abs(dot(normalize(n),ray)),2.6);
        float d=abs(fract(h/1.83+.5)-.5); float aa=max(fwidth(h/1.83),.001);
        float seam=1.-smoothstep(.004,.004+aa,d);
        gl_FragColor=vec4(mix(vec3(.31,.46,.53),vec3(.72,.85,.88),rim),
          .046+.58*rim+.13*seam);
        #include <colorspace_fragment>
      }`,
  });
  const shell = new THREE.Mesh(revolved(profile), glass);
  shell.renderOrder = 3;
  body.add(shell);

  let hotRing;
  if (booster) {
    band(4.5, 2.7, 1.2);
    hotRing = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x859aa4, side: THREE.DoubleSide });
    for (const y of [68.05, 70.35]) {
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(4.52, 4.52, 0.58, 48, 1, true), metal);
      rim.position.y = y;
      hotRing.add(rim);
    }
    const struts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 2.15, 0.18), metal, 28);
    const node = new THREE.Object3D();
    for (let i = 0; i < struts.count; i++) {
      const a = TAU * i / struts.count;
      node.position.set(4.45 * Math.sin(a), 69.2, 4.45 * Math.cos(a));
      node.rotation.set(0, a, i % 2 ? 0.13 : -0.13, 'YXZ');
      node.updateMatrix();
      struts.setMatrixAt(i, node.matrix);
    }
    hotRing.add(struts);
    body.add(hotRing);
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Object3D();
      fin.rotation.y = 0.34 + (i * Math.PI) / 2;
      fin.updateMatrix();
      // Deployed lattice fins, with the grid enclosed by a heavier outer frame.
      const frame = [
        [4.2, 62.3, -1.28],
        [7.8, 62.9, -1.28],
        [7.8, 62.9, 1.28],
        [4.2, 62.3, 1.28],
      ];
      const point = (p) => new THREE.Vector3(...p).applyMatrix4(fin.matrix).toArray();
      frame.forEach((p, j) => line(point(p), point(frame[(j + 1) % 4])));
      for (let j = 1; j < 7; j++) {
        const x = 4.2 + (3.6 * j) / 7,
          y = 62.3 + (0.6 * j) / 7;
        line(point([x, y, -1.28]), point([x, y, 1.28]));
      }
      for (let j = 1; j < 5; j++) {
        const z = -1.28 + (j * 2.56) / 5;
        line(point([4.2, 62.3, z]), point([7.8, 62.9, z]));
      }
    }
  } else {
    for (const side of [-1, 1]) {
      for (const polygon of [
        [
          [4.25, 1],
          [8.45, 0.7],
          [8.42, 3.5],
          [7.25, 7.4],
          [4.28, 14.5],
        ],
        [
          [4.18, 34.6],
          [6.6, 34.4],
          [6.6, 35.9],
          [5.7, 38.4],
          [3.38, 42.45],
        ],
      ]) {
        const shape = new THREE.Shape(polygon.map(([r, y]) => new THREE.Vector2(side * r, y)));
        const flap = new THREE.ExtrudeGeometry(shape, {
          depth: 0.34,
          bevelEnabled: false,
        }).translate(0, 0, -0.17);
        details.push(flap);
        polygon.forEach(([r, y], j) => {
          const [r2, y2] = polygon[(j + 1) % polygon.length];
          line([side * r, y, 0.18], [side * r2, y2, 0.18]);
        });
      }
    }
    for (const [r, y, h] of [
      [4.48, 1.1, 1.2],
      [4.51, 3.5, 0.26],
      [4.49, 29.75, 0.24],
    ])
      band(r, y, h);
    for (const a of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
      for (let i = 2; i < profile.length; i++) {
        const [r, y] = profile[i - 1],
          [r2, y2] = profile[i];
        line([r * Math.cos(a), y, r * Math.sin(a)], [r2 * Math.cos(a), y2, r2 * Math.sin(a)]);
      }
    }
  }
  for (const [count, orbit, r] of booster
    ? [
        [20, 3.55, 0.5],
        [10, 2.16, 0.5],
        [3, 0.72, 0.49],
      ]
    : [
        [3, 2.65, 1.08],
        [3, 1.0, 0.57],
      ]) {
    for (let i = 0; i < count; i++) {
      const a = (TAU * i) / count + (orbit < 1.2 ? 0.6 : 0);
      const nozzle = revolved(
        [
          [r, 0],
          [r * 0.94, 0.42],
          [r * 0.52, 1.06],
          [r * 0.43, 1.65],
          [r * 0.68, 1.98],
        ],
        14,
      );
      details.push(nozzle.translate(orbit * Math.cos(a), 0.1, orbit * Math.sin(a)));
    }
  }
  const geometries = details.map((g) => (g.index ? g.toNonIndexed() : g));
  const structure = new THREE.Mesh(
    mergeGeometries(geometries),
    new THREE.MeshStandardMaterial({
      color: 0x859aa4,
      roughness: 0.42,
      metalness: 0.38,
      side: THREE.DoubleSide,
    }),
  );
  body.add(structure);
  for (const g of new Set([...geometries, ...details])) g.dispose();

  function tank(bounds, color, layer, inwardFloor = false) {
    const [bottom, top] = bounds;
    const h = top - bottom;
    const vessel = createTankVolume(radius, h, cap, color, booster, inwardFloor);
    const center = (bottom + top) / 2;
    vessel.tank.position.y = center;
    body.add(vessel.tank);
    // The inset isolates this tank. External fins and the other liquid would
    // otherwise obscure its surface near a full or nearly empty working load.
    vessel.liquidMesh.layers.enable(layer);
    const wall = new THREE.Mesh(revolved(tankProfile(radius + 0.015, h, cap, inwardFloor)), glass);
    wall.layers.set(layer);
    wall.renderOrder = 3;
    vessel.tank.add(wall);
    // Meridians follow the dished heads; only the two weld rings encircle the cylinder.
    for (const sign of [-1, 1]) {
      if (inwardFloor && sign < 0) continue; // The oxygen tank owns the shared dome outline.
      const base = center + sign * (h / 2 - cap);
      ring(radius, base);
      for (let n = 0; n < 8; n++) {
        const a = (TAU * n) / 8;
        for (let j = 0; j < 9; j++) {
          const domePoint = (k) => {
            const phi = (k * Math.PI) / 18,
              r = radius * Math.cos(phi);
            return [r * Math.cos(a), base + sign * cap * Math.sin(phi), r * Math.sin(a)];
          };
          line(domePoint(j), domePoint(j + 1));
        }
      }
    }
    return vessel;
  }
  const oxygen = tank(layout.oxygen, cyan, 2),
    methane = tank(layout.methane, amber, 1, booster);
  const interior = booster ? addBoosterInterior(body) : null;
  if (!booster) addShipHeaderTanks(body);
  for (const [r, y] of booster
    ? [
        [4.52, 2.05],
        [4.52, 3.4],
        [4.52, 67.5],
      ]
    : [
        [4.52, 0.52],
        [4.5, 3.65],
        [4.49, 29.8],
        [3.98, 37],
      ])
    ring(r, y);
  // Two longitudinal welds catch the light around the transparent cutaway.
  const sectionTop = booster ? 66.8 : 29.8;
  for (const a of [-1.33, 1.41]) {
    const x = 4.5 * Math.sin(a),
      z = 4.5 * Math.cos(a);
    line([x, 2, z], [x, sectionTop, z]);
  }
  const lineGeometry = new THREE.BufferGeometry();
  lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(edges, 3));
  const outlines = new THREE.LineSegments(
    lineGeometry,
    new THREE.LineBasicMaterial({
      color: 0xa9c5ce,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  outlines.renderOrder = 4;
  body.add(outlines);
  return { root, body, oxygen, methane, height, hotRing, interior };
}

export function createTankView(mount) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.autoClear = false;
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' });
  canvas.setAttribute('role', 'img');
  mount.append(canvas);

  let detail;
  const frame = document.createElement('div');
  frame.className = 'tank-detail-frame';
  const label = document.createElement('span');
  label.className = 'tank-detail-label';
  const zoom = document.createElement('span');
  zoom.className = 'tank-detail-zoom';
  frame.append(label, zoom);
  mount.append(frame);

  const scene = new THREE.Scene();
  const fill = new THREE.HemisphereLight(0xe2f3ff, 0x536571, 2.1);
  fill.layers.enableAll();
  scene.add(fill);
  const key = new THREE.DirectionalLight(0xffeedb, 2.2);
  key.layers.enableAll();
  key.position.set(-5, 7, 9);
  scene.add(key);
  const models = { booster: createStage('booster'), ship: createStage('ship') };
  scene.add(models.booster.root, models.ship.root);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.2, 600);
  const detailCamera = camera.clone();
  const eye = new THREE.Vector3(0.25, 0.13, 1).normalize();
  const detailEye = new THREE.Vector3();
  const center = new THREE.Vector3(),
    target = new THREE.Vector3(),
    axis = new THREE.Vector3(0, 1, 0);
  const guideScene = new THREE.Scene(),
    guideCamera = camera.clone();
  const guideGeometry = new THREE.BufferGeometry();
  const guidePoints = new THREE.BufferAttribute(new Float32Array(9), 3);
  guideGeometry.setAttribute('position', guidePoints);
  const guide = new THREE.Line(
    guideGeometry,
    new THREE.LineBasicMaterial({
      color: 0x7ca4b1,
      transparent: true,
      opacity: 0.66,
      depthTest: false,
    }),
  );
  guide.frustumCulled = false;
  guideScene.add(guide);
  let last = null,
    width = 0,
    height = 0;

  function frustum(cam, w, h) {
    cam.left = -w / 2;
    cam.right = w / 2;
    cam.top = h / 2;
    cam.bottom = -h / 2;
    cam.updateProjectionMatrix();
  }
  function draw() {
    if (!last || !width || !height) return;
    const { stage, liquid, time } = last;
    const isBooster = stage === 'booster';
    const selected = !isBooster && detail === 'aft' ? 'methane' : detail;
    const aft = selected === 'aft';
    const detailLabel = aft ? '尾部剖面' : selected === 'oxygen' ? '液氧液面' : '甲烷液面';
    if (label.textContent !== detailLabel) {
      label.textContent = detailLabel;
      canvas.setAttribute('aria-label', '贮箱纵剖，右侧放大' + detailLabel);
    }
    const current = models[stage];
    models.booster.root.visible = stage === 'booster';
    models.ship.root.visible = stage === 'ship';
    if (isBooster) current.hotRing.visible = time < RING_RELEASE;
    current.oxygen.cutaway.value = current.methane.cutaway.value = isBooster;
    current.root.rotation.z = liquid.bodyAngle;
    current.root.updateMatrixWorld(true);
    const oxygenAnchor = current.oxygen.update(liquid.fraction, liquid.oxygen);
    const methaneAnchor = current.methane.update(liquid.fraction, liquid.methane);
    const surfaceAnchor = selected === 'oxygen' ? oxygenAnchor : methaneAnchor;

    const overviewWidth = Math.round(width * 0.535);
    const aspect = overviewWidth / height;
    const sin = Math.abs(Math.sin(liquid.bodyAngle)),
      cos = Math.abs(Math.cos(liquid.bodyAngle));
    const modelWidth = stage === 'booster' ? 15 : 18;
    const span =
      Math.max(
        cos * current.height + sin * modelWidth,
        (sin * current.height + cos * modelWidth) / aspect,
      ) * 1.15;
    frustum(camera, span * aspect, span);
    camera.position.copy(eye).multiplyScalar(130);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, width, height);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, overviewWidth, height);
    renderer.setScissor(0, 0, overviewWidth, height);
    renderer.render(scene, camera);

    const left = overviewWidth + 3,
      w = Math.max(20, width - left - 12);
    const h = Math.max(20, Math.round(Math.min(height * 0.61, w * 0.92)));
    const bottom = Math.round((height - h) * 0.43);
    const detailWidth = aft ? current.interior.detailWidth : 11.6,
      detailHeight = (detailWidth * h) / w;
    Object.assign(frame.style, {
      left: left + 'px',
      width: w + 'px',
      height: h + 'px',
      bottom: bottom + 'px',
    });
    zoom.textContent = (w / detailWidth / (height / span)).toFixed(1) + '×';
    current.oxygen.cutaway.value = current.methane.cutaway.value = false;
    detailCamera.layers.set(aft ? 3 : selected === 'methane' ? 1 : 2);
    if (aft) {
      target.copy(current.interior.detailTarget);
      detailEye.set(0.26, 0.46, 1).normalize();
    } else {
      target.set(surfaceAnchor[0], current[selected].tank.position.y + surfaceAnchor[1], 0);
      const [nx, ny] = liquid[selected].normal;
      detailEye.set(0.58 * nx + 0.18 * ny, 0.58 * ny - 0.18 * nx, 1).normalize();
    }
    current.body.localToWorld(target);
    detailCamera.up.copy(axis).applyQuaternion(current.root.quaternion);
    detailCamera.position
      .copy(detailEye)
      .applyQuaternion(current.root.quaternion)
      .multiplyScalar(80)
      .add(target);
    detailCamera.lookAt(target);
    frustum(detailCamera, detailWidth, detailHeight);
    renderer.setViewport(left, bottom, w, h);
    renderer.setScissor(left, bottom, w, h);
    renderer.setClearColor(0x12212b, 0.96);
    renderer.clear();
    renderer.render(scene, detailCamera);

    const anchor = target.project(camera);
    const anchorX = ((anchor.x + 1) * overviewWidth) / 2 + 3,
      anchorY = ((anchor.y + 1) * height) / 2;
    const edgeY = bottom + h * 0.52;
    guidePoints.setXYZ(0, anchorX, anchorY, 0);
    guidePoints.setXYZ(1, left - 10, edgeY, 0);
    guidePoints.setXYZ(2, left, edgeY, 0);
    guidePoints.needsUpdate = true;
    guideCamera.left = 0;
    guideCamera.right = width;
    guideCamera.bottom = 0;
    guideCamera.top = height;
    guideCamera.position.z = 2;
    guideCamera.updateProjectionMatrix();
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, width, height);
    renderer.render(guideScene, guideCamera);
  }
  function resize() {
    const w = mount.clientWidth,
      h = mount.clientHeight;
    if (w === width && h === height) return;
    width = w;
    height = h;
    if (w && h) {
      renderer.setSize(w, h, false);
      draw();
    }
  }
  const observer = new ResizeObserver(resize);
  observer.observe(mount);
  canvas.addEventListener('webglcontextrestored', draw);
  function setDetail(name) {
    if (detail === name || !['methane', 'oxygen', 'aft'].includes(name)) return;
    detail = name;
    draw();
  }
  setDetail('aft');
  resize();
  return {
    setDetail,
    render(stage, liquid, time) {
      last = { stage, liquid, time };
      draw();
    },
    dispose() {
      observer.disconnect();
      canvas.removeEventListener('webglcontextrestored', draw);
      const resources = new Set();
      for (const s of [scene, guideScene])
        s.traverse((object) => {
          if (object.geometry) resources.add(object.geometry);
          if (object.material) resources.add(object.material);
        });
      for (const resource of resources) resource.dispose();
      renderer.dispose();
      canvas.remove();
      frame.remove();
    },
  };
}
