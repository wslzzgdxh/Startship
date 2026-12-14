import * as THREE from 'three';
import { END, replayAirState } from './mission.js';
import { EARTH_RADIUS_KM } from './geography.js';
import { createCoastalWeather } from './coastal-weather.js';
import { dawnHazeGLSL, coastalSkyGLSL } from './dawn-haze.js';

const { smoothstep, lerp, degToRad } = THREE.MathUtils;

// The NASA October Blue Marble composite and the NOAA ETOPO 2022 elevation
// grid are both north-up, with longitude -180° at their left edge.
function createOrbitalView(scene) {
  const uniforms = {
    globe: { value: null },
    trackA: { value: null },
    trackB: { value: null },
    detail: { value: null },
    coast: { value: null },
    weather: { value: 0 },
    boundsA: { value: new THREE.Vector4() },
    boundsB: { value: new THREE.Vector4() },
    detailBounds: { value: new THREE.Vector4() },
    relief: { value: null },
    reliefTexel: { value: new THREE.Vector2() },
    dawn: { value: scene.userData.skyMap ?? null },
    hasDawn: { value: false },
    hasGlobe: { value: false },
    hasRelief: { value: false },
    blend: { value: 0 },
    heightRatio: { value: 0 },
    upperAir: { value: 0 },
    localToEarth: { value: new THREE.Matrix3() },
    sunDirection: { value: new THREE.Vector3() },
    oceanNight: { value: 0 },
    seaTime: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    // Crossfade RGB over the sky and ground while preserving opaque canvas coverage.
    blendSrcAlpha: THREE.OneFactor,
    uniforms,
    vertexShader: `
      varying vec3 sight;
      void main() {
        sight = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      uniform sampler2D globe, relief, trackA, trackB, detail, dawn, coast;
      uniform bool hasDawn, hasGlobe, hasRelief;
      uniform vec4 boundsA, boundsB, detailBounds;
      uniform float blend, heightRatio, oceanNight, seaTime, upperAir, weather;
      uniform mat3 localToEarth;
      uniform vec3 sunDirection;
      uniform vec2 reliefTexel;
      varying vec3 sight;
      const float PI = 3.14159265, radiusKm = ${EARTH_RADIUS_KM.toFixed(1)};
      ${dawnHazeGLSL}
      ${coastalSkyGLSL}
      float hash(vec2 p) {
        vec3 a = fract(vec3(p.xyx) * 0.1031);
        a += dot(a, a.yzx + 33.33);
        return fract((a.x + a.y) * a.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x), f.y);
      }
      vec2 earthUV(vec3 normal) {
        return vec2(atan(normal.z,normal.x)/(2.*PI)+.5, asin(clamp(normal.y,-1.,1.))/PI+.5);
      }
      vec3 addRegion(vec3 under, sampler2D image, vec4 bounds, vec2 degrees, float feather) {
        vec2 inside = degrees - bounds.xy;
        vec2 edge = min(inside,bounds.zw-inside);
        if (min(edge.x,edge.y) <= 0.) return under;
        float weight = smoothstep(0.,feather,min(edge.x,edge.y));
        return mix(under,texture2D(image,inside/bounds.zw).rgb,weight);
      }
      float heightKm(vec2 uv) {
        if (!hasRelief) return 0.;
        float encoded = texture2D(relief,uv).r;
        return 9.*encoded*encoded;
      }
      vec3 surfaceNormal(vec3 earth, vec2 uv) {
        if (!hasRelief) return earth;
        vec3 east = normalize(vec3(-earth.z, 0., earth.x));
        vec3 north = cross(east,earth);
        vec2 cellKm = radiusKm * PI * reliefTexel * vec2(2.*max(.01,length(earth.xz)),1.);
        float slopeE = (heightKm(uv+vec2(reliefTexel.x,0.))-heightKm(uv-vec2(reliefTexel.x,0.)))/(2.*cellKm.x);
        float slopeN = (heightKm(uv+vec2(0.,reliefTexel.y))-heightKm(uv-vec2(0.,reliefTexel.y)))/(2.*cellKm.y);
        return normalize(earth-east*slopeE-north*slopeN);
      }
      void main() {
        vec3 ray = normalize(sight);
        float eye = 1. + heightRatio;
        float c = heightRatio*(2.+heightRatio);
        float horizon = -sqrt(c)/eye;
        float elevation = ray.y-horizon;
        vec3 origin = vec3(0.,eye,0.);
        vec3 localSun = sunDirection * localToEarth;
        float daylight = smoothstep(-.15,.20,localSun.y);
        vec3 sky = vec3(.00045,.0008,.0017) + upperAir * daylight * (vec3(.004,.016,.045) + vec3(.018,.044,.094)*exp(-max(0.,elevation)*3.3));
        vec2 starUv = vec2(atan(ray.z,ray.x)/PI,asin(ray.y)/PI) * 1110.;
        vec2 starId = floor(starUv), cell = fract(starUv);
        vec2 offset = vec2(hash(starId*.5),hash(starId*.7));
        float point = 1.-smoothstep(.018,.27,length(cell - mix(vec2(.24),vec2(.76),offset)));
        sky += .41 * vec3(.78,.85,1.) * point * (1.-upperAir) * smoothstep(.994,1.,hash(starId)) * smoothstep(.014,.15,elevation);

        float height = heightRatio*radiusKm;
        // A grazing ray intersects a much deeper column than a ray to zenith.
        // Above the stratosphere resolve the illuminated fringe in kilometres.
        float tangentKm = ray.y < 0. ? radiusKm*(eye*length(ray.xz)-1.) : height;
        float band = exp(-abs(tangentKm)/10.);
        float rim = mix(exp(-abs(elevation)*84.),band,smoothstep(25.,70.,height));
        float rimLight = mix(.09,1.,daylight);
        sky += rimLight*(vec3(.025,.19,.59)*rim+vec3(.36,.53,.76)*pow(rim,5.));
        vec3 grazing = normalize(localToEarth*(origin+ray*max(0.,-eye*ray.y)));
        float sunset = 1.-smoothstep(.025,.17,abs(dot(grazing,sunDirection)));
        sky += sunset*vec3(.54,.14,.028)*exp(-abs(tangentKm-7.)/4.1)*smoothstep(38.,77.,height);
        float upperView = smoothstep(18.,65.,height);
        vec3 horizonAir = mix(vec3(.026,.034,.050),vec3(.36,.43,.52),daylight);
        if (upperView < 1.) {
          // In the lower atmosphere the sightline accumulates haze towards the
          // curved horizon. Use the same dawn azimuth as the surveyed pad view.
          float azimuth = .719-atan(ray.z,ray.x)/(2.*PI);
          float rimAngle = asin(horizon);
          float skyFraction = clamp((asin(ray.y)-rimAngle)/(.5*PI-rimAngle),0.,1.);
          if (hasDawn) horizonAir = mix(dawnHaze(dawn,ray),horizonAir,smoothstep(3.,32.,height));
          vec3 zenith = mix(vec3(.003,.009,.022), vec3(.05,.16,.32), daylight);
          zenith *= mix(1.,.26,smoothstep(3.,32.,height));
          vec3 airSky = mix(horizonAir,zenith,1.-exp(-skyFraction*6.));
          if (hasDawn && height < 12.) {
            vec2 photoUv = vec2(azimuth,.5+.5*skyFraction);
            vec3 photo = mix(texture2D(dawn,photoUv).rgb, coastalSky(dawn,photoUv),weather);
            airSky = mix(photo,airSky,smoothstep(1.,12.,height));
          }
          sky = mix(airSky,sky,upperView);
        }
        float b = eye*ray.y;
        float disc = b*b-c;
        // A ray above the sea-level limb may still hit high terrain.
        if (b < 0. && disc > -2.*9./radiusKm) {
          float along = disc >= 0. ? c/(-b+sqrt(max(0.,disc))) : -b;
          vec3 earth = normalize(localToEarth*(origin+ray*along));
          // Refine the sea-sphere intersection against georeferenced terrain.
          for (int i=0; i<2; i++) {
            float terrainHeight = heightKm(earthUV(earth))/radiusKm;
            float terrainC = (heightRatio-terrainHeight)*(2.+heightRatio+terrainHeight);
            disc = b*b-terrainC;
            along = disc >= 0. ? max(0.,terrainC)/(-b+sqrt(max(0.,disc))) : -b;
            earth = normalize(localToEarth*(origin+ray*along));
          }
          if (disc >= 0.) {
            vec2 uv = earthUV(earth);
            vec2 degrees = (uv-.5)*vec2(360.,180.);
            vec3 color = hasGlobe ? texture2D(globe,uv).rgb : vec3(.05,.11,.17);
            color = addRegion(color,trackA,boundsA,degrees,1.);
            color = addRegion(color,trackB,boundsB,degrees,1.);
            color = addRegion(color,detail,detailBounds,degrees,.65);
            if (weather > 0.) {
              // Daytime VIIRS already carries clouds. Where the 3-D dawn field
              // is active, supply a cloud-free land/water base underneath it.
              float localWeather = weather*(1.-smoothstep(64.,110.,along*radiusKm));
              vec3 clear = addRegion(color,coast,vec4(-100.,23.,8.,7.),degrees,.3);
              color = mix(color,clear,localWeather);
            }
            float sunHeight = dot(earth,sunDirection);
            float direct = max(0.,dot(surfaceNormal(earth,uv),sunDirection));
            float twilight = smoothstep(-.13,.14,sunHeight);
            vec3 surface = color*(.027+twilight*.34+direct*.83);
            vec3 air = mix(vec3(.008,.013,.027),vec3(.17,.34,.53),twilight);
            sky = mix(surface,air,.035+.77*rim) + vec3(.04,.13,.23)*rim*rimLight;
            if (upperView < 1.) {
              // Approximate extinction along the slant path through a column of
              // exponentially thinning air. Long near-horizontal rays scatter
              // more than the clear line down to the same satellite mosaic.
              float layers = height/7.5;
              float column = (1.-exp(-layers))/layers;
              float haze = 1.-exp(-along*radiusKm*column/85.);
              haze = max(haze,exp(-abs(elevation)*90.));
              sky = mix(mix(surface,horizonAir,haze),sky,upperView);
            }
          }
        }

        if (oceanNight > 0.) {
          float haze = exp(-abs(ray.y)*12.);
          float west = .18+.82*max(0.,dot(normalize(ray.xz+vec2(.00001)),normalize(localSun.xz)));
          vec3 lateSky = mix(vec3(.002,.004,.010),vec3(.038,.040,.063),haze);
          lateSky += vec3(.10,.031,.012)*haze*west;
          if (ray.y < 0.) {
            vec2 sea = (ray.xz/max(.003,-ray.y)) * max(.14,heightRatio*210.);
            float ripple = noise(sea * vec2(17.,49.) + seaTime*.025);
            lateSky = mix(vec3(.004,.012,.019),vec3(.021,.035,.05),haze)
                    + vec3(.012,.015,.016)*ripple*(1.-haze);
          }
          sky = mix(sky,lateSky,oceanNight);
        }
        gl_FragColor = vec4(sky, blend);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), material);
  dome.renderOrder = -70; // Draw over the local ground and behind the vehicle.
  dome.frustumCulled = false;
  dome.visible = false;
  scene.add(dome);
  const loader = new THREE.TextureLoader();
  const assets = import.meta.env.BASE_URL + 'assets/';
  const weather = createCoastalWeather(scene);
  loader.load(assets + 'boca-regional.webp', (map) => {
    map.colorSpace = THREE.SRGBColorSpace;
    uniforms.coast.value = map;
  });
  const tracks = [
    ['earth-track-0.webp', -112, -1, -54, 48], ['earth-track-1.webp', -56, -27, 2, 35],
    ['earth-track-2.webp', 0, -43, 58, 9], ['earth-track-3.webp', 56, -44, 114, 0],
  ];
  const detailAreas = [
    ['earth-gulf-caribbean.webp', -100, 18, -73, 31],
    ['earth-southern-africa.webp', 8, -33, 44, -6],
  ];
  const region = ([file, west, south, east, north]) => ({
    file, west, east, south, north, bounds: new THREE.Vector4(west, south, east-west, north-south),
    wanted: false, pending: false, failed: false, texture: null,
  });
  const trackMaps = tracks.map(region), detailMaps = detailAreas.map(region);
  const empty = new THREE.Vector4();
  function updateRegions(maps, longitude, latitude, horizonDeg, visible) {
    const lonReach = horizonDeg / Math.cos(degToRad(Math.abs(latitude) + horizonDeg));
    for (const area of maps) {
      area.wanted = visible && longitude + lonReach >= area.west && longitude - lonReach <= area.east &&
        latitude + horizonDeg >= area.south && latitude - horizonDeg <= area.north;
      if (!area.wanted && area.texture) {
        area.texture.dispose();
        area.texture = null;
      }
      if (area.wanted && !area.texture && !area.pending && !area.failed) {
        area.pending = true;
        loader.load(assets + area.file, (map) => {
          area.pending = false;
          if (!area.wanted) { map.dispose(); return; }
          map.colorSpace = THREE.SRGBColorSpace;
          area.texture = map;
        }, undefined, () => { area.pending = false; area.failed = true; });
      }
    }
    return maps.filter((area) => area.wanted && area.texture);
  }
  function bindRegion(area, sampler, bounds) {
    uniforms[sampler].value = area?.texture ?? null;
    uniforms[bounds].value.copy(area?.bounds ?? empty);
  }
  let requested = false;
  function loadMaps() {
    requested = true;
    loader.load(assets + 'earth-october.webp', (map) => {
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = THREE.RepeatWrapping;
      uniforms.globe.value = map;
      uniforms.hasGlobe.value = true;
    });
    loader.load(assets + 'earth-relief.png', (map) => {
      map.format = THREE.RedFormat;
      map.wrapS = THREE.RepeatWrapping;
      uniforms.reliefTexel.value.set(1 / map.image.width, 1 / map.image.height);
      uniforms.relief.value = map;
      uniforms.hasRelief.value = true;
    });
  }
  const lights = scene.children
    .filter((node) => node.isDirectionalLight || node.isHemisphereLight)
    .map((light) => [light, light.intensity]);
  const fill = new THREE.DirectionalLight(0xc7dfff, 0);
  fill.position.set(65, 54, 118);
  scene.add(fill, fill.target);
  return (t, stage, { latitude, longitude, altitudeKm }, cameraHeightKm) => {
    const height = Math.max(.002, cameraHeightKm);
    // During ocean descent the local Texas scene must never bleed back in.
    const indianOcean = stage === 'ship' && t > END / 2;
    const oceanNight = indianOcean ? 1 - smoothstep(height, 1, 12) : 0;
    const mix = indianOcean ? 1 : smoothstep(height, 1.5, 7);
    for (const [light, intensity] of lights) light.intensity = intensity * lerp(1, 0.24, oceanNight);
    fill.intensity = 1.85 * smoothstep(altitudeKm, 10, 60);
    if (!requested && (height > .7 || indianOcean)) loadMaps();
    dome.visible = mix > 0;
    const coverage = weather(t,longitude,latitude,height);
    uniforms.weather.value = uniforms.coast.value ? coverage : 0;
    const horizonDeg = THREE.MathUtils.radToDeg(Math.acos(EARTH_RADIUS_KM / (EARTH_RADIUS_KM + height))) + 1;
    const tracksInView = updateRegions(trackMaps, longitude, latitude, horizonDeg, mix > 0);
    const detailsInView = updateRegions(detailMaps, longitude, latitude, horizonDeg, mix > 0);
    bindRegion(tracksInView[0], 'trackA', 'boundsA');
    bindRegion(tracksInView[1], 'trackB', 'boundsB');
    bindRegion(detailsInView[0], 'detail', 'detailBounds');
    if (!dome.visible) return;
    const phi = degToRad(latitude), lambda = degToRad(longitude);
    const sl = Math.sin(phi), cl = Math.cos(phi), so = Math.sin(lambda), co = Math.cos(lambda);
    // Scene axes are east, up, south. Columns express them in Earth-fixed axes.
    uniforms.localToEarth.value.set(-so, cl * co, sl * co, 0, sl, -cl, co, cl * so, sl * so);
    // 2024-10-13 at 12:25 UTC: declination ≈ -8°, equation of time ≈ +14 min.
    const solarLon = degToRad(-9.75 - t / 240), solarLat = degToRad(-8);
    uniforms.sunDirection.value.set(Math.cos(solarLat) * Math.cos(solarLon), Math.sin(solarLat), Math.cos(solarLat) * Math.sin(solarLon));
    uniforms.heightRatio.value = height / EARTH_RADIUS_KM;
    uniforms.hasDawn.value = !indianOcean && !!uniforms.dawn.value?.image;
    uniforms.blend.value = mix;
    uniforms.oceanNight.value = oceanNight;
    uniforms.seaTime.value = t;
    uniforms.upperAir.value = 1 - smoothstep(height, 16, 86);
  };
}

function createPlasma(scene) {
  const shell = new THREE.LatheGeometry(
    [
      [4.8, -0.6],
      [5, 0.3],
      [5.6, 3],
      [5.4, 17],
      [5.2, 29],
      [4.9, 34.5],
      [4.4, 38.7],
      [3.55, 42.6],
      [2.52, 46],
      [1.25, 49.1],
      [0, 51.2],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    48,
  );
  const uniforms = { clock: { value: 0 }, heat: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: `
      varying vec3 local, normalEye, eyeDir;
      void main(){
        local = position;
        vec4 mv = modelViewMatrix * vec4(position,1.);
        normalEye = normalMatrix * normal;
        eyeDir = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float clock, heat;
      varying vec3 local, normalEye, eyeDir;
      void main(){
        float rim = pow(1.-abs(dot(normalize(normalEye),normalize(eyeDir))),1.35);
        float windward = smoothstep(-.65,.9, normalize(local.xz + vec2(.00001)).x);
        float flame = .69+.15*sin(local.y*.63 + clock*4.9 + sin(local.x*2.5))
                       +.11*sin(local.y*1.41 + local.z*.76 - clock*7.);
        float opacity = min(1., .22*windward + .80*rim) * flame * heat;
        vec3 emission = mix(vec3(1.,.085,.016),vec3(1.,.52,.14),rim*windward);
        gl_FragColor = vec4(emission,opacity);
        #include <colorspace_fragment>
      }`,
  });
  const sheath = new THREE.Mesh(shell, material);
  const positions = [],
    uvs = [],
    indices = [];
  const fraction = (n) => n - Math.floor(n);
  for (let i = 0; i < 36; i++) {
    const k = fraction(i * 0.618034 + 0.21),
      m = fraction(i * 0.754878 + 0.13);
    const y = 1.2 + k * 43,
      angle = (m - 0.5) * Math.PI * 1.72;
    const r = y < 31 ? 5.05 : 5.05 * (1 - (0.53 * (y - 31)) / 14);
    const width = 0.55 + 1.55 * m,
      length = 9 + 17 * k;
    const base = positions.length / 3;
    for (let j = 0; j <= 12; j++) {
      const u = j / 12;
      for (const side of [-1, 1]) {
        positions.push(
          Math.cos(angle) * r - (2.2 + m * 3.9) * u * u,
          y - length * u,
          Math.sin(angle) * (r + 1.6 * u) + side * width * (1 - 0.75 * u),
        );
        uvs.push(u, (side + 1) * 0.5);
      }
      if (j < 12) {
        const a = base + j * 2;
        indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    }
  }
  const strands = new THREE.BufferGeometry();
  strands.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  strands.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  strands.setIndex(indices);
  const wake = new THREE.Mesh(
    strands,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
      uniform float clock;
      varying vec2 flow;
      varying float shimmer;
      void main(){
        vec3 p=position;
        flow=uv;
        p.x += uv.x*.51*sin(clock*3.8+p.y*.65+p.z*1.2);
        p.z += uv.x*.66*sin(clock*4.3+p.y*.81+p.x);
        shimmer=.63+.25*sin(p.z*2.4+clock*5.2+p.y*.9);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      uniform float heat;
      varying vec2 flow;
      varying float shimmer;
      void main(){
        float alpha=sin(flow.x*3.14159)*pow(1.-abs(2.*flow.y-1.),1.8)*shimmer;
        gl_FragColor=vec4(1.,.16+.2*(1.-flow.x),.035,.51*heat*alpha);
        #include <colorspace_fragment>
      }`,
    }),
  );
  const mesh = new THREE.Group();
  mesh.add(sheath, wake);
  mesh.visible = false;
  scene.add(mesh);
  return (t, state) => {
    // Shape only the visible replay glow using the webcast's measured altitude and speed.
    const air = replayAirState('ship',t);
    const heat = smoothstep(t,2840,2910) * (1-smoothstep(air.altitudeKm,64,94))
      * smoothstep(air.speedKmh,2600,14200);
    mesh.visible = heat > 0.001;
    if (!mesh.visible) return;
    mesh.position.fromArray(state.ship);
    mesh.rotation.z = state.shipAngle;
    uniforms.heat.value = heat;
    uniforms.clock.value = t;
  };
}

function createSplash(scene) {
  const patch = new THREE.PlaneGeometry(110, 110);
  patch.rotateX(-Math.PI / 2);
  const sprayCount = 420;
  const uniforms = { separation: { value: 0 }, time: { value: 0 }, light: { value: 0 } };
  const foam = new THREE.Mesh(
    patch,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 water;
      void main(){
        water=position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
      fragmentShader: `
      uniform float separation, time, light;
      varying vec2 water;
      void main(){
        float r=length(water), a=atan(water.y,water.x);
        float rough = .7*sin(a*9.+time*.21)+.54*sin(a*13.-time*.3)+.52*sin(water.x*.5 + sin(water.y*.29));
        float w = r+.35*rough;
        float cells = .52+.20*sin(water.x*.8+sin(water.y*1.3))+.18*sin(water.y*.7+time*1.4)+.05*cos(water.x*2.1-water.y);
        float wash = exp(-w*.065)*cells*(.64+.36*cos(w*1.21-time*1.4+rough));
        float edge = exp(-pow((w-3.-separation*32.)/1.5,2.));
        float intensity = light*(wash*.68+edge*cells*.59)*(1.-smoothstep(43.,54.,r));
        gl_FragColor=vec4(mix(vec3(.45,.65,.70),vec3(.88,.94,.95),edge),min(.94,intensity));
        #include <colorspace_fragment>
      }`,
    }),
  );
  const seeds = new Float32Array(sprayCount * 3);
  let seed = 928271;
  for (let i = 0; i < seeds.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    seeds[i] = seed / 4294967296;
  }
  const spray = new THREE.BufferGeometry();
  spray.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const sprayMaterial = new THREE.ShaderMaterial({
    uniforms,
    depthWrite: false,
    transparent: true,
    vertexShader: `
      uniform float separation, time, light;
      varying float alpha;
      void main(){
        float age=fract(time*.59+position.z);
        float angle=position.x * 6.2831853;
        float radius= 3.3 + age*(8.+position.y*11.)*(.25+separation);
        vec3 p=vec3(cos(angle)*radius, .1 + sin(age*3.14159)*(.45+separation)*(1.2+position.z*4.2), sin(angle)*radius);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((3.+position.x*13.)/(.015*max(1.,-mv.z)),1.,26.);
        alpha=sin(age*3.14159)*light;
      }`,
    fragmentShader: `
      varying float alpha;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        float density=max(0.,1.-dot(d,d));
        gl_FragColor=vec4(.78,.88,.91,density*density*alpha*.55);
        #include <colorspace_fragment>
      }`,
  });
  const drops = new THREE.Points(spray, sprayMaterial);
  drops.frustumCulled = false;
  const group = new THREE.Group();
  group.add(foam, drops);
  group.visible = false;
  scene.add(group);
  return (t, state) => {
    group.visible = t >= END - 10;
    if (!group.visible) return;
    const intensity = smoothstep(t, END - 10, END);
    group.position.set(state.ship[0], 0.24, state.ship[2]);
    uniforms.light.value = intensity;
    uniforms.separation.value = intensity;
    uniforms.time.value = t - (END - 10);
  };
}

export function createFlightFX(scene) {
  const orbit = createOrbitalView(scene);
  const plasma = createPlasma(scene);
  const splash = createSplash(scene);
  return {
    update(t, state, camera, stage, geo, cameraHeightKm) {
      orbit(t, stage, geo, cameraHeightKm);
      plasma(t, state);
      splash(t, state);
    },
  };
}
