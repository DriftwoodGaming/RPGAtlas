/* RPGAtlas — src/editor/lazy-picture.ts
   Pictures that are painted when they come into view, one at a time, so that a list
   of a hundred monsters opens at once.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

const waiting: [HTMLElement, () => Node | null][] = [];
const paintOf = new WeakMap<Element, () => Node | null>();
let busy = false;

function next(): void {
  const job = waiting.shift();
  if (!job) { busy = false; return; }
  busy = true;
  const [box, paint] = job;
  if (box.isConnected) { const pic = paint(); box.replaceChildren(...(pic ? [pic] : [])); }
  setTimeout(next, 0);
}
const eye = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((seen) => {
  for (const e of seen) {
    if (!e.isIntersecting) continue;
    eye!.unobserve(e.target);
    waiting.push([e.target as HTMLElement, paintOf.get(e.target)!]);
  }
  if (!busy) next();
}, { rootMargin: "120px" });

/** A box of class `cls` whose picture comes when somebody can see it. */
export function lazyPicture(cls: string, paint: () => Node | null): HTMLElement {
  const box = document.createElement("span");
  box.className = cls;
  if (!eye) { const pic = paint(); if (pic) box.appendChild(pic); return box; }
  paintOf.set(box, paint);
  eye.observe(box);
  return box;
}
