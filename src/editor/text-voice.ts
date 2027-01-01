/* RPGAtlas — src/editor/text-voice.ts
   Choosing the sound letters make: for the whole game (Database ▸ System ▸ Audio) and for
   one message (Show Text). What it means is in shared/text-sound.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "./i18n";
import { Sfx, editorState as S } from "./editor-state";
import { SE_OPTS, field, h, hint, rangeIn, row, sel } from "./dom";
import { touch } from "./persistence";
import { VOICE_OFF, gameVoice, sampleVoice, voiceOf, type TextVoice } from "../shared/text-sound";

const listen = (voice: () => TextVoice | null): any =>
  h("button", { type: "button", class: "mini voice-listen", title: t("Listen"), onclick(e: any) {
    e.preventDefault();
    sampleVoice(voice(), (se, vol, rate) => Sfx.playAt(se, 0, vol, rate), (run, ms) => setTimeout(run, ms));
  } }, t("▶ Listen"));
/** The voices first: they are what most people look for. */
function sounds(...first: { v: string; l: string }[]): any {
  const all: any[] = SE_OPTS(), talks = (o: any): boolean => /^talk(_|$)/.test(String(o.v));
  return Object.assign([...first, ...all.filter(talks), ...all.filter((o) => !talks(o))], { stringValues: true });
}

/** Database: the game's own text sound. A game that wants none keeps no trace of it. */
export function gameVoiceFields(system: any): any {
  const w = gameVoice(system);
  const keep = (): void => {
    if (w.se) system.textSound = { ...w }; else delete system.textSound;
    touch();
  };
  const box = h("div");
  const redraw = (): void => {
    box.replaceChildren(row(
      field("Sound", sel(w, "se", sounds({ v: "", l: t("(none: text is silent)") }), () => { keep(); redraw(); })),
      ...(w.se ? [field("Pitch", rangeIn(w, "pitch", 50, 200, "%")), field("Variance", rangeIn(w, "vary", 0, 50, "%")), field("Loudness", rangeIn(w, "vol", 10, 100, "%")), listen(() => voiceOf({ textSound: w }, {}))] : [])),
    hint(w.se
      ? "Heard while the letters of a message appear. Variance lets the pitch wander a little, so that it sounds like talking. Each Show Text can have its own pitch, variance and sound, or be silent, and players can turn text sounds off in Options."
      : "Choose a sound, and it is heard while the letters of a message appear. Players can turn it off in Options."));
  };
  redraw();
  box.addEventListener("input", keep);
  box.addEventListener("change", keep);
  return box;
}

/** Show Text: like the game, or something of its own. Writes into `w`, where null = the game's. */
export function messageVoiceFields(w: { voice: string; voicePitch: number | null; voiceVary: number | null }): any {
  const box = h("div", { class: "showtext-voice" });
  const redraw = (): void => {
    const game = gameVoice(S.proj.system), own = w.voicePitch != null || w.voiceVary != null;
    const quiet = w.voice === VOICE_OFF || (!w.voice && !game.se);
    // The sliders start where the game's own sound is, and count only once they are moved.
    const slide = { get pitch() { return w.voicePitch ?? game.pitch; }, set pitch(n: number) { w.voicePitch = n; back.hidden = false; }, get vary() { return w.voiceVary ?? game.vary; }, set vary(n: number) { w.voiceVary = n; back.hidden = false; } };
    const back = h("button", { type: "button", class: "mini", title: t("Use the pitch and variance chosen in the Database"), onclick(e: any) { e.preventDefault(); w.voicePitch = w.voiceVary = null; redraw(); } }, t("Like the game"));
    back.hidden = !own;
    const same = game.se ? t("Like the game") : t("Like the game (none)");
    box.replaceChildren(row(
      field("Text sound", sel(w, "voice", sounds({ v: "", l: same }, { v: VOICE_OFF, l: t("Silent") }), redraw)),
      ...(quiet ? [] : [field("Pitch", rangeIn(slide, "pitch", 50, 200, "%")), field("Variance", rangeIn(slide, "vary", 0, 50, "%")), listen(() => voiceOf(S.proj.system, w as any)), back])),
    ...(!w.voice && !game.se ? [hint("Your game has no text sound yet. Choose one here for this message, or for every message in Database ▸ System ▸ Audio.")] : []));
  };
  redraw();
  return box;
}
