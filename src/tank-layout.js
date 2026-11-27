// Schematic dimensions in metres. Each tank's bounds are measured from its
// stage base. The renderer and the liquid model share the same closed vessel.
export const radius = 4.13;
export const cap = 1.8;
export const workingFill = 0.94;
export const layouts = {
  booster: { length: 71, methane: [43.4, 66], oxygen: [4.8, 43] },
  ship: { length: 50, methane: [19.8, 30.3], oxygen: [3.8, 19.4] },
};
