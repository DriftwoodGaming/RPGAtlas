# Message Text Codes

Message windows (**Show Text** and **Show Choices**) aren't limited to plain words. You can weave in
the player's data, icons, colors, and formatting using short **text codes**. Let the buttons above the
text box put them in for you, or type them yourself.

---

## The buttons and the preview

Open a **Show Text** command. Above the text box is a row of buttons:

| Button | What it does |
|---|---|
| **B** and *I* | Make the selected words **bold** or *italic*. Press again to undo it. |
| **Color** | Pick a color for the selected words, or choose your own. |
| **Icon…** | Put a small picture in the text. |
| **A+** and **A−** | Make the selected words bigger or smaller. |
| **Insert** | Add a hero's name, a party member's name, a variable's number, the gold, or the picture of a button. |
| **Pauses** | Stop for a moment, wait for a button, show words all at once, or close the window by itself. |
| **Clear** | Take the colors, sizes and pauses out of the selected words. With nothing selected, it clears the whole message. |

Select some words first, then press a button. **Ctrl+Z** takes a change back.

The **Preview** shows the message on your map, just as players will see it, and changes while you
type. **Play** types the message out with its pauses. **Whole screen** shows the full game screen, so
you can see where the window sits. Effects from plugins you added yourself appear in the game, not in
the preview.

**Show Choices** and the text box in [Dialogue & Cutscenes](Dialogue-and-Cutscenes) have the same
buttons, without the preview.

---

## Built-in codes

These work out of the box:

| Code | Inserts |
|---|---|
| `\v[n]` | The current value of **variable** number `n` |
| `\n[id]` | The **name** of actor `id` (so dialogue can say the hero's name) |
| `\p[n]` | The **name of the nth party member** (1 = the leader) |
| `\g` | The **currency/gold** amount (or label) |
| `\$` | Shows the **current gold** right where the code sits |
| `\item[n]` | The **icon and name** of item `n`. Also `\weapon[n]`, `\armor[n]` and `\skill[n]` |
| `\gold[n]` | A **coin** and an amount of gold, such as `\gold[50]` |
| `\input[action]` | The **button glyph** for a bound control, auto-matched to the player's keyboard or gamepad |

Use the treasure codes when the player receives something: `Found \item[1] ×2!` shows the picture of the
Potion, its name and how many. If you rename the item or change its icon, the message follows. The **Insert**
button has a list of your items, weapons, armor and skills.

The `\input` action is one of the input actions from **Database ▸ Controls**: `up`, `down`, `left`,
`right`, `ok`, `cancel`, `dash`, `attack`, `guard`, `dodge`, `quick1` to `quick4` and `switchHero`. The glyph follows whatever the player has bound and which
device they're using — e.g. `Press \input[ok] to continue` shows the **Z** key-cap on a keyboard, or
**A** / **✕** / **B** on an Xbox / PlayStation / Switch pad. It's chosen when the message opens.
Write `Press \input[attack] to strike` and `Hold \input[guard] to guard` in the same way when you explain
[fights on the map](Fights-on-the-Map), since players can choose other keys.

Messages also use **typewriter** display by default — text appears letter by letter.

### Size and pacing codes

These shape *how* the text looks and types out:

| Code | Effect |
|---|---|
| `\{` … `\}` | Make the following text **bigger** (`\{`) or **smaller** (`\}`) — they stack |
| `\.` | **Pause** ¼ second while typing |
| `\|` | **Pause** 1 second while typing |
| `\!` | **Wait for a button press** before continuing |
| `\>` … `\<` | Type the rest of the line **instantly** (`\>`) until `\<` turns it back off |
| `\^` | **Close without waiting** for input at the end of the message |

These are handy for dramatic timing — `That was\| ...unexpected.` pauses a beat before the reveal.
(Coming from RPG Maker? These are the same `\{ \} \. \| \! \> \< \^` codes, and MZ's `\PX`/`\PY`/`\FS`
are understood too.)

### Window look and position

**Show Text** has two dropdowns beside the message box:

- **Window** — *Window* (the normal frame), *Dim* (a dark shade that stays behind every line), or
  *Transparent* (just the text, no frame).
- **Position** — *Top*, *Middle*, or *Bottom* (the default) of the screen.

### Auto-shrink

Two tick boxes in **Show Text** make the window only as big as it needs to be:

- **Auto-shrink width** — as wide as the longest line. Off: the full width of the screen.
- **Auto-shrink height** — as tall as the text. Off: room for four lines.

Both are on for every new message, and you can turn off either one. The window has its final size from
the first letter, so it does not grow while the text types out. Very long lines still wrap at the full
width.

Messages you made in an older version of RPGAtlas keep their full size. Open one and tick the boxes
to shrink it. Messages imported from RPG Maker also keep their full size.

**Example**

```
\n[1]: I've saved up \v[5] \g already!
```

…might render as *"Rowan: I've saved up 250 gold already!"* depending on your data.

---

## Rich text from the Atlas_TextCodes plugin

Every new project ships with the **Atlas_TextCodes** plugin enabled, which adds inline icons, color
codes, and BBCode-style formatting:

| Code | Effect |
|---|---|
| `\i[n]` | Inline **icon** number `n` from the icon sheet |
| `\c[n]` | Switch text **color** to palette color `n` |
| `[b]…[/b]` | **Bold** |
| `[i]…[/i]` | *Italic* |
| `[color=#ff8800]…[/color]` | Custom **color** |
| `[size=20]…[/size]` | Custom **font size** |

**Example**

```
You received \i[12] [b]Mythril Sword[/b]! [color=#7fd]Its edge gleams.[/color]
```

> Because this is a plugin, it's also a great model for [writing your own](Plugins). If you ever
> disable Atlas_TextCodes in the Plugin Manager, the `\i`, `\c`, and BBCode features turn off (the
> built-in `\v`, `\n`, `\p`, `\g`, `\$` and the size/pacing codes keep working). The Show Text window
> then offers a **Turn on** button to bring them back.

---

## Asking the player for input

Three commands (under **Add Command**, near the bottom of the list) pause the game and let the player
answer back:

- **Input Number** — pops up a little number pad the player dials in with the arrow keys or the mouse;
  the number is saved to a **variable**. Great for "enter the code" locks.
- **Select Item** — shows the items the player is carrying and stores the **id** of the one they pick in
  a variable (0 if they cancel).
- **Name Input** — opens an on-screen keyboard so the player can **rename a hero**. Works with the
  keyboard, the mouse and a gamepad.

---

## Tips

- **Show Choices** supports the same codes — you can color or icon-label options.
- Keep lines short enough to fit your window; the **screen size and font size** in
  [Database ▸ System](The-Database#system) determine how much fits.
- Use `\n[id]` instead of hard-coding a name, so renaming an actor updates all their dialogue.

**Next:** [Plugins →](Plugins)
