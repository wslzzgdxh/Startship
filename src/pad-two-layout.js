// Scene coordinates for matching silhouettes, not survey or engineering data.
// NSF Flight 15 (04:30): the captured nose sits just below the tower crown.
// The upper rail is roughly a quarter of a ship length below that nose.
export const padTwo = Object.freeze({
  towerX: -26.5,
  towerTip: 476 * 0.3048,
  mountTop: 17,
  railHeight: 130,
  shipContact: 37, // Y in the unscaled 50-unit hull
  serviceDeck: 89.6,
});
