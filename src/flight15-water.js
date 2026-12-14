// The orbit camera is relative to the tracked vehicle. The broad spectrum of
// waves is anchored to the coast, while disturbed water follows the booster.
export const coastalWaterGLSL = `
  uniform float met, offshore, seaShutdown;
  uniform vec2 seaOrigin;
  vec3 gulfWater(vec2 relative, vec3 ray, vec3 sunlight, float rangeM) {
    vec2 p = relative + seaOrigin;
    vec2 wind = vec2(.88, .47);
    mat2 basis = mat2(wind, vec2(-wind.y, wind.x));
    vec2 q = p * basis;
    float radius = length(relative);
    float age = met - seaShutdown;
    float wash = smoothstep(-6.5,-.8,age) * (1.-smoothstep(1.,8.,age));
    float swell = noise(q * vec2(.028,.054) - vec2(.13,.085)*met);
    vec2 rough = q * vec2(.128,.51) - vec2(.09,.54)*met;
    float crossChop = noise(p*vec2(.26,.42) + vec2(.08,-.42)*met);
    float chop = noise(rough + swell*2. + .71*crossChop);
    float fine = noise(q*vec2(.81,2.3) - vec2(.08,1.04)*met + chop*2.);
    float smoothWater = 1.-smoothstep(350.,1800.,rangeM);
    float wave = (chop-.5)*.67 + (fine-.5)*smoothWater*.54 + (swell-.5)*.33 + (crossChop-.5)*.47;
    wave*=1.-smoothstep(700.,3500.,rangeM);
    vec2 slope = vec2(wave, (swell-.5)*.3 + (crossChop-.5)*.46);
    vec3 normal = normalize(vec3(slope.x*.34,1.,slope.y*.49));
    float fresnel = .035+.85*pow(1.-clamp(dot(normal,-ray),0.,1.),4.);
    vec3 base = mix(vec3(.008,.037,.079),vec3(.009,.085,.139),swell);
    vec3 reflection = mix(vec3(.18,.31,.43),vec3(.42,.52,.60),1.-max(0.,-ray.y));
    vec3 water = mix(base,reflection,fresnel) * (.88+.36*wave);
    float light = max(0.,dot(reflect(ray,normal),sunlight));
    water += vec3(.94,.68,.39)*(1.85*pow(light,125.)+.13*pow(light,10.));
    float foam = smoothstep(.84,.98,.58*chop+.42*fine);
    water += vec3(.19,.29,.35)*foam*smoothWater;
    if (wash>.001 && radius<125.) {
      float cloud = noise(relative*.075 + vec2(.74,-.53)*age);
      float crest = noise(relative*.23 + 3.*cloud - vec2(.81,.65)*age);
      float front = 25. + 3.2*age + 11.*(cloud-.5);
      float edge = radius - front;
      float bubbles = noise(relative*1.9 - 4.*age + 3.5*crest);
      float broken = .14 + .40*crest + .30*cloud + .28*bubbles;
      float ring = exp(-abs(edge)*.135);
      float streaks = sin(.86*radius-5.*age+5.*crest);
      float froth = (.7-.22*streaks)*exp(-radius*.043)+.72*ring;
      float mist = wash*exp(-radius*.035)*(.23+.32*cloud);
      float opacity = clamp(wash*broken*froth + mist,0.,.94) * (1.-smoothstep(74.,124.,radius));
      water = mix(water,vec3(.77,.84,.86),opacity);
    }
    return water;
  }
`;
