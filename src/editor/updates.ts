/* RPGAtlas — src/editor/updates.ts
   New versions of RPGAtlas. Whenever a game is opened or started, the editor asks
   GitHub whether a newer one is out and, if so, offers it; nothing is fetched or
   changed before the person chooses Update Now. The tick box in the window turns
   the asking off, and Help ▸ Check for Updates… always works, so it can be turned
   on again there. The fetching itself is src-tauri/src/update.rs.
   GPL-3.0-or-later (see LICENSE). */

import { h, tick } from "./dom";
import { t } from "./editor-state";
import { modal, modalOpen } from "./modals";
import { desktopFlush, openFolderRoot } from "./persistence";
import { activeManagerHost, managerActive, type UpdateFound } from "./project-manager/manager-host";
import { releaseNotes } from "../shared/release-notes";

const KEY = "rpgatlas_auto_update";
export function autoUpdate(): boolean {
  try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
}
function setAutoUpdate(on: boolean) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* this session only */ }
}

const TROUBLE: Record<string, string> = {
  OFFLINE: t("RPGAtlas could not reach GitHub. Check your internet connection, then try again."),
  FOLDER: t("RPGAtlas may not change files in the folder it is in. You can get the new version from the download page instead."),
  DAMAGED: t("The download did not arrive in one piece, so it was thrown away. Please try again."),
  UNSAVED: t("Your game could not be saved, so nothing was updated. Check that its folder is still there, then try again."),
};
const troubleWith = (e: unknown) => TROUBLE[String(e)] || t("The new version could not be fetched. You can get it from the download page instead.");

const host = () => (managerActive() ? activeManagerHost().updates : undefined);
export const updatesAvailable = () => !!host();

/** After a game has opened: look for a new version, unless that is turned off. */
export async function offerUpdate(): Promise<void> {
  const updates = host();
  if (!updates || !autoUpdate()) return;
  let found: UpdateFound;
  try { found = await updates.check(); } catch { return; } // offline is no reason to bother anyone
  // Never on top of a window the person has opened in the meantime.
  while (modalOpen()) await new Promise((r) => setTimeout(r, 700));
  if (found.newer && autoUpdate()) updateWindow(found);
}

/** Help ▸ Check for Updates… */
export function openUpdateCheck() { updateWindow(null); }

function updateWindow(found: UpdateFound | null) {
  const updates = host();
  if (!updates) return;
  const body = h("div", { class: "update-body" }), foot = h("div", { class: "modal-btns" });
  const box = h("input", { type: "checkbox", class: "update-auto", onchange: (e: Event) => setAutoUpdate((e.target as HTMLInputElement).checked) }) as HTMLInputElement;
  box.checked = autoUpdate();
  const opts = {
    title: found ? t("Update available") : t("Updates"), class: "update-modal", dialogKeys: true, dismissable: true, footer: foot,
    content: h("div", null, body, h("div", { class: "update-choice" },
      tick("Automatically check for updates", box, "Looks for a new version each time you open or start a game. You can always look yourself: Help ▸ Check for Updates…"))),
  };
  const win = modal(opts);
  const button = (label: string, run: () => void, primary = false) => h("button", { class: primary ? "primary" : "", onclick: run }, t(label)) as HTMLButtonElement;
  const page = () => button(t("Download Page"), () => void updates.page());
  const show = (content: (Node | string)[], ...buttons: HTMLButtonElement[]) => {
    body.replaceChildren(...content);
    foot.replaceChildren(...buttons);
    buttons[buttons.length - 1]?.focus(); // the button that changes nothing, in case a key was on its way down
  };
  const say = (text: string, bad = false) => h("p", { class: bad ? "update-bad" : "", role: "status" }, text);

  function offer(it: UpdateFound) {
    const notes = releaseNotes(it.notes);
    show([
      h("p", { class: "update-lead" }, t("RPGAtlas {latest} is out. You have {current}.", { latest: it.latest, current: it.current })),
      ...(notes.length ? [h("div", { class: "update-notes", tabindex: "0" }, ...notes.map((n) => h("div", { class: "note-" + n.kind }, n.text)))] : []),
      h("p", { class: "dim" }, t("Updating saves your game, fetches the new version and starts RPGAtlas again with your game open.")),
    ], button(t("Update Now"), () => void install(it), true), page(), button(t("Keep This Version"), win.close));
  }

  async function install(it: UpdateFound) {
    const bar = h("progress", { max: "1", value: "0", "aria-label": t("Update Now") }) as HTMLProgressElement;
    const status = say(t("Saving your game…"));
    opts.dismissable = false; // no leaving halfway, except with Stop
    show([status, bar]);
    try {
      if (!(await desktopFlush())) throw t("UNSAVED");
      status.textContent = t("Fetching RPGAtlas {latest}…", { latest: it.latest });
      const stop = button(t("Stop"), () => { stop.disabled = true; void updates!.stop(); });
      foot.replaceChildren(stop);
      await updates!.install(openFolderRoot(), (part) => {
        bar.value = part;
        if (part >= 1) { stop.remove(); status.textContent = t("Starting the new version…"); }
      });
      // The app closes now and the new one opens.
    } catch (e) {
      opts.dismissable = true;
      if (e === "STOPPED") offer(it);
      else show([say(troubleWith(e), true)], button(t("Try Again"), () => void install(it), true), page(), button(t("Keep This Version"), win.close));
    }
  }

  async function look() {
    show([say(t("Looking for a new version…"))], button(t("Close"), win.close));
    try {
      const it = await updates!.check();
      if (it.newer) offer(it);
      else show([say(t("You have the newest version, RPGAtlas {current}.", { current: it.current }))], button(t("Close"), win.close));
    } catch (e) {
      show([say(troubleWith(e), true)], button(t("Try Again"), () => void look(), true), page(), button(t("Close"), win.close));
    }
  }
  if (found) offer(found);
  else void look();
}
