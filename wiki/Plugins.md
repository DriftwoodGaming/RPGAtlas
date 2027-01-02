# Plugins

Plugins are small pieces of **plain JavaScript** stored *inside your project* that run when the game
boots. They're how you extend the engine beyond what the event commands offer — custom message
effects, weather, screen transitions, new event commands, mini-systems.

**You don't need plugins to make a great game.** Skip this page if you're starting out. But if you're
curious or comfortable with a little code, they're powerful and self-contained.

> Plugins run real JavaScript with access to the engine. Only enable plugins you understand or trust,
> just as you would any code.

---

## Start with the example

Every project has one plugin in **Tools ▸ Plugin Manager**: **Example: Fireflies**. It is switched
off. Tick it, playtest, and small lights drift over your maps. Then read its code: every step is
explained, and the settings at the top are there to be changed. If you deleted it, **+ Built-in…** brings
it back.

To make your own plugin, click **+ New**, or copy the example's code into a new one and change it.

---

## Already part of the engine

These need no plugin. Events can use them, and so can your plugins and **Script** commands:

| What | In a script |
|---|---|
| Colors, icons and tags in messages, see [Text Codes](Message-Text-Codes) | the codes themselves |
| Screen effect when the player changes maps: fade, iris, curtain or slide | `Atlas.transition = 'iris'` |
| Weather: none, rain, storm, snow or fog, with a power from 1 to 9. Each map can also start one: **Map Properties ▸ Weather on arrival** | `Atlas.weather('rain', 6)` |
| Helpers for plugins | `Atlas.util.tween`, `lerp`, `clamp`, `randInt`, `easeInOut`, `rgba`, `color` |

They were four plugins before (Atlas_Core, Atlas_TextCodes, Atlas_Transitions and Atlas_Weather). When you
open an older project, RPGAtlas takes those plugins out and the game plays as it did:

- What was switched off stays off. The Plugin Manager shows it under the list, with a **Turn on** button.
- If you changed the code of one of them, your copy stays in the list with the badge **your version** and runs
  in place of the engine's own. Untick it to use the engine's.

---

## How plugins run

Plugins run **in order at game boot**. Each plugin receives the `atlas` engine bridge (and a `game`
script API). You register **hooks** — functions the engine calls at the right moments — rather than
taking over the loop yourself.

---

## Plugins converted from RPG Maker

Importing an RPG Maker game converts each of its add-ons into an Atlas plugin with a
**from RPG Maker** badge. These are honest *shells*: they keep the add-on's name, the **original
author's credit**, every setting from the RPG Maker project, and (size permitting) the original
source as inert reference text. When they run, they only publish that bundle at
`atlas.rm.plugins["AddOnName"]` — RPG Maker code itself never executes. If you want the add-on's
behavior back, everything needed to rebuild it with the Atlas API is inside the shell; please keep
the original author's credit when you do.

---

## The `atlas` bridge (API surface)

The bridge gives you the engine's state and the hooks to react to it:

**State & systems**
- `atlas.project`, `atlas.map`, `atlas.player`, `atlas.scene`
- `atlas.Assets`, `atlas.Sfx`, `atlas.Music`
- `atlas.SCREEN_W`, `atlas.SCREEN_H`, `atlas.TILE`
- `atlas.fader`, `atlas.stage`

**Hooks**
| Hook | Called when… |
|---|---|
| `atlas.onMapLoad(fn)` | A map finishes loading — `fn(map)` |
| `atlas.onUpdate(fn)` | Every frame, for logic |
| `atlas.onRender(fn)` | Every frame, for drawing — `fn(ctx, info)` |
| `atlas.onMessageText(fn)` | A message is about to display — `fn(html) → html` (transform it) |
| `atlas.setTransition({out, in})` | Define a custom transfer transition |
| `atlas.registerCommand(type, fn)` | Add a new event command — `fn(cmd, interp)` |
| `atlas.startBattle(troopId, canEscape)` | Begin a battle; returns `Promise<"win"｜"lose"｜"escape">` |

---

## A tiny example

A plugin that tints every message and reacts when a map loads:

```js
// MyFirstPlugin
(function () {
  // Make every line of dialogue a little warmer.
  atlas.onMessageText((html) => html.replace(/!/g, '!<span style="color:#ffd27f"></span>'));

  atlas.onMapLoad((map) => {
    console.log("Entered map:", map.name);
  });
})();
```

Add it in **Plugin Manager**, give it a name, paste the code, enable it, and playtest.

### Adding a custom event command

```js
atlas.registerCommand("shake", (cmd, interp) => {
  // cmd holds your command's data; do something dramatic here.
});
```

Once registered, a **Script** command (or your own UI) can invoke it. The example plugin shows
the other hooks at work.

---

## Good practices

- **Wrap each plugin in an IIFE** (`(function(){ ... })();`) so it doesn't leak variables.
- **Use the `Atlas.util` helpers** instead of reinventing easing, tweens, and RNG.
- **Keep plugins focused** — one feature per plugin is easier to enable/disable and debug.
- **Plugins are saved in your project**, so they export with your game automatically. Players need
  nothing extra.

**Next:** [Publishing Your Game →](Publishing-Your-Game)
