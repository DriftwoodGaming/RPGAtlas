/* RPGAtlas — src/editor/event-editor/command-catalog.ts
   What the Add Command window knows about each event command: its group, its icon,
   one line about what it does, and the words people look for it with (everyday words
   and the names RPG Maker uses; never shown). Also the search itself. No page needed:
   tests-unit/command-catalog.test.ts checks that every command is here.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { t as tr } from "../i18n";

export interface CommandInfo {
  group: string;
  icon: string;
  about: string;
  /** Search words, never shown, always in English. */
  find: string;
  /** "battle" = it only does something in a battle; "online" = only when playing together. */
  only?: "battle" | "online";
}

export const COMMAND_GROUPS: { id: string; label: string; icon: string }[] = [
  { id: "talk", label: tr("Messages"), icon: "talk" },
  { id: "flow", label: tr("Flow"), icon: "branch" },
  { id: "data", label: tr("Switches & Variables"), icon: "toggle" },
  { id: "quest", label: tr("Quests"), icon: "scroll" },
  { id: "party", label: tr("Party & Items"), icon: "bag" },
  { id: "hero", label: tr("Heroes"), icon: "hero" },
  { id: "move", label: tr("Movement & Events"), icon: "route" },
  { id: "screen", label: tr("Screen & Camera"), icon: "screen" },
  { id: "picture", label: tr("Pictures"), icon: "picture" },
  { id: "sound", label: tr("Sound"), icon: "note" },
  { id: "map", label: tr("Map & Vehicles"), icon: "map" },
  { id: "battle", label: tr("Battle"), icon: "swords" },
  { id: "system", label: tr("Menus & System"), icon: "gear" },
];

const cmd = (group: string, icon: string, about: string, find: string, only?: "battle" | "online"): CommandInfo =>
  ({ group, icon, about: tr(about), find, only });

/** Every command of the window, in the order it shows them. */
export const COMMANDS: Record<string, CommandInfo> = {
  // ---- messages ----
  text: cmd("talk", "talk", "Somebody speaks, or a message appears", "dialog dialogue say speak talk speech message npc conversation sign read voice window"),
  choices: cmd("talk", "choices", "The player picks an answer", "question ask answer option yes no menu select decision pick reply"),
  scrollText: cmd("talk", "textRoll", "Long text that rolls up the screen", "credits intro story opening crawl star wars prologue ending"),
  banner: cmd("talk", "banner", "A big title over the map for a moment", "title card area name map name location chapter day place caption heading subtitle display map name"),
  balloon: cmd("talk", "balloon", "A little sign over somebody's head", "emote emotion emoji exclamation question mark heart bubble surprise reaction icon"),
  dialogue: cmd("talk", "talk", "Starts a conversation from the Dialogue tool", "cutscene conversation tree branching story"),
  inputNumber: cmd("talk", "digits", "The player types in a number", "code password pin lock combination digits keypad enter"),
  selectItem: cmd("talk", "bag", "The player picks one of their items", "choose give key item use hand over"),
  nameInput: cmd("talk", "pen", "The player gives a hero a name", "name input processing rename type keyboard enter letters"),
  // ---- flow ----
  if: cmd("flow", "branch", "Does one thing or another: if … then … else", "if then else check test condition compare when whether has item gold switch variable requirement"),
  loop: cmd("flow", "loop", "Repeats commands, for ever or a few times", "repeat again while for times cycle"),
  breakLoop: cmd("flow", "loopOut", "Leaves the loop it is in", "stop end exit loop leave"),
  wait: cmd("flow", "clock", "Pauses the event for a moment", "pause delay sleep time seconds frames stop hold timer"),
  waitKey: cmd("flow", "button", "Pauses until the player presses OK", "press any key continue pause button confirm input enter"),
  waitMove: cmd("flow", "route", "Pauses until somebody has finished walking", "wait for movement completion walk finish move route arrive pause"),
  exitEvent: cmd("flow", "stop", "Ends the event here", "exit event processing stop end quit return cancel abort leave"),
  commonEvent: cmd("flow", "branchIn", "Runs a Common Event, then comes back", "function call reuse shared subroutine run event"),
  label: cmd("flow", "flag", "A spot in the list to jump to", "marker bookmark anchor goto target"),
  jump: cmd("flow", "jump", "Goes on at a Label", "goto go to skip jump label"),
  note: cmd("flow", "pen", "A reminder for you, not in the game", "comment remark todo text memo annotation documentation"),
  waitPlayers: cmd("flow", "people", "Pauses until everybody has come to this map", "multiplayer coop co-op online friends together sync", "online"),
  // ---- switches & variables ----
  switch: cmd("data", "toggle", "Turns a switch on or off", "flag boolean true false remember on off control switches trigger set progress"),
  var: cmd("data", "digits", "Sets or changes a number", "number counter count add subtract multiply divide math random dice calculate points score control variables set"),
  selfsw: cmd("data", "toggle", "An event remembers that something happened", "chest opened once one time only remember a b c d self switch local flag"),
  getData: cmd("data", "digits", "Writes gold, a stat or a place into a variable", "read count money item amount level hp position coordinates steps playtime party size game data store control variables"),
  getLocationInfo: cmd("data", "map", "What is on a tile, into a variable", "region terrain tag tile id event at position coordinates"),
  timer: cmd("data", "clock", "Starts or stops a countdown", "countdown time limit clock seconds hurry race"),
  time: cmd("data", "clock", "Moves the game's clock to another hour", "day night morning evening hour sleep inn clock dawn dusk"),
  // ---- quests ----
  questStart: cmd("quest", "scroll", "Puts a quest into the quest log", "mission task journal accept begin give objective"),
  questAdvanceObj: cmd("quest", "scroll", "Counts one step of a quest further", "mission progress update goal objective kill collect increase"),
  questSetObj: cmd("quest", "scroll", "Sets how far a step of a quest is", "mission progress goal objective value reset"),
  questComplete: cmd("quest", "check", "The quest is done", "mission finish reward turn in success complete"),
  questFail: cmd("quest", "cross", "The quest can no longer be done", "mission lose abandon failure"),
  // ---- party & items ----
  gold: cmd("party", "coin", "Gives or takes money", "money coins pay cost reward cash currency price buy give take"),
  item: cmd("party", "bag", "Gives or takes an item, a weapon or armor", "treasure chest loot give take receive key reward weapon armor armour sword potion inventory pick up remove"),
  party: cmd("party", "people", "A hero joins or leaves", "change party member add remove recruit join leave companion ally character actor"),
  partyLead: cmd("party", "people", "Another hero walks in front", "leader first order swap formation character play as switch hero"),
  heal: cmd("party", "heart", "Gives back HP and MP", "recover all heal restore inn rest hp mp cure health full revive"),
  shop: cmd("party", "coin", "Buying and selling", "shop processing store merchant vendor trade sell buy goods market"),
  forge: cmd("party", "anvil", "Gives gear other prefixes and suffixes", "smith enchant upgrade reforge craft improve weapon armor"),
  followers: cmd("party", "people", "Shows or hides the heroes that walk behind", "player followers party trail caterpillar line behind hide show"),
  // ---- heroes ----
  changeHp: cmd("hero", "heart", "Hurts or heals a hero by a number", "damage hurt lose health life trap poison injure kill heal hit points"),
  changeMp: cmd("hero", "drop", "Gives or takes magic points", "mana magic points drain restore"),
  changeTp: cmd("hero", "bolt", "Gives or takes tactical points", "tactical points rage energy limit"),
  changeExp: cmd("hero", "star", "Gives or takes experience", "experience points xp reward level"),
  changeLevel: cmd("hero", "star", "Lifts a hero to another level, or lowers it", "level up lvl grow stronger"),
  changeParam: cmd("hero", "chart", "Raises or lowers a stat for good", "stats strength attack defense agility luck max hp boost parameter permanent seed"),
  changeSkill: cmd("hero", "bolt", "Teaches a skill, or takes it away", "learn forget teach spell magic ability technique"),
  changeEquip: cmd("hero", "shield", "Puts on or takes off gear", "equip weapon armor armour wear sword helmet remove gear"),
  changeState: cmd("hero", "drop", "Poison, sleep and others, on or off", "status effect ailment condition buff poison sleep curse cure"),
  changeClass: cmd("hero", "hero", "Gives a hero another class", "job profession promote change role"),
  changeName: cmd("hero", "pen", "Gives a hero another name", "rename call"),
  changeNickname: cmd("hero", "pen", "Gives a hero another nickname", "title alias rename"),
  changeProfile: cmd("hero", "pen", "Changes the text about a hero", "bio biography description story"),
  changeActorImage: cmd("hero", "picture", "Gives a hero another look", "sprite graphic appearance costume outfit face portrait disguise clothes change actor images"),
  // ---- movement & events ----
  move: cmd("move", "route", "Makes the player or an event walk and turn", "set movement route walk step path go run jump turn npc speed cutscene"),
  face: cmd("move", "eye", "Somebody turns to look at somebody", "look direction turn toward player rotate facing"),
  transfer: cmd("move", "door", "Takes the player to another place", "teleport warp door stairs enter exit go to map change travel portal house cave"),
  eventPlace: cmd("move", "pin", "Puts an event somewhere else at once", "set event location teleport warp move event swap position exchange place"),
  openEvent: cmd("move", "door", "A door opens, a lever moves, a chest closes", "door gate lever chest animate open close switch graphic"),
  erase: cmd("move", "cross", "An event is gone until the player returns", "remove delete disappear vanish hide temporarily erase this event despawn"),
  unerase: cmd("move", "plus", "An erased event is there again", "respawn restore reappear show return undo"),
  transparency: cmd("move", "eye", "Hides or shows the player", "invisible visible hide player see through ghost"),
  // ---- screen & camera ----
  fadeOut: cmd("screen", "fadeOut", "The picture goes dark, until a Fade-In", "fadeout fade to black dark blackout white close curtain night transition hide screen"),
  fadeIn: cmd("screen", "fadeIn", "The picture comes back after a Fade-Out", "fadein fade from black light show screen open curtain wake up transition"),
  camera: cmd("screen", "camera", "Looks at a person or a place", "pan focus follow look at view scroll center cutscene watch show"),
  cameraZoom: cmd("screen", "zoom", "Brings the picture closer or further away", "zoom in out scale close up bigger"),
  scrollMap: cmd("screen", "camera", "Slides the view some tiles away", "pan camera move view shift"),
  bars: cmd("screen", "bars", "Black bars above and below, as in a film", "letterbox cinematic movie film widescreen black stripes cutscene"),
  tint: cmd("screen", "drop", "Colors the whole picture", "color colour tone night dark sunset sepia filter mood screen"),
  flash: cmd("screen", "bolt", "A short flash of light", "lightning blink light white hit flash screen"),
  shake: cmd("screen", "shake", "The picture trembles", "earthquake quake tremble rumble explosion shake screen"),
  weather: cmd("screen", "cloud", "Rain, storm or snow", "set weather effect rain storm snow clear thunder"),
  playAnim: cmd("screen", "star", "An effect over somebody or the screen", "show animation effect magic explosion spell sparkle light"),
  hud: cmd("screen", "screen", "Hides or shows what lies over the map", "hud interface ui overlay hide show hearts display clean cutscene"),
  // ---- pictures ----
  showPic: cmd("picture", "picture", "Puts a picture on the screen", "image portrait background cg art illustration bust photo"),
  movePic: cmd("picture", "picture", "Moves, sizes or fades a picture", "image slide scale resize opacity animate"),
  rotatePic: cmd("picture", "loop", "Turns a picture round and round", "image spin turn angle"),
  tintPic: cmd("picture", "drop", "Colors a picture", "image color colour tone dark"),
  erasePic: cmd("picture", "cross", "Takes a picture away", "image remove delete hide clear"),
  // ---- sound ----
  se: cmd("sound", "speaker", "Plays a sound once", "play se sfx sound effect noise knock door bell audio"),
  music: cmd("sound", "note", "Plays another song", "play bgm song theme track audio background music stop silence"),
  fadeAudio: cmd("sound", "speakerOff", "Music or background sounds die away", "fadeout bgm bgs stop music silence quiet mute end"),
  saveBgm: cmd("sound", "note", "Remembers the song that plays now", "save bgm keep store"),
  resumeBgm: cmd("sound", "note", "Plays the remembered song again", "resume replay bgm restore return"),
  bgs: cmd("sound", "speaker", "Rain, waves or wind that goes on and on", "play bgs ambience ambient background sound loop rain wind waves river"),
  me: cmd("sound", "star", "A short tune, then the music goes on", "play me fanfare victory music effect found item level up"),
  stopSe: cmd("sound", "speakerOff", "Cuts off every sound that plays", "stop se silence mute quiet"),
  battleMusic: cmd("sound", "swords", "The song of the next battles", "change battle bgm fight boss theme combat"),
  jingle: cmd("sound", "swords", "The tune after a battle won or lost", "change victory me defeat me fanfare win lose battle end"),
  // ---- map & vehicles ----
  battleback: cmd("map", "picture", "The background of the next battles", "change battleback battle background arena scenery fight"),
  parallax: cmd("map", "picture", "The far background behind the map", "change parallax sky clouds scrolling backdrop"),
  vehicle: cmd("map", "boat", "Steps into a boat or airship, or out of it", "get on off vehicle board ride boat ship airship enter leave"),
  setVehiclePos: cmd("map", "boat", "Puts a boat or an airship somewhere", "set vehicle location boat ship airship park place"),
  vehicleImage: cmd("map", "boat", "Gives a vehicle another look", "change vehicle image sprite boat ship airship graphic"),
  // ---- battle ----
  battle: cmd("battle", "swords", "Starts a fight against a troop", "battle processing fight combat enemy monster boss attack encounter"),
  abortBattle: cmd("battle", "stop", "Ends the battle at once", "stop end cancel leave fight", "battle"),
  forceAction: cmd("battle", "bolt", "Somebody uses a skill right now", "make enemy attack use skill act turn", "battle"),
  changeEnemyHp: cmd("battle", "heart", "Hurts or heals an enemy", "damage monster health boss life kill", "battle"),
  changeEnemyMp: cmd("battle", "drop", "Gives an enemy MP, or takes some", "monster mana magic", "battle"),
  changeEnemyTp: cmd("battle", "bolt", "Gives an enemy TP, or takes some", "monster tactical points", "battle"),
  changeEnemyState: cmd("battle", "drop", "Poison, sleep and others for an enemy", "monster status effect ailment stun", "battle"),
  enemyRecoverAll: cmd("battle", "heart", "An enemy is as good as new", "monster heal full restore boss", "battle"),
  enemyAppear: cmd("battle", "plus", "A hidden enemy joins the fight", "monster reinforcements show summon spawn", "battle"),
  enemyTransform: cmd("battle", "loop", "An enemy turns into another", "monster change phase boss form evolve", "battle"),
  // ---- menus & system ----
  save: cmd("system", "save", "The player can save the game", "save point checkpoint open save screen file slot"),
  autosave: cmd("system", "save", "Saves the game without asking", "checkpoint quick save automatic auto"),
  openLoad: cmd("system", "save", "The player can load a saved game", "load game continue file slot restore"),
  openMenu: cmd("system", "menu", "Opens the game menu", "open menu screen pause inventory party"),
  access: cmd("system", "lock", "Allows or forbids the menu, saving, fights", "disable enable menu save encounter formation lock forbid prevent change access"),
  windowTone: cmd("system", "drop", "Gives messages and menus another color", "window color colour skin theme ui"),
  gameover: cmd("system", "stop", "The game is lost", "lose die death end dead"),
  totitle: cmd("system", "door", "Back to the title screen", "return to title quit restart main menu ending end game"),
  script: cmd("system", "code", "Runs your own JavaScript", "code javascript js program plugin command advanced custom"),
};

/** What the search looks at: the shown name, and the rest. */
export interface Searchable { id: string; label: string; about: string; find: string }

/** Small letters without accents or dashes: "Fade-Out" and "fadé out" are one thing. */
export const plainWords = (s: string): string =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC").toLowerCase().replace(/[-–_/().…&,:]+/g, " ").replace(/\s+/g, " ").trim();
const squash = (s: string) => s.replace(/ /g, "");

/** One letter wrong, missing, too many, or two swapped. */
export function nearly(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (i === a.length && i === b.length) return true;
  const rest = (x: number, y: number) => a.slice(i + x) === b.slice(i + y);
  return rest(1, 1) || rest(1, 0) || rest(0, 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(2, 2));
}

interface Ready { entry: Searchable; label: string; words: string[]; about: string; aboutWords: string[]; find: string; findWords: string[] }

/** How well one typed word fits; 0 = not at all. */
function fits(word: string, e: Ready): number {
  if (e.words.includes(word)) return 120;
  if (e.words.some((w) => w.startsWith(word))) return 100;
  if (e.findWords.includes(word)) return 60;
  if (e.label.includes(word)) return 55;
  if (e.findWords.some((w) => w.startsWith(word))) return 45;
  if (e.aboutWords.some((w) => w.startsWith(word))) return 30;
  if (word.length >= 3 && (e.about.includes(word) || e.find.includes(word))) return 15;
  return 0;
}
/** The same for a word that fits nowhere: one letter may be wrong. */
function nearlyFits(word: string, e: Ready): number {
  if (word.length < 4) return 0;
  const slip = (w: string) => nearly(word, w) || (w.length > word.length && nearly(word, w.slice(0, word.length)));
  return e.words.some(slip) ? 12 : e.findWords.some(slip) ? 8 : 0;
}

/** Gives back a search over `entries`: best first. Every typed word has to fit; if
 *  nothing fits them all, whatever fits some of them. */
export function commandSearch(entries: Searchable[]): (query: string) => string[] {
  const ready: Ready[] = entries.map((entry) => {
    const label = plainWords(entry.label), about = plainWords(entry.about);
    // "fadeOut" in the project file is "fade out" to a reader.
    const find = plainWords(entry.find + " " + entry.id.replace(/([A-Z])/g, " $1"));
    return { entry, label, words: label.split(" "), about, aboutWords: about.split(" "), find, findWords: find.split(" ") };
  });
  return (query) => {
    const asked = plainWords(query);
    if (!asked) return entries.map((e) => e.id);
    const words = asked.split(" "), close = squash(asked);
    const rate = words.map((w) => (ready.some((e) => fits(w, e)) ? fits : nearlyFits));
    const found = ready.map((e) => {
      const points = words.map((w, i) => rate[i](w, e));
      let hits = points.filter(Boolean).length, score = points.reduce((a, b) => a + b, 0);
      const name = squash(e.label);
      if (name === close) score += 1000;
      else if (name.startsWith(close)) score += 400;
      else if (close.length > 2 && name.includes(close)) score += 200;
      else if (close.length > 2 && (" " + e.find + " ").includes(" " + asked + " ")) score += words.length > 1 ? 250 : 80;
      if (score && name.includes(close)) hits = words.length;
      return { id: e.entry.id, hits, score };
    }).filter((x) => x.hits > 0);
    const whole = found.filter((x) => x.hits === words.length);
    const most = Math.max(0, ...found.map((x) => x.hits));
    return (whole.length ? whole : found.filter((x) => x.hits === most)).sort((a, b) => b.score - a.score).map((x) => x.id);
  };
}
