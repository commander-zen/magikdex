// Sample hand (Ben, 2026-11-29): shuffle the 99 and deal an opening 7, the
// way Moxfield's sample hand does, built for a phone. The whole hand fits on
// one screen as a 3-across grid; tap a card to read it full size. NEW HAND
// reshuffles and deals 7 again, DRAW adds the next card from the library.
//
// Read-only: nothing here touches the deck. Rendered inline (no portal) so it
// keeps the brew takeover's CSS variables.

import { useState } from "react";
import { getCardImage } from "../lib/scryfall.js";
import { frontTypeLine } from "../lib/deckTypes.js";
import Icon from "./Icon.jsx";

const MONO = "'JetBrains Mono', monospace";
const HAND_SIZE = 7;

// Fisher–Yates on a copy, with crypto randomness where it exists.
function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    let r;
    if (globalThis.crypto?.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      r = buf[0] / 2 ** 32;
    } else {
      r = Math.random();
    }
    const j = Math.floor(r * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// One entry per physical card: "8 Forest" becomes eight Forests.
function libraryOf(items) {
  const out = [];
  for (const { name, quantity } of items) {
    for (let i = 0; i < (quantity ?? 1); i++) out.push({ name, key: `${name}#${i}` });
  }
  return out;
}

const barButton = {
  flex: 1, minHeight: 48,
  display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
  background: "transparent",
  border: "1px solid var(--primary)",
  color: "var(--primary)",
  fontFamily: MONO, fontSize: 13, letterSpacing: "0.1em",
  borderRadius: 0, cursor: "pointer", WebkitTapHighlightColor: "transparent",
};

export default function SampleHand({ items, cardData, onClose }) {
  const [library, setLibrary] = useState(() => shuffle(libraryOf(items)));
  const [drawn, setDrawn] = useState(HAND_SIZE);
  const [deal, setDeal] = useState(1);   // which hand this is, 1 = the first
  const [zoom, setZoom] = useState(null);

  const hand = library.slice(0, drawn);
  const lands = hand.filter(c => /\bLand\b/.test(frontTypeLine(cardData[c.name]))).length;
  const canDraw = drawn < library.length;

  function newHand() {
    setLibrary(shuffle(libraryOf(items)));
    setDrawn(HAND_SIZE);
    setDeal(d => d + 1);
  }

  return (
    <div
      role="dialog"
      aria-label="Sample hand"
      style={{
        position: "fixed", inset: 0, zIndex: 300,
        background: "var(--bg)",
        display: "flex", flexDirection: "column",
        paddingTop: "env(safe-area-inset-top)",
      }}
    >
      {/* Header: what this is, and the one number people check first. */}
      <div style={{
        width: "100%", maxWidth: 430, margin: "0 auto", boxSizing: "border-box",
        display: "flex", alignItems: "center", gap: 8, padding: "6px 12px 6px 16px",
      }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontFamily: "'Zilla Slab', serif", fontWeight: 700,
            fontSize: 17, letterSpacing: "0.08em", color: "var(--primary)",
          }}>SAMPLE HAND</div>
          <div style={{ fontFamily: MONO, fontSize: 11, letterSpacing: "0.06em", color: "var(--muted)" }}>
            {hand.length} CARDS · {lands} LAND{lands === 1 ? "" : "S"}
            {deal > 1 ? ` · HAND ${deal}` : ""}
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Close sample hand"
          style={{
            width: 44, height: 44, flexShrink: 0,
            display: "flex", alignItems: "center", justifyContent: "center",
            background: "transparent", border: "none", color: "var(--muted)",
            cursor: "pointer", WebkitTapHighlightColor: "transparent",
          }}
        >
          <Icon name="close" style={{ fontSize: 22 }} />
        </button>
      </div>

      {/* The hand: three across, so an opening 7 fits on one phone screen. */}
      <div style={{ flex: 1, overflowY: "auto", WebkitOverflowScrolling: "touch" }}>
        <div style={{
          width: "100%", maxWidth: 430, margin: "0 auto", boxSizing: "border-box",
          display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6,
          padding: "4px 12px 16px",
        }}>
          {hand.map(c => {
            const card = cardData[c.name];
            const img = card ? getCardImage(card, "normal") : null;
            return (
              <button
                key={c.key}
                onClick={() => setZoom(c.name)}
                aria-label={c.name}
                style={{
                  aspectRatio: "63 / 88", width: "100%", padding: 0,
                  border: "none", borderRadius: "4.5% / 3.2%", overflow: "hidden",
                  background: "var(--panel)",
                  cursor: "pointer", WebkitTapHighlightColor: "transparent",
                }}
              >
                {img ? (
                  <img src={img} alt="" loading="eager"
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                ) : (
                  <span style={{
                    display: "flex", alignItems: "center", justifyContent: "center",
                    height: "100%", padding: 6, boxSizing: "border-box",
                    fontFamily: MONO, fontSize: 11, color: "var(--text)", textAlign: "center",
                  }}>{c.name}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Thumb-height actions. */}
      <div style={{
        width: "100%", maxWidth: 430, margin: "0 auto", boxSizing: "border-box",
        display: "flex", gap: 8,
        padding: "8px 12px calc(env(safe-area-inset-bottom) + 12px)",
      }}>
        <button onClick={newHand} style={barButton}>
          <Icon name="shuffle" style={{ fontSize: 18 }} />new hand
        </button>
        <button
          onClick={() => setDrawn(n => n + 1)}
          disabled={!canDraw}
          style={{ ...barButton, opacity: canDraw ? 1 : 0.4, cursor: canDraw ? "pointer" : "default" }}
        >
          <Icon name="add" style={{ fontSize: 18 }} />draw
        </button>
      </div>

      {/* Full-size read of one card; tap anywhere to dismiss. */}
      {zoom && (
        <div
          onClick={() => setZoom(null)}
          style={{
            position: "fixed", inset: 0, zIndex: 301,
            background: "rgba(0,0,0,0.85)",
            display: "flex", alignItems: "center", justifyContent: "center",
            padding: 16,
          }}
        >
          {cardData[zoom] && getCardImage(cardData[zoom], "normal") ? (
            <img
              src={getCardImage(cardData[zoom], "normal")}
              alt={zoom}
              style={{ width: "min(92vw, 420px)", borderRadius: "4.5% / 3.2%" }}
            />
          ) : (
            <span style={{ fontFamily: MONO, color: "var(--text)" }}>{zoom}</span>
          )}
        </div>
      )}
    </div>
  );
}
