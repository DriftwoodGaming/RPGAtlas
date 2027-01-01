/* RPGAtlas — src/editor/toast.ts
   A small message card in the corner that never interrupts: it says what just
   happened, offers one button, and goes away by itself.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { t } from "./i18n";
import { h } from "./dom";

export interface ToastOptions {
  title: string;
  lines?: string[];
  action?: { label: string; run: () => void };
  /** Stay until closed (used when something needs attention). */
  stay?: boolean;
}

export function toast(opts: ToastOptions): void {
  let box = document.getElementById("toasts");
  if (!box) {
    box = h("div", { id: "toasts", role: "status", "aria-live": "polite" }) as HTMLElement;
    document.body.appendChild(box);
  }
  const close = () => { clearTimeout(timer); card.remove(); };
  const card = h("div", { class: "toast" },
    h("button", { class: "toast-x", title: t("Close"), "aria-label": t("Close"), onclick: () => close() }, "×"),
    h("strong", null, opts.title),
    ...(opts.lines || []).map((line) => h("div", { class: "toast-line" }, line)),
    opts.action
      ? h("button", { class: "mini primary", onclick() { close(); opts.action!.run(); } }, opts.action.label)
      : null) as HTMLElement;
  box.appendChild(card);
  while (box.children.length > 3) box.firstElementChild!.remove();
  let timer = 0;
  const wait = () => { clearTimeout(timer); if (!opts.stay) timer = window.setTimeout(close, 9000); };
  card.addEventListener("mouseenter", () => clearTimeout(timer));
  card.addEventListener("mouseleave", wait);
  wait();
}
