import * as THREE from 'three';

// Arrange the glow discs in the same order as the instrument panel. Their planes
// sit just inside each nozzle lip, so an orbiting camera can look into the bells.
export function addEngineGlow(vehicle, stage) {
  const centers = [];
  function ring(n, radius, mouth, y, offset) {
    for (let i = 0; i < n; i++) {
      const angle = offset + (2 * Math.PI * i) / n;
      centers.push([radius * Math.sin(angle), y, radius * Math.cos(angle), mouth]);
    }
  }
  if (stage === 'ship') {
    ring(3, 0.94, 0.56, 0.8, Math.PI / 3);
    ring(3, 2.8, 1.03, 0.38, 0);
  } else {
    ring(3, 0.86, 0.49, 0.11, 0);
    ring(10, 2.25, 0.51, 0.11, 0.12);
    ring(20, 3.71, 0.48, 0.11, 0);
  }
  const uniforms = { elapsed: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 at;
      varying float phase;
      void main() {
        at=uv*2.-1.;
        phase=instanceMatrix[3].x+instanceMatrix[3].z;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float elapsed;
      varying vec2 at;
      varying float phase;
      void main(){
        float r=length(at);
        float alpha=1.-smoothstep(.70,1.,r);
        if(alpha<.01)discard;
        float flicker=.87+.13*sin(26.*elapsed+phase);
        vec3 color=mix(vec3(.98,.96,.78),vec3(.47,.54,1.),smoothstep(.28,.97,r));
        gl_FragColor=vec4(color*1.6,alpha*flicker);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), material, centers.length);
  const instance = new THREE.Object3D();
  instance.rotation.x = Math.PI / 2;
  centers.forEach(([x, y, z, scale], i) => {
    instance.position.set(x, y, z);
    instance.scale.setScalar(scale);
    instance.updateMatrix();
    glow.setMatrixAt(i, instance.matrix);
  });
  glow.name = stage + ' engine glow';
  glow.frustumCulled = false;
  glow.count = 0;
  vehicle.add(glow);
  return (time, count) => {
    glow.visible = count > 0;
    glow.count = count;
    uniforms.elapsed.value = time;
  };
}
