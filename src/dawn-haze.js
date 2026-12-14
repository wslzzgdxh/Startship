// Sample a broad patch around the photographed horizon. Directional haze
// fades out overhead and underfoot, where a compass bearing is undefined.
export const dawnHazeGLSL = `
  vec3 dawnHaze(sampler2D panorama, vec3 ray) {
    vec3 diffuseAir = vec3(.19, .22, .27);
    float horizontal = dot(ray.xz, ray.xz);
    if (horizontal < .1) return diffuseAir;
    float u = .719 - atan(ray.z, ray.x) / 6.2831853;
    vec3 horizon = textureLod(panorama, vec2(u, .52), 7.).rgb;
    return mix(diffuseAir, horizon, .82 * smoothstep(.1, .98, horizontal));
  }
`;

// Preserve the azimuth-dependent dawn light. Remove stock panorama cloud
// silhouettes where cloud locations instead come from the launch-day scans.
export const coastalSkyGLSL = `
  vec3 coastalSky(sampler2D panorama, vec2 uv) {
    vec3 broad = textureLod(panorama, uv, 7.).rgb;
    float above = smoothstep(.5, .98, uv.y);
    return mix(broad,vec3(.075,.15,.225),.67*above);
  }
`;
