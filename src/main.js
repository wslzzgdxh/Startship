import './style.css';

const url = new URL(location.href);
const isHistorical = url.searchParams.get('mission') === '5';
const selector = document.getElementById('mission-select');
selector.value = isHistorical ? '5' : '15';
document.getElementById('mission-date').textContent = isHistorical ? '2024.10.13' : '2026.11.13–14';
document.documentElement.dataset.mission = selector.value;
selector.addEventListener('change', () => {
  const next = new URL(location.href);
  next.searchParams.set('mission', selector.value);
  // Each flight has its own timeline and vehicle cameras.
  for (const key of ['view', 'seat', 't', 'detail']) next.searchParams.delete(key);
  location.assign(next);
});
if (isHistorical) await import('./app.js');
else await import('./flight15-app.js');
