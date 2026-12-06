import { loadFonts, layoutCard, layoutSheet, renderCardSVG, renderSheetPDF, PAPERS, MAX_CARDS } from "./card.js";
import { GAME_STYLES, MAX_TAGS } from "./tags.js";

const $ = sel => document.querySelector(sel);

// The sheet: up to nine decks, each with its own game style and tags. `sel` is
// the card the style/tag controls are editing.
// `adding`: the input is open to add another deck while cards already exist.
const state = { cards: [], sel: -1, paper: "letter", adding: false };

// ── Kept in this browser, so a refresh doesn't throw away a half-built sheet.
// A convenience only: storage can be blocked or empty, and the page works
// without it.
const STORE_KEY = "deck-stats:sheet:v1";

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({ cards: state.cards, paper: state.paper }));
  } catch { /* storage unavailable */ }
}

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? "null");
    if (Array.isArray(saved?.cards)) state.cards = saved.cards.slice(0, MAX_CARDS);
    if (PAPERS[saved?.paper]) state.paper = saved.paper;
    state.sel = state.cards.length - 1;
  } catch { /* storage unavailable or corrupt */ }
}

const fontsReady = loadFonts();
const current = () => state.cards[state.sel] ?? null;

// ── Input: one deck link ────────────────────────────────────────────────────
function deckLink() {
  const url = $("#deck-url").value.trim();
  if (!url) throw new Error("Paste a Moxfield or Archidekt deck link.");
  return url;
}

// ── Analyze: each deck becomes the next card on the sheet ───────────────────
$("#deck-form").addEventListener("submit", async e => {
  e.preventDefault();
  setError(null);
  // Checked before calling ScryCheck, so a full sheet never spends a request.
  if (state.cards.length >= MAX_CARDS) {
    setError(`The sheet is full (${MAX_CARDS}). Download it, or remove a deck.`);
    return;
  }
  let url;
  try { url = deckLink(); } catch (err) { setError(err.message); return; }

  const btn = $("#analyze");
  btn.disabled = true;
  btn.textContent = "reading your deck…";
  try {
    let res;
    try {
      res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
    } catch {
      throw new Error("Couldn't reach the analyzer. Check your connection.");
    }
    const json = await res.json().catch(() => null);
    if (!res.ok || !json) throw new Error(json?.error ?? `Analysis failed (${res.status}).`);
    await fontsReady;
    // The same deck again is a refresh, not a second card: it keeps its place
    // and its tags, and its QR page (same id) now shows the new score.
    const at = json.cardId ? state.cards.findIndex(c => c.stats.cardId === json.cardId) : -1;
    if (at >= 0) {
      state.cards[at].stats = json;
      state.sel = at;
    } else {
      state.cards.push({ stats: json, gameStyle: "", tags: [] });
      state.sel = state.cards.length - 1;
    }
    state.adding = false;
    $("#deck-url").value = "";
    commit();
    $("#result").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (err) {
    setError(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "make my bracket card";
  }
});

$("#cancel").addEventListener("click", () => {
  state.adding = false;
  setError(null);
  render();
});

$("#add").addEventListener("click", () => {
  state.adding = true;
  render();
  $("#deck-url").focus();
});

function setError(msg) {
  const el = $("#error");
  el.hidden = !msg;
  el.textContent = msg ?? "";
}

// ── Game style: one of four, tap the active one to clear it ─────────────────
const styleRow = $("#game-styles");
for (const [value, label] of GAME_STYLES) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "chip";
  b.textContent = label;
  b.dataset.value = value;
  b.addEventListener("click", () => {
    const card = current();
    if (!card) return;
    card.gameStyle = card.gameStyle === value ? "" : value;
    commit();
  });
  styleRow.append(b);
}

// ── Play style: up to three. EDHREC suggestions, or typed + enter ──────────
// Lowercase, like every other label on the card ("casual", "trash magic").
function addTag(raw) {
  const card = current();
  const v = String(raw ?? "").trim().toLowerCase();
  if (card && v && card.tags.length < MAX_TAGS && !card.tags.includes(v)) card.tags.push(v);
  $("#tag-input").value = "";
  commit();
}

$("#tag-input").addEventListener("keydown", e => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  addTag(e.target.value);
});
$("#tag-input").addEventListener("input", renderSuggestions);

// Nothing until you type (Ben, in magikdex: "i dont want all the chips just
// the search bar"). Then the commander's EDHREC themes that match, in
// EDHREC's rank order. A card saved before themes existed simply has none.
function renderSuggestions() {
  const card = current();
  const q = $("#tag-input").value.trim().toLowerCase();
  const themes = q && card ? (card.stats.themes ?? []) : [];
  const hits = themes
    .filter(t => t.toLowerCase().includes(q) && !card.tags.includes(t.toLowerCase()))
    .slice(0, 12);
  $("#suggestions").replaceChildren(...hits.map(t => chip(t.toLowerCase(), false, () => addTag(t))));
}

// ── Paper + download ────────────────────────────────────────────────────────
const paperRow = $("#papers");
for (const [key, p] of Object.entries(PAPERS)) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "chip";
  b.textContent = p.label;
  b.dataset.value = key;
  b.addEventListener("click", () => { state.paper = key; commit(); });
  paperRow.append(b);
}

$("#download").addEventListener("click", () => {
  if (!state.cards.length) return;
  const doc = renderSheetPDF(sheet());
  const name = state.cards.length === 1
    ? (cardStats(state.cards[0]).title || "deck").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    : `sheet-${state.cards.length}`;
  doc.save(`deck-stats-${name}.pdf`);
});

// ── Render ──────────────────────────────────────────────────────────────────
function cardStats(card) {
  const s = card.stats;
  return {
    // The commander is the name on the card; a partner pair prints both. The
    // deck's own name is the fallback.
    title: s.commanders?.length ? s.commanders.join(" // ") : s.name,
    score: s.score,
    bracket: s.bracket,
    // This deck's permanent page, which shows the latest saved score. Without
    // one (storage not set up, or a pasted list) fall back to the deck itself.
    qrUrl: s.cardId ? `${location.origin}/c/${s.cardId}` : (s.sourceUrl || s.deckUrl || "https://scrycheck.com/"),
    asOf: (s.scoredAt ?? "").slice(0, 10) || null,
    catalogSeed: s.sourceUrl || `${s.commanders?.join("|")}|${s.name}`,
    gameStyleLabel: GAME_STYLES.find(([v]) => v === card.gameStyle)?.[1] ?? null,
    tags: card.tags,
  };
}

const sheet = () => layoutSheet(state.cards.map(c => layoutCard(cardStats(c))), state.paper);

function commit() {
  save();
  render();
}

function chip(text, on, onClick, label) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = on ? "chip on" : "chip";
  b.textContent = text;
  if (label) b.setAttribute("aria-label", label);
  b.addEventListener("click", onClick);
  return b;
}

function render() {
  const card = current();
  const has = state.cards.length > 0;
  // One input until there is a card; then the card, with the input one tap away.
  $("#deck-form").hidden = has && !state.adding;
  $("#result").hidden = !has || state.adding;
  $("#lede").hidden = has;
  $("#cancel").hidden = !has;
  $("#count").textContent = `${state.cards.length} / ${MAX_CARDS}`;
  $("#decks").hidden = state.cards.length < 2;
  $("#add").hidden = state.cards.length >= MAX_CARDS;
  $("#download").textContent = state.cards.length > 1 ? `print all ${state.cards.length} cards` : "print it";

  // The decks on the sheet, in print order. Tap one to look at it.
  $("#deck-list-rows").replaceChildren(...state.cards.map((c, i) => {
    const row = document.createElement("div");
    row.className = i === state.sel ? "deck-row on" : "deck-row";
    const pick = document.createElement("button");
    pick.type = "button";
    pick.className = "deck-pick";
    pick.textContent = `${i + 1}. ${cardStats(c).title || "untitled deck"}`;
    pick.addEventListener("click", () => { state.sel = i; render(); });
    const del = chip("×", false, () => {
      state.cards.splice(i, 1);
      state.sel = Math.min(state.sel, state.cards.length - 1);
      commit();
    }, `Remove ${cardStats(c).title}`);
    row.append(pick, del);
    return row;
  }));

  for (const b of styleRow.children) b.classList.toggle("on", b.dataset.value === card?.gameStyle);
  for (const b of paperRow.children) b.classList.toggle("on", b.dataset.value === state.paper);

  $("#tags").replaceChildren(...(card?.tags ?? []).map(tag =>
    chip(`${tag} ×`, true, () => { card.tags = card.tags.filter(t => t !== tag); commit(); }, `Remove ${tag}`),
  ));
  $("#tag-input").hidden = !card || card.tags.length >= MAX_TAGS;
  renderSuggestions();
  $("#editing").textContent = card ? `editing ${cardStats(card).title}` : "";

  if (card) $("#preview").innerHTML = renderCardSVG(layoutCard(cardStats(card)));
}

restore();
fontsReady.then(render, () => setError("The card fonts failed to load. Refresh to try again."));
