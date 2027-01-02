/* RPGAtlas — src/editor/event-editor/command-icons.ts
   The line drawings of the Add Command window (original art, 20 × 20).
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

const ART: Record<string, string> = {
  all: '<rect x="3" y="3" width="5.5" height="5.5" rx="1"/><rect x="11.5" y="3" width="5.5" height="5.5" rx="1"/><rect x="3" y="11.5" width="5.5" height="5.5" rx="1"/><rect x="11.5" y="11.5" width="5.5" height="5.5" rx="1"/>',
  star: '<path d="M10 2.6l2.3 4.7 5.1.7-3.7 3.6.9 5.1-4.6-2.4-4.6 2.4.9-5.1L2.6 8l5.1-.7z"/>',
  recent: '<path d="M3.2 10a6.8 6.8 0 1 0 2-4.8L3.2 7.2"/><path d="M3.2 3.4v3.8H7M10 6.2V10l2.8 1.8"/>',
  search: '<circle cx="8.6" cy="8.6" r="5.4"/><path d="M12.7 12.7L17 17"/>',
  talk: '<path d="M3 4h14v9.5H9L5.2 17v-3.5H3z"/><path d="M6.2 7.4h7.6M6.2 10.2h5"/>',
  choices: '<path d="M8 5h9M8 10h9M8 15h9"/><path d="M3 3.2L5.4 5 3 6.8z" fill="currentColor"/><path d="M3.6 10h.8M3.6 15h.8"/>',
  textRoll: '<path d="M4 9h9M4 12.5h9M4 16h6"/><path d="M4 5.5h4M15.8 16V4M13.4 6.4L15.8 4l2.4 2.4"/>',
  banner: '<path d="M4.5 5h11v7h-11z"/><path d="M4.5 7.2L2 7.2l1.3 3.4L2 14h3.6v-2M15.5 7.2H18l-1.3 3.4L18 14h-3.6v-2M7.2 8.5h5.6"/>',
  balloon: '<path d="M10 2.8c4 0 6.6 2.3 6.6 5.5S14 13.8 11.4 13.8L10 17l-1.4-3.2C6 13.8 3.4 11.5 3.4 8.3S6 2.8 10 2.8z"/><path d="M10 5.6v3.2M10 11v.1"/>',
  digits: '<path d="M7.8 3L6 17M14 3l-1.8 14M3.6 7.4h13.6M2.8 12.6h13.6"/>',
  bag: '<path d="M4.4 7h11.2l1.2 10H3.2z"/><path d="M7 9.4V5.8a3 3 0 0 1 6 0v3.6"/>',
  pen: '<path d="M3.5 16.5l.9-3.6L13.6 3.7l2.7 2.7L7.1 15.6l-3.6.9z"/><path d="M12 5.3l2.7 2.7"/>',
  branch: '<path d="M10 17v-4.5L4.5 7V3M10 12.5L15.5 7V3"/><path d="M2.5 5l2-2 2 2M13.5 5l2-2 2 2"/>',
  branchIn: '<path d="M3 4v4a3 3 0 0 0 3 3h10"/><path d="M13 8l3 3-3 3"/><path d="M3 16h6"/>',
  loop: '<path d="M4 9.5A5.5 5.5 0 0 1 9.5 4H16"/><path d="M13.5 1.6L16 4l-2.5 2.4M16 10.5a5.5 5.5 0 0 1-5.5 5.5H4"/><path d="M6.5 13.6L4 16l2.5 2.4"/>',
  loopOut: '<path d="M12 15.6A6 6 0 1 1 12 4.4"/><path d="M9.5 10H18M15.4 7.4L18 10l-2.6 2.6"/>',
  clock: '<circle cx="10" cy="10" r="7"/><path d="M10 5.8V10l3 2"/>',
  button: '<rect x="3" y="8.5" width="14" height="8" rx="2"/><path d="M10 2.5v5.4M7.8 5.8L10 8l2.2-2.2M7 12.6h6"/>',
  route: '<circle cx="4.5" cy="15.5" r="1.8"/><path d="M6.3 15.5H13a2.7 2.7 0 0 0 0-5.4H7a2.7 2.7 0 0 1 0-5.4h8.5"/><path d="M13.2 2.4l2.5 2.3-2.5 2.3"/>',
  stop: '<path d="M7 2.8h6L17.2 7v6L13 17.2H7L2.8 13V7z"/><path d="M7 7l6 6M13 7l-6 6"/>',
  flag: '<path d="M5 17.5V3"/><path d="M5 3.6h10.5l-2.6 3.6 2.6 3.6H5"/>',
  jump: '<path d="M3 15c0-6 3-9 7-9s5 2 5.6 5.4"/><path d="M12.6 9.6l3.2 2.6 2-3.6"/><path d="M14 16.5h4"/>',
  people: '<circle cx="7.2" cy="6.8" r="2.6"/><path d="M2.4 16c.3-3.4 2.2-5 4.8-5s4.5 1.6 4.8 5"/><path d="M12.6 4.4a2.6 2.6 0 0 1 0 4.8M14.2 11.4c2 .6 3.1 2.1 3.4 4.6"/>',
  toggle: '<rect x="2.5" y="5.5" width="15" height="9" rx="4.5"/><circle cx="13" cy="10" r="2.4" fill="currentColor"/>',
  scroll: '<path d="M5.5 3h10v11.5A2.5 2.5 0 0 1 13 17H5a2 2 0 0 0 2-2V4.5A1.5 1.5 0 0 0 5.5 3 1.5 1.5 0 0 0 4 4.5V7h3"/><path d="M9.5 7h3.5M9.5 10.5h3.5"/>',
  check: '<circle cx="10" cy="10" r="7.2"/><path d="M6.6 10.3l2.4 2.4 4.6-5"/>',
  cross: '<circle cx="10" cy="10" r="7.2"/><path d="M7.2 7.2l5.6 5.6M12.8 7.2l-5.6 5.6"/>',
  plus: '<circle cx="10" cy="10" r="7.2"/><path d="M10 6.4v7.2M6.4 10h7.2"/>',
  coin: '<circle cx="10" cy="10" r="7.2"/><path d="M12.4 7.4C11.8 6.6 11 6.3 10 6.3c-1.4 0-2.4.7-2.4 1.8 0 2.5 5 1.3 5 3.8 0 1.1-1.1 1.8-2.6 1.8-1.1 0-2-.4-2.6-1.2M10 4.8v1.5M10 13.7v1.5"/>',
  heart: '<path d="M10 16.5C4.5 12.7 2.8 10.2 2.8 7.4A3.7 3.7 0 0 1 10 6a3.7 3.7 0 0 1 7.2 1.4c0 2.8-1.7 5.3-7.2 9.1z"/>',
  anvil: '<path d="M2.5 6h3v3c-1.8 0-3-1.2-3-3zM5.5 5h12v1.5c-2.8.4-4.5 1.7-4.5 4v1.5h2v3H7v-3h1.5v-1.5c0-1-.6-1.5-3-1.5z"/>',
  drop: '<path d="M10 2.8c3 3.8 4.8 6.2 4.8 9a4.8 4.8 0 0 1-9.6 0c0-2.8 1.8-5.2 4.8-9z"/><path d="M7.8 12.2A2.3 2.3 0 0 0 10 14.3"/>',
  bolt: '<path d="M11.5 2.5L4.5 11.3h4.7L8.5 17.5l7-8.8h-4.7z"/>',
  chart: '<path d="M3 17h14M5 17v-5M10 17V8M15 17V3.5"/>',
  shield: '<path d="M10 2.6l6 2v4.6c0 4-2.5 6.7-6 8.2-3.5-1.5-6-4.2-6-8.2V4.6z"/><path d="M10 5.8v8.2M6.8 9h6.4"/>',
  hero: '<circle cx="10" cy="6.3" r="3.1"/><path d="M4.2 17c.5-4 2.9-5.6 5.8-5.6s5.3 1.6 5.8 5.6"/>',
  picture: '<rect x="2.8" y="4" width="14.4" height="12" rx="1.2"/><circle cx="7" cy="8" r="1.5"/><path d="M3 14.5l4.4-3.5 2.6 2 3.4-4 3.8 4.2"/>',
  eye: '<path d="M2 10c2-3.6 4.7-5.4 8-5.4s6 1.8 8 5.4c-2 3.6-4.7 5.4-8 5.4S4 13.6 2 10z"/><circle cx="10" cy="10" r="2.4"/>',
  door: '<path d="M5 17V3.5h10V17M2.8 17h14.4"/><circle cx="12.3" cy="10.3" r=".7" fill="currentColor"/>',
  pin: '<path d="M10 17.5c-3.7-4.2-5.4-6.9-5.4-9.4a5.4 5.4 0 0 1 10.8 0c0 2.5-1.7 5.2-5.4 9.4z"/><circle cx="10" cy="8" r="1.9"/>',
  screen: '<rect x="2.5" y="3.5" width="15" height="10.5" rx="1.2"/><path d="M7 17.3h6M10 14v3.3"/>',
  fadeOut: '<rect x="2.5" y="4" width="15" height="12" rx="1.2"/><path d="M10 4.4h6.3a.9.9 0 0 1 .9.9v9.4a.9.9 0 0 1-.9.9H10z" fill="currentColor"/><path d="M7.4 4v12M5 4v12" stroke-width=".9"/>',
  fadeIn: '<circle cx="10" cy="10" r="3.2"/><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4"/>',
  camera: '<rect x="2.3" y="6" width="10.4" height="8.5" rx="1.3"/><path d="M12.7 9l5-2.6v7.7l-5-2.6"/>',
  zoom: '<circle cx="8.6" cy="8.6" r="5.4"/><path d="M12.7 12.7L17 17M8.6 6.2V11M6.2 8.6H11"/>',
  bars: '<rect x="2.5" y="3.5" width="15" height="13" rx="1"/><path d="M2.8 3.8h14.4v2.6H2.8zM2.8 13.6h14.4v2.6H2.8z" fill="currentColor"/>',
  shake: '<rect x="6" y="5" width="8" height="10" rx="1"/><path d="M3.8 6.5L2.4 8.3l1.4 1.7-1.4 1.7 1.4 1.8M16.2 6.5l1.4 1.8-1.4 1.7 1.4 1.7-1.4 1.8"/>',
  cloud: '<path d="M6 12a3.2 3.2 0 0 1 .2-6.4 4.2 4.2 0 0 1 8 1.2A2.7 2.7 0 0 1 14 12z"/><path d="M7 14.5l-.8 2M10.3 14.5l-.8 2M13.6 14.5l-.8 2"/>',
  speaker: '<path d="M3 8v4h2.8L10 16V4L5.8 8H3z"/><path d="M12.6 7.4a3.7 3.7 0 0 1 0 5.2M14.8 5.2a6.8 6.8 0 0 1 0 9.6"/>',
  speakerOff: '<path d="M3 8v4h2.8L10 16V4L5.8 8H3z"/><path d="M13 8l4 4M17 8l-4 4"/>',
  note: '<path d="M7.5 15V4.5l8-1.5v10.5"/><ellipse cx="5.6" cy="15" rx="2" ry="1.7"/><ellipse cx="13.6" cy="13.5" rx="2" ry="1.7"/>',
  map: '<path d="M2.8 5l4.7-2 5 2 4.7-2v12l-4.7 2-5-2-4.7 2z"/><path d="M7.5 3v12M12.5 5v12"/>',
  boat: '<path d="M2.8 12.5h14.4L15 16.5H5z"/><path d="M9.5 12.5V3l5.5 7H9.5M7.5 10H4.8l2.7-4z"/>',
  swords: '<path d="M4 3l9.5 9.5M16 3l-9.5 9.5M4 3v2.4M4 3h2.4M16 3v2.4M16 3h-2.4"/><path d="M11.5 14.5l3-3M13.2 13.2l3.3 3.3M8.5 14.5l-3-3M6.8 13.2l-3.3 3.3"/>',
  gear: '<circle cx="10" cy="10" r="2.7"/><path d="M10 2.5v2.3M10 15.2v2.3M2.5 10h2.3M15.2 10h2.3M4.7 4.7l1.6 1.6M13.7 13.7l1.6 1.6M4.7 15.3l1.6-1.6M13.7 6.3l1.6-1.6"/>',
  save: '<path d="M3 3h11.5L17 5.5V17H3z"/><path d="M6 3v4.5h7V3"/><rect x="6" y="11" width="8" height="6"/>',
  menu: '<rect x="3" y="3" width="14" height="14" rx="1.5"/><path d="M6.2 7h7.6M6.2 10h7.6M6.2 13h4.6"/>',
  lock: '<rect x="4.5" y="9" width="11" height="8" rx="1.3"/><path d="M7 9V6.3a3 3 0 0 1 6 0V9M10 12.2v1.8"/>',
  code: '<path d="M6.8 5.5L2.5 10l4.3 4.5M13.2 5.5l4.3 4.5-4.3 4.5M11.3 4L8.7 16"/>',
};

/** An icon as an element; an unknown name gives an empty one of the same size. */
export function commandIcon(name: string): HTMLElement {
  const el = document.createElement("span");
  el.className = "cmd-ico";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">' + (ART[name] || "") + "</svg>";
  return el;
}
export const hasIcon = (name: string): boolean => name in ART;
