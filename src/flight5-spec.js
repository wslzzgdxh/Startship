// Public early-generation design dimensions and nominal combined LOX + methane
// capacities. The actual Flight 5 loading and tank-by-tank masses are unpublished.
export const flight5 = {
  diameterM: 9,
  booster: { heightM: 71, propellantCapacityT: 3400, engines: 33 },
  ship: { heightM: 50, propellantCapacityT: 1200, engines: 6 },
  tower: { heightM: 480 * 0.3048 },
};

// The crew compartment is a concept addition. Heights are above the ship base;
// azimuth is measured from +Z toward +X. The reference flight was uncrewed.
export const crewDeckAzimuth = 0.88;
export const crewHatch = {
  azimuth: crewDeckAzimuth - Math.PI,
  half: 0.67,
  bottom: 32.58,
  top: 34.65,
};
