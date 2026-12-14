import * as THREE from 'three';

const loadAsset = (file) => import.meta.env.BASE_URL + 'assets/' + file;
const Z_AXIS = new THREE.Vector3(0, 0, 1);

function seededRandom() {
  let state = 7307;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function particleQuads(count) {
  const plane = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.getAttribute('position'));
  geometry.setAttribute('uv', plane.getAttribute('uv'));
  const rand = seededRandom(),
    seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = rand();
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = count;
  return geometry;
}

function cloudBank(scene, texture, count, motion, tint, opacity) {
  const uniforms = {
    cloudMap: { value: texture },
    t: { value: 0 },
    strength: { value: 0 },
    origin: { value: new THREE.Vector3() },
    tint: { value: new THREE.Color(tint) },
    opacity: { value: opacity },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 seed;
      uniform float t,strength;
      uniform vec3 origin;
      varying vec2 sampleUv;
      varying float alpha;
      void main(){
        float age=fract(t*(.105+.035*seed.z)+seed.x);
        float angle=seed.y*6.283185;
        vec3 drift=vec3(0.);
        float size=1.;
        ${motion}
        vec4 center=modelViewMatrix*vec4(origin+drift,1.);
        vec2 p=position.xy;
        float spin=(seed.z-.5)*2.7+age*(seed.w-.5);
        mat2 rotate=mat2(cos(spin),sin(spin),-sin(spin),cos(spin));
        center.xy += rotate*p*size;
        gl_Position=projectionMatrix*center;
        float tile=floor(seed.w*4.);
        sampleUv=(uv+vec2(mod(tile,2.),floor(tile/2.)))*.5;
        alpha=strength*smoothstep(0.,.12,age)*(1.-smoothstep(.48,1.,age));
      }`,
    fragmentShader: `
      varying vec2 sampleUv;
      varying float alpha;
      uniform vec3 tint;
      uniform float opacity;
      uniform sampler2D cloudMap;
      void main(){
        vec4 sampleColor=texture2D(cloudMap,sampleUv);
        float visibility=sampleColor.a*alpha*opacity;
        if(visibility<.006)discard;
        gl_FragColor=vec4(tint*sampleColor.r,visibility);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const group = new THREE.Mesh(particleQuads(count), mat);
  group.frustumCulled = false;
  scene.add(group);
  return function update(time, origin, strength) {
    group.visible = strength > 0.003;
    uniforms.origin.value.copy(origin);
    uniforms.t.value = time;
    uniforms.strength.value = strength;
  };
}

function spray(scene) {
  const uniforms = { t: { value: 0 }, strength: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 seed;
      uniform float t,strength;
      varying float alpha;
      varying vec2 uv0;
      void main(){
        float age=fract(t*(1.0+seed.w*.28)+seed.x);
        float a=6.283185*(floor(seed.y*38.)/38.+.009*(seed.z-.5));
        float speed=(9.+8.*seed.z)*age;
        float radius=2.4+speed;
        vec3 drop=vec3(cos(a)*radius,1.5+age*(15.+7.*seed.w)-age*age*22.,sin(a)*radius);
        vec3 velocity=vec3(cos(a)*(9.+8.*seed.z),15.+7.*seed.w-age*44.,sin(a)*(9.+8.*seed.z));
        vec4 p=modelViewMatrix*vec4(drop,1.);
        vec2 flow=normalize((mat3(viewMatrix)*velocity).xy+vec2(.0001));
        p.xy+=flow*position.y*(.4+seed.x*.85)+vec2(-flow.y,flow.x)*position.x*(.12+age*.21);
        uv0=uv;
        alpha=strength*max(0.,1.-age)*smoothstep(-.4,.5,drop.y);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec2 uv0;
      varying float alpha;
      void main(){
        float r=length((uv0-.5)*2.);
        gl_FragColor=vec4(.78,.88,.98,(1.-smoothstep(.06,1.,r))*.67*alpha);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(particleQuads(2300), material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return (time, power) => {
    mesh.visible = power > 0.003;
    uniforms.t.value = time;
    uniforms.strength.value = power;
  };
}

function exhaust(scene, width, length) {
  const group = new THREE.Group();
  const geom = new THREE.CylinderGeometry(1, 1, 1, 40, 28, true);
  geom.translate(0, -0.5, 0);
  const layers = [0, 1].map((core) => {
    const uniforms = {
      t: { value: 0 },
      power: { value: 0 },
      core: { value: core },
      radius: { value: width },
      tail: { value: length },
      seaLevel: { value: 0 },
    };
    const material = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float t,power,core,radius,tail,seaLevel;
        varying vec2 flow;
        varying float ground;
        void main(){
          float h=-position.y;
          float ang=uv.x*6.283185;
          float noise=sin(ang*5.+h*36.-t*11.)*.40+sin(ang*9.-h*27.+t*19.)*.23;
          float bell=max(.05,1.+.17*sin(h*32.)+h*noise+(1.-core)*h*.68-core*h*.49);
          float wave=1.+.075*sin(t*9.3+ang*2.)+.04*sin(t*21.+ang*7.);
          vec3 p=position;
          p.xz*=radius*(.22+.78*sqrt(power))*mix(1.,.58,core)*bell;
          p.y*=tail*(.21+.79*power)*mix(1.,.78,core)*mix(1.,wave,h);
          vec4 world=modelMatrix*vec4(p,1.);
          ground=world.y-seaLevel;
          flow=vec2(uv.x,h);
          gl_Position=projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader: `
        uniform float power,t,core;
        varying vec2 flow;
        varying float ground;
        void main(){
          if(ground<.12)discard;
          float h=flow.y;
          float a=flow.x*6.283185;
          float combustion=sin(a*10.+h*48.-t*16.)*.14+sin(h*24.-t*13.+a*5.)*.13;
          float taper=clamp((1.-h+combustion*h)*1.2,0.,1.);
          float shock=.5+.5*cos(h*36.);
          vec3 outer=mix(vec3(.42,.26,.83),vec3(1.,.32,.045),smoothstep(.12,.56,h));
          vec3 inner=mix(vec3(.6,.84,1.),vec3(1.,.81,.44),smoothstep(.07,.42,h));
          vec3 c=mix(outer,inner,core)*(1.3+.8*shock);
          float alpha=power*taper*taper*(.23+.37*core)*(.78+.22*shock);
          gl_FragColor=vec4(c,alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const shell = new THREE.Mesh(geom, material);
    shell.frustumCulled = false;
    group.add(shell);
    return uniforms;
  });
  const glow = new THREE.PointLight('#ffbd75', 0, 34, 1.4);
  group.add(glow);
  scene.add(group);
  return (time, position, angle, power, seaLevel = 0) => {
    group.visible = power > 0.001;
    if (!group.visible) return;
    group.position.copy(position);
    group.rotation.z = angle;
    for (const uniforms of layers) {
      uniforms.t.value = time;
      uniforms.power.value = power;
      uniforms.seaLevel.value = seaLevel;
    }
    glow.intensity = power * 90 * (0.9 + 0.1 * Math.sin(time * 15));
  };
}

function setPosition(dst, src) {
  return src?.isVector3 ? dst.copy(src) : dst.fromArray(src);
}

export function createEffects(scene) {
  const vapor = new THREE.TextureLoader().load(loadAsset('vapor.webp'));
  const exhaustCloud = cloudBank(
    scene,
    vapor,
    195,
    `
    float radius=age*(26.+48.*seed.w);
    drift=vec3(cos(angle)*radius+age*7.,1.+age*(7.+23.*seed.z),sin(angle)*radius);
    size=5.+age*(32.+22.*seed.w);
  `,
    '#c8c5b9',
    0.77,
  );
  const fog = cloudBank(
    scene,
    vapor,
    95,
    `
    float radius=4.+age*(8.+23.*seed.w);
    drift=vec3(cos(angle)*radius+age*3.,1.3+age*(3.+6.*seed.z),sin(angle)*radius);
    size=3.+age*(9.+15.*seed.w);
  `,
    '#e1e5e3',
    0.54,
  );
  const chillVent = cloudBank(
    scene,
    vapor,
    85,
    `
    drift=vec3(age*(6.+9.*seed.z),-age*(3.+11.*age)+sin(angle)*age*2.,age*(4.+4.*cos(angle)));
    size=1.+age*(5.+10.*seed.w);
  `,
    '#e4e5e3',
    0.38,
  );
  const baseVent = cloudBank(
    scene,
    vapor,
    75,
    `
    drift=vec3(age*(14.+18.*seed.z),2.+sin(angle)*age*2.+age*age*1.5,age*(10.+12.*cos(angle)));
    size=2.2+age*(9.+9.*seed.w);
  `,
    '#dddeda',
    0.42,
  );
  const waterJets = spray(scene);
  const boostFlame = exhaust(scene, 3.95, 44),
    shipFlame = exhaust(scene, 2.75, 37);
  const bp = new THREE.Vector3(),
    sp = new THREE.Vector3(),
    vent = new THREE.Vector3();
  const base = new THREE.Vector3(),
    impact = new THREE.Vector3();
  return {
    update(time, state) {
      setPosition(bp, state.booster);
      setPosition(sp, state.ship);
      boostFlame(time, bp, state.boosterAngle, state.boostPower, state.seaLevel);
      shipFlame(time, sp, state.shipAngle, state.shipPower, state.seaLevel);
      waterJets(time, state.water);
      fog(time, base, state.water);
      const surfacePower = 1 - THREE.MathUtils.smoothstep(bp.y, 20, 132);
      impact.set(bp.x, 0, bp.z);
      exhaustCloud(time, impact, state.boostPower * surfacePower);
      const atPad = bp.y < 21 && sp.y < 96 && Math.abs(bp.x) < 1;
      const ventIntensity = atPad ? 1 - state.boostPower : 0;
      vent.set(3.5, 0, 2.4).applyAxisAngle(Z_AXIS, state.shipAngle).add(sp);
      chillVent(time, vent, ventIntensity);
      baseVent(time, base, ventIntensity);
    },
  };
}
