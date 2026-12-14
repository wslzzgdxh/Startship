import * as THREE from 'three';
import { flight15Times } from './flight15.js';
import { coastalWaterGLSL } from './flight15-water.js';

const asset = (name) => import.meta.env.BASE_URL + 'assets/' + name;
const radians = Math.PI / 180;
const pad1ToPad2 = new THREE.Vector2(-374, -40);

// The globe and the local DEM share an east/up/south tangent frame. Rays intersect
// the Earth in kilometres; rockets, tower and local terrain are drawn in metres.
export function createFlight15Earth(scene, site, manager) {
  const loader = new THREE.TextureLoader(manager);
  function colorTexture(file) {
    const map = loader.load(asset(file));
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }
  const globe = colorTexture('earth-october.webp');
  globe.wrapS = THREE.RepeatWrapping;
  const daily = colorTexture('flight15-viirs-nov14.jpg');
  const relief = loader.load(asset('earth-relief.png'));
  daily.wrapS = relief.wrapS = THREE.RepeatWrapping;
  const coast = colorTexture('boca-regional.webp');
  const launchClouds = loader.load(asset('flight15-clouds-launch.png'));
  const returnCloudsMap = loader.load(asset('flight15-clouds-return.png'));
  const uniforms = {
    globe: { value: globe },
    coast: { value: coast },
    daily: { value: daily },
    relief: { value: relief },
    height: { value: 0.06 },
    frame: { value: new THREE.Matrix3() },
    sun: { value: new THREE.Vector3() },
    eyeLonLat: { value: new THREE.Vector2() },
    cloudCover: { value: 0 },
    underDeck: { value: 0 },
    weather: { value: launchClouds },
    met: { value: 0 },
    offshore: { value: 0 },
    seaShutdown: { value: flight15Times.boosterOcean },
    seaOrigin: { value: new THREE.Vector2() },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
      uniforms,
      vertexShader: `
      varying vec3 sight;
      void main() {
        sight=position;
        vec4 q=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
        gl_Position=q.xyww;
      }`,
      fragmentShader: `
      varying vec3 sight;
      uniform mat3 frame;
      uniform sampler2D globe,coast,weather,daily,relief;
      uniform vec3 sun;
      uniform vec2 eyeLonLat;
      uniform float height,cloudCover,underDeck;
      const float pi=3.14159265;
      float hash(vec2 p) {
        vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
      }
      ${coastalWaterGLSL}
      float terrainKm(vec2 uv){
        float sampleHeight=texture2D(relief,uv).r;
        return 9.*sampleHeight*sampleHeight;
      }
      vec2 geoUV(vec3 n){
        return vec2(atan(n.z,n.x)/(2.*pi)+.5,asin(clamp(n.y,-1.,1.))/pi+.5);
      }
      void main() {
        vec3 ray=normalize(sight),localSun=sun*frame;
        float dq=dot(ray,localSun);
        float day=smoothstep(-.14,.16,localSun.y);
        float twilight=exp(-abs(localSun.y)*8.);
        float h=max(.00000002,height/6371.),eye=1.+h;
        float b=eye*ray.y,c=h*(2.+h),disc=b*b-c;
        float limb=-sqrt(c)/eye;
        float above=ray.y-limb;
        float air=exp(-height/16.);
        float fringeKm=ray.y<0.?6371.*(eye*length(ray.xz)-1.):height;
        float fringe=exp(-abs(fringeKm)/13.);
        vec3 hotSky=mix(vec3(.46,.61,.77),vec3(.065,.22,.49),smoothstep(-.02,.62,ray.y));
        hotSky+=twilight*pow(max(dq,0.),4.)*vec3(.67,.16,.005);
        vec3 outerSky=vec3(.0003,.0006,.0015);
        vec2 stars=vec2(atan(ray.z,ray.x),asin(ray.y))*740.;
        outerSky+=.25*step(.999,hash(floor(stars)))*(1.-smoothstep(.04,.27,length(fract(stars)-.5)));
        vec3 sky=mix(outerSky,hotSky,air*(.06+.94*day));
        float lowAir=1.-smoothstep(1.2,19.,height);
        vec3 horizonMist=mix(vec3(.06,.095,.13),vec3(.48,.56,.61),day);
        horizonMist+=twilight*vec3(.24,.072,.017)*pow(max(dq,0.),3.);
        sky=mix(sky,horizonMist,.72*lowAir*exp(-abs(above)*13.));
        sky+=day*vec3(.075,.27,.59)*fringe*smoothstep(12.,55.,height);
        sky+=smoothstep(.99975,.99999,dq)*vec3(1.5,1.19,.74);
        if (b<0. && disc>=0.) {
          float distance=c/(-b+sqrt(disc));
          vec3 normal=normalize(frame*(vec3(0.,eye,0.)+ray*distance));
          vec2 uv=geoUV(normal);
          // Refine the visible surface against ETOPO 2022 outside the local DEM.
          float mountain=terrainKm(uv)*smoothstep(8.,22.,height)/6371.;
          if(mountain>0.){
            float highC=(h-mountain)*(2.+h+mountain);
            distance=highC/(-b+sqrt(max(0.,b*b-highC)));
            normal=normalize(frame*(vec3(0.,eye,0.)+ray*distance));
            uv=geoUV(normal);
          }
          vec2 ll=(uv-.5)*vec2(360.,180.);
          vec3 ground=texture2D(globe,uv).rgb;
          // A dated daily composite supplies the orbital view. Locally, use
          // cloud-free coastal imagery beneath the two GOES observations.
          float dayMap=smoothstep(3800.,4600.,met)*smoothstep(40.,100.,height)
              *(1.-smoothstep(55.,60.,abs(ll.y)));
          vec3 viirs=texture2D(daily,vec2(uv.x,ll.y/120.+.5)).rgb;
          ground=mix(ground,viirs,dayMap*smoothstep(.0001,.003,dot(viirs,vec3(1.))));
          vec2 q=(ll-vec2(-100.,23.))/vec2(8.,7.);
          float edge=min(min(q.x,1.-q.x),min(q.y,1.-q.y));
          ground=mix(ground,texture2D(coast,clamp(q,0.,1.)).rgb,smoothstep(0.,.07,edge)*(1.-dayMap));
          float groundDay=smoothstep(-.11,.10,dot(normal,sun));
          vec3 surface=ground*(.012+groundDay*(.22+.79*max(0.,dot(normal,sun))));
          float slantKm=distance*6371.;
          if (offshore>.001 && slantKm<10.) {
            vec2 hit=cameraPosition.xz+ray.xz*(slantKm*1000.);
            float weight=offshore*(1.-smoothstep(3.,10.,slantKm));
            surface=mix(surface,gulfWater(hit,ray,localSun,slantKm*1000.),weight);
          }
          float haze=1.-exp(-slantKm*min(1.,7.5/max(.01,height))/96.);
          sky=mix(surface,mix(vec3(.014,.022,.038),vec3(.26,.37,.48),groundDay),.76*haze);
          sky+=vec3(.07,.17,.30)*fringe*smoothstep(15.,65.,height)*groundDay;
          float airPath=1.-exp(-slantKm*.29);
          sky=mix(sky,horizonMist,lowAir*.87*max(airPath,exp(-abs(above)*84.)));
        }
        // GOES-19 confidence and cloud-top retrievals. Sample in three
        // height bands to retain parallax above, within and below cloud.
        if (cloudCover>.002 && abs(ray.y)>.002) {
          for (int i=0;i<3;i++) {
            float layer=ray.y>0.?float(2-i):float(i);
            float nominal=layer<.5?1.4:layer<1.5?4.6:9.5;
            float along=(nominal-height)/ray.y;
            if(along< -6. || along>125.)continue;
            vec2 loc=eyeLonLat+ray.xz*max(0.,along)/vec2(100.,-111.);
            vec2 q=(loc-vec2(-100.,23.))/vec2(8.,7.);
            if(min(min(q.x,1.-q.x),min(q.y,1.-q.y))<0.)continue;
            vec3 obs=texture2D(weather,q).rgb;
            float top=obs.g>.002?obs.g*16.575:1.8;
            float mid=top*.8;
            along=(mid-height)/ray.y;
            if(along<0. || along>110.)continue;
            loc=eyeLonLat+ray.xz*along/vec2(100.,-111.);
            q=(loc-vec2(-100.,23.))/vec2(8.,7.);
            if(min(min(q.x,1.-q.x),min(q.y,1.-q.y))<0.)continue;
            obs=texture2D(weather,q).rgb;
            top=obs.g>.002?obs.g*16.575:1.8;
            float band=layer<.5?1.-smoothstep(2.4,3.7,top):layer<1.5?
              smoothstep(2.4,3.7,top)*(1.-smoothstep(6.1,8.,top)):smoothstep(6.1,8.,top);
            vec2 km=(loc-vec2(-97.,26.))*vec2(100.,-111.);
            float billow=.54*noise(km*.92)+.27*noise(km*2.37)+.19*noise(km*5.7);
            float alpha=smoothstep(.11,.85,obs.r+.32*(billow-.52))*obs.b*band*cloudCover
              *(1.-smoothstep(70.,110.,along));
            vec3 tint=mix(vec3(.29,.35,.41),vec3(.92,.94,.94),.36+.46*billow-.21*ray.y);
            // The GOES mask locates the deck. The shading of its underside
            // is illustrative, guided by the low angle Flight 15 footage.
            if (underDeck>0. && ray.y>0.) {
              float folds=.73*billow+.17*noise(km*9.)+.10*noise(km*16.);
              vec3 base=mix(vec3(.085,.101,.128),vec3(.44,.47,.52),smoothstep(.22,.78,folds));
              tint=mix(tint,base,underDeck);
            }
            sky=mix(sky,tint,alpha*.87);
          }
          vec3 overhead=texture2D(weather,(eyeLonLat-vec2(-100.,23.))/vec2(8.,7.)).rgb;
          float immersion=exp(-abs(height-.80*overhead.g*16.575)*5.);
          sky=mix(sky,vec3(.63,.67,.69),cloudCover*overhead.r*overhead.b*.42*immersion);
          // Haze masks the finite horizontal extent of the local observation.
          if (ray.y>0.) sky=mix(sky,horizonMist,underDeck*(1.-smoothstep(.012,.115,ray.y)));
        }
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);

  // Original USGS coordinates are relative to Pad 1. Keep the same survey
  // georeferencing and move the new launch equipment to Pad 2.
  const wide = colorTexture('gulf.webp'),
    local = colorTexture('starbase.webp');
  const fallback = new THREE.PlaneGeometry(15000, 15000);
  fallback.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(
    fallback,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        wide: { value: wide },
        local: { value: local },
        sun: { value: new THREE.Vector3() },
        opacity: { value: 1 },
      },
      vertexShader: `
      varying vec2 xy; varying vec3 n; varying float dist;
      void main() {
        xy=(position.xz+vec2(175.,140.))*vec2(1.,-1.);
        vec4 mv=modelViewMatrix*vec4(position,1.);
        dist=length(mv.xyz);n=normal;gl_Position=projectionMatrix*mv;
      }`,
      fragmentShader: `
      varying vec2 xy; varying vec3 n; varying float dist;
      uniform sampler2D wide,local; uniform vec3 sun; uniform float opacity;
      void main(){
        float extent=max(abs(xy.x),abs(xy.y));
        float fade=(1.-smoothstep(5900.,7480.,extent))*opacity;
        if(fade<.002) discard;
        vec3 color=mix(texture2D(local,xy/1100.+.5).rgb,texture2D(wide,xy/15000.+.5).rgb,smoothstep(480.,548.,extent));
        color*=.54+.53*max(0.,dot(normalize(n),sun));
        float mist=1.-exp(-dist*.00030);
        gl_FragColor=vec4(mix(color,vec3(.435,.515,.56),mist*.85),fade);
        #include <colorspace_fragment>
      }`,
    }),
  );
  ground.position.set(-pad1ToPad2.x, 0, -pad1ToPad2.y);
  ground.renderOrder = -80;
  site.add(ground);
  new THREE.FileLoader(manager)
    .setResponseType('arraybuffer')
    .load(asset('boca-chica-terrain.bin'), (buffer) => {
      const count = new DataView(buffer).getUint32(0, true);
      const positions = new Float32Array(buffer, 4, count * 3);
      const g = new THREE.BufferGeometry();
      ground.geometry = g;
      fallback.dispose();
      g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer, 4 + positions.byteLength), 1));
      g.computeVertexNormals();
      g.computeBoundingSphere();
    });

  const localSun = new THREE.Vector3();
  const cloudMist = new THREE.FogExp2(0xd8dde0, 0);
  scene.fog = cloudMist;
  return (t, geo, height, returnClouds) => {
    const lat = geo.latitude * radians,
      lon = geo.longitude * radians;
    const sl = Math.sin(lat),
      cl = Math.cos(lat),
      so = Math.sin(lon),
      co = Math.cos(lon);
    uniforms.frame.value.set(-so, cl * co, sl * co, 0, sl, -cl, co, cl * so, sl * so);
    // Approximate solar geometry for November 13/14, starting at 22:47:36 UTC.
    const solarLon = (-166.9 - t / 240) * radians,
      decl = -18.1 * radians;
    uniforms.sun.value.set(
      Math.cos(decl) * Math.cos(solarLon),
      Math.sin(decl),
      Math.cos(decl) * Math.sin(solarLon),
    );
    const ecef = uniforms.sun.value;
    localSun.set(
      -so * ecef.x + co * ecef.z,
      cl * co * ecef.x + sl * ecef.y + cl * so * ecef.z,
      sl * co * ecef.x - cl * ecef.y + sl * so * ecef.z,
    );
    uniforms.height.value = Math.max(0.001, height);
    uniforms.met.value = t;
    uniforms.seaOrigin.value.set(-site.position.x, -site.position.z);
    const timeToShutdown = t - flight15Times.boosterOcean;
    uniforms.offshore.value =
      timeToShutdown < 8 && timeToShutdown > -55 ? 1 - THREE.MathUtils.smoothstep(height, 0.85, 3.3) : 0;
    const inRegion = geo.longitude > -100 && geo.longitude < -92 && geo.latitude > 23 && geo.latitude < 30;
    const relevant = t < 800 || returnClouds;
    const highCloudFade = returnClouds
      ? THREE.MathUtils.smoothstep(height, 40, 100)
      : THREE.MathUtils.smoothstep(height, 110, 220);
    uniforms.cloudCover.value = inRegion && relevant ? 1 - highCloudFade : 0;
    uniforms.weather.value = returnClouds ? returnCloudsMap : launchClouds;
    uniforms.eyeLonLat.value.set(geo.longitude, geo.latitude);
    ground.material.uniforms.sun.value.copy(localSun);
    // The return scan is overcast with a ~3 km cloud top. Fade out the local
    // mesh as the line of sight crosses the cloud deck so it cannot hide it.
    const nearReturn =
      returnClouds && Math.abs(geo.longitude + 97.158) < 0.14 && Math.abs(geo.latitude - 26) < 0.14;
    uniforms.underDeck.value = nearReturn ? 1 - THREE.MathUtils.smoothstep(height, 1.9, 3.1) : 0;
    const deck = nearReturn ? THREE.MathUtils.smoothstep(height, 1.75, 2.45) : 0;
    cloudMist.density = deck * (1 - THREE.MathUtils.smoothstep(height, 2.65, 3.15)) * 0.005;
    ground.material.uniforms.opacity.value = (1 - THREE.MathUtils.smoothstep(height, 1.5, 6)) * (1 - deck);
    ground.visible = ground.material.uniforms.opacity.value > 0.001;
    return localSun;
  };
}
