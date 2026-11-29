import { useEffect, useMemo, useRef, useState } from "react";
import { searchCommanders, getCardImage } from "../lib/scryfall.js";
import { outsideIdentity } from "../lib/deckStats.js";
import ColorPips from "../components/ColorPips.jsx";
import Icon from "../components/Icon.jsx";

// Swaps the deck's commander for another card (Ben, 2026-11-29). A bottom
// sheet, same shape as PartnerPickerSheet: type a name, tap a result, then a
// confirm step that says what happens to the deck before anything is written.
//
// Every card stays in the deck. The confirm step counts the ones outside the
// new commander's colours, and the deck view marks them afterwards, so the
// user decides what to cut instead of the app deleting cards for them.
//
// Rendered inline (no portal) for the same reason as PartnerPickerSheet: the
// --primary/--muted variables live on Brew's takeover root.
const MONO = "'JetBrains Mono', monospace";

export default function ChangeCommanderSheet({
  open, currentName, partner, items, cardData, onConfirm, onClose,
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState({ forQuery: "", list: [] });
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  const trimmed = query.trim();
  const searching = trimmed.length >= 2 && results.forQuery !== trimmed;
  const list = results.forQuery === trimmed ? results.list : [];

  // Debounced Scryfall commander search. Only the post-await write sets state.
  useEffect(() => {
    if (!open || trimmed.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      const found = await searchCommanders(trimmed, { signal: ctrl.signal });
      if (!ctrl.signal.aborted) setResults({ forQuery: trimmed, list: found });
    }, 250);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [open, trimmed]);

  // Cards in the main deck that the picked commander's colours don't cover.
  const offColor = useMemo(() => {
    if (!picked) return 0;
    const identity = picked.color_identity ?? [];
    return items.reduce(
      (n, { name, quantity }) => n + (outsideIdentity(cardData[name], identity) ? quantity : 0), 0);
  }, [picked, items, cardData]);
  const inDeck = picked ? items.some(i => i.name === picked.name) : false;

  function close() {
    if (busy) return;
    setPicked(null);
    setError(null);
    onClose();
  }

  async function confirm() {
    if (busy || !picked) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm(picked);
      // Success remounts the deck view, so this sheet goes with it.
    } catch (err) {
      setError(err?.message ?? "couldn't change the commander");
      setBusy(false);
    }
  }

  const rowStyle = {
    display: "flex", alignItems: "center", gap: 10,
    width: "100%", minHeight: 52, padding: "6px 0",
    background: "transparent", border: "none",
    borderBottom: "1px solid var(--bevel-dark)",
    color: "var(--text)",
    fontFamily: "'Zilla Slab', serif", fontSize: 15,
    textAlign: "left", cursor: "pointer",
    WebkitTapHighlightColor: "transparent",
  };
  const note = { fontFamily: MONO, fontSize: 12, lineHeight: 1.5, color: "var(--muted)" };

  return (
    <>
      <div
        onClick={close}
        style={{
          position: "fixed", inset: 0, zIndex: 270,
          background: "rgba(0,0,0,0.6)",
          opacity: open ? 1 : 0,
          pointerEvents: open ? "auto" : "none",
          transition: "opacity 0.28s",
        }}
      />
      <div style={{
        position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 271,
        display: "flex", justifyContent: "center",
        transform: open ? "translateY(0)" : "translateY(100%)",
        transition: "transform 0.32s cubic-bezier(0.32, 0.72, 0, 1)",
        pointerEvents: open ? "auto" : "none",
      }}>
        <div style={{
          width: "100%", maxWidth: 600, maxHeight: "85dvh",
          background: "var(--bg)",
          borderTop: "1px solid var(--bevel-dark)",
          display: "flex", flexDirection: "column", overflow: "hidden",
        }}>
          <div style={{
            flexShrink: 0,
            display: "flex", alignItems: "center", justifyContent: "space-between",
            padding: "16px 20px 10px",
          }}>
            {picked ? (
              <button
                onClick={() => { if (!busy) { setPicked(null); setError(null); } }}
                aria-label="Back to search"
                style={{
                  minHeight: 44, marginLeft: -8, padding: "0 8px",
                  display: "flex", alignItems: "center", gap: 4,
                  background: "transparent", border: "none",
                  color: "var(--muted)", cursor: "pointer",
                  fontFamily: MONO, fontSize: 12, letterSpacing: "0.1em",
                  WebkitTapHighlightColor: "transparent",
                }}
              >
                <Icon name="arrow_back" style={{ fontSize: 16 }} /> BACK
              </button>
            ) : (
              <span style={{ fontFamily: MONO, fontSize: 12, letterSpacing: "0.1em", color: "var(--muted)" }}>
                CHANGE COMMANDER
              </span>
            )}
            <button
              onClick={close}
              aria-label="Close"
              style={{
                width: 44, height: 44, marginRight: -10,
                display: "flex", alignItems: "center", justifyContent: "center",
                background: "transparent", border: "none",
                color: "var(--muted)", cursor: "pointer",
                WebkitTapHighlightColor: "transparent",
              }}
            >
              <Icon name="close" style={{ fontSize: 22 }} />
            </button>
          </div>

          {!picked ? (
            <>
              <div style={{ flexShrink: 0, padding: "0 20px 8px" }}>
                <div style={{
                  display: "flex", alignItems: "center", gap: 8,
                  minHeight: 44, padding: "0 12px",
                  border: "1px solid var(--bevel-dark)", background: "var(--panel)",
                }}>
                  <Icon name="search" style={{ fontSize: 16, color: "var(--muted)" }} />
                  <input
                    ref={inputRef}
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="new commander's name"
                    aria-label="Search for a new commander"
                    autoCapitalize="none" autoCorrect="off" spellCheck={false}
                    enterKeyHint="search"
                    style={{
                      flex: 1, minWidth: 0,
                      background: "transparent", border: "none", outline: "none",
                      color: "var(--text)",
                      // 16px stops iOS zooming the page on focus.
                      fontFamily: "'Zilla Slab', serif", fontSize: 16,
                    }}
                  />
                </div>
              </div>
              <div style={{
                flex: 1, minHeight: 0, overflowY: "auto",
                padding: "0 20px calc(env(safe-area-inset-bottom) + 24px)",
              }}>
                {trimmed.length < 2 && (
                  <div style={{ ...note, padding: "12px 0" }}>
                    Your cards all stay in the deck. Anything outside the new commander's colors gets marked so you can cut it.
                  </div>
                )}
                {searching && <div style={{ ...note, padding: "12px 0" }}>searching…</div>}
                {!searching && trimmed.length >= 2 && list.length === 0 && (
                  <div style={{ ...note, padding: "12px 0" }}>no commanders match</div>
                )}
                {list.map(card => {
                  const current = card.name === currentName;
                  return (
                    <button
                      key={card.id ?? card.name}
                      onClick={() => { if (!current) { inputRef.current?.blur(); setPicked(card); } }}
                      disabled={current}
                      style={{ ...rowStyle, opacity: current ? 0.45 : 1 }}
                    >
                      <img
                        src={getCardImage(card, "art_crop")}
                        alt=""
                        draggable={false}
                        style={{ width: 34, height: 26, objectFit: "cover", borderRadius: "5.5% / 4%", flexShrink: 0 }}
                      />
                      <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {card.name}
                      </span>
                      {current
                        ? <span style={{ ...note, fontSize: 10 }}>CURRENT</span>
                        : <ColorPips identity={card.color_identity} size={10} gap={3} />}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div style={{
              flex: 1, minHeight: 0, overflowY: "auto",
              padding: "0 20px calc(env(safe-area-inset-bottom) + 20px)",
              display: "flex", flexDirection: "column", gap: 14,
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <img
                  src={getCardImage(picked, "art_crop")}
                  alt=""
                  draggable={false}
                  style={{ width: 64, height: 48, objectFit: "cover", borderRadius: "5.5% / 4%", flexShrink: 0 }}
                />
                <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                  <span style={{ fontFamily: "'Zilla Slab', serif", fontWeight: 700, fontSize: 18, color: "var(--text)" }}>
                    {picked.name}
                  </span>
                  <ColorPips identity={picked.color_identity} size={12} />
                </div>
              </div>

              <div style={{ ...note, display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ color: offColor ? "var(--danger)" : "var(--muted)" }}>
                  {offColor
                    ? `${offColor} card${offColor === 1 ? " is" : "s are"} outside these colors. They stay in the deck, marked so you can cut them.`
                    : "Every card in the deck fits these colors."}
                </span>
                <span>{currentName} comes out of the command zone and isn't added to the deck.</span>
                {partner && <span>The partner, {partner.name}, comes off too.</span>}
                {inDeck && <span>{picked.name} moves from the deck list to the command zone.</span>}
              </div>

              {error && <div style={{ ...note, color: "var(--danger)" }}>{error}</div>}

              <button
                onClick={confirm}
                disabled={busy}
                style={{
                  minHeight: 48, width: "100%",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                  background: "var(--primary)", border: "none",
                  color: "var(--bg)",
                  fontFamily: MONO, fontSize: 13, letterSpacing: "0.08em", fontWeight: 700,
                  cursor: busy ? "default" : "pointer",
                  opacity: busy ? 0.6 : 1,
                  WebkitTapHighlightColor: "transparent",
                }}
              >
                <Icon name="swap_horiz" style={{ fontSize: 16 }} />
                {busy ? "CHANGING…" : "CHANGE COMMANDER"}
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
