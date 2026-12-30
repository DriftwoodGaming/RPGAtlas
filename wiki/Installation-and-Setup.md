# Installation & Setup

RPGAtlas is a desktop app for Windows. It opens in its own window, and every game you make lives in its
own folder on your computer.

---

## Install it

1. Go to the [Releases page](https://github.com/DriftwoodGaming/RPGAtlas/releases) and open the newest
   release.
2. Download the file that ends in **`-setup.exe`** and double-click it. It adds RPGAtlas to your Start
   menu, and `game.rpgatlas` files then open with a double-click.
3. Start **RPGAtlas** from the Start menu.

Don't want to install anything? Download **`RPGAtlas-Desktop.exe`** instead and double-click it. If you
have the whole RPGAtlas folder, double-click **`Create Desktop Shortcut.cmd`** once to put an icon for it
on your Desktop.

### "Windows protected your PC" / unknown publisher

Windows may show this the first time, because the app is **unsigned** (code-signing certificates cost
money, and this is free software). Click **More info**, then **Run anyway**.

---

## First launch: what you'll see

RPGAtlas opens on the **Project Manager**:

- **New Project** makes a folder for a brand-new game. You can start from an empty game or from one of
  two complete sample games and poke around in them: **Atlas Quest**, an adventure with battles in turns, and
  **Thornwood**, an action game.
- **Open Project** opens a game folder you already have.
- **Recent games** are one click away.

Hit **▶ Playtest** (top toolbar) to play your game in its own window.

When you're ready to make your own, head to [Make Your First Game](Your-First-Game).

---

## Saving your work

RPGAtlas **saves into your game's folder as you go**, and keeps a few older copies there too. There is no
"save to a file" step.

- **To back up a game**, copy or zip its folder.
- **File ▸ Export Project As File…** makes one single file with the art and sounds inside, handy for
  sending to someone.

More in [Your Game Is a Folder](Your-Game-Is-a-Folder). To turn a project into something other people can
play, see [Publishing Your Game](Publishing-Your-Game).

---

## Building the app from source (advanced)

You need [Node.js](https://nodejs.org/) 20 or newer and the [Rust toolchain](https://rustup.rs) with the
Microsoft C++ Build Tools. Then, in the RPGAtlas folder, either double-click
**`Rebuild-Desktop-App.bat`** or run:

```
npm install
npm run package:exe
```

Either one makes a fresh `RPGAtlas-Desktop.exe` in that folder.

**Next:** [Make Your First Game →](Your-First-Game)
