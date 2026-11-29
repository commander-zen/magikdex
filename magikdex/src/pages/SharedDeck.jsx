// A deck someone shared with a Magikdex link (Ben, 2026-11-29). Read-only:
// the commander, the stats panel, and the list grouped by type. Tap a card to
// read it. COPY LIST gives the list in the same text Magikdex's own import
// reads, so a viewer can add it to their own dex; OPEN MAGIKDEX drops the
// shared deck and shows the app.
//
// The deck comes from the link's fragment (lib/deckShare.js), so it is shown
// as plain text and card data only: nothing in it is ever run or followed.

import { useEffect, useMemo, useState } from "react";
import { getCardDataBatch, getCardImage } from "../lib/scryfall.js";
import { TYPE_ORDER, TYPE_LABEL, typeBucket } from "../lib/deckTypes.js";
import { BREW, BREW_VARS } from "../theme/brewVars.js";
import DeckStats from "../components/DeckStats.jsx";
import Icon from "../components/Icon.jsx";

const MONO = "'JetBrains Mono', monospace";

function listText(deck) {
  const lines = deck.commanders.length
    ? ["Commander", ...deck.commanders.map(n => `1 ${n}`), ""]
    : [];
  for (const c of deck.cards) lines.push(`${c.quantity} ${c.name}`);
  return lines.join("\n");
}

export default function SharedDeck({ deck, onClose }) {
  const [cardData, setCardData] = useState({});
  const [zoom, setZoom] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const names = [...deck.commanders, ...deck.cards.map(c => c.name)];
    getCardDataBatch(names).then(({ data }) => {
      if (cancelled) return;
      // Names the cache couldn't find resolve to null so they stop "loading".
      const next = {};
      for (const n of names) next[n] = data[n] ?? null;
      setCardData(next);
    }).catch(() => { /* the list still shows by name */ });
    return () => { cancelled = true; };
  }, [deck]);

  const total = deck.cards.reduce((n, c) => n + c.quantity, 0) + deck.commanders.length;

  const groups = useMemo(() => {
    const map = new Map();
    for (const c of deck.cards) {
      const k = typeBucket(cardData[c.name]);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(c);
    }
    return TYPE_ORDER.filter(k => map.has(k)).map(k => ({
      key: k,
      label: TYPE_LABEL[k],
      items: [...map.get(k)].sort((a, b) => a.name.localeCompare(b.name)),
    }));
  }, [deck, cardData]);

  async function copyList() {
    const text = listText(deck);
    try {
      await navigator.clipboard?.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch { /* clipboard blocked: nothing else to do here */ }
  }

  const commanderCards = deck.commanders.map(n => ({ name: n, card: cardData[n] }));

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 200,
      background: BREW.base, color: BREW.text,
      overflowY: "auto", WebkitOverflowScrolling: "touch",
      ...BREW_VARS,
    }}>
      <div style={{
        width: "100%", maxWidth: 430, margin: "0 auto", boxSizing: "border-box",
        padding: "calc(env(safe-area-inset-top) + 12px) 16px calc(env(safe-area-inset-bottom) + 96px)",
      }}>
        <div style={{ fontFamily: MONO, fontSize: 11, letterSpacing: "0.12em", color: "var(--muted)" }}>
          SHARED DECK · {total} CARDS
        </div>

        {/* Commander art: tap to read the card. */}
        <div style={{ display: "flex", gap: 8, margin: "10px 0 12px" }}>
          {commanderCards.map(({ name, card }) => {
            const art = card ? getCardImage(card, "art_crop") : null;
            return (
              <button
                key={name}
                onClick={() => setZoom(name)}
                style={{
                  flex: 1, minWidth: 0, padding: 0, border: "none",
                  background: "transparent", textAlign: "left",
                  cursor: "pointer", WebkitTapHighlightColor: "transparent",
                }}
              >
                {art && (
                  <img src={art} alt="" style={{
                    width: "100%", aspectRatio: "4 / 3", objectFit: "cover", display: "block",
                  }} />
                )}
                <div style={{
                  fontFamily: "'Zilla Slab', serif", fontWeight: 700,
                  fontSize: 18, lineHeight: 1.2, color: "var(--text)", marginTop: 6,
                }}>{name}</div>
              </button>
            );
          })}
        </div>

        <DeckStats items={deck.cards} cardData={cardData} defaultOpen />

        {groups.map(g => {
          const n = g.items.reduce((a, c) => a + c.quantity, 0);
          return (
            <div key={g.key}>
              <div style={{
                fontFamily: MONO, fontSize: 13, letterSpacing: "0.12em",
                color: "var(--text2)", padding: "14px 0 3px",
              }}>{g.label} · {n}</div>
              {g.items.map(c => (
                <button
                  key={c.name}
                  onClick={() => setZoom(c.name)}
                  style={{
                    width: "100%", minHeight: 44,
                    display: "flex", alignItems: "center", gap: 10,
                    background: "transparent", border: "none",
                    borderBottom: "1px solid var(--bevel-dark)",
                    padding: "0 2px", textAlign: "left",
                    color: "var(--text)", fontSize: 15,
                    cursor: "pointer", WebkitTapHighlightColor: "transparent",
                  }}
                >
                  <span style={{ fontFamily: MONO, fontSize: 12, color: "var(--muted)", width: 18 }}>{c.quantity}</span>
                  <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {c.name}
                  </span>
                </button>
              ))}
            </div>
          );
        })}
      </div>

      {/* Thumb-height actions. */}
      <div style={{
        position: "fixed", left: 0, right: 0, bottom: 0,
        background: `linear-gradient(to top, ${BREW.base} 70%, transparent)`,
      }}>
        <div style={{
          width: "100%", maxWidth: 430, margin: "0 auto", boxSizing: "border-box",
          display: "flex", gap: 8,
          padding: "16px 12px calc(env(safe-area-inset-bottom) + 12px)",
        }}>
          {[
            [copied ? "copied" : "copy list", copied ? "check" : "add", copyList],
            ["open magikdex", "arrow_forward", onClose],
          ].map(([label, icon, run]) => (
            <button key={label} onClick={run} style={{
              flex: 1, minHeight: 48,
              display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
              background: "transparent", border: "1px solid var(--primary)",
              color: "var(--primary)", fontFamily: MONO, fontSize: 13, letterSpacing: "0.08em",
              borderRadius: 0, cursor: "pointer", WebkitTapHighlightColor: "transparent",
            }}>
              <Icon name={icon} style={{ fontSize: 18 }} />{label}
            </button>
          ))}
        </div>
      </div>

      {zoom && (
        <div
          onClick={() => setZoom(null)}
          style={{
            position: "fixed", inset: 0, zIndex: 201,
            background: "rgba(0,0,0,0.85)",
            display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
          }}
        >
          {cardData[zoom] && getCardImage(cardData[zoom], "normal") ? (
            <img src={getCardImage(cardData[zoom], "normal")} alt={zoom}
              style={{ width: "min(92vw, 420px)", borderRadius: "4.5% / 3.2%" }} />
          ) : (
            <span style={{ fontFamily: MONO, color: BREW.text }}>{zoom}</span>
          )}
        </div>
      )}
    </div>
  );
}
