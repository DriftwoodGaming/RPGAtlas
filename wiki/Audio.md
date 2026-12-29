# Audio

RPGAtlas comes with a recorded soundtrack, songs, jingles, sound effects and background sounds. You can
use them in any game you make or sell. Except for the soundtrack, the engine makes them itself while the
game runs, so they add **no audio files** to your export. You can also **import your own OGG, MP3 or WAV files** (see
[Adding Your Own Art and Music](Adding-Your-Own-Art-and-Music)) and use them in all the same places. An export only includes
the files your game uses.

---

## Listen first: the Audio Manager

Open **Tools ▸ Audio Manager**. It has four tabs:

| Tab | What is in it |
|---|---|
| **Music** | The soundtrack: 10 recorded songs for the title, towns, festivals, airships, dungeons, battles, villains, the final boss, friendship and the ending. Below it, 17 songs for towns, fields, caves, battles, bosses, castles, temples, forests, deserts, snow, taverns, the sea, night, mysteries and sad moments, plus 8 short jingles |
| **Sound effects** | Over 80 sounds in groups: menus, items and doors, the world, fighting, magic, creatures, talking and signals |
| **Background sounds** | 12 loops: rain, storm, wind, blizzard, river, ocean, forest, night, cave, fire, swamp and machinery. Turn on several to hear them together |
| **Your own audio** | Everything you imported |

Click a song to play it and click it again to stop. **Stop everything** makes it quiet.

---

## Where sound is used

| Where | How to set it |
|---|---|
| **A map's music** | **Map Properties ▸ Music**. Songs crossfade when the player changes maps |
| **A map's background sounds** | **Map Properties ▸ Background sounds**. Stack as many as you like, each with its own volume. A sound that both maps share keeps playing when the player walks between them |
| **One part of a map** | A **Sound** zone in the [Advanced Map Editor](Advanced-Map-Editor) |
| **Title and battle music** | **Database ▸ System ▸ Audio** |
| **Menu, shop and battle sounds** | **Database ▸ System ▸ Audio ▸ System sounds**: cursor, confirm, open the menu, buy and sell, put on gear, attack misses, enemy defeated, battle won, level up and more |
| **While text appears** | **Database ▸ System ▸ Audio ▸ Text sounds**, and **Text sound** in every Show Text. See [below](#text-sounds) |
| **Battle animations** | A **Sound** item in **Database ▸ Animations** |
| **In an event** | **Play Sound**, **Change Music**, **Background Sound** and **Play Jingle**. See [Events](Events#battle-shops--audio) |

### Things that happen by themselves

- **Skills and weapons** without an animation of their own pick a sound that fits: a fire spell
  crackles, a bow twangs, a hammer thuds. It goes by the skill's element and the skill's or weapon's name.
- **Weather is heard.** Rain, storms and snow sound on maps that have no background sound of their own.
  To switch this off, untick **Hear the weather** in **Database ▸ System ▸ Audio**.
- **Soundtrack songs start over on the beat**, while the last chord rings out.
- **After a battle** the map's song goes on from where it stopped.
- **Jingles** turn the music down and bring it back when they end.

---

## Text sounds

Letters can make a soft sound while they appear, and every person can have a voice of their own.

1. Open **Database ▸ System ▸ Audio** and choose a sound under **Text sounds**. The group **Talking** has eight
   short voices: Soft, Deep, Small, Creaky, Robot, Growly, Typewriter and Bubbles. Your own sounds work too.
2. Set the **pitch** (lower or higher), the **variance** (how much the pitch changes from sound to sound) and the
   **volume**. **Listen** plays a few letters.
3. In a **Show Text** command, **Text sound** follows the game until you change something. Give a big person a
   low pitch and a child a high one, choose another sound, or make the message silent. **Like the game** takes your
   changes back.

Spaces, pauses, text that appears at once and text the player skips make no sound. The volume of sound effects
counts here as well, and players can turn it off with **Text Sounds** in the game's **Options**.

A game has no text sounds until you choose one, so older games stay as they were. The samples *Thornwood* and
*Atlas Quest* have a voice for everybody; open a few of their messages to see how.

---

## Your own audio: the four roles

Audio you bring in gets a role, and the folder you paste it into decides which: `music` is BGM,
`ambience` is BGS, and `sounds` is SE. A file in `sounds` with **jingle**, **fanfare** or **victory** in
its name becomes an ME.

| Role | Meaning | Where it shows up |
|---|---|---|
| **BGM** | Looping music | Music lists (maps, system music, Change Music) |
| **BGS** | Looping background sound | Map Properties ▸ Background sounds, Background Sound |
| **ME** | A jingle that plays once and turns the music down | Play Jingle, Play Sound |
| **SE** | A sound effect that plays once | Play Sound, system sounds, animations |

In every list your own files are under the heading **Your own audio**.

---

## Tips

- **Give actions a sound.** A short sound for opening a chest, buying something or pressing a switch
  makes a game feel alive.
- **Layer the world.** Quiet birds under a town's song, or dripping water in a cave, do a lot. Volumes
  from 0.3 to 0.6 usually work well.
- **Match the music to the moment.** Switch songs with **Change Music** when the story turns.
- **Check your rights.** Only import audio you are allowed to share, because it goes into your exported game.

Players have sliders for Master, Music, Ambience and SFX volume in the game's **Options** menu.

**Next:** [Message Text Codes →](Message-Text-Codes)
