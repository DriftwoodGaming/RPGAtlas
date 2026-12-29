/* RPGAtlas — sfx.js
   The sound player: the mixer, the built-in sound effects, the band that plays the
   built-in music, jingles, and the hand-over to imported audio files (the streamed deck
   in src/shared/audio-deck.ts). What the sounds and songs ARE lives in the sound-*.js
   files loaded before this one; here they are rendered once (in a background worker, so
   the game never stutters), kept, and played. GPL-3.0-or-later (see LICENSE). */
"use strict";

const Sfx = (() => {
  // ======================= mixer =======================
  // sound -> bus (bgm / bgs / me / se) -> master -> limiter -> speakers. The limiter only
  // acts when many loud sounds land together, where the mix used to crackle. Jingles turn
  // the music down on their own `duck` step, apart from the player's volume setting.
  // vols hold the last-set levels so they survive (re)creation.
  let actx = null, mix = null;
  const vols = { master: 1, bgm: 1, bgs: 1, se: 1 };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clamp01 = (v) => clamp(Number(v) || 0, 0, 1);

  function buildMixer(a) {
    const gain = (to, v) => { const g = a.createGain(); g.gain.value = v == null ? 1 : v; g.connect(to); return g; };
    const limiter = a.createDynamicsCompressor();
    limiter.threshold.value = -3; limiter.knee.value = 2; limiter.ratio.value = 20;
    limiter.attack.value = 0.002; limiter.release.value = 0.16;
    // Browsers make a limiter's output louder by a fixed amount; take that back out.
    limiter.connect(gain(a.destination, 0.83));
    const master = gain(limiter), duck = gain(master);
    const m = { actx: a, master, duck, bgm: gain(duck), bgs: gain(master), me: gain(master), se: gain(master) };
    for (const bus of ["bgm", "me"]) { // each music bus has its own concert hall
      m[bus + "Hall"] = a.createConvolver();
      m[bus + "Hall"].buffer = hallEcho(a.sampleRate);
      m[bus + "Hall"].connect(gain(m[bus], 0.9));
    }
    return m;
  }

  let echo = null;
  /** The hall: two and a half seconds of fading, darkening noise, different in each ear.
   *  An echo must be made at the sound card's own rate (44.1 or 48 kHz); the browser
   *  refuses any other, where for ordinary sounds it converts. */
  function hallEcho(sr) {
    if (echo && echo.sampleRate === sr) return echo;
    const n = Math.floor(sr * 2.5), rand = SoundCore.rng(4242);
    echo = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: sr });
    for (let c = 0; c < 2; c++) {
      const d = echo.getChannelData(c); let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        lp += ((rand() * 2 - 1) - lp) * (0.1 + 0.55 * Math.exp(-t * 2.6)) * SoundCore.SR / sr;
        d[i] = lp * Math.exp(-t * 2.9) * Math.min(1, t / 0.012) * Math.min(1, (n - i) / 4000);
      }
      for (const [at, v] of [[0.013, 0.5], [0.021, -0.4], [0.034, 0.34], [0.047, -0.26]]) d[Math.floor(sr * (at + c * 0.0037))] += v;
    }
    return echo;
  }

  function ctx() {
    if (!actx) {
      const a = new (window.AudioContext || window.webkitAudioContext)();
      mix = buildMixer(a);
      actx = a;
      mix.master.gain.value = vols.master;
      mix.bgm.gain.value = mix.me.gain.value = vols.bgm;
      mix.bgs.gain.value = vols.bgs;
      mix.se.gain.value = vols.se;
      armUnlock();
    }
    if (actx.state !== "running" && actx.state !== "closed") actx.resume().catch(() => {});
    return actx;
  }
  /** Browsers keep audio off until the player touches something; then start at once. */
  function armUnlock() {
    if (typeof document === "undefined") return;
    const kinds = ["pointerdown", "touchend", "keydown"];
    const wake = () => {
      if (actx.state !== "running") actx.resume().catch(() => {});
      else for (const k of kinds) document.removeEventListener(k, wake, true);
    };
    for (const k of kinds) document.addEventListener(k, wake, true);
  }
  /** Before the first touch nothing can sound: skip effects instead of saving them up. */
  function silentYet() {
    return actx.state !== "running" && typeof navigator !== "undefined" && !!navigator.userActivation && !navigator.userActivation.hasBeenActive;
  }

  /** Move a level over a few milliseconds; a jump would click. */
  function ease(param, to, seconds) {
    const t = actx.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
    param.linearRampToValueAtTime(to, t + (seconds || 0.03));
  }
  function setVolume(key, v, buses) {
    vols[key] = clamp01(v);
    if (mix) for (const b of buses) { if (actx.state === "running") ease(mix[b].gain, vols[key]); else mix[b].gain.value = vols[key]; }
  }
  const setMasterVolume = (v) => setVolume("master", v, ["master"]);
  const setBgmVolume = (v) => setVolume("bgm", v, ["bgm", "me"]);
  const setBgsVolume = (v) => setVolume("bgs", v, ["bgs"]);
  const setSeVolume = (v) => setVolume("se", v, ["se"]);
  // The streamed-audio deck (src/shared/audio-deck.ts) taps the live mixer here.
  function getBuses() {
    ctx();
    return { actx, master: mix.master, bgm: mix.bgm, bgs: mix.bgs, me: mix.me, se: mix.se };
  }

  // ======================= the sample bank =======================
  // Keys: "se|hit|1" (effect, take), "amb|builtin:rain", "note|flute|72".
  function renderSound(key) {
    const [kind, name, n] = key.split("|");
    return kind === "se" ? SoundEffects.render(name, Number(n))
      : kind === "amb" ? SoundAmbience.render(name)
      : SoundInstruments.render(name, Number(n));
  }
  const bank = new Map(); // key -> { buf, start, end, midi, bytes, used }
  const waiting = new Map(); // key -> [resolve]
  const queue = [];
  const BANK_LIMIT = 110e6; // bytes; the longest-unused sounds go first
  let bankBytes = 0, clock = 0, busy = null, worker = null, workerFailed = false;

  function startWorker() {
    if (worker || workerFailed) return;
    try {
      const src = '"use strict";\n' + [["SoundCore", buildSoundCore], ["SoundEffects", buildSoundEffects], ["SoundAmbience", buildSoundAmbience], ["SoundInstruments", buildSoundInstruments]]
        .map(([name, build]) => build.toString() + "\nconst " + name + " = " + build.name + "();\n").join("") +
        renderSound.toString() +
        "\nonmessage = (e) => { const s = renderSound(e.data); postMessage({ key: e.data, s }, s.r ? [s.l.buffer, s.r.buffer] : [s.l.buffer]); };";
      const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
      worker = new Worker(url);
      worker.onmessage = (e) => { URL.revokeObjectURL(url); store(e.data.key, e.data.s); };
      worker.onerror = (e) => { if (e.preventDefault) e.preventDefault(); giveUpWorker(); };
    } catch (e) { giveUpWorker(); }
  }
  /** No worker here (some locked-down pages): render on the page itself, one at a time. */
  function giveUpWorker() {
    workerFailed = true;
    if (worker) { worker.terminate(); worker = null; }
    if (busy) { queue.unshift(busy); busy = null; }
    setTimeout(pump, 0);
  }
  function pump() {
    if (busy || !queue.length) return;
    startWorker();
    busy = queue.shift();
    if (worker) { worker.postMessage(busy); return; }
    const key = busy;
    setTimeout(() => {
      let s = null;
      try { s = renderSound(key); } catch (e) { console.warn("[audio] could not make " + key, e); }
      store(key, s);
    }, 0);
  }
  function store(key, s) {
    if (s) {
      const buf = new AudioBuffer({ length: s.l.length, numberOfChannels: s.r ? 2 : 1, sampleRate: SoundCore.SR });
      buf.copyToChannel(s.l, 0); if (s.r) buf.copyToChannel(s.r, 1);
      const bytes = buf.length * buf.numberOfChannels * 4;
      bank.set(key, { buf, start: s.start || 0, end: s.end || 0, midi: s.midi, bytes, used: ++clock });
      bankBytes += bytes;
      trimBank();
    }
    const done = waiting.get(key) || [];
    waiting.delete(key);
    busy = null;
    for (const go of done) go(bank.get(key) || null);
    pump();
  }
  function trimBank() {
    if (bankBytes <= BANK_LIMIT) return;
    const inUse = new Set(); for (const p of players) for (const k of p.keys) inUse.add(k);
    for (const [key, e] of [...bank].sort((x, y) => x[1].used - y[1].used)) {
      if (bankBytes <= BANK_LIMIT) break;
      if (inUse.has(key) || e.used === clock) continue;
      bank.delete(key); bankBytes -= e.bytes;
    }
  }
  function peek(key) { const e = bank.get(key); if (e) e.used = ++clock; return e; }
  /** Get a sound, rendering it if needed. `soon` jumps the queue. */
  function fetchSound(key, soon) {
    const hit = peek(key);
    if (hit) return Promise.resolve(hit);
    return new Promise((resolve) => {
      if (waiting.has(key)) {
        waiting.get(key).push(resolve);
        const i = queue.indexOf(key);
        if (soon && i > 0) { queue.splice(i, 1); queue.unshift(key); }
      } else { waiting.set(key, [resolve]); if (soon) queue.unshift(key); else queue.push(key); }
      pump();
    });
  }

  /** Render sounds and songs ahead of time, quietly, so their first use is instant. */
  function prepare(names) {
    if (typeof AudioBuffer === "undefined") return;
    for (const name of new Set(names || [])) {
      if (SoundEffects.has(name)) for (let t = 0; t < (SoundEffects.options(name).takes || 1); t++) fetchSound("se|" + name + "|" + t);
      for (const song of [SoundSongs.compile(name, true), SoundSongs.compile(name)]) if (song) for (const key of songKeys(song).keys()) fetchSound(key);
      if (SoundAmbience.has(name)) fetchSound("amb|" + name);
    }
  }

  // ======================= sound effects =======================
  const live = new Set(), lastPlayed = {}, lastTake = {}, wobble = SoundCore.rng(77);
  const MAX_LIVE = 28;

  /** Play by name: a built-in effect or jingle, or an imported "asset:audio/…" sound. */
  function play(name) {
    if (typeof name === "string" && name.startsWith("asset:")) {
      if (window.AtlasAudioDeck) window.AtlasAudioDeck.playSound(name);
      return;
    }
    playBuiltin(name);
  }
  /** The same with stereo position (−1…1), volume (0…1) and speed (1 = normal, RM pitch/100). */
  function playAt(name, pan, vol, rate) {
    if (typeof name === "string" && name.startsWith("asset:")) {
      if (window.AtlasAudioDeck) window.AtlasAudioDeck.playSound(name, { pan, vol, rate });
      return;
    }
    playBuiltin(name, pan, vol, rate);
  }
  function playBuiltin(name, pan, vol, rate) {
    try {
      if (SoundSongs.isJingle(name)) { playJingle(name, { pan, vol, pitch: rate }); return; }
      if (!SoundEffects.has(name) || vol === 0) return;
      const a = ctx(), now = performance.now(), o = SoundEffects.options(name);
      // A blow that hits five targets at once is one sound, not the same sound five times as loud.
      if (silentYet() || now - (lastPlayed[name] || -1e9) < 35) return;
      lastPlayed[name] = now;
      const take = (lastTake[name] = ((lastTake[name] || 0) + 1) % (o.takes || 1));
      const speed = clamp(Number(rate) || 1, 0.1, 4) * Math.pow(2, (wobble() * 2 - 1) * (o.drift || 0));
      const go = (e) => {
        if (!e || performance.now() - now > 600) return; // too late to belong to the action
        const src = a.createBufferSource(), g = a.createGain();
        src.buffer = e.buf; src.playbackRate.value = speed;
        g.gain.value = vol == null ? 1 : clamp01(vol);
        let tail = g;
        if (pan && a.createStereoPanner) { tail = a.createStereoPanner(); tail.pan.value = clamp(pan, -1, 1); g.connect(tail); }
        src.connect(g); tail.connect(mix.se);
        if (live.size >= MAX_LIVE) { const oldest = live.values().next().value; live.delete(oldest); oldest.stop(); }
        live.add(src);
        src.onended = () => { live.delete(src); tail.disconnect(); };
        src.start();
      };
      const key = "se|" + name + "|" + take, hit = peek(key);
      if (hit) go(hit); else fetchSound(key, true).then(go);
    } catch (e) { /* audio unavailable */ }
  }
  /** Cut off every built-in effect and jingle (Stop Sound Effects). */
  function stopSe() {
    for (const src of live) { try { src.stop(); } catch (e) { /* already over */ } }
    live.clear();
    endJingle(0.05);
  }

  // Raw tones for plugins and scripts (atlas.Sfx.tone / noise). Same arguments as ever:
  // bus defaults to the sound-effects channel.
  function voice(source, dur, vol, bus) {
    const t = actx.currentTime, g = actx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.004, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    source.connect(g); g.connect(bus || mix.se);
  }
  function tone(freq, dur, type, vol, slideTo, bus) {
    try {
      const a = ctx(), t = a.currentTime, o = a.createOscillator();
      if (silentYet()) return;
      o.type = type || "square";
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      voice(o, dur, vol || 0.08, bus);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* audio unavailable */ }
  }
  function noise(dur, vol, lp, bus) {
    try {
      const a = ctx(), len = Math.max(1, Math.floor(a.sampleRate * dur));
      if (silentYet()) return;
      const buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = wobble() * 2 - 1;
      const src = a.createBufferSource(); src.buffer = buf;
      let node = src;
      if (lp) { node = a.createBiquadFilter(); node.type = "lowpass"; node.frequency.value = lp; src.connect(node); }
      voice(node, dur, vol || 0.1, bus);
      src.start();
    } catch (e) { /* audio unavailable */ }
  }

  // ======================= the band =======================
  const noteKey = (n) => "note|" + n.inst + "|" + (SoundInstruments.isDrum(n.inst) ? 0 : SoundInstruments.rootOf(n.inst, n.midi));
  /** Sample key -> when the song first needs it (seconds). */
  function songKeys(song) {
    if (!song.keys) { song.keys = new Map(); for (const n of song.notes) { const k = noteKey(n); if (!song.keys.has(k)) song.keys.set(k, n.t); } }
    return song.keys;
  }
  const players = new Set();
  let ticker = null;

  /** Plays one song into `bus`, booking its notes a little ahead of time.
   *  o: vol, pan, pitch, seek (seconds), fadeIn (seconds). */
  function createPlayer(m, song, bus, o) {
    const a = m.actx, dry = a.createGain(), wet = a.createGain(), strips = {}, sounding = new Set();
    const rate = clamp(Number(o.pitch) || 1, 0.25, 4), keys = new Set(songKeys(song).keys());
    let pan = null, t0 = null, next = 0, base = 0, late = [], ended = false;
    // Start on a bar line, so a resumed song comes back in time.
    let from = song.loops ? clamp(Number(o.seek) || 0, 0, 1e6) : 0;
    if (from >= song.length) from = song.loopAt + (from - song.length) % (song.length - song.loopAt);
    from = Math.floor(from / song.barSeconds + 1e-6) * song.barSeconds;
    while (next < song.notes.length && song.notes[next].t < from - 1e-6) next++;

    const level = (v) => SoundCore.dB(song.gain) * (v == null ? 1 : clamp01(v));
    let out = dry;
    if (a.createStereoPanner) { pan = a.createStereoPanner(); pan.pan.value = clamp(Number(o.pan) || 0, -1, 1); dry.connect(pan); out = pan; }
    out.connect(m[bus]); wet.connect(m[bus + "Hall"]);
    dry.gain.value = wet.gain.value = level(o.vol);
    for (const track of Object.keys(song.mix)) {
      const [, vol, place, room] = song.mix[track], g = a.createGain(), send = a.createGain();
      g.gain.value = vol; send.gain.value = room;
      let tail = g;
      if (a.createStereoPanner) { tail = a.createStereoPanner(); tail.pan.value = place; g.connect(tail); }
      tail.connect(dry); tail.connect(send); send.connect(wet);
      strips[track] = g;
    }

    function sound(n, at, e) {
      const src = a.createBufferSource(), g = a.createGain(), drum = SoundInstruments.isDrum(n.inst);
      src.buffer = e.buf;
      src.playbackRate.value = drum ? 1 : rate * Math.pow(2, (n.midi - e.midi) / 12);
      src.connect(g); g.connect(strips[n.track]);
      src.start(at);
      if (drum) g.gain.value = n.v;
      else {
        const i = SoundInstruments.BAND[n.inst], len = n.d / rate, attack = Math.min(i.a, len * 0.6), off = at + len + (i.ring || 0);
        if (e.end) { src.loop = true; src.loopStart = e.start; src.loopEnd = e.end; }
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(n.v, at + attack);
        g.gain.setTargetAtTime(0, off, i.rel / 3);
        src.stop(off + i.rel * 2);
      }
      sounding.add(src);
      src.onended = () => { sounding.delete(src); g.disconnect(); };
    }
    const self = {
      song, keys,
      /** Book every note up to context time `until`. */
      book(until) {
        const now = a.currentTime;
        if (t0 == null) {
          t0 = now + 0.06;
          if (o.fadeIn) for (const g of [dry, wet]) { g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(level(o.vol), t0 + o.fadeIn); }
        }
        late = late.filter(([n, at]) => {
          const e = peek(noteKey(n));
          if (e && at > now) sound(n, at, e);
          return !e && at > now;
        });
        for (;;) {
          if (next >= song.notes.length) {
            if (!song.loops) break;
            base += song.length - song.loopAt; next = 0;
            while (song.notes[next].t < song.loopAt - 1e-6) next++;
          }
          const n = song.notes[next], at = t0 + (base + n.t - from) / rate;
          if (at > until) break;
          next++;
          if (at < now - 0.02) continue; // the page was asleep: carry on from here
          const e = peek(noteKey(n));
          if (e) sound(n, Math.max(at, now), e); else { late.push([n, at]); fetchSound(noteKey(n), true); }
        }
        return song.loops || now < t0 + (song.length + 1.2) / rate;
      },
      position() {
        if (t0 == null) return from;
        const p = from + Math.max(0, a.currentTime - t0) * rate;
        return p < song.length ? p : song.loopAt + (p - song.length) % (song.length - song.loopAt);
      },
      retune(vol, place) {
        for (const g of [dry, wet]) ease(g.gain, level(vol), 0.25);
        if (pan && place != null) pan.pan.value = clamp(Number(place) || 0, -1, 1);
      },
      stop(seconds) {
        if (ended) return; ended = true;
        players.delete(self);
        const quiet = a.state !== "running" || !seconds;
        if (!quiet) for (const g of [dry, wet]) ease(g.gain, 0, seconds);
        setTimeout(() => {
          for (const src of sounding) { try { src.stop(); } catch (e) { /* already over */ } }
          out.disconnect(); wet.disconnect();
        }, quiet ? 0 : seconds * 1000 + 60);
      },
    };
    return self;
  }

  function tick() {
    for (const p of players) {
      // Before the first touch the clock stands still, so a song waits at its first note.
      if (!p.book(actx.currentTime + 1.4) && p === jingle) endJingle(0.1);
    }
    if (!players.size) { clearInterval(ticker); ticker = null; }
  }
  function launch(p) {
    players.add(p);
    if (!ticker) ticker = setInterval(tick, 100); // background tabs slow this to 1 s; notes are booked 1.4 s ahead
    p.book(actx.currentTime + 0.4);
  }
  /** Resolves once everything a song needs in its first seconds is ready. */
  function warm(song, from) {
    const now = [];
    for (const [key, t] of songKeys(song)) {
      const p = fetchSound(key);
      if (t < 2 || from) now.push(p);
    }
    return Promise.all(now);
  }

  // ---------- jingles ----------
  let jingle = null, jingleAsk = 0;
  function playJingle(name, o) {
    const song = SoundSongs.compile(name, true); if (!song) return;
    ctx();
    if (silentYet()) return;
    const ask = ++jingleAsk;
    warm(song, true).then(() => {
      if (ask !== jingleAsk) return;
      if (jingle) jingle.stop(0.12);
      jingle = createPlayer(mix, song, "me", o || {});
      ease(mix.duck.gain, 0.16, 0.15);
      launch(jingle);
    }).catch(() => {});
  }
  function endJingle(seconds) {
    jingleAsk++;
    if (!jingle) return;
    jingle.stop(seconds); jingle = null;
    ease(mix.duck.gain, 1, 0.8);
  }

  // ---------- music ----------
  let tune = null, tuneAsk = 0; // the built-in song now playing
  const FADE = 700;
  function endTune(fadeMs) {
    tuneAsk++;
    if (tune) { tune.stop((fadeMs == null ? FADE : Math.max(0, Number(fadeMs) || 0)) / 1000); tune = null; }
  }
  const Music = {
    enabled: true,
    current: null,
    /** fadeMs: crossfade time. opts: vol / pitch / pan / seek (seconds). */
    play(name, fadeMs, opts) {
      if (!this.enabled) { this.current = name; return; }
      // Recorded and imported music: the deck plays it, and only one of the two ever does.
      const deck = window.AtlasAudioDeck;
      if (typeof name === "string" && (name.startsWith("asset:") || SoundSongs.recording(name))) {
        if (name === this.current && !opts) return;
        endTune(fadeMs);
        this.current = name;
        if (deck) deck.playBgm(name, Object.assign({ fadeMs: fadeMs }, opts || {}));
        return;
      }
      if (name === this.current && SoundSongs.isTheme(name)) {
        if (opts && tune) tune.retune(opts.vol, opts.pan);
        return;
      }
      this.stop(fadeMs);
      this.current = name;
      if (!SoundSongs.isTheme(name)) return;
      try {
        ctx();
        const song = SoundSongs.compile(name), o = opts || {}, ask = tuneAsk;
        const fadeIn = fadeMs > 0 ? fadeMs / 1000 : o.seek ? 0.6 : 0;
        warm(song, o.seek).then(() => {
          if (ask !== tuneAsk) return; // stopped or replaced while getting ready
          tune = createPlayer(mix, song, "bgm", Object.assign({}, o, { fadeIn }));
          launch(tune);
        }).catch(() => {});
      } catch (e) { /* audio unavailable */ }
    },
    stop(fadeMs) {
      endTune(fadeMs);
      if (window.AtlasAudioDeck) window.AtlasAudioDeck.stopBgm({ fadeMs });
      this.current = null;
    },
    /** Seconds into the current song, or null: pass it back as opts.seek to pick up there. */
    position() {
      if (tune) return tune.position();
      const deck = window.AtlasAudioDeck, at = deck && deck.bgmPosition ? deck.bgmPosition() : null;
      return at && at.key === this.current ? at.pos : null;
    },
    setEnabled(on) {
      this.enabled = on;
      if (!on) { const c = this.current; this.stop(); this.current = c; }
      else if (this.current) { const c = this.current; this.current = null; this.play(c); }
    },
  };

  /** Render the first `seconds` of a song, effect or background sound to an AudioBuffer,
   *  exactly as the game plays it (used for tests and the starter pack). */
  async function renderToBuffer(name, seconds, jingle) {
    const song = SoundSongs.compile(name, jingle);
    if (!song) return (await fetchSound(SoundAmbience.has(name) ? "amb|" + name : "se|" + name + "|0")).buf;
    const len = seconds || song.length + (song.loops ? 0 : 1.6);
    const off = new OfflineAudioContext(2, Math.ceil(len * SoundCore.SR), SoundCore.SR);
    await warm(song, true);
    const p = createPlayer(buildMixer(off), song, song.loops ? "bgm" : "me", {});
    // Book as the game does, a little ahead: thousands of waiting notes render very slowly.
    const step = 1;
    for (let t = step; t < len; t += step) off.suspend(t).then(() => { p.book(t + step + 0.4); off.resume(); });
    p.book(step + 0.4);
    return off.startRendering();
  }

  return {
    play, playAt, stopSe, playJingle, tone, noise, prepare, Music, getBuses, renderToBuffer,
    setMasterVolume, setBgmVolume, setBgsVolume, setSeVolume,
    THEMES: SoundSongs.THEMES.concat(SoundSongs.RECORDINGS).map((t) => t.key),
    THEME_LIST: SoundSongs.THEMES, RECORDINGS: SoundSongs.RECORDINGS, recording: SoundSongs.recording, JINGLES: SoundSongs.JINGLES, SOUNDS: SoundEffects.CATALOG, AMBIENCE: SoundAmbience.CATALOG,
    /** Is this the name of a built-in effect or jingle? */
    isBuiltin: (name) => SoundEffects.has(name) || SoundSongs.isJingle(name),
    /** A built-in background sound as a loopable buffer (the deck plays it). */
    ambience: (key) => (SoundAmbience.has(key) ? fetchSound("amb|" + key, true).then((e) => e && e.buf) : Promise.resolve(null)),
  };
})();
const Music = Sfx.Music;
if (typeof window !== "undefined") {
  window.Sfx = Sfx;
  window.Music = Music;
}
