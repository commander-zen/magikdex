// The self-report inputs, as magikdex's print sheet has them (DeckSelfReport.jsx):
// one game style from a closed set, plus up to three play-style tags the owner
// types themselves.

export const GAME_STYLES = [
  ["jank", "jank"],
  ["casual", "casual"],
  ["trash_magic", "trash magic"],
  ["cedh", "cEDH"],
];

export const MAX_TAGS = 3;

// The two below live here, not in card.js, so the scanned deck page can use
// them without loading jsPDF.

// ── THE GRADE IS DATED. Ben, 2026-11-10 ────────────────────────────────────
// Change one card and the five bars stop describing the deck, so the card
// claims only what was true of ONE list on ONE day: the date our server
// stamped (gradedAt) and ScryCheck's fingerprint of that exact list
// (deckHash). The date is shown in the reader's own time zone. Since
// 2026-12-04 it prints as "as of" by the power + bracket, and the deck's page
// shows the same date for the latest grade.
export function gradeDate(iso) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return null;
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// The commander is the name on the card; a partner pair prints both. The
// deck's own name is the fallback.
export const deckTitle = s => (s.commanders?.length ? s.commanders.join(" // ") : s.name);

// ScryCheck's five vectors, in the card's order.
export const VECTORS = [
  { key: "speed", label: "SPEED" },
  { key: "consistency", label: "CONSISTENCY" },
  { key: "threats", label: "THREATS" },
  { key: "manaBase", label: "MANA BASE" },
  { key: "interaction", label: "INTERACTION" },
];
