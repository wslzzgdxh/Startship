import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { dawnHazeGLSL, coastalSkyGLSL } from './dawn-haze.js';

// The photographed sky is Belfast Sunset (Pure Sky), CC0, Poly Haven.
// The two Boca Chica ground mosaics use USDA / Texas GIO 2022 NAIP imagery.
const asset = (name) => import.meta.env.BASE_URL + 'assets/' + name;
const smoothstep = THREE.MathUtils.smoothstep;

function createSky(scene, loader) {
  const skyMap = loader.load(asset('dawn-sky.webp'));
  skyMap.colorSpace = THREE.SRGBColorSpace;
  skyMap.wrapS = THREE.RepeatWrapping;
  const uniforms = { panorama: { value: skyMap }, space: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      uniform sampler2D panorama;
      uniform float space;
      varying vec3 direction;
      ${coastalSkyGLSL}
      void main() {
        vec3 dir = normalize(direction);
        vec2 uv = vec2(.719 - atan(dir.z,dir.x) / 6.2831853, asin(dir.y) / 3.14159265 + .5);
        vec3 sky = coastalSky(panorama,uv);
        vec3 horizon = vec3(.12,.20,.28);
        vec3 night = mix(horizon,vec3(.0008,.002,.008),smoothstep(-.17,.12,dir.y));
        vec2 stars = vec2(uv.x*2.,uv.y)*770.;
        float hash = fract(sin(dot(floor(stars),vec2(12.9898,78.233)))*43758.5453);
        night += vec3(.55,.63,.78)*smoothstep(.996,1.,hash)*(1.-smoothstep(.02,.23,length(fract(stars)-.5)))*smoothstep(.0,.12,dir.y);
        gl_FragColor = vec4(mix(sky,night,space),1.);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 32), mat);
  dome.frustumCulled = false;
  dome.renderOrder = -100;
  scene.add(dome);
  scene.userData.skyMap = skyMap;
  return function update(camera, space) {
    dome.position.copy(camera.position);
    // Camera-centered direction sphere works at both tower and upper-stage scale.
    uniforms.space.value = space;
  };
}

function createSurface(site, skyMap, loader, anisotropy) {
  const grade = loader.load(asset('starbase.webp'));
  const water = loader.load(asset('boca-water.png'));
  const gulf = loader.load(asset('gulf.webp'));
  for (const tex of [grade, gulf]) {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
  }
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog]);
  Object.assign(uniforms, {
    panorama: { value: skyMap },
    closeUp: { value: grade },
    wide: { value: gulf },
    wetland: { value: water },
    time: { value: 0 },
    cameraHeight: { value: 0 },
  });
  const mat = new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 localGround;
      varying vec3 groundNormal;
      varying vec3 sight;
      void main(){
        vec4 world = modelMatrix * vec4(position,1.);
        localGround = position.xz;
        groundNormal = normal;
        sight = world.xyz-cameraPosition;
        vec4 mvPosition = viewMatrix*world;
        gl_Position = projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 localGround;
      varying vec3 groundNormal;
      varying vec3 sight;
      uniform sampler2D closeUp,wide,panorama,wetland;
      uniform float cameraHeight,time;
      ${dawnHazeGLSL}
      void main(){
        // Both orthophotos are north-up. World +X is east and +Z is south.
        vec2 xy = localGround+vec2(175.,140.);
        vec2 coords = xy*vec2(1.,-1.);
        vec3 local = texture2D(closeUp,coords/1100.+.5).rgb;
        vec3 regional = texture2D(wide,coords/15000.+.5).rgb;
        float extent = max(abs(xy.x),abs(xy.y));
        vec3 terrain = mix(local,regional,smoothstep(485.,545.,extent));
        float range=length(sight.xz);
        vec3 air=dawnHaze(panorama,normalize(sight));
        float hazeDensity=mix(.00053,.00018,smoothstep(110.,850.,cameraHeight));
        float mist=max(pow(1.-exp(-range*hazeDensity),1.54),smoothstep(7350.,8800.,extent));
        // Grazing light on the real USGS gradients picks out dunes, channels and berms.
        vec3 n=normalize(groundNormal), light=normalize(vec3(154.,41.,23.));
        float relief=clamp(1.+1.7*(dot(n,light)-light.y),.64,1.31);
        vec3 land=terrain*(.39*relief);
        float water=texture2D(wetland,coords/15000.+.5).r*(1.-smoothstep(6900.,7480.,extent));
        float phase=dot(xy,vec2(.083,.047))+.61*time;
        float ripple=sin(phase+.84*sin(dot(xy,vec2(.037,-.016))-.21*time));
        vec3 eye=normalize(-sight);
        float fresnel=.05+.95*pow(1.-clamp(eye.y,0.,1.),4.);
        float glitter=pow(max(0.,dot(reflect(-light,normalize(vec3(.1*ripple,1.,.04*ripple))),eye)),32.);
        vec3 waterLight=terrain*.38+vec3(.052,.078,.087)*fresnel+vec3(.39,.25,.14)*glitter;
        vec3 color=mix(mix(land,waterLight,water),mix(air,vec3(.32,.33,.34),.45*(1.-smoothstep(2300.,9500.,range))),mist);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
  // Keep ground under the pad while the measured USGS mesh is loading.
  const fallback = new THREE.PlaneGeometry(95000, 95000);
  fallback.rotateX(-Math.PI / 2).translate(0, -0.16, 0);
  const surface = new THREE.Mesh(fallback, mat);
  surface.renderOrder = -80;
  site.add(surface);
  const terrainLoader = new THREE.FileLoader(loader.manager).setResponseType('arraybuffer');
  terrainLoader.load(asset('boca-chica-terrain.bin'), (buffer) => {
    const vertexCount = new DataView(buffer).getUint32(0, true);
    const positions = new Float32Array(buffer, 4, vertexCount * 3);
    const indices = new Uint16Array(buffer, 4 + positions.byteLength);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    surface.geometry = geometry;
    fallback.dispose();
  });
  return (heightKm, time) => {
    uniforms.cameraHeight.value = heightKm*1000;
    uniforms.time.value = time;
  };
}

// A static batch for the service buildings, cryogenic tanks and site utilities.
export function createTankFarm(scene, pad2 = false) {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 32);
  const dome = new THREE.SphereGeometry(0.5, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const batches = new Map();
  const dummy = new THREE.Object3D();
  function add(geo, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, light = false) {
    const id = geo.id + '/' + color + '/' + light;
    if (!batches.has(id)) batches.set(id, { geo, color, light, matrices: [] });
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    batches.get(id).matrices.push(dummy.matrix.clone());
  }
  const pale = '#aaa9a0',
    steel = '#676b66',
    iron = '#42463f',
    white = '#bdbcb2';
  function storage(x, z, d, h) {
    add(cylinder, iron, x, 1, z, d + 1, 2, d + 1);
    add(cylinder, pale, x, 1 + h / 2, z, d, h, d);
    add(dome, pale, x, h + 1, z, d, d * 0.45, d);
    for (let i = 0; i < 5; i++)
      add(cylinder, steel, x, 2 + (i * (h - 2)) / 4, z, d + 0.1, 0.17, d + 0.1);
    add(cylinder, steel, x, h + 1 + d * 0.21, z, 1.3, 1.2, 1.3);
    for (let i = 0; i < 2; i++)
      add(cylinder, steel, x + 0.76 * i - 0.4, h / 2 + 1, z + d * 0.51, 0.15, h + 0.5, 0.15);
    for (let i = 2; i < h; i += 1.4) add(box, steel, x, i, z + d * 0.51, 0.9, 0.09, 0.1);
    add(cylinder, steel, x + 1.5, h / 2, z + d * 0.5, 0.38, h, 0.38);
    // Roof walkway and short stanchions around the service hatch.
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6,
        b = ((j + 1) * Math.PI) / 6,
        r = d * 0.37;
      add(cylinder, steel, x + Math.cos(a) * r, h + 2.6, z + Math.sin(a) * r, 0.12, 1.8, 0.12);
      add(
        box,
        steel,
        x + (Math.cos(a) + Math.cos(b)) * r * 0.5,
        h + 3.5,
        z + (Math.sin(a) + Math.sin(b)) * r * 0.5,
        0.16,
        0.13,
        2 * r * Math.sin(Math.PI / 12),
        0,
        -(a + b) * 0.5,
        0,
      );
    }
    add(box, iron, x - 0.65, h * 0.73, z + d * 0.502, 2.8, 0.81, 0.06);
    for (let j = 0; j < 3; j++)
      add(box, white, x - 1.47 + j * 0.72, h * 0.73, z + d * 0.509, 0.39, 0.24, 0.08);
  }
  function bullet(x, z, d, l) {
    add(cylinder, pale, x, d * 0.67, z, d, l, d, Math.PI / 2);
    for (const s of [-1, 1]) {
      add(dome, pale, x, d * 0.67, z + (s * l) / 2, d, d * 0.82, d, (s * Math.PI) / 2);
      add(box, iron, x, d * 0.18, z + s * l * 0.29, d * 0.75, d * 0.36, 1.7);
    }
    for (let i = -0.4; i <= 0.4; i += 0.2)
      add(cylinder, steel, x, d * 0.67, z + l * i, d + 0.07, 0.14, d + 0.07, Math.PI / 2);
  }
  function shed(x, z, w, h, l) {
    add(box, '#979a95', x, h * 0.5, z, w, h, l);
    add(box, steel, x, h + 0.2, z, w + 0.6, 0.5, l + 0.6);
    for (let i = 0; i < w; i += 2.3)
      add(box, iron, x - w / 2 + i, h / 2, z + l * 0.5 + 0.08, 0.12, h, 0.12);
    add(box, iron, x + w * 0.18, h * 0.31, z + l * 0.505, w * 0.28, h * 0.62, 0.19);
    for (let i = 0; i < 3; i++) add(box, white, x - w * 0.25 + i * 2, h + 0.75, z - 0.3, 1.4, 0.65, 1.3);
  }
  if (pad2) {
    // Pad 2's expanded tank farm and transfer yard are visual approximations.
    // Leave both exits of the flame trench clear of equipment.
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 4; i++) {
        storage(-131 + 16 * i, -54 - 16 * row, 11.5, 26 + (i % 2) + 2 * row);
      }
    }
    for (let i = 0; i < 6; i++) bullet(25 + i * 7, -135, 5.3, 28);
    for (let i = 0; i < 5; i++) bullet(-47 + i * 7, -97, 5.1, 20);
    for (const x of [-18, -4, 10]) storage(x, -137, 10.2, 22);
    shed(24, -89, 16, 5.2, 16);
    shed(66, -54, 30, 6.2, 16);
    shed(-53, -46, 18, 4.9, 12);
    // Transfer lines, risers and pipe rack bents.
    for (let line = 0; line < 5; line++) {
      const d = line % 2 ? .29 : .5;
      add(cylinder, white, 17, 2.52, -69 + line * .9, d, 96, d, 0, 0, Math.PI / 2);
      add(cylinder, steel, -31 + line * .9, 2.52, -47, d, 45, d, Math.PI / 2);
      add(cylinder, pale, 35 + line * .9, 2.52, -99, d, 65, d, Math.PI / 2);
    }
    for (let x = -30; x < 66; x += 6) add(box, iron, x, 1.12, -67, .46, 2.28, 4.76);
    for (let z = -65; z <= -25; z += 5) add(box, iron, -29, 1.12, z, 4.72, 2.28, .5);
    for (let z = -128; z <= -67; z += 5) add(box, iron, 37, 1.12, z, 4.72, 2.28, .5);
    for (const x of [-139, -124, -109, -94, -79]) {
      for (const dz of [0, .72, 1.44]) {
        add(cylinder, pale, x + dz, 1.2, -64, .3, 38, .3, Math.PI / 2);
        add(cylinder, steel, x + dz, 3.8, -45, .3, 5.5, .3);
      }
    }
    for (let x = -142; x < -78; x += 4) {
      add(box, iron, x, .50, -43, .32, 1.05, 3.2);
    }
    for (let dz = -44; dz < -41; dz += .72) {
      add(cylinder, white, -109, 1.3, dz, .35, 68, .35, 0, 0, Math.PI / 2);
    }
  } else {
    storage(-90, -43, 11.5, 29);
    storage(-105, -51, 11.5, 27);
    storage(-100, -70, 11.5, 28.1);
    storage(-119, -70, 11.5, 25.7);
    storage(-137, -56, 11, 24);
  }
  for (let i = 0; i < 5; i++) bullet(46 + i * 6, -98, 4.7, 21);
  for (let i = 0; i < 4; i++) bullet(-128 + i * 8, -95, 5.8, 25);
  shed(91, -73, 22, 6, 13);
  shed(-65, -92, 18, 5, 11);
  shed(-149, pad2 ? -30 : 15, 25, 7, 14);
  shed(54, 31, 9, 3.2, 5.8);
  for (let i = 0; i < 3; i++) {
    const x = -50 + i * 6.6;
    add(box, '#575c5e', x, 1.4, 29, 5.8, 2.8, 2.5);
    for (let j = 0; j < 13; j++) add(box, '#7b807d', x - 2.8 + j * 0.46, 1.4, 30.27, 0.1, 2.77, 0.065);
    for (const dx of [-2.83, 2.83]) add(box, steel, x + dx, 1.4, 30.27, 0.15, 2.83, 0.15);
  }
  // Insulated transfer pipes on piers running across the service apron.
  for (let i = 0; i < 4; i++) {
    add(cylinder, white, -64, 2.5, -24 + i * 0.76, 0.45, 96, 0.45, 0, 0, Math.PI / 2);
    add(cylinder, steel, -112 + i * 0.7, 2.5, -41, 0.45, 35, 0.45, Math.PI / 2);
  }
  for (let x = -110; x < 0; x += 6) add(box, iron, x, 1.15, -23, 0.5, 2.3, 3.5);
  for (const [x, z] of [
    [-78, 14],
    [33, -30],
    [-25, -100],
    [-85, -109],
    [74, -54],
  ]) {
    add(cylinder, steel, x, 6, z, 0.33, 12, 0.33);
    add(box, iron, x, 12, z, 2.6, 0.25, 0.55);
    for (const s of [-1, 1])
      add(box, '#ffdca2', x + s * 0.8, 11.85, z + 0.18, 0.65, 0.22, 0.54, 0, 0, 0, true);
  }
  const apronTexture = new THREE.TextureLoader().load(asset('apron.webp'));
  apronTexture.colorSpace = THREE.SRGBColorSpace;
  apronTexture.anisotropy = 8;
  if (pad2) {
    // A single continuous foreground apron, including access roads and paved
    // tank foundations. Share its weathered concrete imagery across all bays.
    const pavement = new THREE.MeshStandardMaterial({
      map: apronTexture, color: 0xcac6c0, roughness: .96,
    });
    const lots = [
      [-110, -73, 102, 84], [-21, -116, 76, 90], [56, -116, 78, 90],
      [69, -51, 72, 40], [-49, -51, 39, 40], [-2, -55, 54, 32],
      [-83, -26, 86, 10], [-61, -65, 88, 10], [65, -12, 10, 40],
    ];
    const lot = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), pavement, lots.length);
    lots.forEach(([x, z, width, length], i) => {
      dummy.position.set(x, -.09 + .006 * i, z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(width, length, 1);
      dummy.updateMatrix();
      lot.setMatrixAt(i, dummy.matrix);
    });
    lot.receiveShadow = true;
    scene.add(lot);
  }
  const slab = new THREE.Mesh(
    new THREE.PlaneGeometry(pad2 ? 110 : 73, pad2 ? 78 : 55),
    new THREE.MeshStandardMaterial({
      map: apronTexture,
      color: 0xa7a39e,
      roughness: 0.86,
      metalness: 0.1,
    }),
  );
  slab.rotation.x = -Math.PI / 2;
  slab.position.set(-6, 0.022, -0.5);
  slab.receiveShadow = true;
  scene.add(slab);
  const shadows = new THREE.Mesh(
    new THREE.PlaneGeometry(460, 460),
    new THREE.ShadowMaterial({
      opacity: 0.37,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  shadows.rotation.x = -Math.PI / 2;
  shadows.position.y = -0.13;
  shadows.renderOrder = -25;
  shadows.receiveShadow = true;
  scene.add(shadows);
  for (const { geo, color, light, matrices } of batches.values()) {
    const material = light
      ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.24 });
    const mesh = new THREE.InstancedMesh(geo, material, matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = !light;
    mesh.receiveShadow = !light;
    scene.add(mesh);
  }
}

export function createEnvironment(scene, renderer, site) {
  const textures = new THREE.TextureLoader();
  const sky = createSky(scene, textures);
  const updateSurface = createSurface(site, scene.userData.skyMap, textures, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  createTankFarm(site);
  scene.background = new THREE.Color(0x7b8292);
  scene.fog = new THREE.FogExp2(0xb5b1ae, 0.0005);
  const hemi = new THREE.HemisphereLight('#c3d8ec', '#706653', 0.89);
  const sun = new THREE.DirectionalLight('#ffe0b3', 2.7);
  const sunPosition = new THREE.Vector3(154, 81, 23);
  const sunTarget = new THREE.Vector3(0, 40, 0);
  sun.castShadow = true;
  const sc = sun.shadow.camera;
  Object.assign(sc, { left: -122, right: 122, top: 156, bottom: -120, near: 1, far: 425 });
  sc.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.12;
  sun.shadow.bias = -0.00018;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.add(hemi, sun, sun.target);
  new HDRLoader().load(asset('pad-reflections.hdr'), (tex) => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = tex;
    scene.environmentIntensity = 1.07;
    scene.environmentRotation.y = .84;
  });
  return {
    update(camera, cameraHeightKm, time = 0) {
      const space = smoothstep(cameraHeightKm, 18, 85);
      sky(camera, space);
      updateSurface(cameraHeightKm, time);
      sun.position.copy(sunPosition);
      sun.target.position.copy(sunTarget);
      if (site.visible) {
        sun.position.add(site.position);
        sun.target.position.add(site.position);
      }
      sun.castShadow = site.visible;
      scene.fog.density = THREE.MathUtils.lerp(0.0005, 0.000058, space);
      scene.fog.color.setRGB(0.47 - 0.35 * space, 0.45 - 0.26 * space, 0.44 - 0.18 * space);
    },
  };
}
