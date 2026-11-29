// Deck stats for the deck view's STATS panel and the shared-deck page:
// mana curve, average mana value, type counts, and colored mana symbols
// against the lands that make each color (Ben, 2026-11-29: Moxfield's stats
// panel, built mobile first).
//
// Everything is derived from the cards cache (type_line, cmc, mana_cost,
// oracle_text, card_faces). The cache has no produced_mana column, so a land's
// colors are read from its text: "Add {G}", "any color", and basic land types.
// A fetch land like Evolving Wilds makes no mana itself, so it counts for no
// color, which is how Scryfall's own produced_mana treats it.

import { frontTypeLine, typeBucket, isMdfcLand, TYPE_ORDER, TYPE_LABEL } from "./deckTypes.js";

export const WUBRG = ["W", "U", "B", "R", "G"];
const BASIC_TYPE_COLOR = { Plains: "W", Island: "U", Swamp: "B", Mountain: "R", Forest: "G" };

// The faces a card is played as. A single-faced card is its own one face.
function faces(card) {
  return Array.isArray(card?.card_faces) && card.card_faces.length
    ? card.card_faces
    : [card ?? {}];
}

// The mana cost you pay for the card as cast: the FRONT face's cost. A split
// card (Fire // Ice) can be cast as either half, so both halves count.
function castManaCost(card) {
  if (card?.layout === "split") return faces(card).map(f => f?.mana_cost ?? "").join("");
  const f = faces(card)[0];
  return f?.mana_cost ?? (card?.mana_cost ?? "").split("//")[0];
}

// Colored mana symbols in a cost, per color. A hybrid {W/U} counts toward both
// colors (either pays it), a Phyrexian {G/P} toward its color.
export function pipsOf(cost) {
  const out = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  for (const [, sym] of (cost ?? "").matchAll(/\{([^}]+)\}/g)) {
    for (const c of WUBRG) if (sym.split("/").includes(c)) out[c] += 1;
  }
  return out;
}

// The colors a land face can make, from its type line and rules text.
// "any" = a land that makes any color (Command Tower, City of Brass…).
function landColors(face) {
  const colors = new Set();
  let any = false;
  const type = face?.type_line ?? "";
  for (const [t, c] of Object.entries(BASIC_TYPE_COLOR)) {
    if (new RegExp(`\\b${t}\\b`).test(type)) colors.add(c);
  }
  const text = face?.oracle_text ?? "";
  for (const [, clause] of text.matchAll(/\bAdd ([^.]*)/g)) {
    if (/any (?:one )?color|any type/i.test(clause)) any = true;
    for (const [, sym] of clause.matchAll(/\{([WUBRG])\}/g)) colors.add(sym);
  }
  return { colors, any };
}

// The land face of a card, if it has one: the card itself for a land, the
// back face for an MDFC whose back is a land.
function landFaceOf(card) {
  if (!card) return null;
  if (/\bLand\b/.test(frontTypeLine(card))) {
    const f = faces(card)[0];
    // A single-faced land: the card carries the full type line and text.
    return f.type_line ? f : card;
  }
  if (isMdfcLand(card)) return faces(card).find(f => /\bLand\b/.test(f?.type_line ?? "")) ?? null;
  return null;
}

// items: [{ name, quantity }]; cardOf(name) → card | null | undefined.
export function computeDeckStats(items, cardOf) {
  const curve = new Array(8).fill(0); // MV 0..6, then 7+
  let mvTotal = 0;
  let nonlands = 0;
  let lands = 0;
  let mdfcLands = 0;
  let unresolved = 0;
  const typeCounts = {};
  const pips = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  const sources = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  const anyColorLands = [];

  for (const { name, quantity } of items) {
    const card = cardOf(name);
    const qty = quantity ?? 1;
    if (!card) { unresolved += qty; continue; }

    const bucket = typeBucket(card);
    typeCounts[bucket] = (typeCounts[bucket] ?? 0) + qty;

    const isLand = /\bLand\b/.test(frontTypeLine(card));
    if (isLand) {
      lands += qty;
    } else {
      if (isMdfcLand(card)) mdfcLands += qty;
      nonlands += qty;
      const cmc = Number.isFinite(Number(card.cmc)) ? Number(card.cmc) : 0;
      curve[Math.min(Math.floor(cmc), 7)] += qty;
      mvTotal += cmc * qty;
      const p = pipsOf(castManaCost(card));
      for (const c of WUBRG) pips[c] += p[c] * qty;
    }

    const landFace = landFaceOf(card);
    if (landFace) {
      const { colors, any } = landColors(landFace);
      if (any) anyColorLands.push(qty);
      for (const c of colors) sources[c] += qty;
    }
  }

  // An any-color land counts for every color the deck's spells ask for.
  const anyTotal = anyColorLands.reduce((a, b) => a + b, 0);
  const colors = WUBRG
    .map(c => ({ color: c, pips: pips[c], sources: sources[c] + (pips[c] > 0 ? anyTotal : 0) }))
    .filter(x => x.pips > 0 || x.sources > 0);

  const types = TYPE_ORDER
    .filter(k => typeCounts[k])
    .map(k => ({ key: k, label: TYPE_LABEL[k], n: typeCounts[k] }));

  return {
    curve,
    avgMv: nonlands ? mvTotal / nonlands : 0,
    nonlands,
    lands,
    mdfcLands,
    unresolved,
    types,
    colors,
  };
}

// True when a card can't go in a deck with this colour identity: some colour in
// the card's own identity isn't in the commander's. Unknown cards (not loaded
// yet, or unresolvable) are never flagged, so nothing gets marked by mistake.
export function outsideIdentity(card, identity) {
  if (!card || !Array.isArray(identity) || !Array.isArray(card.color_identity)) return false;
  return card.color_identity.some(c => !identity.includes(c));
}
