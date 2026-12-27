# Adding Your Own Art and Music

RPGAtlas comes with tiles, characters, monsters, backgrounds and music, so you can build a
whole game without importing anything. When you want **your own** pictures and sounds, you
copy them into a folder. That's all.

## Copy, paste, done

1. In the editor, choose **Tools ▸ Open import-assets Folder…**
2. Paste your files into the folder that fits (see the list below).
3. Go back to RPGAtlas. A little message tells you what came in.

Your art is now in every list where you can use it, marked with a ★. There is no import
window to fill in, and you don't need to restart.

| Folder in `import-assets` | What goes there | Where you use it |
|---|---|---|
| `tilesets` | Map tiles: one tile, or a whole sheet | The tile palette (choose **My Tiles**) |
| `actors` | Walking characters: heroes, townsfolk, animals | Actors, events, vehicles |
| `faces` | Face pictures | Show Text, the Dialogue Workspace, menus |
| `enemies` | Monsters | Database ▸ Enemies |
| `battlebacks` | Backgrounds behind battles | Map Properties, Database ▸ System, Change Battle Background |
| `pictures` | Title screens, story pictures, skies | Title screen, Show Picture, map backdrops |
| `icons` | Little pictures for items and skills | Every **Choose Icon** window |
| `autotiles` | Ground that joins up with itself (RPG Maker A2 layout) | The Autotiles strip under the palette |
| `animations` | Battle effects drawn frame by frame | Database ▸ Animations |
| `music` | Background music | Anywhere you pick music |
| `ambience` | Looping background sounds: rain, wind, crowds | Anywhere you pick background sound |
| `sounds` | Sound effects | Anywhere you pick a sound |

Pictures can be PNG, WEBP, JPG, GIF or BMP (PNG is best). Sounds can be OGG, MP3, WAV, M4A
or FLAC.

## What RPGAtlas works out for you

- **Tile sheets are cut up.** The tile size (16, 24, 32 or 48 pixels) is worked out from the
  picture, and smaller tiles are made bigger so they fit. Empty squares are left out. If it
  guesses wrong, put the size in the file name, like `forest 16x16.png`, and save it there
  again.
- **Character sheets are recognised.** A 3 × 4 walking sheet, a 4 × 4 sheet, an RPG Maker
  sheet of eight characters, or one single drawing of somebody standing all work. A sheet of
  eight becomes eight characters. A single drawing rocks from foot to foot as it walks.
- **Plain backgrounds are removed** from characters, faces and monsters.
- **Faces find their character.** Give a face the same name as a character, and that
  character uses it.
- **Folders become tags.** Make a folder inside `tilesets` called `castle`, and everything in
  it is tagged *castle*, so you can find it again with the search box.

To say how a **tile** behaves, end its name with `.pass` (people can walk on it), or
`.terrain` (it is ground, and the Auto layer treats it that way): `bridge.pass.png`,
`meadow.terrain.png`. You can also change any single spot on a map later in Passability mode.

## Changing a picture

Save the picture again **under the same name** in the same folder. It changes everywhere in
your game: every map, every event, every menu.

Your game keeps its own copy of everything, so you can tidy up `import-assets` whenever you
like. Taking a file out of the folder does not take it out of your game. To do that, use
**Your Art**, below.

## How big a character is

A character you add starts out one tile wide, whatever the size of its frames. The sheet keeps all its
detail, so nothing is lost. To make somebody bigger or smaller, press the **Size** button: beside the
**Sprite** in **Database ▸ Actors**, beside the **Graphic** of an event, or on their card in **Tools ▸
Resource Manager ▸ Your Art**.

The window shows them next to a standard hero. Drag the slider, or press **As big as the picture
itself**, which suits tall, slim figures and sheets made for other programs. Everyone in your game who
uses that picture gets the size, on maps and in battles seen from the side. They still take up one tile.

## Looking after your art

**Tools ▸ Resource Manager** opens on **Your Art**: everything you brought into this game. Search
it, or choose one kind from the list.

- **Rename** gives a thing a new name. Everything in your game that uses it follows along.
- **Remove** takes a thing out of your game. If your game uses it, the card says **in your game**
  instead, so you can't break anything by accident. Choose something else there first.
- **Remove Not Used…** clears out everything your game doesn't use, in one go.

Removing something never touches the file in `import-assets`. If you want it back, take the
file out of the folder, switch to RPGAtlas for a moment, and paste it in again.

## Ready-made art packs

The **Art Packs** tab in the Resource Manager adds a whole set with one click. All four are free to
use for anything (CC0):

- **Driftwood Starter**: recoloured ground, four villagers, three monsters, songs, rain and jingles.
- **World Map Deluxe**: 48 tiles for a map of the whole world, with roads, towns, ruins and an oasis.
- **Village & Countryside Deluxe**: 80 tiles for villages: paths, buildings, trees, fences and gates.
- **Dungeon Depths Deluxe**: 48 tiles for dungeons: floors, coloured water, stone walls and things
  that hang from the ceiling.

**Remove** takes a pack out again and leaves the pieces your game uses. **Add a Pack List…** reads
packs from a web address. Check the licence on each card before you use somebody else's pack.

## Battle effects from Aseprite

Export the sprite sheet as a `.png` with its `.json`, and paste both into `animations`, with the same
name. The frame tags you made come along, with their speed. In **Database ▸ Animations**, choose the
sheet, then a **Frame tag**.

## Choosing art by looking at it

Next to every picture list is a **Browse…** button. It opens a wall of thumbnails with a
search box. Your own art comes first, and there is a button that opens the `import-assets`
folder. If you paste something in while the window is open, it appears there after a few
seconds.

## Where is the folder?

Inside your game's folder, next to `game.rpgatlas` ([Your Game Is a Folder](Your-Game-Is-a-Folder)). Each
game has its own. **Tools ▸ Open import-assets Folder…** takes you there.

## If something doesn't show up

Open **Tools ▸ Resource Manager**. Files that need help are listed at the top of **Your Art**, each
with the reason: for example a Photoshop file that has to be saved as a PNG first, or a picture that
is empty. Click **Look Again** to try once more.

If you pasted something into the wrong folder, remove it in Your Art and move the file to the right
folder.

## What is the `assets` folder for?

A game folder also has an `assets/` folder. That is your game's own store, and RPGAtlas looks
after it. **You don't need to put anything there.** Always use `import-assets`. If a file your game
uses goes missing from `assets/` and you still have it in `import-assets`, RPGAtlas puts it back.

Because every picture and sound is inside the game's folder, you can zip the folder, move it
to another computer, and open it there with all your art and music.

> Only use art you made yourself or that you are allowed to use. If somebody else made it,
> say thank you in your game's credits.

**Next:** [Audio →](Audio)
