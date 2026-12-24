/* RPGAtlas — src/editor/studio/studio-icons.ts
   Line icons for Atlas Studio, in the same 20-unit style as icons.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

const svg = (d: string) =>
  `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${d}</svg>`;

export const STUDIO_ICONS: Record<string, string> = {
  ground: svg('<path d="M2.5 13.5c2.4-3.2 4.6-3.2 7 0s5 3 8 0"/><path d="M2.5 17h15"/><path d="M6 8.5V4M6 4c-1.6 0-2.4 1-2.4 2.2M6 4c1.6 0 2.4 1 2.4 2.2"/>'),
  build: svg('<path d="M10 2.6 17 6.4v7.2l-7 3.8-7-3.8V6.4z"/><path d="M3 6.4l7 3.8 7-3.8M10 10.2v7.2"/>'),
  events: svg('<circle cx="10" cy="6.3" r="3.1"/><path d="M4.2 17c.5-4 2.9-5.6 5.8-5.6s5.3 1.6 5.8 5.6"/>'),
  light: svg('<circle cx="10" cy="10" r="3.4"/><path d="M10 2.4v2M10 15.6v2M2.4 10h2M15.6 10h2M4.6 4.6 6 6M14 14l1.4 1.4M15.4 4.6 14 6M6 14l-1.4 1.4"/>'),
  rules: svg('<path d="M3 5.5 4.6 7 7.4 4M3 11.5 4.6 13l2.8-3"/><path d="M10.5 5.5H17M10.5 11.5H17M3 16.5h14"/>'),
  select: svg('<path d="M5 2.8l10.2 7.4-4.8.8-2.6 4.6z"/>'),
  place: svg('<path d="M10 3.2l5.6 3v6l-5.6 3-5.6-3v-6z"/><path d="M10 7v5M7.5 9.5h5"/>'),
  paint: svg('<path d="M4 3.5h11v4H4z"/><path d="M15 5.5h2v4.2h-7v2.4"/><path d="M8.6 12.1h2.8v5H8.6z"/>'),
  turn: svg('<path d="M15.8 8.2A6.2 6.2 0 1 0 16 11.5"/><path d="M16.4 3.8v4.6h-4.6"/>'),
  raise: svg('<path d="M10 14V4M6 8l4-4 4 4M4 17h12"/>'),
  lower: svg('<path d="M10 3v10M6 9l4 4 4-4M4 17h12"/>'),
  copy: svg('<rect x="7" y="6" width="10" height="11" rx="1.5"/><path d="M4 13.5V4a1.5 1.5 0 0 1 1.5-1.5H13"/>'),
  group: svg('<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="9" y="9" width="8" height="8" rx="1"/>'),
  ungroup: svg('<rect x="2.5" y="2.5" width="6.5" height="6.5" rx="1"/><rect x="11" y="11" width="6.5" height="6.5" rx="1"/>'),
  trash: svg('<path d="M4 5.5h12M8 5.5V3.4h4v2.1M5.4 5.5l.8 11.6h7.6l.8-11.6M8.4 8.6v5.4M11.6 8.6v5.4"/>'),
  star: svg('<path d="M10 2.8l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 8.1l5-.7z"/>'),
  height: svg('<path d="M2.5 16.5 7.5 7l3.4 5.4L13 9.6l4.5 6.9z"/><path d="M15 3v4M13 5h4"/>'),
  picture: svg('<rect x="3" y="4" width="14" height="12" rx="1.5"/><circle cx="7.4" cy="8.4" r="1.5"/><path d="M3 13.8l4-4 3 3 3.4-3.4 3.6 3.6"/>'),
  lamp: svg('<path d="M7.2 12.6a4.6 4.6 0 1 1 5.6 0c-.6.5-.8 1-.8 1.6H8c0-.6-.2-1.1-.8-1.6z"/><path d="M8.2 16.6h3.6"/>'),
  walk: svg('<circle cx="11" cy="3.8" r="1.6"/><path d="M8 17l2-4.6-1.6-2.6 1-3.6 2.4 1 1.2 2 2.4.6M10 12.4 12.6 14l.8 3M9.4 6.2 6.6 8l-.6 2.6"/>'),
  region: svg('<path d="M3 3h6v6H3zM11 3h6v6h-6zM3 11h6v6H3z"/><path d="M11.6 11.6l4.8 4.8M16.4 11.6l-4.8 4.8"/>'),
  zone: svg('<path d="M4 6.5 10 3l6.5 4-1.5 8.5-8 1.5L3 12z" stroke-dasharray="2.6 2.2"/>'),
  start: svg('<path d="M5 17.5V3h9.5l-2.4 3.4L14.5 10H5"/>'),
  live: svg('<circle cx="10" cy="10" r="2"/><path d="M6 6a5.6 5.6 0 0 0 0 8M14 6a5.6 5.6 0 0 1 0 8M3.4 3.6a9.2 9.2 0 0 0 0 12.8M16.6 3.6a9.2 9.2 0 0 1 0 12.8"/>'),
  eye: svg('<path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z"/><circle cx="10" cy="10" r="2.2"/>'),
  eyeoff: svg('<path d="M3 3l14 14M7.8 5.4A8 8 0 0 1 10 5c5 0 8 5 8 5a14 14 0 0 1-2.2 2.6M5 6.6A14 14 0 0 0 2 10s3 5 8 5a8 8 0 0 0 3-.6"/>'),
  lock: svg('<rect x="4.5" y="9" width="11" height="8" rx="1.5"/><path d="M7 9V6.6a3 3 0 0 1 6 0V9"/>'),
  unlock: svg('<rect x="4.5" y="9" width="11" height="8" rx="1.5"/><path d="M7 9V6.4a3 3 0 0 1 5.8-1"/>'),
};
