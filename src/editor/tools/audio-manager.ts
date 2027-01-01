/* RPGAtlas — src/editor/tools/audio-manager.ts
   The Audio Manager: listen to every built-in song, jingle, sound effect and background
   sound, and to the project's own audio, before choosing one.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { Assets, Music, Sfx } from "../editor-state";
import { h } from "../dom";
import { modal } from "../modals";
import { subTabs } from "../database/shared";
import { libraryMetas } from "../../shared/asset-library";
import { setAmbience } from "../../shared/audio-deck";

export function openAudioManager() {
  let song = ""; // one song at a time…
  let win: any = null;
  const around = new Set<string>(); // …but background sounds layer up, as they do on a map
  let toggles: { b: any; lit: () => boolean }[] = [];
  const relight = () => toggles.forEach((x) => {
    x.b.classList.toggle("playing", x.lit());
    x.b.setAttribute("aria-pressed", String(x.lit()));
  });
  const hearAround = () => void setAmbience([...around].map((key) => ({ key, vol: 0.8 })));
  const stopAll = () => {
    Music.stop();
    if (Sfx.stopSe) Sfx.stopSe();
    song = "";
    around.clear();
    hearAround();
    relight();
  };
  const toggle = (label: string, lit: () => boolean, press: () => void) => {
    const b = h("button", { type: "button", onclick() { press(); relight(); } }, label);
    toggles.push({ b, lit });
    return b;
  };
  const songButton = (key: string, label: string) => toggle("♪ " + label, () => song === key, () => {
    if (song === key) { Music.stop(); song = ""; } else { Music.play(key); song = key; }
  });
  const aroundButton = (key: string, label: string) => toggle("〰 " + label, () => around.has(key), () => {
    if (!around.delete(key)) around.add(key);
    hearAround();
  });
  const shotButton = (key: string, label: string) =>
    h("button", { type: "button", onclick() { Sfx.play(key); } }, "▶ " + label);
  const grid = (...kids: any[]) => h("div", { class: "audio-grid" }, ...kids);
  const head = (text: string) => h("div", { class: "subhead" }, text);
  const note = (text: string) => h("div", { class: "dim" }, text);
  /** Each tab is rebuilt when it is opened, so the buttons to light up change with it. */
  const page = (build: () => any[]) => () => {
    toggles = [];
    if (win) win.body.scrollTop = 0; // a new tab starts at its top
    const box = h("div", null, ...build());
    relight();
    return box;
  };

  const own = libraryMetas().filter((m) => m.type === "audio");
  const ownButton = (m: any) => {
    const kind = m.kind || "se";
    const label = Assets.assetLabel(m.key) + " (" + kind.toUpperCase() + ")";
    return kind === "bgm" ? songButton(m.key, label) : kind === "bgs" ? aroundButton(m.key, label) : shotButton(m.key, label);
  };

  win = modal({
    title: "Audio Manager",
    wide: true,
    class: "roomy audio-modal",
    content: subTabs("audiomanager", [
      { label: t("Music"), build: page(() => [
        note(t("Click to play, click again to stop. Pick a map's song in Map Properties, and the title and battle songs in Database ▸ System ▸ Audio.")),
        head(t("Soundtrack")), grid(...Sfx.RECORDINGS.map((s: any) => songButton(s.key, s.label))),
        head(t("Songs")), grid(...Sfx.THEME_LIST.map((s: any) => songButton(s.key, s.label))),
        head(t("Jingles")), grid(...Sfx.JINGLES.map((s: any) => shotButton(s.key, s.label))),
      ]) },
      { label: t("Sound effects"), build: page(() => {
        const groups = new Map<string, any[]>();
        for (const s of Sfx.SOUNDS) groups.set(s.group, (groups.get(s.group) || []).concat(shotButton(s.key, s.label)));
        return [note(t("Play these with the Play Sound event command, a battle animation, or as system sounds.")),
          ...[...groups].flatMap(([name, buttons]) => [head(name), grid(...buttons)])];
      }) },
      { label: t("Background sounds"), build: page(() => [
        note(t("These loop under the music. Turn on several to hear them together, then add them to a map in Map Properties.")),
        grid(...Sfx.AMBIENCE.map((s: any) => aroundButton(s.key, s.label))),
      ]) },
      { label: t("Your own audio"), build: page(() => [
        note(own.length ? t("Audio you added to this project.") : t("Nothing here yet. Choose Tools ▸ Open import-assets Folder… and paste OGG, MP3 or WAV files into music, ambience or sounds.")),
        grid(...own.map(ownButton)),
      ]) },
    ]),
    // Down here so it is in reach however far the list is scrolled.
    footer: h("div", { class: "modal-btns audio-foot" },
      h("button", { type: "button", onclick: stopAll }, t("■ Stop everything")),
      note(t("The soundtrack, songs and sounds that come with RPGAtlas are free to use in any game you make or sell.")),
      h("button", { type: "button", onclick: () => win.close() }, t("Close"))),
    onClose: stopAll,
  });
}
