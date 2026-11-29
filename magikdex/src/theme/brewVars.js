// The brew takeover's fixed dark palette and the CSS-variable bridge, shared
// by Brew and the shared-deck page (moved out of Brew.jsx 2026-11-29).

// Brew sub-screens are always dark — card art is designed against dark.
// Teal on black (2026-11-11), the same palette as theme/tokens.js and the
// Bracket Card site: near-black grounds, one teal accent, a dimmer teal
// secondary.
export const BREW = {
  base:    "#060a0a",
  surface: "#0c1414",
  text:    "#e9f3f1",
  dim:     "#a2b8b5",
  accent:  "#2bc4ae",
  accent2: "#5fb3a6",
  red:     "#ff8f85",
  border:  "#223232",
};

// The brew-components were ported from Deck Stack, whose styles reference
// CSS custom properties (--bg, --color-surface, --bevel-*, etc.) in
// module-level style objects that can't call useTheme(). This bridge maps
// every Deck Stack variable onto the fixed Brew dark palette at the
// takeover root, so the ported components stay dark without per-file edits.
export const BREW_VARS = {
  "--bg": BREW.base,
  "--panel": BREW.surface,
  "--panel2": BREW.surface,
  "--text": BREW.text,
  "--text2": BREW.dim,
  "--muted": BREW.dim,
  "--primary": BREW.accent,
  "--secondary": BREW.accent2,
  "--success": BREW.accent2,
  "--danger": BREW.red,
  "--active": BREW.accent,
  "--color-bg": BREW.base,
  "--color-surface": BREW.surface,
  "--color-surface-raised": BREW.surface,
  "--color-chrome": BREW.surface,
  "--color-chrome-light": BREW.border,
  "--color-chrome-mid": BREW.dim,
  "--color-chrome-dark": BREW.border,
  "--color-titlebar": BREW.accent,
  "--color-titlebar-text": BREW.base,
  "--color-text-primary": BREW.text,
  "--color-text-secondary": BREW.dim,
  "--color-text-chrome": BREW.text,
  "--bevel-light": BREW.border,
  "--bevel-dark": BREW.border,
  "--bevel-inset-light": BREW.border,
  "--bevel-inset-dark": BREW.border,
  "--font-system": "'Atkinson Hyperlegible Next Variable', sans-serif",
  "--font-size-base": "13px",
  "--font-size-sm": "11px",
  "--font-size-lg": "16px",
  "--font-size-xl": "20px",
  "--space-1": "4px",
  "--space-2": "8px",
  "--space-3": "12px",
  "--space-4": "16px",
  "--space-5": "24px",
  "--space-6": "32px",
};
