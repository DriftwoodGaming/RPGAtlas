/* RPGAtlas - runtime/messages.js
   Message text conversion, rich text, typewriter behavior, and message windows.

   Project Compass M2·B brought the message system to RPG Maker MZ/MV escape-code
   parity: substitution codes (\v \n \p \g), a relative-size stack (\{ \}), the
   inline gold badge (\$), the treasure codes (\item \weapon \armor \skill \gold:
   the icon and the name of something), the MZ position/size extras (\px \py \fs), and the
   pacing/flow codes (\. \| \! \> \< \^) which the typewriter honours as it types.
   Color (\c), icons (\i) and the [b]/[i]/[u]/[s]/[color]/[size] tags are drawn here
   too; \input[..] comes from the engine input module. The window's position and
   background options are at the end.
   GPL-3.0-or-later (see LICENSE). */

function createMessageSystem(deps) {
  const {
    Assets,
    RA,
    el,
    esc,
    getPlugins,
    getProject,
    getState,
    getUiLayer,
    pushUI,
    removeUI,
    colorOfCode, // ("3") => the color behind \c[3]
    drawsLooks, // optional: () => false while \c, \i and the tags are switched off in this game
    voiceFor, // optional: (opts) => a function told what has just appeared, or null (text-sound.ts)
  } = deps;

  // Typewriter reveal speed (visible chars per 16ms tick), set from the Options menu's
  // Text Speed row. A large value (e.g. 9999) reveals the whole line on the first tick.
  let revealStep = 2;
  function setTextSpeed(step) {
    revealStep = step > 0 ? step : 2;
  }

  // Base message font size the \{ / \} relative-size stack and \fs step from.
  const MSG_BASE_SIZE = 18;
  const SIZE_STEP = 6;

  // Stand-ins for a backslash and a bracket that are only themselves, while the
  // codes are worked out. Control characters that never appear in real text.
  const BSLASH = String.fromCharCode(1);
  const BRACKET = String.fromCharCode(3);
  /** A name is never a code, whatever its player typed: "\c[2]" stays as it is. */
  const literal = (text) => String(text).split("\\").join(BSLASH).split("[").join(BRACKET);

  // --- Text substitution codes (\v \n \p \g) → plain text ------------------
  /** What a hero is called now: in the party, or since they were last renamed. */
  function heroName(id) {
    const state = getState();
    const member = (state.party || []).find((a) => a.actorId === id);
    if (member && member.name) return member.name;
    if (state.heroNames && state.heroNames[id]) return state.heroNames[id];
    const actor = getProject().actors.find((a) => a.id === id);
    return actor ? actor.name : "";
  }
  function partyMemberName(n) {
    const member = (getState().party || [])[n - 1];
    return member ? member.name || heroName(member.actorId) : "";
  }
  // --- Treasure codes: \item[n] \weapon[n] \armor[n] \skill[n] and \gold[n] -------
  // The picture and the name of something from the Database, or a coin and an amount.
  // PIC marks where a picture goes while the text is escaped; the name is plain text.
  const PIC = String.fromCharCode(2);
  const picture = (icon) => (icon == null ? "" : PIC + icon + PIC);
  const PRIZES = { item: "items", weapon: "weapons", armor: "armors", skill: "skills" };
  function goldText(n) {
    return picture(RA && RA.iconNamed && RA.iconNamed("Gold Coin")) + n + " " + getProject().system.currency;
  }
  function prizeText(kind, id) {
    const what = (getProject()[PRIZES[kind.toLowerCase()]] || []).find((entry) => entry.id === id);
    return what ? picture(what.icon) + what.name : "";
  }
  const drawPictures = (html) => html.replace(new RegExp(PIC + "(\\d+)" + PIC, "g"), (_, n) => Assets.iconHtml(+n, "msg-icon"));

  function convertCodes(s, name) {
    const project = getProject();
    const state = getState();
    let text = String(s);
    // \v[\v[1]] reads the variable whose number is in variable 1.
    for (let i = 0; i < 9 && /\\v\[\d+\]/i.test(text); i++) text = text.replace(/\\v\[(\d+)\]/gi, (_, n) => String(state.vars[+n] || 0));
    return text
      .replace(/\\gold\[(\d+)\]/gi, (_, n) => goldText(n))
      .replace(/\\n\[(\d+)\]/gi, (_, n) => name(heroName(+n)))
      .replace(/\\p\[(\d+)\]/gi, (_, n) => name(partyMemberName(+n)))
      .replace(/\\g/gi, () => state.gold + " " + project.system.currency)
      .replace(/\\(item|weapon|armor|skill)\[(\d+)\]/gi, (_, kind, n) => prizeText(kind, +n));
  }
  const convertText = (s) => convertCodes(s, String);

  // --- Sizes: \fs[n] sets one, \{ and \} step up and down from it ------------
  const sizeTag = (px) => '<span style="font-size:' + Math.max(8, Math.min(40, px)) + 'px">';
  // A running level (each \{ +1, \} -1) rendered as <span>s of that font size.
  // Runs on already-esc'd text, where { and } survive untouched.
  function sizeCodes(s) {
    let level = 0, base = 0, open = false, out = "", last = 0, m;
    const re = /\\(?:([{}])|fs\[(\d+)\])/gi;
    while ((m = re.exec(s))) {
      out += s.slice(last, m.index);
      last = re.lastIndex;
      if (open) { out += "</span>"; open = false; }
      if (m[1]) level = Math.max(-2, Math.min(4, level + (m[1] === "{" ? 1 : -1)));
      else { base = +m[2]; level = 0; }
      if (level !== 0 || base) {
        out += sizeTag((base || MSG_BASE_SIZE) + level * SIZE_STEP);
        open = true;
      }
    }
    out += s.slice(last);
    if (open) out += "</span>";
    return out;
  }

  // --- The rest of the escape codes (post-esc, pre-plugin) ------------------
  // \fs[n] font size · \px/\py position (not modeled → stripped) · \{ \} size ·
  // \$ inline gold · pacing markers (\. \| \! \> \< \^) the typewriter reads.
  // Note esc() turned \> \< into \&gt; \&lt;, so match those forms.
  function applyMsgControls(html) {
    html = sizeCodes(html.replace(/\\p[xy]\[-?\d+\]/gi, ""));
    html = html.replace(/\\\$/g, () => {
      const state = getState(), project = getProject();
      return '<span class="msg-gold">' + esc(state.gold + " " + project.system.currency) + "</span>";
    });
    return html
      .replace(/\\\./g, '<span class="msg-ctl" data-wait="15"></span>')
      .replace(/\\\|/g, '<span class="msg-ctl" data-wait="60"></span>')
      .replace(/\\!/g, '<span class="msg-ctl" data-btn="1"></span>')
      .replace(/\\&gt;/g, '<span class="msg-ctl" data-instant="1"></span>')
      .replace(/\\&lt;/g, '<span class="msg-ctl" data-instant="0"></span>')
      .replace(/\\\^/g, '<span class="msg-ctl" data-nowait="1"></span>');
  }

  // --- Looks: \c[..], [color], [size], [b], [i], [u], [s] ---------------------
  // The codes may overlap in any order: each one ends only what it started.
  const CODE = /\\c\[([^\]]*)\]|\[(\/?)(b|i|u|s|color|size)(?:=([^\]]*))?\]/i;
  const TAG = /<(\/?)([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/i;
  const ANY = new RegExp(CODE.source + "|" + TAG.source, "gi");
  const EMPTY_TAG = /^(?:img|br|hr|wbr|input)$/i;

  // "3" is a palette colour, "#f80" and "f80" a hex one, "gold" a name.
  function colorOf(code) {
    code = code.trim();
    if (/^\d{1,2}$/.test(code)) return colorOfCode(code);
    if (/^#?(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(code)) return code[0] === "#" ? code : "#" + code;
    return /^[a-z]+$/i.test(code) ? code : "";
  }
  // Where the tag that opened just before "from" ends, or -1.
  function endOfTag(s, from, name) {
    const tags = new RegExp(TAG.source, "gi");
    tags.lastIndex = from;
    for (let m, depth = 1; (m = tags.exec(s)); ) {
      if (m[2].toLowerCase() !== name.toLowerCase() || /\/$/.test(m[3])) continue;
      depth += m[1] ? -1 : 1;
      if (!depth) return tags.lastIndex;
    }
    return -1;
  }

  // Walks through the text and remembers which looks are on. Every stretch of
  // text gets one <span> with all of them, so the tags always nest properly
  // and [/b] can never end a colour.
  function looks(s) {
    const on = []; // {kind, value}, the newest last
    const codes = new RegExp(ANY.source, "gi");
    let out = "", run = "", last = 0, m;
    function style() {
      let color = "", size = "", bold = "", italic = "", under = "", strike = "";
      for (const look of on) {
        if (look.kind === "c" || look.kind === "color") color = look.value || color;
        else if (look.kind === "size") size = look.value;
        else if (look.kind === "b") bold = "font-weight:700";
        else if (look.kind === "i") italic = "font-style:italic";
        else if (look.kind === "u") under = " underline";
        else if (look.kind === "s") strike = " line-through";
        else { // a tag from somewhere else, opened later: its own size and colour count
          if (/font-size/i.test(look.value)) size = "";
          if (/(?:^|[;"'\s])color\s*:/i.test(look.value)) color = "";
        }
      }
      return [color && "color:" + color, size && "font-size:" + size, bold, italic,
        (under || strike) && "text-decoration:" + (under + strike).trim()].filter(Boolean).join(";");
    }
    function flush() {
      const css = run && style();
      out += css ? '<span style="' + css + '">' + run + "</span>" : run;
      run = "";
    }
    function end(kind) {
      for (let i = on.length - 1; i >= 0; i--) if (on[i].kind === kind) { on.splice(i, 1); return; }
    }
    while ((m = codes.exec(s))) {
      run += s.slice(last, m.index);
      last = codes.lastIndex;
      const kind = (m[3] || "").toLowerCase(), value = m[4];
      if (m[1] != null) { // \c[..]
        flush();
        end("c");
        const color = m[1] === "0" ? "" : colorOf(m[1]);
        if (color) on.push({ kind: "c", value: color });
      } else if (kind) {
        const needsValue = kind === "color" || kind === "size";
        if (m[2] && value == null) { flush(); end(kind); }
        else if (m[2] || needsValue !== (value != null) || (kind === "size" && !/^\d+$/.test(value))
          // "Press [S]" is a key, not a code: these two need their other half.
          || ((kind === "u" || kind === "s") && s.toLowerCase().indexOf("[/" + kind + "]", last) < 0)) run += m[0];
        else {
          flush();
          on.push({ kind: kind, value: kind === "color" ? colorOf(value) : kind === "size" ? Math.max(8, Math.min(40, +value)) + "px" : "" });
        }
      } else { // a tag that was in the text already
        const close = m[5], name = m[6], rest = m[7];
        if (!close && (EMPTY_TAG.test(name) || /\/$/.test(rest))) { run += m[0]; continue; }
        const stop = close ? -1 : endOfTag(s, last, name);
        if (stop > 0 && !CODE.test(s.slice(last, stop))) { // nothing of ours inside: keep it in one piece
          run += s.slice(m.index, stop);
          codes.lastIndex = last = stop;
          continue;
        }
        flush();
        if (close) end("tag"); else on.push({ kind: "tag", value: rest });
        out += m[0];
      }
    }
    run += s.slice(last);
    flush();
    return out;
  }
  const iconCodes = (html) => html.replace(/\\i\[(\d+)\]/gi, (_, n) => Assets.iconHtml(n, "msg-icon"));

  // "\\" is a backslash and "\[" a bracket, and neither starts a code. They are
  // put back last, when nothing looks for codes any more.
  function richText(s) {
    const protectedStr = String(s).split("\\\\").join(BSLASH).split("\\[").join(BRACKET);
    let html = esc(convertCodes(protectedStr, literal));
    html = applyMsgControls(html);
    if (!drawsLooks || drawsLooks()) html = iconCodes(looks(html));
    for (const fn of getPlugins().textProcessors) {
      try {
        html = fn(html);
      } catch (error) {
        console.error("Text processor failed:", error);
      }
    }
    return drawPictures(html).split(BSLASH).join("\\").split(BRACKET).join("[");
  }

  // Build the typewriter over `html`. Text characters and \i / \input icons are
  // revealable units; .msg-ctl spans are zero-width control markers recorded with
  // the unit index they sit at, so showMessage can pause/skip/instant as it types.
  // The part not typed yet still takes up its room, unseen (.msg-rest), so the
  // window has its final size from the first letter and no word jumps to the next
  // line while it is being typed. It is drawn by CSS, so textContent only ever
  // holds what the player can read.
  function makeTypewriter(container, html) {
    container.innerHTML = html;
    const nodes = [];
    const controls = [];
    let count = 0;
    (function walk(node) {
      for (const child of Array.from(node.childNodes)) {
        if (child.nodeType === 3) {
          const rest = el("span", "msg-rest");
          rest.dataset.rest = child.nodeValue;
          nodes.push({ node: child, full: child.nodeValue, rest, shown: 0 });
          count += child.nodeValue.length;
          child.nodeValue = "";
          node.insertBefore(rest, child.nextSibling);
        } else if (child.nodeType === 1 && child.classList.contains("msg-icon")) {
          nodes.push({ node: child, icon: true });
          count += 1;
          child.style.visibility = "hidden";
        } else if (child.nodeType === 1 && child.classList.contains("msg-ctl")) {
          const c = { index: count };
          if (child.dataset.wait) c.wait = +child.dataset.wait;
          if (child.dataset.btn) c.btn = true;
          if (child.dataset.instant != null) c.instant = child.dataset.instant === "1";
          if (child.dataset.nowait) c.nowait = true;
          controls.push(c);
        } else {
          walk(child);
        }
      }
    })(container);

    function type(entry, n) {
      // Never half of a character that takes two places, like an emoji.
      if (n && n < entry.full.length && /[\ud800-\udbff]/.test(entry.full[n - 1])) n--;
      if (entry.shown === n) return;
      entry.shown = n;
      entry.node.nodeValue = entry.full.slice(0, n);
      entry.rest.dataset.rest = entry.full.slice(n);
    }

    const letters = nodes.map((entry) => (entry.icon ? " " : entry.full)).join("");
    return {
      total: count,
      controls,
      textBetween: (from, to) => letters.slice(from, to),
      reveal(pos) {
        let remaining = pos;
        for (const entry of nodes) {
          if (entry.icon) {
            entry.node.style.visibility = remaining > 0 ? "" : "hidden";
            if (remaining > 0) remaining--;
          } else {
            const n = Math.min(remaining, entry.full.length);
            type(entry, n);
            remaining -= n;
          }
        }
      },
    };
  }

  // Lay an authored message rectangle (HUD Designer) over the classic top /
  // middle / bottom places. A window that shrinks stays inside the rectangle:
  // centred across it, and resting on whichever screen edge it is nearest.
  function placeInRectangle(win, layout, fitW, fitH) {
    const style = win.style;
    win.classList.add("msg-custom-layout");
    style.left = layout.x + "%";
    style.right = fitW ? 100 - layout.x - layout.w + "%" : "auto";
    if (!fitW) style.width = layout.w + "%";
    if (fitH) {
      const middle = layout.y + layout.h / 2;
      style.top = layout.y + "%";
      style.bottom = 100 - layout.y - layout.h + "%";
      style.marginTop = middle < 40 ? "0" : "auto";
      style.marginBottom = middle > 60 ? "0" : "auto";
    } else {
      style.top = layout.y + "%";
      style.bottom = "auto";
      style.height = layout.h + "%";
      style.marginTop = style.marginBottom = "0";
    }
    style.padding = layout.padding + "px";
    style.textAlign = layout.textAlign || "left";
  }

  // Build one message window inside `layer`, with nothing typed yet. The game and
  // the editor's Show Text preview both draw their windows here.
  // opts: background, position, shrinkWidth, shrinkHeight. The engine's own notes
  // ("Game saved…") pass no opts and get a window that fits their words.
  function buildMessage(layer, name, text, face, opts) {
    opts = opts || { shrinkWidth: true, shrinkHeight: true };
    const win = el("div", "win msgwin");
    // Window backdrop (RM 101 background): 0 window, 1 dim, 2 transparent.
    const bg = Number(opts.background) || 0;
    if (bg === 1) win.classList.add("msg-dim");
    else if (bg === 2) win.classList.add("msg-transparent");
    // Window position (RM 101): 0 top, 1 middle, 2 bottom (default).
    const posv = opts.position == null ? 2 : Number(opts.position);
    if (posv === 0) win.classList.add("msg-top");
    else if (posv === 1) win.classList.add("msg-mid");
    const fitW = !!opts.shrinkWidth, fitH = !!opts.shrinkHeight;
    if (fitW) win.classList.add("msg-fit-w");
    if (fitH) {
      win.classList.add("msg-fit-h");
      text = String(text).replace(/\s+$/, ""); // empty lines at the end are not text
    }

    // Visual UI/HUD Designer: an enabled authored rectangle replaces the
    // classic top/middle/bottom geometry. Normalize at this runtime boundary
    // too, so exported and already-current legacy projects stay tolerant.
    const project = getProject();
    const rawHud = project && project.system && project.system.hudDesign;
    const hud = RA && RA.normalizeHudDesign ? RA.normalizeHudDesign(rawHud) : rawHud;
    const layout = hud && hud.messageWindow;
    if (layout && layout.enabled) placeInRectangle(win, layout, fitW, fitH);

    let nameBox = null;
    if (name) {
      nameBox = el("div", "msg-name");
      nameBox.innerHTML = richText(name);
      win.appendChild(nameBox);
      win.classList.add("has-name");
    }

    const faceIndex = face ? Assets.charsetIndex(face) : -1;
    if (faceIndex >= 0) {
      const portrait = el("div", "msg-face");
      portrait.appendChild(Assets.faceCanvas(faceIndex));
      win.appendChild(portrait);
      win.classList.add("has-face");
    }

    const body = el("div", "msg-text");
    win.appendChild(body);
    const typewriter = makeTypewriter(body, richText(text));
    layer.appendChild(win);
    // The name box hangs outside the window, so a short line has to make room for it.
    if (fitW && nameBox) win.style.minWidth = nameBox.offsetWidth + 24 + "px";
    return { win, typewriter };
  }

  function showMessage(name, text, face, opts) {
    return new Promise((resolve) => {
      const { win, typewriter } = buildMessage(getUiLayer(), name, text, face, opts);
      const controls = typewriter.controls || [];
      const noWait = controls.some((c) => c.nowait);
      let pos = 0;
      let typing = true;
      let instant = false;
      let tick = 0;
      let waitTick = 0;
      let btnWait = false;
      let fired = 0;
      // The sound of the letters. Text that appears all at once, or that the player
      // skips, makes none.
      const talk = voiceFor && opts ? voiceFor(opts) : null;

      // Fire every control at or before the current position. A wait or
      // button-wait control pauses the reveal (returns true); instant toggles
      // and the end-of-page no-wait flag just update state and continue.
      function fireControls() {
        while (fired < controls.length && controls[fired].index <= pos) {
          const c = controls[fired++];
          if (c.instant != null) instant = c.instant;
          if (c.wait) { waitTick = tick + c.wait; win.classList.add("msg-hold"); return true; }
          if (c.btn) { btnWait = true; win.classList.add("msg-hold"); return true; }
        }
        return false;
      }

      const timer = setInterval(step, 16);
      function step() {
        tick++;
        if (btnWait) return;
        if (tick < waitTick) return;
        win.classList.remove("msg-hold");
        if (fireControls()) return; // paused on a wait / button control
        const nextIdx = fired < controls.length ? controls[fired].index : typewriter.total;
        const room = nextIdx - pos;
        const stepSize = instant ? room : Math.min(revealStep, room), was = pos;
        pos = Math.min(typewriter.total, pos + Math.max(0, stepSize));
        typewriter.reveal(pos);
        if (talk && !instant && revealStep < 100) talk(typewriter.textBetween(was, pos));
        if (pos >= typewriter.total && fired >= controls.length) {
          typing = false;
          clearInterval(timer);
          win.classList.add("msg-done");
          if (noWait) finish();
        }
      }

      function finish() {
        clearInterval(timer);
        ui.onClose = null; // closing normally — the seam below has nothing to do
        removeUI(ui);
        resolve();
      }
      function advance() {
        if (btnWait) { btnWait = false; win.classList.remove("msg-hold"); return; } // \! resume
        if (typing) {
          typing = false;
          clearInterval(timer);
          for (; fired < controls.length; fired++) {
            const c = controls[fired];
            if (c.instant != null) instant = c.instant;
          }
          pos = typewriter.total;
          typewriter.reveal(pos);
          win.classList.remove("msg-hold");
          win.classList.add("msg-done");
          if (noWait) finish();
        } else {
          finish();
        }
      }

      win.addEventListener("click", advance);
      const ui = {
        el: win,
        // Torn down from outside (toTitle clearing the UI stack after a game
        // over): stop the typewriter and settle the promise, or the event that
        // is awaiting this box would hang on a window that is gone.
        onClose() {
          clearInterval(timer);
          resolve();
        },
        onKey(key) {
          if (key === "ok" || key === "cancel") advance();
        },
      };
      pushUI(ui);
    });
  }

  return { convertText, richText, makeTypewriter, buildMessage, showMessage, setTextSpeed, textCodes: { iconCodes, colorCodes: looks, bbcode: looks } };
}

window.createMessageSystem = createMessageSystem;
