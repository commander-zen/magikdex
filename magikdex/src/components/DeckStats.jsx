// The deck's STATS panel (Ben, 2026-11-29): mana curve, type counts, and
// colored mana symbols against the lands that make each color. Mobile first:
// closed, it's one 44px row with a mini curve and the two numbers people check
// most (average mana value, land count); open, three compact bands that fit a
// 320px screen with no sideways scroll.
//
// Colors are passed as CSS vars by the caller, like WrecBand, so it renders in
// the always-dark brew takeover and on the shared-deck page alike.

import { useMemo, useState } from "react";
import { computeDeckStats } from "../lib/deckStats.js";
import ColorPips from "./ColorPips.jsx";
import Icon from "./Icon.jsx";

const MONO = "'JetBrains Mono', monospace";
const CURVE_LABELS = ["0", "1", "2", "3", "4", "5", "6", "7+"];
// Short type labels so four fit across a phone at 9px.
const TYPE_SHORT = {
  Creature: "CREATURES", Planeswalker: "WALKERS", Battle: "BATTLES",
  Instant: "INSTANTS", Sorcery: "SORCERIES", Artifact: "ARTIFACTS",
  Enchantment: "ENCHANT", Land: "LANDS", Other: "OTHER",
};

const micro = (muted) => ({
  fontFamily: MONO, fontSize: 9, letterSpacing: "0.1em", color: muted,
  whiteSpace: "nowrap",
});

export default function DeckStats({
  items, cardData,
  accent = "var(--primary)", muted = "var(--muted)", text = "var(--text)",
  defaultOpen = false,
}) {
  const [open, setOpen] = useState(defaultOpen);
  const stats = useMemo(() => computeDeckStats(items, n => cardData[n]), [items, cardData]);
  const maxCurve = Math.max(1, ...stats.curve);
  const landLine = stats.mdfcLands
    ? `${stats.lands}+${stats.mdfcLands} LANDS`
    : `${stats.lands} LANDS`;

  return (
    <div style={{ borderBottom: "1px solid var(--bevel-dark)", marginBottom: 6 }}>
      <button
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-label="Deck stats: mana curve, types and colors"
        style={{
          width: "100%", minHeight: 44,
          display: "flex", alignItems: "center", gap: 10,
          background: "transparent", border: "none", padding: 0,
          cursor: "pointer", WebkitTapHighlightColor: "transparent",
        }}
      >
        <span style={{
          fontFamily: "'Zilla Slab', serif", fontWeight: 700,
          fontSize: 17, letterSpacing: "0.08em", color: accent,
        }}>STATS</span>
        {/* Mini curve: the shape at a glance without opening the panel. */}
        <span aria-hidden="true" style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 16 }}>
          {stats.curve.map((n, i) => (
            <span key={i} style={{
              width: 4,
              height: n ? Math.max(2, Math.round((n / maxCurve) * 16)) : 1,
              background: n ? accent : muted,
              opacity: n ? 0.9 : 0.4,
            }} />
          ))}
        </span>
        <span style={{
          flex: 1, minWidth: 0, textAlign: "right",
          fontFamily: MONO, fontSize: 11, letterSpacing: "0.04em", color: muted,
          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
        }}>
          AVG {stats.avgMv.toFixed(2)} · {landLine}
        </span>
        <Icon name={open ? "expand_less" : "expand_more"} style={{ fontSize: 18, color: muted }} />
      </button>

      {open && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14, padding: "4px 0 12px" }}>
          {/* Mana curve: nonland cards by mana value. */}
          <section aria-label="Mana curve">
            <div style={{ ...micro(muted), marginBottom: 6 }}>
              MANA CURVE · {stats.nonlands} NONLAND
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 4, alignItems: "end" }}>
              {stats.curve.map((n, i) => (
                <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
                  <span style={{ fontFamily: MONO, fontSize: 11, color: n ? text : muted }}>{n}</span>
                  <div style={{
                    width: "100%",
                    height: n ? Math.max(3, Math.round((n / maxCurve) * 64)) : 2,
                    background: n ? accent : muted,
                    opacity: n ? 1 : 0.35,
                  }} />
                  <span style={micro(muted)}>{CURVE_LABELS[i]}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Type counts: each card counted once, under its main type. */}
          {stats.types.length > 0 && (
            <section aria-label="Card types">
              <div style={{ ...micro(muted), marginBottom: 6 }}>TYPES</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", rowGap: 10 }}>
                {stats.types.map(t => (
                  <div key={t.key} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                    <span style={{ fontFamily: MONO, fontSize: 16, color: text }}>{t.n}</span>
                    <span style={micro(muted)}>{TYPE_SHORT[t.key] ?? t.label}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Colors: lands that make each color, against the colored mana
              symbols in the deck's spells. */}
          {stats.colors.length > 0 && (
            <section aria-label="Color sources">
              <div style={{ ...micro(muted), marginBottom: 6 }}>LANDS THAT MAKE IT · SYMBOLS IN SPELLS</div>
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${stats.colors.length}, 1fr)` }}>
                {stats.colors.map(c => (
                  <div key={c.color} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
                    <ColorPips identity={[c.color]} size={12} />
                    <span style={{ fontFamily: MONO, fontSize: 16, color: text }}>{c.sources}</span>
                    <span style={micro(muted)}>{c.pips} SYM</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {stats.unresolved > 0 && (
            <div style={micro(muted)}>{stats.unresolved} CARD{stats.unresolved === 1 ? "" : "S"} STILL LOADING</div>
          )}
        </div>
      )}
    </div>
  );
}
