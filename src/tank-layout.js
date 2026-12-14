import { flight5 } from './flight5-spec.js';

// Schematic dimensions in metres. Each tank's bounds are measured from its
// stage base. The renderer and the liquid model share the same closed vessel.
export const radius = 4.13;
export const cap = 1.8;
export const workingFill = 0.94;
const boosterDomeApex = 43;
export const layouts = {
  booster: { length: flight5.booster.heightM, methane: [boosterDomeApex - cap, 66], oxygen: [4.8, boosterDomeApex] },
  ship: { length: flight5.ship.heightM, methane: [19.8, 30.3], oxygen: [3.8, 19.4] },
};

// The lower profile runs from the centre of the dish to its shoulder. On the
// booster methane tank that dish rises inward and forms the oxygen tank's roof.
export function tankProfile(radius, height, cap, inwardFloor = false, steps = 20) {
  const profile = [];
  const stem = height / 2 - cap;
  for (let j = 0; j <= steps; j++) {
    const angle = (1 - j / steps) * Math.PI / 2;
    const y = inwardFloor ? -height / 2 + cap * Math.sin(angle) : -stem - cap * Math.sin(angle);
    profile.push([j === 0 ? 0 : radius * Math.cos(angle), y]);
  }
  for (let j = 0; j <= steps; j++) {
    const angle = (j / steps) * Math.PI / 2;
    profile.push([j === steps ? 0 : radius * Math.cos(angle), stem + cap * Math.sin(angle)]);
  }
  return profile;
}
