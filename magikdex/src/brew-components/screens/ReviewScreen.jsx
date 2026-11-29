import { useState, useEffect, useRef, useMemo } from "react";
import { getCardData, getCardDataBatch, getCardImage } from "../../lib/scryfall.js";
import WrecBand, { WREC_CHIPS, LABEL_BY_TAG, WrecIcon, WREC_CHIP_COLORS } from "../../components/WrecBand.jsx";
import PartnerPickerSheet from "../PartnerPickerSheet.jsx";
import ChangeCommanderSheet from "../ChangeCommanderSheet.jsx";
import FlipCard from "../FlipCard.jsx";
import { CARD_CONTROL_STYLE } from "../cardControls.js";
import { partnerVariant } from "../../lib/partners.js";
import { faceRotation } from "../../lib/cardOrientation.js";
import { bracketCardLink } from "../../lib/bracketCardLink.js";
import Icon from "../../components/Icon.jsx";
import { TYPE_ORDER, TYPE_LABEL, typeBucket, isMdfcLand } from "../../lib/deckTypes.js";
import { MiniCurve, StatsPanel } from "../../components/DeckStats.jsx";
import { computeDeckStats, outsideIdentity } from "../../lib/deckStats.js";
import CustomCardFace from "../../components/CustomCardFace.jsx";

// One row of the export menu; the copy buttons and the Bracket Card site link share it.
const EXPORT_ITEM_STYLE = {
  minHeight: 50, width: "100%", padding: "0 14px",
  display: "flex", alignItems: "center", gap: 12,
  background: "transparent",
  border: "1px solid var(--bevel-dark)", borderRadius: 0,
  color: "var(--text, #e9f3f1)",
  fontFamily: "'JetBrains Mono', monospace", fontSize: 13,
  cursor: "pointer", WebkitTapHighlightColor: "transparent",
};

// Change 14 — how far left a decklist row must be dragged to commit a delete.
const ROW_DELETE_AT = 88;

// The only ref here is the swipe-gesture start tracker (swipeStart), read solely
// inside pointer event handlers — the correct place for refs.

// Spine screens pad for the notch (top, clearing the back chevron) and the
// home indicator (bottom) now that no tab bar absorbs the bottom.
const SAFE_TOP    = "calc(env(safe-area-inset-top) + 56px)";
const SAFE_BOTTOM = "calc(env(safe-area-inset-bottom) + 24px)";

// WREC_CHIPS / LABEL_BY_TAG now live in the shared WrecBand (canonical taxonomy);
// imported above so the composition band and the per-row tag chips share one list.

// Review the accumulated swipe results before saving. Purely presentational —
// the Supabase writes live in the page that owns the brew state (Brew.jsx),
// keeping brew-components free of db imports.

// Stackables (basic lands etc.) can repeat — collapse to name + quantity.
function groupByName(cards) {
  const counts = new Map();
  for (const c of cards) {
    counts.set(c.name, (counts.get(c.name) ?? 0) + 1);
  }
  return [...counts.entries()].map(([name, quantity]) => ({ name, quantity }));
}

// Moxfield bulk-edit text: "<qty> <name> #tag #tag", one card per line, name
// only (no set/collector — Moxfield resolves printing). WREC tags map
// straight to plain #hashtags, space-separated after the name; untagged
// cards get no hashtags. Pulled from cardTags (deck_cards quantity +
// deck_card_tags), keyed `${section}:${name}` — only the decklist section
// counts as "the deck" (maybeboard/pile are excluded).
// `withTags` false gives a plain decklist with no WREC #hashtags. Both forms are
// valid Moxfield bulk-edit input; the tags are OURS, and pasting them somewhere
// that does not understand them — a text message, a proxy printer, a judge — is
// noise. Ben asked for the choice at the moment of export rather than a setting.
function buildMoxfieldExport(cardTags, commanderName, { withTags = true } = {}) {
  // Lead with a "Commander" section header and a blank line after it. Moxfield
  // reads that header, and so does our own importer (parseMoxfieldText), which
  // resets the section on the blank line. Without it, re-importing this text
  // falls back to guessing the commander as the first eligible legendary — and
  // that misfires on any deck whose 99 carries other legends.
  const lines = commanderName ? ["Commander", `1 ${commanderName}`, ""] : [];
  for (const key in cardTags) {
    if (!key.startsWith("decklist:")) continue;
    const name = key.slice("decklist:".length);
    const { quantity, tags } = cardTags[key];
    const hashtags = withTags ? (tags ?? []).map(t => `#${t}`).join(" ") : "";
    lines.push(hashtags ? `${quantity} ${name} ${hashtags}` : `${quantity} ${name}`);
  }
  return lines.join("\n");
}

// ── Decklist grouping / sorting (Change 6) ──────────────────────────────────
// Moxfield-familiar organize controls, rendered in HELIX. Buckets are derived
// from the resolved card data (type_line / cmc / color_identity); a card whose
// data hasn't resolved yet falls into an "Other" / "MV ?" tail so nothing
// vanishes from the list mid-load.

// Cards you can legally run multiples of: basics, and "any number" cards like
// Persistent Petitioners. Quantity is only a real lever for these in a singleton
// format, so they're the only rows that get a stepper (device UAT — there was
// no way to add basics at all). Mirrors SwipeScreen's isStackable.
function isStackable(card) {
  if (!card) return false;
  // "Basic" + "Land" (not the literal "Basic Land") so snow basics — type line
  // "Basic Snow Land — Wastes" — count too.
  if (card.type_line?.includes("Basic") && card.type_line.includes("Land")) return true;
  return Boolean(card.oracle_text?.includes("A deck can have any number of cards named"));
}

// CMC / mana-value bucketing — 0..6 then a 7+ tail; unresolved cards last.
function cmcBucket(card) {
  const c = typeof card?.cmc === "number" ? card.cmc : null;
  if (c === null) return "MV ?";
  const n = Math.floor(c);
  return n >= 7 ? "MV 7+" : `MV ${n}`;
}
function cmcRank(key) {
  if (key === "MV ?")  return 999;
  if (key === "MV 7+") return 7;
  return parseInt(key.slice(3), 10);
}

// Colour bucketing off colour IDENTITY (the field the cache carries — a close
// proxy for Moxfield's colour grouping). Mono in WUBRG order, then multi, then
// colourless.
const WUBRG_LABEL = { W: "White", U: "Blue", B: "Black", R: "Red", G: "Green" };
const COLOR_ORDER = ["White", "Blue", "Black", "Red", "Green", "Multicolor", "Colorless"];
function colorBucket(card) {
  const ci = card?.color_identity ?? [];
  if (ci.length === 0) return "Colorless";
  if (ci.length > 1)  return "Multicolor";
  return WUBRG_LABEL[ci[0]] ?? "Colorless";
}

// UAT batch 2, item 14 — Moxfield's two-axis organize model: GROUP BY and
// SORT BY are independent. Scoped to the data the decklist actually carries
// (type_line / cmc / color_identity) — EDHREC-rank sort is deliberately
// omitted because the cards cache the deck rows read (CARD_CACHE_COLS) has no
// edhrec_rank column, so it couldn't be honored here.
const GROUP_OPTIONS = [
  { value: "type",  label: "type" },
  { value: "cmc",   label: "mana value" },
  { value: "color", label: "color" },
  { value: "none",  label: "none" },
];
const SORT_OPTIONS = [
  { value: "name", label: "name" },
  { value: "cmc",  label: "mana value" },
];

// Comparator for the SORT BY axis. cmc sorts numerically (unresolved cards
// tail at 99), tie-broken by name; name sorts a–z.
function sortComparator(sortBy, cardOf) {
  if (sortBy === "cmc") {
    return (a, b) => {
      const ca = typeof cardOf(a.name)?.cmc === "number" ? cardOf(a.name).cmc : 99;
      const cb = typeof cardOf(b.name)?.cmc === "number" ? cardOf(b.name).cmc : 99;
      return ca - cb || a.name.localeCompare(b.name);
    };
  }
  return (a, b) => a.name.localeCompare(b.name);
}

// Ordered groups for a section: [{ key, label, items }]. groupBy === "none" is
// a single unlabelled group. Bucket ORDER is fixed per axis (type/colour by
// canonical order; cmc numerically); items WITHIN each group follow the
// independent SORT BY axis.
function buildDeckGroups(items, groupBy, sortBy, cardOf) {
  const cmp = sortComparator(sortBy, cardOf);
  if (groupBy === "none") {
    return [{ key: "all", label: null, items: [...items].sort(cmp) }];
  }
  const bucketOf = groupBy === "type"  ? n => typeBucket(cardOf(n))
    : groupBy === "color" ? n => colorBucket(cardOf(n))
    :                       n => cmcBucket(cardOf(n));
  const map = new Map();
  for (const it of items) {
    const b = bucketOf(it.name);
    if (!map.has(b)) map.set(b, []);
    map.get(b).push(it);
  }
  let keys;
  if (groupBy === "type")       keys = TYPE_ORDER.filter(k => map.has(k));
  else if (groupBy === "color") keys = COLOR_ORDER.filter(k => map.has(k));
  else                          keys = [...map.keys()].sort((a, b) => cmcRank(a) - cmcRank(b));
  return keys.map(k => ({
    key: k,
    label: groupBy === "type" ? TYPE_LABEL[k] : k.toUpperCase(),
    items: [...map.get(k)].sort(cmp),
  }));
}

// View preference persists per deck (keyed by legend id, the stable per-deck
// id — one deck per legend). Best-effort localStorage. Returns { groupBy,
// sortBy }, migrating the two older stored shapes forward.
const VIEW_PREF_PREFIX = "magikdex-decklist-view:";
function loadViewPref(deckKey) {
  if (!deckKey) return null;
  try {
    const p = JSON.parse(localStorage.getItem(VIEW_PREF_PREFIX + deckKey) ?? "null");
    if (!p) return null;
    // Current shape.
    if (p.groupBy && p.sortBy) return { groupBy: p.groupBy, sortBy: p.sortBy };
    // Single-key shape {view}: grouping was the view, sort was always a–z.
    if (p.view) return { groupBy: p.view === "az" ? "none" : p.view, sortBy: "name" };
    // Oldest shape {groupBy, sort}.
    if (p.groupBy) return { groupBy: p.groupBy, sortBy: p.sort === "cmc" ? "cmc" : "name" };
    return null;
  } catch { return null; }
}

export default function ReviewScreen({
  decklist,
  onConfirm, saving, error,
  live, browse = false, onRemove,
  commander,
  cardTags,
  onHome, onBrew,
  // Deals a FRESH synergy stack. Distinct from onBrew (which just returns to the
  // swipe as-is) — sharing that handler is what made "quick brew" hand back a
  // stale search or an exhausted stack. Falls back to onBrew if not supplied.
  onQuickBrew,
  onDeleteDeck,
  // Fired after a Moxfield export completes — Brew treats it as an intent
  // signal and may offer to back the box up. Optional.
  onExported,
  onAddMore,
  onDeckSearch,
  stackCount = 0,
  deckKey = null,
  onHand,
  searchDraft = "", onSearchDraftChange,
  onAddCopy,
  // Seeds one of each basic for the deck's colour identity. The lands door
  // deals nonbasics only, and a row's quantity stepper can't appear until the
  // row exists — so without this, a deck with no basics had no way to get any.
  onAddBasics,
  // The deck's second commander (or null), and the setter that writes it.
  partner = null,
  onSetPartner,
  // The deck's colour identity (both commanders' when partnered), and the
  // handler that swaps the commander for another card. Cards outside the
  // identity are marked in the list, never removed for the user.
  colorIdentity = null,
  onChangeCommander,
  anchorCard = null,
}) {
  const [commanderName, setCommanderName] = useState("");
  const [buildName, setBuildName] = useState("");
  // Tap-to-expand: only one card's WREC chip selector open at a time. Chosen
  // over always-on chips so five 44px targets fit mobile width cleanly and
  // untagged cards stay chip-free (no "uncategorized" noise).
  const [expandedKey, setExpandedKey] = useState(null);
  // Device UAT — the row elements, so closing the review carousel can scroll
  // back to the card you were looking at instead of dumping you at the top.
  const rowElsRef = useRef({});
  const anchoredRef = useRef(null);
  // Per-card gameplay data (type/mana/oracle), keyed by name. deck_cards only
  // stores name+quantity, so anything richer is fetched on demand — tagging a
  // card with no visible context is guesswork. undefined = not yet resolved,
  // null = name couldn't resolve (show "card data unavailable"), object = card.
  const [cardData, setCardData] = useState({});
  const deckStats = useMemo(
    () => computeDeckStats(groupByName(decklist), n => cardData[n]),
    [decklist, cardData],
  );
  const [copied, setCopied] = useState(false);
  // The share arrow used to fire one fixed export. Ben wanted the choice made
  // HERE, at the moment of exporting, because the destinations are genuinely
  // different jobs: a decklist to paste, and one that carries our WREC tags.
  // (The printed deck ID card moved out to its own app, deck-stats/.)
  const [exportMenu, setExportMenu] = useState(false);
  // The "send to the Bracket Card site" link, built when the menu opens. It has to exist
  // BEFORE the tap: iOS blocks a new window opened after an await, so the
  // menu item is a plain link, not a button that builds one.
  const [bracketCardHref, setBracketCardHref] = useState(null);
  // WREC filter — tapping a category in the composition panel narrows the list
  // to that category's cards; tapping it again clears. One category at a time
  // (the panel is a composition readout, not a query builder).
  const [wrecFilter, setWrecFilter] = useState(null);
  // Vault-spec section 1 — the five-cell band is secondary info, collapsed
  // behind a one-line summary chip by default; tapping the chip discloses the
  // full band inline (not a new screen). Picking a category applies the filter
  // and re-collapses so the narrowed list is immediately visible.
  // The deck bar (Ben, 2026-11-29): STATS, WREC and the group/sort view share
  // ONE row above the list, like a segmented control. One panel opens at a
  // time under the bar; tapping the open segment closes it.
  const [barTab, setBarTab] = useState(null); // null | "stats" | "wrec" | "view"
  const toggleBarTab = (tab) => setBarTab(t => (t === tab ? null : tab));
  // Device UAT — the (?) opens an in-app explainer of WREC (not a jump
  // straight to YouTube); the Command Zone video link sits at its bottom.
  const [wrecInfoOpen, setWrecInfoOpen] = useState(false);
  // View control (UAT batch 2, item 14) — Moxfield's two independent axes:
  // GROUP BY (default type, Moxfield-familiar) and SORT BY (default name).
  // Lazily seeded from the per-deck saved pref, then persisted on change.
  // Orthogonal to the WREC readout — this organizes the list, the readout
  // reads composition.
  const savedView = loadViewPref(deckKey);
  const [groupBy, setGroupBy] = useState(() => savedView?.groupBy ?? "type");
  const [sortBy, setSortBy]   = useState(() => savedView?.sortBy ?? "name");
  // Change 14 — the view options are collapsed by default (progressive
  // disclosure); the summary chip shows current state and expands on tap.
  const [controlsOpen, setControlsOpen] = useState(false);
  // Change 14 — swipe-left-to-delete a decklist row (replaces the crowded per-row
  // ✕). Only one row swipes at a time, so a single {key,dx} pair drives the
  // transform. Axis-locks against vertical scroll (touchAction pan-y lets the
  // page scroll; a horizontal lock owns the gesture). A clean tap (no axis lock)
  // still toggles the WREC chip selector — the row's original job.
  const [swipeKey, setSwipeKey] = useState(null);
  const [swipeDx, setSwipeDx]   = useState(0);
  const swipeStart = useRef(null);

  function rowPointerDown(e, key) {
    if (!live) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* capture optional */ }
    swipeStart.current = { x: e.clientX, y: e.clientY, key, axis: null };
  }
  function rowPointerMove(e) {
    const s = swipeStart.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (s.axis === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      s.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (s.axis === "x") setSwipeKey(s.key);
      else { swipeStart.current = null; return; } // vertical → let the page scroll
    }
    if (s.axis === "x") setSwipeDx(Math.max(-110, Math.min(0, dx)));
  }
  function rowPointerUp(e, key, name, sectionKey) {
    const s = swipeStart.current;
    swipeStart.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    if (s.axis === "x") {
      if (dx < -ROW_DELETE_AT) onRemove(name, sectionKey);
      setSwipeKey(null);
      setSwipeDx(0);
    } else if (s.axis === null && live) {
      // No drag → a tap. Device UAT — a DECKLIST row now opens the review
      // carousel AT that card (tagging lives there, not in an inline grid).
      // Maybeboard rows aren't in that carousel, so they keep the inline
      // expander (their only tag + move-to-mainboard path).
      if (sectionKey === "decklist" && onHand) {
        // orderedDeckNames is declared further down, but this is a TAP handler:
        // it runs on user interaction, long after the component body has finished
        // executing, so the binding is always initialised by the time we get
        // here. Unlike the commanderFull case below, which ran during render and
        // crashed the whole app.
        // eslint-disable-next-line no-use-before-define
        onHand(orderedDeckNames(), name);
      } else {
        setExpandedKey(k => (k === key ? null : key));
      }
    }
  }
  function rowPointerCancel() {
    swipeStart.current = null;
    setSwipeKey(null);
    setSwipeDx(0);
  }
  useEffect(() => {
    if (!deckKey) return;
    try { localStorage.setItem(VIEW_PREF_PREFIX + deckKey, JSON.stringify({ groupBy, sortBy })); }
    catch { /* view pref is best-effort */ }
  }, [deckKey, groupBy, sortBy]);
  // "add more" (gap-filling stack) — pending/error state is local so the
  // button can report "no cards" inline without a global error channel.
  const [addingMore, setAddingMore] = useState(false);
  const [addMoreError, setAddMoreError] = useState(null);
  // Tap the commander NAME in the header → the full card, to re-read its
  // text (same overlay grammar as the swipe screen's commander bar; the
  // header carries no art — Ben: name only). undefined = lookup failed.
  const [showCommander, setShowCommander] = useState(false);
  // Transforming commanders (Ral, Monsoon Mage // Ral, Leyline Prodigy) need
  // their back face here too — this overlay and the swipe screen's are separate
  // implementations, so fixing one silently leaves the other broken.
  const [commanderFlipped, setCommanderFlipped] = useState(false);
  // Same controls as the swipe carousel — a commander can be a sideways
  // printing (Erayo, Soratami Ascendant is a Kamigawa flip card), and this
  // overlay is a separate implementation, so it needs them explicitly.
  const [commanderRotated, setCommanderRotated] = useState(false);
  // Partner picker. commanderCard is fetched up-front (not lazily like
  // commanderFull) because whether to OFFER a partner at all depends on the
  // commander's oracle text — the affordance can't wait for a tap.
  const [partnerOpen, setPartnerOpen] = useState(false);
  const [changeOpen, setChangeOpen] = useState(false);
  // Narrows the list to the cards outside the commander's colours, from the
  // banner that counts them (after a commander change, most often).
  const [offColorOnly, setOffColorOnly] = useState(false);
  const [commanderCard, setCommanderCard] = useState(null);
  const [commanderFull, setCommanderFull] = useState(null);

  // ⚠️ THESE MUST STAY BELOW the useState above. They read commanderFull, and
  // `const` bindings are in the temporal dead zone until their declaration runs
  // — so with these placed first, every mount of this screen threw
  // "Cannot access 'commanderFull' before initialization" and React unmounted
  // the whole tree. That is a BLACK SCREEN, not a broken panel, and because
  // App.jsx restores a persisted brew session on load it reproduced on every
  // reload for anyone whose last session was in Review.
  //
  // It shipped because this screen only mounts once you have a deck open, and
  // it was never exercised on a device before release.
  const commanderHasBack  = Boolean(commanderFull?.card_faces?.[1]?.image_uris);
  const commanderFrontRot = faceRotation(commanderFull, 0);
  const commanderBackRot  = faceRotation(commanderFull, 1);
  const commanderCanRotate =
    (commanderFlipped ? commanderBackRot : commanderFrontRot) !== 0;
  // Change 1 — the "add cards" search bar. Submitting hands the query to the
  // parent, which builds a search-derived swipe stack and switches to the swipe
  // view (unmounting this screen); only a rejected query (too short / everything
  // already in-deck / bad syntax) returns control here to show the one-line why.
  // Device UAT — the typed syntax lives in the PARENT's session state, not here:
  // this screen unmounts whenever you back out (or a search deals a stack), and
  // local state took the query with it, forcing a full retype.
  const cardSearch = searchDraft;
  const setCardSearch = (v) => onSearchDraftChange?.(v);
  const [searchBusy, setSearchBusy] = useState(false);
  const [searchMsg, setSearchMsg] = useState(null);
  // Change 10 — the search bar is TWO doors in one row: while it's empty and
  // unfocused its right half reads "quick brew" (deal the synergy stack, onBrew);
  // focus it (or type) and that half becomes a search-submit magnifier so a power
  // user can pull an exact card / Scryfall query. searchFocused drives the swap.
  const [searchFocused, setSearchFocused] = useState(false);
  const searchInputRef = useRef(null);
  const showQuickBrew = !searchFocused && !cardSearch.trim();

  async function handleCardSearch() {
    const q = cardSearch.trim();
    if (!q || searchBusy) return;
    setSearchBusy(true);
    setSearchMsg(null);
    const res = await onDeckSearch(q);
    if (res && !res.ok) {
      setSearchMsg(res.message);
      setSearchBusy(false);
    }
  }

  // Device UAT — the mana base was the one thing magikdex couldn't answer (Ben
  // left for EDHREC mid-build). This deals the NONBASIC lands for the deck's
  // colour identity — shocks/fetches/bonds, the ones you want but can't name —
  // EDHREC-ordered, minus what's already in the deck. Basics are excluded on
  // purpose: you know their names, and their rows carry a quantity stepper.
  async function handleLandsSearch() {
    if (searchBusy) return;
    setSearchBusy(true);
    setSearchMsg(null);
    const res = await onDeckSearch("t:land -t:basic");
    if (res && !res.ok) {
      setSearchMsg(res.message);
      setSearchBusy(false);
    }
  }

  // Resolve the commander's card once so partnerVariant() can read its oracle
  // text. Only when a live session can actually act on the result.
  useEffect(() => {
    if (!live || !onSetPartner || !commander?.name) return;
    let cancelled = false;
    (async () => {
      // A rule 0 commander arrives as its own card — never look it up by name.
      const card = commander.card ?? await getCardData(commander.name);
      if (!cancelled) setCommanderCard(card ?? null);
    })();
    return () => { cancelled = true; };
  }, [live, onSetPartner, commander?.name, commander?.card]);

  // Only commanders that actually have a partner mechanic get the affordance —
  // offering it on a normal legend would promise something illegal.
  const canPartner = Boolean(commanderCard && partnerVariant(commanderCard));

  async function openCommander() {
    setShowCommander(true);
    setCommanderFlipped(false); // always open on the front face…
    setCommanderRotated(false); // …and as printed
    if (commanderFull || !commander?.name) return;
    const card = commander.card ?? await getCardData(commander.name);
    setCommanderFull(card ?? undefined);
  }

  async function handleAddMore() {
    setAddingMore(true);
    setAddMoreError(null);
    try {
      await onAddMore(wrecFilter);
      // Success unmounts this screen (the parent switches to the swipe view).
    } catch (err) {
      setAddMoreError(err?.message ?? "couldn't build a stack");
      setAddingMore(false);
    }
  }
  // Delete is a two-step inline confirm — no modal, the row itself expands.
  // `deleting` never resets on success: the parent tears the session down and
  // this screen unmounts, so only failure returns control here.
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  async function handleDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteDeck();
    } catch (err) {
      setDeleteError(err?.message ?? "delete failed — try again");
      setDeleting(false);
    }
  }

  // Copy is the guaranteed part (works everywhere); the share sheet is a
  // best-effort bonus where supported — a cancelled/unsupported share never
  // blocks the copy or the confirmation toast.
  async function handleExport(withTags = true) {
    const text = buildMoxfieldExport(cardTags, commander?.name, { withTags });
    try {
      await navigator.clipboard?.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch { /* clipboard may be denied — share sheet below still offers a path */ }
    if (navigator.share) {
      try { await navigator.share({ text, title: `${commander?.name ?? "Deck"} export` }); }
      catch { /* user cancelled or share unsupported for this payload — ignore */ }
    }
    // Taking the deck elsewhere is the strongest signal that it matters to
    // them — Brew uses it to offer a backup. Last, so it never delays the copy.
    onExported?.();
  }

  // Build the Bracket Card site link each time the menu opens, from the deck as it is
  // now. The commander and partner travel as their own fields (the Bracket Card site
  // asks for them separately), so the list is the 98/99 without a header.
  useEffect(() => {
    if (!exportMenu) return;
    let cancelled = false;
    bracketCardLink({
      commanders: [commander?.name, partner?.name],
      list: buildMoxfieldExport(cardTags, null, { withTags: false }),
    }).then(href => { if (!cancelled) setBracketCardHref(href); });
    // Closing the menu (or a deck edit) drops the old link, so a stale deck
    // can never be sent.
    return () => { cancelled = true; setBracketCardHref(null); };
  }, [exportMenu, commander?.name, partner?.name, cardTags]);

  const groups = {
    decklist: groupByName(decklist),
  };
  const isOffColor = (name) => live && outsideIdentity(cardData[name], colorIdentity);
  const offColorCount = groups.decklist.reduce(
    (n, c) => n + (isOffColor(c.name) ? c.quantity : 0), 0);
  // The filter only means something while there's something to show.
  const showOffColorOnly = offColorOnly && offColorCount > 0;

  // The decklist flattened in its current display order (group + sort) — the
  // order the review/flip carousel walks. Device UAT: tapping a row opens that
  // carousel AT the chosen card, so it hands this list plus a start name.
  const orderedDeckNames = () =>
    buildDeckGroups(groups.decklist, groupBy, sortBy, (n) => cardData[n])
      .flatMap(g => g.items.map(it => it.name));

  // Resolve every listed card's data in ONE batched cache query — per-name
  // getCardData here cost a Supabase round-trip (plus CORS preflight) per
  // card, which was the deck-view load lag. The batch paints all cache hits
  // in a single state merge; only true cache misses (new/misspelled names)
  // trickle in per-name afterward via the throttled live path.
  useEffect(() => {
    const names = groups.decklist
      .map(c => c.name)
      .filter(name => cardData[name] === undefined);
    if (names.length === 0) return;
    let cancelled = false;
    getCardDataBatch(names).then(({ data, misses }) => {
      if (cancelled) return;
      setCardData(prev => {
        const next = { ...prev };
        for (const [name, card] of Object.entries(data)) {
          if (next[name] === undefined) next[name] = card;
        }
        return next;
      });
      for (const name of misses) {
        getCardData(name).then(card => {
          if (cancelled) return;
          setCardData(prev => (prev[name] !== undefined ? prev : { ...prev, [name]: card }));
        });
      }
    });
    return () => { cancelled = true; };
    // groups is derived from decklist; cardData is intentionally omitted (the
    // setter guards against clobbering already-resolved entries).
  }, [decklist]); // eslint-disable-line react-hooks/exhaustive-deps

  // Scroll to the card the review carousel was closed on (device UAT). Waits
  // for that card's data to resolve first — grouping depends on it, so scrolling
  // earlier would aim at a row that's about to move. Fires once per anchor.
  useEffect(() => {
    if (!anchorCard || anchoredRef.current === anchorCard) return;
    if (cardData[anchorCard] === undefined) return;
    const el = rowElsRef.current[anchorCard];
    if (!el) return;
    anchoredRef.current = anchorCard;
    el.scrollIntoView({ block: "center" });
  }, [anchorCard, cardData]);

  const totalCards = decklist.length;
  const canSave = Boolean(commanderName.trim()) && totalCards > 0 && !saving;

  // A live session anchored to a legend shows the commander header; the
  // non-session save flow has no legend yet, so it keeps the text header.
  const showAnchor = live && commander;

  // WREC composition counts (by card quantity). Multi-tag means these can sum
  // to more than the deck size — a composition view, not a partition. A zero
  // category is the dump-stat tell, so it renders dimmed.
  const wrecCounts = WREC_CHIPS.map(({ tag, label }) => {
    let n = 0;
    for (const k in (cardTags ?? {})) {
      // Device UAT — the maybeboard is NOT part of the WREC calculus. Keys are
      // `${section}:${name}`, so count the mainboard only; otherwise sidelined
      // cards inflated every role.
      if (!k.startsWith("decklist:")) continue;
      const e = cardTags[k];
      if (e?.tags?.includes(tag)) n += (e.quantity ?? 1);
    }
    return { tag, label, n };
  });

  // Quantity stepper buttons (basics only). 44px tall for the thumb; narrower
  // than 44 wide so the pair still leaves the card name room on a 375px row.
  // Borderless (device UAT) — the glyphs carry it; the boxes were noise.
  const stepperBtnStyle = {
    width: 34, minHeight: 44,
    display: "flex", alignItems: "center", justifyContent: "center",
    background: "transparent",
    border: "none",
    color: "var(--primary)",
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: 15, lineHeight: 1,
    borderRadius: 0, cursor: "pointer",
    WebkitTapHighlightColor: "transparent",
  };

  const inputStyle = {
    width: "100%",
    boxSizing: "border-box",
    background: "var(--color-bg)",
    color: "var(--color-text-primary)",
    fontFamily: "var(--font-system)",
    fontSize: 16,
    border: "1px solid var(--bevel-dark)",
    padding: "10px 12px",
    borderRadius: 0,
    outline: "none",
  };

  function renderSection(label, allItems, sectionKey, accessory = null, panel = null) {
    // An active WREC filter narrows each section to that category's cards;
    // the header count follows the filtered view so it reads as an answer
    // ("DECKLIST · 4" = four ramp cards) rather than the unfiltered total.
    const wrecItems = wrecFilter
      ? allItems.filter(({ name }) =>
          (cardTags?.[`${sectionKey}:${name}`]?.tags ?? []).includes(wrecFilter))
      : allItems;
    const items = showOffColorOnly && sectionKey === "decklist"
      ? wrecItems.filter(({ name }) => isOffColor(name))
      : wrecItems;
    const total = items.reduce((n, c) => n + c.quantity, 0);
    // Change 6 — split the section into ordered groups per the view control.
    // The row body below is unchanged; it just iterates a group's items now.
    const groups = buildDeckGroups(items, groupBy, sortBy, (n) => cardData[n]);
    // Device UAT — MDFCs with a land back file under their FRONT face's group,
    // so the LANDS header carries Moxfield's "N including mdfc" tally: the real
    // mana-base number you'd measure against ~38.
    const mdfcLandTotal = items.reduce(
      (n, c) => n + (isMdfcLand(cardData[c.name]) ? c.quantity : 0), 0);
    return (
      <div key={sectionKey}>
        {/* Change v4 — the view (group/sort) control rides INLINE on the section
            header instead of its own line, killing one of the pre-list bands.
            accessory = the compact chip (decklist only); panel = its expanded
            options, rendered just below the header when open. */}
        {/* The live decklist's header is the deck bar above (STATS / WREC /
            view in one row), so only the other boards keep a text header. */}
        {!(live && sectionKey === "decklist") && (
          <div style={{
            display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
            borderBottom: "1px solid var(--bevel-dark)",
            paddingBottom: 6,
            marginBottom: 6,
          }}>
            <span style={{
              fontFamily: "'Zilla Slab', serif",
              fontWeight: 700,
              fontSize: 17, letterSpacing: "0.08em",
              color: "var(--text)",
            }}>
              {label} · {total}
              {wrecFilter && ` · ${LABEL_BY_TAG[wrecFilter]}`}
            </span>
            {accessory}
          </div>
        )}
        {panel}
        {items.length === 0 ? (
          <div style={{ fontSize: 12, color: "var(--muted)", padding: "4px 0" }}>—</div>
        ) : (
          groups.map(g => {
            const groupTotal = g.items.reduce((n, c) => n + c.quantity, 0);
            return (
            <div key={g.key}>
              {g.label && (
                <div style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  gap: 8, padding: "14px 0 3px",
                }}>
                  <span style={{
                    // UAT batch 2, item 9 — group headers are a real H2 rank
                    // under the section header, not near-invisible 10px mono.
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 13, letterSpacing: "0.12em",
                    color: "var(--text2)",
                    minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                  }}>
                    {g.label} · {groupTotal}
                    {g.key === "Land" && mdfcLandTotal > 0 && (
                      <span style={{ color: "var(--muted)" }}>
                        {` · ${groupTotal + mdfcLandTotal} including mdfc`}
                      </span>
                    )}
                  </span>
                  {/* The lands door (device UAT) — right where you notice you're
                      short. Deals the nonbasic lands for this colour identity. */}
                  {g.key === "Land" && live && sectionKey === "decklist" && onDeckSearch && (
                    <button
                      onClick={handleLandsSearch}
                      disabled={searchBusy}
                      aria-label="Find lands for this deck"
                      style={{
                        minHeight: 44, flexShrink: 0,
                        display: "flex", alignItems: "center", gap: 4,
                        background: "transparent", border: "none", padding: "0 4px",
                        color: "var(--primary)",
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: 11, letterSpacing: "0.06em",
                        opacity: searchBusy ? 0.5 : 1,
                        cursor: searchBusy ? "default" : "pointer",
                        WebkitTapHighlightColor: "transparent",
                      }}
                    >
                      <Icon name="add" style={{ fontSize: 16 }} />
                      lands
                    </button>
                  )}
                  {/* The basics door. Separate from "+ lands" because it's a
                      different act: that one deals nonbasics to swipe through,
                      this one drops the deck's basics straight in so their
                      quantity steppers become reachable. */}
                  {g.key === "Land" && live && sectionKey === "decklist" && onAddBasics && (
                    <button
                      onClick={onAddBasics}
                      aria-label="Add one of each basic land for this deck"
                      style={{
                        minHeight: 44, flexShrink: 0,
                        display: "flex", alignItems: "center", gap: 4,
                        background: "transparent", border: "none", padding: "0 4px",
                        color: "var(--primary)",
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: 11, letterSpacing: "0.06em",
                        cursor: "pointer",
                        WebkitTapHighlightColor: "transparent",
                      }}
                    >
                      <Icon name="add" style={{ fontSize: 16 }} />
                      basics
                    </button>
                  )}
                </div>
              )}
              {g.items.map(({ name, quantity }) => {
            const key = `${sectionKey}:${name}`;
            const tags = cardTags?.[key]?.tags ?? [];
            // Auto-suggested subset (deck_card_tags.source 'auto') — rendered
            // hollow/dimmed so Ben's tags and the machine's never look alike.
            const autoTags = cardTags?.[key]?.autoTags ?? [];
            const card = cardData[name];               // undefined | null | object
            return (
              <div key={name} ref={el => { if (el) rowElsRef.current[name] = el; }}>
                {/* Change 14 — swipe-left to delete (a red delete zone reveals
                    behind); a clean tap opens the review carousel at this card. */}
                <div style={{ position: "relative", overflow: "hidden" }}>
                  {live && swipeKey === key && (
                    <div style={{
                      position: "absolute", inset: 0,
                      display: "flex", alignItems: "center", justifyContent: "flex-end",
                      paddingRight: 16,
                      background: "var(--danger)",
                    }}>
                      <Icon name="delete" style={{ fontSize: 20, color: "var(--bg)" }} />
                    </div>
                  )}
                <div
                  onPointerDown={live ? (e) => rowPointerDown(e, key) : undefined}
                  onPointerMove={live ? rowPointerMove : undefined}
                  onPointerUp={live ? (e) => rowPointerUp(e, key, name, sectionKey) : undefined}
                  onPointerCancel={live ? rowPointerCancel : undefined}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    minHeight: live ? 44 : undefined,
                    padding: "5px 0",
                    fontSize: 13,
                    color: "var(--text)",
                    // Device UAT — paint an opaque bg ONLY while this row is
                    // being swiped (to cover the red delete zone). Idle rows
                    // stay transparent so they don't paint var(--bg) on their
                    // own transform-promoted layer, which rendered a hair
                    // darker than the page and made tap targets look deeper.
                    background: (live && swipeKey === key) ? "var(--bg)" : "transparent",
                    transform: swipeKey === key ? `translateX(${swipeDx}px)` : "translateX(0)",
                    transition: swipeKey === key ? "none" : "transform 160ms ease",
                    touchAction: live ? "pan-y" : undefined,
                    cursor: live ? "pointer" : "default",
                    WebkitTapHighlightColor: "transparent",
                  }}
                >
                  {/* Vault UAT item 4 — the NAME is the whole row (Zilla 600,
                      primary ink): type line and cost badge are gone; the WREC
                      icon chips carry the remaining context. */}
                  <span style={{
                    flex: 1, minWidth: 0,
                    fontFamily: "'Zilla Slab', serif",
                    fontWeight: 600,
                    fontSize: 15,
                    lineHeight: 1.15,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}>{name}</span>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
                    {/* Outside the commander's colours — kept, but flagged so
                        it's easy to find and cut. */}
                    {isOffColor(name) && (
                      <span
                        title="Outside the commander's colors"
                        style={{
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: 9, letterSpacing: "0.08em",
                          color: "var(--danger)",
                          border: "1px solid var(--danger)",
                          padding: "2px 4px", whiteSpace: "nowrap",
                        }}
                      >OFF-COLOR</span>
                    )}
                    {/* Vault spec §4 — collapsed tags are icon CHIPS (icon =
                        exact category, color = family), replacing the anonymous
                        dots that read as noise without a legend. Max two + a +N
                        overflow so tagging density can't break row height.
                        Dashed border = auto-suggested, solid = user's (same
                        split as the expanded tag grid). Untagged rows render
                        nothing — never an empty placeholder. UAT batch 2, item
                        13 — the icon persists through row expansion (it used to
                        vanish the moment you opened the row). */}
                    {tags.length > 0 && (
                      <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        {tags.slice(0, 2).map(t => {
                          const auto = autoTags.includes(t);
                          const c = WREC_CHIP_COLORS[t];
                          return (
                            <span
                              key={t}
                              title={LABEL_BY_TAG[t] ?? t}
                              style={{
                                width: 22, height: 22,
                                display: "flex", alignItems: "center", justifyContent: "center",
                                border: `1px ${auto ? "dashed" : "solid"} ${c?.border ?? "var(--muted)"}`,
                                background: c?.bg ?? "transparent",
                              }}
                            >
                              <WrecIcon tag={t} />
                            </span>
                          );
                        })}
                        {tags.length > 2 && (
                          <span style={{
                            fontFamily: "'JetBrains Mono', monospace",
                            fontSize: 11, color: "var(--muted)",
                          }}>+{tags.length - 2}</span>
                        )}
                      </span>
                    )}
                    {/* Device UAT — basics (and "any number" cards) get a real
                        quantity stepper; there was no way to add them at all.
                        The stepper swallows its own pointerdown so tapping it
                        can't also open the row's review carousel. Everything
                        else is singleton, so it keeps the plain ×N. */}
                    {live && onAddCopy && isStackable(card) ? (
                      <span style={{ display: "flex", alignItems: "center", gap: 2, flexShrink: 0 }}>
                        <button
                          onPointerDown={e => e.stopPropagation()}
                          onClick={() => onRemove(name, sectionKey)}
                          aria-label={`Remove one ${name}`}
                          style={stepperBtnStyle}
                        >−</button>
                        <span style={{
                          minWidth: 16, textAlign: "center",
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: 13, color: "var(--text)",
                        }}>{quantity}</span>
                        <button
                          onPointerDown={e => e.stopPropagation()}
                          onClick={() => onAddCopy(name, sectionKey)}
                          aria-label={`Add one ${name}`}
                          style={stepperBtnStyle}
                        >+</button>
                      </span>
                    ) : browse && onRemove ? (
                      // A holding list you can't take a card back out of is a
                      // trap: the carousel's UNDO only reaches the last card,
                      // and these rows are inert outside a live session.
                      <span style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                        {quantity > 1 && <span style={{ color: "var(--muted)" }}>×{quantity}</span>}
                        <button
                          onClick={() => onRemove(name, sectionKey)}
                          aria-label={`Remove ${name}`}
                          style={{
                            minWidth: 44, minHeight: 44,
                            display: "flex", alignItems: "center", justifyContent: "center",
                            background: "transparent", border: "none", padding: 0,
                            color: "var(--muted)",
                            fontFamily: "'Atkinson Hyperlegible Next Variable', sans-serif", fontSize: 16, lineHeight: 1,
                            cursor: "pointer", WebkitTapHighlightColor: "transparent",
                          }}
                        >×</button>
                      </span>
                    ) : quantity > 1 ? (
                      <span style={{ color: "var(--muted)" }}>×{quantity}</span>
                    ) : null}
                  </div>
                </div>
                </div>
              </div>
            );
          })}
            </div>
            );
          })
        )}
      </div>
    );
  }

  // The view control (UAT batch 2, item 14). The collapsed chip rides inline
  // on the DECKLIST header (see renderSection accessory); tapping it reveals
  // the two Moxfield axes (GROUP BY / SORT BY) as a panel just under that
  // header. Split out here so both pieces stay one definition regardless of
  // where they mount. The chip summarizes both axes ("type · name").
  const groupLabel = GROUP_OPTIONS.find(o => o.value === groupBy)?.label ?? groupBy;
  const sortLabel  = SORT_OPTIONS.find(o => o.value === sortBy)?.label ?? sortBy;
  const viewChip = (
    <button
      onClick={() => setControlsOpen(o => !o)}
      aria-label="Group and sort options"
      style={{
        minHeight: 44, padding: "0 8px", flexShrink: 0,
        display: "flex", alignItems: "center", gap: 5,
        background: "transparent", border: "none",
        color: "var(--text)",
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 11, letterSpacing: "0.04em",
        borderRadius: 0, cursor: "pointer", WebkitTapHighlightColor: "transparent",
      }}
    >
      <Icon name="tune" style={{ fontSize: 16, color: "var(--muted)" }} />
      {groupLabel} · {sortLabel}
      <Icon name={controlsOpen ? "expand_less" : "expand_more"} style={{ fontSize: 16, color: "var(--muted)" }} />
    </button>
  );
  // One axis row (label + segmented options) — reused for GROUP BY and SORT BY.
  const axisRow = (axisLabel, options, value, setValue) => (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
      <span style={{
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 10, letterSpacing: "0.1em", color: "var(--muted)",
        width: 52, flexShrink: 0,
      }}>{axisLabel}</span>
      {options.map(o => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            onClick={() => setValue(o.value)}
            style={{
              minHeight: 44, padding: "0 10px",
              display: "flex", alignItems: "center", justifyContent: "center",
              background: "transparent",
              border: `1px solid ${active ? "var(--primary)" : "var(--bevel-dark)"}`,
              color: active ? "var(--primary)" : "var(--muted)",
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 11, letterSpacing: "0.06em",
              borderRadius: 0, cursor: "pointer", WebkitTapHighlightColor: "transparent",
            }}
          >{o.label}</button>
        );
      })}
    </div>
  );
  const viewPanel = (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 10 }}>
      {axisRow("GROUP", GROUP_OPTIONS, groupBy, setGroupBy)}
      {axisRow("SORT", SORT_OPTIONS, sortBy, setSortBy)}
    </div>
  );

  // Bottom thumb-zone nav, live sessions only — the deck list is the landing
  // surface: HOME (exit to the Box) left, BREW (deal into the swipe) right.
  const showBottomNav = live && (onHome || onBrew);

  return (
    <div style={{
      minHeight: "100dvh",
      background: "var(--bg)",
      color: "var(--text)",
      fontFamily: "'Atkinson Hyperlegible Next Variable', sans-serif",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      // No overflow/scroll here on purpose: Brew.jsx's fixed `inset:0` takeover
      // wrapper is the actual scrolling ancestor. Declaring overflowY:auto on
      // this div too made IT the nearest CSS "scroll container" for the sticky
      // header below — but since this div only has minHeight (no capped
      // height), it always grows to fit its own content and never overflows
      // itself, so the sticky child had no clipped viewport to stick against
      // and just scrolled away with the page. Leaving scroll to the one
      // ancestor that's actually viewport-bound lets position:sticky resolve
      // against it correctly.
      paddingBottom: showBottomNav ? "calc(env(safe-area-inset-bottom) + 64px)" : SAFE_BOTTOM,
    }}>

      {/* Frozen header — the commander anchor stays pinned to the top of the
          scrolling list (spreadsheet top-row behavior), so the deck stays
          identifiable as rows scroll beneath. The WREC readout lives on the
          decklist section header now (UAT batch 2, item 6). Safe-area top
          inset respected; the content below clears it at rest so the first
          row is never hidden under the header. */}
      {live && (
        <div style={{
          position: "sticky",
          top: 0,
          zIndex: 5,
          alignSelf: "stretch",
          background: "var(--bg)",
          borderBottom: "1px solid var(--bevel-dark)",
        }}>
          {/* Commander anchor — a small card thumbnail in the corner plus the
              name (UAT batch 2, item 7; sized well under the 56px sprite that
              smushed the name on device). Tapping either opens the full card.
              Padded left of the brew back chevron so the two never overlap. */}
          {showAnchor && (
          <div style={{
            maxWidth: 430,
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            gap: 12,
            paddingTop: "calc(env(safe-area-inset-top) + 10px)",
            paddingBottom: 10,
            paddingLeft: "calc(env(safe-area-inset-left) + 56px)",
            paddingRight: 20,
          }}>
            <button
              onClick={openCommander}
              aria-label="Show commander card"
              style={{
                flex: 1, minWidth: 0,
                minHeight: 44,
                display: "flex", alignItems: "center",
                background: "transparent", border: "none", padding: 0,
                textAlign: "left",
                fontFamily: "'Zilla Slab', serif",
                fontSize: 18,
                letterSpacing: "0.02em",
                color: "var(--text)",
                cursor: "pointer",
                WebkitTapHighlightColor: "transparent",
              }}
            >
              {commander.art && (
                <img
                  src={commander.art}
                  alt=""
                  draggable={false}
                  style={{
                    width: 27, height: 38, objectFit: "cover",
                    // corner mask matches the swipe card / box sprite
                    borderRadius: "5.5% / 4%",
                    flexShrink: 0, marginRight: 10,
                  }}
                />
              )}
              <span style={{ minWidth: 0, display: "flex", flexDirection: "column" }}>
                <span style={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}>
                  {commander.name}
                  {partner && (
                    <span style={{ color: "var(--secondary)" }}> + {partner.name}</span>
                  )}
                </span>
                {/* UAT batch 3, item 4 — the deck's total card count, near the
                    commander header (was missing from the list view). Commander
                    + mainboard, matching the Box's deck-total convention. */}
                <span style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 11, letterSpacing: "0.08em",
                  color: "var(--muted)",
                }}>
                  {/* A partner is a commander too, so it counts toward 100 —
                      a partner deck is 98 + 2, not 99 + 1. */}
                  {decklist.length + (partner ? 2 : 1)} cards
                </span>
              </span>
            </button>
            {/* Partner door — only for commanders that can actually partner. */}
            {canPartner && onSetPartner && (
              <button
                onClick={() => setPartnerOpen(true)}
                aria-label={partner ? "Change partner commander" : "Add a partner commander"}
                style={{
                  flexShrink: 0, minHeight: 44,
                  display: "flex", alignItems: "center", gap: 2,
                  background: "transparent", border: "none", padding: "0 4px",
                  color: "var(--primary)",
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 11, letterSpacing: "0.06em",
                  cursor: "pointer", WebkitTapHighlightColor: "transparent",
                }}
              >
                <Icon name={partner ? "swap_horiz" : "add"} style={{ fontSize: 16 }} />
                partner
              </button>
            )}
            {/* Export — Moxfield bulk-edit text, WREC tags as #hashtags. Copy
                is guaranteed; the share sheet (where supported) is a bonus. */}
            <button
              onClick={() => setExportMenu(true)}
              aria-label="Export deck"
              style={{
                width: 44, height: 44, flexShrink: 0,
                display: "flex", alignItems: "center", justifyContent: "center",
                background: "transparent", border: "none", padding: 0,
                color: copied ? "var(--success)" : "var(--muted)",
                cursor: "pointer", WebkitTapHighlightColor: "transparent",
              }}
            >
              <Icon name={copied ? "check" : "ios_share"} style={{ fontSize: 20 }} />
            </button>
          </div>
          )}

        </div>
      )}

      <div style={{
        width: "100%",
        maxWidth: 430,
        padding: live ? "20px 20px 40px" : `${SAFE_TOP} 20px 40px`,
        display: "flex",
        flexDirection: "column",
        gap: 20,
      }}>

        {/* Change 10 — the two-door bar. One row: a text field on the left, and a
            right half that is EITHER "quick brew" (deal the synergy stack for this
            legend, onBrew) while empty+unfocused, OR a search-submit magnifier
            once focused/typed (build a custom swipe stack from all of Scryfall —
            commander-legal, in the deck's color identity, minus what's in the
            deck — and drop into the same swipe screen; never a results list). This
            folds the old middle "brew" nav button INTO the bar. */}
        {live && (onDeckSearch || onBrew) && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{
              display: "flex", alignItems: "stretch",
              border: `1px solid ${searchFocused ? "var(--primary)" : "var(--bevel-dark)"}`,
              background: "var(--color-bg)",
              opacity: searchBusy ? 0.5 : 1,
            }}>
              <input
                ref={searchInputRef}
                type="text"
                value={cardSearch}
                onChange={e => setCardSearch(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                onKeyDown={e => { if (e.key === "Enter") handleCardSearch(); }}
                placeholder="use scryfall syntax"
                autoComplete="off" autoCorrect="off" spellCheck={false}
                readOnly={searchBusy}
                style={{
                  flex: 1, minWidth: 0, boxSizing: "border-box", minHeight: 44,
                  background: "transparent",
                  color: "var(--text)",
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 16,
                  border: "none",
                  padding: "0 12px", borderRadius: 0, outline: "none",
                }}
              />
              {showQuickBrew && (onQuickBrew || onBrew) ? (
                <button
                  onClick={onQuickBrew || onBrew}
                  aria-label="Quick brew — deal the discovery stack"
                  style={{
                    flexShrink: 0, minHeight: 44,
                    display: "flex", alignItems: "center", gap: 6,
                    padding: "0 14px",
                    background: "transparent",
                    border: "none",
                    borderLeft: "1px solid var(--bevel-dark)",
                    color: "var(--primary)",
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 12, letterSpacing: "0.06em",
                    cursor: "pointer", WebkitTapHighlightColor: "transparent",
                  }}
                >
                  <Icon name="style" style={{ fontSize: 18 }} />
                  quick brew
                </button>
              ) : (
                <button
                  onMouseDown={e => e.preventDefault()}
                  onClick={handleCardSearch}
                  disabled={searchBusy || !cardSearch.trim()}
                  aria-label="Search for cards to add"
                  style={{
                    flexShrink: 0, width: 48, minHeight: 44,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    background: "transparent",
                    border: "none",
                    borderLeft: "1px solid var(--bevel-dark)",
                    color: cardSearch.trim() ? "var(--primary)" : "var(--muted)",
                    cursor: cardSearch.trim() ? "pointer" : "default",
                    WebkitTapHighlightColor: "transparent",
                  }}
                >
                  <Icon name="search" style={{ fontSize: 20 }} />
                </button>
              )}
            </div>
            {searchMsg && (
              <div style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 12, color: "var(--muted)", lineHeight: 1.5,
              }}>
                {searchMsg}
              </div>
            )}
          </div>
        )}

        {/* Text header only when there's no commander anchor (save flow). */}
        {!showAnchor && (
          <div style={{
            fontFamily: "var(--font-system)",
            fontSize: 20,
            letterSpacing: "0.08em",
            color: "var(--text)",
          }}>
            {live ? "DECK" : browse ? "KEPT" : "REVIEW"} · {totalCards} CARD{totalCards !== 1 ? "S" : ""}
          </div>
        )}

        {/* Change 2 — first-run empty state teaches instead of showing a lone
            "—" (which read as broken). Only when the whole deck is empty in a
            live session; a filtered-empty section still uses the "—" in
            renderSection (there it means "no ramp here", not "nothing yet"). The
            CTA fires the same onBrew as the bottom-nav brew button. */}
        {live && totalCards === 0 ? (
          <div style={{
            display: "flex", flexDirection: "column", alignItems: "center",
            textAlign: "center", gap: 14, padding: "32px 12px 24px",
          }}>
            {stackCount > 0 && (
              <div style={{
                fontFamily: "'Zilla Slab', serif",
                fontSize: 22, lineHeight: 1.3,
                color: "var(--text)",
              }}>
                {stackCount} cards are shuffled and waiting
              </div>
            )}
            <div style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 12, lineHeight: 1.5,
              color: "var(--muted)",
            }}>
              swipe to keep or cut, or add exact cards above
            </div>
            <button
              onClick={onBrew}
              style={{
                minHeight: 44, marginTop: 4,
                display: "flex", alignItems: "center", justifyContent: "center",
                padding: "0 24px",
                background: "transparent",
                border: "1px solid var(--primary)",
                color: "var(--primary)",
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 13, letterSpacing: "0.1em",
                borderRadius: 0,
                cursor: "pointer",
                WebkitTapHighlightColor: "transparent",
              }}
            >
              start brewing →
            </button>
          </div>
        ) : (
          <>
            {/* The deck is the only board — no pile, no maybeboard (device UAT).
                The view control rides on the DECKLIST header (accessory + panel);
                only meaningful once the deck holds cards. */}
            {/* The deck bar: one 44px row above the list in place of the old
                STATS and WREC header rows (Ben, 2026-11-29, device UAT). Each
                segment shows its live summary closed and opens its panel below. */}
            {live && totalCards > 0 && (
              <div style={{ marginBottom: 8 }}>
                <div role="tablist" aria-label="Deck tools" style={{
                  display: "flex",
                  border: "1px solid var(--bevel-dark)",
                }}>
                  {[
                    {
                      tab: "stats", label: "Deck stats",
                      body: (
                        <>
                          <MiniCurve curve={deckStats.curve} />
                          <span>AVG {deckStats.avgMv.toFixed(1)}</span>
                        </>
                      ),
                    },
                    {
                      tab: "wrec", label: "WREC roles",
                      body: wrecFilter ? (
                        <>
                          <WrecIcon tag={wrecFilter} size={13} />
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{LABEL_BY_TAG[wrecFilter]}</span>
                        </>
                      ) : <span>WREC</span>,
                    },
                    {
                      tab: "view", label: "Group and sort",
                      body: (
                        <>
                          <Icon name="tune" style={{ fontSize: 14, flexShrink: 0 }} />
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{groupLabel}</span>
                        </>
                      ),
                    },
                  ].map(({ tab, label, body }, i) => {
                    const active = barTab === tab;
                    const flagged = tab === "wrec" && wrecFilter;
                    return (
                      <button
                        key={tab}
                        role="tab"
                        aria-selected={active}
                        aria-label={label}
                        onClick={() => toggleBarTab(tab)}
                        style={{
                          flex: 1, minWidth: 0, minHeight: 44, padding: "0 6px",
                          display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                          background: active ? "var(--panel)" : "transparent",
                          border: "none",
                          borderLeft: i ? "1px solid var(--bevel-dark)" : "none",
                          boxShadow: active ? "inset 0 -2px 0 var(--primary)" : "none",
                          color: active || flagged ? "var(--primary)" : "var(--text)",
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: 11, letterSpacing: "0.06em", whiteSpace: "nowrap",
                          cursor: "pointer", WebkitTapHighlightColor: "transparent",
                        }}
                      >
                        {body}
                      </button>
                    );
                  })}
                </div>

                {barTab === "stats" && <StatsPanel stats={deckStats} />}

                {barTab === "wrec" && (
                  <div style={{ padding: "8px 0 4px" }}>
                    <div style={{
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 9, letterSpacing: "0.1em", color: "var(--muted)",
                    }}>
                      <span>{wrecFilter ? "TAP AGAIN TO SHOW ALL CARDS" : "TAP A ROLE TO FILTER THE LIST"}</span>
                      {/* The WREC explainer, with the video link at its bottom. */}
                      <button
                        onClick={() => setWrecInfoOpen(true)}
                        aria-label="What is WREC?"
                        style={{
                          width: 44, height: 32, marginRight: -12,
                          display: "flex", alignItems: "center", justifyContent: "center",
                          background: "transparent", border: "none", padding: 0,
                          color: "var(--muted)", cursor: "pointer",
                          WebkitTapHighlightColor: "transparent",
                        }}
                      >
                        <Icon name="help" style={{ fontSize: 16 }} />
                      </button>
                    </div>
                    <WrecBand
                      counts={wrecCounts}
                      accent="var(--primary)"
                      muted="var(--muted)"
                      text="var(--text)"
                      activeTag={wrecFilter}
                      onTapTag={(tag) => {
                        setWrecFilter(f => (f === tag ? null : tag));
                        setAddMoreError(null);
                      }}
                    />
                  </div>
                )}

                {barTab === "view" && <div style={{ paddingTop: 10 }}>{viewPanel}</div>}
              </div>
            )}
            {/* Off-color banner: counts the cards the commander's colours
                don't cover, and narrows the list to them on tap. */}
            {live && offColorCount > 0 && (
              <button
                onClick={() => setOffColorOnly(v => !v)}
                aria-pressed={showOffColorOnly}
                style={{
                  width: "100%", minHeight: 44, marginBottom: 6,
                  display: "flex", alignItems: "center", gap: 8,
                  padding: "6px 10px",
                  background: "transparent",
                  border: "1px solid var(--danger)",
                  color: "var(--danger)",
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 11, letterSpacing: "0.06em", textAlign: "left",
                  cursor: "pointer", WebkitTapHighlightColor: "transparent",
                }}
              >
                <span style={{ flex: 1, minWidth: 0 }}>
                  {offColorCount} CARD{offColorCount === 1 ? "" : "S"} OUTSIDE YOUR COMMANDER'S COLORS
                </span>
                <span style={{ flexShrink: 0, textDecoration: "underline" }}>
                  {showOffColorOnly ? "show all" : "show them"}
                </span>
              </button>
            )}
            {renderSection(browse ? "KEPT" : "DECKLIST", groups.decklist, "decklist",
              !live && totalCards > 0 ? viewChip : null,
              !live && totalCards > 0 && controlsOpen ? viewPanel : null)}
          </>
        )}

        {/* Gap-filling: a filtered category view ends in "add more" — deal a
            swipe stack of that category's tag pool in the commander's colors
            (agnostic of the plan). Plan is excluded: the main brew stack IS
            the plan stack, so there's nothing narrower to deal. */}
        {live && onAddMore && wrecFilter && wrecFilter !== "plan" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <button
              onClick={handleAddMore}
              disabled={addingMore}
              style={{
                minHeight: 44,
                display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                background: "transparent",
                border: "1px solid var(--primary)",
                color: "var(--primary)",
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 12, letterSpacing: "0.08em",
                cursor: addingMore ? "default" : "pointer",
                opacity: addingMore ? 0.6 : 1,
                WebkitTapHighlightColor: "transparent",
              }}
            >
              <Icon name="add" style={{ fontSize: 16 }} />
              {addingMore ? "dealing…" : `add more ${LABEL_BY_TAG[wrecFilter] ?? wrecFilter}`}
            </button>
            {addMoreError && (
              <div style={{ fontSize: 12, color: "var(--danger)", lineHeight: 1.5 }}>
                {addMoreError}
              </div>
            )}
          </div>
        )}

        {/* Delete — the destructive act sits at the END of the list,
            physically separated from export (top) and home/brew (bottom nav)
            per the NN/g destructive-action rule, and confirms inline: the row
            expands in place, no modal. Deletes OUTRIGHT: the legend, its
            deck, cards, and tags all leave the Box — nothing survives. */}
        {live && onDeleteDeck && (
          <div style={{ borderTop: "1px solid var(--bevel-dark)", paddingTop: 4 }}>
            {!confirmingDelete ? (
              <button
                onClick={() => setConfirmingDelete(true)}
                style={{
                  minHeight: 44,
                  display: "flex", alignItems: "center", gap: 6,
                  background: "transparent", border: "none", padding: 0,
                  color: "var(--muted)",
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 12, letterSpacing: "0.08em",
                  cursor: "pointer",
                  WebkitTapHighlightColor: "transparent",
                }}
              >
                <Icon name="delete" style={{ fontSize: 16 }} />
                delete legend
              </button>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "8px 0" }}>
                <div style={{
                  fontFamily: "'Atkinson Hyperlegible Next Variable', sans-serif",
                  fontSize: 13, lineHeight: 1.5,
                  color: "var(--text2)",
                }}>
                  Delete {commander?.name ?? "this legend"}? The legend, its deck
                  ({totalCards} card{totalCards !== 1 ? "s" : ""}), and all tags leave
                  the box. This can't be undone.
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  <button
                    onClick={() => { setConfirmingDelete(false); setDeleteError(null); }}
                    disabled={deleting}
                    style={{
                      minHeight: 44, flex: 1,
                      background: "transparent",
                      border: "1px solid var(--muted)",
                      borderRadius: 0,
                      color: "var(--text)",
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 12, letterSpacing: "0.08em",
                      cursor: "pointer",
                      WebkitTapHighlightColor: "transparent",
                    }}
                  >
                    cancel
                  </button>
                  <button
                    onClick={handleDelete}
                    disabled={deleting}
                    style={{
                      minHeight: 44, flex: 1,
                      background: "transparent",
                      border: "1px solid var(--danger)",
                      borderRadius: 0,
                      color: "var(--danger)",
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 12, letterSpacing: "0.08em",
                      cursor: deleting ? "default" : "pointer",
                      opacity: deleting ? 0.6 : 1,
                      WebkitTapHighlightColor: "transparent",
                    }}
                  >
                    {deleting ? "deleting…" : "delete"}
                  </button>
                </div>
                {deleteError && (
                  <div style={{ fontSize: 12, color: "var(--danger)", lineHeight: 1.5 }}>
                    {deleteError}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Name the brew — live sessions write on every flick, nothing to save */}
        {!live && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
            <input
              type="text"
              placeholder="Commander name"
              value={commanderName}
              onChange={e => setCommanderName(e.target.value)}
              autoComplete="off" autoCorrect="off" spellCheck={false}
              style={inputStyle}
            />
            <input
              type="text"
              placeholder="Build name (optional)"
              value={buildName}
              onChange={e => setBuildName(e.target.value)}
              autoComplete="off" autoCorrect="off" spellCheck={false}
              style={inputStyle}
            />
            <button
              onClick={() => onConfirm(commanderName.trim(), buildName.trim())}
              disabled={!canSave}
              style={{
                width: "100%",
                background: "var(--color-titlebar)",
                color: "var(--color-titlebar-text)",
                fontFamily: "var(--font-system)",
                fontSize: "var(--font-size-xl)",
                letterSpacing: "0.12em",
                border: "none",
                padding: "16px 24px",
                borderRadius: 0,
                cursor: canSave ? "pointer" : "default",
                opacity: canSave ? 1 : 0.5,
              }}
            >
              {saving ? "SAVING…" : "SAVE BREW"}
            </button>
            {error && (
              <div style={{ fontSize: 12, color: "var(--danger)", lineHeight: 1.5 }}>
                {error}
              </div>
            )}
          </div>
        )}

      </div>

      {/* Bottom thumb-zone nav — live sessions only. HOME sits bottom-RIGHT
          to match the swipe screen's home (Ben: "home needs to be in the
          same spot" — one thumb position app-wide); BREW (left) deals into
          the swipe stack for this deck — the forward action, so it carries
          the emphasized color. Text labels, mono, ≥44px. */}
      {showBottomNav && (
        <div style={{
          position: "fixed",
          left: 0, right: 0,
          bottom: 0,
          zIndex: 5,
          display: "flex",
          justifyContent: "center",
          padding: "0 0 calc(env(safe-area-inset-bottom) + 8px)",
          background: "linear-gradient(to top, var(--bg) 60%, transparent)",
        }}>
          <div style={{
            width: "100%",
            maxWidth: 430,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 12px",
          }}>
            {/* Change 11/10 — back bottom-LEFT (exits to the Box, the decklist's
                parent in the ladder); the flip-deck REVIEW entry sits
                bottom-RIGHT. Home is removed (the back-ladder replaces it — two
                taps to the Box is intended). The middle "brew" button is gone
                too (Change 10): quick brew now lives in the search bar above. */}
            <button
              onClick={onHome}
              aria-label="Back"
              style={{
                minHeight: 44,
                display: "flex", alignItems: "center", gap: 6,
                background: "transparent", border: "none",
                color: "var(--muted)",
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 12, letterSpacing: "0.08em",
                padding: "0 10px",
                cursor: "pointer",
                WebkitTapHighlightColor: "transparent",
              }}
            >
              <Icon name="arrow_back" style={{ fontSize: 18 }} />
              back
            </button>
            {/* Bottom-right REVIEW — enters the flip pass. Device UAT: it
                starts ON the card currently expanded in the list (if any);
                otherwise it resumes at the last card viewed (Brew keeps the
                index). Same slot as the swipe screen's done; deck-with-cards
                only. */}
            {onHand && totalCards > 0 && (
              <button
                onClick={() => onHand(
                  // Flip through the deck in the SAME order it's displayed here
                  // (Change 9) — flatten the current groups in display order.
                  orderedDeckNames(),
                  // Start on the expanded decklist card, if one is open.
                  expandedKey?.startsWith("decklist:") ? expandedKey.slice("decklist:".length) : undefined,
                )}
                aria-label="Review — flip through your deck"
                style={{
                  minHeight: 44,
                  display: "flex", alignItems: "center",
                  background: "transparent", border: "none",
                  color: "var(--primary)",
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 12, letterSpacing: "0.08em",
                  padding: "0 10px",
                  cursor: "pointer",
                  WebkitTapHighlightColor: "transparent",
                }}
              >
                review
              </button>
            )}
          </div>
        </div>
      )}

      {/* Commander card overlay — tap the header name to re-read the card,
          tap anywhere to dismiss. Unaltered card image (Scryfall terms). */}
      {canPartner && onSetPartner && (
        <PartnerPickerSheet
          open={partnerOpen}
          commanderCard={commanderCard}
          current={partner}
          onSelect={async card => { await onSetPartner(card); setPartnerOpen(false); }}
          onClose={() => setPartnerOpen(false)}
        />
      )}

      {live && onChangeCommander && (
        <ChangeCommanderSheet
          open={changeOpen}
          currentName={commander?.name}
          partner={partner}
          items={groups.decklist}
          cardData={cardData}
          onConfirm={onChangeCommander}
          onClose={() => setChangeOpen(false)}
        />
      )}

      {showCommander && (
        <div
          onClick={() => setShowCommander(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`${commander?.name} card`}
          style={{
            position: "fixed", inset: 0, zIndex: 250,
            background: "rgba(0,0,0,0.82)",
            display: "flex", alignItems: "center", justifyContent: "center",
            cursor: "pointer",
          }}
        >
          {commanderFull?.custom ? (
            <div style={{ width: "min(88vw, 400px)", aspectRatio: "63 / 88" }}>
              <CustomCardFace card={commanderFull} />
            </div>
          ) : commanderFull ? (
            // Wrapped so the flip control sits ON the card; the wrapper hugs the
            // image (inline-flex) rather than filling the overlay.
            <div style={{ position: "relative", display: "inline-flex" }}>
              <FlipCard
                frontSrc={getCardImage(commanderFull, "normal")}
                backSrc={commanderFull.card_faces?.[1]?.image_uris
                  ? getCardImage({ ...commanderFull, image_uris: commanderFull.card_faces[1].image_uris }, "normal")
                  : null}
                alt={commander?.name}
                backAlt={commanderFull.card_faces?.[1]?.name ?? commander?.name}
                flipped={commanderFlipped}
                frontRotate={commanderRotated ? commanderFrontRot : 0}
                backRotate={commanderRotated ? commanderBackRot : 0}
                // Both faces are absolute, so the box needs its own size —
                // width plus the card aspect FlipCard defaults to.
                containerStyle={{ width: "min(88vw, 400px)" }}
                faceStyle={{ borderRadius: "4.75% / 3.5%" }}
              />
              {/* Flip is gated on a real back-face IMAGE, so split cards (one
                  shared image) don't get a control that appears to do nothing —
                  they get rotate instead. stopPropagation is required on both:
                  the backdrop dismisses on any click, so without it these would
                  close the card rather than act on it. */}
              {(commanderHasBack || commanderCanRotate) && (
                <div style={{
                  position: "absolute", bottom: 16, right: 16, zIndex: 5,
                  display: "flex", gap: 8,
                }}>
                  {commanderCanRotate && (
                    <button
                      onClick={e => { e.stopPropagation(); setCommanderRotated(r => !r); }}
                      aria-label={commanderRotated ? "Restore card orientation" : "Rotate card to read it"}
                      style={CARD_CONTROL_STYLE}
                    >{commanderRotated ? "reset" : "rotate"}</button>
                  )}
                  {commanderHasBack && (
                    <button
                      onClick={e => { e.stopPropagation(); setCommanderFlipped(f => !f); }}
                      aria-label="Flip commander card"
                      style={CARD_CONTROL_STYLE}
                    >flip</button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 12,
              color: commanderFull === undefined ? "var(--danger)" : "var(--muted)",
            }}>
              {commanderFull === undefined ? "couldn't load the card" : "loading…"}
            </div>
          )}
          {/* Change commander lives here, on the card you just opened: the
              deck header has no room left on a phone. */}
          {live && onChangeCommander && (
            <button
              onClick={e => { e.stopPropagation(); setShowCommander(false); setChangeOpen(true); }}
              style={{
                position: "absolute", left: "50%", transform: "translateX(-50%)",
                bottom: "calc(env(safe-area-inset-bottom) + 20px)",
                minHeight: 44, padding: "0 18px",
                display: "flex", alignItems: "center", gap: 6,
                background: "var(--bg)", border: "1px solid var(--primary)",
                color: "var(--primary)",
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 12, letterSpacing: "0.08em", whiteSpace: "nowrap",
                cursor: "pointer", WebkitTapHighlightColor: "transparent",
              }}
            >
              <Icon name="swap_horiz" style={{ fontSize: 16 }} />
              CHANGE COMMANDER
            </button>
          )}
        </div>
      )}

      {/* WREC explainer (device UAT) — what the five roles mean, measured
          against Rachel Weeks' recommended template, with the Command Zone
          video link at the BOTTOM. Tap the backdrop or × to dismiss. */}
      {wrecInfoOpen && (
        <div
          onClick={() => setWrecInfoOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="What is WREC?"
          style={{
            position: "fixed", inset: 0, zIndex: 260,
            background: "rgba(0,0,0,0.82)",
            display: "flex", alignItems: "center", justifyContent: "center",
            padding: "24px 16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%", maxWidth: 420, maxHeight: "84dvh",
              overflowY: "auto",
              background: "var(--panel)",
              border: "1px solid var(--bevel-dark)",
              padding: "18px 18px calc(env(safe-area-inset-bottom) + 18px)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
              <span style={{
                fontFamily: "'Zilla Slab', serif", fontWeight: 700,
                fontSize: 18, letterSpacing: "0.06em", color: "var(--text)",
              }}>
                WHAT IS WREC?
              </span>
              <button
                onClick={() => setWrecInfoOpen(false)}
                aria-label="Close"
                style={{
                  width: 44, height: 44, margin: "-10px -10px -10px 0",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  background: "transparent", border: "none", padding: 0,
                  color: "var(--muted)", cursor: "pointer", WebkitTapHighlightColor: "transparent",
                }}
              >
                <Icon name="close" style={{ fontSize: 22 }} />
              </button>
            </div>
            <p style={{
              fontFamily: "'Atkinson Hyperlegible Next Variable', sans-serif", fontSize: 13, lineHeight: 1.55,
              color: "var(--text2)", margin: "0 0 14px",
            }}>
              WREC (the Wachel Reeks Effectiveness Coefficient, named in honor of the
              great Rachel Weeks) measures your deck against her recommended 100-card
              template. Treat the targets as guidelines, not rules — a healthy starting
              point that plenty of great decks bend. A role near its target scores best;
              well over or under is just a nudge to take a second look, not a red flag.
            </p>
            {[
              ["Ramp", 10, "Mana acceleration, to get ahead of the curve."],
              ["Card Advantage", 12, "Draw and card generation that keeps your hand stocked."],
              ["Disruption", 12, "Targeted interaction — answer a single threat (removal, counters)."],
              ["Mass Disruption", 6, "Board wipes and mass answers that reset the table."],
              ["Mana Base", 38, "Your lands and fixing."],
              ["Plan", 30, "The cards that actually execute your deck's gameplan."],
            ].map(([role, target, desc]) => (
              <div key={role} style={{ display: "flex", gap: 10, padding: "7px 0", borderTop: "1px solid var(--bevel-dark)" }}>
                <span style={{
                  flexShrink: 0, minWidth: 24, textAlign: "right",
                  fontFamily: "'JetBrains Mono', monospace", fontSize: 12,
                  color: "var(--primary)",
                }}>{target}</span>
                <span style={{ minWidth: 0 }}>
                  <span style={{
                    display: "block",
                    fontFamily: "'JetBrains Mono', monospace", fontSize: 12,
                    letterSpacing: "0.06em", color: "var(--text)",
                  }}>{role}</span>
                  <span style={{
                    display: "block",
                    fontFamily: "'Atkinson Hyperlegible Next Variable', sans-serif", fontSize: 12, lineHeight: 1.45,
                    color: "var(--text2)",
                  }}>{desc}</span>
                </span>
              </div>
            ))}
            <a
              href="https://youtu.be/OSNV6224cHg"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                marginTop: 16,
                minHeight: 44, display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                border: "1px solid var(--primary)", color: "var(--primary)",
                fontFamily: "'JetBrains Mono', monospace", fontSize: 12, letterSpacing: "0.08em",
                textDecoration: "none", WebkitTapHighlightColor: "transparent",
              }}
            >
              <Icon name="play_circle" style={{ fontSize: 18 }} />
              watch the command zone guide
            </a>
          </div>
        </div>
      )}

      {/* Export confirmation — brief dimmed flash, mirrors the app's toast grammar. */}
      {copied && (
        <div style={{
          position: "fixed",
          left: "50%",
          bottom: showBottomNav ? "calc(env(safe-area-inset-bottom) + 76px)" : "calc(env(safe-area-inset-bottom) + 24px)",
          transform: "translateX(-50%)",
          zIndex: 300,
          background: "rgba(0,0,0,0.8)",
          color: "rgba(255,255,255,0.85)",
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 12,
          letterSpacing: "0.06em",
          padding: "8px 14px",
          border: "1px solid var(--bevel-dark)",
          pointerEvents: "none",
        }}>
          copied — paste into Moxfield bulk edit
        </div>
      )}

      {/* ── Export menu ──────────────────────────────────────────────────────
          Three destinations, genuinely different jobs rather than three formats
          of one thing: a decklist to paste anywhere, the same list carrying our
          WREC tags (which are noise outside magikdex), and the Bracket Card site, the
          separate site that grades the deck (its Bracket Card) and prints it
          as proxies. Tapping the backdrop dismisses — a chooser escapable only
          by choosing is a trap. */}
      {exportMenu && (
        <div
          onClick={() => setExportMenu(false)}
          style={{
            position: "fixed", inset: 0, zIndex: 300,
            background: "rgba(0,0,0,0.6)",
            display: "flex", alignItems: "flex-end", justifyContent: "center",
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              width: "100%", maxWidth: 430,
              background: "var(--surface, #0c1414)",
              borderTop: "1px solid var(--bevel-dark)",
              padding: "10px 14px calc(env(safe-area-inset-bottom) + 18px)",
              display: "flex", flexDirection: "column", gap: 8,
            }}
          >
            {[
              ["plain text", "content_copy", () => handleExport(false)],
              ["plain text + moxfield tags", "sell", () => handleExport(true)],
            ].map(([label, icon, run]) => (
              <button
                key={label}
                onClick={() => { setExportMenu(false); run(); }}
                style={EXPORT_ITEM_STYLE}
              >
                <Icon name={icon} style={{ fontSize: 20, color: "var(--muted)" }} />
                {label}
              </button>
            ))}
            {/* A real link, not a button: it opens the Bracket Card site in the browser
                (the system browser from the native app), with the deck in the
                URL fragment. magikdex itself never calls ScryCheck. */}
            <a
              href={bracketCardHref ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!bracketCardHref}
              onClick={e => {
                if (!bracketCardHref) { e.preventDefault(); return; }
                setExportMenu(false);
                onExported?.();
              }}
              style={{ ...EXPORT_ITEM_STYLE, textDecoration: "none", boxSizing: "border-box", opacity: bracketCardHref ? 1 : 0.5 }}
            >
              <Icon name="open_in_new" style={{ fontSize: 20, color: "var(--muted)" }} />
              <span>
                bracket card + proxies
                <span style={{ display: "block", fontSize: 11, color: "var(--muted)" }}>opens in your browser</span>
              </span>
            </a>
            <button
              onClick={() => setExportMenu(false)}
              style={{
                minHeight: 44, background: "transparent", border: "none",
                color: "var(--muted)", fontFamily: "'JetBrains Mono', monospace",
                fontSize: 12, cursor: "pointer",
              }}
            >
              cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
