// The deck's stats (Ben, 2026-11-29): mana curve, type counts, and colored
// mana symbols against the lands that make each color. Two pieces, both fed a
// computeDeckStats() result by the deck view's one control bar: MiniCurve is
// the at-a-glance shape on the bar's STATS segment, StatsPanel is what opens
// under the bar. The panel's three bands fit a 320px screen with no sideways
// scroll.
//
// Colors are CSS vars from the caller, like WrecBand.

import ColorPips from "./ColorPips.jsx";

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

// The curve's shape at a glance: one thin bar per mana value, 0 to 7+.
export function MiniCurve({ curve, accent = "var(--primary)", muted = "var(--muted)", height = 14 }) {
  const max = Math.max(1, ...curve);
  return (
    <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "flex-end", gap: 2, height, flexShrink: 0 }}>
      {curve.map((n, i) => (
        <span key={i} style={{
          width: 3,
          height: n ? Math.max(2, Math.round((n / max) * height)) : 1,
          background: n ? accent : muted,
          opacity: n ? 0.9 : 0.4,
        }} />
      ))}
    </span>
  );
}

export function StatsPanel({
  stats,
  accent = "var(--primary)", muted = "var(--muted)", text = "var(--text)",
}) {
  const maxCurve = Math.max(1, ...stats.curve);
  const landLine = stats.mdfcLands
    ? `${stats.lands} + ${stats.mdfcLands} MDFC`
    : `${stats.lands}`;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, padding: "10px 0 12px" }}>
      {/* The two numbers people check most, big. */}
      <div style={{ display: "flex", gap: 24 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <span style={{ fontFamily: MONO, fontSize: 20, color: text }}>{stats.avgMv.toFixed(2)}</span>
          <span style={micro(muted)}>AVG MANA VALUE</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <span style={{ fontFamily: MONO, fontSize: 20, color: text }}>{landLine}</span>
          <span style={micro(muted)}>LANDS</span>
        </div>
      </div>

      {/* Mana curve: nonland cards by mana value. */}
      <section aria-label="Mana curve">
        <div style={{ ...micro(muted), marginBottom: 6 }}>
          MANA CURVE · {stats.nonlands} NONLAND
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 4, alignItems: "end" }}>
          {stats.curve.map((n, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
              <span style={{ fontFamily: MONO, fontSize: 11, color: n ? text : muted }}>{n || ""}</span>
              <div style={{
                width: "100%",
                height: n ? Math.max(3, Math.round((n / maxCurve) * 48)) : 2,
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
  );
}
