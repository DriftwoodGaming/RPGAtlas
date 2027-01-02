/* RPGAtlas — src/engine/scenes/battle.ts
   The turn-based battle scene, extracted verbatim from the js/engine.js
   monolith (Phase 1 Stage B): troop setup (stale enemy ids filtered, `.i`
   indexed off the FILTERED list — the battle-index invariant), front/side
   view layout, command collection, agility-ordered resolution, damage/
   crit/element math, states (poison/stun/regen ticks, turn expiry,
   battle-end shedding), escape odds, victory EXP/gold + level-up log, and
   defeat bookkeeping. The visual effects live in ./battle-fx.ts (the one
   natural seam in the scene); everything else is unchanged. The module
   self-installs fns.Battle for the plugin runtime's atlas.startBattle and
   the map scene's random encounters. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say as phrase } from "../../shared/words.js";
import { Assets, Music, RA, Sfx } from "../../shared/deps.js";
import { el, esc, sleep, clamp, rnd, rndf, sysSe, sysBgm } from "../util.js";
import { mouseMoved, showList } from "../ui-stack.js";
import { ctx, fns } from "../state/engine-context.js";
import {
  G,
  actorEffCarrier,
  param,
  learnedSkills,
  skillBlocked,
  skillMpCost,
  actorIncomingRate,
  gainExp,
  invCount,
  dbFor,
  onEnemyKilled,
  noteBattleFailure,
  currencyRewardTotals,
  currencyBalance,
  addCurrency,
  currencyName,
} from "../state/game-state.js";
import { giveInv } from "../state/made-gear.js";
import { useItemOn, iconEntryHtml, bar } from "./menus.js";
import { hpBarColor, motionReduced } from "../state/player-options.js";
import { STAGE_RESIZED } from "../screen.js";
import { inputPromptGlyph } from "../input.js";
import { createBattleFx } from "./battle-fx.js";
import { battleCrossing } from "./battle-cut.js";
import { createFighterMath } from "./fighter-math.js";
import { createSkillExtras } from "./skill-extras.js";
import { createBattleStates } from "./battle-states.js";
import { createEnemyTurns } from "./enemy-turn.js";
import { createUnleashes } from "./unleash.js";
import { heroBefore, victoryScreen, type VictoryReport } from "./victory.js";
import { tally } from "./victory-sums.js";
import { stateText } from "./trait-text.js";
import { STATE_LOOKS, stateLine, wildTarget } from "../../shared/state-rules.js";
import { rarityColor } from "../../shared/rarity.js";
import { skillSound, weaponSound } from "../../shared/sound-picks.js";
import { animHitMs, playAnimation } from "../../shared/anim-player.js";
import { EFFECTS, effectForSkill, effectForWeapon, flies, hitMs, isMelee, warmPictures } from "../../shared/battle-effects.js";
import { playMe } from "../../shared/audio-deck.js";
import { resolvePlaybackSheet } from "../../shared/asset-library.js";
import { Interp } from "../interpreter/interp.js";
import { clearFade, resolvePictureSrc } from "./presentation-runtime.js";
import {
  rowOf,
  scaleDamage,
  makeTroopPageRTs,
  troopPageShouldFire,
  atbRate,
  ATB_FULL,
  ctbCost,
  ctbForecast,
  MAX_TP,
  tpDamageCharge,
  extraActionRolls,
  mzEscapeChance,
  rollDrops,
  foeStanding,
  foeToHit,
  allyToHelp,
  letterTwins,
  foeName,
  ownSide,
  battlePace,
  hitWord,
  openingLine,
  sameOrder,
} from "./battle-logic.js";
import { carriedChoice, carryChoice, openAt, remembersChoices } from "./battle-memory.js";
import { barFull, barHtml, barMode, heroBarColor, setBar } from "./battle-bars.js";
import {
  dressFighter,
  enemySpots,
  frontViewSpots,
  partySpots,
  repaintFighter,
  standAt,
} from "./battle-stage.js";
import { createHeroPoses, MOVES } from "./battle-poses.js";
import {
  coopLog,
  coopVictoryRewards,
  finishCoopBattle,
  isCoopHost,
  openCoopBattle,
} from "./battle-coop.js";
import {
  collectBattleCommands,
  queueBattleEvent,
  type CmdRequest,
} from "../../shared/sim/coop-battle.js";
import type { BattleActionCmd, BattleCmdDirective } from "../../shared/net/protocol.js";
import { defaultWorld } from "../state/default-world.js";
import { tileId } from "../../shared/tile-flags.js";

/** The built-in scene matching the ground the party stands on. */
function sceneUnderParty(): string {
  const m = ctx.map, p = G.player;
  if (!m || !p || !Assets.sceneForTile) return "";
  return Assets.sceneForTile(tileId((m.layers && m.layers.ground && m.layers.ground[p.y * m.width + p.x]) || 0));
}

/** Victory/defeat jingle resolution (M4·B): the Change-ME command override
 *  (G.jingles, RM 133/139) wins over the imported System ME
 *  (system.music.victory/defeat); "" = silenced by the command; null = none
 *  configured → the caller plays its classic sting. */
function jingleKey(channel: "victory" | "defeat"): string | null {
  const ov = G.jingles && G.jingles[channel];
  if (ov != null) return ov;
  const m = (ctx.proj && ctx.proj.system && ctx.proj.system.music) || {};
  return m[channel] ? m[channel] : null;
}

export const Battle: any = {
  async run(troopId: any, canEscape: any, opts?: any) {
    const proj = ctx.proj;
    const troop = RA.byId(proj.troops, troopId);
    if (!troop) return "win";
    // M3·C: MZ battle pacing. `opts` comes only from the map's random-
    // encounter path (and only under system.mzBattleFlow) — event battles
    // never get a first strike, exactly like MZ.
    const mzFlow = !!proj.system.mzBattleFlow;
    const preemptive = !!(opts && opts.preemptive);
    const surprise = !!(opts && opts.surprise) && !preemptive;
    // Battle mode (Phase 5 Stage B): "turn" runs the Phase 1 loop verbatim;
    // "atb"/"ctb" run the timed scheduler over the same resolution core.
    let battleSystem =
      proj.system.battleSystem === "atb" || proj.system.battleSystem === "ctb"
        ? proj.system.battleSystem
        : "turn";
    const prevScene = ctx.scene,
      prevMusic = Music.current,
      prevMusicAt = Music.position ? Music.position() : null;
    // The screen effects on the way in and out (./battle-cut.ts).
    // From a screen an event has faded out there is no map to break apart, and the
    // map after the battle is to be seen again.
    const dark = defaultWorld.fade.level > 0;
    const crossing = battleCrossing(prevScene === "map" && !dark, troop.transition);
    ctx.scene = "battle";
    clearFade();
    Music.play(troop.music || G.battleMusic || sysBgm("battle"));

    // Project Beacon MP6·A: a partied trigger opens a SHARED battle — the
    // world core coordinates participants over battleJoin/battleCmd
    // directives while the fight itself runs here on the authority. Solo and
    // non-partied triggers take the null path WITHOUT awaiting (the ternary
    // never suspends), and every co-op branch below gates on `coop` — the
    // presence gating that keeps solo battles on the exact pre-MP6 code and
    // RNG stream (draw conservation, THE battle contract).
    Battle.lastShared = false;
    const coop = isCoopHost() ? await openCoopBattle(troopId) : null;
    if (coop) {
      Battle.lastShared = true;
      battleSystem = "turn"; // co-op is turn-based in stage A (D-6-6)
    }
    // The battler party: solo = G.party BY REFERENCE (byte-identical); co-op
    // = the authority's A-4 slice plus every rebuilt remote battler.
    const party = coop
      ? [...G.party.slice(0, coop.localSlots), ...coop.remoteBattlers]
      : G.party;

    // This statement stays verbatim, annotation-free JS: tests/battle-index.test.js
    // extracts its source text and executes it to pin the filtered-index invariant.
    const enemies = troop.enemies
      // @ts-expect-error -- untyped callback params, kept extractable as plain JS
      .map((eid) => {
        const d = RA.byId(proj.enemies, eid);
        return d ? { d, hp: d.stats.mhp, alive: true } : null;
      })
      .filter(Boolean)
      // @ts-expect-error -- untyped callback params, kept extractable as plain JS
      .map((en, i) => ((en.i = i), en));

    const sideView = proj.system.battleView === "side";
    // M3·C: hidden members (MZ `hidden`) — marked BELOW the `const sideView`
    // end-marker so the statement tests/battle-index.test.js extracts stays
    // byte-identical. A hidden enemy isn't targetable, doesn't act, and
    // doesn't block victory until an Enemy Appear command reveals it.
    for (const slot of troop.hiddenSlots || []) {
      const hid: any = enemies[Number(slot) || 0];
      if (hid) hid.hidden = true;
    }
    letterTwins(enemies);
    const win = el("div", (sideView ? "battlewin side" : "battlewin"));
    // Battle backgrounds (Project Compass M4·A): override (RM 283, cleared on
    // map load) → per-map battleback → System default. With none of those (or
    // missing art) the scene follows the ground under the party. Picking
    // "atlas:none" keeps the see-through classic backdrop.
    const bb = G.battlebackOverride || (ctx.map && ctx.map.battleback) || proj.system.battleback;
    const backKeys = [bb && bb.back2, bb && bb.back1].filter(Boolean).map(String); // back2 (walls) paints over back1 (floor)
    if (!backKeys.includes("atlas:none")) {
      let srcs = backKeys.map(resolvePictureSrc).filter(Boolean);
      const auto = !srcs.length;
      if (auto) srcs = [resolvePictureSrc(sceneUnderParty())].filter(Boolean);
      if (srcs.length) {
        win.classList.add("hasbb");
        // Built-in scenery is pixel art; imported pictures keep smooth scaling.
        if (auto || backKeys.every((k) => k.startsWith("atlas:"))) win.classList.add("pixelbb");
        win.style.backgroundImage = srcs.map((u: any) => "url(\"" + u + "\")").join(",");
      }
    }
    const fxLayer = el("div", "battle-fx");
    const enemyArea = el("div", "battle-enemies");
    // Top to bottom: messages, the open ground everyone stands on, and a strip
    // with the command window (left) beside the party's health (right).
    const topBar = el("div", "battle-top");
    const log = el("div", "battle-log");
    topBar.appendChild(log);
    const field = el("div", "battle-field");
    field.appendChild(enemyArea);
    const strip = el("div", "battle-strip");
    const partyArea = el("div", "battle-party");
    // While a round plays out, the empty corner says how to hurry it along.
    const dock = el("div", "battle-dockspace");
    if (!coop) dock.appendChild(el("div", "battle-hurry", phrase("Hold {what} to speed up", { what: inputPromptGlyph("ok") })));
    strip.appendChild(dock);
    strip.appendChild(partyArea);
    win.appendChild(fxLayer);
    win.appendChild(topBar);
    win.appendChild(field);
    win.appendChild(strip);
    ctx.uiLayer.appendChild(win);
    // One-shot animations hand back to the idle motion when they are done.
    win.addEventListener("animationend", (e: any) => {
      const done = ({ eflash: "flash", ahurt: "hurt", shake: "shake" } as any)[e.animationName];
      const host = done && e.target.closest("." + done);
      if (host) host.classList.remove(done);
    });

    const dressEnemy = (wrap: any, d: any) =>
      dressFighter(
        wrap,
        Assets.enemyCanvas(d.sprite, d.color, Assets.enemySize(d.sprite, sideView ? 108 : 132)),
        1,
        Assets.ENEMY_TYPES.includes(d.sprite) ? "monster" : "picture",
      );

    // Health bars: one over every enemy, and a wide one at the top for a boss.
    const bars = barMode(proj.system.enemyHp), barsOn = bars !== "never";
    const isBoss = (en: any) => !!en.d.boss && barsOn;
    const bossRows = new Map<any, any>();
    const foeFull = (en: any) => barFull(en, bStat(en, "mhp"));

    /** One enemy on the field: picture, name, states and health bar. */
    function enemySprite(en: any): any {
      const spriteClass = String(en.d.sprite || "slime").replace(
        /[^a-z0-9_-]/gi,
        "-",
      );
      const wrap = el("div", "enemy-spr enemy-" + spriteClass);
      if (en.hidden) wrap.classList.add("hiddenmem"); // M3·C: revealed later
      dressEnemy(wrap, en.d);
      wrap.appendChild(el("div", "enemy-name", esc(foeName(en))));
      wrap.appendChild(el("div", "battler-top", '<div class="battler-states"></div>' + (barsOn ? barHtml(1, 1) : "")));
      return wrap;
    }
    const sprs = enemies.map((en: any) => enemyArea.appendChild(enemySprite(en)));
    // side view: the party stands on the right, facing the enemies, with the
    // front row a step closer to them than the back row
    let actorSprs: any[] = [];
    if (sideView) {
      const actorArea = el("div", "battle-actors");
      field.appendChild(actorArea);
      actorSprs = G.party.map((a: any) => {
        const wrap = el("div", "actor-spr");
        const ci = Assets.charsetIndex(a.charset);
        if (ci >= 0) {
          const pose = Assets.charPoseCanvas(ci, "ready") || Assets.charFrameCanvas(ci, 1, 1); // facing left
          // Twice their size on the map, but a giant still fits under the message.
          const { w, h } = pose.shown || { w: pose.width, h: pose.height };
          dressFighter(wrap, pose, (Math.min(2, (6 * Assets.TILE) / h) * w) / pose.width, "person");
        } else {
          wrap.style.width = wrap.style.height = "96px"; // no picture chosen: keep the name's place
        }
        wrap.appendChild(el("div", "actor-name", esc(a.name)));
        wrap.appendChild(el("div", "battler-top", '<div class="battler-states"></div>'));
        actorArea.appendChild(wrap);
        return wrap;
      });
    }
    let won = false;
    const poses = createHeroPoses({
      heroes: () => (sideView ? G.party : []),
      condition: (a) => ({ hp: a.hp, mhp: param(a, "mhp"), won, guarding: guards.has(a), helpless: cannotAct(a) }),
      show(i, pose) {
        const picture = actorSprs[i] && Assets.charPoseCanvas(Assets.charsetIndex(G.party[i].charset), pose);
        if (!picture) return;
        repaintFighter(actorSprs[i], picture);
        actorSprs[i].dataset.pose = pose;
      },
      pace: () => paceNow(),
    });
    /** Puts everyone on their spot. Run again when a hero changes rows. */
    function placeFighters(): void {
      const w = win.offsetWidth, h = win.offsetHeight, ground = strip.offsetTop;
      const spots = sideView ? enemySpots(sprs.length) : frontViewSpots(sprs.length);
      sprs.forEach((wrap: any, i: number) => {
        standAt(wrap, spots[i], w, h, ground);
        // Somebody very tall wears their bar a little lower, clear of the messages.
        const head = wrap.offsetTop + wrap.offsetHeight - (parseFloat(wrap.style.getPropertyValue("--tall")) || wrap.offsetHeight);
        const room = topBar.offsetTop + topBar.offsetHeight + 34;
        wrap.style.setProperty("--tuck", Math.max(0, room - head) + "px");
      });
      const heroes = partySpots(G.party.map(rowOf));
      actorSprs.forEach((wrap: any, i: number) => {
        if (heroes[i]) standAt(wrap, heroes[i], w, h, ground);
      });
    }
    // Battle effects (particle pool, bursts, float text, projectiles) live in
    // ./battle-fx.ts — the factory closes over the same win/fxLayer nodes the
    // monolith's inner functions closed over.
    const fx = createBattleFx(win, fxLayer, { pace: () => paceNow(), calm: motionReduced });
    const { burst, floatText, skillKind } = fx;
    warmPictures([...(proj.skills || []), ...(proj.weapons || [])].filter((s: any) => s && s.animationId).map((s: any) => RA.byId(proj.animations || [], Number(s.animationId))));
    // ---- authored battle animations (Phase 5) ----
    // A skill/weapon with animationId plays its timeline INSTEAD of the legacy
    // painted effects its element or weapon would get (showBlow/showSpell).
    const animById = (id: any) => RA.byId(proj.animations || [], Number(id) || 0);
    function attackAnim(a: any) {
      const weapon = RA.byId(proj.weapons || [], Number(a.weaponId) || 0);
      return weapon ? animById(weapon.animationId) : null;
    }
    /** How built-in monsters strike when they simply attack. */
    const ENEMY_BLOWS: Record<string, string> = {
      wolf: "claw", bat: "claw", imp: "claw", ghost: "claw", serpent: "claw", dragon: "claw", rat: "claw", demon: "claw",
      wasp: "stab", spider: "stab", crab: "stab", goblin: "slash", skeleton: "slash", darkknight: "slash", mimic: "claw",
      bear: "claw", hawk: "claw", piranha: "claw", sandworm: "claw", zombie: "claw", vampire: "claw", gargoyle: "claw", harpy: "claw",
      yeti: "claw", hydra: "claw", phoenix: "claw", tome: "claw", pumpkin: "claw", toad: "blunt",
      boar: "stab", scorpion: "stab", jellyfish: "stab", beetle: "stab", cactus: "stab", lizardman: "stab", snail: "stab",
      bandit: "slash", blade: "slash", minotaur: "slash", reaper: "slash", scarecrow: "slash",
    };
    function battleShake() {
      win.classList.remove("shake");
      void win.offsetWidth;
      win.classList.add("shake");
    }
    async function playBattleAnim(anim: any, sourceEl: any, targetEls: any[]): Promise<void> {
      const played = playAnimation(anim, {
        fx,
        source: sourceEl,
        targets: targetEls,
        onSound: (se: any) => Sfx.play(se),
        onShake: () => battleShake(),
        resolveSheet: resolvePlaybackSheet,
        drawIcon(index: any) {
          // copy the cached icon frame — the cache canvas must stay off-DOM
          const src = Assets.iconCanvas(index);
          const c2 = document.createElement("canvas");
          c2.width = src.width;
          c2.height = src.height;
          c2.getContext("2d")!.drawImage(src, 0, 0);
          return c2;
        },
      });
      await Promise.race([played, pause(animHitMs(anim))]);
    }
    function actorElement(a: any) {
      const i = G.party.indexOf(a);
      return actorSprs[i] || partyArea.children[i] || partyArea;
    }
    function battlerElement(b: any) {
      return b && b.d ? sprs[b.i] : actorElement(b);
    }
    /** The hero whose command is being chosen (their line and sprite light up). */
    let choosing: any = null;
    function markChoosing(a: any): void {
      choosing = a;
      G.party.forEach((m: any, i: number) => {
        partyArea.children[i]?.classList.toggle("choosing", m === a);
        actorSprs[i]?.classList.toggle("choosing", m === a);
      });
    }
    const vital = (label: string, now: number, max: number, color = "var(--" + label.toLowerCase() + "-bar)") =>
      '<span class="bvital v-' + label.toLowerCase() + '"><span class="blabel">' + phrase(label) + "</span>" +
      '<span class="bnum">' + now + "/" + max + "</span>" + bar(now, max, color) + "</span>";
    /** One fighter's line in the strip: name, row, HP, MP, TP and states. */
    function partyLine(a: any, mhp: number, mmp: number, note: string): string {
      const back = rowOf(a) === "back";
      return (
        "<b>" + esc(a.name) + note + '</b><span class="browrow' + (back ? " back" : "") + '">' + phrase(back ? "Back row" : "Front row") + "</span>" + vital("HP", a.hp | 0, mhp, heroBarColor(a.hp, mhp, hpBarColor(), !!ctx.playerOptions.colorAssist)) + vital("MP", a.mp | 0, mmp) + (tpActive && proj.system.displayTp ? vital("TP", tpOf(a), MAX_TP) : "") + '<span class="bstates">' + stateIconsHtml(a) + "</span>"
      );
    }
    const lowHp = (hp: number, mhp: number) => (hp <= 0 ? " dead" : hp <= mhp / 4 ? " low" : "");
    /** The strip is written anew each time, so its bars start from where the old
     *  ones were and then slide to the new amount. */
    function slideBars(write: () => void): void {
      const fills = () => [...partyArea.querySelectorAll(".bar-fill")] as HTMLElement[];
      const before = fills().map((f) => (f.offsetWidth / Math.max(1, f.parentElement!.offsetWidth)) * 100);
      write();
      const now = fills();
      if (now.length !== before.length) return;
      const moving = now.map((f, i) => ({ f, from: before[i], to: f.style.width })).filter((m) => Math.abs(m.from - parseFloat(m.to)) > 0.7);
      if (!moving.length) return;
      for (const m of moving) m.f.style.width = m.from + "%";
      void partyArea.offsetWidth;
      for (const m of moving) {
        m.f.classList.add("sliding");
        m.f.style.width = m.to;
      }
    }
    function refreshParty() {
      slideBars(writeParty);
    }
    function writeParty() {
      partyArea.innerHTML = G.party
        .map((a: any) => {
          const mhp = param(a, "mhp");
          return (
            '<div class="brow' + lowHp(a.hp, mhp) + (a === choosing ? " choosing" : "") + '">' +
            partyLine(a, mhp, param(a, "mmp"), "") + "</div>"
          );
        })
        .join("");
      // MP6·B: the ally HUD — the HOST sees the remote participants' battlers
      // (name + owner, HP/MP bars, dead/withdrawn styling) as an extra strip.
      // EVERY line here is behind `coop`, so solo party markup is byte-identical
      // (the append never runs when coop is null). All classes are new markers
      // over the existing `.brow` styling; the distinctions are inline-styled
      // (no editor.css touch, no cache-bust).
      if (coop) partyArea.insertAdjacentHTML("beforeend", coopAllyRowsHtml());
      actorSprs.forEach((w: any, i: any) => {
        const a = G.party[i];
        if (a) w.classList.toggle("dead", a.hp <= 0);
        if (a) w.classList.toggle("weary", a.hp > 0 && a.hp <= param(a, "mhp") / 4);
      });
      poses.settle();
    }
    /** The host's view of every remote battler (co-op only; never called in
     *  solo). `coopGone` = a disconnect-withdrawn owner's battlers (D-6-4). */
    function coopAllyRowsHtml(): string {
      if (!coop || !coop.remoteBattlers.length) return "";
      const rows = coop.remoteBattlers
        .map((b: any) => {
          const dim = b.coopGone ? "opacity:.4;" : b.hp <= 0 ? "opacity:.55;" : "";
          const note = ' <small style="opacity:.7">(' + esc(b.coopName || "friend") + ")</small>";
          return (
            '<div class="brow coopally' + lowHp(b.hp, bStat(b, "mhp")) + (b.coopGone ? " gone" : "") +
            '" style="' + dim + '">' + partyLine(b, bStat(b, "mhp"), bStat(b, "mmp"), note) + "</div>"
          );
        })
        .join("");
      return '<div class="coopally-sep" style="opacity:.6;font-size:.8em;margin:4px 0 2px">' + phrase("Your friends") + "</div>" + rows;
    }
    function refreshEnemies() {
      enemies.forEach((en: any, i: any) => {
        sprs[i].classList.toggle("dead", !en.alive);
        // M3·C: hidden members stay unrendered; escaped ones fade out.
        // Native enemies never carry either flag — classes stay off.
        sprs[i].classList.toggle("hiddenmem", !!en.hidden);
        sprs[i].classList.toggle("fled", !!en.escaped);
      });
      refreshBars();
    }
    /** Bring every enemy's health bar up to date. */
    function refreshBars() {
      if (!barsOn) return;
      for (const en of enemies) {
        const bar = sprs[en.i].querySelector(".battler-top > .foe-hp");
        const full = foeFull(en);
        setBar(bar, en.hp, full);
        bar.hidden = isBoss(en);
        bar.classList.toggle("quiet", bars === "hurt" && en.hp >= full);
        let row = bossRows.get(en);
        if (!isBoss(en) || (en.hidden && !row)) {
          if (!row) continue;
          row.remove();
          bossRows.delete(en);
          placeFighters();
          continue;
        }
        if (!row) {
          row = el("div", "boss-row", '<b></b><span class="battler-states"></span>' + barHtml(1, 1));
          bossRows.set(en, row);
          topBar.appendChild(row);
          placeFighters(); // there is less room at the top now
        }
        row.firstChild.textContent = foeName(en);
        setBar(row.lastChild, en.hp, full);
        row.classList.toggle("gone", !foeStanding(en));
      }
    }
    /** A line for friends in a shared battle, when this player sees it elsewhere. */
    async function note(text: string): Promise<void> {
      if (coop) coopLog(coop, text);
    }
    /** `html`: the same words with pictures between them. */
    async function say(text: any, ms?: any, html?: string) {
      if (html) log.innerHTML = html; else log.textContent = text;
      refreshBars();
      // MP6·A: every battle-log line mirrors to the co-op participants as a
      // `log` event (their stage-A view of the fight; stage B renders a HUD).
      if (coop) coopLog(coop, String(text));
      await pause(ms == null ? 650 : ms);
    }
    /** How fast the battle runs: the player's Battle Speed, faster still while
     *  they hold OK or Run. A shared battle keeps one speed for everyone. */
    function paceNow(): number {
      if (coop) return 1;
      return battlePace(ctx.playerOptions.battleSpeed, ctx.Input.pressed("ok") || ctx.Input.pressed("dash"));
    }
    /** Wait out a battle message or an effect at that speed. */
    async function pause(ms: number): Promise<void> {
      if (coop) return sleep(ms);
      let left = ms;
      while (left > 0) {
        const pace = paceNow();
        win.classList.toggle("hurried", ctx.Input.pressed("ok") || ctx.Input.pressed("dash"));
        const from = performance.now();
        await sleep(Math.min(left / pace, 60));
        left -= Math.max(1, performance.now() - from) * pace;
      }
    }
    /** An enemy lights up and is knocked back a little, further by a `heavy` blow. */
    function flash(i: any, heavy = false) {
      sprs[i].classList.remove("flash");
      void sprs[i].offsetWidth;
      sprs[i].classList.toggle("heavy", heavy);
      sprs[i].classList.add("flash");
    }
    /** Says so when a hit is much stronger or weaker because of its element. */
    function callOut(node: any, rate: number, critical = false): void {
      const word = proj.system.hitWords === false ? null : hitWord(rate);
      const text = [critical ? phrase("CRITICAL!") : "", word === "weak" ? phrase("WEAK!") : word === "resist" ? phrase("RESISTED") : ""].filter(Boolean).join(" ");
      if (text) floatText(node, text, word === "resist" ? "resist" : "weak");
    }
    // Hidden (not yet appeared) and escaped enemies don't count (M3·C) —
    // native troops never set either flag, so this is the classic filter.
    const livingE = () => enemies.filter(foeStanding);
    // MP6·A: the battler pool is `party` (== G.party by reference in solo).
    // `coopGone` marks a disconnect-withdrawn participant's battlers (D-6-4);
    // solo actors never carry it.
    const livingP = () => party.filter((a: any) => a.hp > 0 && !a.coopGone);

    // The arithmetic of a fight (./fighter-math.ts), shared with online battles and
    // fights on the map. Enemy MP is filled in there, outside the troop setup
    // statement that tests/battle-index.test.js pins by source text.
    const math = createFighterMath({
      rnd, rndf,
      guards: () => guards,
      hitPct: (b) => states.hitPct(b),
      bonus: (b, stat) => unleashes.bonus(b, stat),
      power: (b) => unleashes.power(b),
    });
    const {
      variance, enemyMp, effCarrier, effRate, effSum, effHas, bStat, formulaBase, formulaCrit, physToHit, magicEvaded,
      elementRateVs, dmgRateVs, guardFactorE, hitElements,
    } = math;
    const isGuardingB = math.isGuarding;
    // ---- M3·B: buffs/debuffs (±25% per level, battle-scoped) ----
    // Gear that uses a skill by itself (./unleash.ts). Made before the stats, which ask it.
    const unleashes = createUnleashes({
      proj, rndf, enemies,
      get states() { return states; },
      heroes: () => livingP(),
      fallen: () => party.filter((m: any) => m.hp <= 0 && !m.coopGone),
      carrier: effCarrier,
      stat: bStat,
      obey: (order) => obey(order),
      say: (text, ms) => say(text, ms),
      flare(hero, piece) {
        const at = actorElement(hero);
        burst(at, "status", { color: rarityColor(proj, piece) || "#ffe08a", count: 18, radius: 44 });
        floatText(at, phrase("UNLEASH!"), "unleash");
      },
    });
    /** Clamp vitals under (possibly buff-shrunk) maxima. */
    function clampVitalsB(b: any): void {
      if (isEnemy(b)) {
        b.hp = Math.min(b.hp, bStat(b, "mhp"));
        if (b.mp != null) b.mp = Math.min(b.mp, bStat(b, "mmp"));
      } else {
        b.hp = Math.min(b.hp, bStat(b, "mhp"));
        b.mp = Math.min(b.mp, bStat(b, "mmp"));
      }
    }
    // ---- M3·B: TP. Mechanics gate: the system flag or any TP-using skill/
    // item. Atlas-native projects: gate closed ⇒ zero draws, zero UI. ----
    const tpActive =
      !!proj.system.displayTp ||
      (proj.skills || []).some((s: any) => s && (s.tpCost || s.gainTp)) ||
      (proj.items || []).some((it: any) => it && it.gainTp);
    const tpOf = (b: any) => Number(b.tp) || 0;
    function gainTpTo(b: any, amount: number): void {
      if (!tpActive || !amount) return;
      b.tp = clamp(tpOf(b) + Math.round(amount), 0, MAX_TP);
      if (!isEnemy(b)) refreshParty();
    }
    /** HP damage side-effects (M3·B): TP charge + states a blow or an element ends. */
    async function afterHpDamage(b: any, dmg: number, elements: string[] = []): Promise<void> {
      if (dmg > 0 && tpActive && aliveB(b))
        gainTpTo(b, tpDamageCharge(dmg, bStat(b, "mhp"), effRate(b, "special", "tpCharge", 1)));
      await states.afterHit(b, dmg, elements);
      if (isEnemy(b)) await foeTurns.afterHurt(b, dmg);
    }
    /** What a skill or an item does besides its damage (./skill-extras.ts). */
    const applySkillExtras = createSkillExtras({
      proj, rndf, math, say,
      alive: (b) => aliveB(b),
      name: (b) => nameOf(b),
      clampVitals: clampVitalsB,
      gainTp: gainTpTo,
      changed(b, words) {
        floatText(battlerElement(b), words, "state");
        refreshStates();
      },
      done: () => refreshParty(),
    });

    /** A fighter in a list to pick from: name, health bar and HP. */
    const pickRow = (b: any) =>
      '<span class="foe-pick"><span>' + esc(nameOf(b)) + "</span>" +
      (isEnemy(b) && !barsOn ? "" : barHtml(b.hp, isEnemy(b) ? foeFull(b) : bStat(b, "mhp")) + '<span class="cnt">' + b.hp + "</span>") + "</span>";
    /** Pick one fighter from a list. An arrow on the field shows who is picked,
     *  and clicking the fighter works as well as clicking the list. */
    async function pickFighter(pool: any[], title: string, first?: any): Promise<any> {
      const nodes = pool.map(battlerElement);
      const aim = (k: number) => nodes.forEach((n: any, j: number) => n.classList.toggle("targeted", j === k));
      const i = await showList(pool.map((b: any) => ({ html: pickRow(b) })), {
        title,
        className: "targetwin battledock",
        start: Math.max(0, pool.indexOf(first)),
        onSelect: aim,
        bind(list: any) {
          nodes.forEach((n: any, k: number) => {
            n.onmousemove = () => {
              if (mouseMoved() && !n.classList.contains("targeted")) list.point(k);
            };
            n.onclick = () => list.pick(k);
          });
        },
      });
      aim(-1);
      nodes.forEach((n: any) => { n.onmousemove = n.onclick = null; });
      return i < 0 ? null : pool[i];
    }
    // What each hero chose last time: their lists open there again, for the whole
    // turn or (Remember Last Choice) for good. ./battle-memory.ts keeps some of it
    // for the next battle.
    const lastChoice = new Map<any, any>();
    const lastOf = (a: any) => {
      if (!lastChoice.has(a)) {
        const from = carriedChoice(a.actorId);
        lastChoice.set(a, { command: from.command, skill: RA.byId(proj.skills, from.skillId), item: RA.byId(proj.items, from.itemId) });
      }
      return lastChoice.get(a);
    };
    /** A hero is asked: does the turn begin where the last one ended? */
    function beginChoice(a: any): any {
      const last = lastOf(a);
      if (!last.undone && !remembersChoices()) for (const key of ["command", "skill", "item", "foe", "ally", "allyFor"]) delete last[key];
      else if (!last.undone && last.command === 4) last.command = 0; // stepping back and forth is no plan
      last.undone = false;
      return last;
    }
    async function pickTarget(a: any) {
      const live = livingE();
      if (live.length === 1) return live[0];
      const last = lastOf(a);
      const t = await pickFighter(live, phrase("Which enemy?"),
        last.foe && foeToHit(enemies, last.foe));
      if (t) last.foe = t;
      return t;
    }
    // mode: "living" (ordinary heals/items) · "dead" (revive — only the
    // fallen are pickable) · "any". Empty pool returns null so the command
    // menu simply falls back to the previous prompt.
    async function pickAlly(mode: "living" | "dead" | "any", a: any, use: any) {
      const pool =
        mode === "any"
          ? party
          : mode === "dead"
            ? party.filter((a: any) => a.hp <= 0 && !a.coopGone)
            : livingP();
      if (!pool.length) return null;
      // The list opens on whoever is hurt most, or on whom this was used last time.
      const last = lastOf(a), again = last.allyFor === use && pool.includes(last.ally);
      const t = await pickFighter(pool, phrase("Which ally?"), again ? last.ally : allyToHelp(pool, null, hpShare));
      if (t) { last.ally = t; last.allyFor = use; }
      return t;
    }
    const hpShare = (b: any) => b.hp / Math.max(1, bStat(b, "mhp"));
    // Orders already given this round (turn-based only), so two heroes can't
    // both reach for the last potion.
    let ordered: any[] = [];
    const itemsLeft = (it: any) =>
      invCount("item", it.id) - ordered.filter((c: any) => c.type === "item" && c.item === it).length;
    const SCOPE_HELP: any = {
      enemy: phrase("For one enemy."),
      enemies: phrase("For all enemies."),
      ally: phrase("For one ally."),
      allies: phrase("For your whole party."),
      self: phrase("For the one who uses it."),
    };

    /** Ask one hero what to do. `backTo` names the hero whose order Cancel goes
     *  back to; the answer is then null. With `again` the player may also have
     *  everyone do the same as last round; the answer is then "again". */
    async function actorCommand(a: any, backTo = "", again = false): Promise<any> {
      markChoosing(a);
      log.textContent = phrase("What will {name} do?", { name: a.name });
      win.classList.add("asking");
      const command = await chooseCommand(a, backTo, again);
      const last = lastOf(a);
      if (command && command !== "again") carryChoice(a.actorId, { command: last.command, skillId: last.skill && last.skill.id, itemId: last.item && last.item.id });
      win.classList.remove("asking");
      markChoosing(null);
      return command;
    }
    async function chooseCommand(a: any, backTo: string, again: boolean): Promise<any> {
      const last = beginChoice(a);
      let start = last.command;
      while (true) {
        const back = rowOf(a) === "back";
        const items = [
          { html: Assets.iconHtml(48, "menu-icon") + phrase("Attack") },
          {
            html: Assets.iconHtml(8, "menu-icon") + phrase("Skills"),
            disabled: !learnedSkills(a).length,
          },
          {
            html: Assets.iconHtml(24, "menu-icon") + phrase("Items"),
            disabled: !proj.items.some((it: any) => itemsLeft(it) > 0),
          },
          { html: Assets.iconHtml(23, "menu-icon") + phrase("Guard") },
          {
            html: Assets.iconHtml(20, "menu-icon") + phrase(back ? "Move Forward" : "Move Back"),
            disabled: !!G.formationDisabled,
          },
          {
            html: Assets.iconHtml(62, "menu-icon") + phrase("Escape"),
            disabled: !canEscape,
          },
        ];
        const i = await showList(items, {
          titleHtml: esc(a.name) + (backTo
            ? '<span class="cmd-back" data-cancel title="' + phrase("Change what {name} does", { name: esc(backTo).replace(/"/g, "&quot;") }) + '">' +
              inputPromptGlyph("cancel") + " " + esc(backTo) + "</span>"
            : again
              ? '<span class="cmd-back" data-also title="' + phrase("Everyone does what they did last round") + '">' + inputPromptGlyph("dash") + " " + phrase("Same again") + "</span>"
              : ""),
          also: again ? { key: "dash", answer: -2 } : null,
          className: "cmdwin battledock",
          cols: 2,
          start: openAt(items, start),
          cancellable: !!backTo,
        });
        if (i === -2) return "again";
        if (i < 0) return null;
        start = last.command = i;
        if (i === 0) {
          const t = await pickTarget(a);
          if (t) return { type: "attack", target: t };
        } else if (i === 1) {
          const skills = learnedSkills(a);
          const si = await showList(
            skills.map((s: any) => ({
              html:
                iconEntryHtml(s) +
                ' <span class="cnt">' +
                skillMpCost(a, s) +
                " " + phrase("MP") +
                (tpActive && s.tpCost ? " · " + s.tpCost + " " + phrase("TP") : "") +
                "</span>",
              help: s.desc || SCOPE_HELP[s.scope] || "",
              disabled:
                a.mp < skillMpCost(a, s) ||
                (tpActive && tpOf(a) < (Number(s.tpCost) || 0)) ||
                skillBlocked(a, s),
            })),
            { title: phrase("Skill"), className: "cmdwin battledock tall", start: Math.max(0, skills.indexOf(last.skill)) },
          );
          if (si < 0) continue;
          const s = (last.skill = skills[si]);
          if (s.scope === "enemy") {
            const t = await pickTarget(a);
            if (t) return { type: "skill", skill: s, target: t };
          } else if (s.scope === "ally") {
            const t = await pickAlly(s.revive ? "dead" : "living", a, s);
            if (t) return { type: "skill", skill: s, target: t };
          } else {
            return { type: "skill", skill: s };
          }
        } else if (i === 2) {
          const list = proj.items.filter((it: any) => invCount("item", it.id) > 0);
          const ii = await showList(
            list.map((it: any) => ({
              html:
                iconEntryHtml(it) +
                ' <span class="cnt">×' +
                itemsLeft(it) +
                "</span>",
              help: itemsLeft(it) > 0 ? it.desc || "" : phrase("Someone else is about to use it."),
              disabled: itemsLeft(it) <= 0,
            })),
            { title: phrase("Item"), className: "cmdwin battledock tall", start: Math.max(0, list.indexOf(last.item)) },
          );
          if (ii < 0) continue;
          last.item = list[ii];
          const t = await pickAlly(list[ii].revive ? "dead" : "living", a, list[ii]);
          if (t) return { type: "item", item: list[ii], target: t };
        } else if (i === 3) {
          return { type: "guard" };
        } else if (i === 4) {
          return { type: "row" };
        } else if (i === 5) {
          return { type: "escape" };
        }
      }
    }

    const enemyAction = (en: any): any => foeTurns.choose(en); // ./enemy-turn.ts

    /** An enemy loses HP. Answers with the damage that got through its barriers.
     *  `words` adds what else there is to say, above the number. */
    async function dealToEnemy(en: any, dmg: any, idx: any, kind?: any, words?: (took: number) => void): Promise<number> {
      const target = sprs[idx];
      const wasAlive = en.alive;
      const took = states.lose(en, dmg);
      if (took > 0) flash(idx, kind === "crit" || took >= foeFull(en) / 3);
      burst(target, kind || "hit", {
        color: kind === "poison" ? "#a050d8" : null,
      });
      floatText(target, took > 0 ? "-" + took : phrase("NO DAMAGE"), took > 0 ? (kind === "crit" ? "crit" : "damage") : "state");
      if (words) words(took);
      if (en.hp <= 0) {
        en.hp = 0;
        en.alive = false;
      }
      const falls = wasAlive && !en.alive, boss = falls && en.d.boss;
      if (boss) target.classList.add("falling"); // stays in sight a little longer
      refreshEnemies();
      if (falls) {
        onEnemyKilled(en.d.id);
        if (boss) await bossFalls(target, idx);
        sysSe("enemydown");
        burst(target, "death", { count: 22, radius: 62, duration: 900 });
        fx.effect("vanish", target);
        floatText(target, phrase("DEFEATED"), "death");
      }
      return took;
    }
    /** A boss doesn't just vanish: the ground shakes a few times first. */
    async function bossFalls(target: any, idx: number): Promise<void> {
      for (let n = 0; n < 4; n++) {
        await pause(300);
        burst(target, n % 2 ? "death" : "crit", { count: 16, radius: 50 + n * 22, duration: 800 });
        Sfx.play("explosion");
        battleShake();
        flash(idx, true);
      }
      await pause(300);
      target.classList.remove("falling");
    }

    // ---- states (the rules are in battle-states.ts, shared with online battles) ----
    const isEnemy = (b: any) => !!b.d;
    const nameOf = (b: any) => (isEnemy(b) ? foeName(b) : b.name);
    const aliveB = (b: any) => (isEnemy(b) ? b.alive : b.hp > 0);
    /** What pointing at a state says: its name, and what it does. */
    const stateTip = (d: any) => esc(d.name + ": " + stateText(d)).replace(/"/g, "&quot;");
    const turnsLeft = (st: any, d: any) => (d.showTurns ? '<i class="state-turns">' + Math.max(1, st.turns | 0) + "</i>" : "");
    function stateTagsHtml(b: any) {
      return statesOf(b)
        .map((st: any) => {
          const d = stateDef(st.id);
          return d
            ? ' <span class="state-tag" style="color:' + esc(d.color || "#e8e8f4") + '" title="' + stateTip(d) + '">' +
                esc(d.name) + turnsLeft(st, d) + "</span>"
            : "";
        })
        .join("") + buffTagsHtml(b);
    }
    /** Stats that are up or down right now: ATK▲, with a second arrow for twice. */
    function buffTagsHtml(b: any) {
      return Object.entries(b.buffs || {})
        .filter(([, f]: any) => f && f.level)
        .map(([stat, f]: any) => {
          const up = f.level > 0, turns = Math.max(1, f.turns | 0), name = esc(stat.toUpperCase());
          return '<span class="buff-tag ' + (up ? "up" : "down") + '" title="' + (up
            ? turns === 1 ? phrase("{stat} raised, 1 turn left", { stat: name }) : phrase("{stat} raised, {n} turns left", { stat: name, n: turns })
            : turns === 1 ? phrase("{stat} lowered, 1 turn left", { stat: name }) : phrase("{stat} lowered, {n} turns left", { stat: name, n: turns })) + '">' + name + (up ? "▲" : "▼").repeat(Math.min(2, Math.abs(f.level))) + "</span>";
        })
        .join("");
    }
    /** The same states as small icons, for the crowded party strip. */
    function stateIconsHtml(b: any) {
      const guard = guards.has(b) ? '<span class="state-chip" style="border-color:#9ab8f0" title="' + phrase("On guard: takes less damage") + '">' + Assets.iconHtml(23) + "</span>" : "";
      return guard + statesOf(b)
        .map((st: any) => {
          const d = stateDef(st.id);
          return d
            ? '<span class="state-chip" style="border-color:' + esc(d.color || "#e8e8f4") + '" title="' + stateTip(d) + '">' +
                (d.icon == null ? esc(String(d.name).charAt(0)) : Assets.iconHtml(d.icon)) + turnsLeft(st, d) + "</span>"
            : "";
        })
        .join("") + buffTagsHtml(b);
    }
    /** How a fighter looks under their states: floating, tiny, made of stone... Those
     *  who can't act stand still in a glow of the state's color. */
    function dressStates(node: any, b: any) {
      const defs = states.defsOf(b), up = aliveB(b);
      for (const { v } of STATE_LOOKS)
        if (v) {
          const by = up && defs.find((d: any) => d.motion === v);
          node.classList.toggle(v === "float" ? "floating" : "look-" + v, !!by);
          if (by && v === "glow") node.style.setProperty("--glow", by.color || "#e8e8f4");
        }
      const held = up && states.cannotAct(b) && states.heldBy(b);
      node.classList.toggle("held", !!held);
      if (held) node.style.setProperty("--held", held.color || "#e8e8f4");
    }
    function refreshStates() {
      enemies.forEach((en: any, i: any) => {
        dressStates(sprs[i], en);
        const slot = isBoss(en) && bossRows.get(en) ? bossRows.get(en).children[1] : sprs[i].querySelector(".battler-states");
        if (slot) slot.innerHTML = stateTagsHtml(en);
      });
      actorSprs.forEach((w: any, i: any) => {
        const a = G.party[i],
          slot = w.querySelector(".battler-states");
        if (a) dressStates(w, a);
        if (a && slot) slot.innerHTML = stateTagsHtml(a);
      });
      refreshParty();
    }
    /** A hero loses HP. Answers with the damage that got through their barriers. */
    function hurtActor(a: any, dmg: number, look: any = {}): number {
      const took = states.lose(a, dmg), at = actorElement(a);
      if (took > 0) actorFlash(a);
      if (look.burst !== false) burst(at, look.burst || "hit", { color: look.color });
      floatText(at, took > 0 ? "-" + took : phrase("NO DAMAGE"), took > 0 ? look.kind || "damage" : "state");
      if (a.hp <= 0) {
        burst(at, "death", { count: 20, radius: 55 });
        floatText(at, phrase("FALLEN"), "death");
        sysSe("allydown");
      }
      refreshParty();
      const row = took > 0 && partyArea.children[G.party.indexOf(a)];
      if (row) row.classList.add("struck");
      return took;
    }
    const takes = (b: any, dmg: number) => (dmg > 0 ? phrase("{nameOf} takes {dmg}!", { nameOf: nameOf(b), dmg }) : phrase("{nameOf} takes no damage!", { nameOf: nameOf(b) }));
    const states = createBattleStates({
      proj, rnd, rndf, isEnemy, say,
      alive: aliveB,
      name: nameOf,
      everyone: () => [...livingP(), ...livingE()],
      friends: (b) => (isEnemy(b) ? livingE() : livingP()),
      carrier: effCarrier,
      stat: bStat,
      clampVitals: clampVitalsB,
      async hurt(b, amount, look = {}) {
        if (isEnemy(b)) return dealToEnemy(b, amount, b.i, look.kind || "hit");
        return hurtActor(b, amount, { burst: look.kind || "hit", color: look.color });
      },
      heal(b, amount, color) {
        b.hp = Math.min(bStat(b, "mhp"), b.hp + amount);
        refreshBars();
        burst(battlerElement(b), "heal", { color });
        floatText(battlerElement(b), "+" + amount, "heal");
        refreshParty();
      },
      addMp(b, amount) {
        b.mp = clamp((isEnemy(b) ? enemyMp(b) : b.mp) + amount, 0, bStat(b, "mmp"));
        refreshParty();
      },
      addTp: gainTpTo,
      landed(b, d) {
        const at = battlerElement(b);
        if (d.effect && EFFECTS[d.effect]) fx.effect(d.effect, at, { color: d.color, scale: 0.8 });
        burst(at, d.id === 1 ? "poison" : "status", { color: d.color });
        floatText(at, d.name.toUpperCase(), "state");
      },
      left(b, d) {
        burst(battlerElement(b), "heal", { color: d && d.color, count: 8 });
      },
      ticked(b, d) {
        const key = d.element ? effectForSkill({ type: "magic", element: d.element }) : d.id === 1 ? "poison" : "";
        if (key && key !== "magic") fx.effect(key, battlerElement(b), { scale: 0.75, duration: 1000 });
      },
      note: (b, text) => floatText(battlerElement(b), text, "state"),
      refresh: refreshStates,
    });
    const { stateDef, statesOf, cannotAct, addStateTo, removeStateFrom, applySkillState, applyAttackStates } = states;
    async function tickStates(): Promise<void> {
      await states.tickStates();
      await foeTurns.lastActs();
    }
    /** The order of a fighter who doesn't get to choose, or null when they do. */
    function heldOrder(b: any): any {
      const held = states.heldBy(b);
      if (!held) return null;
      const order: any = { type: states.cannotAct(b) ? "stunned" : "wild" };
      order[isEnemy(b) ? "enemy" : "actor"] = b;
      return order;
    }
    // ---- side-view battler animations ----
    function actorFlash(a: any) {
      const w = actorSprs[G.party.indexOf(a)];
      if (!w) return;
      w.classList.remove("hurt");
      void w.offsetWidth;
      w.classList.add("hurt");
      if (!guards.has(a)) poses.play(a, [["hurt", 420]]); // a guard holds
    }
    /** Step out to act, or with `to` run up close to that fighter, then go back. */
    const stepping = new WeakMap<any, any>();
    function stepUp(w: any, ms: number, to?: any): void {
      if (!w) return;
      let x = w.classList.contains("actor-spr") ? -26 : sideView ? 26 : 0, y = sideView ? 0 : 14;
      if (to && sideView) {
        const gap = to.offsetLeft + to.offsetWidth / 2 - (w.offsetLeft + w.offsetWidth / 2);
        const run = Math.max(26, Math.min(460, Math.abs(gap) - (to.offsetWidth + w.offsetWidth) * 0.42));
        x = Math.sign(gap) * run;
        // Their feet follow the ground towards the other's depth.
        y = (to.offsetTop + to.offsetHeight - w.offsetTop - w.offsetHeight) * Math.min(1, run / Math.max(1, Math.abs(gap)));
      }
      w.style.setProperty("--step-x", Math.round(x) + "px");
      w.style.setProperty("--step-y", Math.round(y) + "px");
      w.classList.add("acting");
      burst(w, "dust", { count: 6, radius: 24, size: 5, duration: 420 });
      clearTimeout(stepping.get(w));
      stepping.set(w, setTimeout(() => w.classList.remove("acting"), ms / paceNow()));
    }
    const actorStep = (a: any, moves: keyof typeof MOVES) => {
      stepUp(actorSprs[G.party.indexOf(a)], 480);
      poses.play(a, MOVES[moves]);
    };
    const enemyStep = (en: any) => stepUp(sprs[en.i], 480);
    /** Spells are cast, everything else is used. */
    const uses = (who: string, skill: any): string =>
      phrase(skill.type === "phys" ? "{name} uses {name2}" : "{name} casts {name2}", { name: who, name2: skill.name });
    /** Say who is doing what while it plays out; the result replaces it. */
    function announce(b: any, skill: any): void {
      log.textContent = (skill ? uses(nameOf(b), skill) + "!" : phrase("{nameOf} attacks!", { nameOf: nameOf(b) }));
    }
    /** The hero's weapon, swung in their hand. */
    function swingWeapon(b: any, key: string): void {
      const w = b && !b.d && actorSprs[G.party.indexOf(b)];
      const weapon = w && RA.byId(proj.weapons || [], Number(b.weaponId) || 0);
      if (!weapon || weapon.icon == null || motionReduced()) return;
      const src = Assets.iconCanvas(weapon.icon), c = document.createElement("canvas");
      c.width = src.width;
      c.height = src.height;
      c.getContext("2d")!.drawImage(src, 0, 0);
      c.className = "battle-weapon " + (key === "arrow" ? "aim" : key === "stab" ? "thrust" : "swing");
      c.style.animationDuration = 420 / paceNow() + "ms";
      c.addEventListener("animationend", () => c.remove());
      w.appendChild(c);
    }
    /** One blow by hand: run up (or loose an arrow), strike, and return at the
     *  moment it lands. The rest of the effect plays on behind the numbers. */
    async function showBlow(by: any, on: any, skill: any, critical: boolean): Promise<void> {
      const from = battlerElement(by), to = battlerElement(on);
      const weapon = by.d ? null : RA.byId(proj.weapons || [], by.weaponId);
      // A skill whose name says nothing about the blow is struck with the weapon.
      let key = skill ? effectForSkill(skill) : effectForWeapon(weapon, G.proj);
      if (skill && key === "blunt" && weapon && skillSound(skill) === "hit") key = effectForWeapon(weapon, G.proj);
      if (!skill && by.d) key = ENEMY_BLOWS[by.d.sprite] || key;
      const color = skill && skill.color;
      if (key === "arrow") {
        poses.play(by, MOVES.shot);
        swingWeapon(by, key);
        await pause(160);
        fx.effect("bolt", from, { to, of: "arrow", color });
        await pause(EFFECTS.bolt.ms * 0.88);
      } else if (isMelee(key)) {
        stepUp(actorSprs.includes(from) || by.d ? from : null, 620, to);
        poses.play(by, MOVES.blow);
        await pause(210);
        swingWeapon(by, key);
      } else poses.play(by, MOVES.swing);
      Sfx.play(skill ? skillSound(skill, critical) : weaponSound(weapon, critical, G.proj));
      fx.effect(key, to, { color, to: from });
      const element = skill && skill.element && effectForSkill({ type: "magic", element: skill.element });
      if (element && element !== "magic") fx.effect(element, to, { scale: 0.85, delay: hitMs(key) * 0.6 });
      if (critical) fx.effect("crit", to, { delay: hitMs(key) });
      await pause(hitMs(key));
    }
    /** A spell: gather power, let it fly, and return at the moment it lands on
     *  everyone. `again` leaves out the gathering, for a spell that hits twice. */
    async function showSpell(by: any, on: any[], skill: any, again?: boolean): Promise<void> {
      if (!on.length) return;
      const from = battlerElement(by), key = effectForSkill(skill), color = skill.color, sound = skillSound(skill);
      if (!again) {
        from.classList.add("casting");
        poses.play(by, [["cast", EFFECTS.cast.ms]]);
        fx.effect("cast", from, { color: color || EFFECTS[key].color });
        if (sound !== "magic") Sfx.play("magic");
        await pause(EFFECTS.cast.ms * 0.9);
        from.classList.remove("casting");
      }
      poses.play(by, skill.type === "heal" ? [["raise", 560]] : [["release", 480]]);
      if (flies(key)) {
        for (const t of on) fx.effect("bolt", from, { to: battlerElement(t), of: key, color: key === "magic" ? color : EFFECTS[key].color });
        await pause(EFFECTS.bolt.ms * 0.88);
      }
      Sfx.play(sound);
      on.forEach((t: any, i: number) => fx.effect(key, battlerElement(t), { color, delay: i * 70 }));
      await pause(hitMs(key));
      if (key === "meteor" || key === "earth" || key === "thunder") battleShake();
    }

    // ---- battle v2 shared state (Phase 5 Stage B) ----
    // guards: per-round set in turn mode (built from the collected commands,
    // exactly as before); in ATB/CTB a guard lasts until the battler's next
    // turn comes around (added on act, cleared when they act again).
    let guards: any = new Set();
    let turnNumber = 1;
    // ---- M3·C battle-flow state ----
    // escapePending: an escape-effect skill/item resolved (party side);
    // abortPending: the Abort Battle command fired from a troop page. Both
    // end the battle as an "escape" at the next loop boundary.
    let escapePending = false;
    let abortPending = false;
    let escapeFails = 0; // MZ onEscapeFailure: +0.1 ratio per failed try
    /** Timed battles: how somebody who joins later gets their turns. */
    let lineUp: ((en: any) => void) | null = null;
    // What enemies do (./enemy-turn.ts); this scene adds the pictures.
    const foeTurns = createEnemyTurns({
      proj, rnd, rndf, enemies, tpActive, states, variance, formulaBase, formulaCrit, substitute: substituteFor, physToHit, magicEvaded,
      hitElements, afterHpDamage, heldOrder,
      struck: unleashes.struck,
      foes: livingE,
      heroes: livingP,
      turn: () => turnNumber,
      switches: () => G.switches,
      partyLevel: () => party.reduce((m: any, a: any) => Math.max(m, a.level || 1), 1),
      guards: () => guards,
      carrier: effCarrier,
      stat: bStat,
      mp: (b) => (isEnemy(b) ? enemyMp(b) : b.mp),
      tp: tpOf,
      elementRate: elementRateVs,
      dmgRate: dmgRateVs,
      guardFactor: guardFactorE,
      guarding: isGuardingB,
      skillExtras: applySkillExtras,
      hurtHero: (t, dmg, _by, skill) =>
        hurtActor(t, dmg, {
          burst: skill && animById(skill.animationId) ? false : skillKind(skill),
          color: skill && skill.color,
          kind: skill && skill.type === "phys" ? "crit" : "damage",
        }),
      hurtFoe: (en, dmg, skill) => dealToEnemy(en, dmg, en.i, skill ? skillKind(skill) : undefined),
      commonEvent: (id) => new Interp(null).callCommonEvent(id),
      say,
      uses,
      show: {
        announce,
        step: enemyStep,
        float: (b, text, kind) => floatText(battlerElement(b), text, kind),
        burst: (b, kind, look) => burst(battlerElement(b), kind, look || {}),
        miss: () => sysSe("miss"),
        hasAnimation: (skill) => !!animById(skill.animationId),
        async animation(en, on, skill) {
          const anim = animById(skill.animationId);
          if (anim) await playBattleAnim(anim, sprs[en.i], on.map(battlerElement));
          return !!anim;
        },
        spell: showSpell,
        blow: showBlow,
        landed(t, rate, critical) {
          callOut(actorElement(t), rate, critical);
          battleShake();
        },
        flash: actorFlash,
        joined(en) {
          const wrap = enemySprite(en);
          if (sprs[en.i]) sprs[en.i].replaceWith(wrap);
          else enemyArea.appendChild(wrap);
          sprs[en.i] = wrap;
          foeFull(en);
          refreshNames();
          placeFighters();
          wrap.classList.add("joining");
          refreshEnemies();
          refreshStates();
          Sfx.play("encounter");
          if (lineUp) lineUp(en);
        },
        readying(en, on) {
          sprs[en.i].classList.toggle("readying", on);
          if (on) {
            floatText(sprs[en.i], "!", "weak");
            fx.effect("cast", sprs[en.i], { color: "#ffb040" });
            Sfx.play("magic");
          }
        },
        refresh() {
          refreshEnemies();
          refreshStates();
        },
      },
    });
    const refreshNames = () => enemies.forEach((e: any) => { sprs[e.i].querySelector(".enemy-name").textContent = foeName(e); });
    /** Any party member carries this party-ability trait (MZ trait 64 —
     *  dead members count, like Game_Party.partyAbility). */
    const partyAbility = (key: string) =>
      party.some(
        (a: any) => RA.traitsOf(actorEffCarrier(a), "special", key).length > 0,
      );
    /** MZ substitute (trait 62.2): a healthy same-side battler with the trait
     *  covers a target below 25% max HP. Deterministic — no draws. */
    function substituteFor(target: any, pool: any[]): any {
      const dying = (b: any) => b.hp < bStat(b, "mhp") / 4;
      if (!aliveB(target) || !dying(target)) return null;
      for (const s of pool) {
        if (s === target || !aliveB(s) || dying(s)) continue;
        if (effHas(s, "special", "substitute")) return s;
      }
      return null;
    }
    /** One escape attempt (both battle loops). MZ ratio under mzBattleFlow
     *  (a preemptive battle always escapes — no draw, like MZ's short-
     *  circuit); the classic Atlas odds otherwise — same single rndf draw. */
    async function tryEscape(): Promise<boolean> {
      const lp = livingP(), le = livingE();
      const pa = lp.reduce((s: any, x: any) => s + bStat(x, "agi"), 0) / Math.max(1, lp.length);
      const ea = le.reduce((s: any, x: any) => s + bStat(x, "agi"), 0) / Math.max(1, le.length);
      const chance = mzFlow
        ? mzEscapeChance(pa, ea, escapeFails)
        : clamp(0.55 + (pa - ea) * 0.03, 0.2, 0.95);
      if ((mzFlow && preemptive) || rndf() < chance) {
        sysSe("escape");
        await say(phrase("Got away safely!"), 800);
        return true;
      }
      escapeFails++;
      await say(phrase("Couldn't escape!"), 700);
      return false;
    }

    // ---- MP6·A: the co-op command round ----
    // Build each remote participant's battleCmd view, ask them all at once
    // (the sim core races each against the AFK deadline), then resolve the
    // replies into the same command objects the solo UI builds. Stage A
    // resolves attack / skill / guard / escape; `item` rides stage B
    // (participant-inventory semantics, D-6-7). Returns whether anyone asked
    // to escape (collective, A-6). Never reached in solo.
    async function collectCoopRound(cmds: any[]): Promise<boolean> {
      if (!coop) return false;
      const world = defaultWorld;
      // A withdrawn participant's battlers leave the fight at the round edge.
      for (const b of coop.remoteBattlers) {
        if (b.coopGone) continue;
        const part = coop.sb.participants.find((p: any) => p.pid === b.coopPid);
        if (part && part.withdrawn) b.coopGone = true;
      }
      const enemyViews = enemies
        .filter((en: any) => !en.hidden)
        .map((en: any) => ({
          i: en.i,
          name: foeName(en),
          hp: en.hp,
          mhp: en.d.stats.mhp,
          alive: !!en.alive && !en.escaped,
        }));
      if (!enemyViews.length) return false;
      const requests: CmdRequest[] = [];
      const perPid = new Map<number, any[]>();
      for (const p of coop.sb.participants) {
        if (p.pid === coop.sb.trigger || p.withdrawn) continue;
        const theirs = coop.remoteBattlers.filter(
          (b: any) => b.coopPid === p.pid && b.hp > 0 && !b.coopGone,
        );
        if (!theirs.length) continue;
        perPid.set(p.pid, theirs);
        const view: BattleCmdDirective = {
          kind: "battleCmd",
          round: turnNumber,
          canEscape: !!canEscape,
          yours: theirs.map((a: any) => ({
            idx: party.indexOf(a),
            name: String(a.name || ""),
            hp: a.hp,
            mhp: bStat(a, "mhp"),
            mp: a.mp,
            mmp: bStat(a, "mmp"),
            tp: tpActive ? tpOf(a) : undefined,
            states: statesOf(a).map((st: any) => Number(st.id) || 0),
            skills: learnedSkills(a).map((s: any) => ({
              id: s.id,
              name: String(s.name || ""),
              mpCost: skillMpCost(a, s),
              tpCost: tpActive && s.tpCost ? Number(s.tpCost) : undefined,
              usable: !(
                a.mp < skillMpCost(a, s) ||
                (tpActive && tpOf(a) < (Number(s.tpCost) || 0)) ||
                skillBlocked(a, s)
              ),
            })),
            canAct: !states.heldBy(a),
          })),
          allies: party
            .filter((b: any) => b.coopPid !== p.pid && b.hp > 0 && !b.coopGone)
            .map((b: any) => ({ name: String(b.name || ""), hp: b.hp, mhp: bStat(b, "mhp") })),
          enemies: enemyViews,
        };
        requests.push({ pid: p.pid, view });
      }
      if (!requests.length) return false;
      queueBattleEvent(
        world,
        requests.map((r) => r.pid),
        { ev: "round", n: turnNumber },
      );
      const replies = await collectBattleCommands(world, coop.sb, requests);
      let wantEscape = false;
      for (const r of requests) {
        const theirs = perPid.get(r.pid) || [];
        const list = replies.get(r.pid) || [];
        for (let i = 0; i < theirs.length; i++) {
          const a = theirs[i];
          if (a.hp <= 0 || a.coopGone) continue;
          const held = heldOrder(a);
          if (held) {
            cmds.push(held);
            continue;
          }
          const resolved = resolveCoopCmd(a, list[i]);
          if (resolved === "escape") wantEscape = true;
          else cmds.push(resolved);
        }
      }
      return wantEscape;
    }

    /** One co-op battler's reply → the same command object the solo UI
     *  builds. Anything stale, unknown, or unusable falls back to guard —
     *  never a crash, never a free hit (the C3.2c posture). */
    function resolveCoopCmd(a: any, cmd: BattleActionCmd | undefined): any {
      const guard = { type: "guard", actor: a };
      if (!cmd || cmd.type === "guard") return guard;
      if (cmd.type === "escape") return canEscape ? "escape" : guard;
      const enemyByI = (i: unknown): any => {
        const en = enemies.find((e: any) => e.i === i);
        return en && en.alive && !en.hidden && !en.escaped ? en : livingE()[0] || null;
      };
      if (cmd.type === "attack") {
        const t = enemyByI(cmd.enemy);
        return t ? { type: "attack", actor: a, target: t } : guard;
      }
      if (cmd.type === "skill") {
        const s = learnedSkills(a).find((x: any) => x.id === cmd.id);
        if (!s) return guard;
        if (
          a.mp < skillMpCost(a, s) ||
          (tpActive && tpOf(a) < (Number(s.tpCost) || 0)) ||
          skillBlocked(a, s)
        )
          return guard;
        if (s.scope === "enemy") {
          const t = enemyByI(cmd.enemy);
          return t ? { type: "skill", actor: a, skill: s, target: t } : guard;
        }
        if (s.scope === "ally") {
          const pool = s.revive
            ? party.filter((m: any) => m.hp <= 0 && !m.coopGone)
            : livingP();
          const want = cmd.ally != null ? party[cmd.ally] : a;
          const t = want && pool.includes(want) ? want : s.revive ? pool[0] : a;
          return t ? { type: "skill", actor: a, skill: s, target: t } : guard;
        }
        return { type: "skill", actor: a, skill: s };
      }
      // MP6·B (D-6-7): a remote participant's item. The id is resolved against
      // the SHARED project (the authority's truth); the effect applies through
      // the ordinary battle item path, but the host's bag is NOT decremented
      // for a remote-owned battler (gated at the execution site on coopPid) —
      // the owner's client spends its own inventory on the itemUsed event.
      if (cmd.type === "item") {
        const it = RA.byId(proj.items, cmd.id);
        if (!it) return guard;
        const pool = it.revive
          ? party.filter((m: any) => m.hp <= 0 && !m.coopGone)
          : livingP();
        const want = cmd.ally != null ? party[cmd.ally] : a;
        const t = want && pool.includes(want) ? want : it.revive ? pool[0] : a;
        return t && (it.revive ? t.hp <= 0 : t.hp > 0)
          ? { type: "item", actor: a, item: it, target: t }
          : guard;
      }
      return guard;
    }
    // ---- troop battle events ----
    const pageRTs = makeTroopPageRTs(troop.pages || []);
    function troopPageView(atTurnEnd?: boolean): any {
      return {
        turn: turnNumber,
        enemies: enemies.map((en: any) => ({
          hpPct: (en.hp / Math.max(1, en.d.stats.mhp)) * 100,
          alive: en.alive,
        })),
        actors: livingP().map((a: any) => ({
          actorId: a.actorId,
          hpPct: (a.hp / Math.max(1, param(a, "mhp"))) * 100,
        })),
        switches: G.switches,
        // M3·C: only the between-turns boundary check can fire `turnEnd`
        // pages (native pages never set the condition — unaffected).
        atTurnEnd: !!atTurnEnd,
      };
    }
    async function checkTroopPages(atTurnEnd?: boolean): Promise<void> {
      if (!pageRTs.length) return;
      for (const rt of pageRTs) {
        if (!livingE().length || !livingP().length) return;
        if (troopPageShouldFire(rt, troopPageView(atTurnEnd))) {
          await new Interp(null).runList(rt.page.commands || []);
          refreshStates();
          refreshEnemies();
        }
      }
    }
    // ---- orders that no longer make sense by the time their turn comes ----
    /** The enemy this order hits now. When the chosen one is already down, the
     *  hero turns to the next, and the log and an arrow say so. */
    async function aimAgain(a: any, chosen: any): Promise<any> {
      const t = foeToHit(enemies, chosen);
      if (t && chosen && t !== chosen) {
        sprs[t.i].classList.add("targeted");
        await say(phrase("{foeName} is already gone. {name} turns to {foeName2}!", { foeName: foeName(chosen), name: a.name, foeName2: foeName(t) }), 550);
        sprs[t.i].classList.remove("targeted");
      }
      return t;
    }
    /** The ally this order helps now, or null when it would help nobody. */
    async function helpAgain(a: any, chosen: any, revive: boolean): Promise<any> {
      const t = allyToHelp(revive ? party.filter((m: any) => m.hp <= 0 && !m.coopGone) : livingP(), chosen, hpShare);
      if (t && t !== chosen)
        await say(
          (revive ? (t === a ? phrase("{name} is already back up. {name2} helps themselves instead!", { name: chosen.name, name2: a.name }) : phrase("{name} is already back up. {name2} helps {name3} instead!", { name: chosen.name, name2: a.name, name3: t.name })) : (t === a ? phrase("{name} has fallen. {name2} helps themselves instead!", { name: chosen.name, name2: a.name }) : phrase("{name} has fallen. {name2} helps {name3} instead!", { name: chosen.name, name2: a.name, name3: t.name }))),
          600,
        );
      return t;
    }
    /** The order can't be carried out at all: attack, so the turn still counts. */
    async function attackInstead(c: any, why: string): Promise<void> {
      if (c.forced) return;
      await say(phrase("{why} {name} attacks instead!", { why, name: c.actor.name }), 700);
      await obey({ type: "attack", actor: c.actor, target: foeToHit(enemies, lastOf(c.actor).foe) });
    }
    /** Pay for a skill. False when the hero can't (any more). */
    function payFor(c: any): boolean {
      if (c.forced) return true; // forced actions skip their costs (MZ Force Action, M3·C)
      const a = c.actor;
      const cost = skillMpCost(a, c.skill);
      const tcost = tpActive ? Number(c.skill.tpCost) || 0 : 0;
      if (a.mp < cost || tpOf(a) < tcost) return false;
      a.mp -= cost;
      if (tcost) a.tp = tpOf(a) - tcost;
      return true;
    }
    const cantPay = (c: any) => phrase("{name} is too worn out for {name2}.", { name: c.actor.name, name2: c.skill.name });
    /** Could this hero still do what they did last round? */
    function canRepeat(c: any): boolean {
      if (c.type === "item") return itemsLeft(c.item) > 0;
      if (c.type !== "skill") return true;
      const a = c.actor;
      return learnedSkills(a).includes(c.skill) && !skillBlocked(a, c.skill) && a.mp >= skillMpCost(a, c.skill) &&
        (!tpActive || tpOf(a) >= (Number(c.skill.tpCost) || 0));
    }
    // ---- one command's resolution, extracted VERBATIM from the Phase 1
    // round loop (outer continue/break became return) so turn, ATB, and CTB
    // modes share damage math, states, FX, and animations exactly ----
    async function resolveAction(c: any): Promise<void> {
      await carryOut(c);
      await foeTurns.lastActs();
      // Let what is still burning die down before the next one acts.
      await pause(Math.min(700, fx.remaining() * 0.7));
    }
    async function carryOut(c: any): Promise<void> {
      if (c.actor && c.actor.hp <= 0) return;
      if (c.enemy && !c.enemy.alive) return;
      const b = c.actor || c.enemy;
      // A state may take this turn away, also one that landed after the order was
      // given. (An event that forces a hero to act gets its way.)
      const held = c.actor && c.forced ? null : states.holdNow(b);
      if (c.type === "stunned" || (held && held.hold === "act")) {
        guards.delete(b);
        await say(stateLine(held && held.state, "held", nameOf(b)), 500);
        return;
      }
      if (held && !c.forced) return goWild(b, held);
      if (c.type === "wild") c = { ...c, type: "attack", target: c.actor ? foeToHit(enemies, null) : null }; // came round in time
      await obey(c);
    }
    /** A fighter who doesn't choose for themselves attacks somebody. */
    async function goWild(b: any, held: any): Promise<void> {
      guards.delete(b);
      const foes = isEnemy(b) ? livingP() : livingE();
      const friends = (isEnemy(b) ? livingE() : livingP()).filter((m: any) => m !== b);
      const on = wildTarget(held.hold, foes, friends, rndf);
      await say(stateLine(held.state, "held", nameOf(b)), 500);
      if (!on) return;
      if (friends.includes(on)) return strikeFriend(b, on);
      await obey(isEnemy(b) ? { type: "attack", enemy: b, target: on } : { type: "attack", actor: b, target: on });
    }
    /** A plain blow against somebody on the same side. */
    async function strikeFriend(by: any, on: any): Promise<void> {
      announce(by, null);
      if (physToHit(by, on) !== "hit") {
        floatText(battlerElement(on), phrase("MISS"), "state");
        sysSe("miss");
        await say(phrase("{nameOf}'s attack misses {nameOf2}!", { nameOf: nameOf(by), nameOf2: nameOf(on) }), 550);
        return;
      }
      const rate = elementRateVs(by, on, null) *
        (isEnemy(on) ? dmgRateVs(on, null) * guardFactorE(on) : actorIncomingRate(on, "physical", isGuardingB(on), "phys"));
      const dmg = scaleDamage(variance(bStat(by, "atk") * 2 - bStat(on, "def") * 1.2), rate);
      await showBlow(by, on, null, false);
      const took = isEnemy(on) ? await dealToEnemy(on, dmg, on.i) : hurtActor(on, dmg);
      await say(phrase("{nameOf} attacks — {takes}", { nameOf: nameOf(by), takes: takes(on, took) }), 550);
      await afterHpDamage(on, took, hitElements(by, null));
      if (!aliveB(on)) await say((isEnemy(on) ? phrase("{nameOf} is defeated!", { nameOf: nameOf(on) }) : phrase("{nameOf} falls!", { nameOf: nameOf(on) })), 450);
    }
    /** Do what was ordered. */
    async function obey(c: any): Promise<void> {
          if (c.actor) {
            // ---------- party side ----------
            const a = c.actor;
            if (c.type === "guard") {
              burst(actorElement(a), "status", {
                color: "#9ab8f0",
                count: 10,
                radius: 30,
              });
              floatText(actorElement(a), phrase("GUARD"), "state");
              await say(phrase("{name} guards.", { name: a.name }), 450);
              return;
            }
            if (c.type === "row") {
              a.row = rowOf(a) === "back" ? "front" : "back";
              placeFighters();
              refreshParty();
              await say(phrase(a.row === "back" ? "{name} moves to the back row." : "{name} moves to the front row.", { name: a.name }), 550);
              return;
            }
            if (c.type === "item") {
              // MP6·B (D-6-7): a remote-owned battler (`coopPid`) spends its
              // OWN client inventory. The host holds no such item, so skip the
              // host-bag precheck and DON'T decrement it (useItemOn's deductInv
              // = false); the owner's client decrements on the itemUsed event.
              // A solo/local actor keeps the exact classic path (remote false,
              // deductInv true, no event — no new draw, byte-identical).
              const remote = !!a.coopPid;
              if (!remote && invCount("item", c.item.id) <= 0)
                return attackInstead(c, phrase("There is no {name} left.", { name: c.item.name }));
              c.target = await helpAgain(a, c.target, !!c.item.revive);
              if (!c.target) return attackInstead(c, phrase("Nobody needs the {name}.", { name: c.item.name }));
              actorStep(a, "item");
              const revived = c.item.revive && c.target.hp <= 0;
              const used = useItemOn(c.item, c.target, !remote);
              if (!used) return;
              if (remote && coop)
                queueBattleEvent(defaultWorld, [a.coopPid], { ev: "itemUsed", id: c.item.id });
              fx.effect(revived ? "revive" : "heal", actorElement(c.target), revived ? {} : { scale: 0.85, color: "#8edfff" });
              burst(actorElement(c.target), revived ? "heal" : "item", {
                count: revived ? 18 : 13,
              });
              if (used.hp || used.mp)
                floatText(
                  actorElement(c.target),
                  used.hp ? "+" + used.hp : "+" + used.mp + " " + phrase("MP"),
                  "heal",
                );
              refreshParty();
              refreshStates(); // M3·B: items can add/cure states now
              await say(
                (revived ? phrase("{name} uses {name2} — {name3} is revived!", { name: a.name, name2: c.item.name, name3: c.target.name }) : phrase("{name} uses {name2} on {name3}!", { name: a.name, name2: c.item.name, name3: c.target.name })),
              );
              if (used.said) await say(used.said, 550);
              // M3·C: an escape item (MZ effect 41) — the party slips away.
              if (c.item.escapeBattle) escapePending = true;
              return;
            }
            // M3·C: an escape-effect skill (MZ effect 41), any scope — the
            // party slips away once the action resolves. Costs still apply.
            if (c.type === "skill" && c.skill && c.skill.escapeBattle) {
              if (!payFor(c)) return attackInstead(c, cantPay(c));
              actorStep(a, "item");
              burst(actorElement(a), "status", { color: "#cfd8e8", count: 14, radius: 40 });
              refreshParty();
              await say(phrase("{name} uses {name2}!", { name: a.name, name2: c.skill.name }), 600);
              escapePending = true;
              return;
            }
            if (c.type === "attack" && !c.plain) // the weapon may have other ideas
              return unleashes.attack(a, c.target, () => obey({ ...c, plain: true }));
            // Armor can strike back with its wearer's last breath.
            const standing = () => a.hp > 0 || !!c.unleashed;
            if (
              c.type === "attack" ||
              (c.type === "skill" && c.skill.scope === "enemy") ||
              (c.type === "skill" && c.skill.scope === "enemies")
            ) {
              let skill = c.type === "skill" ? c.skill : null;
              if (skill) {
                if (!payFor(c)) return attackInstead(c, cantPay(c));
              } else {
                // Attack Skill trait (M3·B, 35): the Attack command casts the
                // configured skill's damage/effects (never charging costs —
                // Attack always works).
                const rows: any[] = RA.traitsOf(effCarrier(a), "special", "attackSkill");
                if (rows.length) {
                  const s = RA.byId(proj.skills, Number(rows[rows.length - 1].value) || 0);
                  if (s && s.type !== "heal" && !ownSide(s))
                    skill = s;
                }
              }
              const everyone = !!skill && skill.scope === "enemies";
              const targets = everyone
                ? livingE()
                : [await aimAgain(a, c.target)].filter(Boolean);
              const anim = skill ? animById(skill.animationId) : attackAnim(a);
              const spell = !!skill && skill.type !== "phys";
              announce(a, skill);
              if (anim || !spell) actorStep(a, spell ? "spell" : "swing");
              /** Those the spell has reached; a further strike on them is shown anew. */
              const struck = new Set<any>();
              if (spell && !anim) {
                await showSpell(a, targets, skill);
                for (const t of targets) struck.add(t);
              }
              if (anim)
                await playBattleAnim(
                  anim,
                  actorElement(a),
                  targets.map((t: any) => sprs[t.i]),
                );
              let hits = Math.max(1, Math.floor(Number(skill && skill.hits) || 1));
              // Attack Times+ (M3·B, 34): extra basic-attack strikes.
              if (c.type === "attack")
                hits += Math.max(0, Math.floor(effSum(a, "special", "attackTimes") / 100));
              let blows = 0, total = 0; // a combo is counted as it goes
              for (let t of targets) {
                if (everyone) blows = total = 0;
                if (!standing()) break; // a counterattack or thorns got them
                // M3·C substitute: a healthy enemy with the trait shields a
                // dying one (deterministic; native troops carry no flag).
                const sub = substituteFor(t, livingE());
                if (sub) {
                  await say(phrase("{foeName} covers {foeName2}!", { foeName: foeName(sub), foeName2: foeName(t) }), 550);
                  if (struck.delete(t)) struck.add(sub);
                  t = sub;
                }
                // M3·B: a counterattack (physical) or magic reflection
                // preempts the whole hit — both rolls gated on the trait.
                if (!skill || skill.type === "phys") {
                  const cnt = effSum(t, "special", "counterAttack");
                  if (cnt > 0 && a.hp > 0 && rndf() < cnt / 100) {
                    await say(phrase("{foeName} counters {name}'s attack!", { foeName: foeName(t), name: a.name }), 600);
                    let cdmg = variance(bStat(t, "atk") * 2 - bStat(a, "def") * 1.2);
                    cdmg = scaleDamage(cdmg, actorIncomingRate(a, "physical", isGuardingB(a), "phys"));
                    cdmg = hurtActor(a, cdmg, { burst: false });
                    await say(takes(a, cdmg), 550);
                    await afterHpDamage(a, cdmg, hitElements(t, null));
                    if (a.hp <= 0) await say(phrase("{name} falls!", { name: a.name }), 500);
                    continue;
                  }
                } else if (skill.type !== "heal") {
                  const mrf = effSum(t, "special", "magicReflect");
                  if (mrf > 0 && a.hp > 0 && rndf() < mrf / 100) {
                    await say(phrase("{foeName} reflects {name}!", { foeName: foeName(t), name: skill.name }), 600);
                    const rdmg = math.reflectedBlow(a, skill);
                    const took = hurtActor(a, rdmg, { burst: false });
                    await say(takes(a, took), 550);
                    await afterHpDamage(a, took, hitElements(a, skill));
                    if (a.hp <= 0) await say(phrase("{name} falls!", { name: a.name }), 500);
                    continue;
                  }
                }
                let landed = false;
                let left = hits;
                while (left > 0 && foeStanding(t) && standing()) {
                  left--;
                  // M3·A: physical actions can miss/evade when hit/evade
                  // traits exist (Atlas-native: no traits → no roll → always
                  // hits, exactly as before).
                  if (
                    (!skill || skill.type === "phys") &&
                    physToHit(a, t) !== "hit"
                  ) {
                    floatText(sprs[t.i], phrase("MISS"), "state");
                    sysSe("miss");
                    await say(
                      (skill ? phrase("{name}'s {name2} misses {foeName}!", { name: a.name, name2: skill.name, foeName: foeName(t) }) : phrase("{name}'s attack misses {foeName}!", { name: a.name, foeName: foeName(t) })),
                      550,
                    );
                    continue;
                  }
                  // Magic evade (M3·B mev) — gated on the target's trait.
                  if (skill && skill.type !== "phys" && magicEvaded(t)) {
                    floatText(sprs[t.i], phrase("MISS"), "state");
                    sysSe("miss");
                    await say(phrase("{foeName} evades {name}!", { foeName: foeName(t), name: skill.name }), 550);
                    continue;
                  }
                  landed = true;
                  const blow = math.heroBlow(a, t, skill), critical = blow.critical;
                  let dmg = blow.dmg;
                  if (!anim && !struck.delete(t)) {
                    if (spell) await showSpell(a, [t], skill, true);
                    else await showBlow(a, t, skill, !!critical);
                  }
                  const dtype = skill && skill.dmgType;
                  if (dtype === "mp" || dtype === "mpDrain") {
                    // MP damage/drain (MZ types 2/6): lands on the enemy's MP
                    // pool, never KOs; a drain gives the dealt amount back.
                    const dealt = Math.min(enemyMp(t), dmg);
                    t.mp = enemyMp(t) - dealt;
                    flash(t.i);
                    burst(sprs[t.i], skillKind(skill));
                    floatText(sprs[t.i], "-" + dealt + " " + phrase("MP"), "damage");
                    if (dtype === "mpDrain") {
                      a.mp = clamp(a.mp + dealt, 0, bStat(a, "mmp"));
                      floatText(actorElement(a), "+" + dealt + " " + phrase("MP"), "heal");
                      refreshParty();
                    }
                    await say(
                      phrase("{act} — {foeName} loses {dealt} MP!", { act: uses(a.name, skill), foeName: foeName(t), dealt }),
                      550,
                    );
                    continue;
                  }
                  // Hit with what it feeds on, it heals instead.
                  if (await states.drinksIn(t, dmg, hitElements(a, skill))) {
                    landed = false;
                    continue;
                  }
                  // HP drain (MZ type 5): the attacker absorbs what was dealt
                  // (clamped to the HP the target actually had — MZ rule).
                  const had = t.hp;
                  dmg = await dealToEnemy(
                    t,
                    dmg,
                    t.i,
                    critical ? "crit" : skillKind(skill),
                    (took) => {
                      callOut(sprs[t.i], elementRateVs(a, t, skill), !!critical);
                      total += took;
                      if (++blows > 1) floatText(sprs[t.i], phrase("{blows} HITS  {total}", { blows, total }), "combo");
                    },
                  );
                  const drained = dtype === "hpDrain" ? Math.min(had, dmg) : 0;
                  await say((skill ? uses(a.name, skill) + " — " + takes(t, dmg) : phrase("{name} attacks — {takes}", { name: a.name, takes: takes(t, dmg) })), 550);
                  await afterHpDamage(t, dmg, hitElements(a, skill));
                  if (drained > 0 && a.hp > 0) {
                    a.hp = clamp(a.hp + drained, 0, bStat(a, "mhp"));
                    floatText(actorElement(a), "+" + drained, "heal");
                    refreshParty();
                    await say(phrase("{name} absorbs {drained} HP!", { name: a.name, drained }), 450);
                  }
                  if (!t.alive) await say(phrase("{foeName} is defeated!", { foeName: foeName(t) }), 450);
                  if (!skill || skill.type === "phys") await states.afterBlow(a, t, Math.min(had, dmg));
                }
                if (landed) {
                  await applySkillState(skill, t, a);
                  // On-attack states (M3·B, trait 32): basic attacks always
                  // roll them; skills only when flagged (MZ effect 21·0).
                  if (!skill || skill.attackStates) await applyAttackStates(a, t);
                  if (skill) await applySkillExtras(skill, t, a);
                }
                // Strikes left over once the enemy is down go to the next one.
                const next = !everyone && left > 0 && standing() && foeToHit(enemies, t);
                if (next && next !== t) {
                  hits = left;
                  targets.push(next);
                }
              }
              if (skill && skill.commonEventId) {
                await new Interp(null).callCommonEvent(Number(skill.commonEventId));
                refreshStates();
              }
            } else if (
              c.type === "skill" &&
              ownSide(c.skill)
            ) {
              if (c.skill.scope === "self") c.target = a;
              if (c.skill.scope === "ally") c.target = await helpAgain(a, c.target, !!c.skill.revive);
              const helpsNobody = c.skill.scope === "ally"
                ? !c.target
                : c.skill.revive && !party.some((m: any) => m.hp <= 0 && !m.coopGone);
              if (helpsNobody) return attackInstead(c, phrase("Nobody needs {name}.", { name: c.skill.name }));
              if (!payFor(c)) return attackInstead(c, cantPay(c));
              // Revive skills reach the fallen: a mass revive raises every
              // downed member; ordinary group heals still touch the living
              // only. Single-target already picked its ally in actorCommand.
              const targets =
                c.skill.scope === "allies"
                  ? c.skill.revive
                    ? party.filter((m: any) => m.hp <= 0 && !m.coopGone)
                    : livingP()
                  : [c.target];
              const healAnim = animById(c.skill.animationId);
              announce(a, c.skill);
              if (healAnim) actorStep(a, "heal");
              else await showSpell(a, targets, c.skill);
              if (healAnim)
                await playBattleAnim(
                  healAnim,
                  actorElement(a),
                  targets.map((t: any) => actorElement(t)),
                );
              for (const t of targets) {
                const wasFallen = t.hp <= 0;
                // Guard: an ordinary heal never revives, so skip any fallen
                // ally that slipped into the list (target-picking already
                // excludes them — only a revive skill reaches the fallen).
                if (wasFallen && !c.skill.revive) continue;
                let amount = math.healAmount(a, t, c.skill);
                if (c.skill.dmgType === "mp" && !wasFallen) {
                  // MP recover (MZ type 4): restores MP instead of HP.
                  t.mp = clamp(t.mp + amount, 0, bStat(t, "mmp"));
                  burst(actorElement(t), "heal", {
                    color: c.skill.color,
                    count: 14,
                  });
                  floatText(actorElement(t), "+" + amount + " " + phrase("MP"), "heal");
                  await say(
                    phrase("{act} — {name} recovers {amount} MP!", { act: uses(a.name, c.skill), name: t.name, amount }),
                    550,
                  );
                  await applySkillState(c.skill, t, a);
                  await applySkillExtras(c.skill, t, a);
                  continue;
                }
                // %-of-max recovery (MZ Recover-HP effect value1, M3·A).
                if (c.skill.powerPct)
                  amount += Math.floor(
                    (bStat(t, "mhp") * c.skill.powerPct) / 100,
                  );
                t.hp = clamp(t.hp + amount, 0, bStat(t, "mhp"));
                burst(actorElement(t), "heal", {
                  color: c.skill.color,
                  count: wasFallen ? 18 : 14,
                });
                // A spell that only helps (Levitate) has no number to show.
                if (amount) floatText(actorElement(t), "+" + amount, "heal");
                if (!amount) await say(phrase("{act} on {name}!", { act: uses(a.name, c.skill), name: t.name }), 550);
                else await say(
                  (wasFallen ? phrase("{act} — {name} is revived with {amount} HP!", { act: uses(a.name, c.skill), name: t.name, amount }) : phrase("{act} — {name} recovers {amount} HP!", { act: uses(a.name, c.skill), name: t.name, amount })),
                  550,
                );
                await applySkillState(c.skill, t, a);
                await applySkillExtras(c.skill, t, a);
              }
              refreshParty();
              if (c.skill.commonEventId) {
                await new Interp(null).callCommonEvent(Number(c.skill.commonEventId));
                refreshStates();
              }
            }
          } else {
            await foeTurns.obey(c); // ./enemy-turn.ts, shared with online battles
          }
    }
    // ---- ATB / CTB (Phase 5 Stage B): timed scheduling over the core ----
    function updateGauges(battlers: any[], aliveB2: any): void {
      if (battleSystem !== "atb") return;
      for (const b of battlers) {
        const host = b.enemy
          ? sprs[b.enemy.i]
          : partyArea.children[G.party.indexOf(b.actor)];
        if (!host) continue;
        let gauge = host.querySelector(":scope > .atbbar");
        if (!gauge) {
          gauge = el("div", "atbbar");
          gauge.appendChild(el("i", "atb-fill"));
          host.appendChild(gauge);
        }
        const fill = gauge.firstChild as any;
        const pct = aliveB2(b) ? Math.min(100, (b.gauge / ATB_FULL) * 100) : 0;
        fill.style.width = pct + "%";
        fill.classList.toggle("full", pct >= 100);
      }
    }
    let ctbStrip: any = null;
    function updateCtbOrder(battlers: any[], aliveB2: any): void {
      if (battleSystem !== "ctb") return;
      if (!ctbStrip) {
        ctbStrip = el("div", "ctb-order");
        topBar.insertBefore(ctbStrip, log);
        requestAnimationFrame(placeFighters); // once it has names in it, there is less room at the top
      }
      const alive = battlers.filter(aliveB2);
      const order = ctbForecast(
        alive.map((b: any) => ({ counter: b.counter, agi: b.agi() })),
        8,
      );
      ctbStrip.innerHTML = "";
      order.forEach((bi: number, n: number) => {
        const b = alive[bi];
        ctbStrip.appendChild(
          el(
            "span",
            (b.enemy ? (n === 0 ? "ctb-chip foe now" : "ctb-chip foe") : (n === 0 ? "ctb-chip now" : "ctb-chip")),
            esc(b.enemy ? foeName(b.enemy) : b.actor.name),
          ),
        );
      });
    }
    async function runTimedBattle(): Promise<any> {
      const battlers: any[] = [
        ...party.map((a: any) => ({ actor: a, agi: () => bStat(a, "agi") })),
        ...enemies.map((en: any) => ({ enemy: en, agi: () => bStat(en, "agi") })),
      ];
      for (const b of battlers) {
        b.gauge = rndf() * ATB_FULL * 0.35;
        b.counter = Math.round(ctbCost(b.agi()) * (0.5 + rndf() * 0.5));
      }
      // M3·C: a first strike / surprise in the timed modes is a deterministic
      // head start applied AFTER the usual seeding draws (same rndf stream):
      // the favored side opens near-ready, the other side starts cold.
      if (preemptive || surprise) {
        for (const b of battlers) {
          const favored = preemptive ? !b.enemy : !!b.enemy;
          if (favored) {
            b.gauge = ATB_FULL * 0.9 + b.gauge * 0.1;
            b.counter = Math.round(b.counter * 0.25);
          } else {
            b.gauge = 0;
            b.counter += ctbCost(b.agi());
          }
        }
      }
      // Hidden/escaped enemies sit out of the schedulers too (M3·C — the
      // flags never exist natively).
      const aliveB2 = (b: any) =>
        b.enemy
          ? b.enemy.alive && !b.enemy.hidden && !b.enemy.escaped
          : b.actor.hp > 0;
      lineUp = (en) => battlers.push({ enemy: en, agi: () => bStat(en, "agi"), gauge: 0, counter: ctbCost(bStat(en, "agi")) });
      let acts = 0;
      updateCtbOrder(battlers, aliveB2);
      while (true) {
        refreshParty();
        refreshEnemies();
        updateGauges(battlers, aliveB2);
        if (!livingP().length) return "lose";
        if (!livingE().length) return "win";
        // M3·C: escape effects / Abort Battle end the fight here.
        if (escapePending) {
          sysSe("escape");
          await say(phrase("The party slips away!"), 700);
          return "escape";
        }
        if (abortPending) return "escape";
        // pick the next battler to act
        let next: any = null;
        if (battleSystem === "atb") {
          while (!next) {
            for (const b of battlers) {
              if (!aliveB2(b)) continue;
              // ×8 per 30ms tick ≈ ¾s per refill at agi 30 — agility still
              // scales linearly, the battle just isn't glacial
              b.gauge += atbRate(b.agi()) * 8;
              if (b.gauge >= ATB_FULL && (!next || b.gauge > next.gauge)) next = b;
            }
            updateGauges(battlers, aliveB2);
            if (!next) await pause(30);
          }
          next.gauge = 0;
        } else {
          const alive = battlers.filter(aliveB2);
          const bi = ctbForecast(
            alive.map((b: any) => ({ counter: b.counter, agi: b.agi() })),
            1,
          )[0];
          next = alive[bi];
          const step = next.counter;
          for (const b of alive) b.counter -= step;
          next.counter = ctbCost(next.agi());
          updateCtbOrder(battlers, aliveB2);
        }
        // act (a guard lasts until the battler's next turn comes around)
        if (next.actor) {
          const a = next.actor;
          guards.delete(a);
          refreshParty();
          updateGauges(battlers, aliveB2); // refreshParty rebuilt the rows
          const heldA = heldOrder(a);
          if (heldA) await resolveAction(heldA);
          else if (effHas(a, "special", "autoBattle")) {
            // M3·C autoBattle: no menu — attack a random living enemy (one
            // gated draw for the pick).
            const pool = livingE();
            if (pool.length)
              await resolveAction({ type: "attack", actor: a, target: pool[rnd(pool.length)] });
          } else {
            const c: any = await actorCommand(a);
            c.actor = a;
            if (c.type === "escape") {
              if (await tryEscape()) return "escape";
            } else {
              if (c.type === "guard") guards.add(a);
              await resolveAction(c);
              // Action Times+ (M3·B): gated rolls for immediate extras.
              const rows: any[] = RA.traitsOf(effCarrier(a), "special", "actionTimes");
              let extra = rows.length
                ? extraActionRolls(rows.map((r: any) => Number(r.value) || 0), rndf)
                : 0;
              while (extra-- > 0 && a.hp > 0 && livingE().length && !states.heldBy(a)) {
                const c2: any = await actorCommand(a);
                c2.actor = a;
                if (c2.type === "escape") break; // extra actions can't flee
                if (c2.type === "guard") guards.add(a);
                await resolveAction(c2);
              }
            }
          }
        } else {
          const en = next.enemy;
          guards.delete(en);
          if (cannotAct(en)) await resolveAction(heldOrder(en));
          else {
            const act = enemyAction(en);
            await resolveAction(act);
            // Attack Times+ (34): extra basic-attack strikes (M3·B).
            if (act.type === "attack") {
              let strikes = Math.floor(effSum(en, "special", "attackTimes") / 100);
              while (strikes-- > 0 && en.alive && livingP().length)
                await resolveAction({ type: "attack", enemy: en });
            }
            // Action Times+ (61): gated rolls for immediate extra actions.
            const rows: any[] = RA.traitsOf(effCarrier(en), "special", "actionTimes");
            let extra = rows.length
              ? extraActionRolls(rows.map((r: any) => Number(r.value) || 0), rndf)
              : 0;
            while (extra-- > 0 && en.alive && livingP().length && !cannotAct(en))
              await resolveAction(enemyAction(en));
          }
        }
        await checkTroopPages();
        // a "turn" = one act per living battler; states tick at the boundary
        acts++;
        if (acts >= Math.max(1, livingP().length + livingE().length)) {
          acts = 0;
          turnNumber++;
          if (livingE().length && livingP().length) await tickStates();
          await checkTroopPages(true); // M3·C: `turnEnd` pages fire here
        }
      }
    }

    let result = null;
    // M3·B: TP opens at 0–24 per battler (MZ initTp) — draws only when the
    // project actually uses TP; preserve-TP battlers keep what they carried.
    if (tpActive) {
      for (const a of party) if (!effHas(a, "special", "preserveTp")) a.tp = rnd(25);
      for (const en of enemies) if (!effHas(en, "special", "preserveTp")) en.tp = rnd(25);
    }
    // M3·B: the Change Enemy TP command (342) reaches the live troop here.
    fns.battleAddEnemyTp = (index: number, delta: number) => {
      const list = index < 0 ? enemies : [enemies[index]].filter(Boolean);
      for (const en of list) en.tp = clamp(tpOf(en) + delta, 0, MAX_TP);
    };
    // M3·C: the in-troop commands (RM 331–340) reach the live battle here;
    // the interpreter no-ops while the bridge is absent (outside battle).
    // Troop pages run inside the battle loop, so every op lands mid-fight.
    const opsList = (index: number) =>
      index < 0
        ? enemies.filter((e: any) => !e.escaped)
        : [enemies[index]].filter(Boolean);
    fns.battleEnemyOps = {
      async hp(index: number, delta: number, allowKo: boolean) {
        for (const en of opsList(index)) {
          if (!en.alive) continue;
          if (delta < 0) {
            // Without Allow-Knockout the value stops at 1 HP (RM).
            let dmg = -delta;
            if (!allowKo) dmg = Math.min(dmg, Math.max(0, en.hp - 1));
            if (dmg > 0) await dealToEnemy(en, dmg, en.i);
            await states.tell(en);
          } else if (delta > 0) {
            en.hp = Math.min(bStat(en, "mhp"), en.hp + delta);
            floatText(sprs[en.i], "+" + delta, "heal");
          }
        }
        refreshEnemies();
      },
      mp(index: number, delta: number) {
        for (const en of opsList(index)) {
          if (!en.alive) continue;
          en.mp = clamp(enemyMp(en) + delta, 0, bStat(en, "mmp"));
        }
      },
      async state(index: number, op: string, stateId: number) {
        for (const en of opsList(index)) {
          if (!en.alive) continue;
          if (op === "remove") await removeStateFrom(en, stateId);
          else await addStateTo(en, stateId);
        }
      },
      async recoverAll(index: number) {
        for (const en of opsList(index)) {
          en.alive = true; // MZ Recover All revives event-KO'd enemies
          en.hp = bStat(en, "mhp");
          en.mp = bStat(en, "mmp");
          en.states = [];
          delete en.buffs;
          burst(sprs[en.i], "heal", { count: 12 });
        }
        refreshStates();
        refreshEnemies();
      },
      async appear(index: number) {
        for (const en of opsList(index)) {
          if (!en.hidden) continue;
          en.hidden = false;
          refreshEnemies();
          burst(sprs[en.i], "status", { color: "#e8d078", count: 14, radius: 40 });
          await say(phrase("{foeName} appears!", { foeName: foeName(en) }), 650);
        }
      },
      async transform(index: number, enemyId: number) {
        const d = RA.byId(proj.enemies, Number(enemyId) || 0);
        if (!d) return;
        for (const en of opsList(index)) {
          if (!en.alive) continue;
          const oldName = foeName(en);
          en.d = d;
          delete en.letter;
          letterTwins(enemies);
          en.hp = Math.min(en.hp, bStat(en, "mhp"));
          if (en.mp != null) en.mp = Math.min(en.mp, bStat(en, "mmp"));
          en.peak = bStat(en, "mhp"); // the new shape brings its own limit
          // Redraw the battler art + name in place (states/buffs stay — MZ).
          const wrap = sprs[en.i];
          dressEnemy(wrap, d);
          placeFighters();
          refreshNames();
          foeTurns.wear(en);
          await say(phrase("{oldName} transforms into {foeName}!", { oldName, foeName: foeName(en) }), 700);
        }
        refreshEnemies();
        refreshStates();
      },
      async showAnim(index: number, animationId: number) {
        const anim = animById(animationId);
        if (!anim) return;
        const targets = (index < 0 ? livingE() : opsList(index).filter((e: any) => e.alive && !e.hidden))
          .map((e: any) => sprs[e.i]);
        if (targets.length) await playBattleAnim(anim, targets[0], targets);
      },
      async forceAction(side: string, index: number, skillId: number, target: number) {
        const skillRec = RA.byId(proj.skills, Number(skillId) || 0);
        if (side === "enemy") {
          const en = enemies[index];
          if (!en || !en.alive || en.hidden || en.escaped) return;
          await resolveAction({
            type: skillRec ? "skill" : "attack",
            skill: skillRec || null,
            enemy: en,
            forced: true,
          });
        } else {
          const a =
            Number(index) === 0
              ? livingP()[0]
              : party.find((m: any) => m.actorId === Number(index));
          if (!a || a.hp <= 0) return;
          const c: any = { actor: a, forced: true };
          if (skillRec && ownSide(skillRec)) {
            c.type = "skill";
            c.skill = skillRec;
            c.target = a;
          } else {
            const pool = livingE();
            if (!pool.length) return;
            c.target =
              target >= 0
                ? pool.find((e: any) => e.i === target) || pool[0]
                : target === -1
                  ? pool[rnd(pool.length)]
                  : pool[0];
            c.type = skillRec ? "skill" : "attack";
            // A scope-less skill still needs the enemy-target branch to fire.
            if (skillRec) c.skill = skillRec.scope ? skillRec : { ...skillRec, scope: "enemy" };
          }
          await resolveAction(c);
        }
        refreshParty();
        refreshStates();
        refreshEnemies();
      },
      abort() {
        abortPending = true;
      },
    };
    try {
      win.style.setProperty("--hp-color", hpBarColor());
      foeTurns.begin(party);
      enemies.forEach(foeFull); // what they came with is what their bars are measured by
      refreshBars(); // a boss's bar comes first: its states are shown beside it
      refreshStates(); // fills the party strip, so the ground's edge is known
      placeFighters();
      window.addEventListener(STAGE_RESIZED, placeFighters);
      log.textContent = openingLine(enemies);
      await crossing.enter(win);
      await say(openingLine(enemies), 700);
      // M3·C: first-strike / surprise announcements (mzBattleFlow only).
      if (preemptive) await say(phrase("You caught them off guard!"), 700);
      else if (surprise) await say(phrase("You were caught off guard!"), 700);
      await checkTroopPages();
      if (battleSystem !== "turn") {
        result = await runTimedBattle();
      } else battleLoop: while (true) {
        guards = new Set(); // last round's guard is over
        refreshParty();
        refreshEnemies();
        // M3·C: Abort Battle from the opening troop-page check.
        if (abortPending) {
          result = "escape";
          break;
        }
        // ---- collect party commands ----
        // M3·C: a surprise round gives the party no commands on turn 1
        // (mzBattleFlow random encounters only — never Atlas-native flow).
        // MP6·A: co-op battlers (`coopPid`) answer through battleCmd
        // directives AFTER this loop; the authority's own battlers keep the
        // exact solo UI path (battleCmd is only ever sent to remotes).
        const cmds: any[] = [];
        let coopTurnLost = false;
        // Remote-owned battlers (`coopPid`) are collected below.
        const team = surprise && turnNumber === 1 ? [] : livingP().filter((a: any) => !a.coopPid);
        // One entry per hero, filled in as we get to them. Cancel steps back to
        // the hero before, whose entry (and dice) are kept.
        const turns: { asks: boolean; times: number; orders: any[] }[] = [];
        let sameAgain = false; // everyone does what they did last round
        for (let at = 0; at < team.length; ) {
          const a = team[at];
          let turn = turns[at];
          if (!turn) {
            refreshParty();
            turn = turns[at] = { asks: false, times: 1, orders: [] };
            const held = heldOrder(a);
            if (held) turn.orders.push(held);
            else {
              // Action Times+ (M3·B, trait 61): each row's percent is a gated
              // roll for one extra command this round (zero rows ⇒ zero draws).
              const atRows: any[] = RA.traitsOf(effCarrier(a), "special", "actionTimes");
              if (atRows.length)
                turn.times += extraActionRolls(atRows.map((r: any) => Number(r.value) || 0), rndf);
              // M3·C autoBattle (trait 62.0): the actor fights on its own — no
              // menu; one gated draw per command for the target pick.
              if (effHas(a, "special", "autoBattle")) {
                for (let n = 0; n < turn.times; n++) {
                  const pool = livingE();
                  if (!pool.length) break;
                  turn.orders.push({ type: "attack", actor: a, target: pool[rnd(pool.length)] });
                }
              } else turn.asks = true;
            }
          }
          if (!turn.asks || turn.orders.length >= turn.times) {
            at++;
            continue;
          }
          // Whose order would Cancel take back? This hero's own, with several
          // actions a round, else that of the last one who was asked.
          let back = at;
          if (!turn.orders.length) {
            back--;
            while (back >= 0 && !turns[back].asks) back--;
          }
          ordered = turns.flatMap((t) => t.orders);
          const before = lastOf(a).orders;
          if (sameAgain) {
            const o = sameOrder(before && before[turn.orders.length], enemies, (revive) =>
              revive ? party.filter((m: any) => m.hp <= 0 && !m.coopGone) : livingP(), hpShare, canRepeat);
            turn.orders.push({ ...o, actor: a });
            continue;
          }
          const c: any = await actorCommand(a, back >= 0 ? team[back].name : "",
            back < 0 && team.some((m: any) => lastOf(m).orders));
          if (c === "again") {
            sameAgain = true;
            continue;
          }
          if (!c) {
            turns[back].orders.pop();
            lastOf(team[back]).undone = true;
            at = back;
            continue;
          }
          c.actor = a;
          if (c.type === "escape") {
            if (await tryEscape()) {
              result = "escape";
              break battleLoop;
            }
            turns.length = 0;
            coopTurnLost = true; // a failed party escape voids the round
            break; // enemies still act
          }
          turn.orders.push(c);
        }
        ordered = [];
        turns.forEach((t, i) => { if (t.asks) lastOf(team[i]).orders = t.orders; });
        cmds.push(...turns.flatMap((t) => t.orders));
        // MP6·A: the co-op participants' command round (one battleCmd
        // directive each, raced against the AFK deadline). Never reached in
        // solo (`coop` null) — zero draws, zero directives, zero deviation.
        if (coop && !coopTurnLost && !(surprise && turnNumber === 1)) {
          const wantEscape = await collectCoopRound(cmds);
          if (wantEscape) {
            if (await tryEscape()) {
              result = "escape";
              break battleLoop;
            }
            cmds.length = 0; // a failed party escape voids the round for all
          }
        }
        guards = new Set(
          cmds.filter((c: any) => c.type === "guard").map((c: any) => c.actor),
        );
        refreshParty(); // shows who is guarding
        // ---- enemy commands ----
        // M3·C: a preemptive round — the enemies are caught off guard and
        // give no commands on turn 1.
        for (const en of preemptive && turnNumber === 1 ? [] : livingE()) {
          const act = enemyAction(en);
          if (act.type === "guard") guards.add(en);
          cmds.push(act);
          // Attack Times+ (34) on a basic attack: extra strikes, pushed as
          // extra attack commands (the target re-rolls per strike, M3·B).
          if (act.type === "attack") {
            const strikes = Math.floor(effSum(en, "special", "attackTimes") / 100);
            for (let n = 0; n < strikes; n++) cmds.push({ type: "attack", enemy: en });
          }
          // Action Times+ for enemies (M3·B, gated rolls).
          const rows: any[] = RA.traitsOf(effCarrier(en), "special", "actionTimes");
          const extra = rows.length
            ? extraActionRolls(rows.map((r: any) => Number(r.value) || 0), rndf)
            : 0;
          for (let n = 0; n < extra; n++) cmds.push(enemyAction(en));
        }
        // ---- sort by agility (buffed since M3·B; basic attacks add the
        // Attack Speed trait — both read 0/base natively) ----
        cmds.sort((x: any, y: any) => {
          const sp = (cmd: any) => {
            const b = cmd.actor || cmd.enemy;
            let v = bStat(b, "agi");
            if (cmd.type === "attack") v += effSum(b, "special", "attackSpeed");
            return v;
          };
          return (
            sp(y) * (0.8 + rndf() * 0.4) -
            sp(x) * (0.8 + rndf() * 0.4)
          );
        });

        for (const c of cmds) {
          await resolveAction(c);
          await checkTroopPages();
          // M3·C: an escape effect or Abort Battle ends the fight here.
          if (escapePending) {
            sysSe("escape");
            await say(phrase("The party slips away!"), 700);
            result = "escape";
            break battleLoop;
          }
          if (abortPending) {
            result = "escape"; // MZ endBattle(1) — the If-Escape branch runs
            break battleLoop;
          }
          if (!livingE().length || !livingP().length) break;
        }
        if (livingE().length && livingP().length) await tickStates();
        turnNumber++;
        // The between-turns boundary check — the only spot `turnEnd` troop
        // pages can fire (M3·C); native pages see the same call as before.
        await checkTroopPages(true);
        if (abortPending) {
          result = "escape";
          break;
        }
        if (!livingP().length) {
          result = "lose";
          break;
        }
        if (!livingE().length) {
          result = "win";
          break;
        }
      }

      if (result === "win") {
        // M3·C: rewards come from DEFEATED enemies only (MZ dead-members
        // rule) — identical totals natively, where a win means everyone
        // died; hidden never-appeared and escaped enemies pay nothing.
        const defeated = enemies.filter((e: any) => !e.alive && !e.called);
        const exp = defeated.reduce((s: any, e: any) => s + (e.d.exp || 0), 0);
        // Gold Double party ability (trait 64, M3·C) — ×1 natively.
        const gold =
          defeated.reduce((s: any, e: any) => s + (e.d.gold || 0), 0) *
          (partyAbility("goldDouble") ? 2 : 1);
        // Per-enemy wallet payouts (multi-currency wallet): one total per
        // currency across the defeated. Gold Double never scales these —
        // it doubles only the classic gold field above. Empty = the exact
        // pre-wallet victory line and payout.
        const currencyRewards = currencyRewardTotals(defeated.map((e: any) => e.d));
        Music.stop();
        // Victory jingle (M4·B): the 133-command override wins over the
        // imported System ME; "" silences it; none configured = the classic
        // sting, exactly as before.
        won = true;
        poses.settle();
        const victoryJingle = jingleKey("victory");
        if (victoryJingle) void playMe(victoryJingle);
        else if (victoryJingle == null) sysSe("victory");
        const lines: any[] = [];
        // The victory screen shows all of this itself; without it, it is told
        // line by line. The rewards and every roll are the same either way.
        const screen = proj.system.victoryScreen !== false;
        const tell: (text: any, ms?: any, html?: string) => Promise<void> = screen ? note : say;
        const report: VictoryReport = {
          heroes: G.party.map(heroBefore),
          money: [...new Set([1, ...currencyRewards.map((r) => r.currencyId)])]
            .map((id) => ({ id, name: currencyName(id), from: currencyBalance(id), to: 0 })),
          items: [],
        };
        const found: { kind: string; id: number }[] = [];
        await tell(
          phrase("Victory!  +{exp} EXP, +{gold} {currency}{list}", { exp, gold, currency: proj.system.currency, list: currencyRewards
              .map((r: any) => ", +" + r.amount + " " + currencyName(r.currencyId))
              .join("") }),
          900,
        );
        G.gold = clamp(G.gold + gold, 0, 9999999);
        for (const r of currencyRewards) addCurrency(r.currencyId, r.amount);
        // M3·B: the EXP Rate trait (exr) scales each member's share (×1 natively).
        for (const a of livingP())
          gainExp(a, Math.floor(exp * effRate(a, "special", "expRate", 1)), (m: any) =>
            lines.push(m),
            screen,
          );
        refreshParty();
        for (const m of lines) await tell(m, 800);
        // M3·C: victory drops (MZ makeDropItems) — one gated rndf draw per
        // authored drop row; enemies without rows roll nothing.
        const dropRate = partyAbility("dropDouble") ? 2 : 1;
        for (const e of defeated) {
          for (const loot of rollDrops(e.d.drops, dropRate, rndf)) {
            if (!RA.byId(dbFor(loot.kind), loot.id)) continue;
            const [id] = giveInv(loot.kind as any, loot.id, 1, loot.parts); // maybe a special one
            const rec = RA.byId(dbFor(loot.kind), id);
            found.push({ kind: loot.kind, id });
            await tell(phrase("Found {name}!", { name: rec.name }), 700, phrase("Found {iconHtml}{name}!", { iconHtml: Assets.iconHtml(rec.icon, "msg-icon"), name: esc(rec.name) }));
          }
        }
        // MP6·A (A-8): the co-op participants' reward draws — AFTER the
        // authority's classic sequence just above (which stayed
        // byte-identical), in participant join order. Presence-gated: solo
        // never reaches this line.
        if (coop)
          coopVictoryRewards(coop, defeated, exp, gold, currencyRewards, dropRate, rndf);
        if (screen) {
          for (const m of report.money) m.to = currencyBalance(m.id);
          report.money = report.money.filter((m) => m.to > m.from);
          report.items = tally(found).map((l) => ({
            rec: RA.byId(dbFor(l.kind), l.id), count: l.count, have: invCount(l.kind, l.id),
          }));
          log.textContent = phrase("Victory!");
          await pause(450); // the last blow lands first
          win.classList.add("over");
          await victoryScreen(report, coop ? 2500 : 0);
        }
      } else if (result === "lose") {
        noteBattleFailure(troopId, troop.enemies.map((id: any) => Number(id) || 0));
        // Defeat jingle (M4·B): imported/overridden ME only — there was never
        // a native defeat sting here, so none configured plays nothing.
        const defeatJingle = jingleKey("defeat");
        if (defeatJingle) { Music.stop(); void playMe(defeatJingle); }
        await say(phrase("The party has fallen..."), 1100);
        // MP6·A (A-7): co-op defeat never ends a friend's world — every
        // participant's battlers get back up with 1 HP, and the game-over
        // flow is suppressed at the callsites via Battle.lastShared. Solo
        // defeat is untouched (the classic flow below).
        if (coop) for (const b of party) if (b.hp <= 0 && !b.coopGone) b.hp = 1;
      }
      // A defeat that ends the game has no map to go back to.
      if (result !== "lose" || coop || !(opts && opts.fatal)) {
        win.classList.add("over");
        await crossing.leave();
      }
    } finally {
      delete fns.battleAddEnemyTp;
      delete fns.battleEnemyOps;
      // MP6·A: capture the co-op end frames (rewards + final battler state)
      // and release the shared battle (blocking, active slot) BEFORE the
      // scene tears down. No-op in solo.
      if (coop) finishCoopBattle(coop, (result || "win") as "win" | "lose" | "escape");
      // shed battle-only states (poison etc. configured to clear after battle)
      for (const a of G.party) {
        // M3·B: buffs are battle-scoped (MZ removes all buffs at battle end).
        states.afterBattle(a);
        clampVitalsB(a);
      }
      window.removeEventListener(STAGE_RESIZED, placeFighters);
      win.remove();
      ctx.scene = prevScene;
      crossing.done();
      if (result !== "lose") {
        // The map's song picks up where the battle cut in, instead of its opening
        // bars after every fight. (Same song all along: nothing to pick up.)
        const back = prevMusic || (ctx.map && ctx.map.music) || "none";
        const resume = back === prevMusic && back !== Music.current && prevMusicAt;
        Music.play(back, undefined, resume ? { seek: resume } : undefined);
      }
    }
    return result || "win";
  },
};

// The plugin runtime's atlas.startBattle and the map scene's random
// encounters reach the battle scene through fns.
fns.Battle = Battle;
