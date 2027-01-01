/* RPGAtlas — src/engine/scenes/shop.ts
   The shop scene, extracted verbatim from the js/engine.js monolith (Phase 1
   Stage B): buy (stock from the shop command's goods list, 99-cap and gold
   gating), sell (half price, everything owned across item/weapon/armor),
   and the running gold line. Logic unchanged.
   Project Beacon MP3·A: the session optionally records each buy/sell line as
   a protocol ShopTransaction (the directive reply's transcript) — recording
   only, mutations untouched — and applyShopTranscript below is the WORLD-side
   application a real remote session's reply goes through (A6/C3: re-validated
   line-by-line against authoritative stock/wallet; never called in loopback,
   where the session's live lines are already the authoritative writes).
   GPL-3.0-or-later. */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say } from "../../shared/words.js";
import { RA } from "../../shared/deps.js";
import { el, esc, sysSe } from "../util.js";
import { showList } from "../ui-stack.js";
import { ctx } from "../state/engine-context.js";
import {
  G, dbFor, invCount, addInv, currencyBalance, addCurrency, currencyName,
} from "../state/game-state.js";
import { iconEntryHtml } from "./menus.js";
import { gearRow, whatItDoes } from "./item-info.js";
import { placeFaces } from "./menu-frame.js";
import type { ShopGood, ShopTransaction } from "../../shared/net/protocol.js";
import { MAX_SHOP_TRANSACTIONS } from "../../shared/net/protocol.js";
import { partRules, type PartChoice, type PartKind } from "../../shared/gear-parts.js";
import { forgetUnused, rollPiece } from "../state/made-gear.js";
import { playTime } from "../state/play-time.js";
import { rnd } from "../util.js";

/** One special piece on offer. `line` = it stands in for that line of the goods, and
 *  another like it follows when it is sold; the others are there only once. */
interface StockPiece { k: PartKind; id: number; line?: number; how?: PartChoice }
interface Stock { at: number; goods: StockPiece[] }
let stock: Stock | null = null;
/** Lines of the goods that ask for a prefix or suffix of their own. */
const asks = (gd: any): boolean => !!gd.parts && gd.parts !== "plain";

/** Before a shop opens: the special pieces it has, kept from the last visit until it
 *  is time for new ones. `special` = { count, every }: how many besides the goods, and
 *  after how many minutes of play there are others (0 = every visit, -1 = never). */
export function openStock(c: any, eventId: number): void {
  const goods: any[] = c.goods || [], count = Number(c.special && c.special.count) || 0;
  stock = null;
  if (!partRules(ctx.proj) || !(count > 0 || goods.some(asks))) return;
  const all: Record<string, Stock> = (G.shopStock = G.shopStock || {});
  const key = G.mapId + ":" + eventId + ":" + count + ":" + goods.map((g) => g.kind[0] + g.id + (g.parts ? JSON.stringify(g.parts) : "")).join(",");
  const every = Number(c.special && c.special.every) || 0, old = all[key];
  if (old && (every < 0 || (every > 0 && playTime() - old.at < every * 60))) { stock = old; return; }
  delete all[key];
  forgetUnused();
  const fresh: Stock = { at: playTime(), goods: [] };
  goods.forEach((g, line) => { if (asks(g)) fresh.goods.push({ k: g.kind, id: rollPiece(g.kind, g.id, g.parts), line, how: g.parts }); });
  for (let tries = 0, left = goods.length ? count : 0; left > 0 && tries < count * 6; tries++) {
    const g = goods[rnd(goods.length)], id = rollPiece(g.kind, g.id, "always");
    if (id === g.id || fresh.goods.some((x) => x.k === g.kind && x.id === id)) continue;
    fresh.goods.push({ k: g.kind, id });
    left--;
  }
  stock = all[key] = fresh;
}

/** Beside the goods: what the lit one does, and who in the party it is for. */
function goodsPanel(goods: () => { kind: string; e: any }[]) {
  const box = el("div", "mn-panel shop-info");
  return {
    side: box,
    onSelect(at: number) {
      const it = goods()[at];
      box.style.visibility = it ? "" : "hidden";
      if (!it) return;
      const { kind, e } = it, what = whatItDoes(kind, e);
      const rows = kind === "item" ? [] : G.party.map((a: any) => gearRow(a, kind as any, e));
      box.innerHTML = '<div class="mn-intro"><div class="mn-name">' + iconEntryHtml(e) + "</div>" +
        (e.desc ? "<p>" + esc(e.desc) + "</p>" : "") + (what && what !== e.desc ? '<p class="mn-small">' + esc(what) + "</p>" : "") + "</div>" +
        (rows.length ? '<div class="mn-heading">' + say("Who can wear it") + "</div>" + rows.map((r: { html: string; dim: boolean }) => '<div class="shop-hero' + (r.dim ? " dim" : "") + '">' + r.html + "</div>").join("") : "");
      placeFaces(box);
    },
  };
}

export const Shop: any = {
  async run(goods: any, currencyId?: any, onTransaction?: (line: ShopTransaction) => void) {
    const here = stock; // only for this visit
    stock = null;
    // Wallet-currency shops (currencyId ≥ 2) trade in that Currency Types
    // balance and label amounts with the list entry's name ("50 Gems"). The
    // classic path (absent/0/1) renders byte-identically to the pre-wallet
    // shop: "Gold: <n> <system.currency>".
    const cid = Number(currencyId) || 0;
    const wallet = cid > 1;
    const unit = wallet ? currencyName(cid) : ctx.proj.system.currency;
    const goldLine = () => wallet
      ? unit + ": " + currencyBalance(cid)
      : say("Gold: {gold} {currency}", { gold: G.gold, currency: ctx.proj.system.currency });
    while (true) {
      const i = await showList(
        [{ label: say("Buy") }, { label: say("Sell") }, { label: say("Leave") }],
        { title: say("Shop — {goldLine}", { goldLine: goldLine() }), className: "shopwin" },
      );
      if (i < 0 || i === 2) return;
      let at = 0; // stay on the same line for the next one
      if (i === 0) {
        while (true) {
          const standIn = (line: number) => here && here.goods.find((x) => x.line === line);
          const entries = [
            ...goods.map((gd: any, line: number) => { const own = standIn(line); return own ? { gd: { kind: own.k, id: own.id }, own } : { gd }; }),
            ...(here ? here.goods.filter((x) => x.line == null) : []).map((own, i) => ({ gd: { kind: own.k, id: own.id }, own, group: i ? undefined : say("Special pieces") })),
          ].map((x: any) => ({ ...x, e: RA.byId(dbFor(x.gd.kind), x.gd.id) })).filter((x: any) => x.e);
          const bi = await showList(
            entries.map(({ gd, e, group }: any) => ({
              ...(group ? { group } : {}),
              html:
                iconEntryHtml(e) +
                ' <span class="cnt">' +
                e.price +
                " " +
                unit +
                " · " + say("own") + " ×" +
                invCount(gd.kind, gd.id) +
                "</span>",
              disabled: currencyBalance(cid) < e.price || invCount(gd.kind, gd.id) >= 99,
            })),
            { title: say("Buy — {goldLine}", { goldLine: goldLine() }), className: "shopwin shopgoods", start: at, ...goodsPanel(() => entries.map(({ gd, e }: any) => ({ kind: gd.kind, e }))) },
          );
          if (bi < 0) break;
          at = bi;
          const { gd, e, own } = entries[bi];
          addCurrency(cid, -e.price);
          addInv(gd.kind, gd.id, 1);
          if (own && here) {
            if (own.line == null) here.goods.splice(here.goods.indexOf(own), 1);
            else own.id = rollPiece(own.k, goods[own.line].id, own.how);
          } else if (onTransaction) onTransaction({ op: "buy", itemType: gd.kind, id: gd.id, count: 1 });
          sysSe("shop");
        }
      } else {
        while (true) {
          const owned: { kind: string; e: any }[] = [];
          for (const kind of ["item", "weapon", "armor"]) {
            for (const idStr of Object.keys(G.inv[kind])) {
              const e = RA.byId(dbFor(kind), +idStr);
              if (e && !e.keyItem) owned.push({ kind, e }); // the story still needs those
            }
          }
          if (!owned.length) {
            await ctx.showMessage("", say("Nothing to sell."));
            break;
          }
          const si = await showList(
            owned.map(({ kind, e }: any) => ({
              html:
                iconEntryHtml(e) +
                ' <span class="cnt">×' +
                invCount(kind, e.id) +
                " · " +
                Math.floor(e.price / 2) +
                " " +
                unit +
                "</span>",
            })),
            { title: say("Sell — {goldLine}", { goldLine: goldLine() }), className: "shopwin shopgoods", start: at, ...goodsPanel(() => owned) },
          );
          if (si < 0) break;
          at = si;
          const { kind, e } = owned[si];
          addInv(kind, e.id, -1);
          addCurrency(cid, Math.floor(e.price / 2));
          if (onTransaction) onTransaction({ op: "sell", itemType: kind as any, id: e.id, count: 1 });
          sysSe("shop");
        }
      }
    }
  },
};

/** Map a shop command's goods list to the wire shape (Beacon MP3·A). The
 *  price is the database's — the wire copy is informational (a client's shop
 *  UI reads its own project db; the world validates against the db too), so a
 *  stale/hostile price on the wire can never change what anything charges. */
export function wireShopGoods(goods: any): ShopGood[] {
  return (goods || []).map((gd: any) => ({
    itemType: gd.kind,
    id: gd.id,
    price: Number((RA.byId(dbFor(gd.kind), gd.id) || {}).price) || 0,
  }));
}

/** WORLD-side application of a shop directive reply's transcript (A6/C3.2c):
 *  every line replays against the authoritative goods list, database prices,
 *  wallet and inventory — illegal lines (not stocked, can't afford, over the
 *  99 cap, nothing to sell) are voided unit-by-unit, legal ones apply through
 *  the same helpers the solo shop UI uses. Prices are static, so an honest
 *  client's transcript reproduces its session exactly. Loopback never calls
 *  this (localEcho — the session's lines already applied by reference). */
export function applyShopTranscript(goods: any, currencyId: any, transactions: ShopTransaction[]): void {
  const cid = Number(currencyId) || 0;
  const offered = new Set((goods || []).map((gd: any) => gd.kind + ":" + gd.id));
  for (const line of (transactions || []).slice(0, MAX_SHOP_TRANSACTIONS)) {
    if (!line || (line.op !== "buy" && line.op !== "sell")) continue;
    const e = RA.byId(dbFor(line.itemType), line.id);
    if (!e) continue;
    const count = Math.min(Number(line.count) || 0, 99);
    if (line.op === "buy") {
      if (!offered.has(line.itemType + ":" + line.id)) continue;
      for (let i = 0; i < count; i++) {
        if (currencyBalance(cid) < e.price || invCount(line.itemType, line.id) >= 99) break;
        addCurrency(cid, -e.price);
        addInv(line.itemType, line.id, 1);
      }
    } else {
      for (let i = 0; i < count; i++) {
        if (invCount(line.itemType, line.id) <= 0) break;
        addInv(line.itemType, line.id, -1);
        addCurrency(cid, Math.floor(e.price / 2));
      }
    }
  }
}
