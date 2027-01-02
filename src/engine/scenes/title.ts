/* RPGAtlas — src/engine/scenes/title.ts
   The title scene, extracted verbatim from the js/engine.js monolith
   (Phase 1 Stage B): new-game state reset, the return-to-title flow (fade,
   UI teardown), the title screen (name, "made with RPGAtlas" sub, New Game /
   Continue / Options menu), and the title backdrop picture. Logic unchanged; mutable engine
   state goes through the shared context. Self-installs fns.toTitle for the
   pause menu's return-to-title item. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say } from "../../shared/words.js";
import { Assets, Music } from "../../shared/deps.js";
import { el, esc, sysBgm } from "../util.js";
import { resolvePictureSrc } from "./presentation-runtime.js";
import { UIStack, removeUI, showList } from "../ui-stack.js";
import { ctx, fns } from "../state/engine-context.js";
import { G, makeActor } from "../state/game-state.js";
import { slotInfo, saveLoadMenu, loadSlots } from "../state/save.js";
import { defaultWorld } from "../state/default-world.js";
import { clearTickTimers } from "../../shared/sim/timers.js";
import { setPlayTime } from "../state/play-time.js";
import { applyWindowTone } from "../state/window-tone.js";
import { loadMap, initPlayer, syncFollowers } from "./map-runtime.js";
import { clearCover, resetPresentation } from "./presentation-runtime.js";
import { clearBanner } from "../screen-cover.js";
import { startHour } from "../../shared/day-clock.js";
import { seedZonePresence } from "./zone-runtime.js";
import { optionsMenu } from "./menus.js";
import { fadeTo } from "../message.js";
import { render } from "../render-glue.js";
import { fitStage, screenDetail } from "../screen.js";
import { multiplayerEnabled, playTogether } from "../co-op.js";
import { restoreMade } from "../state/made-gear.js";

/** `start` overrides the System start position — the editor Console's
 *  "playtest <map> <x> <y>" boots straight there (playtest-bridge.ts). */
export async function newGame(start?: { mapId: number; x: number; y: number }): Promise<void> {
  // A fresh world: anything still running against the old one stops here (the
  // same contract as toTitle and loading a save — engine-context.ts runEpoch).
  ctx.runEpoch = (ctx.runEpoch || 0) + 1;
  ctx.pendingGameOver = null;
  ctx.commonParallels.clear();
  clearTickTimers(defaultWorld);
  G.switches = {};
  G.vars = {};
  G.selfSw = {};
  G.pSwitches = {}; // per-player switches (Beacon MP7·B); empty ⇒ inert
  G.topicsUsed = {}; // spent "ask once" dialogue topics don't survive a New Game
  G.quests = {};
  G.gold = ctx.proj.system.startGold || 0;
  G.wallet = {}; // extra-currency balances all start at zero
  G.inv = { item: {}, weapon: {}, armor: {} };
  restoreMade();
  G.shopStock = null;
  G.heroNames = null; // everyone has the name they started with
  G.party = (ctx.proj.system.party || [])
    .slice(0, 4)
    .map(makeActor)
    .filter(Boolean);
  if (!G.party.length && ctx.proj.actors.length)
    G.party = [makeActor(ctx.proj.actors[0].id)];
  G.steps = 0;
  setPlayTime(0);
  G.timeOfDay = startHour(ctx.proj.system); // fresh day/night clock (loadMap applies the map's pin below)
  G.vehicles = {}; // fresh vehicle placements (lazily seeded from System)
  G.vehicle = null;
  G.vehicleImages = null; // M4·A image overrides don't survive a New Game
  // M4·B audio channels: fresh game = no command BGS, no remembered BGM, no
  // victory/defeat jingle overrides.
  G.bgs = null;
  G.savedBgm = null;
  G.jingles = null;
  G.battleMusic = null;
  G.hudHidden = false;
  ctx.cameraZoom = 1;
  resetPresentation(); // clear pictures/tint/timer/scroll (Project Compass M2·A)
  // System toggles (Project Compass M2·C): fresh game re-enables everything and
  // clears any window-colour override back to the project default.
  G.menuDisabled = false;
  G.saveDisabled = false;
  G.encounterDisabled = false;
  G.formationDisabled = false;
  G.followersHidden = false;
  G.windowTone = null;
  applyWindowTone(null);
  initPlayer(
    start ? start.x : ctx.proj.system.startX,
    start ? start.y : ctx.proj.system.startY,
    ctx.proj.system.startDir,
  );
  G.player.transparent = !!ctx.proj.system.startTransparent;
  await loadMap(start ? start.mapId : ctx.proj.system.startMapId);
  syncFollowers(true);
  seedZonePresence(ctx.map, G.player.x, G.player.y);
  ctx.scene = "map";
}

export async function toTitle(): Promise<void> {
  await fadeTo(1, 350);
  ctx.scene = "title";
  clearCover(); // no fade, cinema bars or banner over the title picture
  clearBanner();
  // The world these runs were talking to is gone. Bumping the epoch stops
  // every interpreter mid-list — a lost battle used to hand control back to
  // the event, which then painted its remaining text boxes over the title
  // screen — and clears the flags those runs owned so a New Game starts from
  // a quiet map. (Their own `finally` blocks are epoch-guarded, so a run that
  // unwinds after this point can't un-block the new scene.)
  ctx.runEpoch = (ctx.runEpoch || 0) + 1;
  ctx.pendingGameOver = null;
  ctx.blockingRun = false;
  ctx.parallels.clear();
  ctx.commonParallels.clear();
  // Waits parked on the old world's clock would otherwise keep counting (the
  // tick pump runs before the scene gate) and resolve into the new game.
  clearTickTimers(defaultWorld);
  // clear leftover UI
  while (UIStack.length) removeUI(UIStack[UIStack.length - 1]);
  ctx.uiLayer
    .querySelectorAll(".battlewin, .menupanel, .menu-shade, .msgwin, .gameoverwin")
    .forEach((n: any) => n.remove());
  showTitle();
  await fadeTo(0, 350);
}
// The pause menu's "Return to title" reaches this scene through fns.
fns.toTitle = toTitle;

export async function showTitle(): Promise<void> {
  Music.play(sysBgm("title"));
  const tw = el("div", "titlewin");
  tw.appendChild(
    el("div", "title-name", esc(ctx.proj.system.title || say("Untitled"))),
  );
  tw.appendChild(el("div", "title-sub", say("made with RPGAtlas")));
  ctx.uiLayer.appendChild(tw);
  // decorative title backdrop on the canvas
  fitStage(); // draws it, at today's window size
  while (true) {
    // The same slot list the Load menu builds (save.ts loadSlots) — including
    // the Autosave slot when the project uses it, so a game that only ever
    // autosaved can still be continued.
    const hasSave = loadSlots().some((s) => slotInfo(s));
    // "Play Together" appears only when the project enables multiplayer (MP5·C);
    // absent in the frozen fixtures, so the title menu stays byte-identical
    // there. Built as a label→action list so ordering can't desync (dispatch is
    // by id, not a fragile index or the translated label).
    const items: { id: string; label: string; disabled?: boolean }[] = [
      { id: "new", label: say("New Game") },
      { id: "continue", label: say("Continue"), disabled: !hasSave },
    ];
    if (multiplayerEnabled()) items.push({ id: "together", label: say("Play Together") });
    items.push({ id: "options", label: say("Options") });
    const i = await showList(items, { className: "titlemenu", cancellable: false });
    const picked = items[i].id;
    if (picked === "new") {
      tw.remove();
      await fadeTo(1, 300);
      await newGame();
      await render();
      await fadeTo(0, 300);
      return;
    } else if (picked === "continue") {
      const ok2 = await saveLoadMenu("load");
      if (ok2) {
        tw.remove();
        await render();
        await fadeTo(0, 300);
        return;
      }
    } else if (picked === "together") {
      // The modal's dark overlay covers the title; on success reconstructClient
      // tears down the title UI (.titlewin/.titlemenu) and starts the game, so
      // we return. On cancel the loop just re-shows the menu (tw is still here).
      if (await playTogether()) return;
    } else if (picked === "options") {
      await optionsMenu();
    }
  }
}
let titleImg: HTMLImageElement | null = null;
/** The title picture: the project's own (Database > System) or the built-in
 *  sunrise valley, scaled to cover the screen. */
function drawTitleBackdrop(): void {
  const g = ctx.g2d;
  // In as many pixels as the screen really has, so a large picture stays sharp.
  // The first drawing of the game itself puts the canvas back (render-glue.ts).
  const detail = Math.max(1, Math.min(4, screenDetail()));
  ctx.canvas.width = Math.round(ctx.SCREEN_W * detail);
  ctx.canvas.height = Math.round(ctx.SCREEN_H * detail);
  g.scale(ctx.canvas.width / ctx.SCREEN_W, ctx.canvas.height / ctx.SCREEN_H);
  const cover = (img: any, w: number, h: number, smooth: boolean) => {
    const k = Math.max(ctx.SCREEN_W / w, ctx.SCREEN_H / h);
    g.imageSmoothingEnabled = smooth;
    g.drawImage(img, (ctx.SCREEN_W - w * k) / 2, (ctx.SCREEN_H - h * k) / 2, w * k, h * k);
    // A soft shade behind the name and the menu keeps both easy to read.
    const veil = g.createLinearGradient(0, 0, 0, ctx.SCREEN_H);
    veil.addColorStop(0, "rgba(16,10,40,0.38)");
    veil.addColorStop(0.45, "rgba(16,10,40,0)");
    veil.addColorStop(1, "rgba(10,10,30,0.45)");
    g.fillStyle = veil;
    g.fillRect(0, 0, ctx.SCREEN_W, ctx.SCREEN_H);
  };
  const src = resolvePictureSrc(String(ctx.proj.system.titlePicture || ""));
  if (src && titleImg && titleImg.complete && titleImg.naturalWidth && titleImg.dataset.of === src) {
    cover(titleImg, titleImg.naturalWidth, titleImg.naturalHeight, true); // the window was resized
    return;
  }
  const scene = Assets.sceneCanvas("title");
  cover(scene, scene.width, scene.height, false);
  if (!src || (titleImg && titleImg.dataset.of === src && !titleImg.complete)) return;
  const img = (titleImg = new Image());
  img.dataset.of = src;
  img.onload = () => { if (ctx.scene === "title") drawTitleBackdrop(); };
  img.src = src;
}
fns.drawTitle = drawTitleBackdrop;
