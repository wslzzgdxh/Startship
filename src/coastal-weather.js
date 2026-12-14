import * as THREE from 'three';
import { EARTH_RADIUS_KM } from './geography.js';

const west = -100, south = 23, east = -92, north = 30;
const kmPerDegree = Math.PI * EARTH_RADIUS_KM / 180;
const asset = (name) => import.meta.env.BASE_URL + 'assets/' + name;

// GOES-16 cloud confidence and cloud-top retrievals in two scans ten minutes
// apart. Deterministic sub-pixel ellipsoids give the satellite cells depth.
export function createCoastalWeather(scene) {
  const uniforms = {
    eyeGeo: { value: new THREE.Vector3() }, kmEast: { value: 100 },
    scanBlend: { value: 0 }, visibility: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    // Composite behind the vehicle, after the similarly composited satellite
    // Earth. The fading near-field DEM must not cut a remote cloud in half.
    uniforms, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor,
    vertexShader: `
      uniform vec3 eyeGeo;
      uniform float kmEast, scanBlend, visibility;
      attribute vec4 column; // longitude, latitude, observed top km, confidence
      attribute vec3 shape; // radius km, deterministic noise seed, scan index
      varying vec2 disk;
      varying float seed, opacity, lightSide, sunward;
      void main() {
        float top = column.z;
        float thickness = min(top*.87, .23 + .29*top)/(1.+.24*max(0.,top-3.));
        vec2 horizontal = (column.xy-eyeGeo.xy)*vec2(kmEast,-${kmPerDegree.toFixed(5)});
        float distanceKm = length(horizontal);
        vec3 center = vec3(horizontal.x, top-.47*thickness-eyeGeo.z
          -dot(horizontal,horizontal)/${(2*EARTH_RADIUS_KM).toFixed(1)}, horizontal.y);
        vec3 ray = normalize(center);
        vec3 right = length(ray.xz) > .0001 ? normalize(cross(ray,vec3(0,1,0))) : vec3(1,0,0);
        vec3 up = cross(right,ray);
        disk = position.xy;
        float span = length(vec2(ray.y*shape.x, length(ray.xz)*thickness*.54));
        vec3 km = center + right*disk.x*shape.x + up*disk.y*span;
        vec4 clip = projectionMatrix*vec4(mat3(viewMatrix)*(1000.*km),1.);
        // Keep very remote clouds behind local geometry even past the vehicle camera's far plane.
        clip.z = min(clip.z,clip.w*.9999998);
        gl_Position = clip;
        seed = shape.y;
        float epochWeight = mix(1.-scanBlend,scanBlend,shape.z);
        float horizonKm = sqrt(12742.*max(0.,eyeGeo.z)) + sqrt(12742.*top);
        opacity = column.w*visibility*epochWeight*(1.-smoothstep(horizonKm-3.,horizonKm+3.,distanceKm))
          * exp(-distanceKm/115.)*(1.-smoothstep(64.,110.,distanceKm));
        sunward = dot(ray,normalize(vec3(.96,.07,.22)));
        lightSide = -ray.y;
      }`,
    fragmentShader: `
      varying vec2 disk;
      varying float seed, opacity, lightSide, sunward;
      float hash(vec2 p) {
        vec3 h = fract(p.xyx * .1031);
        h += dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main() {
        float r = dot(disk,disk);
        if (r > 1. || opacity < .002) discard;
        vec2 p = disk*vec2(3.2,2.2)+vec2(seed,seed*.61);
        float billow = .63*noise(p)+.26*noise(2.2*p)+.11*noise(5.1*p);
        float wisps = smoothstep(.22,.77,billow+.16*(1.-r));
        float body = (1.-smoothstep(.02,1.,r))*wisps;
        float exposure = clamp(.46+.30*lightSide+.28*disk.y+.40*(billow-.5),0.,1.);
        vec3 color = mix(vec3(.21,.23,.26),vec3(.66,.64,.62),exposure);
        color += vec3(.13,.063,.021)*max(0.,sunward)*(1.-.55*body);
        gl_FragColor = vec4(color, .78*opacity*body);
        #include <colorspace_fragment>
      }`,
  });
  const groups = [];
  const quad = new THREE.PlaneGeometry(2, 2);
  let loaded = false;
  new THREE.ImageLoader().load(asset('boca-clouds.png'), (image) => {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const rgba = ctx.getImageData(0, 0, image.width, image.height).data;
    const width = image.width/2, height = image.height, tiles = new Map();
    let randomState = 5481;
    const random = () => ((randomState = (Math.imul(1664525,randomState) + 1013904223) >>> 0) / 4294967296);
    for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
      const lon = west + (x+.5)*(east-west)/width;
      const lat = north - (y+.5)*(north-south)/height;
      const tileX = Math.floor(x/16), tileY = Math.floor(y/16);
      const key = tileY*width+tileX;
      for (let scan=0; scan<2; scan++) {
        const i = 4*(y*image.width + scan*width + x);
        if (rgba[i] < 24 || !rgba[i+1]) continue;
        if (!tiles.has(key)) tiles.set(key,{
          lon: west + (tileX*16+8)*(east-west)/width,
          lat: north - (tileY*16+8)*(north-south)/height, columns: [], shapes: [],
        });
        const tile = tiles.get(key), confidence = rgba[i]/255;
        for (let n=0; n<3; n++) {
          tile.columns.push(lon+(random()-.5)*.016, lat+(random()-.5)*.016,
            rgba[i+1]*.065*(.91+.09*random()), confidence);
          tile.shapes.push(.68+random()*1.00, random()*127, scan);
        }
      }
    }
    for (const {lon,lat,columns,shapes} of tiles.values()) {
      const g = new THREE.InstancedBufferGeometry();
      g.index = quad.index;
      g.setAttribute('position',quad.attributes.position);
      g.setAttribute('column',new THREE.InstancedBufferAttribute(new Float32Array(columns),4));
      g.setAttribute('shape',new THREE.InstancedBufferAttribute(new Float32Array(shapes),3));
      const mesh = new THREE.Mesh(g,material);
      mesh.frustumCulled = false;
      mesh.visible = false;
      mesh.renderOrder = -58;
      scene.add(mesh);
      groups.push({mesh,lon,lat});
    }
    loaded = true;
  });
  return (t, longitude, latitude, height) => {
    const kmEast = kmPerDegree * Math.cos(THREE.MathUtils.degToRad(latitude));
    const visibility = 1 - THREE.MathUtils.smoothstep(height,38,62);
    const regional = loaded && longitude>west-1.3 && longitude<east+1.3 && latitude>south-1.2 && latitude<north+1.2;
    uniforms.eyeGeo.value.set(longitude,latitude,height);
    uniforms.kmEast.value = kmEast;
    uniforms.scanBlend.value = THREE.MathUtils.clamp((t+144)/600,0,1);
    uniforms.visibility.value = visibility;
    for (const {mesh,lon,lat} of groups) {
      mesh.visible = regional && visibility>0 && Math.hypot((lon-longitude)*kmEast,(lat-latitude)*kmPerDegree)<135;
    }
    return regional ? visibility : 0;
  };
}
