export function engineMap(count) {
  const circles = [];
  const nozzle = (x, y, r, i) =>
    '<g data-engine="' +
    i +
    '"><circle class="bell" cx="' +
    x +
    '" cy="' +
    y +
    '" r="' +
    r +
    '"/><circle class="throat" cx="' +
    x +
    '" cy="' +
    y +
    '" r="' +
    r * 0.47 +
    '"/></g>';
  function ring(number, radius, size, start) {
    for (let i = 0; i < number; i++) {
      const a = (i * 2 * Math.PI) / number - Math.PI / 2 + start;
      circles.push(
        nozzle(
          (80 + Math.cos(a) * radius).toFixed(2),
          (80 + Math.sin(a) * radius).toFixed(2),
          size,
          circles.length,
        ),
      );
    }
  }
  if (count === 33) {
    ring(3, 11, 6.8, 0);
    ring(10, 30, 6.9, 0.3);
    ring(20, 49, 6.65, 0);
  } else {
    ring(3, 17, 8, 0);
    ring(3, 38, 14, Math.PI / 3);
  }
  const ticks = Array.from(
    { length: 60 },
    (_, i) => '<path d="M80 11v' + (i % 5 === 0 ? 5 : 2) + '" transform="rotate(' + i * 6 + ' 80 80)"/>',
  ).join('');
  return (
    '<svg viewBox="0 0 160 160" role="img" aria-label="' +
    count +
    ' 台猛禽发动机底视布局"><defs><pattern id="enginegrid" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M12 0H0v12" fill="none" stroke="#2b3234" stroke-width=".5"/></pattern></defs><rect x="1" y="1" width="158" height="158" rx="3" fill="url(#enginegrid)"/><g fill="none" stroke="#4d595b" stroke-width=".8"><circle cx="80" cy="80" r="62"/><circle cx="80" cy="80" r="58" stroke="#363e40"/>' +
    ticks +
    '<path d="M2 80h15m126 0h15M80 2v7m0 142v7"/></g>' +
    circles.join('') +
    '</svg>'
  );
}
