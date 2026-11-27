const paths = {
  panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16M3 9h12"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  book: '<path d="M12 6v15M12 6c-3-2-6-3-10-2v14c4-1 7 0 10 2 3-2 6-3 10-2V4c-4-1-7 0-10 2Z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.3 9.2a2.8 2.8 0 0 1 5.5.7c0 1.6-2.8 2-2.8 4M12 17h.01"/>',
  flight:
    '<path d="M8 15c-1-5 5-11 12-12 0 7-6 13-11 13l-1-1ZM8 10l-4 1-2 4 6-1M14 16l-1 5-4 1 2-6M6 18l-3 3"/><circle cx="15" cy="8.5" r="1.5"/>',
  view: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/><path d="m12 8 4 2v4l-4 2-4-2v-4Z"/>',
  expand: '<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>',
  camera: '<rect x="2" y="6" width="14" height="13" rx="2"/><path d="m16 10 6-3v11l-6-3Z"/>',
  orbit:
    '<ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-30 12 12)"/><circle cx="12" cy="12" r="2"/>',
  sequence:
    '<path d="M2 12h4m4 0h5m4 0h3"/><circle cx="8" cy="12" r="2"/><circle cx="17" cy="12" r="2"/><path d="M8 10V6m9 8v4"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1"/>',
  play: '<path d="m6 3 14 9-14 9z"/>',
  pause: '<path d="M6 4h4v16H6zm8 0h4v16h-4z"/>',
  reset: '<path d="M3 11a9 9 0 1 1 2.8 7M3 4v7h7"/>',
  pulse: '<path d="M1 12h5l3-7 5 15 3-11 2 3h4"/>',
  alt: '<path d="m2 20 7-12 3 4 3-8 7 16H2Z"/>',
  speed: '<path d="M3 18a10 10 0 1 1 18 0H3ZM12 14l5-6"/><circle cx="12" cy="14" r="1"/>',
  angle: '<path d="M3 18h18M4 18 17 4M11 18a7 7 0 0 0-2-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  engine: '<path d="M8 3h8v4l3 2-2 4 3 7H4l3-7-2-4 3-2V3ZM7 13h10M8 7h8"/>',
  systems:
    '<path d="M4 5h16M4 12h16M4 19h16"/><circle cx="9" cy="5" r="2" fill="#141719"/><circle cx="15" cy="12" r="2" fill="#141719"/><circle cx="9" cy="19" r="2" fill="#141719"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  drop: '<path d="M12 2c-2 4-8 10-8 14a8 8 0 0 0 16 0c0-4-6-10-8-14Z"/>',
  catch: '<path d="M5 21V3h5v18M5 7h5M5 14h5M10 9l11 4-1 2-10-1M10 12l8 7"/>',
  crate: '<path d="m3 7 9-5 9 5-9 5-9-5Zm0 0v10l9 5 9-5V7M12 12v10M7 5l10 5"/>',
};
export const icon = (name) =>
  '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">' + (paths[name] || '') + '</svg>';
export function mountIcons(root = document) {
  root
    .querySelectorAll('[data-icon]')
    .forEach((el) =>
      el.replaceWith(document.createRange().createContextualFragment(icon(el.dataset.icon))),
    );
}
