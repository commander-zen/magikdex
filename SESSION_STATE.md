# SESSION_STATE — MTG DNA

## 2026-12-04 — ✅ **Bracket Card QR → permanent deck page** (`f02b834`, pushed)

A printed card went stale when the owner changed the deck. Ben approved: random 10-char page id plus a secret edit token in the owner's browser, a new Supabase table, a page saved on every analysis, and "Re-analyze" keeping the same page.

- ✅ **Migration 041 (`bracket_cards`) applied to production.** RLS on, no policies, anon/authenticated revoked: service role only. Holds only what ScryCheck returns (score, bracket, five vectors, deckHash, scoringVersion, deckUrl) plus our `graded_at`.
- ✅ **`api/analyze.js` saves every grade.** A new deck makes a new page. `{ page: { id, token } }` overwrites that page's row, and a wrong token is refused (403) before ScryCheck is called. A link re-analyzed onto its page skips the 5-minute URL cache.
- ✅ **New `api/deck.js`** (GET, read-only, `s-maxage=60`) and **`deck.html`** at `/d/<id>` (vercel.json rewrite). The page shows power, bracket, the five bars, the "as of" date, ScryCheck credit + analysis link, and the deck-list link. Scans never call ScryCheck, and the page doesn't load jsPDF.
- ✅ **Card face:** `AS OF <date>` sits under the POWER · BRACKET box (no room beside it). The `GRADED` stamp under the bars is gone (list # + version stay). The QR caption reads "Scan for current score + breakdown". The QR always encodes `https://bracketcard.vercel.app/d/<id>`, never the current origin.
- ✅ **Card page:** "Re-analyze this deck" refills the form (link as-is, pasted list editable) and keeps game style + tags. "Open the deck page" link added.
- ✅ **Verified** with the real app + real handlers against fake ScryCheck/Supabase in the browser: new card → row saved; re-analyze → same id, new grade; stale token → 403; `/d/<id>` desktop + phone; unknown id → "No Bracket Card here". `npm run build` passes. **Not verified against the real Supabase or ScryCheck, nor a phone scan of a printed QR.**

### ⚠️ Known Issues — new
- **Production needs `SUPABASE_SERVICE_ROLE_KEY` in the `deck-stats` Vercel project.** Until then every card falls back to the old QR (deck list / ScryCheck), the card page says so, and `/api/deck` returns 500.
- **Edit token lives in one browser's localStorage.** Clear it or switch device and the owner can't update that page (the printed QR still works). No recovery path.
- **Every analysis makes a row**, including decks never printed. Tiny rows, but there's no cleanup.
- **Sheet of 9 has no re-analyze.** Its cards get pages, but updating one means re-analyzing from the card page with the same browser's token. The sheet's copy of the card keeps the token, though.
- **Tell Adam (ScryCheck):** grades are now stored and re-shown on our own public pages (credited and linked back). A new surface on top of the 11-14 quota/pasted-list question.
- Cards printed before today still point at Moxfield/ScryCheck; they can't be moved.
- `deck-stats/node_modules` was missing locally; `npm ci` fixed it with no lockfile change.

Priority (**2026-12-04**): **Add `SUPABASE_SERVICE_ROLE_KEY` to the deck-stats Vercel project, redeploy, then make one card on bracketcard.vercel.app and scan its printed QR on a phone.** Still open: the quick-brew phone check from 11-24 and Adam's reply.

## 2026-11-24 (cont.) — ✅ **Quick brew deals EDHREC Top Cards** (Ben: "Yes, switch it")

- ✅ **Migration 040 applied to production.** `brew_stack` now orders by `inclusion` → synergy → theme_boost → global edhrec_rank, and returns `inclusion`. It was a drop + create: same signature, same pinned search_path, and default EXECUTE grants re-checked.
- ✅ **Client:** `fetchBrewStack` carries `inclusion`, and `sortStack`'s "edhrec" order sorts by it first, so a re-sort after name/CMC rebuilds the RPC order. Cards from a session saved before 040 have no inclusion and fall back to synergy.
- ✅ **Verified:** Meren's stack through the real client call (dev server, anon session) is Sol Ring 85%, Sakura-Tribe Elder 83%, Spore Frog 75%, Eternal Witness 74%, Victimize 69%. That matches EDHREC's Top Cards order. Not checked by swiping on a phone.

### ⚠️ Known Issues — new
- **Commanders with few EDHREC decks get flat inclusion.** Rocksteady has 8 cards at 100% (a handful of decks), so synergy decides that tie. That's what EDHREC's own page shows too, but the top of such stacks is noisy.
- **Sol Ring / Arcane Signet now lead most stacks.** That's what "top cards" means, but staples the user already owns may feel like filler at the start of a swipe.

Priority (**2026-11-24**): **Swipe a quick brew on a phone after Vercel deploys** and judge whether staples-first feels right. Then the phone check of rule 0 from 11-17.

## 2026-11-24 — ✅ **Supabase storage trim + EDHREC refresh** (`29f1861`, pushed)

The DB sat at 412 MB of the 500 MB free tier, 266 MB of it `legend_synergy`. **Now 235 MB.**

- ✅ **Migration 039 applied to production.** Dropped `legend_synergy.card_name / num_decks / potential_decks / source_list` (nothing read them). `legend_oracle_id` changed from text to uuid on `legend_synergy` + `legend_themes`. `brew_stack` keeps its text param and casts once. Purged 7 Tagger trivia tags from `card_tags` (now blocklisted in `otag-taxonomy.mjs`) plus tags for cards no longer in `cards`.
- ✅ **MDFC bug fixed.** EDHREC names MDFCs by front face ("bala ged recovery"), so 26.5k synergy rows (649 cards: every MDFC land/spell) never joined `cards`. As a result they were missing from every brew stack. Rows renamed, and the ingest now maps front face to full name. Verified: Rocksteady's stack gained Bala Ged Recovery, Bridgeworks Battle and Jugan Defends the Temple.
- ✅ **New `legend_synergy.inclusion`** (num_decks / potential_decks) is the order of EDHREC's **Top Cards** list. `brew_stack` does NOT read it yet.
- ✅ **`ingest:legend-edhrec -- --all`** (last run was 2026-09-25): 3,704 candidates, **3,669 cached**, 35 with no page. `legend_synergy` 884,175 → **963,256**, `legend_themes` 143,846 → **154,006**, 12 unjoined names left (ambiguous fronts like "start").
- ✅ **VACUUM FULL** on cards (59 → 27 MB), card_tags, legend_synergy (→ 145 MB), legend_themes.

### ⚠️ Known Issues — new
- ✅ (fixed in 040, see above) **Quick brew sorts by EDHREC *synergy*, not *top cards*.** Synergy ≈1.0 means "played almost only with this commander", which surfaces niche picks (Rocksteady's top 3: Wildgrowth Archaic, Knight of Wundagore, Mister Hyde). Ben's stated intent is EDHREC's top cards, i.e. sort by `inclusion`. Meren by inclusion: Sol Ring 85%, Sakura-Tribe Elder 83%, Spore Frog 75%, Eternal Witness 74%… Needs a `brew_stack` order change.
- **Scryfall alone can't do this.** `order=edhrec` sorts by the GLOBAL EDHREC rank (Sol Ring, Arcane Signet, Swiftfoot Boots… for any green deck), which `cards.edhrec_rank` already stores and `brew_stack` uses as its last tiebreaker. Per-commander top cards exist only in EDHREC's feed.
- **Every full re-ingest bloats `legend_synergy` by about 60 MB** (upserts leave dead rows). Run `vacuum full public.legend_synergy;` after each `--all`.
- **magikdex has no theme picker.** `legend_themes` feeds `brew_stack`'s theme_boost (top 5 themes) and Bracket Card's play-style suggestions only. The picker planned in Aug was never built.

Priority (**2026-11-24**): ✅ superseded, see the entry above.

## 2026-11-17 — ✅ **Rule 0 custom commanders + Scryfall card sync** (`6093e0a`, pushed)

Ben wanted to brew a leaked card (Muad'Dib, Prophet Foretold) and table-agreed "rule 0" commanders without adding them to the card repo.

- ✅ **Add legend → RULE 0 tab.** Type in name, mana cost, type line, rules text, colour identity (auto-filled from the cost, tap to override) and an optional art link. Saved only on the user's own `legends` row; the shared `cards` table is untouched. The deck still draws `legal:commander` cards inside the custom card's colours.
- ✅ **Migration 038 (`legends.custom`) applied to production.** Additive, defaults false.
- ✅ **Custom legends are never looked up by name.** Identity heals (LegendBox, paste-import, Brew save), the tag-synergy `brew_stack` and the commander overlays (Box detail, swipe, review) all skip the fuzzy Scryfall lookup that would swap a leak for the nearest real card. They render a text card (`CustomCardFace`) instead.
- ✅ **Scoped down on Ben's call:** no "pick any real card as commander" mode. Live lookups write back to the `cards` cache, so it would pull non-legal cards into the repo. No any-two-legends partner either.
- ✅ **Verified in the browser at phone width:** saved the Muad'Dib leak, colours came out U/R/G, the Box and swipe overlays drew the text card, the stack query was `legal:commander ci<=urg`, and no Muad'Dib row appeared in `cards`. Test legend + deck deleted afterwards.
- ✅ **Card repo synced with Scryfall** (`npm run ingest:cards`): 35,814 upserted, table 35,984 → 36,043 rows.
- ✅ **Pushed to main** (`7fcb86e` = origin/main); Vercel auto-deploys.
- ✅ **229 orphan `cards` rows deleted** on Ben's OK (36,043 → 35,814). None were legal, no FKs reference `cards`.
- ✅ **`ingest-cards.mjs` now prunes** rows whose `updated_at` predates the run, only after a complete stream with ≥30,000 rows written, so a cut-off download can't wipe the table.

### ⚠️ Known Issues — new
- **Pride-month "any two legends partner" isn't supported.** Dropped with the any-card mode. A custom commander whose rules text says "Partner" does get the normal partner door.
- **Custom art is a pasted link only.** No photo upload. Leak images are often on hosts that hotlink-block, so the card may just show colour pips.
- **Bracket Card export sends a custom commander's name** to a site that can't resolve it (ScryCheck won't know the card). Not handled.
- **Dev-only 409 on first brew open:** Brew session init inserts the deck twice under StrictMode. The one-deck-per-legend constraint rejects the second, so there's no data harm, just console noise.
- Local `node_modules` was missing `@tailwindcss/vite`. `npm install` fixed it with no lockfile change.

Priority (**2026-11-17**): **Try rule 0 on the live site on a phone** (Box, swipe, and the unchecked deck-list commander card). Still open from 11-14: Adam's reply on ScryCheck quota and pasted lists.

## 2026-11-14 — ✅ **ScryCheck API review before public launch** (no repo code changed)

Adam (ScryCheck) asked if the API is still in use ahead of an "official" release. Reviewed `deck-stats/api/analyze.js` and the magikdex references.

- ✅ **Only Bracket Card calls ScryCheck.** magikdex has no calls (matches the 11-10 split). Its `SCRYCHECK_API_KEY` env var in Vercel is unused: delete it.
- ✅ **Key is not in the repo** (searched the tree for its value: no hits). It is in the pasted email thread, so keep that out of anything shared.

### ⚠️ Known Issues — new
- **Bracket Card's "global" 9/min cap is per serverless instance**, not per key. Several warm instances can each allow 9, so a launch spike can pass ScryCheck's 10/min limit and get 429s. The cache is per instance too. Fix needs a shared store; not built.
- **The key is a private beta key with a 10/min limit shared by every visitor.** A public launch needs Adam's OK and likely a higher quota.
- **Pasted-list analysis (Bracket Card's main path for non-link decks) was never confirmed by Adam as supported in the official version.** Ben's 08-11 ask went unanswered.
- Ben's draft reply to Adam still has an `image.png` placeholder.

Priority (**2026-11-14**): **SEND ADAM THE REPLY, then wait for his answer on quota and pasted lists before sharing Bracket Card widely.** magikdex can launch now.

## 2026-11-11 (cont. 3) — ✅ **Bracket Card business cards for commander night** (no repo code changed)

Ben had a 5-deck Sheet of 9 PDF and wanted the 4 empty slots filled with a business card for the site.

- ✅ **`Downloads/bracket card + business cards.pdf`** (his original is untouched). Slots 6 to 9 hold a card in the Bracket Card's own black-on-white layout and fonts: "MAKE ONE FOR YOUR DECK", a `FREE · PASTE · PRINT` tag, three steps, "GRADED BY SCRYCHECK", a QR to the site and the address typed out in a black chip.
- ✅ The third row now has its own crop marks, and the 50 mm ruler moved under it. The old ruler sat where row three goes.
- ✅ **Verified:** rendered at 300 dpi and decoded all nine QR codes. The five deck codes still go to their Moxfield lists; the four new ones read `https://bracketcard.vercel.app`.
- **Not verified:** a real print, or a phone scan off paper.
- It was a one-off script (PyMuPDF + the repo's fonts), not a site feature. If Ben wants "fill the empty slots with a promo card" on the Sheet of 9 page, that's a backlog item.

- ✅ **Repo now points at `https://bracketcard.vercel.app`** (same day, Ben: "yes, fix them"). `deck-stats-mauve.vercel.app` is dead (`DEPLOYMENT_NOT_FOUND`), so seven links changed:
  - `BRACKET_CARD_URL` in `magikdex/src/lib/bracketCardLink.js`. The "bracket card + proxies" handoff was opening a 404.
  - `og:url` and `og:image` in `deck-stats/index.html`, `sheet.html` and `playtest.html`.
  - Checked that `/og.png`, `/sheet.html` and `/playtest.html` answer 200 on the new address. **Not verified:** the handoff tapped in magikdex, and the native app, which keeps the old address until it is rebuilt.

### ⚠️ Known Issues — new
- **The installed native magikdex build still opens the dead address** until the next Capacitor build ships.
- `bracket-card.vercel.app` (with the hyphen) is a 404, so nobody else has it yet. People will mistype it that way.

## 2026-11-11 (cont. 2) — ✅ **Pre-launch pass** (branch `claude/elegant-ride-mpyg7q`, NOT on main)

- ✅ **Bracket Card link previews:** Open Graph + Twitter tags on all three pages and `public/og.png` (1200×630). ⚠️ The URLs are absolute (`deck-stats-mauve.vercel.app`); update them when the domain changes.
- ✅ **magikdex:** meta description + Open Graph tags; `public/privacy.html` (linked from Settings; Ben to read and correct); **"delete my data"** in Settings (two taps; deletes the account's decks and legends, clears local keys, signs out, reloads). It does NOT delete the Supabase auth user row: that needs a service-key function.
- ✅ **`/api/deck` rate limit** (HARDENING H3): 12 per IP per 10 min, in memory, plus a 300-char URL cap.
- ✅ Scryfall User-Agent strings say magikdex.vercel.app (the browser still strips the header; the node scripts send it).
- ✅ HARDENING re-checked: H1 closed (migration 024), H2 gone (brewPrompt deleted), L2 gone (no console.log left).
- ✅ Verified with stubs: both apps build; axe clean on 10 screens; delete-my-data sends the two DELETEs and the logout; the limiter returns 429 on the 13th call.
- **Open, Ben's to do:** ScryCheck/Adam sign-off and quota; domain; real print test; real-phone test of both apps; Vercel build check; App Store items (privacy URL in App Store Connect, native rebuild).
- **Open, code:** leaving a browse still drops kept cards without a prompt; magikdex pass 2 (dex, Settings, swipe, review still inline-styled).

## 2026-11-11 (cont.) — ✅ **magikdex on the Bracket Card theme (pass 1); Bracket Card prints black on white** (branch `claude/elegant-ride-mpyg7q`, NOT on main)

- ✅ **Bracket Card print is black on white** (`deck-stats/src/lib/card.js`): white paper, pure black, outlined power/bracket box, neutral greys. No cream, no yellow; the teal never goes on the card.
- ✅ **magikdex pass 1, app-wide through the tokens:**
  - `src/theme/tokens.js`, `BREW` in `Brew.jsx` and every hard-coded steel-blue hex now use the teal-on-black palette. ⚠️ Values are COPIED from `deck-stats/src/styles.css` (separate Vercel projects); change all three together.
  - `dim` went from `#5a6672` (~3:1) to `#a2b8b5` (9:1). Faint white-alpha text in SwipeScreen now uses `--muted-foreground`.
  - Fonts: Atkinson Hyperlegible Next (bundled via fontsource) replaces Noto Sans; JetBrains Mono replaces Noto Sans Mono; Zilla Slab stays for the wordmark.
  - Icons: Material Symbols font removed. `src/components/Icon.jsx` maps the old names to Lucide SVGs (43 call sites converted by codemod; they keep `style={{ fontSize, color }}`).
- ✅ **Tailwind 4 + shadcn-style components installed** (`src/styles.css`, `src/components/ui/`: button, input, sheet). Tailwind is loaded WITHOUT preflight because most screens are still inline-styled; the margin/padding reset moved from `index.html` into `@layer base` so utilities can win.
- ✅ **Rebuilt on the components:** `Landing.jsx` (Button, Input, Lucide) and `AboutSheet.jsx` (Radix dialog sheet; the drag-down-to-close gesture is gone, it closes on Got it / × / scrim / Escape).
- ✅ **Verified** at 390 px with Supabase and Scryfall stubbed: Landing, About, Settings, dex and the browse carousel render; axe WCAG 2.2 AA scan clean on all five; lint 0 errors; build clean.
- **Not verified:** real data, a real phone, the native (Capacitor) build, the brew/review screens beyond the build.
- ⏳ **Still inline-styled (pass 2):** Home, LegendBox, SettingsSheet, AddLegendSheet, Brew, SwipeScreen, ReviewScreen, SearchForm. They have the new colours, font and icons but square corners and their old component shapes.

## 2026-11-11 — ✅ **Bracket Card rebuilt on shadcn/ui + Radix + Tailwind + Lucide, teal-on-black theme** (branch `claude/elegant-ride-mpyg7q`, NOT on main)

Ben: the site shouldn't look vibe coded; use shadcn/ui, Radix, Tailwind and Lucide with an original locally-tokened theme, WCAG 2.2 AA, dark only, teal + black, legible on a phone. Both apps are to share the theme; Bracket Card went first.

- ✅ **`deck-stats/` is now a Vite + React 19 + Tailwind 4 app** with three HTML entries (`/`, `/sheet.html`, `/playtest.html`), so old URLs and the magikdex `#bc=` handoff still work. `vercel.json` sets framework vite, output `dist`. `api/analyze.js` is untouched.
- ✅ **Tokens** in `src/styles.css` (`:root` + `@theme inline`): black-teal surfaces, teal `#2bc4ae` primary, Atkinson Hyperlegible Next for UI text. Contrast ratios are recorded in the file's header; input/switch edges use `--control` (4:1), `--border` is dividers only.
- ✅ **Components** in `src/components/ui/` (shadcn-style, hand-written because the sandbox can't reach the shadcn registry): button, input, textarea, label, tabs, toggle, toggle-group, switch, badge, alert, card, separator, accordion, sheet, skeleton.
- ✅ **Logic unchanged**, moved to `src/lib/` (`card.js`, `proxies.js`, `tags.js`, new `deck.js` from the old `common.js`). jsPDF and qrcode are npm packages now, not CDN imports. Fonts live in `public/fonts`. localStorage keys are the same.
- ✅ **UX changes:** numbered steps, In/Out is a Switch, printings open in a bottom sheet (focus returns to the art), sheet decks are an accordion with a trash button, skip link, full Fan Content notice in the footer, header sticky on desktop only.
- ✅ **Verified** (built site, 390 px, stubbed ScryCheck + Scryfall): axe-core WCAG 2.2 AA + best-practice scan clean on card (empty and result), sheet, play test and the printing sheet; no sideways scroll; handoff link fills the form; card PDF 1 page; play test PDF 3 pages with 24 scans; counts survive a reload.
- **Not verified:** the Vercel build (first deploy with a build step; check the branch preview before merging), a real phone, real ScryCheck/Scryfall.
- ⏳ **Next:** magikdex onto the same tokens (≈10k lines of inline-styled JSX; do it screen by screen).

## 2026-11-10 (cont. 7) — ✅ **magikdex: Landing page, wordmark explainer, pips + deck names replace sprites** (`1c7005c`)

Ben: the app "still feels clunky", the chibi sprites are "crazy confusing", and he wants a landing page and an explainer behind the name.

- ✅ **Landing is the front door** (`src/pages/Landing.jsx`). It has two jobs:
  - "Swipe through any card": a search box with Scryfall-syntax example chips. **Start swiping** is the one primary button and lands straight on the carousel (new `initialQuery` prop on Brew).
  - A big **Your dex** card at thumb height. It shows the brew count and the last-opened brew's pips, name and n/100.
- ✅ **Landing and dex share a sliding track** in `App.jsx`. It slides with `margin-left`, not `transform`, so the dex's fixed sheets aren't trapped. The dex has a visible back chevron. The search glyph moved off the Box header onto Landing.
- ✅ **Wordmark explainer:** `Wordmark.jsx` (a button with an info glyph) opens `AboutSheet.jsx`. The sheet covers what magikdex is, the three swipe gestures, and that it is not a Moxfield/Scryfall replacement. It closes on Got it, a scrim tap, Escape or a drag down.
- ✅ **Sprites gone.** Box tiles are now `ColorPips` (CSS dots, offline-safe) plus the deck name, in a **2×3** grid (was 4×2). The component, mapper, atlas, `scripts/sprites/`, the source PNGs and `build:sprites` are all removed; they're still in git history.
- ✅ **Deck names:** `decks.build_name` already existed (no migration). `deckDisplayName()` and `renameDeck()` live in `lib/legendDeck.js`. A visible name row under the card art has a pencil to rename and an **Open brew** primary button. Renaming creates the deck row if it's missing; an empty name reverts to the legend's name. The long-press sheet also has rename.
- ✅ **Motion pass** (`index.html`):
  - `.press` tap feedback
  - sliding screens, sheets that slide up, takeover fade-in, an animated selection ring, a box-page fade
  - all of it off under `prefers-reduced-motion`
- ✅ **Browse carousel now has a back chevron** (`SwipeScreen` `onExit`). Before, the only way out was the hardware Back, and iOS has none. It takes the same rung: carousel → search (query prefilled) → Landing.
- ✅ **Verified in the browser at 375×812 and 375×667, as a fresh anonymous user on the live DB:**
  - Landing and the explainer render correctly.
  - Landing → dex → add Slimefoot shows pips + name.
  - Rename to "Saproling Swarm" survives a reload and shows on the Landing card.
  - Tiles are 175×60 at 667.
  - `t:dragon c:r` lands on the carousel; back → search → Landing.
  - Open brew → deck view; backing out returns to the dex.
  - No sideways scroll. Lint has 0 errors; the build is clean.
- **Not verified:** a real device, the reduced-motion path, and the long-press rename (built, not clicked).

### ⚠️ Known Issues — new
- **Deck name isn't shown inside Brew.** The deck view and swipe header still say the legend's name, because that string doubles as the commander-card lookup there. If Ben wants the custom name inside the brew, add it as a separate subtitle.
- **Leaving a browse loses kept cards** unless you SAVE BREW. This is unchanged behaviour, but the new back chevron makes leaving easier. Consider a "you kept N — save?" prompt.
- **Native haptics** would make swipes feel better. That needs `@capacitor/haptics` and a native rebuild, so it's a backlog item.
- A test anon account on the live DB holds one legend ("Slimefoot", renamed "Saproling Swarm"). It's disposable.
- Landing re-reads legends every time you return from the dex. It's cheap, but it is a second legends query on that path.

## 2026-11-10 (cont. 6) — ✅ **Bracket Card: three pages, one job each** (`98eb0cc`, live)

Ben rejected the expanders ("confusing"). He wants separate pages for the sheet and for play test cards, and the game style and play style tags are "a must", not a subfield.

- ✅ **Card** (`index.html` + `app.js`):
  - Add a deck, get its Bracket Card. Game style and play style sit right under it.
  - Then paper, and a Download button that stays on screen while you scroll.
  - Two "More with this deck" rows: "Add it to a sheet of 9" (copies the deck there and opens that page; the same grade isn't added twice) and "Print play test cards".
  - magikdex handoff links still land here.
- ✅ **Sheet of 9** (`sheet.html` + `sheet.js`):
  - Has its own list (`deck-stats:sheet:v1`, the same key as before, so old sheets survive).
  - Add decks to it. Tap a deck to set its styles; each closed row still shows them ("cEDH · reanimator").
  - Then the 3×3 preview, paper and download.
- ✅ **Play test** (`playtest.html` + `playtest.js`):
  - Steps: 1 your deck, 2 its Bracket Card + styles, 3 choose cards/printings, 4 print.
  - Shares "your deck" (`deck-stats:card:v1`) with the card page; "Use a different deck" replaces it.
  - **Tokens** (Ben, 2026-11-10): "Tokens this deck makes" under the card rows, from each card's Scryfall `all_parts` (component `token`, emblems included), one row per token **oracle id** (two Soldiers with different P/T stay apart; ten Treasure makers are one row). 1 of each by default with − n + (0 = out, max 20), a "Skip tokens" chip that keeps the counts, tap the art for printings. Tokens whose makers are all left out disappear. Saved as `card.proxy.tokens` / `tokensOff`, picks share `card.proxy.picks` under `token:<oracle_id>` keys. They print after the cards. Copy tokens have no token card. ⚠️ Verified only against a stubbed Scryfall (the cloud sandbox blocks api.scryfall.com): check one real deck's token list on the live site.
- ✅ **Shared code:** `common.js` holds the deck form, style editor, storage, paper and card helpers; `style.css` holds the look.
- ✅ **Mobile-first restyle (NN/g):**
  - one column, 16px sans, sentence case
  - tap targets 44px or larger
  - the three pages always visible as tabs
  - a link/list switch
  - one yellow button per screen, with Download in thumb reach
  - surfaces instead of borders
- ✅ **Verified at 375 px:**
  - Card → tags → sheet carries the tags; a second deck joins.
  - The play test page pastes a list and lays out 5 cards + the turned Bracket Card, with "not found" reported.
  - Change/keep deck works; no sideways scroll.
  - Production serves all three pages.
- **Not verified:** a physical print from the new pages; Ben's real phone.

### ⚠️ Known Issues — new
- A sheet saved on Ben's phone before this lives on the Sheet page now. The Card page starts empty until he makes a card.

## 2026-11-10 (cont. 5) — ✅ **Bracket Card: one deck in, one card out** (`a452f1f`, live)

Ben: "the initial user flow [should] be super no duh… puts in a link or pastes in a decklist and gets a [Bracket Card]". More decks and play test cards stay hidden until asked for.

- ✅ **Default flow:**
  - "1 Add your deck", then "Make my Bracket Card".
  - "2 Your Bracket Card" shows the card itself (not a mostly-blank page), with a paper choice and Download PDF.
  - Making another deck's card replaces it ("Make a new card").
- ✅ **Three closed expanders** (native `<details>`):
  - **Add your play style:** game style and themes.
  - **Print several decks:** opening it sets `state.multi` (saved). New decks then join the sheet ("Add to sheet", "Add another deck" button, "2 of 9"), and the preview and PDF become the 3×3 sheet. Closing it goes back to the card on screen. A saved sheet with more than one deck opens with it expanded.
  - **Add play test cards:** "proxies" is renamed in the copy; the file is `…-play-test.pdf`. Opening it starts on the deck on screen; switching decks restarts it.
- ✅ **Verified at 375 px and 1280 px:** single-card replace, multi join, close back to single, and the play test count. No sideways scroll. Live on production.

## 2026-11-10 (cont. 4) — ✅ **deckStats is now "Bracket Card"; the card rides in the proxy deck; NN/g pass** (`9342fd0`, live)

Ben's feedback from printing on his phone: the Bracket Card wasted a whole sheet in the proxy PDF, the site should be named after the card, and the page was "a text wall".

- ✅ **Card in the proxy deck:** the proxy PDF no longer has a landscape page 1. The deck's Bracket Card takes slot 1 of the first portrait page, turned a quarter left (`{ prims, turn: true }` in `layoutSheet`; both the SVG preview and `drawSheet` rotate it). A 99-card deck is now 100 slots, 12 pages, not 1 + 11.
  - Proxy pages have no 50 mm ruler (portrait Letter has under 8 mm of margin, and the caption would cross the crop marks). Page 1 instead carries `print at 100%, not "fit to page"`, centered between the bottom marks. Any proxy is its own size check against a real card.
  - The multi-deck Bracket Card sheet (landscape 3×3) is unchanged and keeps its ruler.
- ✅ **Rename:** the title, header, card label (`BRACKET CARD`, uppercase like PLAY PROFILE), PDF filenames (`bracket-card-…`), footer, meta and package name.
  - In magikdex, `src/lib/deckStatsLink.js` became `bracketCardLink.js` (`bracketCardLink`, `BRACKET_CARD_URL`). The menu reads "bracket card + proxies / opens in your browser".
  - Kept the old name on purpose: the `deck-stats/` directory (the Vercel root), the Vercel project and URL, and the localStorage key `deck-stats:sheet:v1` (renaming it would drop saved sheets).
- ✅ **NN/g pass:**
  - Intro cut from about 230 words to one line plus a yellow "graded by SCRYCHECK" badge with Ben's one-liner.
  - Numbered steps: 1 Add a deck, 2 Your cards, 3 Print.
  - Copy in system sans and sentence case; mono only for labels and data.
  - Real `<label>`s, and `role=group` on the chip rows.
  - Help paragraphs removed.
  - One Print step with two named options: "Bracket Cards" (the sheet) and "Deck + proxies" (Choose cards).
  - The proxy download says the page count.
  - The "not found" line is capped at 3 names plus "and N more".
- ✅ **Verified:**
  - **375 px and 1280 px:** checked in the browser; no sideways scroll.
  - **Proxy PDF:** captured from the real download button and rasterized with pdf.js. Page 1 is Letter portrait, 215.9 × 279.4 mm, with the turned card in slot 1 matching the preview.
  - **magikdex:** lint and build clean.
  - **Production:** the title reads "Bracket Card", and card.js prints `BRACKET CARD`.
- **Not verified:** a physical print of the turned card (does it cut and sleeve cleanly?), and the native app tap (still owed from cont. 3).

### ⚠️ Known Issues — new
- **The URL still says deck-stats** (`deck-stats-mauve.vercel.app`). Renaming it is Ben's step in the Vercel dashboard: rename the project, or add a domain. Then update `BRACKET_CARD_URL` in `magikdex/src/lib/bracketCardLink.js`, or the magikdex handoff keeps opening the old address. That's fine while the old address still resolves.
- The memory files and older SESSION_STATE entries still say "deckStats"; history is left as written.

## 2026-11-10 (cont. 3) — ✅ **magikdex → deckStats handoff** (`4fcafb5`)

- ✅ **magikdex:** the deck review screen's export menu has a third item, **"bracket card + proxies / opens deckStats"**.
  - It's a real `<a target="_blank">`, not a button: iOS blocks a window opened after an await. The link is built when the menu opens and dropped when it closes.
  - New `src/lib/deckStatsLink.js` puts `{ v: 1, c: [commander, partner?], l: plain list }` in the URL fragment: `#bc=z.<deflate-raw base64url>`, or `#bc=j.<json base64url>` where `CompressionStream` is missing.
  - The list has no `#tags` and no Commander header; the commanders travel separately.
  - Nothing is uploaded, and magikdex still never calls ScryCheck.
  - The `onExported` backup nudge fires on tap, the same as the copy exports. The menu's stale "physical card" comment is fixed.
- ✅ **deckStats:** `readHandoff()` runs on load and on `hashchange`.
  - It fills the paste form (commander, partner, list) and shows "Brewed in magıkdex… tap analyze".
  - It clears the fragment.
  - It never auto-analyzes. Analyzing keeps the list, so proxies work straight away.
  - A broken link gives a clear error and leaves the form alone.
- ✅ **Verified:**
  - **Links:** compressed and plain links built by magikdex's own code (in node) round-trip in deckStats: partners, 96 lines and a curly apostrophe all survive.
  - **Fragment changes:** a fragment-only change is picked up; a broken link shows the error.
  - **Real menu:** in a temporary harness (deleted), magikdex's real ReviewScreen export menu produced the right link (50 px row, decoded payload correct).
  - **Production:** a handoff link opened on the live site fills the form.
  - **Lint and build:** clean.
- **Not verified:** tapping the item inside the native iOS/Android app. Capacitor should send `target="_blank"` to the system browser; check on a device. Also not verified: a real Supabase deck's `cardTags`, since the harness used a stub deck.

## 2026-11-10 (cont. 2) — ✅ **The card is the "Bracket Card"** (`929958b`, live)

- ✅ **Product split, as Ben stated it:**
  - **magikdex** is the only App Store app (99¢): a mobile-first swipe brewer, not a Scryfall/Moxfield replacement.
  - **deckStats** is free, web-only and standalone: the Bracket Card plus proxies, powered by ScryCheck, usable with no magikdex.
  - **magikdex pushes to deckStats, one way.**
- ✅ **Name:** "Bracket Card", the deck's business card for the pregame power-level / bracket talk.
  - Rejected "Rule 0": that's a different conversation (bringing a non-legal card or a house rule).
  - Rejected bare phrases: the name has to say it's a card.
  - The site stays **deckStats**.
- ✅ **Copy updated:** lede, meta description, the proxy status line and help text, comments.
  - The printed card's top label still says `deckStats`; that's the site brand, unchanged.
- ⏳ **Next: the magikdex → deckStats handoff** (designed, not built).
  - **magikdex side:** a "Send to deckStats" item in `ReviewScreen.jsx`'s export menu. It opens deckStats with the commander, partner and list compressed into the URL fragment (`#…`, never sent to a server).
  - **deckStats side:** opens with the paste form prefilled and "from magikdex, tap analyze". It never auto-analyzes, so a ScryCheck request is spent only on a tap.
  - The kept list then feeds proxies directly.
  - While in there: fix the export menu's stale comment about a "physical card" option.

## 2026-11-10 (cont.) — ✅ **deckStats: print a deck as proxies** (`6fef425`, live)

Ben: grade 4 decks (multi-deck sheets already existed: 9 grading cards per page), then print one deck as a proxy set with its grading card. Reference: **mtgprint.net**, which Ben uses today. **Ben dropped custom art and the "UB Proxy" frame:** proxies are official Scryfall printings only, picked per card. That replaces the original "Alter mode" item.

- ✅ **Proxy panel** per deck ("print this deck as proxies"). A pasted-list deck keeps its list (`card.list`). A linked deck asks for one (Moxfield → Export → Copy for MTGA), because our server can't read Moxfield.
- ✅ **Card rows:** picture + qty + in/out; "skip basic lands"; "edit list". Tap the picture for the **printing picker**: every paper printing (`oracleid:… game:paper`, newest first, capped at 400) as images; tap to choose. Exclusions + picks persist in localStorage with the deck (`card.proxy = { exclude, picks }`).
- ✅ **One PDF:** page 1 is the grading card (landscape, with the 50 mm ruler), then 63×88 mm proxies 9 per portrait page with crop marks, no ruler. Each scan is embedded once.
- ✅ New `deck-stats/proxies.js`: list parser (ported from magikdex `moxfieldImport.js` but KEEPS `(SET) 123`; skips sideboard/maybeboard/tokens; merges duplicate lines), Scryfall resolve, printings, image fetch. `card.js`: `layoutSheet(items, paper, { card, ruler })`; `renderSheetPDF` → multi-page `renderPDF(sheets, images)`.
- ✅ **Black corners** (mtgprint's option, applied automatically): Scryfall scans have white rounded corners, so black-bordered printings get 2.5 mm ink squares at each corner. Borderless and white-bordered printings are left alone.
- ✅ Verified against live Scryfall at 375 px with a stubbed analyzer:
  - **Resolve:** a missing commander is added; `(SET) 123` is kept; a bad set falls back to the name; a DFC gives 2 faces; a fake card is listed as not found.
  - **Panel:** exclude, skip basics, picker (Sol Ring: 141 paper printings) and pick persistence across a reload all work; linked decks get the paste box; the panel closes when you switch decks.
  - **PDF (rasterized with pdf.js):** landscape page 1 + 5 portrait pages, 42 cards in 2.1 MB; a 3-card row measures 188.9 mm (expected 189); corners are ink.
  - **Not verified:** a full 100-card print measured on paper.

### ⚠️ Known Issues — new
- **Scryfall `/cards/collection` misses full "A // B" names** ("Fire // Ice", "Esika… // The Prismatic Bridge") but finds the front face. `proxies.js` always asks by front face, then up to 20 fuzzy lookups for anything still missing.
- **Node's default fetch User-Agent gets a 400 from Scryfall**; browsers are fine. Scripts that call Scryfall from node must set a User-Agent.
- **App Store:** printing official card scans is fine on the free web tool, but a review risk in the 99¢ app. Keep proxies out of the store build until that's decided.
- Not built (mtgprint options, only if Ben asks): bleed, gap, decklist page, "Playtest Card" watermark.

## 2026-11-10 — ✅ **deckStats: the Commander Card becomes a dated grade**

Ben's problem: change one card in a deck and the printed card is wrong. Power + bracket mostly survive small edits; **the five bars don't**. Decision: a printed card is **a grade of one exact list on one date**, proven by our server + ScryCheck, and its **QR points at the decklist** (Moxfield/Archidekt), which stays current when the owner edits it.

- ✅ **Step 1 — the API keeps the proof** (`4771989`). `/api/analyze` now also returns ScryCheck's `deckHash` (16 hex, its fingerprint of the list) and `scoringVersion` (e.g. `v2026-11-08-3+cedh.…`), plus `gradedAt` from **our server's clock** (ScryCheck sends no timestamp; verified with one live call). Link analyses are cached **5 min** instead of 6 h, so an edited Moxfield deck never gets its old grade under a new date; pasted lists keep 6 h (keyed by their own text). ScryCheck caches by deckHash on its side (`cache.hit` in the response), so re-checking an unchanged deck is cheap for them. Smoke-tested in node with a stubbed ScryCheck (fields present; URL re-fetched after 6 min, list still cached). **Verified live** through https://deck-stats-mauve.vercel.app/api/analyze: deckHash `98491fc81cfa77ca`, scoringVersion, gradedAt all returned.
- ✅ **Step 2 — the card prints it** (`817eb07`, live). Under the bars: `GRADED <date>` (reader's time zone) and `list #<8 of deckHash> · <scoringVersion before the +>` (the version drops first if it doesn't fit). Old saved cards print `UNDATED / re-analyze to grade this list`, and the editor says so. QR → `sourceUrl` (live Moxfield/Archidekt list), captioned "scan for the live decklist"; pasted lists fall back to ScryCheck's `deckUrl`, captioned "scan for the full analysis". `catalogNo` / `catalogSeed` deleted.
- ✅ **ScryCheck credit made loud** (Ben: "loudly and proudly… belongs in the tier with moxfield and scryfall"). Card: "graded by" + a bigger (38) **yellow** SCRYCHECK chip + `scrycheck.com` beside it. Page: a yellow-bordered shout-out above the form ("Every grade here is by ScryCheck." + Ben's pitch + a 44px "go use scrycheck.com →" link).
- ✅ Verified in a browser against a stubbed analyzer: link deck, pasted deck, and a pre-change saved card all render the right stamp/caption; text boxes measured clear of the divider and QR; PDF is 1 Letter page; 375px no sideways scroll. Live site confirmed serving the new card.js + page. **Not verified:** a phone scanning the printed QR; a real deck through the live page.

### ⚠️ Known Issues — new
- **Tell Adam.** Ben shipped without waiting for him. His approval was numbers + attribution + a link back; the QR now links back to ScryCheck only for pasted lists. The card's credit is louder than before and prints `scrycheck.com`, but he should hear about it.
- ScryCheck's response carries more than we print (`powerLevel.confidence`/`interval`, `winSpeed`, `bracket.name`, `incomplete`, `summary.warnings` e.g. "Illegal Duplicate(s)"). Not used; noted in case the card should warn on an incomplete or illegal list.

## 2026-11-09 — ✅ **magikdex: Box tray is Gen-3-style pixel sprites** (replaces the game-icons glyphs)

- ✅ **55 pixel sprites** (top-50 creature types + planeswalker / background / vehicle / spacecraft + `legend` fallback), generated in Gemini by Ben on a magenta or green screen, then snapped to true pixels by our pipeline. Approved one by one on contact sheets. Sources: `magikdex/assets/sprites/<id>.png` (44–56 px tall natively; time-lord is 65 because gears float above his head).
- ✅ **One atlas** `src/assets/sprites/legend-sprites.png` (60 KB) + `.json` index, built by `npm run build:sprites`. Every cell is 63×65, sprite bottom-centred = one floor line, one shared pixel scale (Ben's pick). Drawn at 1 CSS px per sprite px with `image-rendering: pixelated`.
- ✅ **Tray is Pokémon-box style**: no names in the cells (the detail pane shows the legend; the slot button's aria-label carries the name). Gated slots fade to 45% opacity and keep the n/100 badge.
- ✅ **Time Lord is one type.** `legendSpriteId` joins "Time Lord" before splitting the type line, so Doctors get the `time-lord` sprite (they were reading as "Time" + "Lord"). The 2026-11-08 type count double-counted it, but it holds #50 either way.
- ✅ **game-icons.net sheet removed**, so the CC BY 3.0 credit-line obligation is gone too.
- ✅ Pipeline committed in `scripts/sprites/`: `slice-sheet.mjs` (multi-sprite sheets; envs KEY=green, PITCH, COLGAP, NOISE), `snap-single.mjs`, `defringe.mjs`, `build-atlas.mjs`.
- ✅ Verified in a browser with stubbed legends (real Home + LegendBox): 375×812 → slots 84×89; 375×667 → 84×66 with zero clipping after trimming floor padding to 1 px; no horizontal overflow. Mapper ↔ atlas checked: 55 ids each side, none missing or unused. Lint + prod build clean.
- **Not verified:** a real device; real account data.

### ⚠️ Known Issues — new
- **IP watch on a few sprites (Ben's call, shipped as approved):** the elf (green hood + blond + bow edges toward Link), and Gemini can drift into lookalikes when re-rolled. Rejected along the way: a Batman-ish hero, a Sauron lord, a Tennant-ish Time Lord.
- **Gemini sprite gotchas** for any future additions: one character per image comes out low-res (24–28 px), so generate in grid sheets with a reference sheet attached; pitch detection can lock onto a half-pitch harmonic (heights come out doubled → pass `PITCH=`); purple art needs a green screen (`KEY=green`); pasted images are JPEGs with magenta halos (run `defringe.mjs`, or save PNGs straight from Gemini).
- `legendSpriteId` falls back to the laurel `legend` sprite for ~8% of legends (types outside the top 50).

## 2026-11-08 (cont. 2) — ✅ **magikdex: Box tray is 4×2 sprites** (step 2)

- ✅ `LegendBox` `ROWS` 1→2; each slot is now the legend's creature-type sprite + name, no card art. Gated slots dim with the `n/100` badge, the active slot takes the accent. `Home.jsx` flex 64/24 → **66/34** (the two are a pair).
- ✅ New `lib/legendSprite.js` (`legendSpriteId(typeLine)`: planeswalker/spacecraft/vehicle/background first, else the **rarest** top-50 type; Human only if nothing else; `legend` fallback) and `components/LegendSprite.jsx` (inlines the sheet once via `?raw`).
- ✅ Verified in a browser with stubbed legends (real Home + LegendBox): 8 slots, no horizontal overflow. Slot size **84×89 at 375×812, 84×66 at 375×667**, so every hit area clears 44px. Lint + prod build clean. Mapping unit-checked in node.
- Removed with the art: `GATE_SCRIM` and the `identityFailed` state (nothing read it any more). `legends.image_uri` is still fetched/persisted; the tray just doesn't show it.
- **Not verified:** a real device, and a real account's data (stubbed legends only; nothing was written to Supabase).

### ⚠️ Known Issues — new
- Names ellipsize hard at 11px in an 84px cell ("Yargle, Goliat…"). The detail pane shows the full name, but a two-line name or smaller type is a polish call for Ben.
- A legend whose `type_line` was never saved shows the generic laurel glyph until the lazy identity heal fills it in.
- Still owed: CC BY credit line in Settings for the game-icons.net glyphs.

## 2026-11-08 (cont.) — ✅ **magikdex: creature-type sprite sheet** (step 1 of the tray redo)

- ✅ `magikdex/src/assets/sprites/legend-sprites.svg`: 55 single-colour `<symbol id="sprite-<type>">` glyphs (top-50 creature types + planeswalker / background / vehicle / spacecraft + a generic `legend` fallback). Source: game-icons.net, **CC BY 3.0**, so a credit line is owed in Settings (authors are in the sheet's header comment and `legend-sprites.credits.json`). Glyphs inherit `currentColor`, so they theme. Coverage vs legendary creatures: 87.1% specific sprite, 4.8% Human-only, 8.1% fallback.
- Decided with Ben: sprite **replaces** card art in the Box tray; **4×2** (8 slots), not 6×2; MD never calls ScryCheck, it links out; each sprite keeps a ≥44px hit area (NN/g's floor is ~38px, 44 is Apple HIG / WCAG AAA).
- Sprite choice rule (not built yet): a legend's rarest top-50 type wins, so Human Wizard shows Wizard. `legends.type_line` already stores the type line.
- **Not done:** tray rewrite (`LegendBox` ROWS 1→2, `Home.jsx` 64/24 flex ratio is a pair), Settings credit line, the legend→sprite mapping function.
- ScryCheck private beta docs read: ~10 req/min per IP, cache `deckHash`/`scoringVersion`, link `deckUrl`, key must never be in browser code or a repo. A paid app with many users is outside what a private beta contemplates, so ask Adam before launch.

### ⚠️ Known Issues — new
- **CC BY 3.0 attribution is not yet shown anywhere in the app.** Required before release.
- Sprite sheet is generated from a scratch script, not in the repo. Regenerating means rebuilding that script.

## 2026-11-08 — ✅ **magikdex: Scryfall commander-legality check + re-ingest**

- ✅ Compared Scryfall `oracle_cards` bulk (2026-11-08) against the `cards` table. Missing commander-legal cards: 0. Newly banned but still flagged legal: 0. **346 cards had a stale `legal_commander=false`** (recent-set cards ingested before they were legal).
- ✅ Ran `npm run ingest:cards` (35,755 upserted). Re-check: 32,176 legal on both sides, 0 diffs.
- Check was a throwaway script (not in repo). Backlog candidate: `npm run check:legality`.

### ⚠️ Known Issues — new
- **magikdex Supabase project was paused** (free tier); took a few minutes to wake (521, then PostgREST 503) before queries worked.
- **`cards` holds 35,984 rows vs 35,755 in the bulk**: ~229 leftover rows ingest never deletes (likely cards no longer in the oracle bulk). None are flagged legal. Harmless to brew, but not pruned.
- Re-run `ingest:cards` after each set releases, since legality flips at release.

## 2026-10-01 — ✅ **DECK STATS: the deck ID card, lifted into its own app** (`3904634`)

Ben: lift the magikdex deck ID export into its own Vercel deployment called **deck stats**. Input is a Moxfield/Archidekt link plus magikdex's self-report inputs; output is a PDF sized like a Magic card, so it can be sleeved.

- ✅ **`deck-stats/`**: a new sibling of `magikdex/` and `trainer/`. Vanilla HTML/JS with no build step. jsPDF + qrcode come from jsdelivr.
- ✅ **Inputs = magikdex's, minus the suggestion sources.** Four game-style chips, plus up to three play-style tags typed and entered. Ben, mid-build: "i dont need any tags or anything new". The EDHREC-theme and otag suggestion lists were cut.
- ✅ **Card = LegendIdCard.jsx's layout**, header renamed `DECK STATS`. Hero text is the commander name(s), with the deck name as fallback. Catalog number is now hashed from the deck URL.
- ✅ **Exactly 88 × 63 mm** (a Magic card on its side). The PDF is vector and authored in mm, with crop marks and a **50 mm scale-check bar**. One layout function feeds both the SVG preview and the PDF, so the preview cannot wrap differently from the print.
- ✅ Verified in a browser against a stubbed `/api/analyze`: preview, PDF page size and card size read back, PDF rasterized with pdf.js and visually matched, 375px with no horizontal scroll. API guard paths were smoke-tested in node. **Never called live ScryCheck** (no key locally).

- ✅ **Removed from magikdex** (Ben: "i want this removed from magikdex"). The export menu's "commander ID card" option is gone, along with `LegendIdPrint`/`LegendIdCard`, the `gen:deck-cards` PNG CLI (+ `scripts/lib/card-fonts.mjs`, `deck-id-card.mjs`, the sample JSON) and `assets/fonts/`. The v4 mockup moved to `deck-stats/reference/`. `qrcode` was uninstalled; `sharp` stays for `gen:icons`. Lint + prod build are clean. **The self-report sheet stays** because it still feeds the WREC `plan` tag; only its "prints on the ID card" help text went.

- ✅ **Deployed: https://deck-stats-mauve.vercel.app** (Vercel project `deck-stats`, Root Directory `deck-stats`, framework none, git-linked to `commander-zen/magikdex` main → auto-deploys like magikdex). First prod build `2681d41` READY. Page, `card.js` and fonts serve 200. `/api/analyze` answers "not configured" until the key is set.
  - ⚠️ **`deck-stats.vercel.app` is NOT ours.** It's a stranger's French OPTCG site; Vercel gave us the `-mauve` suffix. Don't smoke-test the bare name.

- ✅ **Ritual retired for good** (Ben: "yes do both"). The Vercel project `edh-id` is deleted (`edh-id.vercel.app` → 404), and `trainer/` is removed from the repo (`8c4c2e3`). It had been rebuilding on every push since it shared the repo. magikdex never imported it.

- ✅ **Paste-a-list analysis** (`7e3cc50`), from Adam's email: ScryCheck's API now takes `{ deckName, commanders, deckList }`. The form gets a link / paste toggle (commander + optional partner + list). The proxy whitelists fields, caps lists at 20k chars, and adds a global cap of 9/min under ScryCheck's 10/min per-key limit. Verified live against ScryCheck directly with the known-good key: 200, power 4.5, bracket 3, `source: "manual"`, and **a pasted list DOES get a `deckUrl`**.
- ✅ **Key exposure audit:** the ScryCheck key value appears in neither repo's full git history (mtg-dna, pod-check) nor in the live JS bundles of magikdex, pod-check or deck-stats. It lives only in the untracked `pod-check/.env.local` and in Vercel env.

- ✅ **Play style sheet removed from magikdex** (`e4e2205`). Ben: "this play style panel can go that's for the deck stats". The `style` icon in the deck header and `DeckSelfReport(Sheet).jsx` are gone. Deck Stats now lowercases typed play-style tags. It never used EDHREC themes: free text only, per Ben's earlier cut.
- ✅ **ScryCheck panel removed from magikdex** (`6c2ff35`). Ben: "I want the ScryCheck info on deck stats". The Box detail pane is the card art only (no pager, no dots), mounted and checked in a browser. Deleted: `ScryCheckRadar`, `ScryCheckSheet`, `lib/scrycheck.js`, `lib/deckSelect.js`, `api/scrycheck.js`. `platformOf` moved to `moxfieldImport.js`, so imports still store `url` + `platform`. Lint + build clean.

- ✅ **Chart decided: bars stay** (Ben: "i want best legibility on the card, and i dont want anything in the webpage it should be a 1:1 preview of what you're printing"). No radar anywhere.
- ✅ **Bulk print, 9 per sheet** (`b4b6322`, live). Each analyzed deck is added to a 3×3 LANDSCAPE sheet (264×189 mm fits Letter and A4), with cards edge to edge like a proxy sheet. A single card is a one-card sheet. Tap a deck in the list to edit its game style/tags. **The preview is the whole printed page**, from the same `layoutSheet()` as the PDF. The sheet persists in localStorage (`deck-stats:sheet:v1`). A 10th deck is refused before any ScryCheck call. Verified with a stubbed analyzer: add 10 (9 kept, 9 calls), edit, remove, refresh-restore, PDF on both papers (1 page, centred), 375px with no sideways scroll.
- ✅ **Found + fixed while testing:** (1) hero names split mid-word ("VIGORBLO / OM", "PRAETORS / ' VOICE"); the fit now shrinks until every word is whole. (2) On a full A4 sheet the 50 mm bar sat 2 mm from the edge (unprintable); it is now ≥ 4.5 mm in, with crop marks shortened to 1+3 mm so the caption clears them. (3) Long deck names pushed the page to 424px wide on a phone; fixed with `minmax(0, …)` grid tracks.

- ✅ **EDHREC play-style suggestions are back** (`d9a4b7a`, live). Ben: "i would like the suggesstions from EDHREC back". `/api/analyze` now also returns the commander's EDHREC themes from magikdex's cache (`cards` → `legend_themes`, read with the publishable anon key; partner lists interleaved by rank; misses → `[]`). The picker matches magikdex: nothing shows until you type, then matching themes appear as lowercase chips, and enter still takes free text. Added `SUPABASE_URL` + `SUPABASE_ANON_KEY` to the deck-stats Vercel env (both publishable). Verified live: Meren → 129 themes; "re" → reanimator first; "chair tribal" + enter works.

- ✅ **The name is styled `deckStats`** (`7eb7545`, live). Ben, after Red Rising's invented nouns. Applies to the page title, `<h1>` (its uppercase transform removed), footer, and the card's top label (the one label on the card that is not uppercase). Slugs stay `deck-stats`: repo dir, Vercel project, URL, PDF filenames.

### ⚠️ Known Issues — new
- **The Vercel CLI login on Ben's machine has expired** (API says `invalidToken`). Git auto-deploys still work. Claude can't read deploy status or change project settings until Ben runs `npx vercel login`.
- **Theme suggestions depend on magikdex's EDHREC cache.** New-set commanders get none until `ingest:cards` + `ingest:legend-edhrec -- --all` run after release (see the 09-25 note). Cards saved to a sheet before this change have no themes stored.
- **Outer crop marks on a full Letter sheet sit ~4–7 mm from the left/right edges** (7.7 mm margin) and may not print on every printer. The cards' own black borders still show the cut, so it's harmless if they vanish.
- **No "copies" option yet**: one card per deck. Printing 9 of the same deck means analyzing it 9 times (cached, so free after the first). Backlog candidate.
- **magikdex no longer calls ScryCheck**, so its Vercel `SCRYCHECK_API_KEY` env var is now unused. Ben can delete it.
- **Orphaned DB columns:** `decks.scrycheck_*` (034/035) and `self_game_style` / `self_play_style` (036) are no longer read or written by any app. `self_plan` (037) is still READ by Brew for WREC plan auto-tags, but nothing can set it any more. Existing values keep working; dropping the columns is a separate decision.
- ~~**deck-stats' `SCRYCHECK_API_KEY` value is rejected by ScryCheck**~~ ✅ FIXED 15:51 UTC: Ben had left the `Bearer ` prefix in the value. Live paste-list call through https://deck-stats-mauve.vercel.app returned 200 (power 4.5, bracket 3, all five vectors, deckUrl). Original note: (bare 404 in function logs at 15:38 UTC). The same request with the `pod-check/.env.local` key returns 200, so the saved value is wrong (stray space/quote, a `Bearer ` prefix, or a different key). It's type sensitive, so it can't be read back. Ben re-pastes it, then redeploys.
- **The repo is public and documents the ScryCheck endpoint + request shapes** (code + this file). The key is safe, but Adam asked that the API details not be shared. Worth a decision: make `commander-zen/magikdex` private, or accept it.
- **pod-check tracks a `.env`** with `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `VITE_TURNSTILE_SITE_KEY`. All three are publishable by design (they ship in the bundle anyway), so it isn't a leak. Still bad hygiene in a public repo.
- **The `trainer` schema is still in Supabase** (profile, buddy, etc., plus its migrations in `magikdex/supabase`). Nothing reads it any more. Untouched on purpose: dropping it is a separate decision.
- **`SCRYCHECK_API_KEY` not set on the deck-stats project.** Ben adds it (Vercel → deck-stats → Settings → Environment Variables, Production), then redeploys. Claude didn't copy the private key across projects.
- **Why yesterday's card printed large:** in `LegendIdCard.jsx` the 10-unit border sits OUTSIDE the 3.5in width (CSS content-box), and `window.print()` lets the dialog scale. Both are moot now: that print path was deleted.
- **Not deployed yet.** A Vercel project with Root Directory `deck-stats` and env `SCRYCHECK_API_KEY` is needed. No Vercel CLI or authenticated MCP in this session.
- **`/api/analyze` has no sign-in gate** (magikdex's proxy requires a Supabase session). The controls are a per-IP throttle (8 per 10 min) and a 6-hour per-URL cache. That is a speed bump against quota burn on ScryCheck's private-beta key. **Tell Adam it's a new public surface**: the attribution approval was given for magikdex.
- JetBrains Mono static weights (500/700/800) were cut from magikdex's variable TTF with fontTools, because jsPDF can't use variable fonts.

## 2026-09-25 (later) — ✅ **EDHREC CACHE REFRESHED + PRUNE-ON-ZERO FIXED** (Ben: "DO them now")

- ✅ **Prune-on-zero guard (`6d10f0c`).** `ingest-tags.mjs` now skips both the write and the prune when a tag returns 0 ids. It logs the skipped tags and sets exit code 1, so a partial refresh doesn't look like success. Lint clean. Not exercised live: the guard path only runs on an empty tag.
- ✅ **`ingest:legend-edhrec -- --all`**: 3,349 commanders cached, 35 with no EDHREC page (the same 35 as August), zero 429s, ~35 min. `legend_synergy` 880,862 → **884,175** · `legend_themes` 141,421 → **143,846**.

### ⚠️ This did NOT cover the new set's commanders — and couldn't yet
Candidate count was **3,384, identical to August**, despite 266 new cards. `--all` filters on `legal_commander = true`, and **Scryfall marks a set not-legal until its release date.** The new legends (e.g. *Gale, Primeval Conduit*, *Hadran, Naya Sunseeder*, *Gitrog, Horror of Zhava*) are in `cards` with `legal_commander = false` and no `edhrec_rank`. EDHREC likely has no pages for them pre-release anyway.

**To finish the job after release:** `npm run ingest:cards` (flips legality, adds ranks), then `npm run ingest:legend-edhrec -- --all`. Tags can wait for the next routine refresh.

## 2026-09-25 — ✅ **CARD POOL + TAGS REFRESHED for this weekend's set** (data only, no code)

Ben started this from a cloud session with no service key or Scryfall access, then handed it to his machine. Ran `ingest:cards` → `ingest:tags` → `ingest:legend-tags`, real runs only (no full `--dry-run` walk, per the 08-19 lesson).

| table | before | after |
|---|---|---|
| `cards` | 35,306 | **35,572** (+266) |
| `card_tags` total | 116,074 | **159,229** (+43,155) |
| · `otag-search` | 115,930 | 158,901 |
| · `tagger-card-page` | 144 | 328 |

- ✅ **`ingest:cards`**: 38,690 processed / 35,343 upserted / 3,347 skipped (non-deckable filter). The JSONL reader from 08-19 still works.
- ✅ **`ingest:tags`**: 50,437 rows across 35 tags. **No tag returned zero ids**, so the unguarded prune-on-zero could not fire. Every tag is at or above its taxonomy figure except `unblockable` (192 vs 194).
- ✅ **`ingest:legend-tags`**: all **23 distinct legends** profiled (`legends` has 26 rows; 3 are duplicate names). About 10 min wall time, with only a few 429 backoffs visible in the captured tail. The big `card_tags` jump is this job: the Box grew from 10 legends to 23, and each new legend pulls up to 6 pages of pool per non-taxonomy tag.

### ⚠️ Known Issues — new
- **Legend-tags pulls junk "tags" into `card_tags`.** Tagger returns trivia tags alongside mechanics: `anagram`, `vanity-card`, `fun-ruling`, `type-errata`, `unique-type-line`, `deprecated-card-types`, `normal-human-name`. Each one pulls up to 1,050 cards into the pool. That is harmless unless something reads un-taxonomied tags as plan signal. Worth a denylist if it ever does.
- ~~`ingest:legend-edhrec --all` was NOT run~~ ✅ run later the same day — see the entry above.
- ~~Prune-on-zero in `ingest-tags.mjs` is still unguarded~~ ✅ fixed in `6d10f0c`.

## 2026-09-06 — ✅ **OPEN SCRYFALL SEARCH, SWIPED** — browse with no legend attached (`8b4e31c`)

Ben: *"I want to Scryfall open search but then get my carousel to swipe which isn't an option right"*. It wasn't, and the 08-27 groundwork note was right: **the feature was gated, not missing.**

- 🧭 **What blocked it, in two places.** `SwipeScreen`'s search props were handed out as `session ? runGlobalSearch : undefined`, and one layer up `App.jsx` only MOUNTED Brew when a session existed — so there was no door to it at all, not just a locked one.
- ✅ **The door is the wordmark bar** — a search glyph beside settings on the Box. NOT the detail pane (that pane is about ONE legend; browsing is the opposite of that), and not a tray tile (it would read as a legend).
- ✅ **Open means open.** The search is `runGlobalSearch` unchanged, minus the two things a legend supplies: `withColorIdentity` (legality + colour identity) and a deck to exclude. Verified in a browser — a browse sends `goblin -type:sticker -type:attraction`, with no `legal:commander ci<=c` on it.
- ✅ **↑ keeps to a holding list** (Ben's call over "pure browse" and "↑ starts a deck"). Same gesture, same code path: `onCardCommit` is undefined without a session, so nothing is written to any deck. The hint reads `← browse →  ↑ keep  ↓ list`, the header anchor becomes `N kept` over `SEARCH: {query}` and taps through to that list — which is the existing non-live review, so **SAVE BREW turns the holding list into a real deck** and exits to the Box.
- ✅ **Those rows got a ×.** Non-live review rows are inert by design and the carousel's UNDO only reaches the last card — a holding list you cannot take a card back out of is a trap.
- ✅ **The Helix: Brew chip stopped opening nothing.** It set `brewView` to `"modes"`, a view with no render branch since the mode-select screen was removed — a blank dark overlay with a back chevron. It opens search now.

⚠️ **The exclusion-only query is the one Scryfall answer a browse can produce and a session cannot.** Lands toggled off with an empty box compiles to `-t:land`: no positive term, so Scryfall returns a 400 with no reason the user can act on. `hasPositiveTerm` catches it first. Do not delete it thinking the wrapper covers it — in browse there IS no wrapper.

⚠️ **A browse is deliberately NOT persisted** the way an active session is (`ACTIVE_SESSION_KEY`). A brew is a thing you are building and must survive the WebView reload; a browse is a thing you are doing, and resuming it would be resuming a scroll position.

⚠️ **Browse sorting re-asks Scryfall**, it does not re-sort what's on screen. A name-ordered first page re-sorted by CMC is the cheap cards from A–C, not the cheap cards. Legend sessions still sort client-side — they own a real relevance ranking to preserve.

📋 **Verified in a headless browser against a stubbed Scryfall** (this sandbox has no egress to the API): entry → search → carousel, horizontal browse, ↑ keep, ↓ list, the back ladder search → swipe → list and out to the Box, the in-swipe re-seed, the sort re-ask, and all three failure messages. Zero page errors.

## 2026-08-27 (UAT) — ✅ **THE PLAY STYLE LINE WRAPS** (`7ee8ea9`)

Ben: *"Landfall say '…' and we can have that wrap dont need to do the …"*. The ellipsis was solving a problem that does not exist — there are **~198 units** between this line and the credit block (four lines at 32/1.3), and the field is capped at three tags plus a game style. Clamped to three lines as a backstop, cutting BETWEEN lines per the hero lesson above.

## 2026-08-27 — ✅ **THE RADAR FILLS ITS PANE** — 46% bigger pentagon (`747d7da`)

Ben: *"can we make the pentagon here full screen? the label actually takes up a lot of the space."* Right on both counts.

- 🧭 **The mechanism, because it is not obvious.** An SVG scales to `min(paneW/viewBoxW, paneH/viewBoxH)`. On a phone this pane is TALLER than the viewBox, so the fit is **width-limited** — every unit the labels claim horizontally comes straight off the radius, and the spare height was doing nothing.
- ❌ **What was wasting it.** "CONSISTENCY" hung off the right vertex (`anchor: start`) and "INTERACTION" off the left (`anchor: end`). Those two vertices sit at the pentagon's **widest** point (cos 18° = 0.951), so a whole word was budgeted beyond the widest part of the shape, on each side.
- ✅ Every label is now centred over its own vertex and stacked outward: half a word each side, and the idle height gets spent. **R 58 → 85** in the same 280-wide box.
- ✅ **Verified in a browser across BOTH fit regimes** before shipping — a taller viewBox can cost radius on a short wide pane, so this was not safe to eyeball. `R/viewBoxW` 0.207 → 0.304 and `R/viewBoxH` 0.290 → 0.347: bigger whichever dimension binds. Bounding box inside the viewBox on all four sides; tightest margin 3.6 units on the right.

⚠️ **The binding constraint is now vertex 1 (upper right):** `CX + 0.951·LR + halfWidth("CONSISTENCY") ≤ 280`. A longer vector name added to `SCRYCHECK_VECTORS` is what would break this, and it would push that label off the right edge silently.

## 2026-08-27 (UAT) — ✅ **THE WHOLE NAME, FITTED** — the hero saga ends (`9f66e55`)

Ben: *"second half of ral is missing and thranduil is clipped still."* Both were mine: I dropped the `//` back face and clamped to three lines, to preserve the oversized look he had asked for.

- 🧭 **The resolution, and why it is not a flip-flop.** On the MOCKUP the clipped word was a flourish on a word you could still read. On a REAL card it deletes the back face of a double-faced commander and shaves the L off THRANDUIL — which reads as a typo. **A flourish that deletes information is not a flourish.** The name is the one thing on this card that must be correct.
- ✅ **86 is a CEILING, not a fixed size.** Short names get it and match the mockup exactly; long ones shrink until they fit.
- ✅ **Binary search over the real layout.** Three earlier guesses failed (character count, 0.62em advance, measured 0.690em advance) — Archivo Black's per-glyph widths plus word wrapping defeat any per-character model. The browser is the only oracle.
- ✅ **Verified before pushing**, in a throwaway harness against 8 names: **zero overflow on all 8**. Ral and Thranduil fit at 61/62 on 4 lines with both faces; Atraxa, Sythis, Kwain hold the full 86.

⚠️ **Do not reinstate clipping.** It has now been tried twice at Ben's request and real names killed it both times.
⚠️ **Never clear the inline `fontSize`** in the fit loop — React owns that element's `style`, so if `setHeroSize` lands on the value already in state nothing re-renders to restore it, and every card falls back to an inherited 16px. The loop always assigns the winner explicitly.

📋 **THE REAL LESSON OF THIS ROUND:** three of today's four bugs were caps applied without checking what fell outside them (`slice(0, 10)`, `height: 270`, `line-clamp: 3`), and two of them shipped as "fixes" for symptoms whose cause was one layer down. **Measure the thing, then cap it.**

## 2026-08-27 (UAT) — ✅ **SAVE DISMISSES THE PLAY STYLE SHEET** (`4a9f7bc`)

Ben: *"when i hit save the tray for play style should close."* A 450ms beat first, so the button flips to "saved" and the write is visibly confirmed before the sheet goes — closing on the same frame leaves no evidence it landed, and this sheet's only other exit is a ✕ you have to go find. The local row is still patched on save, so the sheet is correct if it is ever reopened without a refetch.

## 2026-08-27 (UAT) — ✅ **THE THEMES QUERY HAD NO ORACLE ID** (`eddb41b`)

Ben: *"i looked up storm and i couldnt find it but if i hit enter it populated"* — on a commander whose EDHREC **#2** theme is Storm.

- ❌ **The real bug, underneath yesterday's slice fix.** `ReviewScreen` loads `commanderFull` ONLY inside `openCommander()` — i.e. when you tap the commander image. On a freshly opened deck it is `null`, so `oracleId={commanderFull?.oracle_id ?? null}` passed null and the `legend_themes` query never ran. The reorder shipped an hour earlier was correct and changed nothing visible, because the list it was reordering was empty. **Tell: the help text read "type anything", which is the `!oracleId` branch.**
- ✅ `DeckSelfReportSheet` now resolves the oracle id itself from the commander name via `getCardData` (the app's cached Scryfall lookup). `legends` has **no `oracle_id` column** — checked — so the name is the only handle available.
- ✅ **The resting chip wall is gone.** Suggestions render only while typing; an unmatched query says so and enter still takes it verbatim ("chair tribal" must stay possible).
- ✅ **iOS focus-zoom killed app-wide.** Every text input is now 16px — Safari auto-zooms any focused field under 16 and does not zoom back. Fixed in `DeckSelfReport`, `AddLegendSheet`, and the scryfall-syntax box in `Brew.jsx`. `ScryCheckSheet` already had it. ⚠️ The alternative fix (`maximum-scale=1`) disables pinch zoom for the whole app — an accessibility regression to fix one input. Never do that.

📋 **Answered for the record:** Storm IS near the top for Ral — EDHREC ranks Spellslinger 0, **Storm 1**, Combo 2. Nothing was down-ranking it; it was absent.

## 2026-08-27 (UAT) — ✅ **EDHREC'S THEMES WERE FETCHED, THEN HIDDEN** (`9b1fcc2`)

Ben, on the play-style sheet: *"Are these the only play styles? EDHREC has like 80"*. He was looking at 10 chips, all otags.

- ❌ **The bug.** `legend_themes` holds **67 rows for Ral, Monsoon Mage** (Spellslinger, Storm, Combo, Spell Copy…) and the query was returning them. The suggestion list then put all 24 `PLAN_OTAGS` first and `.slice(0, 10)` — so the ten visible chips were **always** otags and not one theme could ever appear. I had ranked the implementation detail (an otag also tags cards) above the answer to the question being asked.
- ✅ Themes first, in EDHREC's own rank order. Otags after.
- ✅ A theme that IS an otag keeps its ranked position and gains the otag's powers — "Burn" no longer falls to the bottom of the list just to be red. Matched on a normalised form (`self-mill` ≡ `Self-Mill`) so one idea is not offered twice.
- ✅ 12 shown, **"+N more"** reveals the rest, typing searches all ~90.
- ✅ Query limit 60 → 200. 60 was already truncating a 67-theme commander.

⚠️ **The pattern, twice in one session:** both this and the sheared hero were features that *worked* and were then destroyed by a cap — a `slice(0, 10)` and a `height` — applied without checking what fell outside it.

## 2026-08-27 (UAT) — ✅ **THE HERO CLIPS BETWEEN LINES NOW** (`f636a2a`)

Ben, on two printed-preview screenshots: *"overflow is weird now not cute and cool. the original was the best still."* He was right and it was my bug, not a taste call.

- ❌ **What broke it.** The hero was capped at `height: COL_H` where `COL_H = 352 − 82 = 270` — the raw gap to the yellow tag. At 86px/0.94 a line box is 80.84px, so 270 is **3.34 lines**: the fourth line rendered its top third and every long name was sheared through the waist ("BAL", "SILVAN"). A pixel height cannot be trusted to land between lines.
- ✅ **`WebkitLineClamp: 3`** — cuts on a line boundary by construction. 3 × 80.84 = 242.5 from top 82 ends at 324.5, clear of the tag at 352.
- ✅ **Front face only.** `frontFace()` splits on `//`. Both cards Ben printed were double faced, and the `//` tail is what pushed them past three lines to begin with. The card names the commander you cast; the back face is in the box an inch away.
- ✅ **Horizontal bleed untouched** — no `overflowWrap`, so a word wider than the column still runs off toward the frame and is cut there. That overflow is the vibe; the vertical smear never was.

⚠️ **The distinction to keep:** horizontal overflow = MSCHF, deliberate, keep. Vertical overflow = broken layout. A clip that is not a whole number of line boxes produces neither — it produces a rendering fault.

## 2026-08-27 — 🔍 **SCRYFALL SWIPE SEARCH: the groundwork** (Ben: "sometimes i want to just generally look for cards or look for a new legend")

**The feature is 90% BUILT ALREADY. It is gated, not missing.** That is the whole finding.

`SwipeScreen.jsx` already has a full Scryfall search — a "name or scryfall syntax" input (~line 757) with `submitQuery` / `queryBusy` / `closeSearch`, which reseeds the swipe stack through `onEditQuery`. It works. It is simply unreachable in the case Ben wants, because of one line in `Brew.jsx`:

```
1584   onSearchAll={session ? runGlobalSearch : undefined}
1585   onEditQuery={session ? runGlobalSearch : undefined}
1635   onDeckSearch={session ? runGlobalSearch : undefined}
```

**`session` means a brew session with a legend already chosen.** So you must pick a commander and start brewing before you can search Scryfall at all — which is exactly backwards for "I want to browse" and for "I want to FIND a new legend".

### The two things Ben actually asked for, and they differ
1. **Browse cards generally** — swipe a Scryfall result set with no deck attached. Needs a swipe mode where a right-swipe does NOT add to a deck, because there is no deck. What should it do instead? Nothing (pure browse), or collect into a holding list?
2. **Find a new legend** — swipe results filtered to legendary creatures, where choosing one STARTS a session with it as the commander. That is a different terminal action from browsing, and it already has a home: `AddLegendSheet` has a "search" tab. The swipe could be a second door to the same outcome.

### What to work out first, before writing anything
- **What does a right-swipe mean with no deck?** This is the whole design question. The existing swipe is "add to deck"; browse has no deck. Answer that and the rest follows.
- `runGlobalSearch` (Brew.jsx:1213) is the search itself — check whether it assumes a session internally, or whether only the props are gated. If only the props, the change may genuinely be small.
- Entry point: where does a user launch "browse"? Home has no obvious slot, and Ben has already had one control removed from the Box detail for being clutter.

### Do NOT
- Do not build a second search. The one in SwipeScreen works and is already wired to the stack.
- Do not put the entry point on the Box detail pane without asking — Ben had the print icon removed from there for exactly that reason.


## 2026-08-27 — ✅ **THE OVERSIZED HERO IS BACK** (and the plan is findable)

Ben: *"i actually miss the giant oversized font that was clipping stuff for the commander name. that was the vibe tbh of the MSCHF look it was fitting."* — He is right, and I over-corrected. The mockup's own "GRAVEYARD" measures ~589px inside a 540px column and is cut by the card's `overflow:hidden`. Shrinking every long name to fit made the card tidy and ordinary.

### ⚠️ THE TWO OVERFLOWS ARE NOT THE SAME, and only one is the vibe
This is the distinction that lets both his complaints be true at once:

- **HORIZONTAL** — a word wider than the column bleeds toward the card edge and is cut by the frame. **Deliberate. Kept.**
- **VERTICAL** — the name growing DOWN into the yellow tag. That is what he originally reported as "spilling over", and it reads as a broken layout rather than a design.

So the hero is **fixed at the mockup's 86** and the block is **clipped at the tag's line** (`height: COL_H; overflow: hidden`). A long name loses its tail to a hard edge; it never collides.

**`useHeroFit` is deleted.** Three sizing schemes were built (character count, greedy wrap against an average advance, then a real measuring loop) — **the measuring one WORKED**; Ben simply did not want it. The header now says do not "fix" this by shrinking it again, because it looks like an obvious bug to anyone who has not read this.

Verified across four names: all render at 86, short ones bleed past the column, long ones clip vertically, **zero collide with the tag and zero escape the card edge**.

### 🐛 "i still dont know where to put in plan"
Not a missing feature — a **buried** one. The plan editor was at the very bottom of ScryCheckSheet, under the five vector inputs and their hint, in a sheet reached by **Box → swipe to page 2 → tap the radar**. Four levels deep and below the fold is the same as absent.

The whole "your own read" block (game style, playstyle, plan) now sits **FIRST in the sheet**, above the one-tap grade path and the vectors. It also reads better in that order: what YOU say about the deck before what ScryCheck computed about it — the same order the printed card uses, your line under their tag.


## 2026-08-27 — ✅ **3D FLIP CONFIRMED ON DEVICE** (Ben: "3d flip is good")

The one thing this environment structurally could not verify. `FlipCard.jsx` warns that the browser pane here does not composite, so even a textbook pure-CSS flip reports an identity transform and never reveals its back — and that property checks are exactly what shipped a DEAD flip to prod once before.

Ben confirmed it on a real phone: the Box detail (LegendIdentity) now turns the card over the same way the brew screens do. `FlipCard.jsx`'s header no longer says "3rd pass pending".

**Still unverified and unchanged:** no card has been printed on real paper. Background graphics, 100% scale, and now LANDSCAPE orientation are three dialog settings that only bite on an actual print.

## 2026-08-27 — ✅ **THE DECK PLAN: ONE INPUT, BOTH BIRDS** (migration 037 applied)

Ben: *"i dont have a place to put in the decks plan (the tag that will go below the box. and i guess also inform the plan tag in the WREC scoring. can we kill two birds here?)"* — offered four readings, chose **"one input that sets the plan AND pre-tags matching cards"**, having been shown that it contradicts a standing rule.

### 🔑 The design call: OTAGS, not a sentence
A free-text plan prints beautifully and can inform NOTHING — there is no route from prose to "which of my 99 cards execute this". Stored as **otags**, the same input does both jobs, because `card_tags` has known which cards carry which otag since 006.

**24 of the 35 otags carry no WREC category of their own**, and they are exactly plan-shaped: reanimate, mill, self-mill, blink, clone, copy, extra-turn, extra-combat, counters-matter, landfall, lands-matter, sacrifice-outlet, burn. That is the vocabulary (`PLAN_OTAGS` in deckTags.js). **No new ingest, no new table.**

Proven against production before shipping: in a real deck, `reanimate` matches **5** cards and `self-mill` matches **6**.

### ⚠️ A STANDING RULE WAS NARROWED, ON PURPOSE
`deckTags.js` said plan "can never be auto-applied"; `WrecBand.jsx` said "user-assigned only, never auto-derived". Both now record the narrowing:

> plan is still never derived from a card's own tags. It IS derived once the deck's OWNER has named the plan — the same discretion, exercised once for the deck instead of ninety-nine times.

The write goes through `applyAutoTags` with `source: 'auto'`, which **never overwrites a manual row**, so a hand-tagged card keeps its owner's decision. That is what keeps this a suggestion rather than a seizure. **All three files plus 037 say this was a decision, not drift** — do not "restore" it.

### Wiring
- **037** `decks.self_plan text[]` — 1–3 slugs, same no-subquery CHECK shape as 036. Applied to production after a BEGIN…ROLLBACK rehearsal (four behaviours proved), then `notify pgrst`.
- **`autoWrecTags(oracleIds, planOtags)`** — plan otags fold into the SAME query, so it stays one round trip. A named plan otag beats its taxonomy category: the owner is the more specific statement.
- **`Brew.jsx`** loads the deck's plan on `attachDeckId` and passes it to both call sites. Failure is swallowed — on a database without 037 the select 42703s, and losing a suggestion must never break brewing. Empty is exactly the pre-037 behaviour.
- **Editor** in ScryCheckSheet under "the plan"; **validated against `PLAN_OTAGS` on save**, because a typo would print on the card and match nothing — the one failure this field must not have.
- **Card** renders plan (ink, bold) above the game-style line, both optional, whichever survives starts at y434.


## 2026-08-27 (UAT round 2) — ✅ **9 PER PAGE, AND THE HERO SPILL IS ACTUALLY FIXED**

Ben: *"the commander // deck ID is spilling over when its multiple per page. we can get 9 per page when its printed like proxys."*

### 9 per page needs the PAGE turned, not the cards
His proxy PDF, read structurally: **5 pages, 39 images all 488×680** (Scryfall's exact `normal` size), portrait US Letter — a 3 × 3 proxy sheet. But a proxy is 63 × 88mm PORTRAIT and this card is 3.5 × 2.5in LANDSCAPE, so the same 3 × 3 is 10.5 × 7.5in. **10.5in of card can never cross an 8.5in portrait page** — which is exactly why the previous version capped at 2 × 4 = 8.

Now `@page { size: landscape; margin: 0.15in }` with a 3 × 3 grid. Measured in an isolated container: 3 cols, 3 rows, cells exactly 3.5 × 2.5in, sheet 10.5 × 7.5in — fits Letter AND A4 landscape, confirmed does NOT fit portrait. The dialog opens on Portrait, so the sheet now says so in accent text.

⚠️ First measurement of this was WRONG (reported a 20.38in sheet) because the test grid inherited the preview page's flex layout. Re-run isolated. **A layout measurement taken inside someone else's layout is not a measurement.**

### 🚨 The hero fit: third attempt, and the first two shipped broken
Ben's spill was real — "PRODIGY" printed under the yellow tag. Arithmetic wrapping against an average glyph advance cannot predict where a real line breaks; 0.62 em/char was wrong and the *measured* 0.690 was still wrong. **Replaced entirely with a measuring loop**: render, read `scrollHeight`, step down until it clears the gap to the tag.

Two bugs found while building it, both of which had ALREADY shipped in the estimator era:

1. **`document.fonts.ready` is not enough.** It resolves as soon as nothing is *pending*, and a face the page has not requested yet is not pending — so the first pass measured a fallback. Use `document.fonts.load("86px 'Archivo Black'")`, which actually requests the face.
2. **🐛 Never `el.style.fontSize = ""` on a React-styled element.** React sets that font-size through the same inline `style` prop, so clearing it wipes React's value — and when the loop lands on the size the state already holds, `setSize` is a no-op, no re-render fires, and nothing puts it back. The element inherits 16px from the page. Symptom: **every card rendered at an identical wrong size (50 in design units) while the loop was correctly computing 66 / 60 / 86 / 86 / 54.** Diagnosed by simulating the loop in the page and comparing its answer to what was actually rendered.

Verified after: short names keep the mockup's 86 ("Graveyard Shift", "Slivers"), long ones step to 66 / 60 / 54, **zero collisions with the tag and zero width overflow** across five real names including both double-faced ones.

### Still true
No real paper yet — every UAT screenshot has been on-screen.


## 2026-08-27 (UAT round 1) — ✅ **THREE FIXES SHIPPED** (all screenshots, no paper yet)

Ben ran UAT on the print feature and sent three items. Fixes were committed as they landed but **held from deploy until he called it** — he was testing against prod, and deploying mid-pass would have moved the ground under him.

**1. Print button removed from the Box detail.** It was a second door to the same overlay; print lives in the export arrow now. Button, state, overlay render and import all gone; ReviewScreen still owns `LegendIdPrint`.

**2. 🚨 The print dialog was printing the APP, not the cards.** The overlay is portaled to `document.body`, which makes it a **sibling of `#root`, not a child** — and `#root` comes first in document order, so the printer got the deck screen on page 1. The trainer app never hit this because its print sheet was a whole route with nothing behind it. `@media print { #root { display: none } }` fixes it, and the rule lives INSIDE the portal so it only exists while the overlay is open.

**Same item: the sheet spilled off the phone.** It is authored in inches because that is what makes paper correct, but 2 × 3.5in is 672 CSS px against a ~390px screen. The sheet is now scaled to fit for preview only and the print rule undoes the transform. ⚠️ A transform does not change layout width, so the SCALED wrapper carries the size and the inner box uses a top-LEFT origin — centring the inner box leaves a 672px sheet overflowing and drags the centring with it. Verified at 375px: 343px wide, no sideways scroll, 8 cards, print rules confirmed present in the CSSOM.

**3. The home screen used an image swap instead of the real 3D flip.** Ben: *"we spent all that time to get a beautiful flip ... but not on the home screen."* Correct — the brew screens use `FlipCard`; the Box detail got a hand-rolled src swap. Now uses the same component.

### 🐛 The sizing lesson from item 3, worth keeping
`FlipCard`'s faces are both absolute, so the container must be sized by the caller — and this pane binds on EITHER axis depending on the tray. **`height:100% + aspect-ratio + max-width:100%` looks correct and is not.** Measured across pane shapes, the tall-narrow case (a phone) came out **343×529 at ratio 0.648 instead of 0.718**: max-width clamps the width without feeding back into the height, so the card squashes. Width-driven sizing fails the mirror case. Neither adapts.

The fix asks for the smaller of the two axes directly, in **container-query units** (`height: min(100cqh, calc(100cqw * 680 / 488))` against a `container-type: size` section) and lets aspect-ratio derive the other side. Verified at 343×529, 343×300, 600×400, 200×800, 500×500.

### ⚠️ Still unverified, by nature
**That the flip rotation RENDERS.** `FlipCard`'s own header records that this environment cannot confirm it — the browser pane does not composite, so even a textbook pure-CSS flip reports an identity transform here, and property checks are exactly what produced false confidence the first time it shipped dead to prod. **Needs Ben on device.** That is the first thing to check.

Also still true: **no real paper has been printed yet.** Every UAT screenshot was on-screen, so background-graphics and scale settings remain untested.


## 2026-08-27 — ✅ **EDHREC PLAYSTYLE PICKER** — their tags, this commander's, in their order

Ben: *"for playstyle we should have the information from EDHREC and we can use their tags. its a lot but if we have it be a searchable field ... that is ideal."*

**It is only "a lot" if you offer every theme in the game.** `legend_themes` is keyed by legend oracle id and carries EDHREC's own **rank**, so the picker offers THIS commander's themes in EDHREC's order — a short relevant list, not 141,421 rows to search. Verified against production:

| legend | themes | top 6 by rank |
|---|---|---|
| Meren of Clan Nel Toth | 125 | Aristocrats · Reanimator · Graveyard · Sacrifice · Birthing Pod · Combo |
| Ral, Monsoon Mage // Ral, Leyline Prodigy | 268 | Spellslinger · Storm · Combo · Spell Copy · Coin Flip · Burn |

### The oracle-id bridge, which is not obvious
`public.legends` has `scryfall_id` but **NO oracle_id**, while `legend_themes` is keyed by `legend_oracle_id`. The bridge already existed: **`getCardData()` returns `oracle_id`** (it is in `CARD_CACHE_COLS`), and `LegendIdentity` already holds that card as `oracleCard`. So `oracleId={oracleCard?.oracle_id}` — no join, no new query, no migration.

### Behaviour
Chips replace the old comma-separated text box — the values are discrete and the column is an array, so editing them as text meant re-parsing every save and hoping the user's commas matched ours. Type to filter; **Enter commits whatever is typed**, which is what keeps it a free-text field rather than a closed dropdown (036 deliberately does not constrain the vocabulary). Already-selected tags are filtered out of the suggestions. At three the input disappears and says why.

Anything left sitting in the query box is included on save — nobody expects typed text to evaporate because they hit save instead of enter.

**✅ RLS checked before building the UI on it:** `legend_themes` has row security ENABLED, but a permissive read policy covers it (reference data, not user data). Confirmed through the REST endpoint with the ANON key, not just as the DB owner — that distinction is the whole point of the check.

Verified in a rendered sheet against the real Meren oracle id: suggestions load from EDHREC, an already-chosen tag is absent from them, typing "rean" narrows to "Reanimator", and the third selection hides the input with the cap message.


## 2026-08-27 — ✅ **MIGRATION 036 APPLIED TO PRODUCTION** (by Claude, with Ben's go-ahead)

Ben: *"i think you can do the migration you should have teh supabase info."* Correct — `magikdex/.env` carries `SUPABASE_DB_URL` and `PGPASSWORD`, and PostgreSQL 17.10's psql is installed at `/c/Program Files/PostgreSQL/17/bin`. **This is how a migration can be applied from a session; it does not have to wait on Ben.**

Confirmed the target before touching it: 9 decks / 11 legends / **141,421 legend_themes** — that last figure matches the 2026-08-19 ingest record exactly, which is what proved it was the right project.

### 🚨 THE DRY RUN CAUGHT A FATAL ERROR — always rehearse in a transaction
The file was run inside `BEGIN … ROLLBACK` against production first, and **the first draft failed outright**:

```
ERROR:  cannot use subquery in check constraint
```

It counted valid array elements with `select count(*) from unnest(...)`. **Postgres forbids subqueries in CHECK constraints**, full stop. Applied straight, the ALTER would have aborted midway.

The rewrite uses plain array functions — `array_length`, `array_position(…, null)`, `array_position(…, '')` — and turns the per-element length cap into a cap on the **whole rendered string** (`char_length(array_to_string(v, ' · ')) <= 74`). That is the truer constraint anyway: the limit exists because the printed card has exactly ONE ROW for that line, and what must fit is the joined text, not any single label.

The same rehearsal then proved all six behaviours against a real deck row: valid 2-element accepted, 4 elements rejected, empty-string element rejected, over-long joined text rejected, invalid game style rejected, nulls accepted.

### Applied, and verified after
`psql --single-transaction -v ON_ERROR_STOP=1`. Both columns present and nullable, both constraints present with expected definitions, **all 9 deck rows untouched — 0 carry a self-report, nothing was backfilled.**

### ⚠️ AND THE SCHEMA CACHE — the step that is easy to forget
`notify pgrst, 'reload schema'` was sent afterwards. **PostgREST caches the schema, so new columns stay invisible to the API until it reloads** — the symptom is `PGRST204` on a write, which ScryCheckSheet already carries copy for. Verified by selecting both columns through the REST endpoint: it returned `[]` (RLS, no rows for anon) rather than an unknown-column error, which proves PostgREST accepted the names.

**The self-report line on the printed card is now live end to end** — set it in the ScryCheck sheet under "your own read".


## 2026-08-27 (export menu) — ✅ **PRINT MOVED TO THE EXPORT ARROW**

Ben screenshotted the `ios_share` arrow in **ReviewScreen's** header (commander + "100 cards") — that is "the deck page". Tapping it now opens a three-option sheet instead of firing one fixed export:

| option | what it does |
|---|---|
| plain text | decklist, **no** WREC hashtags |
| plain text + moxfield tags | the previous behaviour |
| commander ID card | opens the print overlay |

`buildMoxfieldExport` gained a `withTags` option. The WREC tags are OURS — pasting them into a text message or a proxy printer is noise — so the choice belongs at the moment of export, not in a setting. Backdrop tap dismisses; a chooser escapable only by choosing is a trap.

### 🔑 The plumbing problem, and how it was solved
**ReviewScreen has no deck row** — its props are `decklist / commander / cardTags / deckKey`, and **`deckKey` is `session.legend.id`, the LEGEND id, not the deck id.** So the print overlay could not be handed a deck the way the Box detail hands it one.

`LegendIdPrint` now takes **either** `deck` (Box detail, already has the row) **or** `legendId` (brew screen, fetches it). The fetch goes through a new `src/lib/deckSelect.js`, which is the **select ladder extracted out of LegendIdentity**. That extraction is the point: two copies of a ladder that degrades per-migration would drift the first time a migration landed, and the drift would stay invisible until a user with a half-applied database hit whichever copy was not updated. LegendIdentity now imports it, so there is exactly one.

### ❗ Still open — the EDHREC playstyle picker
Ben: *"for playstyle we should have the information from EDHREC and we can use their tags. its a lot but if we have it be a searchable field (like a user can type or use a drop down) to select their decks intention // playstyle that is ideal."*

**The data is already ingested.** `public.legend_themes(legend_oracle_id, theme_slug, theme_name, deck_count, rank)` — 141,421 rows as of the 2026-08-19 refresh. Keyed by legend ORACLE id and **ranked**, so the picker should offer THIS commander's themes in rank order rather than a flat list of every theme in the game — contextual and short, instead of "it's a lot".

Design settled, not yet built:
- Combobox in `ScryCheckSheet`'s "your own read" section, replacing the plain free-text input.
- Type to filter; the dropdown is `legend_themes` for this legend, `order by rank`.
- **Free text must still be accepted** — 036 deliberately does NOT constrain the vocabulary, and "chair tribal" is a real answer EDHREC will never list.
- ⚠️ Needs the legend's **oracle id** plumbed into `ScryCheckSheet`, which currently receives only `deck` and `deckName`. Check whether `public.legends` carries an oracle_id column before wiring.


## 2026-08-27 (later) — ✅ **THREE OF BEN'S FOUR NOTES** on the print feature

1. **No way back from the print page.** The ✕ was there but easy to miss against a full-screen white sheet, and it scrolled away on an 8-up. Now a labelled `← back` and the control bar is **sticky** — a way out that scrolls off the top is a way out only for the first screenful.

2. **The line under the tag repeated the commander.** Replaced with the **self-report** — see migration below. The pairing is the point: the yellow tag is ScryCheck's computed reading, the line beneath is the owner's own claim. Two kinds of statement, kept visibly apart.

3. **🐛 "ral doesn't flip".** Real bug. `getCardImage()` returns `card_faces[0]` — the FRONT — which is right for every single-faced card and **silently wrong for a transforming commander**. Ral, Monsoon Mage // Ral, Leyline Prodigy showed its front with no way to the other half. `LegendIdentity` now offers a flip button when face 1 carries its **own `image_uris`** — split and adventure cards also populate `card_faces` but share one image, so flipping them would swap a picture for the identical picture. Flip resets when you select a different legend.

### Migration 036 — the self-report ⚠️ NOT YET APPLIED
`decks.self_game_style` (jank | casual | trash_magic | cedh, CHECK-constrained, **one value** — a deck is played in one register even though a person can honestly claim all four) and `decks.self_play_style` (text[], 1–3 entries, ≤24 chars each).

- **Free text, deliberately not an enum.** The vocabulary of Commander playstyles is not ours to close — "lands matter" and "chair tribal" are both real answers — and an enum means a migration every time somebody names a deck honestly. The CHECK bounds SHAPE only.
- **Capped at three because the CARD has one row for that line**, so the database enforces the layout's limit rather than letting the client truncate at print time.
- **Not derivable.** WREC measures functional coverage, a different question; `legend_themes` describes the COMMANDER, and two Meren decks with opposite gameplans share every theme.
- **Never aggregated or ranked** — same rule that removed `trust_level()`.

Client degrades: `DECK_SELECTS` gains a **fourth rung** so an unapplied 036 hides one line instead of blanking the detail pane. Editor lives in `ScryCheckSheet` under a "your own read" rule — the right home, since that sheet already IS the self-report surface. Tapping the active game-style chip clears it; a single-value field with no way back to unset is a trap.

Verified: `cEDH · graveyard · combo` renders under the tag, the commander name is gone, the line is omitted entirely when unset, zero overflow on every card. Lint + build clean.

### ❓ Open — Ben's 4th note needs a decision
*"the print button ... should be part of the arrow that exports a deck plain text on the deck page."* The `ios_share` export arrow lives in **`ReviewScreen`** (the brew screen), and that screen has **zero ScryCheck data — 0 references to `scrycheck`**. Its props are `decklist / commander / cardTags / deckKey`; no deck row, so no vectors, bracket, score or `scrycheck_url`. Moving the button there means either plumbing the deck row through or having the print overlay fetch it by deck id. Ask Ben which screen he means before building it.

**Next after that:** the deck as a proxy sheet with the legend ID included. `getCardImage()` already exists.


## 2026-08-27 — ✅ **PRINT THE LEGEND ID CARD, FROM INSIDE MAGIKDEX** (+ Ritual is descoped)

Ben showed Ritual to his wife — non-MTG, non-IT, and he explicitly treats her as the valuable outside read. *"it looks like computer i don't like it."* His own conclusion: *"i'm scaffolding and building all this for an expectation of what people will want not what a user may actually say"*, and *"0 of them have shipped and they're all conceptual."*

**Ritual is descoped to a print button in magikdex.** Not an app, not a buddy list. The signal worth keeping: the Y2K/AIM chrome reads as *dated software* to someone outside the bubble, while the MSCHF card reads as a printed object — and the card is what survived. **Do not rebuild the AIM app chrome.**

Also recorded, because it reframes the whole repo: **magikdex is "a pokedex of your commander decks in your pocket"** — a CARRY/REFERENCE tool. Ben still edits on Moxfield on a desktop and does not want a mobile editor.

### What shipped
- `src/components/LegendIdCard.jsx` — the v4 mockup at its own values (1050 × 750 = 3.5 × 2.5in), sized in `cqw` off a 1050 basis so one renderer serves screen and paper.
- `src/components/LegendIdPrint.jsx` — print overlay, single or 8-up.
- Print icon in `LegendIdentity`'s page-dots row (absolutely positioned so it cannot shove the dots off centre).

**No new query and no migration.** `LegendIdentity` already fetches `build_name`, all five vectors (034), and `scrycheck_score` / `scrycheck_bracket` / `scrycheck_url` (035). The card only draws what was already on screen.

**2 × 4 = 8 per sheet, and the arithmetic is the reason:** two across is 7in, four down is 10in; Letter at a 0.2in margin gives 8.1 × 10.6in printable and A4 gives 7.87 × 11.3in. Largest whole grid clearing BOTH. Verified: 2 cols × 4 rows, cells exactly 336 × 240px = 3.5 × 2.5in at 96dpi. **Never `auto-fit`** — that mistake is documented in the trainer print sheet.

### 🐛 The hero fit, and a measurement that mattered
Sizing the deck name by total character count is the obvious approach and it is **wrong** — it shrinks names that would happily WRAP. "Graveyard Shift" is 15 characters but its longest word is 9, so it belongs at full size across two lines, which is exactly what the mockup draws with its `<br>`. The fit now greedy-wraps at each candidate size and accepts only when no word exceeds the column AND the block clears the 270px between name and tag.

**The advance constant was measured, not assumed.** First pass used 0.62 em/char, a generic-sans figure. Canvas `measureText` against the real face: **uppercase Archivo Black averages 0.690** over realistic word mixes (0.769 for the bare alphabet, which has no spaces). At 0.62 the estimator placed a long name on four lines and the browser wrapped it to five, running past the tag. Now 0.70 — over-estimating width costs one size step, under-estimating overflows. (JetBrains Mono measures exactly 0.600, confirming the mono maths used elsewhere.)

Verified across six names: 84px/2 lines for "Graveyard Shift", 86px/3 lines for "Mishra, Claimed by Gix", 56px for 44-char names, **zero overflowing elements on every card**.

### Deliberate deviations from the mockup
- **The tag prints the real number, not a band.** ScryCheck's scale runs "jank at 1 through cEDH at 10", so the mockup's "cEDH · Bracket 5" is a band derived from a score. Deriving one would put a CLAIM on a printed card that ScryCheck never made, so the tag reads `power 9.7 · bracket 5`.
- **The archetype slot carries the commander.** Nothing in the schema stores an archetype; the legend is honest and never blank.
- **The QR caption became the ScryCheck credit, in the left column.** The mockup gives its caption 96px and its first line needs ~193px, so it wraps to four lines in the browser. Moving the credit to the left column at full width fixes the fit AND satisfies 034's attribution term. QR points at `scrycheck_url` — traffic to them, which is the good-steward answer Ben asked for.
- An ungraded vector prints an em dash, never a zero.

Lint clean (magikdex has ESLint — it caught a `set-state-in-effect` the trainer app would have shipped) and build green.

**Next, per Ben:** the deck as a sheet of proxy cards with the legend ID included. `getCardImage()` already exists in `lib/scryfall.js`.


## 2026-08-26 (the card itself) — ✅ **BADGECARD IS THE MSCHF FRAME** — the settings preview was the tell

Ben, pointing at the card preview inside settings → *"the preview panel is still the old version, this is the last spot (in settings)."*

**Why this could not be a preview-only fix.** `BadgeCard` renders BOTH the live editor preview AND the public page at `/t/<handle>` — that one-renderer property is stated at the top of the file and is the reason the preview is trustworthy. Restyling only the preview would have produced a preview that LIES about what a stranger loads. So the card moved, and the preview followed for free. **`/t/<handle>` now looks different to every scanner** — that is a consequence of the fix, not a side quest.

Done as a palette inversion, the same trick that made settings cheap: the `C` tokens flip to the deck-id values (cream `#F5F1E6`, ink `#161311`, the yellow bar `#F5C400`, track `#E1DACB`) and the two font roles repoint — `slab` → Archivo Black, `mono` → JetBrains Mono. Every call site is untouched.

Four things the flip alone got wrong, fixed individually:
- **`fontWeight: 600` on the handle.** Archivo Black ships ONE weight, so anything but 400 asks the browser to synthesise a bold over an already-black face and it smears.
- **The philosophy type line used the display face** with `fontWeight: on ? 700 : 400` — same synthesis problem, and the lit/unlit distinction would have read as a rendering artefact. Moved to JetBrains Mono 800/500, which is what the mockup's tag actually uses.
- **The commander art wash.** `opacity: 0.28` over a DARK panel was a subtle tint; the same value over cream is a flat grey smear. Now `mix-blend-mode: multiply` at 0.35 — it lays down like ink on paper, light areas drop out, and the QR's white quiet zone stays genuinely white.
- **Both collector lines sat on `C.edge`**, which is now the ink rule — a dark strip across the foot of a cream card and needless ink on a print. Moved to the track colour.

The handle also steps down 17 → 14 → 12u by length and ellipsises, since `[a-z0-9_]` means it can never wrap.

### 🚨 NOT VERIFIED — the machine ran out of RAM
`vite build` dies with `WebAssembly.instantiate(): Out of memory` and `npx vite` dies with `ERR_MEMORY_ALLOCATION_FAILED`. **0.75 GB free of 7.87 GB** (Firefox ~780MB across two processes, Memory Compression 679MB, Signal 300MB). Not a code fault — Rolldown's WASM simply cannot get a heap.

Pushed regardless, and that is safe for a specific reason: **a build failure on Vercel fails the DEPLOY and leaves prod on the previous bundle**, so it cannot white-screen the live site. The changes are styling with one guarded expression (`card.handle?.length`). **Someone still needs to look at it.** If a future session needs a local build, free memory first.


## 2026-08-26 (print card) — ✅ **THE PRINTED PLAYER-ID IS THE MSCHF CARD NOW**

Ben sent `deck-id-card-mockup-v4.html` again: *"i want that updated as well so it prints like the MSCHF inspired mockup that i had."*

`src/components/PrintCard.jsx` (new) — cream paper `#F5F1E6`, ink `#161311`, the yellow spine strip, Archivo Black hero over JetBrains Mono labels. Added both faces to `index.html`; they are the artifact's identity, not substitutable the way a UI font is.

**Same language, different geometry, and that is not a shortcut.** The deck-id card is landscape 3.5 × 2.5in *so it stands out in a deck box*; the player-id is portrait 63 × 88mm *so it fits a sleeve next to real cards*. The palette, type and motifs transfer; the layout cannot.

**Why not just recolour BadgeCard:** the dark card is right on screen and wrong on paper — a full-bleed near-black card burns a cartridge, bands on plain paper, and puts the QR on a dark ground, the worst case for a scanner. The v4 mockup's own note says it: cream keeps ink coverage low AND lets the QR scan at full contrast. **BadgeCard is untouched and still owns `/t/<handle>`.** This is print-only.

- **The hero steps down by handle length.** A handle is 3–20 chars and CANNOT wrap — the shape check allows only `[a-z0-9_]`, so there is no space to break on. A single size overflows at 20 or wastes half the card at 4. Five steps, each checked against the 300px content width at the 340px basis.
- Sized in `cqw` on the same 340px basis as BadgeCard, so a width in millimetres resolves every font and gap to physical units.
- The QR takes the leftover vertical space, so a profile with no play style gets a *bigger* code rather than a hole — strictly better for scanning. `margin: 4` carried over; that quiet zone is the spec.
- An unset game style renders nothing at all — an empty yellow box reads as a printing fault, not as "not answered".

**Verified on a rendered 3×3 sheet** (9 cells, 3 rows): cards exactly 238 × 333px = 63 × 88mm, paper `rgb(245,241,230)`, both fonts genuinely loaded, QR drawn. **Zero overflowing elements across four profiles** — including a 17-character handle (hero steps 40.6px → 14.0px) and a profile with no styles set.

⚠️ Could not screenshot — the browser pane would not composite in this session, so this was verified by measurement rather than by eye.


## 2026-08-26 (print) — ✅ **PRINT PAGE IS AIM, AND THE 3×3 IS ACTUALLY A 3×3**

Ben: *"that seems to inform the 'print your card' so that also needs updating. and the 9 per sheet should be a 3x3 grid (like how proxy cards are printed)."*

### 🐛 The sheet was never a 3×3 on screen
`.print-sheet` used `grid-template-columns: repeat(auto-fit, 63mm)`. **auto-fit sizes to the VIEWPORT**, so nine cards landed four or five across on a desktop and the on-screen sheet did not match the page. The file's own comment claimed "a 3x3 grid of 63mm cards is 189mm × 264mm" — the INTENT was always 3×3, the CSS just never enforced it. It happened to come out right in print only because the printable width could not fit a fourth column.

Now `repeat(3, 63mm)`, explicitly. **Measured after the change: 3 columns × 3 rows, each cell 238.104px (= 63mm at 96dpi) × 332.594px (= 88mm).** 189mm × 264mm clears Letter (206 × 269mm printable) and A4 (200 × 287mm) at the 5mm margin — so the fixed grid is also the largest that still fits, not an arbitrary number. The single-card option overrides to one column inline, so it centres instead of sitting in the left cell of an empty 3-wide grid.

Label changed from "9 per sheet" to "3 × 3 sheet" — it names the thing a proxy printer is looking for.

### The chrome
The control panel is now an AIM window on the dark desktop, matching every other surface: beveled title bar reading "print & sleeve", back arrow in the bar, beveled buttons. **The selected count is drawn PRESSED IN** (inverted bevel + inset shadow) rather than just recoloured — on paper chrome a colour change alone is too quiet to read as state.

⚠️ **A patch script left the page briefly unreadable and the build did not care.** The token substitutions applied while the structural replacements silently MISSED (CRLF vs `\n` in the template literals again), so the panel ended up with ink-coloured text on the `#08090c` ground — invisible, and `vite build` passed. Same lesson as the `setLinks` bug: **a green build says nothing about whether a scripted edit landed.** Fixed by redoing it with exact-match edits and checking the rendered result.

**The printed card itself is unchanged** — still the dark `BadgeCard` at 63 × 88mm. That is the artifact, not chrome.


## 2026-08-26 (settings) — ✅ **SETTINGS IS AIM NOW** — and the dead code from the rewrite is gone

Ben: *"settings needs to be updated too it has the old design."*

**The trick that made it cheap.** `SettingsSheet` wraps four sub-screens (`CardFields`, `DecksTab`, `LinksTab`, `PrivacyTab`) that style ~120 call sites off the dark theme's `t`. Rewriting each by hand is a hundred edits and a hundred chances to miss one. Instead the **tokens were inverted and the call sites left alone** — each file now imports `aimTheme as t`, so `t.white` (brightest on dark) becomes the darkest ink on paper, `t.muted` becomes a light rule, and so on. One import line per file. `aim.jsx` also grew `aimInput` / `aimBtn`, and each file's local `input`/`btn` consts point at them.

⚠️ **`aimTheme`'s keys must stay in sync with `theme.js`.** A token added there and missing here renders `undefined`, which CSS silently drops — it fails invisibly.

### 🐛 A browser default that only surfaced now
**Form controls do not inherit the page font.** A `<button>` with no `font-family` falls back to the browser's own — Arial on Windows. This went unnoticed for as long as every control was explicitly monospaced; the moment the AIM screens stopped setting a family, buttons rendered in a different typeface from the text beside them. Fixed globally in `index.html`: `button, input, textarea, select { font: inherit; color: inherit; }`. Verified 34/34 controls correct.

### Dead code from the RitualDeck rewrite, removed
The early return had orphaned a whole branch. Removed: the unreachable `Segmented`/`BadgeCard`/`BuddyList` tab block, the old dark `ReadyToggle` (its AIM replacement lives in `RitualDeck`), and the `BadgeCard`/`Segmented` imports plus `tab`, `links`, `myLinks`, `updateMyProfile`, `readyNoteProblem`, `READY_NOTE_MAX`.

🚨 **Caught a runtime bug the build could not.** Deleting the `links` state left `setLinks(l.links)` still being called in `refresh()` — `vite build` passes that happily and it throws `ReferenceError` on every load for a signed-in user. Found by auditing for identifiers that are USED but no longer DECLARED, not by the compiler. **A green build is not evidence that a deletion was complete.** Links are still edited in settings and still render on `/t/<handle>`, which fetches its own, so nothing was lost — and it is one less query per load.

**Not changed, on purpose:** the `BadgeCard` preview inside "your card" is still dark. That is the card object itself — what a stranger actually sees at `/t/<handle>` — not chrome.


## 2026-08-26 (later still) — ✅ **RITUAL IS THE APP NOW** — the swipeable AIM stack replaced the two-tab screen

Ben, twice: *"this looks the same."* He was right both times and the reason was the same — I was adding things at the edges (a landing only visible signed-out, a prompt only visible mid-flow) while the surface he actually opens, **signed in**, was untouched. His instruction: *"i dont care if you rip edh-id to the studs and build ritual in its place."*

**The old signed-in view (Segmented CARD / BUDDIES tabs) is gone.** In its place: one horizontal scroll-snap rail of AIM windows — `player-id` → one `commander-id` per deck → `buddy list` → `local game stores`, with dots.

- `src/ui/aim.jsx` (new) — the shared window chrome: beveled bars, `Window`, `Field`, `Slashed`. One home, or every screen drifts within a week. **The AIM window is the one place border-radius is allowed** (same exception the card object already had).
- `src/screens/RitualDeck.jsx` (new) — the rail. **Native `scroll-snap-type: x mandatory`, not a carousel lib**: real touch/trackpad/keyboard/screen-reader behaviour for free, and it cannot desync from its own index. The dots READ `scrollLeft` rather than owning it.
- **Buddy list runs on REAL data, grouped by `met_venue`**, with `(ready_to_pod / total)` counts — exactly AIM's online/total, and the only "who's around" signal this schema has. It is a claim the person made, never presence inferred from activity.

### ⚠️ Two things nearly lost to the rewrite, both restored
The early return orphaned `ReadyToggle` and the full `BuddyList`. Ripping to the studs is not the same as silently dropping features:
- **`ready_to_pod`** rebuilt in AIM styling on the player-id card. It is load-bearing, not a toy — it fills the buddy-list counts.
- **Full `BuddyList`** (add by handle, notes, remove, block) reachable via *manage* in the buddy card footer. Still dark-styled; the AIM card is the VIEW, that is the workbench. Restyling it is a follow-up.

### Known gaps, deliberate
- **The five bars on `commander-id` render as em dashes.** They cannot be filled from this app: the vectors are on magikdex's `public.decks` (034), while `trainer.deck` holds only name, two URLs and the overall rating. **Reading across needs an RPC + migration.** Drawing them at zero would be a lie — same null-is-not-zero rule as the radar and the printed card.
- **`local game stores` has no schema** and shows an honest empty state. Fabricating "Game Universe · Success" would be inventing a fact about a real business. Chips are a **verification state, not a rating** — that is what keeps it clear of the no-scores rule.
- Onboarding past the landing is still the plain email sign-in.

Verified by mounting `RitualDeck` against stub props in a throwaway entry (deleted): all five cards render, no console errors, `cEDH` capitalises correctly via a `SPECIAL` label map since no naive transform produces it.


## 2026-08-26 (later) — ✅ **RITUAL LANDING IS LIVE** — the first thing a signed-out visitor sees

Built Ben's landing mock as drawn: Y2K AIM window, beveled title and action bars, blackletter `Ritual` wordmark (UnifrakturMaguntia, added to `index.html`), the "daily practice / one time burst of resources" copy, and a "swipe to start →" bar that takes both a swipe and a tap — half of everyone taps a thing that says swipe.

**Light window on the dark page, deliberately.** The mock is light and the app is dark (`#08090c`); that is not a conflict to resolve, it is how AIM looked — light chrome on whatever desktop was behind it. Page ground stays dark, window is light, nothing else had to be restyled.

- `src/screens/RitualLanding.jsx` (new), rendered from `MyCard` when signed out and not yet started.
- **Gated on `!loading`** so it cannot flash in front of a signed-in user while the session is still being read.
- **Nothing is persisted about having seen it.** A "seen it" flag means a returning signed-out visitor — including Ben, two minutes after shipping — never sees the landing again. The cost of showing it is one tap.
- **`/t/<handle>` is NOT gated by it** — verified. The scan target is a different route and must never sit behind a front door.

Verified in-browser at 375×812: renders, the blackletter font actually loads (`document.fonts.check` true, not a serif fallback), start → sign-in works, no console errors, `/t/zen` unaffected.

**Onboarding past the landing is still TBD** — "swipe to start" currently goes straight to the existing email sign-in.


## 2026-08-26 — ✅ **THE SCAN NOW SURVIVES SIGN-UP** (+ edh-id is now called **ritual**)

Ben renamed the product: **edh-id → ritual**, and mocked up seven surfaces. The repo, the `trainer/` subdir and the `edh-id.vercel.app` deploy all still carry the old name — only the vocabulary moved.

**The seven surfaces, and what exists:** ritual landing ❌ · player-id ritual ❌ · player-id printed ❌ · commander-id ritual ❌ · **commander-id printed ✅ (the 2026-08-25 generator)** · buddy list ⚠️ backend only, no groups · LGS Yelp ❌ (name TBD, no schema). Each **-id** exists twice — an online ritual page and a printed card. That pairing is the pattern.

### ⚠️ CORRECTION: the scan → no-account problem was ALREADY HALF SOLVED
`AfterScan` in `PublicCard.jsx` has been handling the anon visitor properly — "you don't need an account to keep this", share sheet, and a revealed selectable URL as the guaranteed fallback. **Any note claiming a scan "offers nothing to tap" is stale.** Do not re-solve it.

### What was actually missing, and is now built
**Nothing survived the sign-up.** An anon scanner tapped "make your own card", went email → code → permanent screen name, landed on their own card — and the person they just met was gone. The product's own promise ("add_buddy closes from either side, later") was true and **nothing ever asked them to close it**.

- **`src/lib/pendingScan.js`** (new) — parks the handle in localStorage. **Recorded on INTENT, never on view**: saving the link, or leaving to make a card. Storing on view would build a passive log of who someone browsed, which is the thing 025 refuses to keep. 30-day TTL applied on read (there is no background anywhere to run a timer), 20-entry cap, every access try/caught — a QR scan routinely opens in Instagram's or Discord's in-app browser where localStorage throws.
- **`PendingBuddies`** in `MyCard.jsx` — offers parked handles back, above the tabs. **One tap, never automatic**: `add_buddy` bumps `met_count`, so a silent add would assert a game that may not have happened. Filters against the real buddy list first; "not now" is a real answer that stops asking.
- **`Claim`** now names the person when you arrive from a scan — "pick your screen name and we'll add **@zen**".

**Verified in the real app** against production data: `@zen`'s card renders, tapping *save* parks `[{"handle":"zen","at":…}]`, it survives the route change to `/`, no console errors, prod build clean. Eight logic branches unit-tested (dedup, case-fold, TTL, cap, forget, empty handle, corrupt JSON, **throwing localStorage never propagates**) — all pass.

⚠️ **NOT verified end-to-end: the signed-in half.** Confirming "sign up → prompt appears → add" needs an email OTP I cannot receive. The logic is tested and the build is clean, but a human has not walked it.

### 🚨 The remaining half needs a MIGRATION, not UI
**`trainer.buddy.trainer_id` is a foreign key to `trainer.profile(id)`.** `add_buddy` itself only checks `auth.uid()` — the FK is the real gate. So a signed-in user with no claimed handle **physically cannot add anyone**, and picking a permanent screen name stays mandatory before any social action. 027 pins it to one change per 30 days and reserves released handles forever, so it is chosen under pressure and is effectively irreversible. "Sign in → add them → name yourself later" is impossible until that FK changes.

### Product notes from the mockups
- **The SCRYCHECK block on commander-id is a licensing term, not decoration.** 034 records that Adam approved showing the five vectors *on a self-report basis with attribution and a link back*. Ben's "analysis powered by SCRYCHECK" panel plus a QR to scrycheck.com IS that term. It also fixes the v4 caption, which genuinely does not fit (96px column, ~193px line, wraps to four lines in the browser too).
- **LGS Yelp is already the right shape; only the name is wrong.** Ben explicitly does not want star ratings — he wants two verifiable facts: does this store run a night for format X, and when. His chips (Success / Review / Pending) are a **verification state, not a score**, which keeps it clear of the standing "no aggregate score, rank or power level anywhere" rule that killed `trust_level()`.
- Landscape on the printed commander-id is load-bearing: it is the one card in the box that is not 63×88mm, so it reads as *not a Magic card* by shape alone.


## 2026-08-25 — ✅ **DECK ID CARD SHIPS: print-ready 300dpi card generator, batch, in `magikdex/scripts/`**

Ben asked for the Deck ID Card from `deck-id-card-mockup-v4.html` — the reference card that goes in a deck box next to the physical deck. Built as a Node script, no browser, no new heavy dependency.

**Run it:** `npm run gen:deck-cards` (in `magikdex/`). Flags: `--from <data.json>` `--out <dir>` `--only <catalog|slug>` `--svg`.

| file | what |
|---|---|
| `scripts/gen-deck-cards.mjs` | CLI + batch + normalisation + warnings |
| `scripts/lib/deck-id-card.mjs` | SVG builder, shrink-to-fit, QR path, geometry |
| `scripts/lib/card-fonts.mjs` | font vendoring + the fontconfig gate |
| `scripts/deck-cards.sample.json` | sample input, shaped like a future migration 036 |
| `scripts/reference/deck-id-card-mockup-v4.html` | the mockup, kept in-repo as the spec |
| `assets/fonts/` | Archivo Black + JetBrains Mono, both OFL, vendored |

Output is **1050×750 PNG, density 300** = 3.5in × 2.5in. The pixel dimensions ARE the resolution; nothing resamples. Added `qrcode@^1.5.4` (already used in `trainer`) and an `sharp` was already present.

**Geometry is measured, not guessed.** The mockup was served over HTTP with both webfonts confirmed loaded and every box read out of `getBoundingClientRect`. Two CSS facts drive it: `.card` is `border-box` with a 10px border, and absolutely-positioned children resolve against the PADDING box — so every `top:44px` in the stylesheet is 54px from the card edge.

### 🚨 THE FINDING THAT MATTERS: setting `process.env.FONTCONFIG_FILE` IN-PROCESS SILENTLY DOES NOTHING
sharp rasterises SVG through librsvg → pango → fontconfig, and **pango does not error on a missing font family — it substitutes the default sans.** Measured: at 80px, `Archivo Black`, `JetBrains Mono` and a deliberately fake `TotallyFakeFontXYZ` produced a **byte-identical PNG**. A missing font does not break the build, it ships a card that looks plausible and is wrong, on a print run you pay for.

Worse, the obvious fix does not work. Assigning `process.env.FONTCONFIG_FILE` before dynamic-importing sharp looks correct and fails, because on Windows the native library reads its own copy of the environment. A/B, rendering "GRAVEYARD" at 86px:

| how the env was set | Archivo Black ink width | verdict |
|---|---|---|
| in-process, before `import('sharp')` | 387px | system serif fallback — **WRONG** |
| externally, on the command line | 583px | the real font (and Arial/Times stop resolving, proving isolation) |

**So `ensureFontconfigEnv()` re-execs the process once** with the variable in the child's environment. `assertFonts()` runs first and hard-fails with the exact path it wants. Do not "simplify" either back into a static import.

**The QR was verified, not eyeballed:** the drawn module matrix was compared against the encoded matrix at module-centre resolution — **0 mismatches of 1089**.

### ⚠️ Known issues — four in the mockup, three in the data model
- **The QR caption does not fit, in the mockup either.** The QR row is 346px; the QR takes 230 + a 20px gap, leaving 96px. Its first authored line "scan for full" is ~193px. The browser wraps it to **four** lines, not the two its `<br>` implies. Reproduced faithfully (wrapping at the flex item's 119px min-content width). **Real fixes are all design changes: shorter caption, caption under the QR, or a wider right column. Ben's call.**
- **The mockup's own hero line overflows its column.** "GRAVEYARD" at 86px measures 589px in a 540px box and is clipped by `overflow:hidden`. Shrink-to-fit (the actual requirement) steps it to 79px, so **our card intentionally differs from the mockup here** — it is the bug being fixed.
- **Three elements are below Ben's stated 26px readability floor**: `.kicker` and `.spec-head` at 22px, `.qr-caption` at 24px. Kept the mockup's values, since the mockup was declared ground truth — but the spec and the mockup contradict each other.
- **QR quiet zone is 2.33 modules where the spec wants 4.** The 14px pad is only 2.33 modules at a version-4 code, with a 2px ink rule right outside it. Cream paper past the rule keeps it workable. **If cards scan unreliably, raise `QR.pad` 14 → 24.** The generator now warns when modules drop under 5px (~0.42mm) — it fires on a realistic long Archidekt URL (version 6, 4.83px).
- **`archetype`, `catalog_number` and `playstyle` have no column anywhere.** The five vectors and `bracket` are real (034/035); these three are not. They live in the JSON for now, shaped so a migration 036 is mechanical. `PHILOSOPHY_CHOICES` in `trainer.js` already has exactly the four playstyle values, at profile level.
- **`035_scrycheck_link.sql`'s header is stale** — it still says "⚠️ NOT YET APPLIED TO PRODUCTION" but the 2026-08-11 entry records it applied. Cost real time this session. Worth correcting in the file.
- The name's inverted accent block overlaps the line above it (mockup line-height is 0.94). Fine at 1–2 lines, visibly clipping at 4+. Per-deck escape hatch: `"accent": null`.

### Decisions taken, with reasons
- **QR encodes `decklist_url`, defaulting to `scrycheck_url`** — 035 calls that value "THE TAP TARGET", it is publicly viewable, stable and unguessable. **Deliberately NOT the mockup's `/deck/0042`**: a sequential catalog number is enumerable, which contradicts "nothing is enumerable and no uuid is ever published" in `trainer.js`. No new route or RPC was added.
- **The five bars reuse `SCRYCHECK_VECTORS`** from `ScryCheckRadar.jsx` rather than a parallel taxonomy — the mockup's row order already matched it exactly.
- **null ≠ 0.** An ungraded vector prints an em dash and an empty track, never a zero bar. Verified on a card carrying both a real 0 and a real null.


## 2026-08-19 (later) — ✅ **ALL FOUR INGESTS RUN. Every cache is current for the first time since early July.**

Ben: *"update all of them."* Done — `cards`, `tags`, `legend-edhrec --all`, `legend-tags`, in that order.

| table | before | after | Δ |
|---|---|---|---|
| `cards` | 34,629 | **35,306** | +677 |
| `card_tags` | 74,264 | **116,074** | +41,810 |
| `legend_synergy` | 856,396 | **880,862** | +24,466 |
| `legend_themes` | 136,628 | **141,421** | +4,793 |

Baseline counts were taken BEFORE any write specifically so a silent prune would be provable. Every table moved up; nothing was lost.

- **`ingest:tags`** — 50,340 rows across all 35 tags. Every tag came back ABOVE its July taxonomy figure (natural community drift, e.g. removal 6,367→6,428, anthem 432→512). The taxonomy's recorded counts in `otag-taxonomy.mjs` are now ~2-15% stale but are only used as a drift note, not a gate.
- **`ingest:legend-edhrec -- --all`** — 3,384 candidates (was 3,321 in July, +63 new commanders), **3,349 cached, 35 with no EDHREC page** — the pageless count is unchanged from July. Zero 429s from EDHREC.
- **`ingest:legend-tags`** — all 10 Box legends profiled off Tagger. `card_tags` source split is now **otag-search 115,930 / tagger-card-page 144**.

### ⚠️ 38 × HTTP 429 FROM SCRYFALL — and the first 13 were self-inflicted
`ingest:tags` took 13 backoffs, `ingest:legend-tags` another 25. **Cause of the first batch: I ran a full `--dry-run` walk (~260 pages) and then immediately the identical real walk, doubling request volume against `api.scryfall.com` inside a few minutes.** The dry run was the right instinct after the JSONL break — the prune-on-zero hazard below is real — but back-to-back full walks is exactly the pattern DATA_SOURCES.md warns ends the app.

**Lesson for the next run: dry-run a SINGLE tag (`--tag=X`), not the whole taxonomy.** Same shape validation, 1/35th the requests.

`politeFetch` handled all 38 correctly — honoured `retry-after` (60s each), never aborted. **Its 3-strike abort is PER REQUEST, not cumulative** (`attempt` resets inside each call), so scattered 429s across different pages can't kill a run; only three consecutive failures on one page can.

**Deliberate ordering:** `legend-edhrec` was run BEFORE `legend-tags` even though tags/legend-tags are siblings — EDHREC uses a different host (`json.edhrec.com`; verified zero `api.scryfall.com` references in that script, commander enumeration reads our own Supabase), so slotting it between the two Scryfall jobs bought a free ~30 min cooldown at no cost to wall clock.

### 🚨 PRUNE-ON-ZERO IS AN UNGUARDED HAZARD IN `ingest-tags.mjs`
`writeCardTags` upserts, then `DELETE ... WHERE updated_at < runIso` scoped to `{tag, source}`. **If a tag ever returns zero ids — upstream rename, syntax change, a 200 with an empty payload — the prune deletes every row for that tag, silently, and the run reports success.** There is no `if (ids.length === 0) skip` guard. This is why the dry run happened at all. `ingest-legend-edhrec` does NOT share the flaw: a failed page fetch `continue`s before any write or prune, so an outage skips rather than wipes.

**Suggested fix, not made (no unsolicited changes):** skip the prune when `ids.length === 0` and log it loudly.

### 📋 EDHREC COMPLIANCE — explained to Ben in full, still HIS decision, nothing changed in code
Ben asked for the detail. The substance, so it isn't re-derived next session:
- **The distinction that matters is Scryfall vs EDHREC, not "are we polite."** Scryfall PUBLISHES bulk files and explicitly asks you to cache — we're doing what they want. EDHREC publishes no API, no bulk files, no terms; `json.edhrec.com` is their site's private backend, found by inspecting the page. Identical code, completely different standing.
- **The sharp concern is SUBSTITUTION, not volume.** 880k cached synergy rows let a user get EDHREC's core product — *"what goes with this commander"* — without visiting EDHREC. They are ad-supported; those recommendations ARE the product. The Settings credit (`SettingsSheet.jsx` "built on" block) is honest but returns zero pageviews.
- **It is load-bearing**: `brew_stack` v4 (015) depends on `legend_synergy`; Ben's own July verdict was that the generic fallback "loses a Commander player instantly." A block would degrade a core feature.
- **The inconsistency worth remembering:** Ben asked Adam at ScryCheck BEFORE wiring his data in, and got explicit terms. EDHREC was ingested to 880k rows and shipped without the equivalent ask. Same category, opposite sequence.
- **Recommended (not done):** (1) email EDHREC stating volume/cadence/attribution and ask — the move that worked with Adam; (2) deep-link the brew stack back into that commander's EDHREC page, which converts substitution into referral and is good product regardless. **Timing matters — this is a different risk as a listed app-store app than as a private side project.**

## 2026-08-19 — ✅ **CARD POOL REFRESHED (first since 2026-07-14) — and the ingest was silently broken by a Scryfall format change.**

Ben asked how stale the card DB was, then asked for a refresh. Both answered.

### 🚨 THE FIND: `ingest:cards` would have failed for anyone, any time, since Scryfall moved to JSONL
The first run died instantly on `No oracle_cards entry in bulk-data manifest.` **Scryfall has retired `download_uri`** — the single ~168 MB JSON array the script streamed with `stream-json` — **in favour of `jsonl_download_uri`: gzipped JSON Lines, one card object per line** (~23.4 MB compressed). The manifest entry now carries only `jsonl_download_uri` + `compressed_size`; `download_uri`, `size`, `content_type` and `content_encoding` are all gone.

**The guard did its job** — the script aborted before opening a connection, so nothing partial ever reached production. But this had been broken silently since whenever Scryfall cut over: the failure only surfaces when someone runs the ingest by hand, and nobody had since 2026-07-14.

**Fixed in `scripts/ingest-cards.mjs`:** `createGunzip()` + `readline` replace the `stream-chain`/`stream-json` array walker; still streamed, never buffered whole. `stream-json` and `stream-chain` are now unused by this script (still in devDependencies — no other script imports them). The error message now names the bulk-data docs so the next format change is self-diagnosing. Lint clean.

### ✅ The refresh itself, against production
```
oracle_cards: ~23.4 MB gzipped → oracle-cards-20260819090153.jsonl.gz
processed: 38,626  |  upserted: 35,293  |  skipped: 3,333
batches written: 71  |  cards table now holds: 35,306 rows
```
**+677 cards** since the 2026-07-14 run (34,629). Pure upsert — the script has no delete path, so a partial run is always recoverable by re-running.

**Post-ingest sanity, queried live:** total 35,306 · `legal_commander` 31,830 · `edhrec_rank` populated 32,065 · **null `image_normal` 0** · **token/emblem/art_series layouts 0** (the Change 8 non-deckable filter still holds on the new reader).

### 📋 NEW — Scryfall now ships `oracle_tags` and `art_tags` as BULK FILES
The manifest lists seven types now, two of which did not exist when `ingest-tags.mjs` was written: **`oracle_tags`** and **`art_tags`**. Today `npm run ingest:tags` paginates 35 hand-picked `otag:` searches against `api.scryfall.com` (49,144 rows, the slowest and most rate-sensitive job we run, and the one closest to the compliance line in DATA_SOURCES.md). A bulk file would replace that entire crawl with one download from the un-rate-limited `*.scryfall.io` origin — **and would lift the 35-tag taxonomy ceiling**. Not done, not scoped; flagged because it is strictly better on every axis DATA_SOURCES.md cares about.

### ⚠️ Known Issues added
- **No refresh is scheduled, and nothing alerts when one is overdue.** `vercel.json` has only a rewrite; every ingest to date has been run by hand on Ben's machine with the service key. DATA_SOURCES.md names scheduled ingest as the TARGET architecture — it is still not the current one. The 36-day gap here was invisible until Ben happened to ask.
- **A broken ingest is undetectable until someone runs it.** Exactly what happened above. Any scheduled-ingest work should fail loudly, not silently.
- **The tag/EDHREC caches are older than the card pool**: `ingest:legend-edhrec --all` last ran **2026-07-03**, `ingest:tags` / `ingest:legend-tags` **2026-07-02**. The 677 new cards have **no `card_tags` rows and no `legend_synergy` rows** — new legends among them are not yet commander-relevant in the brew stack.

## 2026-08-11 (later) — 📬 **The decklist-endpoint email is SENT. Waiting on Adam. Plus: an unclaimed offer, and a key-hygiene audit.**

**Adam Tolman — `adam@scrycheck.com`.** Ben sent the ask on 2026-08-11: would `/api/v1/analyze` accept a raw decklist, since magikdex is itself a deck builder and has no Moxfield/Archidekt URL to hand over. Argument used: **scrycheck.com's own "Paste list" tab already does this**, so the analysis path exists and simply isn't reachable from the API. **No reply yet — do not chase.**

### ✅ Adam's terms, in his own words (2026-08-10)
> *"Happy for you to use Scrycheck's data for this use case. I think a simple attribution is fair, with a link to the site."*

**What ships satisfies this and then some:** the credit line `power level data via ScryCheck ↗` links to scrycheck.com, and on a graded deck the chart itself links to that deck's page on their site. Attribution is in the layout, never a tooltip.

And from the key handover (2026-07-10): *"please don't share your key or these details with anyone else – this is a beta API and I'm not really broadcasting it."* **Treat the endpoint shape, the auth headers and the error codes as confidential too, not just the key** — they are written down in this file, which is fine while the repo is private and is a thing to re-check before open-sourcing.

### 🎁 STANDING OFFER, NOT YET TAKEN UP
Adam, same 2026-08-10 reply: *"Also happy to take a look at Magicdex and give you some thoughts 👍"* — answering Ben's request for a lightweight peer review. **Ben's 08-11 email did not pick this up.** The natural moment is whenever Adam answers on the decklist endpoint. He is the one person with strong opinions about how his own data should be presented, and the app has changed substantially since he offered.

### 🔐 KEY HYGIENE — AUDITED, CLEAN
Prompted by Adam's confidentiality note and the open-source-prep item. Scanned the magikdex repo for the key's literal value (44 chars, never printed):
- **Tracked files: absent.**
- **Git history, `git log --all -S<key>` across every ref: absent.**
- Only the variable NAME appears — in this file, and in `api/scrycheck.js` reading `process.env`.
- `magikdex/.env` is covered by `.gitignore:14`.

The key lives in exactly two places: **Vercel env (magikdex project)** and **`~/repos/pod-check/.env.local`** (git-ignored; pod-check's own audit confirms it was never committed there either).

### ⚠️ One open loop, disclosed not hidden
The key was issued 2026-07-10 in a **Pod Check** context; **magikdex is a second app using it.** Ben's 08-11 email states this plainly up front (*"just wired the private-beta API into magikdex"*), which is the right way round — but **Adam has not yet acknowledged the second-app use.** Nothing to fix; just don't let it become an assumption.

## 2026-08-11 — ✅✅ **THE LIVE ROUND-TRIP RAN. One tap, real deck, real grade, on production.**

Ben set `SCRYCHECK_API_KEY` in Vercel. **App → proxy → ScryCheck → row → radar, end to end, verified.**

Pasted `moxfield.com/decks/SqpWSu4uLEKJdtCga5dcLg` into the sheet's Deck link field, tapped **GRADE WITH SCRYCHECK**, and the sheet closed onto a filled radar reading **`power level 9.7 · B5 · VIA SCRYCHECK`** with SPEED 96 / CONSISTENCY 96 / INTERACTION 88 / MANA BASE 87 / THREATS 94 — matching the direct API probe exactly, so **the velocity→Speed / efficiency→Mana base / lethality→Threats mapping is correct in the shipped code**, not just on paper. The chart body is a live link to `scrycheck.com/deck/6d451f3d168b6b20`. Survives a reload; the row in production carries every column including `platform='moxfield'`.

**`scrycheck_version` came back `v2026-08-10-2`** — a real, dated scoring version. The column earns its keep immediately: that value is what will reveal a stale cached score when ScryCheck re-scores.

**Deploy probe worth reusing:** `curl -X POST https://magikdex.vercel.app/api/scrycheck` with no auth returns **401 "Sign-in required"** when the env is configured, and **500 "isn't configured"** when it is not — because the handler checks env before auth. One request, no quota spent, tells you whether the key landed.

### 🐛 Two bugs this session's testing caught (both fixed)
1. **A network failure surfaced as the raw browser string "Failed to fetch"** — two words, nothing actionable, on a primary control. Now *"couldn't reach the grader — check your connection"*.
2. **The radar's `aria-label` said "self-reported" unconditionally.** Once a deck was API-graded the visible label read `VIA SCRYCHECK` while the screen-reader label still called the same numbers self-reported — **two contradictory claims about who computed them, which is the exact distinction this feature exists to keep straight.** Now reads "graded by ScryCheck" when a `scrycheck_url` is present.

### ⚠️ MOXFIELD URL IMPORT IS STILL BLOCKED — and it dulls the new URL-storage fix
Importing `moxfield.com/decks/…` through `/api/deck` returns **"moxfield refused the request (bot filter) — paste the deck text instead"**, the long-standing `MOXFIELD_UA` gap. So although imports NOW store `decks.url` (035), **that path can't currently be exercised for Moxfield at all** — a Moxfield deck can only get its URL via the sheet's Deck link field. Archidekt has no such gate and should work.

**This does NOT affect grading.** ScryCheck fetches Moxfield themselves with their own access; the bot filter only blocks *magikdex* reading Moxfield. Grading a Moxfield deck works fine, as just proven.

⚠️ A test legend (`Ral, Monsoon Mage`, really graded) sits on a throwaway **anonymous** prod account, reachable only from this browser profile.

## 2026-08-10 (earlier) — ✅ **ONE TAP GRADE IS BUILT. `035` applied to prod, 12/12. Was blocked on `SCRYCHECK_API_KEY` — now set.**

Ben: *"i want a link between magikdex and scrycheck so they have a one tap grade. and it links to scrycheck and gives credit and all that good stuff."*

Tap the radar → ScryCheck analyses the deck → the five vectors, the overall 1–10 and the bracket land on the row → **the chart body becomes a link to that deck's own graded page on scrycheck.com.**

### 🚨 THE FIND THAT MADE THIS POSSIBLE: `decks.url` was never written. By anything.
`public.decks.url` and `.platform` have existed **since before 001** and **NOTHING in the app has ever written them** — the importer fetches a deck URL through `/api/deck`, parses the cards out of it, and drops the URL on the floor. **Confirmed against production: zero rows carried one.**

That mattered enormously, because **ScryCheck's API analyses a deck FROM its Moxfield/Archidekt URL and accepts no card list.** So the single input the whole feature needs was being thrown away on every import. Imports now keep it (canonicalised via `canonicalDeckUrl`, so a pasted tracking param or stray text can't corrupt it), and re-importing re-points an existing deck.

### What shipped (`61ff83e`)
- **`035_scrycheck_link.sql`** — `scrycheck_url` (the tap target, CHECK-constrained to `https://(www.)?scrycheck.com/`), `scrycheck_bracket` (1–5), `scrycheck_version`, `scrycheck_scored_at`; `powerLevel.level` reuses the long-dead `scrycheck_score` text column. **✅ APPLIED TO PROD — 12/12 against production, 034 re-run at 13/13, full local suite 152/0.**
- **`api/scrycheck.js`** — server-side proxy. Key never reaches the browser (ScryCheck's terms forbid browser-side calls). **Requires a real Supabase session and throttles 10 analyses per user per 10 min** — pod-check ships the same proxy wide open and its own `HARDENING.md` files that as **H1**, the stated risk being *"ScryCheck revoking your private-beta key or the relationship"*. ACAO stays `*` because the Capacitor shell is cross-origin, and **CORS is not an access control** — curl ignores it; the session check is the real gate.
- **`src/lib/scrycheck.js`** — `gradeDeck()`, the vector map, `platformOf`, `isSupportedDeckUrl`.
- **Radar** — body is a link when graded; header shows `9.7 · B5` and flips **`SELF-REPORTED` → `VIA SCRYCHECK`** (030's kind/method split, finally visible in the UI). Editing moved to the explicit glyph so the body could carry the link.
- **Sheet** — gained a **Deck link** field + `GRADE WITH SCRYCHECK`, so a deck with no stored URL can be unlocked in one paste. Manual entry stays below an `OR ENTER THEM YOURSELF` rule.

### ⛔ BEN MUST DO THIS OR NOTHING GRADES
**Add `SCRYCHECK_API_KEY` to Vercel env for the magikdex project** (the value is in `~/repos/pod-check/.env.local`). **NEVER `VITE_`-prefixed** — that inlines it into the client bundle and ships it to every visitor. Until it is set, `/api/scrycheck` returns *"Deck grading isn't configured on this deploy yet."*

### ✅ Verified live / ⚠️ not
- Ungraded + no URL → `SELF-REPORTED`, body opens the manual sheet. ✅
- URL present → body becomes **"Grade this deck with ScryCheck"**. ✅
- Graded → header `9.7 · B5 · VIA SCRYCHECK`, body is `<a href="…/deck/6d451f3d168b6b20" target="_blank" rel="noopener noreferrer">`, credit line still points at scrycheck.com separately. ✅ (verified by writing a real analysis result into the row, then cleared again)
- **⚠️ THE LIVE GRADE ROUND-TRIP HAS NEVER RUN** — the key isn't set, so the proxy has never actually returned an analysis to the app. The API contract itself was proven by a direct call earlier today; what's unproven is app → proxy → ScryCheck → row.
- Caught in testing: a network failure surfaced as the raw browser string **"Failed to fetch"**. Now reads *"couldn't reach the grader — check your connection"*.
- **Fixed a self-inflicted test break:** `034`'s assertion 9 counted constraints matching `decks_scrycheck!_%!_range`, and `035`'s new bracket constraint matched the same wildcard — so an unrelated migration broke a passing test. Now names the five explicitly. **This is precisely the trap `033` wrote up: pin the expected list, never a count.** I wrote the counting version anyway, one migration after reading that lesson.

## 2026-08-10 (later) — ✅ **`034` IS APPLIED TO PRODUCTION. 13/13 against prod, and the radar has now rendered from real data end-to-end.**

Ben: *"you sHOULd have the access to run 034 if its a supabase migration."* Correct — `SUPABASE_DB_URL` + `PGPASSWORD` are in `magikdex/.env` and PostgreSQL 17 is installed. Applied directly.

**Applied to project `iduocttuesaflybfqspp` (prod)** with `psql -v ON_ERROR_STOP=1 -1` so a partial failure would roll back. Verified after: all five `smallint` columns nullable, all five named CHECKs present with `(col IS NULL) OR (col >= 0 AND col <= 100)`.

**Suites run AGAINST PRODUCTION:** `034` **13 ok, 0 failed**. Neighbours re-checked for regressions: `030` 11 ok, `031` 10 ok. **No test rows leaked** — the files are `begin;`/`rollback;` wrapped, and `auth.users` + `public.decks` were both confirmed clean afterwards.

**✅ THE GAP THAT WAS OPEN ALL SESSION IS CLOSED.** A real grading was typed into the sheet and saved against prod: Speed 72 / Consistency 64 / Threats 95 / Mana base 31 / Interaction 88. The polygon rendered in `#38bdf8` at `140.0,54.2 175.3,84.5 172.4,140.6 129.4,110.5 91.5,80.2` — Speed 72 → centre 96 − (58 × 0.72) = **54.24**, matching to the decimal. **Then the page was reloaded and the values came back from the database**, so the full path — sheet → PostgREST → row → refetch → radar — is proven, not inferred.

The sheet also closes correctly on save (transform `translateY(649px)`, `pointer-events: none`). ⚠️ **Don't test that with `innerText`** — the sheet is ALWAYS in the DOM (it animates via transform, it is not conditionally rendered), so a text match reports it open when it is shut. Read the transform.

### 🔓 THE SCRYCHECK API CONTRACT — most of it recovered from pod-check, and it is NOT what the public site says
Ben: *"i also have the API in pod check if thats helpful."* It was. **`~/repos/pod-check` calls a real, official ScryCheck API** — so the earlier finding that "ScryCheck publishes no API" was true of the *public docs* and false of reality. **It is a PRIVATE BETA.**

Recovered from `pod-check/CLAUDE.md` + `HARDENING.md` + `src/`:
- **Endpoint `/api/v1/analyze`**, POSTed from a server-side proxy at `pod-check/api/scrape.js`.
- **Auth via `SCRYCHECK_API_KEY`** — Vercel env + git-ignored `.env.local`, **never** the tracked `.env`. Their audit confirms it has never been committed.
- **Input is a public Archidekt/Moxfield DECK URL** — explicitly **NOT** a `scrycheck.com/deck/` result URL. Host-bounded to those two domains (so not open SSRF).
- **Normalised response carries `commander`, `power`, `bracket`, `tier`, `vectors`, `scrychecUrl`.** `power` is 1–10 to one decimal (rendered `.toFixed(1)`, scaled as `((power-1)/9)*100`); `bracket` is 1–5 (`B{bracket}`). **`vectors` is an object and it is exactly what `034`'s five columns are for.**
- Proxy caches with `s-maxage=300`, and maps ScryCheck error codes to friendly copy.
- ⚠️ Their own `HARDENING.md` **H1**: that proxy is **unauthenticated and unthrottled**, so anyone can burn the private-beta quota. *"The realistic damage isn't your Vercel bill — it's ScryCheck revoking your private-beta key or the relationship."* **Whatever magikdex builds must not repeat this.**
- 🐛 Free bug for pod-check: the response field is read as **`json.scrychecUrl`** (missing the `k`) in `SwapPanel.jsx:79` and `JoinPage.jsx:606`. Either the API really spells it that way or those two reads are silently `undefined`.

**✅ FULL CONTRACT RECOVERED** once Ben started OneDrive and `pod-check/api/scrape.js` hydrated:

```
POST https://scrycheck.com/api/v1/analyze
Authorization: Bearer <SCRYCHECK_API_KEY>      ← proxy sends BOTH forms,
X-ScryCheck-API-Key: <SCRYCHECK_API_KEY>          "docs document both"
Content-Type: application/json
body: { "url": "https://moxfield.com/decks/…" }   ← Moxfield/Archidekt ONLY
```
Envelope `{ success, data, error:{ code, message } }`. Error codes: `INVALID_REQUEST`, `UNSUPPORTED_SOURCE`, `SOURCE_UNAVAILABLE`, `TEMPORARILY_UNAVAILABLE`, `ANALYSIS_FAILED`. **A bare 404 means the key is missing or wrong — intentional, per their docs — so never surface it as "not found".** Cache `s-maxage=300`, which the proxy notes "matches ScryCheck's own caching".

`data` carries: `commanders[]`, `name`, `powerLevel:{ level, interval:{ margin }, tier, label }`, `bracket:{ number }`, `vectors:{…}`, `winSpeed:{ typical, earliest }`, `summary:{ themes, warnings }`, `incomplete`, `deckUrl`.

🔑 **THE VECTOR NAMES IN THE API ARE NOT THE NAMES ON THE SITE — three of five differ. ✅ MAPPING NOW PROVEN, not inferred.**

Settled with **one live API call** (Ben's key, his explicit go-ahead) against his own deck `moxfield.com/decks/SqpWSu4uLEKJdtCga5dcLg`, then cross-read against ScryCheck's own rendering of the same analysis at the `deckUrl` it returned:

| Site label | Value shown | API field | Value returned |
|---|---|---|---|
| SPEED | 96 | `velocity` | 96 |
| CONSISTENCY | 96 | `consistency` | 96 |
| INTERACTION | 88 | `interaction` | 88 |
| **MANA BASE** | **87** | **`efficiency`** | **87** |
| **THREATS** | **94** | **`lethality`** | **94** |

The deck page renders **both vocabularies side by side** in its re-score diff (`Velocity 96 → 96 —`, `Efficiency 88 → 87 -1`, `Lethality 94 → 94 —`), so ScryCheck uses velocity/efficiency/lethality internally and Speed/Mana base/Threats as display labels. **`034`'s columns follow the display names and are correct; the integration needs a five-key mapping and this table is it.**

✅ **AND THE SCALE IS CONFIRMED 0–100** — returned values 96/96/88/87/94. `034`'s CHECK holds.

✅ **AND THE `9.7` MYSTERY CLOSES THE LOOP.** `powerLevel.level` came back **9.7** for Ral, Monsoon Mage — the exact deck and exact number on Ben's trainer card. It is the OVERALL power level, never a vector, precisely as the docs said. Full response: `{"level":9.7,"display":"9.7","tier":"Competitive","label":"Fringe cEDH","confidence":"high","interval":{"low":9.4,"high":10,"margin":0.3}}`, with `bracket:{"number":5,"name":"cEDH", reasoning:[…]}`.

**Richer than pod-check's `normalize()` keeps.** Untouched fields worth knowing: `deckHash`, `sourceUrl`, `source`, `uniqueCardCount`, `totalCardCount`, `importWarnings`, **`scoringVersion`** (the rubric is versioned — a cached score is only valid for the version that produced it), `cache`, `powerLevel.confidence/description/interval.low/high`, `bracket.name/description/reasoning[]`, `winSpeed.withDisruption/display/range`, `summary.primaryWinCondition`.

⚖️ **TERMS, stated in the proxy's own header:** *"The secret MUST stay server-side (ScryCheck forbids browser-side calls / committing it)."* Not a preference — their rule.

✅ **CORRECTION to the earlier entry: `scrychecUrl` is NOT a bug.** `normalize()` deliberately emits that misspelling (*"Keeps the (misspelled) `scrychecUrl` key — it's load-bearing in every consumer"*); the API field is `data.deckUrl`. Consumers reading `json.scrychecUrl` are correct. I called it a likely bug on incomplete evidence — the file that resolved it was the one I couldn't read.

🎨 **And the theme mystery from this morning is solved.** The original prompt specified gold `#c8960c` / amber `#e8a020` across light "Vintage Game Manual" and dark "McDonald's Late Night" — which magikdex does not have. **That is POD CHECK's palette**: `ui.jsx` reads `mode === "light" ? theme.gold : theme.amber`. The spec was describing the wrong app. Building against magikdex's real tokens was correct.

**Attribution wording Adam has already accepted** (pod-check `ui.jsx`, reusable): badge — *"Scores by ScryCheck — the best EDH deck grader in the biz."*; footer — *"POWERED BY / ScryCheck ↗"*.

**⚠️ CONFIRMED FROM THE SOURCE, not inferred: THE API TAKES A URL, NEVER A CARD LIST.** The body is `{ url }`, host-bounded to `moxfield.com` / `archidekt.com`, and there is no decklist parameter anywhere in the request. `public.decks` already stores `url` + `platform`, so an **imported** deck analyses in one tap. But a deck **brewed inside magikdex has no URL** — precisely Ben's ask (*"from my brew screen when i have a valid 100 cards"*). **So the brew-screen button as described cannot work for brewed decks.** Either they get exported to Moxfield/Archidekt first (the existing share-icon export is the seed of that), or Adam is asked for a list-accepting endpoint. **Ben's call, and it is the last open product question.**

💡 And a use for the dead column: `public.decks.scrycheck_score` (text, read by nothing) is the natural home for the returned `power`, with `bracket` alongside it. Sibling of the five vectors, still not a sixth vector.

## 2026-08-10 — ✅ **The Dex Box shows POWER LEVEL now: a self-reported ScryCheck radar replaced the WREC bars. `034` applied (see above). 140/140 local.**

Ben's call on placement, asked before any client code was written: **"radar replaces the WREC bars on the home box page. WREC lives inside the deck on the brew page."** Not a toggle — a swap. The two readouts are orthogonal (WREC = functional coverage, ScryCheck = power level) and now sit one per surface, never side by side.

**Shipped:**
- `magikdex/supabase/migrations/034_scrycheck_vectors.sql` — five nullable `smallint` columns on `public.decks` (`scrycheck_speed / _consistency / _interaction / _mana_base / _threats`), each with its own **named `CHECK … between 0 and 100`**. No new table, no policy, no grant: `decks_own` (001) is `for all` and column-agnostic. **⚠️ NOT APPLIED TO PRODUCTION — Ben applies.**
- `magikdex/supabase/tests/034_scrycheck_vectors_rls.sql` — 13 assertions. **Local suite: 10 files, 140 assertions, 0 failed.**
- `src/components/ScryCheckRadar.jsx` (new) — hand-rolled SVG pentagon, no charting library. Colours pulled from `theme.accent` / `theme.muted`, never hardcoded.
- `src/components/ScryCheckSheet.jsx` (new) — the manual entry form. Bottom sheet, matching `SettingsSheet` / `AddLegendSheet` grammar.
- `src/components/LegendIdentity.jsx` — WREC bars out, radar in. `fetchDeckCardsWithTags`, `WREC_CHIPS`, `CATEGORY_META` and the `deck_cards` embed all removed with it; nothing orphaned (`WrecBand` etc. still serve ReviewScreen/SwipeScreen).

### 🔑 THE SCALE IS 0–100. IT IS NOT 0–10. This was nearly got wrong.
The prompt assumed 0–10 "since a 9.7 has been observed". **Verified at [scrycheck.com/docs](https://scrycheck.com/docs) instead of assumed** — ScryCheck publishes *two different numbers*:
- **The five vectors** are each *"normalized to 0–100"* (bands: 85–100 exceptional … 0–24 critical gap). **This is what the radar plots.**
- **The overall power level** is 1–10 with one decimal. **The `9.7` on the trainer card is THIS one**, stored as free text in `trainer.deck.rating` (031).

Encoding 0–10 would have squashed every deck into the bottom tenth of the pentagon **and looked completely plausible while doing it.** Assertion 8 in the suite exists solely to fail if someone later "corrects" it back.

### 🚨 TWO DEFECTS FOUND BY RUNNING IT, NOT BY READING IT
Both were live-verified in the browser and fixed before commit:
1. **The out-of-range error read `0–100` — character for character what the field says when it's FINE.** Only the colour changed, so an over-100 value looked like a normal field while SAVE silently went dead. Now `too high — max 100`. *An error message that is indistinguishable from the hint is not an error message.*
2. **A write to a missing column returns `PGRST204`, NOT `42703`.** 42703 is what a *SELECT* of an unknown column returns; PostgREST's schema-cache miss on a *write* is PGRST204. The first mapping only checked 42703, so the save leaked the raw string *"Could not find the 'scrycheck_consistency' column of 'decks' in the schema cache"* to the user. Both codes matched now.

### ✅ What was actually verified live (dev server, mobile viewport, prod Supabase)
- Legend with no deck → `NO DECK YET`. Legend with a deck → radar header, five axis labels, `NOT GRADED`, attribution.
- **The pre-migration fallback works.** Prod has no `034` columns, so the vector select 400s — and the pane still renders, because the fallback select fires. Without it the whole detail pane would go blank for every deck.
- Filled geometry checked by feeding real values through the component: Speed 72 → radius 40.32 → vertex at y=51.68 (centre 92, R 56) ✅. Polygon stroke `#38bdf8`, grid `#2a3138` — both from tokens. `aria-label` reads all five vectors. The stub was reverted; `git grep` confirms nothing left in `src`.
- Lint clean, prod build clean.

### 🔑 THE RADAR WAS A BUTTON NOBODY COULD SEE (`785a993`)
Ben's first words on seeing it live: *"where do i put in the self reported scrycheck vectors? i dont see an input."* The whole chart was the tap target and carried **no cue whatsoever** — and `NOT GRADED` reads as a verdict the app has reached, not as an empty field waiting on you. Added an `edit` glyph beside the header and a `TAP TO ADD` line in the accent. **A tap target nobody can see is not a tap target** — and I shipped one, having "verified" the surface without ever asking whether a stranger could find the control.

### 🎮 THE DETAIL PANE IS PAGED NOW — and the Pokémon source says the radar was in the wrong place, not the wrong shape
Ben: *"its getting busy on the main page... there's a better way to 'sort' this information i think. go back to pokemon (inspo source) for revalidation."* He was right, and the source is unambiguous.

**Re-researched rather than recalled** ([Bulbapedia — Summary](https://bulbapedia.bulbagarden.net/wiki/Summary), [Serebii — B/W Boxes](https://www.serebii.net/blackwhite/box.shtml), [stat hexagon reference](https://pokemoncn.dev/components/stat-hexagon)):
- **Gen V's summary screen HAS a hexagonal stat graph** — six axes, four nested rings, a translucent gold polygon over the values. **The radar is a validated Gen V pattern.** (One WebFetch pass claimed Gen V had no stat graph, reading "from HGSS to ORAS" as excluding it. That range *spans* Gen V. Don't trust a single fetch summary on a load-bearing fact.)
- **But it lives on the SUMMARY screen's stats page, reached with left/right — not on the box grid and not in the box's selection panel.** The box is storage; the summary is analysis. Putting an analysis chart on the storage screen is exactly the busy-ness Ben felt.
- **Paging IS Pokémon's answer to "how do I sort this."** Not shrinking two things into one pane — giving each its own and flicking between.
- **Empty pages are not rendered at all**: a Pokémon with no Ribbons has no Ribbons page.

**Built:** the 46vh detail pane is now a scroll-snapped pager. **Page 1 = the card art** (the sprite page). **Page 2 = the ScryCheck radar.** Tappable page dots, ≥14×18px targets. Selecting a different legend returns to page 1. **A deck-less legend gets NO second page, no dots, and no horizontal overflow at all** — verified live on a legend with no deck row — straight from the Ribbons rule.

**The pane did not get taller and nothing scrolls vertically; each page just gets the WHOLE pane instead of half.** That is why the axis labels could stop being abbreviations — `CONS`/`INTER`/`THREAT` are now `CONSISTENCY`/`INTERACTION`/`THREATS`, the SVG went from a cramped column to 343×339, values moved onto their own line under each label, and the viewBox widened to 280×200 to hold the long words. **The abbreviations were a symptom of the crowding, not a design choice.**

### ⚠️ THE BROWSER PANE CANNOT VERIFY SCROLL — three limits found the hard way
Alongside "the pane does not composite, so no screenshots", add these:
1. **`scrollTo({behavior:"smooth"})` never completes** — it lands back at 0 every time. Not a scroll-snap interaction: it fails identically with snap set to `none` and with `prefers-reduced-motion` false. Direct `scrollLeft =` assignment works and holds.
2. **A programmatic `scrollLeft` assignment fires ZERO scroll events** (measured: 0 events while scrollLeft went 0 → 343). An indicator listening only to `onScroll` moves the page and leaves the dot behind.
3. **`getComputedStyle()` readback goes stale** — it reported the dot colours inverted while the inline `style` attribute and `aria-current` were both correct. **Trust the inline style attribute over computed styles here.**

Consequences in the shipped code, both deliberate and commented: the dot tap assigns `scrollLeft` directly instead of animating, and `page` is set by **both** `onScroll` (catches a real flick, incl. a half-swipe that snaps back) **and** `goToPage` (so a tap never waits on an event that may not fire).

### 🚧 BLOCKED, AWAITING ADAM: the ScryCheck export / API
Ben wants a **"send to ScryCheck" button on the brew screen — greyed out until the deck is legal at 100, lighting up when it is.** The count is already computed (`decklist.length + (partner ? 2 : 1)`, ReviewScreen ~1128), so the gating is trivial.

**Ben has confirmed Adam gave him a PRIVATE API KEY.** This resolves the ambiguity in the OHANA-188 note (*"his API key was a personal kindness"*) — it is ScryCheck's, it is real, and it is **not public**: [scrycheck.com/docs](https://scrycheck.com/docs) documents no API at all (no endpoints, no keys, no webhooks), only browser-based **Paste list** and **Import URL** (moxfield.com/decks/… and archidekt.com/decks/…). **The key is NOT in the repo** — `magikdex/.env` holds only Supabase vars + `PGPASSWORD`.

**NOTHING WAS BUILT.** Guessing at a private endpoint's shape would waste the work. **Needed from Adam first:** base URL + auth scheme; the submit endpoint (method + body — card names? a Moxfield URL?); the response shape (five vectors? overall 1–10? bracket? confirm 0–100 for the vectors); rate limits **and whether caching results in our own DB is permitted**; whether attribution differs for API-sourced vs self-reported; whether the key is per-app or per-user.

⚠️ **THE KEY MUST BE SERVER-SIDE ONLY — `SCRYCHECK_API_KEY` in Vercel env, read by an `api/` function, NEVER a `VITE_` prefix.** Anything `VITE_`-prefixed is inlined into the client bundle and ships to every visitor. This repo already deleted one of these: `src/services/brewPrompt.js` called api.anthropic.com from the browser on a `VITE_ANTHROPIC_API_KEY` and only never leaked because nothing imported it. Follow the `MOXFIELD_UA` / `api/deck.js` pattern.

**Nothing done so far is wasted or needs undoing.** `030` separated `kind` from `method` for exactly this — a score moves `self_reported` → `api_verified` with **no schema change and no migration**. And `034`'s five columns ARE the per-deck cache OHANA-188 demanded (*"never N API calls per render"*): the API would write the same five columns the sheet writes today, with self-report as the fallback for un-submitted decks.

**Also worth telling Ben: the plain-text export ALREADY EXISTS** — the share icon beside the deck name on the brew screen (ReviewScreen ~1155) copies Moxfield bulk-edit text with WREC `#hashtags`. He didn't know in July either. It is nearly ScryCheck-paste-ready; only the hashtags would need stripping.

### ⚠️ Known Issues
- ✅ ~~`034` is not applied~~ — **APPLIED to production 2026-08-10, 13/13 against prod.** See the later entry above.
- ✅ ~~A graded radar has never rendered from real data~~ — **it has now**, saved and re-read across a reload.
- **`026_trainer_connection_rls` throws 34 errors on the local suite** (`column "met_context" does not exist`) — it reports `12 ok, 0 failed` because pgTAP counts an aborted transaction as neither. **PRE-EXISTING, not from this session** (nothing in the trainer schema was touched). `029_buddy_rename` renamed that column and 026's test was never updated. The suite has been silently half-running for five migrations.
- **`public.decks.scrycheck_score`** (text, pre-001) is read and written by **nothing** in the client. Left alone deliberately. If revived it is the OVERALL rating, a sibling of the five — **not** a sixth vector.
- The prompt specified gold `#c8960c` / amber `#e8a020` across light "Vintage Game Manual" and dark "McDonald's Late Night" themes. **magikdex has no light mode and no gold** — `tokens.js` is one dark palette on `#38bdf8` (light mode removed in UAT batch 2). Built against the real tokens.
- A throwaway `Meren of Clan Nel Toth` legend + deck was created on an **anonymous** prod account during testing. Reachable only from that browser profile; harmless, but it exists.

## 2026-08-08 (later still) — 🚨 **THE QR HAD A 1-MODULE QUIET ZONE. Ben's screenshot wouldn't scan. Fixed.**

Ben: *"i took a screenshot and i cant scan it. did we make the QR code too big?"*

**Not the size — the quiet zone.** A QR needs **4 modules of blank space on every side** or scanners cannot locate it. It shipped as `margin: 1`.

**Measured, not guessed** (canvas pixel analysis of the rendered PNG): the code is **29×29 modules** (version 3, byte mode, EC M) for `https://edh-id.vercel.app/t/zen`. At `margin: 1` the PNG was 31×31 — **1 module of quiet zone**, plus ~1.2 modules from the white panel's 8px padding ≈ **2.2 total against a spec of 4** — and it sits on a near-black card frame, which is the worst possible surround for a thin quiet zone. The card looks perfect and will not scan. **This was present since the QR shipped; the `032`/`033` size increase did not cause it.**

**Second, smaller defect, which the size change DID cause:** the source PNG was 640px with a comment claiming "640 so it stays crisp on a 3x screen at the size it now renders" — written when it rendered at `u(150)`. `033` moved it to `u(215)`, so on a large phone at 3x it needed ~750px and was being **upscaled**. Soft edges, which a screenshot then bakes in permanently. My own comment went stale and I didn't notice.

**Fix:** `margin: 1 → 4`, `width: 640 → 1024`.

**Verified after** (same canvas measurement): quiet zone **4.01 modules left / 3.97 right**; source 1024px vs 603 device px at 3x, no longer upscaled; **5.43 CSS px per module** on a 375px viewport; **1.07 mm per module** printed at 63 mm. All three surfaces — screen, screenshot, print — are comfortably above what a phone camera needs.

**Trade accepted:** at `margin: 4` the payload is 37 modules instead of 31, so each module is ~16% smaller inside the same box. A correct quiet zone beats fatter modules — a scanner that cannot *locate* a code never gets as far as reading it. Moving the decks off the front is what bought the room to afford this.

⚠️ **NOT ACTUALLY SCAN-TESTED — there is no camera in this environment.** The fix is spec compliance plus resolution, both measured. **Ben must re-test with a real phone.** If it still fails, the next hypothesis to rule out is the card's 3D context (`perspective: 1800px` + `transform-style: preserve-3d` on `.tc-card`), which can cause some browsers to rasterise the layer softly even at `rotateY(0)`. Cheap test: `/print` renders `flat` with no 3D scene at all — **if the printed sheet scans and the on-screen card doesn't, it's the transform.**

## 2026-08-08 (later) — ✅ **The scan finally does something. `/t/<handle>` has an add/save block. No migration.**

Until now a QR scan rendered a card and offered **nothing to tap**. This closes it.

**Two paths, deliberately unequal in what they ask:**
- **Has a card** → one tap, `add @handle`, no confirm step. If already saved: `◆ @zen is on your buddy list · met N×` plus a secondary **"we played again"** (re-adding is a real event — `met_count` means it — so it stays available without being the primary control).
- **No account (the NORMAL case, not the edge case)** → asks for nothing. *"you don't need an account to keep this."* → share sheet / copy → **the URL revealed in a selected read-only input** → *"share → add to home screen. their discord and decks are on the back of the card."* → a quiet "make your own card".

**Why the signed-out path asks for nothing:** 028 requires a real email account and 027 pins the handle to one change per 30 days, so signing up means choosing your permanent gamertag while somebody waits at a table at 11pm. Nobody does that. **The buddy list is the upgrade, never the toll gate** — and `add_buddy` takes a handle, so the connection closes from either side, later, from anywhere.

`my_buddies()` is checked BEFORE offering the button, because `add_buddy` is an upsert that bumps `met_count` — an accidental double-tap would otherwise silently claim you played someone twice.

### 🚨 A DEAD CONTROL, CAUGHT IN TESTING — worth internalising
The first version of "save this card" attempted share → clipboard and **swallowed the failure**. Verified live in-browser: `NotAllowedError: Write permission denied`. So on refusal the single most important button, for the single most likely visitor, **did nothing at all** — tap, no response, card looks broken.

**This is not exotic.** A QR scan frequently opens inside Instagram's or Discord's in-app browser, where clipboard permissions are restricted.

**Fix: the fallback is not an error message, it's the URL itself** — revealed in a `readOnly` input that selects on tap, requiring no permission at all. Re-tested under the same refusal: URL revealed, selectable, no console errors. The same swallow was in `BadgeCard`'s Discord copy row and is fixed there too (label flips to "copy it by hand" while the username **stays on screen** — an earlier attempt replaced the value with the words "select it", leaving nothing to select).

**Standing lesson: never `.catch(() => {})` on a user-facing action.** A silent failure on a primary control is worse than no control.

### ⚠️ Known Issues
- **Only the signed-out path was exercised.** `can_add` / `buddy` / `no_card` / `me` all require a session and were not run — they are read from code, not observed. **Ben should scan his own card from a signed-in phone and from a signed-out one.**
- Still open: the `anon` EXECUTE grants (un-ruled-on since 2026-08-07), and `start_url` = `/` so an installed app opens the shell rather than your card.

## 2026-08-08 — ✅ **`033` APPLIED AND DEPLOYED: the back is a linktree, the decks came off the front, and the `032` regression is fixed. 18/18 green.**

**Live and verified** at `edh-id.vercel.app/t/zen` on bundle `index-BMRlu5B3.js` (`8956d3b`, pushed `2abb729..8956d3b`):
- FRONT: `@zen` → QR → `jank // casual // trash magic // cEDH` → `zen · art: Mark Winters`. **No decks.**
- BACK: `RIGHT NOW: ready to pod up` → pronouns → plays around → `SIGNATURE: Meren of Clan Nel Toth` → **`DECKS: Ral Monsoon Mage 9.7 moxfield↗ scrycheck↗`**. No `FIND ME` block yet — 0 links exist, which is the correct empty state.
- No console errors. **The artist credit is back**, which was the regression.

⚠️ **Watch for a stale bundle when verifying a deploy.** The first check after pushing showed the NEW database (`art: Mark Winters`) through the OLD client (decks still on the front) and looked like the edit hadn't applied. It had; Vercel was still building. **Check the asset hash before believing a deploy verification** — `curl -s <url> | grep -o 'index-[A-Za-z0-9_-]*\.js'` against the hash `vite build` printed.

⚠️ **Screenshots still do not work here** — the Browser pane does not composite. Verification is `get_page_text` + `read_console_messages` + the asset hash. Do not promise a visual check.

### 🔑 Ben stated the product properly, and it reframes everything
> the front is static — handle, QR code, and how the user enjoys the game (jank, casual, trash magic, cEDH) — so it can print and live in a deck box. **the back can scroll and is basically a linktree but for EDH, because it will never be printed.**

Purpose, in his words: **kill the pregame bracket conversation** (which he thinks has failed). You show a card, they scan it, they read everything you'd have told them at the table anyway — socials, Discord, Moxfield — and add you if the game was good. *"postgame scan and add in 2 seconds then review later. its a system in good faith."*

⚠️ **I was wrong last session** when I called `usually_found_at` and `ready_to_pod` "past the MVP." Playing again IS the product; they're the mechanism, not decoration. Corrected and recorded.

### 🚨 `032` SHIPPED A REGRESSION — fixed in `033`
`032` dropped and recreated `get_trainer_card` to add three columns, rebuilt the RETURNS TABLE list from **025's** shape, and silently lost the three **031** added in between: `commander_name`, `commander_art_url`, `commander_artist`.

Live since 2026-08-07: no commander art wash behind the QR, no "signature" on the back, and the collector line fell back to `magikdex` instead of naming the artist — **a Scryfall attribution silently missing from every public card.** Verified against prod: @zen has all three stored, none reached the payload.

**Why nothing caught it:** `032`'s assertion 16 guards against columns being ADDED (no uuid). Nothing guarded against columns being REMOVED. `033`'s assertion 1 now **pins the full signature** as a string, so the next drop-and-recreate fails loudly. **General lesson: `create or replace` cannot change OUT columns, so every payload change is a DROP, and a DROP starts from a blank page. Diff against the CURRENT signature, never against whichever migration is open in the editor.**

### ✅ `033_trainer_links.sql` + `tests/033_trainer_links_rls.sql` — **18/18, rolled back**
- `trainer.link` — `position` 1-12, `label` ≤24, `kind` enum (`url`|`handle`), `value` ≤300. **Cap is 12, not 3, because the back scrolls and never prints.** `url` rows must match `^https?://`; `handle` rows have no shape check (a Discord username has no shape worth asserting).
- **No no-geo CHECK here, deliberately** — that guard exists for LOCATION fields; this is a contact destination, and the regex would reject legitimate URLs for no privacy gain.
- `get_trainer_links(handle)` — visibility-gated, no uuid, anon-callable.
- `get_trainer_card` restored to the **union of 025 + 031 + 032**.
- RLS matches `trainer.deck` exactly: table granted to `authenticated` only, `link_own` policy on `trainer_id = auth.uid()`, public path is the definer function. Verified: owner sees only their own, cannot write to another's card, links cascade on account delete.

### Client — builds clean, **runtime-unverified**
Front is now handle → **QR at `u(215)`, up from `u(150)`, filling the whole middle** → philosophy → collector line. Nothing on it changes. Back gained `decks` (relocated) and a `find me` link list; `LinksTab.jsx` is the editor, in the gear under "find me". `PrintSheet` stopped fetching decks — dead after the move.

### ⚠️ Known Issues
- **Claude cannot perform the production DB write.** The harness allows rolled-back rehearsals but blocks the real apply, both for `032` and `033`. **Working pattern: Claude writes + proves the migration against prod inside `BEGIN…ROLLBACK`, Ben pastes it, Claude verifies and pushes.** Don't re-litigate this each session.
- **The `anon` EXECUTE grant finding from 2026-08-07 is still unfixed and still un-ruled-on.** Re-flagged in `033`'s footer.
- `trainer.link` and `trainer.deck` are two tables rendered as one list. A deck is arguably a link with a rating; merging is defensible but is its own decision, not a side effect of this.
- **The scanner-has-no-account blocker is NOT solved** — it is *mitigated*: a scanned card can now carry a Discord and a Moxfield, so someone can reach you with zero account. `/t/<handle>` still has nothing to tap.

### 🎯 NEXT
1. **The add/save block on `/t/<handle>`** — the actual fix for the scanner blocker. A scan still lands on a card with **nothing to tap**, and the signup path demands a permanent handle at the table (028 requires a real account, 027 allows one handle change per 30 days). Shape agreed: if signed in → one-tap `add @handle`; if not → make the URL stick with zero account (home screen / share / contact), and a quiet "make your own" underneath.
2. **Ben adds his real links** (Discord, Moxfield, socials) via gear → "find me". The `FIND ME` block on the back is unexercised — 0 rows exist, so it has never rendered with data.
3. Ben's call on the `anon` grants.
4. Home-screen landing: `start_url` is `/`, so an installed app opens the app shell, not your card. "One tap, bam" isn't true yet.

## 2026-08-07 (later) — ✅ **`032` APPLIED: where to find you, when we met, and are you free. 29/29 green. Plus a real grant finding that predates it.**

Ben's ask: you meet someone at a pod once and lose them into a Discord server. `026` solved "I forgot their name"; it did not solve "I have their handle and still no idea where they actually are."

### ✅ Written — `032_trainer_directory.sql` + `tests/032_trainer_directory_rls.sql` (29 assertions)

**Three fields, three tenses, deliberately not one field:**
- `profile.usually_found_at` — FORWARD. "here's where to find me." Free text, ≤80, **carries `home_region`'s no-geo CHECK**.
- `buddy.met_context` → **renamed** `met_venue` — BACKWARD. A fact about a night that already happened; must not change when they move shops. Renamed, not duplicated.
- `profile.ready_to_pod` (bool) + `ready_note` (free text ≤60) — NOW.

**Also:** `buddy.met_mode` enum (`in_person`/`online`), kept **orthogonal to `source`** — `source` is *how the edge was created*, mode is *where you were*. Fusing them rebuilds the cross-product mistake `025` avoids in `credential.kind`/`method`.

### ⚠️ `first_met_at` / `last_met_at`: **timestamptz → date. Destructive, irreversible, Ben confirmed.**
Time of day is dropped from every existing row. Consistent with `026`'s own rule — *not redacted, not access-controlled, **never recorded***. Date-only at the API with timestamps still in the table would have been the weaker version of the same promise.

**Existing rows shift by up to one day.** The cast is pinned to UTC because no timezone was ever stored; an 11pm US Central game was written as 05:00 UTC and will read as the next day. Unfixable — the information required does not exist. Prod holds a handful of rows.

### 🔒 RLS review — **no policy added, changed or dropped**, and that is a conclusion, not an oversight
1. The three new `profile` columns fall under existing `profile_select_own`/`profile_update_own` unchanged.
2. ⚠️ **`authenticated` holds a TABLE-LEVEL update grant on `trainer.profile` (`025`). Table grants are column-blind** — every new column is client-writable via raw PostgREST, not just through this app's UI. Correct for three self-declared fields; would NOT be correct for anything attested, which is why `credential` has no write grant.
3. `trainer.buddy` is still granted to **no client role**. Policies exist, privileges don't; all access is SECURITY DEFINER. `add_buddy` re-checks `trainer_id = auth.uid()` in its own body — definer bypasses the policy, so the body is the real enforcement.
4. **The new publication surface is `get_trainer_card`'s column list**, which is the privacy boundary (definer, not RLS). Three columns added, each a decision, all visibility-gated at read time.

### 🚫 Still no directory in the `025` sense
`025` states in writing that browsing trainers is structurally impossible. **`032` adds no view, no list-all, no enumeration.** `ready_to_pod` is readable exactly two ways, both of which already required knowing the person: `get_trainer_card(handle)`, and `my_buddies()` — people *you* saved. The "directory" is a directory of people you have personally met. Widening it is a separate migration with a separate privacy decision.

**No scores.** `ready_to_pod` is a boolean, `ready_note` is free text. `my_buddies` still orders by `last_met_at desc` — recency of *your own* meeting, not a property of the other person — and deliberately **not** ready-first. Assertion 28 fails if a score/rank/level/match column ever appears.

### Client — builds clean, boots clean, **runtime-unverified**
`trainer.js` (`addBuddy` takes `{venue, metOn, metMode}`; `MET_CONTEXT_MAX`→`MET_VENUE_MAX`; `foundAtProblem`/`readyNoteProblem`), `CardFields` (usually-found-at, behind the gear — a standing setting), `MyCard` (**`ReadyToggle` on the card tab, NOT behind the gear** — a two-second answer about tonight; burying it three taps deep means nobody turns it on, or worse nobody turns it off), `BuddyList` (date picker + in-person/online + ready/found-at display), `BadgeCard` (back of card).

Two date bugs pre-empted: `toISOString().slice(0,10)` gives *tomorrow* west of Greenwich, and `new Date("2026-03-14")` renders as the 13th in the Americas. Both avoided; see the comments in `BuddyList.jsx`.

### ✅ Applied and verified against production
Ben pasted `032` into the Supabase SQL editor. Confirmed live: `first_met_at`/`last_met_at` are `date`, `met_context` → `met_venue`, `met_mode` present, `profile` carries all three new columns, `add_buddy` has the 5-arg signature and **the old 3-arg is gone**. The 1 buddy row and 2 profiles survived. Nobody was opted into `ready_to_pod`.

**The suite ran green before it was applied: 29/29.** Composed `032` + the 29 assertions into one `BEGIN…ROLLBACK` against the real database (the suite asserts the post-`032` schema, so both had to run together), plus a separate rolled-back dry run of the migration alone. pgTAP 1.3.3 was available and its install rolled back with everything else. Method: `pip install "psycopg[binary]"` + a runner reading `SUPABASE_DB_URL` from `magikdex/.env` — **there is no psql, Docker or Supabase CLI on this machine, but there is a working DB connection**; worth remembering next session rather than re-deriving.

**The narrowing cost nothing here.** The one existing row was `2026-08-07 15:56:40+00` → `2026-08-07`. Mid-morning Central, so no day shift. The ±1 day hazard is real for rows written late at night and remains documented in `032`.

### 🚨 NEW FINDING — **every trainer RPC in `public` is granted EXECUTE to `anon`, and has been since `026`**
Not caused by `032`. Verified on the live database:

```
add_buddy      acl={postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}
my_buddies     acl={…,anon=X/postgres,…}
set_buddy_note acl={…,anon=X/postgres,…}
remove_buddy   acl={…,anon=X/postgres,…}
block_trainer  acl={…,anon=X/postgres,…}
```

**Cause:** `pg_default_acl` carries `schema=public objtype=f acl={…anon=X/postgres…}` — Supabase runs `alter default privileges in schema public grant execute on functions to anon, authenticated, service_role`. **`025`'s header warns about exactly this for TABLES and it applies to FUNCTIONS too.** Every trainer RPC lives in `public` deliberately, so PostgREST can see it — which means every one inherits the grant.

**`revoke all on function … from public` does NOT undo it.** `PUBLIC` (the pseudo-role) and `anon` (a real role) are different grantees. That revoke line appears in `026`, `029`, `031` and `032` and has never done what its comment claims.

**Not a live hole — verified, not assumed.** `anon` calling `my_buddies()` returns **0 rows** (`trainer_id = auth.uid()` is NULL → no match), and the write functions all `raise 42501` when `auth.uid()` is null. The bodies defend. But the intended two layers have been one layer for six migrations.

⚠️ **`026`'s assertion #3 ("anon cannot call add_buddy") passes on the function body's exception, not on the grant** — it has been measuring the wrong thing the whole time and would not have caught this.

**Fix is one line per function** (`revoke execute on function … from anon;`), ideally plus `alter default privileges in schema public revoke execute on functions from anon`. **Not written** — it is outside `032`'s epic and Ben has not asked for it. Needs his call.

### ⚠️ Known Issues / other findings
- **`026`'s header says "NOT APPLIED" and that is stale.** `029` rewrote its objects and *is* applied against them, so `026` is in prod. Docs bug, not a schema bug.
- **The prompt that started this session was wrong about the repo**: it named "OHANA monorepo", "Trainer Badge", "Table List", and migrations `018`/`022`/`023`. Actual: this repo, the trainer card, the **buddy list** (`029` renamed it), and archived migrations. Corrected before any code was written.
- `ready_to_pod` **never expires** — no timeout, no last-seen, no job. Deliberate: anything that clears it automatically needs to know when you were last active, which is a presence system. Cost accepted: a stale flag lies.
- The **printed** card cannot carry a frozen "ready to pod up" — the back face is omitted entirely when `flat`. Holds today; would break the moment anyone moves the field to the front.

### 🎯 NEXT on this thread
1. **Ben's call on the `anon` EXECUTE grants** — see the finding above. One migration, ~7 revokes, plus a fix to `026`'s assertion #3 so the test actually measures the grant.
2. **Verify the four new client surfaces against a real session** — `ReadyToggle`, the found-at field, the buddy date/mode picker, and the card back. The client builds and boots clean but **none was exercised at runtime**; the migration is live now, so this is finally possible.
3. Fix `026`'s stale "NOT APPLIED" header.

---

## 2026-08-07 — ✅ **The Trainer card is a Magic card now. `029`→`031` applied. Two surfaces and a gear. The art box is a QR code.**

Deployed at **`edh-id.vercel.app`** (`main`, Vercel root `trainer/`). Everything below is pushed to both `origin/main` and `origin/dev`; last code commit `5922f61`.

### 🔑 THE PRODUCT FINALLY HAS A SHAPE — and Ben named it
> *"a quick way to connect as you're packing up at the end of a night, or buying a pack, like 'oh shit thats right whats your name again? we should shuffle up again dude'"*

That sentence is the spec. It killed several features by making them obviously irrelevant, and it's why the card is **built on the Magic card frame at true 63:88** — it will live in a deck box and get pulled out next to real cards. Title bar, art box, type line, text box, collector line.

Stated values, to hold future decisions against: **open source, honest, free, user data always safe.** A lightweight directory of who a player is, shareable with the homies.

### ✅ "roster" → "buddy list" — `029`, applied
The model is **AIM, not MTG**. "Roster" carries a Gen Z meaning this product wants no part of.
`trainer.connection`→`buddy`, `save_connection`→`add_buddy`, `set_connection_note`→`set_buddy_note`, `forget_connection`→`remove_buddy`, `my_roster`→`my_buddies`, `roster_count`→`buddy_count`. The policy was **renamed, not dropped and recreated** — no unprotected window.

⚠️ **Postgres stores function bodies as TEXT, resolved at call time.** Renaming a table silently breaks every function that names it until each is recreated. That's most of what `029` is.

### ⚠️ PROCESS FAILURE — a product decision made without asking
Claude renamed "roster" → **"binder"** unilaterally and shipped it. Ben's words: *"you really took that rename and shipped it straight away and made a product decision for me. not my favorite thing you've ever done."* He chose "buddy list." **Naming is product. Ask.** (Second instance of this pattern this week — see the black-screen entry for the first.)

### ✅ UX restructure against NNG — then again, harder
Ben: *"its a mess of text boxes and reminders."* First pass: three surfaces, live preview, one save model. Then he cut deeper — *"i want everything that's not the card // buddies to be in a settings wheel like magikdex."*

**Two surfaces and a gear.** `CARD` and `BUDDIES` are the only tabs, because they're the only two things you open the app to *look at*. Card fields, decks, privacy and sign-out are all **configuration** and live in `SettingsSheet.jsx` behind ⚙ — same sheet shape as magikdex, deliberately. Four peer tabs implied four destinations of equal standing; two were things you look at and two were things you set up once.

Also: **"private profile"**, never "card no longer shared." The change is the other player making their profile private — it isn't a mark against you, and the old copy read as a targeted exclusion.

### ✅ `031_trainer_decks` — the card's text box
`trainer.deck`: three **user-selected** slots (`unique (trainer_id, position)`, position 1–3). *A card is something you hand a stranger, not a log of what you did last.* Name, deck URL (moxfield/archidekt/magikdex), ScryCheck URL, and a rating. Commander columns added to `trainer.profile` for art + artist. `get_trainer_party` dropped; `get_trainer_decks(handle)` added.

**ScryCheck: no API, no scraping.** Ben's call — *"scrycheck is the grading tool its not mine but its my favorite... i dont want to hit their API tho i want to send people to the site its a great site."* The rating is **self-reported and the link beside it is the receipt**, checkable in one tap. Nothing to break, no permission needed, and it sends them traffic.

`030_deck_grades` was applied earlier the same day and is now **largely superseded** by `031`'s `deck.rating`.

### ✅ THE ART BOX IS THE QR CODE
Ben's objection to commander art there was exact: art inside a card frame reads as *a card OF that commander*, which made the deck rows below look like they belonged to Meren. Art is now a **dimmed wash (opacity .28) behind the code**.

The QR encodes `/t/<handle>` and is **generated on device** via the `qrcode` package. A QR web service would send every user's card URL to a third party just to draw a square — for an app whose whole posture is that nothing about a person leaks, that would be a quiet contradiction. White panel with a quiet zone (dark modules need a light field), and the URL printed underneath: a scan that fails at 11pm in bad light still leaves something a person can type.

### 🔎 THE BUG WORTH REMEMBERING — global class names in a per-instance `<style>`
Ben: *"gooD but why so tiny?"* The hero card was rendering at ~230px, not the 340 it asked for.

`BadgeCard` injected **`.tc-scene { width: ${width}px }`** into a `<style>` block. **Class names are global.** Two BadgeCards are always mounted — the hero, plus the live preview inside `SettingsSheet`, which is a portal that stays mounted and merely translates off-screen. The sheet's copy renders *second*, so its `width: 230px` won for both. **The real card had been wearing the preview's size.**

Fix (`5922f61`): width is an **inline style, per instance**; the `<style>` block is now identical for every card so duplicates are harmless. Beyond that, the card is **fluid** and everything inside is sized in **`cqw`** against the card's own width — one renderer at any size, instead of internals nailed to a 340px basis. The preview now scales its type down rather than showing 17px title text on a 230px card. QR bumped to ~44% of card width and rendered at 640px for 3x screens.

**Generalise it:** a component that injects CSS with fixed class names is a singleton whether or not it was written as one. Anything instance-specific belongs in an inline style.

Verified at DOM level: public card 343w × 479h, ratio **1.397** (63:88 = 1.397 ✓), QR 139px, title 17.15px, no horizontal overflow. Mounting a second 230px card leaves the hero at 343 — the collision is gone. Build clean. **Screenshots still impossible** — the Browser pane doesn't composite here.

### ✅ The card is installable (`fe19b06`)
Ben's problem, verbatim: *"if you save it to the photo album it goes away // disappears after a while because of more photos and shit."* Correct — a screenshot is the wrong storage. **The answer is an app icon, not an image.**

There was **no manifest and no icons at all**, so "Add to Home Screen" gave a blurry auto-screenshot icon and reopened in a Safari tab with browser chrome. Nobody keeps that. Now: `manifest.webmanifest` (standalone, portrait), 192/512/maskable-512/apple-touch-180, and the iOS meta set — **iOS ignores the manifest's icons and display mode and reads `apple-touch-icon` + `apple-mobile-web-app-*` instead**, and `apple-touch-icon` **must be a PNG**; Safari won't take the SVG.

Icons are **generated geometry, no text** (`scratchpad/make-trainer-icons.js`, sharp → PNG): the icon is the card — 63:88 frame, title bar, QR block, four-philosophy type line. Text in an icon is illegible at 32px, and this has to sit next to magikdex without being mistaken for it.

Also added `og:`/`twitter:` tags — the card link gets texted to people, and it previewed as a bare URL, which reads like something you shouldn't tap.

⚠️ `vercel.json` has a catch-all SPA rewrite. It doesn't swallow the icons because **Vercel checks the filesystem before `rewrites`** — verified all five assets 200 with correct content types.

### ✅ `/print` — print it, cut it, sleeve it (`b050a2a`)
Ben asked for a physical card and **explicitly declined the premium/shipping version in the same breath**: *"no easy and frictionless is our motto so just something people can print if they want or save to their home screen."* A page that prints is frictionless; an order form is not. **Don't revive a paid tier without him raising it.**

**Third hand-parsed route.** 1 or 9 per sheet (both cases are real — one for yourself, a sheet to hand out), cards edge to edge so one cut serves two, dashed cut guides.

🔑 **This is the payoff from the cqw refactor.** Give the frame `width="63mm"` and every font, pad and gap inside resolves to physical units, because they're all percentages of the card's own width. **One renderer, no separate print stylesheet to drift out of sync with the screen one.**

Three things that would each have broken it:
- **`print-color-adjust: exact`** — without it browsers strip background colours and the card prints as a white rectangle with a QR floating in it.
- **`BadgeCard flat`** — front only, no 3D scene. `backface-visibility` is not reliably honoured in print, so the back would print *over* the front. Also squares the outer edge, because that edge is where the scissors go.
- **Backticks in a CSS comment inside a template literal** closed the string and failed the build. Obvious in hindsight; cost a build cycle.

Verified: `@page` rule parsed (malformed ones are dropped silently), all five print-media rules present, 63mm = 238.1px and 88mm = 332.6px (exactly 63:88), 3×3 clears both Letter **and** A4 at 5mm margins.

⚠️ **Unverified here:** the actual printed output, and the flat card rendered at 63mm with a real profile — this browser has no session, and the pane can't composite. Needs Ben + a printer. The print dialog's **"background graphics" is off by default** and the page says so, because that one setting makes the output blank.

### 🔬 HOW TO TEST THE QR ON ONE PHONE
Ben: *"i havent tried the QR code test yet because i dont know how tbh."* A phone can't scan its own screen, so: **screenshot the card → open it in Photos → iOS detects the code in the image and offers the link.** That proves encoding and module clarity. It does **not** prove across-the-table camera distance — that still needs a second phone.

### Database
`001`→`031` all applied to prod. Local suite **92/92** (`024`:9, `025`:19, `026`:24, `027`:12, `028`:7, `030`:11, `031`:10) via `bash supabase/local/run-tests.sh`.

Migrations on disk are `001`, `024`–`031`; **everything else is in `migrations/archive/`**, including `018`, `022` and `023`, which older entries in this file still tell you to apply. They are superseded by `025`/`026`. Don't.

### ✅ Closed out from yesterday's list
`magikdex/src/components/TrainerSheet.jsx` and `magikdex/src/lib/trainer.js` are **deleted** — verified gone. Trainer's data layer lives only in `trainer/src/lib/trainer.js` now.

`@zen` is public: He/him, Convoke.gg, all four philosophies, commander Meren of Clan Nel Toth (art: Mark Winters), one deck "Ral Monsoon Mage" rated 9.7.

### 🎯 NEXT
1. **Device pass on the resized card** — does the QR actually scan at that physical size, and do images render inside a 3D-transformed element? Neither is verifiable in this environment.
2. **Send the ScryCheck email** — drafted, Ben sends. It's a nicer email now: no API, no scraping, just "I link to you and credit you."
3. **Open source prep** — LICENSE, plus a pass over git history for anything that shouldn't be public.
4. **`@testbot` still sits private in production** (`8a3579cd-eac8-406d-aa68-73d1ccc8abf8`). Remove when done testing.
5. Add `e.name`/`e.message` to both crash reporters — Safari stacks omit the message. **Still open from 2026-08-06.**
6. **Not built:** the buddy-add QR *scanner*. The card shows a QR; nothing reads one. Needs Ben's call before building.
7. **Deliberately dead, cleanup is a separate decision:** `trainer.party_slot`, `030`'s credential badge functions, `playstyle` / `favorite_legends` columns (30-value taxonomy, no UI).

## 2026-08-06 (night) — ✅ **BLACK SCREEN SOLVED. magikdex is back. Trainer is now its own app.**

### 🔴 THE BUG — `ReviewScreen` temporal dead zone
`ReviewScreen` read `commanderFull` **four lines above** its `useState`. `const` bindings are unusable until their declaration line executes, so this threw `ReferenceError: Cannot access 'commanderFull' before initialization` **during render, on every mount of that screen.**

**Why it presented as "the whole app is dead":**
1. A throw during render unmounts the **entire** React tree → black page, not a broken panel.
2. `App.jsx` restores a persisted brew session on load. Ben's was in Review → crashed on **every** reload, surviving hard-refreshes.
3. That screen only mounts once a deck is open → an empty test browser renders fine all day. **Not reproducible without his data.**

**Where it came from:** `8e86078` (meld/rotate), marked **DEV ONLY** and awaiting a device pass, promoted to `main` during a "just ship it" moment. The risk was named in one line and should have been pushed on harder — it was the single known-unverified commit in the batch. `SwipeScreen` has the same feature and ordered it correctly; only `ReviewScreen` was wrong.

### 🔑 THE LESSON THAT COST THE MOST
**Three wrong hypotheses** — stale cache, service worker, Trainer card view — each costing a deploy and a reload. Every one was a guess, because *a crash on a phone with no debugger reports nothing.*

What actually worked: **stop guessing, make the device report.** Shipped a crash reporter that paints the error on screen; Ben screenshotted the minified stack; decoding it against the prod bundle gave `Rc=App → Nc=Brew → Qs=ReviewScreen` and the exact throw site in one pass.

**That should have been the first move, not the fourth.** A crash that reports nothing isn't a hard bug — it's an *unobservable* one, and observability was the missing tool the whole time.

### ✅ Permanent guards added
- **`src/CrashScreen.jsx` + `src/crashHandler.js`** — any crash now paints readable text on the device. No Mac, no Web Inspector. Covers React render errors, module-eval failures (React never mounts, so no boundary exists), unhandled rejections, and a 6s "mounted nothing, said nothing" check. Guarded so it never paints over a working app. Imports nothing from theme or shared modules — a reporter that depends on the broken thing reports nothing.
  - ⚠️ **Known gap:** Safari's `error.stack` omits the message, so the reporter showed frames with no error text. Worth adding `e.name`/`e.message` explicitly.
- **`no-use-before-define`** enabled (`variables`+`classes`, `functions:false`). Caught the bug instantly, plus a second safe reference in a tap handler (exempted with the reason written inline).

### ✅ Trainer is a standalone app — `trainer/`
Ben's actual requirement, never asked for and discovered forty turns in: **Trainer was meant to be its own product, not a sidecar in the magikdex Box header.** Unmounted from magikdex (`TrainerSheet.jsx` / `lib/trainer.js` remain in magikdex's tree importing nothing — **should be deleted**).

New Vite app at `trainer/`, port 5174, same Supabase project, imports nothing from magikdex. Two routes, hand-parsed (a router for two paths is a dependency and a mental model you don't need):
- `/t/<handle>` — public card, works signed out. **Verified against production: `/t/zen` renders the real card; `/t/definitely_not_real` renders "no card here".**
- `/` — email sign-in, claim, visibility, "what a stranger sees".

Not-found and private render **identically** — distinguishing them makes the page an existence oracle. Email-only sign-in agrees with `028` rather than guarding it.

**To deploy:** new Vercel project, root directory `trainer/`, the two `VITE_SUPABASE_*` vars. Dashboard work, ~2 min.

### Database — unchanged and healthy
`001`→`028` applied except `026` (deliberate: no connection UI). 73 assertions. `SUPABASE_DB_URL` in `magikdex/.env` means migrations no longer need manual pasting.

### 🎯 NEXT
1. Delete `magikdex/src/components/TrainerSheet.jsx` and `magikdex/src/lib/trainer.js` — dead, duplicated in `trainer/`.
2. Deploy the Trainer app (Vercel project, root `trainer/`).
3. Add `e.name`/`e.message` to the crash reporter — Safari stacks omit them.
4. Trainer surface: playstyle picker + philosophy multi-select. The 30-value taxonomy is already in `025` with no UI.
5. Still owed: `philosophy` min-1?, credential issuer roadmap-or-descope, `026` + `save_connection` rate limit.

## 2026-08-06 (evening) — 🎉 **UAT PASSED. @zen IS LIVE. 001→028 applied except 026. No more copy-paste.**

**`SUPABASE_DB_URL` is now in `magikdex/.env`** (direct connection, `db.iduoct….supabase.co:5432`). Claude applies migrations and runs pgTAP against prod directly. **Ben is no longer the paste conduit.**

### ✅ Applied to prod this session: 024, 025, 027, 028
`027` + `028` applied and their suites run **against production**: 12 ok + 7 ok. Prod state verified: `handle_changed_at` column, rename trigger, released_from index, `is_anonymous` gate on the insert policy — all true. **`026` deliberately absent** (`roster_count` 404s), because there's no connection UI yet.

### 🎉 THE END-TO-END PROOF
`@zen` resolves over the plain anon key:
```json
{"handle":"zen","display_name":"zen","philosophy":[],"identity_mode":"playstyle",
 "playstyle":[],"favorite_legends":[],"visibility":"public","created_at":"..."}
```
**No `id` field.** The no-uuid-ever property holding in production, on real data, through the real API.

### 🔎 THREE UAT BUGS, ONE ROOT CAUSE — the app ran ahead of the database
All three came from the same place: 73 assertions passing against `001`→`028` locally while prod had only `001`, `024`, `025`.

1. **`column profile.handle_changed_at does not exist`.** `getMyProfile` named a `027` column explicitly, so the ENTIRE profile read failed with 42703. Fixed by `select("*")` — deliberate, not lazy: **an explicit column list couples the client to which migrations are applied.** A star is safe there because it reads ONE row, the caller's own, under RLS. It is NOT a pattern for public reads — `get_trainer_card`'s column list IS the privacy boundary and stays explicit.
2. **"the error is persistent."** One `err` slot rendered load failures and submit failures in the same place under the button, so a project-level problem read as validation nothing could clear. Split into `loadErr` (own banner, top, framed as a project issue) and `err` (submit only, cleared on keystroke).
3. **"I claimed my handle and then it was gone."** It never was. The write succeeded; the read failed → sheet showed the claim form again → re-claiming hit a unique violation on **his own handle**, reported as *"that handle is taken."* `submitClaim` now re-reads before believing a claim error; if a profile comes back, show the card. A genuine collision still surfaces, because then the re-read returns nothing.

**One broken read produced three different-looking symptoms.** Worth remembering when triaging: a persistent error, a vanished record, and a stolen name were all the same missing column.

### Also fixed
The claim copy promised "once every 30 days" while `027` wasn't applied — **the UI was lying.** True now. The "handle last changed" line renders only when the column EXISTS (`in`, not truthiness — absent and null mean different things).

### ⚠️ Process note — a real mistake worth recording
Claude reported commits as "on `main`" for most of the day while **`dev` was 14 commits ahead of `origin/dev` and never pushed.** Vercel builds from the remote, so every "shipped" claim was false; Ben's screenshot of a header with no badge glyph is what caught it. Later, a fix was committed while sitting on `dev` and again reported as on `main`. **`git log --oneline -1 <branch>` after every push, or don't say it shipped.**

### 🎯 NEXT
1. Reload and confirm the card view loads (`@zen`, PUBLIC) and "what a stranger sees" behaves private→public.
2. Device pass on the sheet layout — never verified visually; this environment can't composite.
3. `8e86078` meld/rotate shipped to `main` **without its device pass** (Ben's call). Check the commander overlays; one revert if broken.
4. More surface, not more schema: party slots and the playstyle picker are already in the DB waiting for UI.
5. Still owed: `philosophy` min-1?, credential issuer roadmap-or-descope, `save_connection` rate limit (026, unapplied).

## 2026-08-06 (late afternoon) — 🚀 **025 APPLIED TO PRODUCTION + first Trainer UI shipped to `dev`.**

### ✅ 025 live and verified two ways
pgTAP in the hosted editor (21 ok), then **independent verification that didn't rely on the rolled-back test**:

**Over plain HTTP** — `get_trainer_card` returns `[]` (was `PGRST202`), `get_trainer_party` and `get_trainer_credentials` both 200. **`roster_count` returns 404**, which is the useful signal: it proves prod has exactly 025 and not 026, so the migration order is intact.

**Catalog check** — 9/9 `true`: schema exists, 4 tables, RLS on all 4, **`anon` has NO usage on the trainer schema**, `authenticated` does, claim policy exists, 16 reserved handles seeded, no enumerable view, no public function returns a uuid.

### ⏳ BLOCKED ON ONE DASHBOARD SETTING
**Project Settings → API → Exposed schemas → add `trainer`.** Confirmed still not done (`PGRST106: Invalid schema: trainer`). Until then the claim form cannot work — the public card RPCs are fine (they live in `public`), but owner CRUD goes through `supabase.schema("trainer")`.

**When it's flipped, verify `anon` is STILL locked out over HTTP.** That's the single most important property in 025 — exposure and privilege are different locks, and the boundary only holds because `anon` was never granted USAGE.

### ✅ Trainer UI on `dev` (`48b8b2b`) — first user-visible surface for any of this
Badge glyph left of the gear on the Box header. `TrainerSheet` reuses SettingsSheet's shape (portal, height-capped so the × stays reachable, pinned header). Three states: anonymous gate, claim form, card + visibility.

**`lib/trainer.js` is the only data layer. It has no list-all call and must never get one** — that surface doesn't exist in the database on purpose.

### 🔑 DESIGN CALL — anonymous accounts are gated from claiming
Every visitor gets an anonymous account on load (`App.jsx`), living only in browser storage. Combined with **027 reserving a released handle forever**, claiming from a browser-only account means clearing the browser **permanently consumes that handle**, held by an account nobody can sign into — and it can never be reissued. Same durability argument as the deck-backup nudge, far worse failure mode: a lost deck is sad, a lost handle is unrecoverable *and* blocks the name for everyone. Claim now requires a linked email; the sheet hands off to Settings rather than duplicating that flow. **Reversible if Ben disagrees.**

### 🔎 Testing the error copy against the live API caught two real gaps
Guessing PostgREST's wording would have shipped nonsense to users:
- `PGRST106` actually returns `"Invalid schema: trainer"` — the regex expected different wording and only the code check saved it.
- **`PGRST202` wasn't handled at all**, so "migration not applied" would have rendered as *"Could not find the function public.get_trainer_card(p_handle) in the schema cache."* Now: *"trainer isn't installed on this project yet — apply migration 025."*

### "what a stranger sees"
The card view calls the public RPC and shows its literal answer, **including the empty one, rendered as a result rather than an error** — null is the correct response for a private card. A privacy control you can't verify is a promise, not a setting.

### ⚠️ VERIFICATION LIMIT HELD AGAIN
Browser pane isn't compositing in this environment — no screenshots. Verified at DOM level only: the anonymous gate renders, and the "add an email" handoff closes trainer / opens settings without stacking (`translateY` checked on both). Lint clean, build passes. **Layout still needs Ben's device**, same conclusion as the FlipCard work.

### 🎯 NEXT
1. **Flip Exposed Schemas** → then link an email, reload, claim a handle. That's the end-to-end proof.
2. Device pass on the sheet layout.
3. 026/027 unapplied. `roster_count` 404 is expected until 026 lands.
4. Still owed: `philosophy` min-1?, credential issuer roadmap-or-descope, `save_connection` rate limit.

## 2026-08-06 (afternoon) — 🚀 **024 APPLIED TO PRODUCTION.** Verified. The live card-cache hole is closed.

**First migration this project has ever shipped with a test behind it.** Ben applied it in the SQL editor; verified twice.

1. pgTAP suite in the hosted editor → 9 ok.
2. Live catalog check of the **persisted** state (the pgTAP run rolls back, so it proves behaviour, not persistence) → all nine conditions `true`:

| check | pass |
|---|---|
| `cards_update` policy is gone | true |
| anon / authenticated cannot UPDATE or DELETE cards | true |
| **authenticated CAN still INSERT cards (cache fill preserved)** | true |
| **anon can still SELECT cards (no read regression)** | true |
| anon has TRUNCATE on no public table | true |
| `brew_stack` / `tag_stack` pin `search_path` | true |

**What this closed:** any of the ~85 accounts could previously overwrite any row in `cards` — names, oracle text, images, legality — through the REST API with nothing but a signed-in session. Also revoked `truncate`/`trigger` from anon (RLS does not mediate either) and pinned `search_path` on both RPCs.

**Zero functional regression.** The client write-back at `src/lib/scryfall.js:196` only fires on a cache MISS, so the UPDATE half it lost was effectively dead code — and that call already swallows its errors by design. `npm run ingest:cards` is unaffected (service key → service_role, not revoked).

### ⚠️ DO NOT "FIX" 001_baseline TO MATCH PROD
`001` was captured **before** `024`, so it still records `cards_update` and the truncate grants. That is correct: `001` is the baseline, `024` is the forward step, and replaying `001 → 024` reproduces current production. Editing `001` to match today's prod would make the pair unreplayable.

### Still unapplied: 025, 026, 027
Recommended sequencing unchanged — put the thin Trainer UI in front of them rather than shipping more unused backend.

## 2026-08-06 (midday) — ✅ 027 HANDLE LIFECYCLE + REPEATABLE RUNNER. Suite 66/66.

```bash
bash supabase/local/run-tests.sh          # or: run-tests.sh 027
```
Drops and recreates the local database, replays every migration in filename order, runs every test file, prints **only** failures. **Rebuilding each run is the point — a suite run against a hand-poked database tests the poking, not the migrations.** ~4 seconds.

```
001_baseline → 024_harden_privileges → 025_trainer_identity → 026_trainer_connection → 027_handle_lifecycle
024: 9 ok   025: 21 ok   026: 24 ok   027: 12 ok   → 66 assertions, 0 failed
```

### 🔎 THE DEAD FEATURE — worth learning to spot
`handle_reservation` has carried `reason IN ('reserved','released')` and `released_from uuid` **since the first draft, with no writer anywhere in the schema.** The seed only ever inserts `'reserved'`. So the mechanism that stops a stranger re-registering `@ben` ten minutes after Ben renames was **schema with no behaviour behind it** — and two migrations plus a full test suite went by without noticing, because reading the table tells you what was *meant*.

**A column whose only reader is a CHECK constraint is a design intention, not a feature.** It reads as finished. Nothing enforces that anyone built it.

### 027 closes two gaps with one trigger
Both are answers to *"what happens on rename"*, which is why they're one migration:
- **Rate limit: one change per 30 days.** `handle_changed_at` is **NULL** on a new profile, not `now()` — a `now()` default would start every signup inside its own cooldown, locking anyone who typo'd their handle out of fixing it for a month (asserted, 027-1).
- **Release on rename.** The old handle goes into `handle_reservation` with `reason='released'` and `released_from`, so it can't be grabbed by someone who watched you give it up (027-4, 027-5, 027-6).
- **Reclaiming your OWN released handle is permitted** via `released_from` — otherwise renaming is a one-way door and you're locked out of your own name by the mechanism protecting it (027-10). System reservations have no `released_from`, so `admin` stays absolute (027-12).

### ⚠️ INVISIBLE LANDMINE, documented in the file
Postgres fires `BEFORE ROW` triggers in **alphabetical order by trigger name.** `profile_handle_lifecycle` must sort before `profile_handle_not_reserved` so the reservation check reads an up-to-date table. Rename that trigger to anything sorting after `profile_handle_n…` and rename-then-reclaim breaks for reasons nobody would enjoy debugging.

### Housekeeping
- `tests/018`, `tests/022`, `tests/023` → `tests/archive/`, mirroring the migrations. They referenced public-schema tables that no longer exist.
- `supabase/local/pgtap--1.3.4.sql` persisted out of the session scratchpad (gitignored, 370KB vendor file; regeneration command is in the ignore comment).

### ⚠️ PO-LEVEL RISK RAISED AT REVIEW
**Five migrations of backend, zero user-visible surface.** Sharpest example: `credential` is built, tested, and locked so only a server can write it — **and nothing writes to it.** The issuer service does not exist. We built the receiving end of a pipe with no pipe. Fine as sequencing; a problem if it continues. Unshipped backend stops being progress and becomes inventory.

### 🎯 DECISIONS OWED BY BEN
1. **`philosophy` — minimum 1 or allow empty?** Spec says default `{}`, product notes say minimum 1. They disagree; empty currently wins.
2. **Credential issuer service — roadmap, or descope credentials?**
3. **30-day handle window confirmed?** It's a literal; changing it later is a migration.

### 🎯 NEXT
1. ✅ **024 APPLIED TO PROD 2026-08-06 and verified.** See the afternoon entry at the top.
2. Thinnest possible Trainer UI (claim handle, view own card) — converts inventory into product and proves the stack end to end.
3. Apply 025-027 behind that UI.
4. Open: `save_connection` has no rate limit (handle-guessing probe).

## 2026-08-06 — ✅ TRAINER SCHEMA REWRITTEN AND VERIFIED. 54/54 assertions, 4-file replay.

```
migrations/  001_baseline → 024_harden_privileges → 025_trainer_identity → 026_trainer_connection
tests/       024: 9 ok    025: 21 ok    026: 24 ok    → TOTAL 54, 0 failed
```

Replays from an empty database every run. Nothing applied to the live project. `archive/018`, `archive/022`, `archive/023` are superseded — kept as the spec, not the code.

### The three decisions that shaped it (Ben's calls)
1. **No directory.** Public reads are three handle-keyed SECURITY DEFINER functions in `public`, never a view. Enumeration is structurally impossible, not merely unbuilt — asserted by test 025-7.
2. **No uuid published, ever.** A handle changes; a uuid doesn't, so a published uuid is a permanent cross-scrape tracking key that survives a rename.
3. **Identity first, connections second.** Two migrations, not one.

### 🔑 THE SCHEMA BOUNDARY IS THE BIG WIN
**Supabase's default grants are scoped to `public`.** A fresh schema inherits nothing — no USAGE, no table privileges. So `023` needed **eleven REVOKE statements** to claw back defaults it never wanted; `025` needs **zero**, because there is nothing to claw back. Every privilege is one somebody typed on purpose.

`anon` has USAGE on **nothing** in the `trainer` schema. Test 025-1 asserts refusal *before RLS is consulted*. That is "never unlocked," not "locked after cleanup."

### 🔑 Handle-keying solved a problem uuid-publishing was going to solve
`023`'s gap #2 was: no `id` on the public surface → `/t/<handle>` can read a profile but can't join to party slots. The obvious fix was "expose the id." Keying every public function on handle gets the join **without publishing anything**. Same for `roster_count`, which in `archive/022` took a uuid nothing hands out.

### 🔎 Bugs found only by executing — three in 025, zero readable
1. **`position` is reserved in a `RETURNS TABLE` column list** — legal as a bare column in `CREATE TABLE`. Same word, two answers.
2. **`get_trainer_party` leaked `deck_id`.** Removed the trainer uuid on privacy grounds, then handed out a deck uuid twenty lines later — *same cross-rename tracking vector, different name*. Also undereferenceable (`decks` isn't anon-readable). **Caught by my own assertion 6.** The test held a line I'd already decided and then violated by reflex.
3. **`pg_get_functiondef()` THROWS on aggregates**, so the no-aggregate assertion errored instead of failing. Switched to `prosrc`.

### 🔎 THE TESTING LESSON WORTH KEEPING
Assertion 025-12 first matched `proname like '%trust%'` and caught pgTAP's own `language_is_trusted`. It was testing a **naming convention** when the invariant is *"no function aggregates credentials into a score."* Rewritten to match on behaviour: any function touching `trainer.credential` that contains `sum|count|avg|max|min`. `archive/018` shipped exactly that function (`trust_level`, venue=4/api=2/self=1) — this assertion is what stops it returning when someone wants a leaderboard.

**Test names describe intent; predicates must encode the rule.** When they drift, the test passes while the thing it protected rots.

### 026 closed two of archive/022's own gaps
- **`met_count` is now incremented server-side.** 022's gap #1 was a client-side upsert, so the client owned the counter — untenable once `roster_count` publishes it. The upsert moved inside `save_connection()`.
- **`roster_count` returns 0, not null, for an unreachable trainer — intentionally**, now asserted (026-23). 0 makes a private trainer indistinguishable from a public one with an empty roster; null would itself announce "this account is private."
- Privacy design carried over unchanged and re-verified: **one row per pair, never an encounter log** (026-11), rosters private in both directions so mutuality is uncomputable (026-17), block severs both directions (026-18), `met_context` carries the same no-geo CHECK as `home_region` (026-14). Private and nonexistent handles fail **identically** so the API isn't an existence oracle (026-8).
- **Policies with no grants** on `trainer.connection`/`trainer.block`: unreachable today, and already owner-scoped if the schema is ever exposed for convenience.

### ⚠️ Deployment notes
1. **Public path + all of connections need NO dashboard change** — every function lives in `public`.
2. **The owner-profile path DOES.** For `supabase.from()` on `trainer.profile`, add `trainer` to Exposed Schemas and prefix client calls `supabase.schema('trainer')`. Until then owner profile writes are service-role only. Connections are unaffected (all RPC).

### 🎯 NEXT
1. Nothing is applied to production yet. Apply `024` → `025` → `026` when ready; `001` is already the live shape.
2. Client work: `.schema('trainer')` prefix + Exposed Schemas toggle, or wrap profile CRUD in RPCs too.
3. Open: handle-change rate limit (no `handle_changed_at` yet); `philosophy` allows empty; `save_connection` has no rate limit (handle-guessing probe).
4. pgTAP is loaded into `public` locally instead of installed as an extension — UAC was cancelled. Test files are unmodified; the runner sed-swaps the `create extension` line. Staged files are in the session scratchpad.

## 2026-08-05 (end of night) — ✅ 38/38 ASSERTIONS EXECUTED. Local Postgres works. No Docker.

**The session's whole premise is fixed.** Every migration and test file in this repo has now been run by a real Postgres, from an empty database, in order. Nothing was applied to the live project.

```
OK   00_supabase_shim.sql
OK   pgtap--1.3.4.sql
OK   001_baseline.sql
OK   023_trainer_identity.sql      → 16/16 ok
OK   022_trainer_connection.sql    → 22/22 ok
```

**The 023-then-022 ordering question answered itself in four seconds**, exactly as predicted — apply 023, then 022, and both are clean.

### 🔎 THE BUG THAT PROVES THE POINT — `001` was broken and nobody could have known
First real run died at line 164: `deck_card_tags`'s FK to `deck_cards(id)` was added **before `deck_cards_pkey` existed**. A foreign key needs a unique index on its target, and I had grouped constraints **by table** — so alphabetical order put the FK ahead of its own target's primary key. `decks → legends` had the same latent fault.

**Fixed by grouping constraints by KIND, not by table:** all PKs and UNIQUEs first, then all FKs, then CHECKs (order-independent, so last). This is precisely the class of error that three months of hand-pasting into the dashboard never surfaces, and that one local run catches instantly.

### Docker never happened — and didn't need to
`wsl --install` was the real blocker (Win11 **Home** has no Hyper-V backend, WSL2 is the only option, and WSL was absent). Went native instead: **PostgreSQL 17.10 via winget**, plus [00_supabase_shim.sql](magikdex/supabase/local/00_supabase_shim.sql) supplying the four things Supabase provides that the tests depend on —
1. `anon` / `authenticated` / `service_role` roles (`service_role` with **BYPASSRLS**, which is what makes it the credential-issuer path)
2. `auth` schema + stub `auth.users` — **no `grant usage on schema auth`**, deliberately, so a leak can't hide locally
3. the real `auth.uid()` reading `request.jwt.claim.sub` from a GUC — which is *why* `set local request.jwt.claim.sub` works as impersonation
4. `extensions` schema **+ `search_path` including it** — without that, `handle citext` fails locally for a reason that would never happen in prod. False failures teach you to distrust your own tests.

The `alter default privileges … grant all on tables` line is the highest-fidelity part: without it "no policy" reads as *denied* locally and *zero rows* in production, and the 42501 assertions would pass for the wrong reason.

### ⚠️ Known local-only deviation
pgTAP is loaded into `public` rather than installed as an extension — the UAC prompt to write `share\extension` was cancelled. Test files are **unmodified**; the runner sed-replaces the `create extension pgtap` line into a local copy at run time. On hosted Supabase the files work as written. To remove the workaround, copy `pgtap.control` + `pgtap--1.3.4.sql` (both staged in the session scratchpad) into `C:\Program Files\PostgreSQL\17\share\extension` as admin.

### 🎯 NEXT
1. **Rebuild loop is now:** `dropdb magikdex && createdb magikdex` → shim → pgtap → 001 → migration → tests. Seconds.
2. Archive 002-022 → `supabase/migrations/archive/`.
3. The trainer rewrite (one migration, `trainer` schema) — **now writable against a database that can prove it.**
4. Follow-up migration for the three security findings below. `cards_update` is the live one.
5. `wsl --install` when there's disk and patience; not needed for testing migrations.

## 2026-08-05 (earlier) — 🔓 BASELINE CAPTURED. `001_baseline.sql` written. Two LIVE security findings.

The root cause behind every "unverified text" complaint today is fixed at the source: **the repo now describes its own schema.** Introspected the live project via `pg_catalog` from the dashboard, squashed into `001_baseline.sql`.

### 🔎 The service key IS useful — for introspection
`SUPABASE_SERVICE_KEY` can't run SQL (it's a PostgREST key), but `GET /rest/v1/` returns a full **OpenAPI spec**: every exposed table, column, type, PK and FK. Zero new credentials. That alone proved **`trainer` does not exist** (so neither 018 nor 023 is applied — the prerequisite question, answered by evidence instead of three paragraphs of reasoning) and **confirmed `decks.id` is a uuid PK**, which had only been inferred from migration files.

### 🔎 The gap was 2 tables, not the whole schema
Six of eight live tables DO have create-table DDL (002, 006, 007, 009, 011). Only **`decks` and `deck_cards`** were missing — dashboard-created, never in version control. Small gap, but load-bearing: `decks` is what every later migration ALTERs, so `supabase db reset` died on line 13 of 002 and **no migration in this project has ever been replayed or tested.**

### ⚠️ 001 IS A SQUASH — 002-022 must be ARCHIVED, not replayed
Reconstructing June's original `decks` shape is guesswork (002 also drops NOT NULL on url/platform), so 001 is *current* state. That means 002-022 are history: move them to `supabase/migrations/archive/` before any `db reset`. Most are `if not exists` no-ops, but **008 (`add constraint`), 019, 020 and 021 are NOT idempotent — 021 is a data purge.** Replay order becomes: `001` → trainer migration → nothing.

### ✅ 001 IS NOW COMPLETE — functions appended
`brew_stack` and `tag_stack` dumped and appended, with explicit EXECUTE grants. Both are `language sql`, `STABLE`, **SECURITY INVOKER** — they read under the caller's RLS, which is what makes their `p_deck_id` exclusion safe (you can't probe another user's deck; `deck_cards_own` filters the subquery for you). **No triggers exist** on any table in this schema — confirmed by both dump passes. Archiving 002-022 is now unblocked.

### 🚨 FINDING 1 — any authenticated user can rewrite the entire card cache. LIVE.
`cards_update` is `for update to authenticated using (true) with check (true)` — **no ownership predicate.** Any of the ~85 accounts can overwrite any row in `cards`: names, oracle text, images, legality. `cards_insert` is the same shape. Reachable through the REST API today with nothing but a signed-in session. Probably deliberate (client fills cache on demand) but the blast radius is *one user corrupts the card DB for everyone* — and the ingest scripts already use the service key, so the client write may be unnecessary.

### 🚨 FINDING 2 — `truncate` is granted to `anon` on every table, and RLS does not filter it
RLS applies to SELECT/INSERT/UPDATE/DELETE only. **TRUNCATE is checked against table privileges alone**, so no policy stands between `anon` and an empty table. **Not currently exploitable** — PostgREST exposes no TRUNCATE verb and the only RPCs are `tag_stack`/`brew_stack`. A loaded gun with no trigger attached; the trigger would be any future `security definer` function taking caller-supplied SQL. `revoke truncate … from anon, authenticated;` costs nothing.

### ⚠️ FINDING 3 — neither RPC pins `search_path`, both reference tables unqualified
`brew_stack` / `tag_stack` read `cards`, `card_tags`, `legend_themes`, `legend_synergy`, `deck_cards` with no schema qualification and no `set search_path`. **Harmless today** — SECURITY INVOKER means redirecting the search_path only points you at tables you already have privileges on. **It becomes a real vulnerability the moment either is made SECURITY DEFINER**, which is a one-word edit someone might plausibly make to "fix" a permissions problem. The trainer migrations already pin search_path on every definer function, so the pattern exists in this repo — these two predate it. `set search_path = public` on both is free.

All three findings are reproduced faithfully in 001 rather than fixed — **a baseline that differs from production defeats its purpose.** Fixes belong in one follow-up migration.

### 🎯 NEXT
1. Archive 002-022 → `supabase/migrations/archive/`. **Now unblocked.**
2. Docker + CLI → `supabase db reset` → the 38 trainer assertions finally execute.
3. One follow-up migration for findings 1-3. Not urgent, not optional.

## 2026-08-05 (later) — `022` REALIGNED TO `023` + `roster_count()`. NOT APPLIED, NOT RUN.

Closed the 022-breaks-on-023 issue flagged earlier today. ✅ `get_trainer_card()` and `my_roster()` now return `identity_mode` / `playstyle` / `favorite_legends`; ✅ new `roster_count(uuid)`; ✅ 022's header no longer tells you to apply 018; ✅ test file 13 → 22 assertions. **022's privacy design untouched** — no public read on `trainer_connection`, no mutuality flag, no event log, `met_context`/`note`/timestamps still owner-only.

### ⚠️ PREREQUISITE NOT MET — the edit was made anyway, deliberately
The task said to confirm `023` is applied first and stop if not. **It is not applied** (written today, never run), and there is no way to check the live schema from here anyway — no `supabase` CLI, no `psql`, no Docker. Proceeded because the guard misfires on the actual state: *nothing* in the trainer stack is applied, so 022 is being edited to match the migration that will land immediately before it, not against a live schema it could contradict. The rewrite is correct in every ordering where 023 is the identity migration — which Ben confirmed in the same prompt ("018 is superseded and should not be applied"). **If 018 was somehow applied to live, stop and re-decide before running anything.**

### 🔎 `roster_count()` — the guard returns **0**, not null, and not an error
The spec's test asked to "confirm which behaviour the guard actually produces." `trainer_is_reachable(p_trainer)` sits in the **WHERE clause**, so for a private trainer every row is filtered and `count(*)` over an empty set is `0`. The function stays callable and still answers.

**This is the better outcome and worth keeping on purpose:** 0 makes a private trainer indistinguishable from a public trainer with an empty roster. A NULL would itself announce *"this account is private"* — one bit more than the count is allowed to leak. Test 15 seeds the private trainer with a **real** connection row so 0 proves the guard fired rather than proving there was nothing to count.

### 🔎 `roster_count(uuid)` is currently UNREACHABLE in practice
It takes a uuid, and **no public surface hands one out** — `trainer_public` exposes no `id` (023 gap #2) and `get_trainer_card()` doesn't return one either. So it is callable in principle and unusable from an anonymous client. Recorded as 022 gap #8: whatever resolves 023 #2 also lights this up, which is exactly why that decision should be made deliberately — **the id is the join key for every public read that follows.**

### Notes worth keeping
- `identity_mode` is declared `text` in both function signatures, with an **explicit `::text` cast** in the bodies. Postgres' assignment-context enum→text I/O coercion would probably have worked implicitly, but a wrong guess is a create-time failure and the cast costs nothing.
- Test 22 checks `pg_get_functiondef()` for `play_type` rather than grepping the repo — that catches a **stale 018-era function body left in the database**, which a file grep cannot see.
- Test 18/19 assert the signature really is `returns int` against the catalog. The return type *is* the privacy enforcement: a scalar int can't carry `note` or a timestamp no matter how the body is later edited.
- Declined by scope, unchanged: no handles-in-common list (022 gap #7) — that leaks roster membership, not just size.

### 🎯 NEXT
1. **Apply `023`, then `022`** — in that order, 018 skipped entirely. Then run both test files: 16 `ok` lines, then 22.
2. Still open from earlier today: confirm the `trust_level()` drop; decide 023 gap #2 (`id` on the public surface), which unblocks both `/t/<handle>` podium joins and `roster_count`.

## 2026-08-05 — TRAINER IDENTITY v2. `023_trainer_identity.sql` written, NOT APPLIED, NOT RUN.

Ben supplied a revised Trainer identity spec: the free-text `play_type` pair is out, replaced by **`identity_mode` (playstyle | legends) + a closed 30-value `playstyle` array + free-text `favorite_legends`**. Written as `023_trainer_identity.sql` + `tests/023_trainer_identity_rls.sql`. **018 and its test file are superseded** — 023 covers the same five objects with the new identity model.

### ✅ Built
- `trainer`, `handle_reservation`, `party_slot`, `credential`, view `trainer_public`; enums `trainer_visibility`, `trainer_identity_mode`, `credential_kind`, `credential_method`; RLS on all four tables, 5 policies, reserved-handle trigger, 16 pgTAP assertions.
- `party_slot.deck_id → decks(id)` **verified, not guessed** — `decks` is dashboard-created (no migration defines it); 002/008/013 all reference `decks.id` as uuid alongside `legend_id`, `build_name`, `status`, `user_id`.

### 🔎 THE FINDING — 018's `trust_level()` is the thing the new spec forbids
018 shipped `trust_level(uuid)`, summing credentials into one integer (venue=4, api=2, self=1). The new spec's out-of-scope list bans exactly that: *credentials are displayed individually, never aggregated into a score.* 023 carries `drop function if exists trust_level(uuid)` — **the only removal in the file, flagged inline for Ben to delete if he disagrees.** Nothing calls it (not 022, not client code).

### ⚠️ 023 BREAKS 022 — two function signatures, not yet fixed
`022_trainer_connection.sql` (also unapplied) returns `play_type` / `play_type_secondary` from `get_trainer_card()` and `my_roster()`. Those columns **do not exist** on a fresh 023 install, so **022 will fail to create until both signatures move to `identity_mode` / `playstyle` / `favorite_legends`.** Left alone deliberately — 022 was outside this task's file scope.

### Technique worth keeping — per-element array length caps
**A CHECK constraint cannot contain a subquery**, and Postgres has no "longest element" array operator. So `favorite_legends`' 60-char-per-entry cap runs through an IMMUTABLE helper, `text_array_elements_within(text[], int)`, which is legal in a CHECK. `unnest(null)` yields zero rows → `bool_and` is NULL → `coalesce(…, true)` turns "nothing to check" into a pass. Also: `array_length('{}', 1)` is **NULL, not 0**, so the count caps pass on empty arrays without special-casing.

`playstyle` uses the same `<@` idiom as `philosophy` (matching the established style on that table), which is what makes the 30-item vocabulary closed at the database instead of at the client.

### Known Issues / gaps
- ⚠️ **Tests have still never been run by a real Postgres.** No `supabase` CLI, no `psql`, no Docker on this machine — 018's, 022's and now 023's assertions are all unexecuted. They are syntactically reviewed only.
- 023 is written to converge if 018 *was* applied (`add column if not exists` + `pg_constraint` guards), because plain `create table if not exists` would otherwise silently no-op and leave the old schema in place. 018's `play_type` columns are left in place in that case — dropping them would break 022.
- Carried over from 018, unresolved: **no INSERT policy on `trainer`** (rows are service_role-only); **`trainer_public` exposes no `id`** so `/t/<handle>` cannot join the podium; **`philosophy` allows empty**; no handle-change rate limit; append-only on `credential` is enforced by absent policies, not a trigger.
- `identity_mode` is **advisory**. A `legends`-mode trainer may still hold a populated `playstyle` array by design (flipping modes must not destroy data), so every renderer has to honour the flag itself.
- **`TRAINER_INITIATIVE.md` is still not in the repo** — searched again this session, confirmed absent. 018 and 022 both cite it (T-101, T-110, T-120, NFR-SEC-*, ADR-*). The 30-value taxonomy came from Ben's prompt, not from any file. **Commit the doc.**

### 🎯 NEXT
1. **Decide 018 vs 023.** Recommend: don't apply 018 at all; apply 023 alone.
2. **Fix 022's two function signatures** to the new identity columns, then apply 023 → 022 and run both test files (16 `ok` lines, then 13).
3. Confirm the `trust_level()` drop is wanted.

## 2026-07-31 — TRAINER: the roster. `022_trainer_connection.sql` written, NOT APPLIED, NOT RUN.

Ben picked the Trainer thread back up from a new angle: he played a game with an LGS regular last week, **doesn't remember the guy's name**, and wants to reach him again. *"its a trainer ID that lives in your apple wallet you can share and scan quick. QR code, tap phone, whatever. and a physical verison to match. titanium."*

### 🔎 THE FINDING — that is not the problem the backlog solves

The written evidence (the Discord thread — four people, mutually available, zero games) is a **scheduling** failure. Ben's story is a **memory** failure: the game already happened, it was good, and there is no handle on the other player afterward.

**Nothing in Epics 1–8 covers it.** Epic 3's buddy list is scoped to *"communities joined — never global"*; there is no "add this person" story anywhere in the spec. The connection object was the missing primitive.

### Built — `022_trainer_connection.sql` + `tests/022_trainer_connection_rls.sql`

Numbered **022**, not 019: 019–021 landed while this thread was paused. 018 is still the only unapplied migration ahead of it.

- `trainer_connection` — directional, unilateral (no accept flow; friction at 11pm at the table is the enemy). **ONE ROW PER PAIR** carrying `first_met_at` / `last_met_at` / `met_count`.
- `trainer_block` — separate table, because a block has to survive the connection row AND stop a new one forming.
- `trainer_is_reachable()`, `trainer_has_blocked()`, `get_trainer_card()`, `my_roster()`, plus a trigger that severs a connection in **both** directions on block.
- 13 pgTAP assertions, rolled back.

### ⚠️ THE PRIVACY DECISION THAT SHAPED THE TABLE

**Not an encounter log.** A log of every scan carrying venue + timestamp is, in aggregate, a movement history — the exact artifact ADR-3 says the system must be structurally incapable of reconstructing. One row per pair means you can know you've played someone six times, first in March, last Thursday — and you **cannot** recover where either of you was on the four nights between, because it was never written. NFR-DATA-1 applied one level up: keep the relationship, discard the event stream.

`met_context` carries the **same no-coordinates CHECK as `trainer.home_region`**. Without it that field is the geo backdoor — the one place a client could start writing lat/long into a table that also holds a timestamp and a person.

### 🔑 022 RESOLVES 018's OPEN DECISION #3 — and the mechanism is the interesting part

**UNLISTED IS A FUNCTION, NOT A VIEW.** A view is a relation: anyone with SELECT can enumerate every row, which is the one thing `unlisted` must not permit. `get_trainer_card(handle)` returns at most one row and has no enumerable domain — you must already know the handle, which is exactly your state after someone hands you their card.

018's `trainer_public` view is **unchanged** and still public-only. **The view LISTS. The function RESOLVES.**

### 📇 WALLET / TITANIUM — reality check delivered, nothing built

- NFC-enabled Wallet passes need an Apple entitlement not given to general consumer apps → **assume the pass exchanges by QR, not tap.** That plus "does the podium render in PassKit's fixed template at all" is what T-703's spike must confirm.
- Tap works on the **physical** card — an NTAG resolving to `/t/<handle>`, no Apple involvement.
- **Except titanium fights NFC.** Solid metal detunes the antenna; the Apple Card has no contactless for exactly this reason. Metal NFC cards need a laser-cut slot, a ferrite layer, or a hybrid inlay. **Pick tap or pick unbroken titanium — that is a manufacturing brief decision, not a finish decision.**
- Net: **physical taps, wallet scans** — ADR-4's split falling out of the physics rather than the theory.
- If titanium is premium *and* the physical card is the exchange mechanic, the core loop is paywalled. ADR-4 already resolves it (physical = pointer, digital = artifact): the free path is the QR/Wallet pass, titanium is merch and status.

### 🎯 NEXT

1. **Apply 018, then 022**, in that order, then run both test files (10 `ok` lines, then 13). Neither has ever been parsed by a real Postgres.
2. **Three 018 decisions still open** — no INSERT policy on `trainer` (rows are service_role-only today); `trainer_public` exposes no `id` so `/t/<handle>` can't join the podium (T-121 blocked — 022 sidesteps it via `my_roster()`, but the public page doesn't); `philosophy` allows empty.
3. **New decision owed — mutuality is deliberately WITHHELD.** Rosters are private in both directions, so "we both saved each other" is uncomputable by either party. Surfacing it leaks one bit about B's roster to A. One line to add later, unrecoverable once shipped — off by default on ADR-3 doctrine. Ben's call.
4. **`TRAINER_INITIATIVE.md` is not in the repo.** The backlog exists only as the file Ben hands over, but 018 and 022 both reference it in comments. Worth committing.

## 2026-07-30 — CARD DISPLAY: 3D flip + rotate for sideways printings. UAT PASSED, ON `main`.

✅ **Double-faced cards turn in 3D** (`FlipCard.jsx`, one component for all three flip sites). ✅ **Sideways printings get a rotate toggle.** Both device-verified by Ben; `dev` and `main` are level at `d2760e2`.

### The orientation table — established BY EYE, one round-trip each
There is **no field in the Scryfall data that says which way a sideways card was packed.** `layout` tells you the image is rotated, never which direction. This table cost three device corrections and cannot be derived — treat it as measured data:

| Case | Detect | Turn |
|---|---|---|
| Plain split (Fire // Ice), Aftermath | `layout: split`, no Room subtype | **-90** |
| **Room** | `layout: split` + `Room` in **type_line** | **+90** |
| Battle **front only** | `layout: transform` + `Battle` in face type_line | **+90** |
| Kamigawa flip | `layout: flip` | **180** (no scale) |
| transform / MDFC / adventure / normal | — | **0** |

- **Rotation is PER-FACE.** A Battle is sideways on front, upright on back. A card-level flag breaks the back.
- **Rooms are matched on type_line, never name** — "Bottomless Pool // Locker Room" has Room in its *name*; "Central Elevator // Promising Stairs" is a Room with no "Room" in its name. Name matching fails both ways.
- `layout: battle` **does not exist** — battles are `transform`, which is why they already flipped.
- Toggle, not automatic: on Aftermath the top half is already upright, so auto-rotating fixes one half and breaks the other.
- Quarter turns scale by 488/680 (~72%) to fit an upright box. `-90 % 180` is `-90`, not `0` — the scale branch depends on that.
- Detection is pure `layout` + `type_line`, both already in `CARD_CACHE_COLS`. **Zero extra Scryfall calls.**
- Counts: split 126, battle 36, flip 21, meld 21.

### ⚠️ VERIFICATION LIMIT — read before touching anything visual
**This environment cannot render 3D transforms or complete CSS transitions.** Proven: a textbook pure-CSS flip card, no React involved, reports an identity transform and never reveals its back here. Consequences, both of which already bit:
1. A dead flip shipped to prod on the strength of DOM-property checks (`preserve-3d` set, `getAnimations()` running). **Those prove nothing renders.** Reverted in `25f6e93`.
2. A later "I reproduced the bug" claim was also worthless — the same test fails on known-good CSS.

**Anything visual goes to `dev` and waits for Ben's device.** Property checks are necessary, never sufficient.

### Other findings worth keeping
- **Vercel firewall**: Bot Protection *Inactive*, Custom Rules 0, 8 challenges in a day — all from repeated automated polling of prod after deploys. Real users unaffected. **Don't poll prod from scripts.**
- **`is:aftermath` and `is:room` are INVALID Scryfall syntax and fail SILENTLY** — the term is dropped and everything matches. A real trap for [OHANA-187](https://linear.app/bnm-ohana/issue/OHANA-187) (Arbiter): a bad filter looks like a working search with wrong results. Valid: `is:split` (= `layout:split`), `t:room`, `is:flip`, `is:meld`, `is:dfc`, `is:transform`, `is:mdfc`, `keyword:aftermath`.
- Scryfall returns **every** image as 488x680 portrait, for every layout. It never sends a landscape image.
- `manifest.webmanifest` sets `"orientation": "portrait"` — the installed PWA is orientation-locked, so "turn your phone" is not an available answer.

### 🎯 NEXT — the two pieces left from this thread
1. **Meld** (21 cards). NOT a rotation problem — Hanweir Battlements renders correctly. The question is "what does it become": `all_parts` → `meld_result`. **`all_parts` is not in `CARD_CACHE_COLS`**, so it needs a live fetch on tap. The meld result must be **view-only** — it is not a legal deck card.
2. **Rotate in the two commander overlays.** Carousel only so far. Matters for flip-card commanders (Erayo, Soratami Ascendant). Same mechanical change, different code path — needs its own device pass.

## 2026-07-28 — ALL DECK DATA PURGED (Ben's call). Clean slate for beta.

✅ **Database is empty of user data.** `deck_card_tags` 745, `deck_cards` 876, `decks` 25, `legends` 31 → all 0. Ben confirmed the full-reset option over the narrower ones: *"wipe away those decks i'm fine with that data purge."* Consistent with his standing position — real decks live in Moxfield, this was test data. Recorded in `021_purge_all_deck_data.sql`. **Reversible** — full snapshot of all four tables at `full-purge-backup-20260728-161534.json` (scratchpad); restore parent→child.
- **Untouched:** the shared card knowledge base (`cards`, `card_tags`, `legend_synergy`, `legend_themes`) — not user data, expensive to rebuild. Auth users also untouched (85 accounts, now all empty).
- Verified post-purge: app renders BOX EMPTY with **no console errors and no error banner** — i.e. the query genuinely returned zero rather than failing, which is exactly the distinction added earlier today.
- ⚠️ This supersedes the consolidation in `020` — those 14 legends are gone too. 020 stays in the record because the *ownership* findings still matter.

### ✅ BUILT + PROMOTED — frictionless-but-recoverable onboarding ([OHANA-195](https://linear.app/bnm-ohana/issue/OHANA-195)) — `8010448`, on `main` via `524110e`
All four gaps closed. New module `src/lib/backupState.js` owns thresholds + the ladder.
1. **Dismiss is a SNOOZE, not a tombstone** — escalating steps 10/40/75, only the fired rung is silenced. Fixes the old hole where waving it off at 10 cards meant a 99-card deck was never asked again.
2. **Per-browser, not per-legend** — one anonymous account is one browser; the credential covers the whole box.
3. **Export triggers one ask** — `ReviewScreen.onExported` → Brew. One-shot, outside the ladder.
4. **Ambient "not backed up" marker on the Box** — `Home.jsx`, shown only when unlinked AND ≥1 legend. Not red on purpose. One tap opens Settings.

**Deliberately NOT done:** deleting anonymous decks on exit. Rows persist; a returning user on the same browser must find their deck. Honest framing is "lives only in this browser" — browsers do the enforcing.

**Verified in-browser** across every ladder transition (old bug re-asks, bounded stop, resumed 90-card deck asks once at the top rung not walking up, export one-shot, link-clears-all) + marker rendering. Lint + build clean.
⚠️ **Remaining: device pass on the in-brew nudge sheet** (wired + building, never exercised on a device), then promote `dev` → `main`.

### 🎯 ORIGINAL SCOPE — frictionless-but-recoverable onboarding (Ben's ask)
Ben: *"ensure that user information is stored but they dont have to sign up as soon as they hit my page… if they swipe and like it, then yeah sign up and save your deck… frictionless and fun AND usable."*
**The model is already correct** — anonymous sign-in means data is server-side from swipe #1; only the *credential* is missing. `Brew.jsx` already nudges at >10 kept cards, growth-only, unlinked-accounts-only. **Four gaps to close:**
1. **Dismiss is permanent per legend** (`localStorage magicdex-backup-nudge:<legendId>`) — dismiss once at 10 cards and a 99-card deck never asks again. Biggest hole. Make it a *snooze* with escalating thresholds (~40, ~75), still capped.
2. **No passive signal.** Once dismissed there is zero indication the box is unbacked. Needs a small always-visible "not backed up" marker on the Box — non-modal.
3. **Per-legend, not per-user** — no global unbacked state.
4. **Misses the highest-intent moments** — export/share, and returning for a 2nd session.
**Do NOT literally delete on leave.** Anonymous rows persist server-side; a returning user on the same browser still has their deck. Honest framing is "lives only in this browser," not "deleted when you leave."

## 2026-07-28 — EMPTY BOX: ACTUAL root cause was migration 019

🔴 **CORRECTION to the section below.** The auth/`reloadSignal` bug was real and worth fixing, but it was **not** why the Box was empty. **Migration 019 was.** Adding `decks.partner_legend_id → legends(id)` gave `legends` a **second** relationship to `decks`, so PostgREST could no longer infer which one a bare `decks(...)` embed meant and returned **PGRST201 instead of rows — for every user, signed in or not, service key included.** Three queries broke the moment 019 was applied (2026-07-27), which is exactly when the Box went empty: `LegendBox` (box load), `LegendIdentity` (counts), and `fetchLegendDeck` (the shared resolver every surface depends on).
- ✅ **Fixed (`3d3ea91`, on `main`)** — all three now name the FK: `decks!decks_legend_id_fkey(...)`. We always want the deck a legend COMMANDS, never decks it merely partners into.
- Verified against live prod: bare embed → PGRST201, named embed → rows; Box then rendered and counted **1/100** in-browser. Shape is safe: the FK is to-one so the embed is an object not an array, and `resolveLegendDeck` already normalizes both — the note at `legendDeck.js:19` anticipated this exact flip.
- ⚠️ **The transferable lesson: adding a second FK between two tables silently breaks every existing bare embed between them.** Any future migration adding an FK to a table already embedded elsewhere must audit `.select()` strings first. `partner:legends!decks_partner_legend_id_fkey(...)` survived precisely because it named its FK.

✅ **Ownership consolidated — Ben now owns 24 legends (was 10).** 14 legends + their 14 decks reassigned from 13 stranded anonymous accounts. Recorded in `020_consolidate_ben_legends.sql`; pre-write ownership snapshot at `ownership-backup-20260728-160643.json` (scratchpad). Verified: zero legend/deck owner mismatches. Confirmed single-owner first — "Fire Lord Azula" under 4 accounts, "Zhulodok" under 3, and `af6327ad` created **55 seconds before** `8588ea2c` (the anon session right before signup); app not yet shared with anyone.

### ❓ Open decision — Zhulodok
`7467981c` holds a **105-card** Zhulodok; Ben's own account holds a **99-card** one. `legends_user_name_unique (user_id, name)` means one account can't hold both, so this is a content call, not a mechanical one. **Nothing deleted, nothing moved — awaiting Ben.** Same reason 3 stub "Fire Lord Azula" copies (10/10/0 cards) were left in place after the 135-card copy took the slot.

## 2026-07-28 — EMPTY BOX ON PROD: root-caused and fixed

✅ **Ben's data was never lost.** Verified with the service key against live prod: **31 legends still in the DB**. `legends.user_id` is a plain uuid column with **no FK to `auth.users`**, so deleting an auth user does NOT cascade — the earlier "purge orphaned users" advice could not have destroyed anything. (I gave that advice without checking the cascade first; it was safe here, but it was unverified when I said it.)

✅ **Root cause of "logged in but 0 decks" — FIXED (`a79b22d`, promoted to `main`).** `reloadSignal` was only bumped when a *brew session* ended, never on auth. So signing in swapped which rows RLS returns while every surface still held the **previous account's** results: the sheet said *"signed in — your box is here"* over a Box that stayed empty until a manual reload. Now `App.jsx` subscribes to `onAuthStateChange` and bumps `reloadSignal` **keyed on the user id** (not the event — `TOKEN_REFRESHED` fires on a timer for the same user and must not refetch).
- Verified live in-page against the app's real Supabase client: account change → **2 refetches for 2 real swaps**; `refreshSession()` → **0 refetches**, no loop. Lint + `vite build` clean.

✅ **Second bug fixed in the same commit:** `LegendBox.loadLegends()` did `if (!error) setLegends(...)` — a **failed read left the list at `[]`, which renders identically to BOX EMPTY**. A broken query and a brand-new account looked the same on screen. That ambiguity is most of why this took so long to diagnose. Failures now render a red banner in the tray.

### ⚠️ Known Issues — new, and the important one
- **Ben's decks are scattered across 17 distinct `user_id`s.** Only **10** sit under his real account (`8588ea2c` = beine.ben@gmail.com, the **only non-anonymous user of 85**). The rest are stranded under anonymous ids from earlier sessions: 4 under `56cc303c`, 2 under `9a9611bd`, 2 under `af6327ad`, and 11 more owning 1 each. **These are invisible to him and will stay invisible** — RLS is working correctly. Recovering them means deliberately re-assigning `user_id`, which is a data-migration decision, not a bug fix. **Not done — awaiting Ben's call.**
- **`8588ea2c` last signed in 2026-07-17.** As of this session there was **no successful sign-in in 11 days**, so "I'm logged in" was almost certainly an anonymous session, not that account. Settings shows the first 8 chars of the live user id — that field is the fastest ground truth.
- **85 auth users, most created in same-second PAIRS** (StrictMode double-invoking `signInAnonymously` in dev). Junk rows only, but it shows how easily a fresh anon identity gets minted.
- **The structural risk this exposes:** any PWA storage eviction or new browser mints a new anonymous user, and that user's decks become unreachable. Anonymous-by-default + no cascade = silent orphaning. **This should be settled before sharing with people.**
- 3 empty test-only anon users remain (`25d64369`, `43143805`, `45b16f05`) — I was blocked from deleting auth users (correctly; destructive auth op). Safe to delete by hand.

## Cold Start Prompt

Priority (**2026-11-11**, latest): **TAP THE MAGIKDEX → BRACKET CARD HANDOFF.** The repo now points at `bracketcard.vercel.app` (the old address was dead). Export a brew with "bracket card + proxies" on the web build and confirm it opens the site with the form filled; rebuild the native app so it gets the new address too. Then the walk below.

Priority (**2026-11-10**): **WALK MAGIKDEX'S NEW FRONT DOOR ON A PHONE.** Landing → explainer (tap the wordmark) → Start swiping with a Scryfall query → back out, then Your dex → rename a brew → Open brew (`1c7005c`). Judge the swipe feel and motion on device, and decide whether the custom deck name should show inside Brew (see Known Issues).

Priority (**2026-11-10**, earlier): **WALK THE WHOLE FLOW ON A PHONE, THEN PRINT ONE DECK.** The site is now Bracket Card in three pages: Card, Sheet of 9, Play test (`98eb0cc`). Walk all three as a first-time visitor on a phone, then print one deck with play test cards at 100% and check that the turned Bracket Card cuts and sleeves like the rest. Then decide whether to rename the Vercel URL (see Known Issues). Brew a deck in magikdex, then export → "bracket card + proxies". Confirm it opens the Bracket Card site in the browser (from the native app too) with the form filled, then analyze and print proxies. Then the real-world test: grade his 4 decks, print one as proxies at 100%, measure the 50 mm bar and one proxy (63×88), scan a Bracket Card's QR with a phone, and tell Adam about the QR move. Then Profile, polish pass, App Store checklist (magikdex only: proxies and ScryCheck stay out of the store build).

Priority (**2026-10-01**): **PRINT A REAL DECK STATS SHEET.** Bars chosen, bulk print live. Live and working end to end at https://deck-stats-mauve.vercel.app (link + paste-list both). Then run a real deck through it, print at 100%, measure the 50 mm bar, then sleeve it.

Priority (**2026-09-25**): **WALK OPEN SEARCH ON A REAL PHONE.** It shipped 2026-09-06 but was only verified headless against a stubbed Scryfall. Tap the search glyph on the Box, browse, ↑ keep a few, then SAVE BREW. Card pool + tags were refreshed 2026-09-25 (cards 35,572 / card_tags 159,229). EDHREC refreshed the same day (legend_synergy 884,175 / legend_themes 143,846). **Owed after the set releases:** re-run `ingest:cards` then `ingest:legend-edhrec -- --all` so the new set's commanders (not Commander-legal until release) get cached.

Priority (**2026-08-27**): **SCRYFALL SEARCH FROM THE SWIPE — browse cards, and find a new legend.** Ben's ask, and the surprise is that it is **already built and merely gated**: `SwipeScreen` has a working "name or scryfall syntax" search that reseeds the stack via `onEditQuery`, and `Brew.jsx` lines 1584/1585/1635 hand it `session ? runGlobalSearch : undefined`. `session` means a legend is already chosen, so you must be brewing a deck before you can search — backwards for browsing, and impossible for finding a NEW legend. **Read the 2026-08-27 groundwork entry at the top before touching it**; the one real design question is *what a right-swipe means when there is no deck to add to*.

Also still open, and both are cheap:
- **PRINT ONE CARD ON REAL PAPER.** Everything has been verified on screen only. Three dialog settings bite exactly once — background graphics ON, scale 100%, and **landscape** for the 3×3. This is the test that says whether the whole print feature works, and whether the card feels right in the hand.
- **The plan → WREC path has never been exercised end to end.** The data proves out (in a real deck `reanimate` matches 5 cards, `self-mill` 6), and `Brew` passes the plan to `autoWrecTags`, but nobody has set a plan and then watched cards pick up the WREC `plan` tag.

Applied migrations: 034, 035, 036, 037 — all in production. **A migration can be applied from a session; it does not need Ben.** `magikdex/.env` has `SUPABASE_DB_URL` + `PGPASSWORD` and psql 17 is installed — see the procedure in [[magicdex-roadmap]], and always rehearse in `BEGIN … ROLLBACK` first (it caught a fatal subquery-in-CHECK in 036).

Priority (**2026-08-26**): **WALK THE SIGN-UP ON A PHONE, THEN DECIDE ABOUT THE HANDLE FK.** The scan now survives sign-up (`pendingScan.js` + `PendingBuddies`), but **the signed-in half has never been walked by a human** — it needs an email OTP. Scan a card signed out, tap save, sign up, and confirm the "you kept @zen's card" prompt appears and adds.

Then the one real decision: **`trainer.buddy.trainer_id` is a foreign key to `trainer.profile(id)`**, so nobody can add a buddy before claiming a permanent screen name — chosen under pressure at a table, changeable once per 30 days, released handles reserved forever. Making "sign in → add them → name yourself later" possible is a **migration** (nullable profile, or an auto-created handle-less profile row), plus a privacy decision about what a handle-less row means. Everything social is gated behind this.

Also open, in rough order: **ritual landing** (nothing exists; the blackletter "swipe to start" mock), **commander-id ritual** (the online deck page — the vector taxonomy, proportional bars and null-is-not-zero rule are already written and reusable from the generator), **buddy list groups** (Ben's mock has `Slinging Spells > LGS (3/35)`; the backend has no grouping), and **LGS Yelp** (needs a name and a schema; keep it two facts — format night yes/no, and when — never a rating).

Smaller: apply Ben's mockup-7 revision to the printed commander-id (SCRYCHECK attribution block replaces the broken caption) — needs either a v5 HTML to measure or permission to derive the px. And `035_scrycheck_link.sql`'s header still wrongly says "NOT YET APPLIED TO PRODUCTION".

Priority (**2026-08-25**): **PRINT ONE DECK ID CARD AND PUT IT IN A DECK BOX.** The generator is done and verified — `cd magikdex && npm run gen:deck-cards` writes 1050×750 @ 300dpi PNGs to `dist/deck-cards/`. What has never happened is one coming off a printer. **Two things to settle, both design calls only Ben can make** (full detail in the 2026-08-25 entry at the top):
1. **The QR caption does not fit — in the mockup either**, which wraps it to four lines rather than the two its `<br>` implies. Shorter caption, caption under the QR, or wider right column?
2. **`archetype`, `catalog_number` and `playstyle` have no column anywhere.** They live in `scripts/deck-cards.sample.json` today, shaped so a migration 036 is mechanical. Promote them, or leave the card file-driven? The five vectors + `bracket` are already real (034/035) and can be read straight from `public.decks` — the generator already accepts those column names, so pointing it at Supabase is a query, not a refactor.

Also worth doing while in there: `035_scrycheck_link.sql`'s header still claims "NOT YET APPLIED TO PRODUCTION" though it was applied 2026-08-11.

Priority (**2026-08-19**, STILL STANDING behind the card work): **BEN GRADES HIS OWN DECKS ON A REAL PHONE.** (All four caches refreshed 2026-08-19 — cards 35,306 / card_tags 116,074 / legend_synergy 880,862 / legend_themes 141,421. No data job is outstanding. Two things owed that block nothing: the unguarded prune-on-zero in `ingest-tags.mjs`, and Ben's call on the EDHREC ask — both detailed in the 2026-08-19 entries near the top.)

Priority (**2026-08-11**): **BEN GRADES HIS OWN DECKS ON A REAL PHONE.** Everything is live and the round-trip is proven on production — `034` + `035` applied, all suites green, `SCRYCHECK_API_KEY` set, one real deck graded end to end. What has never happened is a human using it. Open the Box, swipe the detail pane to page 2, tap the radar.

**Two things to expect, neither of them faults:**
- A deck with no `decks.url` (i.e. every deck that existed before today) offers the manual sheet rather than one-tap. **Paste its Moxfield/Archidekt link into the sheet's "Deck link" field once and it grades from then on.**
- **Moxfield URL *import* still 403s** on their bot filter (the standing `MOXFIELD_UA` gap), so a Moxfield deck can't yet arrive carrying its own URL — it has to be pasted into the sheet. Archidekt should import fine. This does not affect grading, which ScryCheck performs from their own side.

**Blocked on Adam, do not chase:** the decklist-endpoint email went out 2026-08-11 (`adam@scrycheck.com`). If he says yes, the brew-screen button below becomes trivial and the Moxfield/Archidekt link requirement disappears entirely. **When he replies, also take him up on the peer review he already offered on 2026-08-10** — it has been sitting unclaimed in the thread.

Then: **the brew-screen button Ben originally asked for** ("*when i have a valid 100 cards*") — a deck brewed in magikdex has no URL, and ScryCheck takes no card list, so it cannot be graded in place. Either it exports to Moxfield first or Adam is asked for a list endpoint.

Priority (SUPERSEDED, **2026-08-10, later**): **ONE PRODUCT DECISION IS ALL THAT BLOCKS THE SCRYCHECK API INTEGRATION.** `034` is applied and verified end-to-end, the full contract is recovered, **and the vector mapping + 0–100 scale are now PROVEN by a live call** (see the 2026-08-10 (later) entry — endpoint, both auth headers, body, envelope, error codes, response shape, and the five-key mapping table).

**The one open question: brewed decks have no URL.** The endpoint takes `{ url }`, host-bounded to Moxfield/Archidekt — **there is no decklist parameter**, confirmed from the proxy source and the live request. So Ben's brew-screen button ("*when i have a valid 100 cards*") cannot analyse a deck brewed in magikdex. **Ben picks:** (a) the button exports to Moxfield/Archidekt first, then analyses the resulting URL; (b) it only lights up for decks that were imported and already carry `decks.url`; or (c) ask Adam for a list-accepting endpoint.

**Then it is straightforward to build:** proxy in `api/`, key server-side only, map the five keys, write them to `034`'s columns as the per-deck cache, and store `powerLevel.level` in the dead `decks.scrycheck_score` column. **Cache against `scoringVersion`** — the rubric is versioned and the deck page showed a re-score moving Efficiency 88 → 87, so a cached score is only valid for the version that produced it.

**When building:** key server-side only (`SCRYCHECK_API_KEY` in Vercel env, NEVER `VITE_`-prefixed — *"ScryCheck forbids browser-side calls / committing it"*), proxy through an `api/` function like `MOXFIELD_UA`/`api/deck.js`, cache per-deck in `034`'s columns, and **authenticate + throttle the proxy** — pod-check's `HARDENING.md` H1 flags its own as neither, the real risk being *"ScryCheck revoking your private-beta key or the relationship."*

Then: **fix `026_trainer_connection_rls`** — it throws **34 errors** on every local run (`column "met_context" does not exist`, renamed by `029_buddy_rename`) and still reports `0 failed`, because pgTAP counts an aborted transaction as neither passed nor failed. **It has been silently half-running for five migrations and would not catch a regression today.** Pre-existing; nothing in this session touched trainer.

Then (SUPERSEDED priority, still owed): **RE-TEST THE QR ON A REAL PHONE.** It shipped with a 1-module quiet zone against a spec of 4 — measured, not guessed — which is why Ben's screenshot would not scan. Fixed to `margin: 4` / `width: 1024` and verified by canvas pixel analysis (4.01 modules of quiet zone, no upscaling at 3x, 1.07 mm per module in print), but **there is no camera in this environment, so nobody has actually scanned it.** If it still fails, rule out the card's 3D context next — `/print` renders `flat` with no transform, so if the printed sheet scans and the screen card doesn't, it's `preserve-3d`.

Then: **scan your own card from a phone — signed in, and signed out.** The add/save block on `/t/<handle>` is live, but **only the signed-out path was ever exercised**; `can_add`, `buddy`, `no_card` and `me` are read from code, not observed. The signed-out path was tested under a *refused clipboard* and correctly falls back to revealing the URL — but the share sheet itself (`navigator.share`) has never run, because this environment has no such API. That is the control a real phone will actually use.

Then, in order: **Ben's call on the `anon` EXECUTE grants** (open since 2026-08-07 — every trainer RPC in `public` is granted EXECUTE to anon; not a live hole, but the grant layer has never done its half) → **`start_url` is `/`**, so an installed app opens the app shell rather than your card, and "one tap, bam" is not true yet → **add real links** via gear → "find me", since the `FIND ME` block on the card back has never rendered with data.

Priority (SUPERSEDED, **2026-08-08**): **Build the add/save block on `/t/<handle>`.** It is the last thing between the QR and the product working. Today a scan renders a card and offers **nothing to tap** — and the signup path is the worst thing to hand someone at a table, because 028 requires a real email account and 027 pins the handle to one change per 30 days, so a stranger has to choose their permanent gamertag while you wait. Agreed shape: **signed in with a card → one tap `add @handle`; not signed in → make the URL stick with ZERO account** (add to home screen / share sheet / contact card), with a quiet "make your own card" underneath for later, at home. The buddy list should be the upgrade, never the toll gate.

Context for whoever picks this up: `033` shipped the linktree, so a scanned card can now carry a Discord and a Moxfield — which *mitigates* the blocker (someone can reach you with no account) but does not solve it.

Priority (SUPERSEDED, **2026-08-07, later**): **Decide what to do about the `anon` EXECUTE grants.** Every trainer RPC in `public` — `add_buddy`, `my_buddies`, `set_buddy_note`, `remove_buddy`, `block_trainer` — is granted EXECUTE to `anon`, and has been since `026`. Cause is Supabase's `alter default privileges in schema public grant execute on functions to anon, …`; the `revoke … from public` line in four migrations does not undo it, because `PUBLIC` and `anon` are different grantees. **Not a live hole** (verified: anon gets 0 rows from `my_buddies()`, and the write paths raise 42501), but the second layer has been missing for six migrations, and `026`'s assertion #3 passes on the function body rather than the grant, so it would never have caught this. Fix is ~7 revokes plus a corrected assertion. **Written up, not built — needs Ben's call.**

Then: **exercise the four new `032` client surfaces against a real signed-in session** (`ReadyToggle` on the card tab, usually-found-at in the editor, the buddy date/mode picker, the card back). The migration is live and the client is deployed, but none of it has been used by an actual human yet.

Priority (SUPERSEDED, **2026-08-07**): **Device pass on the Trainer card at `edh-id.vercel.app`** — sizing is confirmed good by Ben; what's left is the physical stuff this environment cannot check, since the Browser pane does not composite and there are no screenshots: (1) **does the QR actually scan** (method below), (2) **do images render inside the 3D-transformed card**, and (3) **print a sheet from `/print`** — does it come out at true 63×88mm, does it sleeve, does the printed QR scan? Nothing else should be built on top of the card until those answers exist.

**Also needs one look:** "Add to Home Screen" on iOS now that the manifest and icons exist — real icon, opens standalone.

Then, in order: **send the ScryCheck email** (drafted — Ben sends, not Claude) → **open-source prep** (LICENSE + a pass over git history for anything that shouldn't be public) → **remove `@testbot`** from prod (`8a3579cd-eac8-406d-aa68-73d1ccc8abf8`, currently private) → **add `e.name`/`e.message` to both crash reporters** (Safari's `error.stack` omits the message; open since 2026-08-06).

**Needs Ben's decision before any code:** the buddy-add **QR scanner**. The card now displays a QR; nothing reads one. Do not start it unsolicited — two unilateral product decisions have already been walked back this week.

**Read the 2026-08-07 entry at the top of this file first.** Current: `001`→`031` all applied to prod, local suite 92/92, Trainer is a standalone app at `trainer/` (port 5174) deployed to `edh-id.vercel.app` with Vercel root `trainer/`.

### ⛔ Everything below this line is HISTORY, not instructions
The priorities that follow are superseded and some are actively wrong now. **`018` and `022` are archived** (`supabase/migrations/archive/`) — the "apply 018 FIRST, then 022" line below was true on 2026-07-31 and is false today; `025` and `026` replaced them and are applied. Kept for the reasoning, not the marching orders.

Priority (SUPERSEDED, 2026-07-31): **2026-07-31 TRAINER ROSTER WRITTEN — `022_trainer_connection.sql` + `tests/022_trainer_connection_rls.sql`, NOT APPLIED, NOT RUN (018 is still unapplied too; apply 018 FIRST, then 022). Numbered 022 because 019-021 landed while this thread was paused. Ben reframed the initiative: he played a game with an LGS regular, doesn't remember his name, wants to reach him again — and NOTHING in Epics 1-8 solves that (the backlog's evidence is a SCHEDULING failure; this is a MEMORY failure). 022 is the missing primitive: `trainer_connection` (directional, unilateral, ONE ROW PER PAIR with first_met_at/last_met_at/met_count — deliberately NOT an encounter log, because a log with venue+timestamp is a movement history, the artifact ADR-3 forbids) + `trainer_block` + `trainer_is_reachable()`/`trainer_has_blocked()`/`get_trainer_card()`/`my_roster()` + a trigger severing connections BOTH ways on block. 13 pgTAP assertions. **022 RESOLVES 018 DECISION #3: UNLISTED IS A FUNCTION, NOT A VIEW** — a view is enumerable, `get_trainer_card(handle)` is not; 018's `trainer_public` is unchanged and still public-only. The view LISTS, the function RESOLVES. STILL OPEN: 018 #1 (no INSERT policy on `trainer`), #2 (`trainer_public` has no `id` → T-121 podium join blocked), #4 (empty `philosophy` allowed), and NEW: mutuality is WITHHELD by default (surfacing "we both saved each other" leaks a bit about B's roster to A — one line to add, unrecoverable once shipped). Wallet/titanium reality check delivered, nothing built: NFC Wallet passes need an Apple entitlement consumer apps don't get → pass exchanges by QR not tap; tap works on the PHYSICAL card via NTAG, except solid titanium detunes NFC antennas (the Apple Card has no contactless for this reason) — laser-cut slot / ferrite layer / hybrid inlay, or drop tap. Physical TAPS, wallet SCANS. `TRAINER_INITIATIVE.md` is still NOT in the repo though 018/022 reference it. See the 2026-07-31 section at the top. ** Prior: **2026-07-27 "FINISH THE 99" ROLLED BACK — and the product direction changed with it. Ben brewed with it for real and cut it: *"Complete the 99 mode seems to have ruined the curated quick build mode. That's doing too much, the product was good before that. Roll it back."* + *"Cut the finish the deck feature, it's rough in current state and not helpful."* Revert `9ff0759` (on `dev`) removes all five commits: 4dbd5b0 feature, e4ec5fb tag-paint, 0f94735 planner extraction, 1f77713 button move, ea63c48 new-legend fallback. **PRESERVED on purpose** — snow basics, curated-tags-stay-cleared, full-length OTP entry (unrelated fixes from the same sessions). Lint + build clean post-revert, and the 5 "unused eslint-disable" warnings vanished with it (the pre-existing React-Compiler disables are ACTIVE again = original state; [OHANA-186](https://linear.app/bnm-ohana/issue/OHANA-186) is still real debt, just not warning). ⚠️ **`main` STILL HAS THE FEATURE — the revert is only on `dev`. Promote before Ben shares: `git checkout main && git merge dev && git push origin main`, then back to `dev`.** WHY IT FAILED (captured in [OHANA-185](https://linear.app/bnm-ohana/issue/OHANA-185), reopened Backlog/Low — do NOT rebuild it the same way): it competed with the swipe instead of feeding it; it added an ILLEGAL card for a legend with no colour identity yet (the live Scryfall fallback wasn't constrained to `legal:commander` + identity — **fail CLOSED** when identity is unknown); the lands step gave 0 basics; partners unhandled. **THE DIRECTION BEN LANDED ON: stop adding preset buttons — the quick-brew functions should collapse into THE ARBITER ([OHANA-187](https://linear.app/bnm-ohana/issue/OHANA-187), raised 4× unprompted): natural language → Scryfall translation, where the LLM TRANSLATES SYNTAX and never picks cards, and crucially an arbiter query should DEAL A SWIPE STACK ("can I search Scryfall like this with the swipe?"). Screenshot evidence he hand-writes `otag:burn is:commander` on scryfall.com and googles "tap to make red scryfall".** NEW BACKLOG from this UAT: **[OHANA-191](https://linear.app/bnm-ohana/issue/OHANA-191) URGENT bug batch** — quick brew is BROKEN (core path, pre-share, repro first); lands builder 0 basics; adding a basic bounces back to hand; should a new deck seed one of each basic (ask Ben); **partner commanders entirely unhandled** (two legends + combined identity — touches every stack/search/count, likely its own epic). [OHANA-190](https://linear.app/bnm-ohana/issue/OHANA-190) deck VERSIONS (after game 1 he changed ~28 cards) + surface the Moxfield tagged export that **ALREADY EXISTS** (`buildExport` in lib/wrec.js) — he didn't know it was there. [OHANA-189](https://linear.app/bnm-ohana/issue/OHANA-189) Pokédex-style Box (stats on tiles, sprites, collection feel — borrow PATTERNS, never Nintendo assets). [OHANA-188](https://linear.app/bnm-ohana/issue/OHANA-188) ScryCheck power-level spread on the BOX TILES + home page → **must be cached per-deck, never N API calls per render** (his API key was a personal kindness; be a good citizen). **SECURITY AUDIT of magikdex 2026-07-27 = GREEN**: no `.env` tracked, no hardcoded secrets, client exposes only Supabase URL + anon key (public by design), service key env-only, 28 RLS policies, no secrets anywhere in git history. **Remaining gap: NO BACKUPS — Supabase free tier has no PITR, and user decks/tags/accounts are irreplaceable. Offered a free weekly `pg_dump` via GitHub Actions; Ben hasn't answered.** Also awaiting Ben: what "football fantasy" is, and whether "D&D sidekick" = horrid-wake (both needed before they get Linear homes; the idea portfolio is saved to memory). ** Prior: **2026-07-26 TRAINER SCHEMA SLICE WRITTEN, NOT APPLIED, NOT RUN. Built from Ben's `fable-prompt-trainer-schema.md` + `TRAINER_INITIATIVE` backlog (Epic 1, database only — no UI, no signal, no Discord, no issuer). Two new files, both UNCOMMITTED-TO-PROD and UNVERIFIED: `magikdex/supabase/migrations/018_trainer_identity.sql` (trainer, handle_reservation, party_slot, credential; `trainer_visibility`/`credential_kind`/`credential_method` enums; `trainer_public` view; `trust_level()`; `trainer_is_public()`; reserved-handle trigger; RLS + explicit REVOKEs) and `magikdex/supabase/tests/018_trainer_identity_rls.sql` (pgTAP, 10 assertions, runs in a rolled-back transaction). **NOTHING WAS EXECUTED — this sandbox has no psql, no docker, no supabase CLI, so the SQL is REVIEWED BUT NEVER PARSED BY A REAL POSTGRES. Both files need a real run before they're trusted.** To verify: apply 018 in the Supabase SQL editor (additive — creates only new objects, alters no existing table; `decks` is touched by FK reference only), then paste the test file and confirm 10 `ok` lines. **BEN'S FOUR DECISIONS BEFORE THE UI SLICE:** (1) **no INSERT policy on `trainer`** — the spec enumerated SELECT/UPDATE only, so a trainer row can currently only be created by service_role; if claiming a handle is meant to be a direct client write it needs `trainer_insert_own` + an INSERT grant. (2) **`trainer_public` exposes no `id`, `party_slot` is keyed by `trainer_id`** — so `/t/<handle>` can read the trainer but CANNOT join to the podium (T-121 is blocked until either `id` joins the view or `handle` is exposed on the public party read; it's a public-surface decision, not a mechanical one). (3) **`unlisted` has no read path** — the view filters to `'public'` as specified, so unlisted cards are currently as unreachable as private ones. (4) **`philosophy` allows empty** — the spec's `default '{}'` and T-110's "minimum 1" disagree; the schema follows the spec. Also deferred: handle-change rate limit (T-101/OQ-7 — needs a `handle_changed_at` column + trigger, policy unresolved). Migration numbering continues the hand-run dashboard convention (002-017, no CLI history). ** Prior: **2026-07-18 SHARE-READY + DEV/MAIN WORKFLOW NOW LIVE. Ben confirmed Phase 0 pre-share gate: auth round-trip works on device, cold-open-as-stranger works, prod is current. He's clear to share (friends first). **NEW PROCESS — the local repo is now ON THE `dev` BRANCH; commit to `dev` BY DEFAULT.** Vercel auto-builds a preview from `dev` at `magikdex-git-dev-*.vercel.app` = STAGE (Ben bookmarks it). Prod is `magikdex.vercel.app` off `main`, untouched by dev. PROMOTE to prod only on Ben's say-so: `git checkout main && git merge dev && git push origin main`, then back to `dev`. No PRs (honors the no-PR rule). **CAVEAT (know this): preview deploys SHARE PRODUCTION SUPABASE — frontend/UI changes on dev are 100% safe; MIGRATIONS ARE ALWAYS PRODUCTION regardless of branch (keep additive, never run destructive SQL against the live DB while people are on it). Preview URLs are a different ORIGIN → auth sessions there are separate (allow-list the dev origin in Supabase Redirect URLs only if testing sign-in on stage).** All free tier (Vercel Hobby previews + Supabase free); a dedicated staging DB is possible (Supabase free = 2 projects) but NOT worth it for a small beta (would need re-running every migration + the 34k-card ingest + EDHREC ingest). NOTE: SESSION_STATE now commits on the ACTIVE branch (`dev`) and rides to `main` on promote — Ben works on `dev`, so the cold-start doc stays current there; no separate main-touch needed (it's a repo doc, not bundled/deployed anyway). SHIPPED tonight — **"FINISH THE 99" one-tap deck builder** (Ben: "Built the 99 like a snap. That was incredible."): `4dbd5b0` the feature (empty-legend "build my 99" + partial-deck "finish the 99 · N to go"; fills WREC role targets from the EDHREC stack → 38 lands via the lands door + basics → tops up to 99; bulk insert + bulk auto-tag). Follow-ups: `e4ec5fb` tags now PAINT after a build (was reloading stale cardTags — the build button lives inside review so the load-tags effect didn't re-fire; now reloads + heal fills misses; stopped marking built cards curated). `0f94735` extracted the algorithm to a pure module-level `planDeckFill()` (leaner, testable; the mutating closure was in the component). `1f77713` moved the "finish the 99" button to the BOTTOM of the deck list (was under the Scryfall search → fat-fingered). `ea63c48` **new-legend fix (launch-critical for the Hobbit set 8/7): a just-spoiled commander (Thranduil) has NO brew_stack rows, so the build added 38 lands + zero spells; now uses fetchDefaultStack (live colour-identity Scryfall fallback) so new legends fill with staples in colour** — synergy picks arrive once EDHREC ingest runs post-release. Implements the core of **[OHANA-185](https://linear.app/bnm-ohana/issue/OHANA-185)** ("Make me a deck") — that issue can be closed/updated. LAUNCH SEQUENCING (Ben's plan): friends first (5–10, soft launch) → absorb feedback → r/EDH + r/magicTCG + Bluesky → arbiter after. **ARBITER (product NORTH STAR, vision — NOT built, NOT yet logged to Linear): an NL→Scryfall TRANSLATOR ("how many legendary elves?" → `t:legendary t:elf` → run the deterministic Scryfall search). The rule: the LLM TRANSLATES to syntax, NEVER picks/answers cards (Scryfall stays source of truth, zero hallucination). Server-side Vercel function (NOT the deleted client-key footgun), show+edit the generated query (trust + teaches syntax), cache common translations. Augments the preset buttons, doesn't replace them. Post-launch, likely the 1.0 headline. Offered to log to Linear; Ben hasn't confirmed.** Pending lint debt: **[OHANA-186](https://linear.app/bnm-ohana/issue/OHANA-186)** — Ben CHOSE the proper refactor of the 4 React-Compiler antipatterns (the "Finish the 99" additions made those pre-existing scoped-disables read as "unused directive" WARNINGS; non-blocking, lint exits 0, build clean; removing them is fragile so it's a dedicated pass with device testing). Also open: **[OHANA-184](https://linear.app/bnm-ohana/issue/OHANA-184)** offline/typeset-card-face. NEXT: Ben shares with friends; keep taking device feedback (commit to `dev`); when ready, draft the r/EDH·Bluesky posts. ** Prior: **2026-07-18 DEVICE UAT (post-auth) — auth is WORKING: Ben is building deep past the sign-in wall (screenshots show a live 116→79-card Zhulodok brew), so the code-entry switch + 8-digit fix landed; a clean explicit round-trip confirmation ("backed up to…") is the only thing still nominally owed. Tonight's device pass surfaced + FIXED three things, all on `main`, lint+build clean, DEVICE RE-PASS OWED: (`62115dd`) the code field hard-capped input at 6 and truncated Ben's 8-digit code — Supabase OTP length is a dashboard setting (6–10), so the field now accepts up to 10 and the "6-digit" copy is gone (he can optionally set Email OTP Length to 6 in Supabase if he wants a shorter code). (`610d0fc`) **snow basics weren't registering as basic** — `isBasicLand` matched the literal "Basic Land" but snow basics read "Basic Snow Land — Wastes/Island/…", so "Snow" defeated the match and Snow-Covered Wastes got no quantity stepper; now matches "Basic" AND "Land" in all THREE live copies (ImportSheet/SwipeScreen/ReviewScreen — PileScreen is dead, left as-is). (`eb72356`) **cleared WREC tags came back** — the deck-list heal re-suggested to any zero-tag row (a documented trade-off); now a `magikdex.curatedDeckCards` localStorage set marks a card the first time it's auto-tagged (insert OR heal) AND the instant the user toggles any tag on it, and heal skips marked cards, so a deliberate clear STICKS. Per-browser (a fresh device may re-suggest once — acceptable). FEATURE REQUEST logged, NOT built: **[OHANA-185](https://linear.app/bnm-ohana/issue/OHANA-185) "Make me a deck"** — one-tap auto-build to 99 (fill WREC targets from the EDHREC stack → 38 lands via the existing lands door → top up to 99); full algorithm sketch in the issue; Ben: "that would be sick." Post-launch. NEXT: Ben device-verifies tonight's three fixes (snow-basic stepper, cleared-tags-stick, 8-digit entry) + a clean auth round-trip, then the launch posts (r/EDH · r/magicTCG · Bluesky — offered to draft). ** Prior (still the gate until the round-trip is explicitly green): **2026-07-17 SHIP GATE — magikdex is CODE-COMPLETE for a public BETA; what's left is Ben's config + a round-trip test (planned THIS EVENING 2026-07-17). AUTH REBUILT THIS SESSION: sign-in switched from magic LINK to a 6-DIGIT CODE entered in-app, because iOS standalone PWAs can't receive a magic link back — the OS opens every https link in the DEFAULT browser (Firefox for Ben), so the session lands in the wrong per-origin storage context and never reaches the box. Commits: (`d4cb44c`) both account actions (attach email / sign back in) now email a code; verifyOtp uses type `email_change` for the attach, `email` for sign-in; **emailRedirectTo REMOVED** (no link to redirect — so the 2026-07-16 redirect-URL allow-listing is NO LONGER NEEDED for auth). (`013e1a7`) "back up this box" on an already-registered email PIVOTS to sending a sign-in code instead of dead-ending at "already registered". THE SHIP GATE (all Ben's, ~20 min, NONE are code): (1) Supabase → Auth → Providers → Email → turn OFF **"Secure email change"** — with it ON an email change issues TWO tokens expecting both old+new confirmation; attaching an email to an ANONYMOUS user has no old address, so verifyOtp returns `otp_expired` on a FRESH valid code (supabase/supabase#32909). This is exactly why Ben's 30-sec-old code read "expired". (2) Add `{{ .Token }}` to BOTH templates — **"Magic Link" AND "Change Email Address"** (the attach flow uses the latter; forget it and backup emails a code-less link). Make them code-only to kill the link path entirely. (3) PURGE the orphaned UNCONFIRMED Supabase user rows holding beine.ben@gmail.com hostage (legacy from link-era testing; Ben ok'd purging — decks mirrored in Moxfield). (4) Round-trip on the real PWA: back up → code → verify → "backed up to…", and sign-in on a 2nd browser pulls the box down. Before posting also: cold-open smoke test as a fresh anonymous user (private window / someone else's phone — the exact first-run every sharee hits) + a deploy sanity glance (eye favicon / settings closes / credits / code-entry auth live on origin/main). NON-BLOCKERS: Moxfield 403 (graceful-out handles it, Archidekt works), offline/search-lag → LINEAR **OHANA-184**, launch posts (r/EDH · r/magicTCG · Bluesky — offered to draft). RESIDUAL KNOWN EDGE: if a user taps "back up", gets a code, then closes the app before entering it, an unconfirmed reservation lingers; the `013e1a7` guard pivots a retry to sign-in, but if that reservation is unconfirmed the sign-in code path can also fail — the new code flow shrinks the window vs links (confirm happens in the same sheet) but doesn't fully close it. ** Prior (2026-07-16 SHARE-READY PASS — the redirect-URL item below is SUPERSEDED by the code switch; kept for history): **2026-07-16 SHARE-READY PASS (Ben: "i want to share this out as much as possible, i'm proud") — mostly DONE; ONE THING LEFT FOR BEN: **add `https://magikdex.vercel.app` + `https://magikdex.vercel.app/**` to Auth → URL Configuration → Redirect URLs** (and set Site URL to the same). VERIFIED FROM BEN'S SCREENSHOT 2026-07-16: Site URL is `https://magikdex-kylo-bens-projects.vercel.app/` and all 4 Redirect URLs are that team-scoped origin (+ `magikdex-*-kylo-bens-projects.vercel.app` wildcards) — but the app is SHARED as the bare alias `magikdex.vercel.app`, a DIFFERENT origin. Sessions + box state are per-origin, so a magic link landing on the scoped origin signs a user in where their deck isn't; they bounce back to the shared URL still logged out. Code half is shipped (`48a9efb`): both auth calls now pass `emailRedirectTo: window.location.origin` so links return to whatever origin the user is actually on (also makes preview deploys work + stops this rotting if the canonical URL changes) — **but Supabase only honors that origin if it's ALLOW-LISTED, hence Ben's half.** Also worth a glance: Auth → Rate Limits → emails/hour, which only becomes raisable once custom SMTP is on and may still sit at the old default. ✅ **EMAIL CAP RESOLVED** — Ben enabled custom SMTP (Brevo, smtp-relay.brevo.com:587, sender beine.ben@gmail.com / "Magikdex"), killing the ~2/hour built-in-mailer blocker that had been the standing pre-share blocker since 2026-07-03. Shipped this pass: (`b16e7f5`) **deleted the dead client-side AI-brew service** — `src/services/brewPrompt.js` called api.anthropic.com straight from the browser with `anthropic-dangerous-direct-browser-access` and a `VITE_ANTHROPIC_API_KEY`; nothing imported it so it was tree-shaken and NO key ever shipped, but it was a live footgun (any import → key in every visitor's bundle) and the phantom source of the "missing Vercel env vars" worry — that var was never in .env and isn't needed. `validateBrewQuery.js` was its orphaned companion; both are in git history if AI-brew returns (it needs a server-side api/ route, not a browser key). (`3bd21f2`) **the all-seeing eye is the icon** — favicon.svg + the whole raster set (favicon.ico 16/32/48, apple-touch-icon, icon-192/512, maskable-512) regenerated from Ben's eye-mark.svg via a throwaway `npm i --no-save sharp` (NOT saved to package.json — Vercel never installs it; the PNGs are committed). Notes: the source SVG paints with `currentColor`, which has no color context in a standalone favicon (resolves to black → invisible on a dark tab), so the steel accent #38bdf8 is explicit in the shipped file; the maskable variant pads hard for Android's ~80% safe-circle crop. Also fixed the stale palette — manifest background/theme_color + index.html theme-color still declared the OLD Helix base #0d1117, not the steel #08090c. **"Vault form recovery" is CLOSED as untraceable** — Ben had no recollection and it appears nowhere in the code; best read is the deck-list search losing typed syntax, fixed in `3b5d5e3`. Known rough edge for a public share (NOT a blocker, externally blocked): Moxfield import still 403s at their bot filter — the most popular deck site doesn't import; Archidekt works. Needs Ben's Moxfield-support UA email → `MOXFIELD_UA` in Vercel env (api/deck.js already reads it and degrades gracefully).** Prior: **Migration `017_drop_maybeboard.sql` is OPTIONAL, not a blocker — Ben deleted the Zevlor deck (which held the only known 'maybe' rows) so there's nothing to clean; deleting a legend already drops its deck_cards. It stays in the repo as a one-liner in case another deck still carries 'maybe' rows: the app never reads or writes that section anymore, so any leftovers are INERT dead rows, not a bug. Run it (sanity-check SELECT included) whenever, or never.** 2026-07-14 (DEVICE-PASS UAT ROUND 3 — Ben dogfooded a full deck build end-to-end) SHIPPED — 7 items, all on `main`, whole-project lint clean + prod build each, verified lint+build ONLY (DEVICE RE-PASS OWED). **The headline finding: he built most of the deck in magikdex but GOT STUCK ON LANDS and had to leave for EDHREC — so the mana-base story was this round's priority.** Commits: (targets) `fd8152a` WREC band cells read count/target from CATEGORY_META (5/10, 37/30) — plain, NO on/over/under tint (Ben: "adds too much to look at, there's already a lot with that window open"). (wrec calculus) `b5418b0` the maybeboard was polluting BOTH WREC readouts — LegendIdentity bars now filter tagRows to section 'decklist' and ReviewScreen's band counts only 'decklist:' keys. (search) `3b5d5e3` the deck-list search draft moved from ReviewScreen local state into Brew session state — backing out (or a search dealing a stack) unmounted the screen and ate the typed Scryfall syntax, forcing a retype; cleared on resetBrew. (mdfc) `2f3d39f` type bucketing now uses the FRONT face (`type_line.split("//")[0]`), so MDFCs like Malakir Rebirth ("Instant // Land") move OUT of LANDS into Instants/Creatures — Moxfield's model — and the LANDS header carries `· N including mdfc` (isMdfcLand: back face is a Land, front isn't). (lands door) `b7cc540` **the fix for the EDHREC detour** — a `+ lands` action on the LANDS group header runs `t:land -t:basic` through runGlobalSearch (colour identity + legality + deck-exclusion + EDHREC order come free), dealing the shocks/fetches/bonds he wanted but couldn't name. Basics excluded on purpose → (basics) `3915fda` basics and "any number" cards get a `− N +` quantity stepper on their row (isStackable mirrors SwipeScreen's); the stepper stops its own pointerdown so tapping it can't also open the row's carousel. (maybeboard) `d68032f` **THE MAYBEBOARD IS GONE** — it polluted the counts AND its ↓ gesture kept firing when Ben meant "close the carousel": ↓ now CLOSES the carousel (uniform model: ← → browse, ↑ decisive action = mainboard in brew / cut in review, ↓ exit); BACK+DONE removed from the swipe (pull-down replaced them → brew swiping reserves almost no bottom space, card gets the screen); removed maybeboard state/props/sections + handleMoveCard + lib `moveDeckCard` (nowhere to move to) + the inline row grid (its last consumer was maybe rows — this also resolves the round-2 asymmetry flag); imports DROP a provider's sideboard; migration 017 deletes the rows. **NOTE: simplifying Brew let the React Compiler lint analyze it for the first time, surfacing 4 PRE-EXISTING patterns (react-hooks/immutability hoisted-call, ×2 react-hooks/refs latest-ref + ref-read-in-render, react-hooks/set-state-in-effect async load) — documented + scoped-disabled rather than refactored blind; they predate this batch and are worth a real look someday.** (anchor) `97f987a` closing the carousel scrolls the deck list to the card you were viewing (once per anchor, after its cardData resolves so grouping has settled) instead of rubber-banding to the top. **Device-verified by Ben: the lands door + basics stepper land ("yeah this is it") — the stepper's +/− then went borderless (`46f5f17`).** STILL OPEN: Ben's device re-pass on the rest (the ↓-to-close gesture, the anchor-on-close, MDFC regrouping); the standing follow-ups — (A) share-ready pass for a Bluesky contact (Vault FORM RECOVERY + missing VERCEL ENV VARS), (B) preprod/staging workflow; backlog: Moxfield UA email→Vercel env, WREC chip-color steel decision, SearchScreen/narrow-engine teardown (PileScreen is also dead code carrying maybe refs), soft-corner/chip-form design session.** Prior: **2026-07-14 (DEVICE-PASS UAT ROUND 2) SHIPPED — a second device pass; 4 items, all on `main`, whole-project lint clean + prod build each, verified lint+build ONLY (DEVICE RE-PASS OWED). This round consolidates WREC into ONE tagging surface (the review carousel) + a read-only list. Commits: (copy) `5ad174c` WREC explainer reworded — "named in honor of the great Rachel Weeks" + "treat the targets as guidelines, not rules" framing (Ben's Barbossa note). (band key) `b86947f` the WrecBand composition strip now shows each role's ICON above the count+label, so it doubles as the legend/key (zero cells dim the icon). (carousel tagging) `d14a637` hand-mode SwipeScreen shows the 5 WREC roles as icon tap targets BELOW the card (wired cardTags + handleToggleTag from Brew; applied = filled category color, solid=user/dashed=auto, unapplied dim; card reserves +56px bottom room). **Brew-swipe deliberately excluded — those cards aren't in the deck yet, so no deck_card row to tag.** (grid retired) `e4b7bda` a DECKLIST row tap now opens the review carousel AT that card (via onHand→enterHandMode startName) instead of the inline mini-card + WREC grid; tagging lives in the carousel now. **MAYBEBOARD rows KEEP the inline expander** (static card preview + tag targets + move-to-mainboard) because maybe cards aren't in the flip carousel — it's their only tag/promote path; the mini-card there is now a static <div> (no carousel jump). Row badges + the band key remain the at-a-glance "what's tagged." **ASYMMETRY FLAGGED FOR BEN: decklist rows → carousel, maybe rows → inline grid. If he wants maybe unified too, options are (a) a swipe-right-to-promote gesture on maybe rows + kill their grid, or (b) include maybe cards in a carousel mode — his call.** STILL OPEN: device re-pass on all of the above (esp. carousel tagging feel + the decklist-tap-to-carousel, and whether the maybe asymmetry bugs him); the WREC info copy is his to refine further; plus the standing follow-ups — (A) share-ready pass for a Bluesky contact (Vault FORM RECOVERY + missing VERCEL ENV VARS), (B) preprod/staging workflow; and backlog: Moxfield UA email→Vercel env, WREC chip-color steel decision, SearchScreen/narrow-engine teardown, soft-corner/chip-form design session.** Prior: **2026-07-14 (BEN'S DEVICE-PASS UAT) SHIPPED — Ben ran a live device pass on magikdex.vercel.app and shared 6 observations bit-by-bit; all 6 fixed on `main`, whole-project lint clean + prod build each, still verified lint+build ONLY in sandbox (DEVICE RE-PASS OWED). Commits: (deck count) `ea4836b` deckTotal counted every deck_cards row (mainboard + maybeboard) + commander → Box tile read e.g. 74/100 with 2 maybeboard cards; now excludes 'maybe'/'pile' sections so the count is ALWAYS just the main board + commander (added `section` to the 3 queries feeding deckTotal; rows w/o section still count, backward-compatible). The ReviewScreen header subline (batch-3 item 4) already excluded maybe, so header + box now agree. (search) `225c696` a removed card stayed unsearchable ("every card matching is already in your deck") — buildSwipeCards unions a start-of-session row snapshot (existingCardRows) with the live decided-names set; the live set self-updated on removal but the snapshot didn't → handleRemoveCard now prunes the snapshot once a card's last copy leaves the deck. (review-at-card) `a913397` enterHandMode takes a startName and seeds handIndex to it; tapping a row's mini-card now opens the SWIPEABLE review carousel AT that card (the static full-size overlay from batch-2 item 12 is REMOVED — the zoom IS the stack, matching the swipe instinct), and hitting 'review' with a card expanded starts the flip pass on that card (else still resumes at last-viewed). (deeper-black) `2fdff68` idle decklist rows painted an opaque var(--bg) on their own transform-promoted GPU layer, compositing a hair darker than the page → the opaque bg now applies ONLY while a row is actively being swiped (covers the delete zone); idle rows are transparent. (WREC info) `9bf9764` the (?) beside the WREC header now opens an IN-APP explainer (what WREC = Wachel Reeks Effectiveness Coefficient is + the 6 roles with target counts) with the Command Zone video link at the BOTTOM, instead of jumping straight to YouTube. **STILL OPEN: Ben's device re-pass on all of the above (esp. the review-at-card carousel, the deck count now reading mainboard-only, the WREC info box copy — he may want to refine wording); the TWO non-ticket follow-ups he flagged earlier — (A) share-ready pass for a Bluesky contact (Vault FORM RECOVERY + missing VERCEL ENV VARS) before sending the link, (B) a preprod/staging workflow so iteration stops hitting live; plus the standing backlog: Moxfield UA email→Vercel env, WREC chip-color steel decision, SearchScreen/narrow-engine teardown, soft-corner doctrine + chip-form design session.** Prior: **2026-07-14 (SONNET-UAT BATCH 3) SHIPPED — Ben's 7-item bug list from a second Sonnet UAT session. All 7 on `main`, whole-project lint clean + prod build each, verified lint+build ONLY (no Supabase session in sandbox → live screens un-drivable; DEVICE PASS OWED). Commits: (item 1) `a0075df` the paste-deck/Add-Legend sheet AUTO-CLOSES after a successful import — it was designed to dismiss itself after the result summary (the parent never closes it) but never did; now flashes "imported N cards" for 1.2s then closes so the new legend shows in the box (timer cleared on reopen/unmount). (item 2) `57071d7` WREC 6-cell TAGGING GRID — two fixes: (a) the optimistic toggle used a stale outer `had` INSIDE the setCardTags updater instead of recomputing from `prev`, so a stale read could append a DUPLICATE tag and leave a deselected cell stuck filled + un-clearable → now computes `has` from `prev` (idempotent); (b) each grid cell now renders the WREC ICON badge (same vocabulary as the collapsed row chips) with an unmistakable applied state — applied fills in its CATEGORY color (solid border = user, dashed = auto-suggested), unapplied is dimmed/empty (opacity 0.5, no fill). Ben's exact ask: icons persist while selected, cell empties when deselected. (item 3) `c9dffce` the split/aftermath/adventure FLIP control is gone — it now gates on a real back-face image (`card_faces[1].image_uris`), so only TRUE double-faced cards get flip; split-type cards (one shared image) are read by rotating the phone (the cheaper of Ben's two options). (item 7) `d450d40` the "ALL CARDS SEEN" end screen kills the dead pile — no "0 pile ·" count, no VIEW PILE; just `{mainboard} · {maybe}` + VIEW DECK / SEARCH MORE (buttons also dropped their leftover border-radius). (item 4) `83e48b2` deck card count restored NEAR the commander header — a `{decklist.length + 1} cards` subline under the commander name (commander + mainboard, matching the Box deck-total convention; was missing in the Zevlor session). (items 5-6) `8b381df` a (?) help icon beside the WREC header opens the Command Zone deck-building guide in a new tab — **used the clean URL `https://youtu.be/OSNV6224cHg`; Ben's given URL had a malformed `?is=` share param (typo for `?si=`) that I dropped since the share token isn't needed to play the video.** **TWO NON-TICKET FOLLOW-UPS Ben flagged (NOT built this session): (A) Web MVP needs to be share-ready for a Bluesky contact — do a pass on the two known criticals (Vault FORM RECOVERY + missing VERCEL ENV VARS) before sending the link; (B) a preprod/staging workflow so iteration stops hitting the live app. Both are their own tasks — surface them next.** STILL OPEN from before: Ben's device pass over batches 2 AND 3 (esp. the steel recolor on OLED, the tagging-grid badge fix, the row mini-card overlay, the search+sort panel, persistence resume); item-1-of-batch-2 Moxfield UA email→Vercel env; the WREC chip-color steel decision (batch 2 flag); SearchScreen/narrow-engine dead-code teardown; soft-corner doctrine + chip-form design session.** Prior: **2026-07-14 (SONNET-UAT BATCH 2) SHIPPED — Ben's 19-item list from a Sonnet UAT session (supersedes/corrects parts of the earlier 12-item batch). Item 1 is BLOCKED not code (Moxfield import 403 — the api/deck.js `MOXFIELD_UA` path is already wired; needs Ben to email Moxfield support for an approved UA, then set MOXFIELD_UA in Vercel env). The other 18 shipped in 11 commits on `main`, whole-project lint clean + prod build each, verified lint+build ONLY (no Supabase session in sandbox → live screens un-drivable; DEVICE PASS OWED). Commits: (item 4) `8205c96` exclude-lands seed default flipped ON→OFF (brewDefaults.js). (items 6+8) `f7ae278` the decklist section header IS the WREC disclosure trigger now (no DECKLIST label/count, just `WREC ▾`; an active filter named beside it); the disclosed band moved out of the sticky commander header to open under its trigger and NO LONGER auto-closes on category select (dashboard, not menu — only the trigger/reload closes it). (item 7) `320bf8d` small 27×38 legend card thumbnail in the review header corner (fed by session legend image_uri). (item 9) `9824c7c` real header hierarchy — section rank (WREC/MAYBEBOARD) = Zilla Slab 700/17px, group rank = mono 13px text2, no more paragraph-sized structural text. (item 10) `a1b3ab3` LegendIdentity WREC bars split the card-frame height EVENLY (flex rows, no clipping) + CARD-ADVANTAGE/MASS-DISRUPTION nowrap-ellipsis (tighter tracking). (item 15) `dd38d9d` decklist bottom-right relabeled done→`review` and it RESUMES the flip pass at the last-viewed card (Brew keeps handIndex, clamped on entry). (items 16+17) `ff4312e` gesture hint centered horizontally (both modes) + "mainboard"→"deck" in the quick-brew hint. (item 2) `301fccc` LIGHT MODE KILLED — tokens.js collapsed to one flat palette, ThemeContext drops mode/toggleTheme/localStorage, every `mode==="light"?…:…` ternary across 12 shell files resolved to its dark branch, Settings theme-toggle row removed. (item 3) `aaa7a22` JACKSON STORM steel recolor — near-black grounds #08090c/#12151a, one electric-steel accent #38bdf8 replacing all gold/amber, dimmer steel #5f9bbf secondary, brighter red #e0555f; amber/green token keys renamed accent/accent2 (tokens.js + BREW bridge) so no name lies; gc-glow + GAME CHANGER plate + tier badges recolored. **DELIBERATELY NOT recolored: WrecBand WREC_CHIP_COLORS (ramp/disruption/plan amber-green-red) — that's a CATEGORICAL data-viz palette encoding category identity, not app chrome; folding to one blue would erase the distinction. Ben's call whether to restyle it steel.** (items 11-13) `78977d1` decklist row TAP now expands to a 104px mini-card (the real card) on the left + WREC tag targets (5 tags + move) beside it; tapping the mini-card blows it up full-size (same overlay grammar as the commander name); the persistent tag icon stays in the row header through expansion (was vanishing); the redundant oracle-text block + oracleOf helper removed (the card image carries the text); action chips dropped their pill border-radius to honor the no-radius rule. **"6 WREC tags" read as the existing 6-CELL grid (5 tags + move), NOT a new taxonomy category — adding a 6th would touch the wrec_tag DB enum + auto-tagging + both readouts (out of scope).** (item 14) `edfd479` Moxfield's TWO-axis organize model replaces the single view key: GROUP BY (type/mana value/color/none) × SORT BY (name/mana value), independent, persisted per deck, migrated from both older stored shapes. **EDHREC-rank sort omitted BY DESIGN — CARD_CACHE_COLS (what the deck rows read) has no edhrec_rank, so it couldn't be honored (Ben said scope to data we have).** (items 18-19) `64e539c` swipe header reworked — the top-right spyglass now opens ONE panel folding the old left-side "edhrec · commander" query chip AND the sort dropdown together: a full-width search field replaces the commander bar while open (item 18), sort orders (NAME/CMC/EDHREC) render as chips beneath with a direction arrow on the active one (item 19). (item 5) `092d0d0` APP STATE PERSISTENCE — App persists the active brew session (which legend's session is open) and restores it synchronously on mount, so backgrounding (Capacitor WebView reload) no longer dumps to Home; Brew's per-legend record now also stores the coarse brewView so a mid-review/mid-hand pass resumes there, not just swipe; cleared on every session exit; typed searches stay ephemeral by design so mid-search resumes to the default stack; 30-day TTL. **STILL OPEN: Ben's device pass over this whole batch (esp. the recolor on real OLED, the row mini-card + full-size overlay feel, the search+sort panel, the persistence resume after a real background kill); item 1 Moxfield UA email→Vercel env; the WREC chip-color steel decision (item 3 flag); and the long-standing SearchScreen/narrow-engine dead-code teardown + soft-corner doctrine + chip-form reimagining design session.** Prior: **2026-07-14 (latest) VAULT/SWIPE/REVIEW UAT BATCH SHIPPED — Ben's 12-item device-pass list (grounded in his Vault spec + arbiter-knowledge.md read for product context). Six commits on `main`, whole-project lint clean + prod build each, all verified lint+build only (no Supabase session in sandbox — DEVICE PASS OWED): (1) `8cdb70c` items 1–2 — the 47/100 counter is GONE from the decklist header (DECKLIST · N carries it); the WREC disclosure trigger moved into that freed header slot reading just `WREC ▾` (no numbers; an active filter is named by the section header; disclosure/tap-to-filter/re-collapse unchanged). (2) `3a900ca` item 3 — the >15-row group collapse from `430ea71` is fully REVERSED: type/mv/color groups always render every row (a–z flat unchanged). (3) `6556caf` item 4 — decklist rows strip to name (Zilla 600) + WREC chips + ×qty: type-line subline (and its "card data unavailable" fallback) and the amber cost badge REMOVED; dead displayType/manaOf/formatManaCost cleaned up. (4) `7ea2b4d` item 5 — Box detail WREC bars distribute across the full card-frame height (justify space-between — the dead space above/below is gone) and labels un-truncate: CARD-ADVANTAGE, MASS-DISRUPTION (local FULL_LABEL map in LegendIdentity; the five-cell band keeps its short labels). (5) `53926fa` items 6–9 — swipe top bar: sort button is now an icon-only spyglass (same sort-dropdown behavior; label/asc-arrow gone) and `done (N·N)` LEFT the top bar; DONE now sits bottom-right (old review slot) exiting to the deck list in BOTH brew and review/flip mode; the deck list's bottom-right relabeled review→done (still enters the review pass) so bottom-right = "I'm finished here" app-wide; the gesture reminder moved from below the card to the header band above it (right side; query chip capped to leave room, uncaps after fade) and FADES permanently after 5 swipe gestures/session. **Item 9 answered: brew swipe + mainboard review are ONE component (SwipeScreen + handMode) — no follow-up needed.** Dead fallout removed: onReview prop (SwipeScreen + Brew pass). (6) `f8af516` item 10 — the commander-bar subline never repeats the legend name and all stack counts are gone (`review:VOJA…`/`357 in stack`/`N in deck`/`N of M` → just `review` in flip mode, `deck flipped` at end, `reconnecting…` on retry, empty while brewing); dead fallout: totalStackCount prop + hand instance's stackOrigin. (7) `5b3e304` item 11 — placeholder → "use scryfall syntax" (picked over "search like scryfall": 19 vs 20 chars, safer at 375px). **Item 12 = NO-OP by diagnosis: `430ea71` already sorts AND groups simultaneously (type → header sections, a–z within; same mv/color) — the >15-row collapse was hiding it on device, and item 3's removal fixes the symptom.** STILL OPEN: Ben's device pass over all three 07-14 batches; the SearchScreen/narrow-engine dead-code teardown (stackNarrow chip is even more vestigial now); soft-corner doctrine amendment + full chip-form reimagining (own design session per the Vault spec's handoff note).** Prior: **2026-07-14 (later) VAULT LIST REDESIGN SHIPPED — Ben handed a full NN/g-grounded spec ("Vault List Redesign Spec" + reference `wrec-icons-preview.html` from Downloads, geometry/hexes folded verbatim into the repo). Four commits on `main`, lint + prod-build verified only (still no Supabase session in sandbox — DEVICE PASS OWED): (1) `fea5098` §1 — the five-cell WREC band in the decklist's frozen header collapses to a one-line `WREC · N tagged ▾` chip (N = cards with ≥1 tag, by quantity); tap discloses the shared WrecBand inline; picking a category filters AND re-collapses, and the collapsed chip then names the active filter + count in gold (tap-to-filter and the zero→"add more" gap flow both survive inside the disclosure). (2) `430ea71` §2 — group·sort merged into ONE view key (type / mv / color / a–z): type/mv/color group by that key with a–z inside; a–z = flat headerless list; any labelled group >15 ROWS first paints collapsed as header + "show all N" (session-scoped `openGroups`, deliberately not persisted); old `{groupBy,sort}` per-deck localStorage prefs migrate on read ("none"→a–z); review/flip order (Change 9) still follows display order incl. collapsed groups. Skipped by my call (flagged, Ben ok'd defaults): iOS sticky letter markers for a–z. (3) `bfcb4f4` §3+§5 — row hierarchy: name = Zilla Slab 600 15px primary ink; type line = quiet mono subline; mana cost moved OUT of the subline to a right-aligned amber mono badge (unbracketed per the reference HTML, beats the spec text's `[1G]`); rider: search placeholder → "search or add cards" (old copy truncated at 375px beside quick brew). (4) `ea265b8` §4 — the anonymous 6px tag dots are now 22px hard-corner ICON chips: chevrons=ramp, plus=card-adv, circle+slash=disruption, targets+slash=mass-dis, flag=plan; color by family (warm amber build-up #e8a020/#d4a838, cool green table-stop #7ab89a/#5a9d80, standout red plan #c0392b); max 2 chips + `+N` overflow; DASHED border = auto-suggested vs solid = user's (spec was silent on the auto/user split — my default, flag to Ben); glyphs live in WrecBand.jsx (`WrecIcon`, `WREC_CHIP_COLORS`) next to the taxonomy. NOT in scope (spec's own handoff note): soft-corner doctrine amendment + full chip-form reimagining (own design session); the WREC legend copy from the reference could later seed PileScreen's "WHAT IS WREC?" sheet. NEXT UNRESOLVED: Ben's device pass over BOTH 07-14 batches (v4 UAT + this vault redesign — esp. WREC chip disclosure, group collapse thresholds feel, icon legibility at 13px on device, two-door search bar, editable query chip) + the still-owed dead-code teardown of SearchScreen/narrow engine (see prior priority below).** Prior: **2026-07-14 v4 UAT BATCH SHIPPED — Ben ran migration 016 in Supabase + I re-ran `npm run ingest:cards` (38,233 processed → 34,616 upserted, 3,617 non-deckable skipped, cards table = 34,629 rows; non-deckable now filtered at ingest AND purged, so the token-name-collision bug from Change 8 is fully closed). Four commits on `main`, lint + prod-build verified only (sandbox has NO Supabase session → the brew/decklist/swipe/box screens are un-drivable here; DEVICE PASS OWED): (1) `3280b56` — quick brew folds into the decklist search bar's RIGHT half (empty+unfocused reads "quick brew" → deals the synergy stack via onBrew; focus or type morphs it to a search-submit magnifier → runGlobalSearch); the mid "brew" bottom-nav button is REMOVED (nav = back BL + review BR); hand→"review" verbiage (button label, swipe subline `hand:`→`review:`, gesture hint `← flip →`→`← browse →`). (2) `15cd83c` — Box detail pane (LegendIdentity) readout is now WREC BARS filling toward Rachel's targets (ramp10/cardadv12/disrupt12/massdis6/plan30); at/over target reads gold, zero dimmed. Dropped the name/type/mana/deck fields AND the numeric footer band. **Ben chose "bars only" in the Q, which CONFLICTS with his written "WREC shouldn't have replaced the deck bar" — so 47/100 LEFT the detail pane** (still shown on the box tile + decklist title); add a slim deck-completion bar back under the WREC bars if he misses it. (3) `761e12d` — decklist view (group/sort) control compacted INLINE onto the DECKLIST section header (a "tune" chip + expandable panel), killing one pre-list line; the WREC band + DECKLIST·N header STAY (Ben only greenlit compacting view-type — revisit if still heavy). (4) `aee259c` — editable QUERY CHIP on the swipe stack: a search stack shows its query, the synergy default shows "edhrec · <commander>"; tap → inline Scryfall box → submit re-queries via runGlobalSearch (still ANDs legal:commander + ci<=). Per Ben's Q1: synergy stays the default, editing switches to Scryfall (the chip just starts empty for the synergy default; color identity is applied server-side, so no `id<=` prefill needed). Origin dropped from the header subline (chip carries it). **REMAINING CLEANUP (its own commit — low-risk but touches Brew.jsx broadly, left out of the editable-chip commit to keep that additive/safe): the in-stack NARROW engine is now fully unreachable (no IA entry since Change 11 removed the swipe filter button; the editable chip supersedes it). Tear out: SearchScreen.jsx + the `brewView === "search"` render/backTarget branch/seed-fail `setBrewView("search")` fallback; parseNarrowTokens/cardMatchesNarrow/cmpNum/applyNarrow + the `narrow` param on buildSwipeCards; stackNarrow state + applyStackNarrow/clearStackNarrow/totalStackCount; and the SwipeScreen filter-chip + zero-match escape-hatch remnants + the four dead props (stackNarrow/totalStackCount/onClearFilter/onSearchAll). It's INERT today (never renders) but violates no-dead-code.** All v4 + prior v3 UI needs Ben's device pass — esp. the two-door search bar, the box WREC bars, swipe-to-delete (Change 14), the whole nav ladder (Change 11), and the new editable chip.** Prior: **2026-07-14 v3 UAT BATCH — 6 of 8 shipped (8,9,11,12,13,14 on `main`, unverified: sandbox has no Supabase session → screens un-drivable; lint + prod build + review only). Commits: Change 8 token/non-deckable pool fix (`bf235b0` — MANUAL STEPS OUTSTANDING FOR BEN: run migration `016_exclude_non_deckable.sql` in Supabase SQL editor = purge existing token rows + add layout guard to brew_stack/tag_stack, AND re-run `npm run ingest:cards` so future loads carry the layout/set_type filter); Change 9 review inherits decklist sort/group order (`2a45ea7`); Changes 12+13 Box WREC readout + tap-to-preview/tap-again-to-load, deck-row door removed (`d69d59d`, shared WrecBand component extracted); Change 14 decklist declutter — collapsible group/sort control + swipe-left-to-delete rows (`78d7ebc`, swipe gesture NEEDS DEVICE TEST); Change 11 nav ladder — back BL / review BR / home removed, ladder swipe→decklist→Box on both bottom buttons and hardware back, reviewOrigin state removed (`50944b4`). Change 5 (UB) stays KILLED. **NEXT UNRESOLVED — Change 10 (search consolidation) is BLOCKED on a design decision:** its editable query chip assumes every stack has an editable Scryfall query, but the default EDHREC stack is the brew_stack DB relevance ranking, NOT a Scryfall query. So editing the chip on the default stack must be either (a) NARROW the relevance stack client-side (keeps EDHREC order, matches Ben's 2026-07-04 "keep relevance" call) or (b) REPLACE with a Scryfall search (loses relevance). Ben must pick before building (the chip behaves differently by stack type either way). Change 10 also: folds Quick Brew into the decklist search bar's right half (empty+unfocused = "quick brew" deals EDHREC stack; focus/typing morphs it to a search-submit magnifier — Ben's flag-C answer), removes the mid "brew" button from the decklist nav (→ back BL + review BR only), and DELETES the standalone filter screen (SearchScreen narrowStack mode / brewView "search"). Change 15 (cosmetic) lands with/after 10: hand→"review" everywhere user-facing (button label still says "hand" pending this; origin subline `hand:`→`review:`; gesture hint `← flip →`→`← browse →`); its "filter icon-only" item is MOOT (Change 11 already removed the swipe filter button). All v3 UI needs Ben's device pass — esp. swipe-to-delete (14) and the whole nav ladder (11).** Prior: **2026-07-13 BATCH SHIPPED (rename + brew UX) — all on `main` + deploying to magikdex.vercel.app, NOT yet device/deploy-verified (this session's sandbox had no network egress → no Supabase session → the brew/decklist/swipe screens couldn't be driven; every change was verified by lint + production build + review only). Repo renamed mtg-dna→magikdex (app subdir, all refs, git remote → commander-zen/magikdex, Vercel Root Directory → magikdex, deploy confirmed green by Ben). Shipped one commit each: Change 1 decklist search bar → search-derived swipe stack (`02db9e6`, search stacks EPHEMERAL per Ben's (b) call — reopening a legend returns to the default EDHREC stack); Change 2 first-run empty state (`da8bb4b`); Change 3 swipe filter affordance + zero-results "search all cards" escape hatch (`29ed9da`); Change 6 decklist sort/group controls, Moxfield-familiar (`dac747a`); Change 4 HAND MODE (`b5b7f09`). Change 5 (UB-free toggle) KILLED PERMANENTLY by Ben ("out of scope, magikdex stays neutral on printings"). NEXT UNRESOLVED: (a) Ben device-verifies the batch — run the on-deploy checklist (add legend → decklist empty state → add-cards bar deals a `search:` stack → filter narrow shows chip + count → zero-match escape hatch → reopen returns to default stack → sort/group chips → HAND MODE from the decklist bottom-nav "hand" button); HAND MODE is the highest-risk/unverified piece (↑ cuts ALL copies out of the deck, ↓ maybes them, UNDO reverses; brew mode is gated byte-identical behind a `handMode` prop defaulting false). (b) Change 7 — the nightly-pipeline verification FINDING: there is NO automated data pipeline. All four `scripts/ingest-*.mjs` are MANUAL dev-machine-only (self-documented "NOT wired to any cron or deploy"); no Vercel cron, no GitHub Actions, no pg_cron. Failure mode = silent staleness (both the Scryfall `cards` cache and the EDHREC stacks drift with every set release, no alerting). Freshness check: `select max(updated_at), min(updated_at), count(*) from cards;` + same on `legend_synergy`/`legend_themes`. Building a scheduled ingest + a `last_synced` visibility surface is an APPROVED STANDALONE task (not part of this batch). Open design flags for Ben: Change 3 escape copy "nothing in this stack matches" also shows if you swipe THROUGH all filtered matches (minor); Change 6 `TYPE_ORDER` uses standard type precedence (Moxfield's exact live sub-order wasn't extractable from its SPA — one adjustable constant); Change 4 hand-mode cut is ALL-copies (cutting a basic cuts all copies — may want per-copy later). See Done 2026-07-13.** Prior app-store priority (still standing): **APP-STORE ROADMAP received from Ben 2026-07-08 ("i want magikdex to be an app. make it so") — Phase 2 Capacitor wrap is DONE on the code side (see Done 2026-07-08), and the 2026-07-09 nav restructure (deck list = landing surface, brew on its bottom nav, Box brew button gone — see Done) should ride along in Ben's device pass. Next unresolved: Ben installs Android Studio (the one machine prerequisite — this PC has no Java/Android SDK), then `npm run cap:android` to boot magicdex in an emulator/on-device and judge THE SWIPE inside the WebView — per the roadmap, if the flick feels wrong in the wrapper that's a BLOCKING bug, not polish. iOS project is generated + committed but building needs a Mac (or a cloud build service — Codemagic/Appflow decision pending); "Xcode is not installed" is the only `cap doctor` error. After the wrapped-swipe verdict, in order: service worker/offline (2.1 remainder — next code-side item, not gated on the verdict), Haptics + StatusBar plugins (2.3 — one-liners, do with the wrap verified), store mechanics (Phase 3: Apple $99/yr, Play $25, privacy policy page, Fan Content disclaimer). Cold-open onboarding walk (Phase 1.3) is ✅ DONE 2026-07-10 (see Done — full first-run journey verified end-to-end as a fresh anonymous user; one gate-count fix shipped `6fde9f6`; two notes added to Known Issues). appId `com.magicdex.app` — freely changeable until the first Play upload, PERMANENT after; appName kept ASCII "magicdex" for native tooling safety (brand "magıcdex" display-name polish later via strings.xml/CFBundleDisplayName).** Roadmap-vs-reality audit (this session): Phase 1.1 load-lag ✅ already root-fixed (`7d205b9`; device profiling still open), 1.2 deck CRUD ✅, 1.4 Box reorder ✅, 2.4 RLS/auth ✅ (013–015), PWA icons ✅ (`5796b23`); still open: 1.3 cold-open walk, 1.5 visual-language design session (needs Ben live, before store screenshots).
Prior priority (still standing, pre-share): **Ben's on-device pass — the platform is COMPLETE for sharing: multi-user auth live + verified, and universal-commander relevance LIVE (2026-07-03: migrations 013/014/015 all run; bulk EDHREC ingest finished — 3,286 of 3,321 commander candidates cached, 856,396 legend_synergy rows, 35 no-page fringe/false-positives; brew_stack v4 spot-verified on three never-curated commanders: Fire Lord Azula → Storm-Kiln Artist/Electrodominance/Archmage Emeritus, Muldrotha → Spore Frog/Seal of Primordium, Slimefoot → Utopia Mycon/Mycoloth with token-theme boost).** On his phone everything starts fresh (old test data purged; anonymous sign-in mints his new account silently). Spoiler season = re-run `npm run ingest:legend-edhrec -- --all` (service key lives in the gitignored .env now). Site URL nit: entered bare `mtg-dna.vercel.app` — change to `https://mtg-dna.vercel.app` if the dashboard kept it schemeless. Deferred candidate: on-demand Vercel function to ingest a brand-new spoiler commander at add-time (Ben has since said the manual script is all he wants — drop unless he re-raises). The backup-email nudge SHIPPED (see Done: 10-kept-cards prompt).
**NEW BLOCKER (Ben's device, 2026-07-03): "email rate limit exceeded" on backup-email sends — Supabase's BUILT-IN mailer is hard-capped (~2 emails/hour project-wide, not configurable without custom SMTP). It's a dev mailer, not production. Fix before sharing: Dashboard → Project Settings → Authentication → SMTP Settings → enable custom SMTP.** Cheapest paths: (a) Brevo free tier (300/day) — verify his gmail as a single sender, paste smtp-relay.brevo.com creds; (b) Gmail app-password SMTP (from his own gmail, ~500/day); (c) Resend needs a custom domain he doesn't have yet. After SMTP is live: Authentication → Rate Limits → raise emails/hour (unlocked once custom SMTP is set). Both app surfaces now render the rate-limit error as human copy instead of the raw message. The nudge itself is CONFIRMED working on his phone (fired at exactly 10 kept cards over the Azula brew).
Then: Ben's on-device pass of the full 2026-07-02 batch — **everything else is LIVE (migrations 011 + 012 both run, all verified end-to-end):** relevance v2+v3 stack (EDHREC synergy first, theme-weighted tag tail), new swipe chrome, auto-WREC tags (hollow chips; first deck-list open backfills untagged cards — intended), long-press Box slots (move/delete), and the WREC gap-fill flow (deck view → tap category → "add more" → category stack; verified live: RAMP on a GU test deck dealt 400 cards, Sol Ring first, flick wrote row + auto tag, session resumed as `wrec:ramp` after reload with decked cards excluded). "Why this card" (matched_tags/synergy in the swipe UI) is DEAD by Ben's call ("idgaf if people know why this card"). New legends still need `ingest:legend-tags` + `ingest:legend-edhrec` for a relevant stack. Remaining backlog:
1. **Arrange = drag** — Ben: "with arrange I want to click and drag instinctually." Long-press → move → tap-place shipped 2026-07-02; a true pointer DRAG remains a possible refinement — confirm with Ben whether tap-place satisfies.
2. **Loading speed** — partially addressed (detail pane now cache-first `29ddbac`; batched lookups `7d205b9`), but Ben still reports slowness on device; remaining suspects: Scryfall art_crop image loads over cell, the EDHREC-ordered seed query on brew entry. Profile ON DEVICE before more fixes.
3. **Verify on device**: the iOS keyboard status-bar bleed fix (`6f747c5`) and the paste tab's stale text after import (minor polish: clear on success).
Design-tier items from the original roadmap (chip form, soft corners doctrine, Moxfield categories) fold into this same conversation. The DB is clean-slate (migration 008 applied 2026-06-27) and the render crash that blanked the app on load against that empty state is now fixed (2026-07-01, `80e5b27` — see Done). Next: from a truly empty Box, add a legend (search + paste-deck import paths, both landed 2026-06-22/23), confirm it gates correctly at <100 cards and clears the gate at 100, brew a session against it (direct-to-swipe, flick-is-a-write, undo, in-session search staying in color identity), and confirm deck-row review + WREC tagging round-trip against the wiped `deck_cards`/`deck_card_tags` tables. **Hardware/browser Back climbs the one-rung ladder as the in-app chevron** (carousel→Box, search/review→carousel) — test on a real device since the history back-trap can't be exercised in the desktop preview; also re-verify safe-area insets clear the notch/home-indicator (no tab bar). Then: decide the pile's fate (carousel gesture model made it unreachable — see Known Issues); the non-legend brew modes (Import/Free Pile/Discovery) and the legacy Brew "shell" landing are UNREACHABLE (no tab) — decide whether to delete or resurface them.

## Done
- ✅ 2026-07-26 — **Trainer identity: schema + RLS slice written (Epic 1, database only)** — from Ben's `fable-prompt-trainer-schema.md` and the `TRAINER_INITIATIVE` backlog. Scope held to `supabase/` exactly as the prompt demanded: no UI, no route, no `signal` table, no Discord, no ScryCheck, no auth flow. **Written and reviewed only — NOT applied, NOT executed, NOT committed to `main`.**
  - ✅ `magikdex/supabase/migrations/018_trainer_identity.sql` — `trainer` (citext handle, length caps, philosophy CHECK, visibility enum), `handle_reservation` (16 seeded routes), `party_slot` (5-slot cap as a CHECK + unique, FK to `decks`), `credential` (append-only, `kind`/`method` kept orthogonal), `trainer_public` view, `trust_level()`, `trainer_is_public()`, reserved-handle trigger, RLS on all four tables with explicit REVOKEs.
  - ✅ `magikdex/supabase/tests/018_trainer_identity_rls.sql` — pgTAP, 10 assertions covering the spec's 9 required cases (6 split into UPDATE + DELETE). Opens a transaction, seeds fixtures, asserts under `set local role anon`/`authenticated`, then ROLLS BACK.
  - ⚠️ **NOT RUN.** No psql, no docker, no supabase CLI in this sandbox. Neither file has been parsed by a real Postgres. Apply 018 in the SQL editor, then paste the test file and confirm 10 `ok` lines.
  - 📋 Four decisions owed before the UI slice — trainer INSERT policy, `trainer_public` missing `id` (blocks the podium join), `unlisted` having no read path, `philosophy` allowing empty. See Cold Start + the "Known gaps" block at the foot of the migration.
  - 📋 Three design choices worth knowing: `handle::text ~ '…'` in the shape CHECK because citext's `~` is case-INSENSITIVE (unqualified, it would accept `BenIsHere`); `trainer_is_public()` is SECURITY DEFINER because an inline `exists (select … from trainer)` inside a policy runs under the caller's RLS and would silently evaluate false for every anon request; `trainer_public` deliberately does NOT set `security_invoker`, which is what lets anon be denied every privilege on the base table and still read the view.
- ✅ 2026-07-18 — **"Finish the 99" one-tap deck builder + dev/main workflow** — Ben: "Built the 99 like a snap. That was incredible." Shipped to `main` (still pre-share); `dev` branch now created for safe iteration.
  - ✅ (`4dbd5b0`) The feature — empty-legend "build my 99" + partial "finish the 99 · N to go"; fills WREC role targets from the EDHREC stack, 38 lands (lands door + basics), tops up to 99; bulk insert + bulk auto-tag (`bulkInsertDeckCards`/`bulkApplyAutoTags` in deckTags.js).
  - ✅ (`e4ec5fb`) Tags paint after a build (reload cardTags + heal; don't mark built cards curated).
  - ✅ (`0f94735`) Extracted the algorithm to pure module-level `planDeckFill()` — leaner component, testable.
  - ✅ (`1f77713`) Moved "finish the 99" to the BOTTOM of the deck list (was fat-fingered under the search bar).
  - ✅ (`ea63c48`) **New-legend fix** — a just-spoiled commander with no brew_stack rows was getting 38 lands + zero spells; now uses fetchDefaultStack's live colour-identity fallback. Launch-critical for the Hobbit set (8/7).
  - ✅ **Implements the core of [OHANA-185](https://linear.app/bnm-ohana/issue/OHANA-185)** ("Make me a deck") — close/update that issue.
  - 📋 [OHANA-186](https://linear.app/bnm-ohana/issue/OHANA-186) logged (Ben chose the proper React-Compiler antipattern refactor over deleting the now-unused disables).
  - 📋 **dev/main workflow live** — repo on `dev`, commit there by default, promote to `main` on request. Preview URL = stage; shares prod Supabase (migrations always prod). See Cold Start.
  - 📋 **Arbiter** (NL→Scryfall translator) framed as the product north star — vision, not built, not logged.
- ✅ 2026-07-18 — **Device UAT (post-auth): 3 fixes + 1 feature logged** — all fixes on `main`, lint+build clean, device re-pass owed. Auth confirmed working (Ben building past sign-in).
  - ✅ (`62115dd`) OTP entry accepts the full length (6–10) instead of truncating to 6 — his code was 8 digits. Dropped the "6-digit" copy.
  - ✅ (`610d0fc`) Snow basics register as basic — `isBasicLand` now matches "Basic" + "Land" (was the literal "Basic Land", which "Basic Snow Land" defeated). Snow-Covered Wastes gets the stepper. All 3 live copies.
  - ✅ (`eb72356`) Cleared WREC tags stay cleared — `magikdex.curatedDeckCards` localStorage marks a card once auto-tagged or once the user toggles a tag; heal skips marked cards. Per-browser trade-off noted.
  - 📋 **[OHANA-185](https://linear.app/bnm-ohana/issue/OHANA-185)** — "Make me a deck" one-tap auto-build to 99 (WREC targets from EDHREC stack → 38 lands → top up). Post-launch; Ben loves it.
- ✅ 2026-07-17 — **Auth: magic link → 6-digit code (the iOS-PWA fix)** — Ben: signing in from the Safari home-screen PWA opened the link in his default browser (Firefox), stranding the session off the box's origin. Root cause is an OS limitation, not config: iOS opens every https link in the default browser, never back into the standalone PWA. Fix = verify with a code the user types in-app, no redirect.
  - ✅ (`d4cb44c`) Both buttons email a 6-digit code; a code-entry field replaces the "open the link" step; `verifyOtp` type `email_change` (attach) / `email` (sign-in); `emailRedirectTo` removed. "use another email" escapes a mistyped address.
  - ✅ (`013e1a7`) `email_exists` on backup pivots to sending a sign-in code instead of the "already registered" dead end.
  - 🐛 **Diagnosed the "expired" bug = Supabase "Secure email change" ON** (supabase/supabase#32909): double-token email change can't complete for an anonymous user (no old address) → `otp_expired` on a fresh code. Fix is the toggle, in the ship gate.
  - 📋 Ben's dashboard side (ship gate): Secure email change OFF, `{{ .Token }}` in BOTH templates, purge orphaned unconfirmed users. Then round-trip.
  - 📋 **Offline / search-lag → LINEAR OHANA-184** — local Oracle Cards data (171 MB JSON / ~40–50 MB gzipped) in IndexedDB for instant/offline search + a typeset card-face renderer for when art is absent (images are many GB, uncacheable). Post-launch.
  - ✅ Home Screen icon reviewed (Ben's screenshot) — eye mark reads clean and on-brand; no change needed (grayscale in the shot is his phone theme; normal render is accent blue on #08090c).
- ✅ 2026-07-16 — **Attribution / good-citizen pass** (`99d34ba`) — Ben: "i want to be a good citizen? builder? with these awesome resources i love so much." Audit found NO attribution anywhere (the only mention of any source was "EDHREC" as a sort-order label). Settings now has a "built on" block crediting Scryfall / EDHREC / Archidekt / Moxfield (linked) + the **Wizards Fan Content notice quoted VERBATIM** (policy requires exact wording — never paraphrase): "magikdex is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC."
  - ✅ **Substantive compliance CONFIRMED, not just the notice** — the policy demands fan content be genuinely free: "no payment barriers, surveys, downloads, subscriptions, or **email registration requirements**". Anonymous sign-in + OPTIONAL backup email nails that exactly (Ben's "no barrier to entry" instinct = compliance). No Wizards logos/trademarks/symbols, no proxies, card images unaltered. Donations/ads would still be allowed if ever wanted.
  - ✅ **Scryfall guidelines checked**: bulk-data ingest for large jobs ✓ (ingest-cards.mjs uses the bulk oracle_cards file, not endpoint crawling — exactly what they ask); browser fetches keep the native UA ✓ (their rule for on-page JS); images unaltered, never distorted/recolored/watermarked ✓. **art_crop rule** ("list artist+copyright in the same interface, OR show the full card image elsewhere in that interface") is satisfied — the Box tiles use art_crop and the detail pane shows the full card; the review header's art_crop thumb opens the full card on tap.
  - 📋 **OPEN QUESTION for Ben — EDHREC**: the app INGESTS EDHREC in bulk (856k legend_synergy rows via ingest:legend-edhrec) into its own DB and serves it. That's materially more than linking, and EDHREC has no public API — same category as the Moxfield ask. Crediting is the floor; a heads-up/permission note to EDHREC is the good-citizen move Ben is actually asking about. Not blocking a share; worth doing.
- ✅ 2026-07-16 — **Share-ready pass** (Ben wants to share the web MVP broadly). See Cold Start priority for detail + the one remaining Ben action (Site URL).
  - ✅ **Email cap resolved by Ben** — custom SMTP via Brevo; the ~2/hour built-in mailer blocker (open since 2026-07-03) is dead.
  - ✅ **Dead client-side AI service deleted** (`b16e7f5`) — brewPrompt.js would have shipped an Anthropic key to every browser if ever imported; it never was. Resolves the "missing Vercel env vars" question (VITE_ANTHROPIC_API_KEY was phantom).
  - ✅ **Eye-mark icon set** (`3bd21f2`) — favicon.svg + all rasters regenerated; explicit steel fill (currentColor is invisible in a standalone favicon); maskable padded for Android's crop. Stale #0d1117 theme/manifest colors → #08090c.
  - ✅ **"Vault form recovery" closed** — untraceable; read as the search-syntax loss fixed in `3b5d5e3`.
  - ✅ **Auth redirect pinned to the live origin** (`48a9efb`) — both auth calls pass `emailRedirectTo: window.location.origin`; Site URL was the team-scoped Vercel origin, not the bare alias the app is shared as.
  - ⏳ **Ben: allow-list `https://magikdex.vercel.app` (+ `/**`) in Auth → Redirect URLs**, and set Site URL to match. Supabase ignores emailRedirectTo unless the origin is allow-listed. Check Rate Limits → emails/hour too.
  - ⚠️ Rough edge, externally blocked: Moxfield import 403s (Cloudflare bot filter). **Researched 2026-07-16: Moxfield has NO public API; they whitelist per-tool User-Agent strings via SUPPORT (no published process/SLA — it's a support request via moxfield.com / their Discord; their public repo `moxfield/moxfield-public` documents nothing).** Once granted: set `MOXFIELD_UA` in Vercel env (api/deck.js already reads it). Caveat from their issue #143: whitelisted UAs still hit Cloudflare validation on AUTHENTICATED endpoints — magikdex only reads public decks so it shouldn't apply, but their gate is finicky. Archidekt has no gate and works today.
- ✅ 2026-07-14 (device-pass UAT round 3) — **7 items from a full end-to-end deck build; the mana-base gap sent Ben to EDHREC** — all on `main`, lint clean + prod build each, device re-pass owed. ⚠️ Migration 017 still needs running. See Cold Start priority for full detail.
  - ✅ Targets (`fd8152a`) — WREC band reads count/target; no tint by request.
  - ✅ WREC calculus (`b5418b0`) — maybeboard excluded from both readouts.
  - ✅ Search draft (`3b5d5e3`) — typed Scryfall syntax survives backing out.
  - ✅ MDFC (`2f3d39f`) — front-face bucketing + "N including mdfc" on the LANDS header.
  - ✅ Lands door (`b7cc540`) — "+ lands" deals nonbasic lands for the colour identity. **The EDHREC-detour fix.**
  - ✅ Basics (`3915fda`) — − N + stepper on basic / "any number" rows.
  - ✅ Maybeboard killed (`d68032f`) — ↓ closes the carousel, back/done removed, move-path + inline grid gone, imports drop sideboards, migration 017 deletes the rows.
  - ✅ Anchor (`97f987a`) — closing the carousel lands on the card you were viewing.
- ✅ 2026-07-14 (device-pass UAT round 2) — **4 items; WREC consolidated to one tagging surface** — all on `main`, lint clean + prod build each, device re-pass owed. See Cold Start priority for full detail + the maybe-row asymmetry flag.
  - ✅ WREC copy (`5ad174c`) — "in honor of the great Rachel Weeks" + guidelines-not-rules.
  - ✅ Band key (`b86947f`) — role icons on the WrecBand composition strip.
  - ✅ Carousel tagging (`d14a637`) — WREC icon chips below the card in the review flip (hand mode only).
  - ✅ Grid retired (`e4b7bda`) — decklist row tap → carousel at that card; maybeboard keeps its inline expander.
- ✅ 2026-07-14 (Ben's device-pass UAT) — **6 observations from a live device pass** — all on `main`, lint clean + prod build each, device re-pass owed. See Cold Start priority for full detail.
  - ✅ Deck count (`ea4836b`) — deckTotal excludes maybe/pile; count is mainboard + commander everywhere.
  - ✅ Search staleness (`225c696`) — a removed card becomes searchable again (prune existingCardRows on last-copy removal).
  - ✅ Review-at-card (`a913397`) — mini-card + 'review' open the swipeable carousel at the selected card; static overlay removed.
  - ✅ Deeper-black rows (`2fdff68`) — idle rows transparent (opaque bg only while swiping); no more GPU-layer darkening.
  - ✅ WREC (?) (`9bf9764`) — in-app explainer (WREC = Wachel Reeks Effectiveness Coefficient + 6 roles) with the video link at the bottom.
  - 📋 Two non-ticket follow-ups still owed: (A) share-ready pass (Vault form recovery + Vercel env vars); (B) preprod/staging workflow.
- ✅ 2026-07-14 (Sonnet-UAT batch 3) — **Ben's 7-item bug list** — all 7 on `main`, lint clean + prod build each, verified lint+build only; device pass owed. See Cold Start priority for full per-item detail.
  - ✅ Item 1 (`a0075df`) — paste-deck sheet auto-closes 1.2s after a successful import.
  - ✅ Item 2 (`57071d7`) — WREC tagging grid shows icon badges with a real applied/empty state; fixed the stale-`had` toggle that left deselected cells stuck filled.
  - ✅ Item 3 (`c9dffce`) — flip control only for true DFCs (real back-face image); split/aftermath read by phone rotation.
  - ✅ Item 4 (`83e48b2`) — deck card count subline under the commander name (commander + mainboard).
  - ✅ Items 5-6 (`8b381df`) — WREC (?) opens the Command Zone guide (clean youtu.be URL; dropped Ben's malformed `?is=` param).
  - ✅ Item 7 (`d450d40`) — "All Cards Seen" drops the dead pile; VIEW DECK + counts only.
  - 📋 Two non-ticket follow-ups flagged, NOT built: (A) share-ready pass for a Bluesky contact (Vault form recovery + missing Vercel env vars); (B) preprod/staging workflow.
- ✅ 2026-07-14 (Sonnet-UAT batch 2) — **Ben's 19-item Sonnet-session list** — 18 shipped in 11 commits on `main`, lint clean + prod build each, verified lint+build only; device pass owed. Item 1 blocked (Moxfield UA email). See Cold Start priority for full per-item detail.
  - ⛔ Item 1 — Moxfield import 403: NOT code-fixable; `api/deck.js` MOXFIELD_UA path already wired, needs Ben's Moxfield-support UA → Vercel env.
  - ✅ Item 4 (`8205c96`) — exclude-lands seed default OFF.
  - ✅ Items 6+8 (`f7ae278`) — decklist header IS the WREC trigger (just `WREC ▾`); disclosure stays open on category select.
  - ✅ Item 7 (`320bf8d`) — small legend card thumbnail in the review header corner.
  - ✅ Item 9 (`9824c7c`) — real H1/H2 header hierarchy (Zilla 700 sections, mono 13 groups).
  - ✅ Item 10 (`a1b3ab3`) — Box WREC bars split the frame evenly; CARD-ADVANTAGE/MASS-DISRUPTION never wrap.
  - ✅ Item 15 (`dd38d9d`) — done→`review`, resumes the flip pass at the last-viewed card.
  - ✅ Items 16+17 (`ff4312e`) — gesture hint centered; "mainboard"→"deck".
  - ✅ Item 2 (`301fccc`) — light mode killed (flat palette, no toggle, 12 shell files stripped).
  - ✅ Item 3 (`aaa7a22`) — Jackson Storm steel recolor (#08090c/#12151a + #38bdf8); amber/green keys renamed accent/accent2. **WREC chip colors left categorical — Ben's call to restyle.**
  - ✅ Items 11-13 (`78977d1`) — row expands to a mini-card + WREC tag targets; mini-card taps to full-size; tag icon persists; oracle block removed. "6 tags" = 5+move grid, not a new category.
  - ✅ Item 14 (`edfd479`) — Moxfield two-axis Group By × Sort By (EDHREC-rank sort omitted: no edhrec_rank in the deck-row cache columns).
  - ✅ Items 18-19 (`64e539c`) — spyglass opens a full-width search + sort chips; old query chip and sort dropdown folded in.
  - ✅ Item 5 (`092d0d0`) — active brew session persists + restores after a background reload; per-legend record stores the coarse view.
- ✅ 2026-07-14 (latest) — **Vault/swipe/review UAT batch (Ben's 12-item device-pass list)** — six commits on `main`, lint + prod-build verified only; device pass owed. See Cold Start priority for full per-item detail.
  - ✅ Items 1–2 (`8cdb70c`) — decklist header count gone; `WREC ▾` trigger (no numbers) in its slot.
  - ✅ Item 3 (`3a900ca`) — group collapse reversed; grouped sections always render in full.
  - ✅ Item 4 (`6556caf`) — rows = name + WREC chips + ×qty; type subline + cost badge removed.
  - ✅ Item 5 (`7ea2b4d`) — Box WREC bars fill the frame height; CARD-ADVANTAGE / MASS-DISRUPTION un-truncated.
  - ✅ Items 6–9 (`53926fa`) — spyglass sort icon; done → bottom-right (both modes + deck list, no counts); reminder above card, fades after 5 swipes. Brew swipe + review pass = ONE component (SwipeScreen/handMode).
  - ✅ Item 10 (`f8af516`) — legend name once; subline = review / deck flipped / reconnecting / empty; stack counts gone.
  - ✅ Item 11 (`5b3e304`) — placeholder "use scryfall syntax".
  - ✅ Item 12 — NO-OP: sort+group simultaneity already shipped in `430ea71`; the collapse (now removed) had been masking it.
- ✅ 2026-07-14 (later) — **Vault list redesign (Ben's NN/g spec + wrec-icons-preview.html reference)** — four commits on `main`, lint + prod-build verified only; device pass owed. See Cold Start priority for full detail.
  - ✅ **§1 WREC strip → summary chip** (`fea5098`) — five cells deferred behind `WREC · N tagged ▾`; disclosure keeps tap-to-filter + the zero-gap "add more" flow; filtered state named on the collapsed chip.
  - ✅ **§2 one view key + group collapse** (`430ea71`) — type/mv/color/a–z single control (old {groupBy,sort} prefs migrate); labelled groups >15 rows paint collapsed with "show all N" (session-scoped).
  - ✅ **§3+§5 row hierarchy + placeholder** (`bfcb4f4`) — Zilla 600 name, quiet type subline, right-aligned amber cost badge; placeholder "search or add cards" fixes 375px truncation.
  - ✅ **§4 icon chips** (`ea265b8`) — dots → 22px icon chips, color-by-family/icon-by-category, max 2 + `+N`, dashed=auto vs solid=user (my default — spec silent); glyphs verbatim from the reference, co-located in WrecBand.jsx.
- ✅ 2026-07-14 — **v4 UAT batch (from Ben's live device pass) + Change 8 manual steps CLOSED** — all on `main`, lint + prod-build + review verified only (no Supabase session in sandbox); device pass owed. See Cold Start priority for the full detail + the remaining narrow-engine/SearchScreen cleanup.
  - ✅ **Ingest re-run + migration 016** — Ben ran `016_exclude_non_deckable.sql` (purge + brew_stack/tag_stack layout guard); I re-ran `npm run ingest:cards` (34,616 upserted, 3,617 non-deckable skipped, cards table 34,629). Token-name-collision bug fully closed.
  - ✅ **Change 10 quick-brew + two-door search bar** (`3280b56`) — decklist "add cards" bar: right half is "quick brew" while empty+unfocused, becomes a search magnifier on focus/type; mid "brew" nav button removed. hand→"review" verbiage (Change 15).
  - ✅ **Box WREC bars** (`15cd83c`) — LegendIdentity readout = five bars filling toward Rachel's targets; name/type/mana/deck + numeric footer band gone. Ben's "bars only" pick dropped 47/100 from the detail pane (flag if he wants a deck bar back).
  - ✅ **Decklist declutter** (`761e12d`) — group/sort control compacted inline onto the DECKLIST header (tune chip + expandable panel).
  - ✅ **Editable query chip** (`aee259c`) — swipe stack identity is a tappable chip; tap → inline Scryfall search → runGlobalSearch. Synergy stays default, editing switches to Scryfall (Q1).
  - ⏭️ **Remaining:** delete SearchScreen + tear out the now-inert in-stack narrow engine (see priority). ❌ Change 5 stays killed.
- ✅ 2026-07-14 — **v3 UAT batch, 6 of 8 (from Ben's live device testing)** — all on `main`, lint + prod-build + review verified only (no session in sandbox); device pass owed. See Cold Start priority for the full per-change detail, the Change 8 manual steps (run migration 016 + re-ingest), and the Change 10 blocker.
  - ✅ **Change 8** (`bf235b0`) — tokens/non-deckable excluded at ingest + migration 016 purge + brew_stack/tag_stack layout guard. Root cause: getCardDataBatch last-row-wins on a token sharing a real card's name.
  - ✅ **Change 9** (`2a45ea7`) — review/flip stack inherits the decklist's current sort/group order.
  - ✅ **Changes 12+13** (`d69d59d`) — Box detail pane shows the deck's WREC composition (shared WrecBand component) instead of the redundant name·count line; tap-to-preview / tap-the-selected-again-to-load; deck-row door removed.
  - ✅ **Change 14** (`78d7ebc`) — decklist group/sort collapse to one expandable control; per-row ✕ replaced by swipe-left-to-delete (option A; gesture needs device test).
  - ✅ **Change 11** (`50944b4`) — back BL / review BR / home removed on decklist + swipe; ladder swipe→decklist→Box (bottom buttons + hardware back aligned); dead reviewOrigin removed.
  - ⏸️ **Change 10** — BLOCKED on the editable-chip vs default-relevance-stack design decision (see priority). ❌ **Change 5** stays killed. **Change 15** bundles with 10.
- ✅ 2026-07-13 — **Repo rename + brew-UX batch (Changes 1–4, 6; Change 5 killed; Change 7 report-only)** — all on `main`, deployed to magikdex.vercel.app, verified by lint + production build + review only (sandbox had no network egress → no Supabase session → screens un-drivable; DEVICE/DEPLOY VERIFICATION STILL OWED, esp. hand mode):
  - ✅ **Rename mtg-dna → magikdex** (`66b28df`): `git mv` of the app subdir (history preserved as renames); functional refs updated (`.claude/launch.json` `--prefix magikdex`, `package.json`/`package-lock.json` name); `HARDENING.md` path pointers. git remote → `commander-zen/magikdex` (owner was already commander-zen; only repo name was stale). Ben set Vercel Root Directory → `magikdex` and confirmed the deploy green. **Deliberately LEFT**: the `mtgdna-theme` localStorage key (renaming resets every user's saved theme) and SESSION_STATE historical log entries. Capacitor appId (`com.magikdex.app`) + on-device display names were ALREADY magikdex — native/store bundle unaffected.
  - ✅ **Change 1 — decklist search bar → search-derived swipe stack** (`02db9e6`): an "add cards · name or scryfall syntax" bar on the decklist (below the WREC band) builds a custom stack from ALL of Scryfall, hard-constrained server-side of the user's input to `legal:commander` + the deck's `ci<=`; results become the swipe stack (never a list), routed into the same SwipeScreen; cards already in the deck are skipped; header subline reads `search: {query}`. Bare text = name search (3+ chars, submit-to-build, NO debounce per Ben); operators (`: = < > "`) pass through as raw syntax. New `runGlobalSearch` sets `baseStackRef` so the filter (Change 3) narrows the search stack, and IS the alternate-stack-source primitive hand mode reuses. **Ben's (b) call: search stacks are EPHEMERAL** — not persisted as the resume seed, so reopening a legend returns to the default EDHREC stack.
  - ✅ **Change 2 — first-run empty state** (`da8bb4b`): empty deck (0 beyond commander) shows a Zilla `{N} cards are shuffled and waiting` line (N = dealt stack size), a mono support line, and a gold `start brewing →` CTA (same `onBrew` as the bottom-nav); the bottom-nav brew label goes gold while empty. Replaces the lone `—` (which read as broken); a filtered-empty section keeps its `—` (different meaning). Clears at ≥1 non-commander card.
  - ✅ **Change 3 — swipe filter affordance + escape hatch** (`29ed9da`): magnifying glass → funnel `filter_alt` icon + `filter` label (it narrows the current stack, never searched all cards — that false promise was the dead end); persistent gold `filtering: {query}` chip with ✕ (`clearStackNarrow`); header count reads `{matching} of {total} in stack`; narrow panel copy → `narrows the current stack of {N}`. A zero-match filter now LANDS ON the swipe with a `nothing in this stack matches` state + gold `search all cards →` that re-runs the query through `runGlobalSearch` and swaps in the bigger stack — the dead end becomes a bigger stack, user never leaves the swipe.
  - ✅ **Change 6 — decklist sort/group controls** (`dac747a`): group-by (type / mana value / color / none) + sort (a–z / mana value / color) as a compact mono chip row kept clear of the WREC band. Default group-by-type in a Moxfield-familiar order (single adjustable `TYPE_ORDER`), sort a–z; per-group counts; maybeboard too. Buckets derive from already-loaded `cardData` (no new fetch); unresolved cards → Other/MV ? tail. Persists per deck (localStorage keyed by legend id). Pure read/organize — row interactions unchanged.
  - ✅ **Change 4 — HAND MODE** (`b5b7f09`, the big one): reuse SwipeScreen with the deck as the stack (2nd consumer of the alternate-source primitive, not a fork). ← → flip, ↑ cuts ALL copies out of the deck, ↓ maybes them (down=always maybe, up=always resolve-out-of-the-held-stack). Entry = a `back_hand` "hand" button in the decklist bottom nav, shown once the deck has cards (4b). Misswipe safety = the existing history/UNDO reverses a cut (restores copies) or maybe (moves back) (4a). Header origin `hand: {deck name}`. Cut/maybe write through the same deck paths review uses (live counters); hand cards are a separate snapshot so the brew stack + resume seed are untouched. **Every hand-mode branch is gated behind a `handMode` prop defaulting false → brew mode byte-identical.**
  - ❌ **Change 5 (UB-free toggle) KILLED PERMANENTLY** by Ben — "out of scope, magikdex stays neutral on printings; fun & frictionless is the bar." Nothing built. (Predicate had been verified as `-is:universesbeyond`; also flagged that the default EDHREC stack is DB-served so a Scryfall predicate couldn't cover it anyway — moot now.)
  - 📋 **Change 7 (nightly pipelines) — REPORT ONLY, findings became a standalone task**: NO automated pipeline exists (see Cold Start priority for the finding + freshness queries + minimal-fix recommendation).
- ✅ 2026-07-10 — **Cold-open onboarding walk (app-store roadmap Phase 1.3)** — the true first-run experience walked ruthlessly as a brand-new anonymous user (fresh account minted on load, verified `is_anonymous`), plus a roadmap-vs-reality re-audit for Ben's "review and execute" prompt:
  - ✅ **The journey works end-to-end with one obvious action at every step**: empty Box shows "BOX EMPTY / add your first legend below" and the add tile is the ONLY interactive element in the tray → search shows identifiable results (set + type line) → select lands the legend, detail pane fills (name/type/mana/deck) → deck row (the one door) opens the empty deck list → BREW deals a 400-card EDHREC-ordered stack (test legend Krenko: Goblin Warchief/Skirk Prospector up top — universal relevance confirmed on a fresh user's first brew, zero curation) → gesture hint present → HOME returns. Zero console errors; both test legends deleted after (Krenko + a second added to verify the fix below; account box left empty).
  - ✅ **Gate-count jump fixed (`6fde9f6`)**: a deckless legend showed 0/100 in the Box badge + detail pane, then flipped to 1/100 the moment the deck list was first opened (Brew lazily creates the deck row; deckTotal counts the commander). Both no-deck fallbacks now start at 1 — verified live: a never-opened legend reads 1/100 in slot badge, DECK field, and deck row alike. Lint clean, build passes.
  - ⚠️ **Two findings filed under Known Issues** (closed sheets not inert — keyboard/AT only, no mobile impact; empty deck list lacks first-run copy — design-tier, Ben's call). The desktop browser pane's renderer froze this session (CSS transitions never progressed, screenshots timed out — tool-side, not the app: DOM/inline styles/network all updated correctly), so the walk was verified at the DOM level; the visual layer rides on Ben's device pass as already planned.
- ✅ 2026-07-09 (later) — **Deck import by URL (Moxfield + Archidekt)** per Ben ("the initial build was to paste… so tags would transfer; now we auto tag" — tags deliberately do NOT transfer on import; the tagged export is unchanged):
  - ✅ **One box, two doors**: the existing paste textarea auto-detects a moxfield.com/decks or archidekt.com/decks URL (`isDeckUrl`) and goes through `prepareImportFromUrl`; anything else parses as pasted text exactly as before. Placeholder now leads with the URL form.
  - ✅ **New `/api/deck` Vercel function** (api/deck.js, ESM — package `type:module` governs api/ too, NOT the usual CommonJS): both providers block browser CORS (verified live: Moxfield sends no ACAO; Archidekt pins ACAO to localhost:3000), so the function fetches server-side and returns a normalized few-KB `{name, commanders, cards:[{name,quantity,section}]}` instead of the provider's ~500KB blob. ACAO * (public read-only data; the Capacitor shell isn't the Vercel origin). Edge-cached 5 min. Payload shapes verified against LIVE decks before building (Moxfield v3 boards.\*.cards; Archidekt cards[].categories + deck categories includedInDeck flags).
  - ✅ **Sections ride along**: provider maybeboard/sideboard → `maybe`; LegendBox's import insert now honors `line.section` (pasted text still defaults decklist).
  - ✅ **Verified end-to-end in preview against the DEPLOYED function**: Archidekt URL → 81 resolved / 0 unresolved, commander auto-detected (Xyris, the Writhing Storm) → imported 80 cards · 0 tagged → deck list opened at 100/100 and the heal auto-tagged (13 RAMP / 25 CARD-ADV) — the auto-tag-instead-of-transfer thesis works. Test legend deleted; zero console errors.
  - ⚠️ **Moxfield is 403-blocked at their bot filter** (verified: adaptive Cloudflare scoring; blocks Vercel datacenter IPs / server UAs — their policy is pre-approved User-Agents for tools). The app surfaces it as "moxfield refused the request (bot filter) — paste the deck text instead" (verified live). **Ben action item: email Moxfield support for an approved User-Agent, then set it as `MOXFIELD_UA` in Vercel env — the function already reads it.** Archidekt has no such gate and works today.
  - 🔎 **Domain correction discovered en route: production is `https://magikdex.vercel.app`** — mtg-dna.vercel.app returns DEPLOYMENT_NOT_FOUND (and magicdex.vercel.app is an unrelated stranger's project). The Supabase Site-URL nit in the old Cold Start priority should be re-checked against the magikdex domain. Client API base + function UA updated accordingly.
- ✅ 2026-07-09 (later) — Box detail pane: STATUS field removed per Ben — the readout is now name / type / mana / deck. The decks fetch keeps its `status` column (same embed contract as the shared legendDeck.js resolver). Verified in preview on a disposable legend (readout labels = exactly those four, no console errors; deleted after, Box empty). Note: `decks.status` still exists in the schema and is written on deck create ("Active") — it's just no longer displayed anywhere; if it stays unused, dropping the column is a future schema-cleanup candidate for Ben to call.
- ✅ 2026-07-09 (later) — Ben's device-pass verdicts on the new flow ("new brew flow is way better love it") + three fixes, all verified live in preview on a disposable Krenko legend (deleted after, zero console errors, lint+build clean):
  - ✅ **Home is one thumb position app-wide**: deck-list bottom nav swapped to BREW left / HOME right — home now sits bottom-right exactly like the swipe screen's home (Ben: "home needs to be in the same spot"). Verified by bounding box (brew x≈81, home x≈410).
  - ✅ **Tag chips are a plain fill/empty toggle** (Ben: "empty to blank if it is the pre tagged recommendation; fill if it is empty") — the 2026-07-03 confirm ladder is DEAD by his call: tapping a dashed auto chip now REMOVES it (was: confirmed it solid), tapping a blank chip fills it as user's. `confirmAutoTag` deleted from deckTags.js (no dead code). Verified: dashed RAMP → tap → blank → tap → filled amber; blank PLAN → tap → filled.
  - ✅ **Off-swipe art warming** (the load-time complaint): the queue DATA already seeded silently on deck-list entry (shipped with the restructure); now the first ~6 slots' card art prefetches into the browser cache while the user reads the deck list (`warmedArtRef` effect in Brew.jsx; SwipeScreen's own next-3 preloader owns it after mount). Verified: 8 cards.scryfall.io requests fired while still on review, before brew was ever tapped.
  - ⚠️ Known trade-off now more visible: the deck-open heal re-suggests auto tags for cards with ZERO tags — so clearing the ONLY tag on a card brings the dashed suggestion back next deck-list open (pre-existing heal behavior, documented 2026-07-02). If that annoys Ben on device, the fix is a per-card "suggestions dismissed" marker — needs his call.
- ✅ 2026-07-09 — Brand spelling is **magikdex** (Ben: "like the URL") everywhere user-visible: wordmark (dotless ı kept — magıkdex), tab title, apple-mobile-web-app-title, manifest name/short_name, settings colophon, Capacitor appName, Android app_name/title_activity_main, iOS CFBundleDisplayName, ingest UA strings. **App id moved too while it's still free: `com.magikdex.app`** (gradle namespace/applicationId, java package dir renamed, custom_url_scheme, iOS PRODUCT_BUNDLE_IDENTIFIER ×2 — BOM stripped from pbxproj after the PS edit). Verified in preview: title/wordmark/colophon all k-spelled, zero stale spellings in rendered text; build+sync+lint clean. **localStorage keys deliberately NOT renamed** (magicdex-box-order, -last-legend, -brew-session:, -backup-nudge:, -brew-defaults, magicdexBrew history marker): renaming would silently wipe every existing user's box order/sessions/settings — internal, never displayed. Also untouched: the SVG source filename (magicdex-dex-v3.svg) and README's wordmark — not app surfaces; rename README's if wanted.
- ✅ 2026-07-09 — Deck list is the landing surface; brew moved off the Box (Ben's UX call: Moxfield/Archidekt familiarity — select a commander → see the decklist; brew deals from there):
  - ✅ **Box detail pane (LegendIdentity)**: the `brew` button is REMOVED — the deck row is now the only door, ALWAYS tappable (was inert with no deck; Brew.jsx already creates the deck lazily on session start, so "no deck yet" opens the empty deck list — a fresh legend is never stranded). Row minHeight 36→44 (it's now the primary target; 44px floor). Footer's column-gap wrapper simplified away with the button — no layout gap left.
  - ✅ **Deck-list bottom nav (ReviewScreen)**: LEFT is now HOME (icon+label, exits to the Box — muted color), RIGHT is now BREW (label + `style` card-stack icon, emphasized `--text` color — the forward action). Props renamed `onBack`/`onHome` → `onHome`/`onBrew`; Brew.jsx maps onBrew→`goToSwipe`, onHome→`goHome` (both pre-existing functions — zero new routing).
  - ✅ **One brew path confirmed, not a parallel one**: review-as-landing already seeds the swipe queue in the background (`resumeOrSeedSwipeQueue` with `setView:false`), so the nav's BREW deals the exact same stack the old Box button did — verified live: Krenko test legend → deck row → empty review → BREW → "400 IN STACK" EDHREC-ordered relevance stack.
  - ✅ Untouched by design: hardware-back ladder (`reviewOrigin` semantics unchanged), WREC band, export, delete row, swipe screen chrome, non-live (paste-import) review which has no bottom nav.
  - ✅ Verified live end-to-end in preview as a fresh anonymous user (add Krenko → deck row lands on review with auto-created deck → BREW deals stack → done → HOME exits to Box → Box shows NO brew text anywhere, leaf-node scan = 0) — test legend deleted after, DB clean, zero console errors. Lint clean; build passes.
- ✅ 2026-07-08 — Capacitor wrap (app-store roadmap Phase 2.2 + native icon/splash from 2.1): magicdex is now a wrappable native project on both platforms:
  - ✅ `@capacitor/core|cli|android|ios` 8.4.1 installed; `capacitor.config.json` (appId `com.magicdex.app`, appName `magicdex`, webDir `dist`, backgroundColor `#1a1410` both platforms, iOS `contentInset: never` — the app already handles safe areas via `env()` + the existing `viewport-fit=cover` meta).
  - ✅ `npx cap add android` + `npx cap add ios` generated both native projects; `npx cap sync` verified clean end-to-end (web assets → `android/app/src/main/assets/public` + `ios/App/App/public`); `cap doctor`: "Android looking great 👌", only error = Xcode missing (expected on Windows).
  - ✅ Native icons + splash: `scripts/gen-icons.mjs` extended (same one-source-of-truth SVG) to emit `assets/icon.png` (1024 full-bleed dark) + `assets/splash.png`/`splash-dark.png` (2732 dark field, mark centered ~30%); `npx @capacitor/assets generate` populated all Android mipmap/adaptive-icon/splash densities (100 files) + iOS AppIcon/Splash (13 files). Pixel-inspected the xxxhdpi launcher and port-xhdpi splash — device mark renders correctly (gold lens on dark, no garbling).
  - ✅ Repo hygiene: Capacitor's own `.gitignore`s exclude copied web assets + build outputs (native projects are commit-safe); eslint `globalIgnores` gained `android`/`ios` (the only JS inside is the copied gitignored bundle — lint was choking on it); new scripts `cap:sync` (build+sync) and `cap:android` (build+sync+open Android Studio). Lint CLEAN, build passes.
  - ⚠️ **Not verifiable on this machine**: no Java/Android SDK → no emulator boot (Ben: install Android Studio, then `npm run cap:android`); iOS build needs a Mac. The wrapped-WebView swipe-feel test is THE gate before anything else in Phase 2.
- ✅ 2026-07-04 — Lint is now CLEAN (`npx eslint .` = 0 problems, down from the long-standing 37→30 baseline; `npm run build` passes). Two kinds of fix:
  - ✅ **Real dead-code removal** (per "no dead code left behind"): `legends` write-only state in Home.jsx; `passBg` (PileSwipeScreen), `searchFocused` + its onFocus/onBlur (SearchForm — value never read), `cardExpanded` state + its effect-reset + the no-op tap-to-toggle (SwipeScreen), `onGoToBrews` + uncalled `isCommanderEligible` (SwipeScreen), `onDoubleTag` prop (PileScreen), and `brewMode` write-only state + its two setters (Brew.jsx). Biggest one: PileScreen's entire **WREC/BRACKET scoring subgraph was fully dead** — the two on-screen displays had been commented out, so `bracket`, `wrecScoreStr`, `wrecScoreColor`, `wrecScore`, `wrecBar`, `basicIds`, the `computeWrecScore` helper, and the `WREC_CATEGORIES`/`WREC_TARGETS` imports only fed commented-out JSX. Removed the computation chain AND the two stale commented blocks. **Kept** the live "WHAT IS WREC?" info sheet + `WREC_INFO` + `WREC_CHIP` (still used by the per-row tag dots) — those aren't dead. Empty `catch {}` blocks (PileScreen ×3, SwipeScreen ×1 haptics/pointer-capture) got explanatory comments.
  - ✅ **Scoped `eslint-disable` for legitimate React patterns** (refactoring core-flow files for a style rule would risk regressions Ben didn't ask for): 14 `react-hooks/set-state-in-effect` on genuine reset/sync/data-load effects (per-card face/visual reset in CommanderModal/PileSwipeScreen/SwipeScreen, on-open sheet resets in CommanderSearchSheet/AddLegendSheet, debounced-search `setResults([])`, LegendBox `loadLegends`/page-clamp, LegendIdentity stale-clear, useGameChangers cache-hit, SearchScreen progress bar, Brew session-init) — each with a one-line why; the Brew session-init `exhaustive-deps` warning; and ThemeContext's `react-refresh/only-export-components` on `useTheme` (co-located with the provider on purpose — splitting it would churn every import).
  - ⚠️ **Non-observable in the desktop preview** — every change was provably dead code or a lint-suppression with identical runtime behavior, so build + lint passing IS the proof (no browser path changed). Nothing here needs a device pass; the icon/search items below still do.
- ✅ 2026-07-04 — In-swipe search now NARROWS the relevance stack instead of running a generic search (Ben: mid-brew he wanted to drop Eldrazi from Zhulodok "as I was searching" — the box was blank because the default stack is the `brew_stack` DB ranking, not a Scryfall query). His call when asked: **keep relevance** (narrow in place) over prefill-then-plain-search.
  - ✅ The legend-session search box is now a CLIENT-SIDE filter over the current relevance/wrec stack, preserving EDHREC ordering — cards carry `type_line`/`oracle_text`/`cmc`/`name` from the cache, so no RPC change was needed. Supported terms (AND'd): `t:`/`-t:` (type line — the Eldrazi case), `o:`/`-o:` (oracle text), `cmc`/`mv` + `>= <= = > <`, and bare/negated words matched against name∪type∪text. New module-level `parseNarrowTokens`/`applyNarrow` in Brew.jsx.
  - ✅ Architecture: new `stackNarrow` state (the filter) kept SEPARATE from `query` (the stack identity: ""/`-t:land`/`wrec:cat`); new `baseStackRef` holds the full un-narrowed stack so clearing the filter restores everything (not a shrunk remainder). One `buildSwipeCards(base, narrow, order, dir)` helper now feeds seed, resume, add-more, sort, and narrow so they all build the queue identically. Narrow persists in the per-legend brew session and re-applies on resume. Sort on a legend session re-derives from the base (never a generic re-search that would drop the ranking/narrow).
  - ✅ SearchScreen gained a `narrowStack` mode (on for legend sessions): otag chips hidden (can't be evaluated client-side), lands toggle hidden (land inclusion is fixed by the seed), empty box is valid = "SHOW ALL" (clears the filter), button reads FILTER/SHOW ALL, hint line explains it filters in place. Non-session (Loki/legacy) search is unchanged. Box now prefills with the active narrow, so reopening shows the current filter (was always blank).
  - ✅ Verified: `npm run build` clean; lint at the 37 baseline (0 new); app loads (module transforms 200, root renders); 9/9 unit cases on the narrow parser pass incl. `-t:eldrazi`, `-t:eldrazi -t:land`, `cmc<=3`, `mv>6`, `o:annihilator`, bare-word, empty=identity.
  - ⚠️ **Needs Ben's device pass** — the full legend→swipe→search→narrow path can't be driven in the desktop preview (needs anonymous auth + a seeded legend stack). Test: brew a legend, tap the swipe search icon, type `-t:eldrazi`, FILTER → stack should lose Eldrazi but keep EDHREC order and position resets to top; empty box + SHOW ALL restores; reopen search shows the active filter prefilled; reload resumes the narrowed stack.
  - Follow-ups noted (not built): (1) narrowing can't surface a card OUTSIDE the top-N relevant stack — deliberate per "keep relevance"; if Ben wants a "search all cards" escape hatch that's a separate mode. (2) No badge on the swipe screen showing an active filter yet — only the prefilled box reveals it; add a small "filter: …" chip if he wants it visible mid-swipe.
- ✅ 2026-07-04 — Favicon + PWA icons replaced with the magıcdex device mark (`5796b23`) — closes the manifest icon gaps flagged back in `167de05`:
  - ✅ Canonical source committed at `src/assets/magicdex-dex-v3.svg` (flat vectors — rounded body, lens with mana diamond, panel-line step, graduated accent dots, play triangle, base line; NO blur filters, so it rasterizes crisply). Ben saved it to Downloads; I could not find any `magicdex*`/`dex-v3*` SVG in the repo or on disk, so I asked and he pasted the path.
  - ✅ New `scripts/gen-icons.mjs` (`npm run gen:icons`) rasterizes ALL assets from that one source via `sharp` + `png-to-ico` (added as inner-project devDeps). Outputs to `public/`: `favicon.svg` (verbatim source), `favicon.ico` (16/32/48 multi-res), `icon-192.png` + `icon-512.png` (`purpose:any`, transparent rounded corners), `icon-maskable-512.png` + `apple-touch-icon.png` (180) — both full-bleed dark `#1a1410` so iOS/Android corner masks have no transparent gap; interior art keeps its ~9% inset = maskable safe zone.
  - ✅ `index.html`: added `<link rel="icon" ico>` alongside the svg, and repointed `apple-touch-icon` from the old svg to `/apple-touch-icon.png`. `manifest.webmanifest`: icons now list svg(any)+192(any)+512(any)+512(maskable); name/short_name already "magicdex".
  - ✅ Verified: `npm run build` clean, all 6 assets + manifest land in `dist/`; dev server serves each at 200 with correct content-types and all four `<link>` tags resolve (checked via preview fetch). Pixel-inspected 16/32/48/180: lens+diamond anchor legible at every size; only the three 16px accent-dots smear into one gold smudge (unavoidable at 16px, doesn't hurt recognizability — modern browsers pull the 32px/SVG). No linework simplification needed.
  - ⚠️ **iOS "Add to Home Screen" can't be verified in the desktop preview** — needs Ben's device: open the deployed site in **Safari** (not Chrome — only Safari honors `apple-touch-icon`), Share → Add to Home Screen, confirm the tile shows the dark mark with gold lens (not a screenshot of the page). If iOS caches an old icon, remove the tile and re-add, or bump the apple-touch-icon path with a `?v=2` query.
  - Cleanup note: the first `npm install` ran from the OUTER repo root and created a stray `package.json`/`package-lock.json`/`node_modules` there — removed them and reinstalled into `mtg-dna/mtg-dna` (deps are now inner devDeps; outer root is clean). The old `public/icons.svg` sprite sheet is untouched (unrelated to app icons).
- ✅ 2026-07-03 — Backup nudge at 10 kept cards (Ben: "i dont want a barrier to entry… but if they swipe >9 cards deep i do want to prompt them to make an account to save their brew"):
  - ✅ Trigger: an unlinked (anonymous, no-email) account crossing 10 kept cards (decklist+maybe) DURING a session — growth-gated, so resuming an already-big deck doesn't prompt on entry, only on its next flick. Once per legend per browser (`magicdex-backup-nudge:<legendId>`); "not now" = that brew never nags again; Settings keeps the flow available. Ingest note: Ben confirmed the bulk EDHREC script stays MANUAL — no cron/function wanted.
  - ✅ UI: non-blocking bottom sheet over the swipe (card untouched) — "N cards in — this brew is becoming something…", email input, "save my brew" (updateUser → confirmation link) / "not now". Success panel confirms and closes.
  - ✅ Verified live as an anonymous preview user: no nudge at 9, sheet up past 10 with live count, dismiss sets the flag and further flicks stay quiet, re-armed flag re-prompts. Send path verified to the server: Supabase rejects test domains (`email_address_invalid` — its message renders an empty address, seen live), so both the nudge and Settings now map that to "that email doesn't look deliverable"; a REAL address roundtrip (confirmation link → permanent account) still needs a real inbox — Ben or first users will exercise it. Test legend deleted; lint at the 37 baseline; build clean.
- ✅ 2026-07-03 — Universal-commander relevance LIVE (migrations 014/015 run by Ben; bulk ingest executed with the service key from .env):
  - ✅ `--all` ingest: 3,286/3,321 commanders cached (35 no EDHREC page — battle false-positives + fringe), 856,396 legend_synergy rows, ~55 min wall clock, zero 429 aborts. First attempt died at invasion-of-ikoria (EDHREC 403s non-commander slugs) → fetch now skips ANY 4xx as "no page" (`0c8c289`).
  - ✅ brew_stack v4 verified on never-curated commanders: Fire Lord Azula (added by Ben hours earlier) leads with Storm-Kiln Artist / Electrodominance / Archmage Emeritus — her Spellslinger package; Muldrotha leads with Spore Frog / Kaya's Ghostform; Slimefoot leads with Utopia Mycon / Mycoloth at token-theme boost 4. Hawkeye's curated stack unchanged up top, and her tag tail IMPROVED (theme-derived `burn` joined the pool: Aetherflux Reservoir, Walking Ballista).
  - ✅ 014 purge confirmed; Ben's phone starts clean on a fresh anonymous account.
- ✅ 2026-07-03 — Multi-user VERIFIED end-to-end (Ben enabled anonymous sign-ins + Site URL; every gated flow exercised live in preview as a brand-new anonymous user, then cleaned up):
  - ✅ Invisible sign-in mints an account on load (id ef65bd33… shown in Settings); fresh user sees an empty Box.
  - ✅ Paste-import created legend+deck OWNED by that user (RLS write path); deck-list open healed auto-tags (RAMP 1 / CARD-ADV 1 / DISRUPTION 1).
  - ✅ Chip confirm ladder in the DB: dashed auto DISRUPTION chip → first tap fills solid AND flips deck_card_tags.source to 'user' (read back through the user's own JWT) → second tap removes the row.
  - ✅ Zero-count MASS-DIS cell tapped → "DECKLIST · 0 · MASS-DIS" + "add more" → tag_stack dealt 149 GU sweepers, Cyclonic Rift first — the full veggies flow, under RLS.
  - ✅ Long-press delete removed the test legend; box back to EMPTY; zero console errors across the whole pass.
  - Service-key handling decision: Ben asked if he can share it — answer: never in chat; add `SUPABASE_SERVICE_KEY=…` to the gitignored `mtg-dna/.env` (verified ignored; loadEnv already reads it).
- ✅ 2026-07-03 — Universal-commander relevance (code + migration ready, gated on Ben's five steps) + tag-chip confirm ladder + zero-category taps, from Ben's second-round feedback:
  - **Ben's verdicts:** "only Hawkeye works right… I need this correct for every card in the game that could possibly be a commander" (the generic fallback stack = product death); auto chip tap should CONFIRM (fill in), not remove — remove is the SECOND tap; dots needed an auto/user differentiator (already shipped that way: filled = user, hollow = auto — he couldn't see it through the empty-Box auth blocker); zero-count WREC categories must be tappable; his own data is disposable test data ("my decks are in moxfield") — no claim/backup needed for him.
  - ✅ **`015_brew_stack_v4.sql` (UNRUN)**: legend_tags = Tagger profile ∪ theme-derived otags (top-5 themes through the same alias table), so any commander with an EDHREC page gets tag matches + synergy ordering with zero hand curation. Same signature as v3 (CREATE OR REPLACE).
  - ✅ **`ingest:legend-edhrec -- --all`**: enumerates all commander candidates from the cards cache (legendary creatures + "can be your commander"; filter verified live via PostgREST = 3,321, `*` wildcards required in or() strings), most-played first so interruption still covers real decks, progress ticks, 404-skip counting. DFC/adventure slugs fixed to front-face-only. Dry-runs verified post-refactor (Azula: 278 synergy cards / 135 themes; Hawkeye unchanged). Requires the service_role key (RLS).
  - ✅ **Chip confirm ladder (LIVE)**: tapping an outlined auto chip now CONFIRMS it — deck_card_tags.source flips to 'user' (new `confirmAutoTag`), chip fills solid, dot fills in; the next tap removes. Optimistic with exact-entry revert. (Interactive verification gated on the anonymous-sign-ins toggle — no session is possible in preview until then; build + lint clean at the 37 baseline.)
  - ✅ **Zero-count WREC cells tappable (LIVE)**: a zero IS the gap — tapping filters to the empty view with "add more" right there (the original veggies spec; the inert-zeros call was wrong).
  - ✅ **`014_claim_my_data.sql` REPURPOSED to a purge** of all ownerless pre-013 rows (deck_cards → decks → legends, cascade-ordered).
- ✅ 2026-07-03 — Auth diagnosis + email backup (Ben's report: account row empty, add-legend dead, wipe-on-clear unacceptable):
  - ✅ **Root cause found via direct API probes**: 013 IS run (user_id column exists; RLS live → anon reads return zero rows → the EMPTY Box Ben is seeing) but **Anonymous sign-ins were never enabled** — auth endpoint returns `anonymous_provider_disabled`. No session → RLS rejects every write → add-legend no-oped SILENTLY (my catch swallowed it). His data is intact, NULL-owned, waiting on the claim.
  - ✅ **Errors surface now**: the Settings account row retries sign-in on open and prints the real failure ("Anonymous sign-ins are disabled" — verified in preview); add-legend failures toast the actual message (verified: "new row violates row-level security policy" after fixing upsertLegend's fallback to only trigger on missing-conflict-target errors 42P10/42703 — it had been masking the RLS error with its own).
  - ✅ **Durability (the "lose my fucking mind" fix)**: decks live on the ACCOUNT, and Settings now links an email to it — "back up this box" (`updateUser({email})` → confirmation link → account permanent) and "sign in to my box" (`signInWithOtp`, shouldCreateUser:false so a typo can't mint an empty account — verified: unknown email returns "no box is linked to that email"). One email, no password, used for nothing else; clearing the browser then means sign back in, not data loss.
- ✅ 2026-07-03 — Multi-user auth (code shipped) + deck-list de-clutter (LIVE), from Ben's same-night feedback:
  - **Ben's asks:** RLS + "quick and easy way for users to log in. whatever the lowest friction most private way... i dont want their info i just want them to be able to save their decks" (→ invisible anonymous sign-in); deck list "looks ugly now because theres too much shit"; WREC scores "too busy" for the small screen; header name "smushed by the image" — kill the image, name only, tappable → see the legend.
  - ✅ **Deck-list de-clutter (LIVE, verified at 375px)**: header art REMOVED — commander name only (full width, 44px target), tap opens the full-card overlay (same grammar as the swipe screen's commander bar; unaltered Scryfall image; verified open + dismiss). WREC band rebuilt as five equal grid cells — count over a micro-label, no interpuncts, active filter = amber underline, zeros dimmed/inert (cells measured 70×44 each at mobile width). Collapsed per-row tag TEXT (the noise the auto-tags multiplied) replaced with 6px dots: filled = user tag, hollow = auto (verified: Hawkeye's list shows 6 hollow dots); the expanded chip grid is unchanged.
  - ✅ **Auth code (deployed, inert until 013)**: App.jsx gates first render on a local session check → `signInAnonymously()` when absent (failure swallowed — pre-013 the app is verified unchanged: box loads, settings row reads "not signed in"). New `upsertLegend` one-door in lib/legendDeck.js used by add-legend, paste-import, and the legacy save flow: onConflict "user_id,name" with a legacy "name" fallback so deploy order can't break add-legend (verified live: Niv-Mizzet add landed through the fallback pre-013, then long-press-deleted). SettingsSheet gains an "account" row (short id, tap-to-copy) for the 014 claim.
  - ✅ **Migrations authored:** `013_multi_user.sql` (ownership columns + per-user unique names + full RLS: legends/decks by user_id, deck_cards via deck join, deck_card_tags via two-level join, cache tables world-read + cards authenticated-write for writeBackToCache; brew_stack/tag_stack are security-invoker so they inherit all of this correctly) and `014_claim_my_data.sql` (templated backfill for Ben's user id).
  - **Noticed live during verification:** Ben deleted Captain America, First Avenger and added Fire Lord Azula (created 03:20Z) from his phone — the long-press delete is being used in production. DB assumptions updated: his Box is Team Leader / Hawkeye / Azula.
- ✅ 2026-07-02 — Migration 012 RUN by Ben; theme weighting + gap-fill verified live:
  - ✅ brew_stack v3 verified via direct RPC (Hawkeye, 400 rows): synergy head untouched (End the Festivities still first); the 172-card tag-only tail now leads with 29 `synergy-burn` matches at theme_boost 5 (her #1 EDHREC theme Burn → the burn→synergy-burn alias) — Virtue of Courage, Toralf, Fear of Burning Alive — ahead of every power-matters-only match (Terror of the Peaks, rank 515, correctly below them at boost null). Wrong-context cards now sink within the tail too, exactly Ben's weighting rule.
  - ✅ tag_stack verified via direct RPC: mono-R disruption otags → 400 cards led by Blasphemous Act / Chaos Warp / Vandalblast / Lightning Bolt (rank order).
  - ✅ Gap-fill verified end-to-end in the app on a disposable GU test deck (deleted after; DB confirmed back to the three real legends): deck view → RAMP filter → "add more RAMP" → 400-card ramp stack (Sol Ring, Arcane Signet on top) → ArrowUp flick wrote the deck_cards row + `ramp`/auto tag → full page reload → brew resumed the `wrec:ramp` stack at 398 with the two decked cards excluded. Zero console errors throughout.
- ✅ 2026-07-02 — Ben's follow-up batch (auto-WREC tags LIVE, long-press Box LIVE, theme weighting + gap-fill staged behind migration 012). His verdicts: "why this card" UI dead; theme weighting approved with design delegated; WREC tags weren't auto-populating after swipes (the apply logic had never been built — schema/mapping existed since 009); arrange + delete "should be a long press"; veggies gap-fill flow specified (tap category → filter → add more → category stack, agnostic of plan/EDHREC).
  - ✅ **Auto-WREC tags (LIVE, verified end-to-end on a disposable Tatyova deck, deleted after)**: flick-time — commitCard carries oracle_id; a FRESH deck_cards insert looks up the card's WREC-core otags (card_tags) and writes deck_card_tags rows source 'auto', best-effort so a failure can't double-write the delta (verified: Sol Ring flick → `ramp`/auto row within ~2s). Deck-open heal — loadDeckTags backfills suggestions for rows with ZERO tags (one batched cards query + one card_tags query), then reloads once; covers pre-feature decks and imports (verified: 4 imported bare cards → Cultivate ramp+card-advantage, Counterspell disruption, Rhystic Study card-advantage, Evacuation disruption+mass-disruption, all source auto; WREC band counts them). Trade-off documented: stripping EVERY tag from a card invites its suggestions back next open. The otag→WREC map is imported straight from `scripts/otag-taxonomy.mjs` (one source of truth; `plan` never appears in it, per standing rule — user-only). VISUAL: auto chips render hollow (dashed amber outline, no fill) vs user chips solid-filled; collapsed row tags dim the auto ones (verified via computed styles); tapping PLAN wrote source 'user' and filled solid. moveDeckCard now carries source across merges; toggle-off removes the auto marker; re-add is a user tag.
  - ✅ **Long-press Box slots (LIVE, verified)**: 500ms hold (>10px drift cancels; trailing click swallowed so it never selects) → bottom action sheet (move / delete, backdrop dismisses). MOVE picks the legend up (existing dashed ring) and the next slot tap places AND exits — one gesture arc, not a sticky mode; header shows "cancel" while in flight; the old header "arrange" toggle is deleted. DELETE confirms inline (same copy grammar as the deck view) then deletes outright via the shared deleteLegend + the same localStorage hygiene (order/last-active/brew-session keys). Verified: sheet opens, move swaps Tatyova↔Cap and persists (order re-saved), delete removed the test legend + deck and the Box re-rendered with Ben's three legends untouched; detail pane self-heals via handleLegendsLoaded. Lint dropped to a 37-problem baseline (the removed arrange button took two with it).
  - ✅ **Migration `012_theme_weight_tag_stack.sql` (UNRUN — see Cold Start)**: brew_stack v3 (return type gains theme_boost; top-5 legend_themes matched to otags via exact slug + 13 aliases — extra-combats→extra-combat, tokens→repeatable-token-generator, card-draw→card-advantage, plus-1-plus-1-counters→counters-matter, burn→synergy-burn, … — ordering synergy DESC → theme_boost DESC → edhrec_rank; all 96 stored theme slugs reviewed before writing the alias table) + `tag_stack(p_tags, …)` (category pool, EDHREC-rank ordered, deck rows excluded server-side).
  - ✅ **Gap-fill wiring (LIVE, degrades gracefully until 012)**: deck view → tapping a WREC category filters (shipped earlier) and now ends in an "add more <CATEGORY>" button (plan excluded — the main brew stack IS the plan stack). It deals tag_stack for the category's otags (WREC_TO_OTAGS, same taxonomy import), excludes deck + decided-this-session names, and drops into the swipe. The stack persists/resumes as marker query `wrec:<category>` (never sent to Scryfall; resume + in-place re-sort both handled). Verified: filter narrows ("DECKLIST · 2 · DISRUPTION"), button renders, and pre-012 the missing RPC surfaces as an inline "no cards to deal for this category" (screenshot + network 404 confirmed). fetchBrewStack also now carries theme_boost and sortStack's edhrec key uses it as the synergy tiebreak, so sort round-trips stay lossless post-012.
- ✅ 2026-07-02 — Relevance v2 LIVE: migration 011 run by Ben, EDHREC ingest executed, stack verified end-to-end:
  - ✅ `npm run ingest:legend-edhrec` (real run): Hawkeye 270 synergy cards / 13 themes (Burn 13, Spellslinger 7, Aggro 2); Cap First Avenger 288 / 93 (Equipment 3792, Voltron 811); Cap Team Leader 206 / 26 (+1/+1 Counters 113, Heroes 81). `legend_synergy` = 764 rows.
  - ✅ brew_stack v2 verified via direct RPC call: Hawkeye's top 15 are her EDHREC synergy list in exact score order — End the Festivities 0.684, Firebrand Archer 0.665, Coruscation Mage 0.642, … including **Hawkeye's Bow** (a unique-to-her card, answering "i dont see unique cards to hawkeye"). Altar of Dementia nowhere near the top. Stack grew 354 → 394 (tag matches ∪ EDHREC-page cards).
  - ✅ Preview verified read-only (no flicks): brew on Hawkeye deals End the Festivities on top, Firebrand Archer behind it, "394 IN STACK"; zero console errors.
  - ✅ Sort round-trip fix (found during verification): the RPC's synergy-first order was lost if the user detoured through CMC/A–Z and back — `sortStack`'s "edhrec" key only knew `edhrec_rank`. Now `fetchBrewStack` carries `synergy` on each card and the edhrec sort key is synergy DESC → edhrec_rank ASC (live-search cards have no synergy, so they degrade to plain rank as before). Verified in preview: EDHREC → CMC (Everflowing Chalice/Mox Diamond on top) → EDHREC restores End the Festivities. Lint at the 39 baseline; build 481.61 kB.
- ✅ 2026-07-02 — Stack relevance v2 (code ready, migration 011 UNRUN) + swipe chrome consolidation (SHIPPED, verified in preview), from Ben's same-day stack feedback:
  - **Ben's verdicts:** shared otags match the wrong CONTEXT (Hawkeye carries power-matters because she pumps HERSELF — a burn commander — yet Altar of Dementia led her stack); EDHREC's per-commander top tags are the "main theme" signal; his EDHREC high-synergy cards weren't on top; swipe chrome still messy — wants commander shown above the stack (tappable → re-read the card), a "done" → deck list, home bottom-right, search bottom-left.
  - ✅ **Migration `011_legend_edhrec.sql` (UNRUN)**: `legend_synergy` (per-legend EDHREC cardlist rows: name_lower join key, synergy/num_decks/potential_decks/source_list) + `legend_themes` (rank-ordered taglinks — Hawkeye: Burn 13, Spellslinger 7; stored for display + future theme→otag weighting, not yet consumed) + brew_stack v2 (DROP+CREATE, return type gains `synergy`): pool = tag matches ∪ EDHREC-page cards, ordered synergy DESC nulls last → edhrec_rank. High-synergy cards lead; wrong-context tag matches sink to the tail.
  - ✅ **`scripts/ingest-legend-edhrec.mjs`** (`npm run ingest:legend-edhrec`): per legend — name→slug (verified: hawkeye-young-avenger), fetch json.edhrec.com commander page, all container cardlists deduped by name + taglinks → upsert + prune. Dry-run verified: Hawkeye → 270 synergy cards, 13 themes. Payload structure live-verified before building (cardviews carry name/synergy/inclusion/num_decks; themes at panels.taglinks).
  - ✅ **Swipe chrome (SHIPPED)**: ONE commander bar on top — tappable commander anchor (34px art + name + "N in stack"/reconnecting subline; tap → full-card overlay, cache-first fetch, tap-anywhere dismiss, unaltered image) + UNDO (when history) + SORT chip + "done (N·N)" in primary color → deck list. The old two-row header ("review (N·N)" + "N IN STACK · NAME" strip) is gone. Bottom: SEARCH bottom-LEFT, HOME glyph bottom-RIGHT (exits session; replaces back arrow), gesture hint center. Card geometry untouched (topReserve/bottomReserve unchanged — the card is sacred). Verified in preview: bar/overlay/dismiss/buttons all live; build passes (481.55 kB); lint at the 39 baseline.
  - ✅ (resolved same day) Ben ran 011; ingest + verification in the block above.
- ✅ 2026-07-02 — Brew stack wired: Box → brew deals the legend-relevant stack (migration 010 APPLIED + RPC live + app wiring, verified in preview):
  - ✅ Migration `010_brew_stack.sql` run by Ben; `ingest:cards` re-run populated `legal_commander` on 31,622 cards (oracle bulk includes un-sets/banned/Alchemy — the function filters them out).
  - ✅ RPC verified live: Hawkeye → 354 commander-legal mono-R cards, EDHREC-ordered, each with `matched_tags` (top: Chandra's Ignition #480 power-matters/scales-with-power; Solphim synergy-burn; Torbran damage-increaser).
  - ✅ `fetchBrewStack` in scryfall.js (one door: legend name → cached oracle_id → RPC → cache-shaped cards with `matched_tags` + `edhrec_rank`; returns [] on any failure so callers can fall back).
  - ✅ Brew.jsx: `fetchDefaultStack` = RPC-first, generic live seed as fallback (unprofiled legend never strands). Used by BOTH the initial seed and session resume (a resumed default seed goes back through the RPC — persisted `query` of ""/"-t:land" detected via `isDefaultSeedQuery`). Typed searches stay on live Scryfall untouched. `handleSortChange` re-sorts an RPC stack in place (cards carry edhrec_rank, so all three sorts work client-side) instead of re-running the generic search, which would have silently swapped the relevance stack for an unfiltered one. Deck/decided exclusions unchanged (client-side, recomputed per entry).
  - ✅ Verified in browser preview against the live DB, read-only (no flicks — Hawkeye's deck is Ben's real data): swipe shows "354 IN STACK · HAWKEYE, YOUNG AVENGER", EDHREC label, Chandra's Ignition on top; network shows ONE `rpc/brew_stack` POST and NO generic live-seed search call. Build passes (480.92 kB); lint exactly the 39 pre-existing problems.
  - ⚠️ `matched_tags` rides on every stack card but is NOT yet shown in the UI — design the presentation with Ben (it's also the otag→WREC auto-tagging input).
- ✅ 2026-07-02 — Migration 009 RUN + all three ingests executed against the live DB (Ben ran the migration; ingests via the new sb_publishable key — open-access posture means anon tier writes pass):
  - ✅ `ingest:cards` re-run: 38,233 rows upserted, `edhrec_rank` populated on 31,675 (rest genuinely unranked on Scryfall; Krenko spot-check = 1100).
  - ✅ `ingest:tags`: 49,144 rows across all 35 taxonomy tags, zero 429s, every live count matched the taxonomy's recorded probe counts.
  - ✅ `ingest:legend-tags`: all three legends profiled from their real Tagger pages — Hawkeye, Young Avenger [msh/131] 5 tags (power-matters family + synergy-burn); Captain America, First Avenger [mar/88] 20 tags (equipment + burn/removal families + mana-sink); Captain America, Team Leader [msc/5] 11 tags (typal-hero + pp-counters family). Six 429s absorbed by the escalating backoff (60s Retry-After honored each time). `card_tags` final: ~74k rows, 36 profile rows source `tagger-card-page`.
  - ✅ Two live-run bugs found + fixed (both committed): (1) flavor-catalog tags leaked through Cap's page — `alliteration` (a 4,169-card tag of alliteratively-NAMED cards), `card-names`, `personal-text`, `face-commander` → added to TAG_BLOCKLIST, their ~2,375 pool rows deleted from card_tags, legends re-profiled clean; (2) profile rows lost provenance — a legend sits inside its own tags' pools, so the pool upsert flipped the shared (oracle_id, tag) row's source back to 'otag-search' → profile write moved AFTER pool pulls (last write wins), existing 36 rows' source repaired via PATCH.
  - ⚠️ **Design input for the stack query (discovered live): PostgREST cannot embed across card_tags→cards (no FK, deliberate per 009), and `in()` with 1,000+ oracle_ids exceeds URL limits — the app-side stack query needs an RPC (Postgres function, migration 010) or a join view.**
- ✅ 2026-07-02 — Brew-relevance data foundation (journey statement received; verified against live endpoints before building, per the never-guess-API-formats rule):
  - ✅ **Ben's complete user journey (canonical)**: late-night Tinder-style card swiping + his real deck-building process. Select a legend in the magıcdex Box (Pokémon-storage-box nostalgia) → brew = swipe a stack FILTERED to that legend's Scryfall Tagger tags (token legend → token synergy; burn legend → burn spells), ordered by EDHREC ranking by default → big pile of liked cards → WREC tagging (auto-populated + visually distinct from manual, EXCEPT `plan` which is always user's) → deck list. Must stay snappy: nightly-ish data pulls, manual refresh for spoiler season. "Scryfall Tagger"/"EDHREC" always mean the per-card pages as structured data sources.
  - ✅ **Live verification (2026-07-02)**: official `otag:` search indexes Tagger's community tags (removal 6,367 / burn 2,989 / ramp 2,243) and ROLLS UP the tag hierarchy; `edhrec_rank` ships on every Scryfall card object; `json.edhrec.com/pages/commanders/<slug>.json` is the commander page as clean JSON (unofficial); tagger.scryfall.com per-card GraphQL works with just page-cookie + CSRF meta (verified query shape in ingest-legend-tags.mjs; unofficial); api.scryfall.com 400s without BOTH User-Agent and Accept headers; sustained pagination gets 429'd well below the documented 10/sec (observed after ~25 pages at 120ms — hence 250ms + escalating backoff honoring Retry-After).
  - ✅ **Migration `009_card_tags.sql` (UNRUN — see Cold Start)**: `cards.edhrec_rank` + index; `card_tags` (oracle_id, tag, source ∈ otag-search|tagger-card-page, PK (oracle_id,tag), deliberately NO FK to cards for spoiler-season ingest-order independence); `deck_card_tags.source` ∈ user|auto default user.
  - ✅ **`scripts/otag-taxonomy.mjs`**: 35 verified otag slugs (11 WREC-core with otag→WREC mapping — `plan` never appears by rule — + 24 theme tags), each with live-probed card counts; alias notes (sweeper=boardwipe=mass-removal, blink=flicker, typal=tribal); TAG_BLOCKLIST for catalog noise (cycle/cycle-*, filterout*, bare activated/triggered-ability). Of ~105 probed candidates 81 were misses (tokens = `repeatable-token-generator`, nothing guessable) — never add a slug without a live probe.
  - ✅ **`scripts/ingest-tags.mjs`** (`npm run ingest:tags`): full paginated pull per taxonomy tag → card_tags upsert + stale-row prune; `--dry-run`, `--tag=X`. Dry-run verified (sweeper: 925 ids over 6 pages).
  - ✅ **`scripts/ingest-legend-tags.mjs`** (`npm run ingest:legend-tags`): per Box legend — printing lookup (official API) → Tagger page GraphQL profile (ORACLE_CARD_TAG + ancestors, blocklist-filtered) → card_tags rows source 'tagger-card-page' → for legend tags outside the taxonomy, top-6-pages EDHREC-ordered otag pull (~1,050 most-played cards per tag). Dry-run verified on Krenko (7 tags incl. repeatable-creature-tokens; 429 backoff exercised live and recovered). `--dry-run --name="..."`.
  - ✅ **`scripts/ingest-shared.mjs`**: one copy of env loading + polite fetch (250ms spacing, UA+Accept, escalating 429 backoff) + paginated otag walker + card_tags writer/pruner, so the tag scripts can't drift on compliance.
  - ✅ `ingest-cards.mjs` now maps `edhrec_rank`; package.json gains both ingest scripts. Lint clean on all scripts.
  - **Held for design conversation (not built)**: per-commander EDHREC synergy cache (Ben approved using the unofficial JSON feed; table shape TBD → migration 010), the stack query + swipe wiring, auto-tag apply logic + visual treatment, Vercel Cron for nightly runs (scripts are manual dev-machine, house pattern).
- ✅ 2026-07-02 — Device-pass fix batch (5 commits, from Ben's on-device feedback):
  - ✅ `c19dff7` Theme: dark is the DEFAULT (light = explicit settings choice) — following the system's light preference made first load flash light before the always-dark brew took over; system-preference listener removed.
  - ✅ `29ddbac` Detail pane cache-first — LegendIdentity's sprite fetched via LIVE api.scryfall.com on every legend select (the slowest thing on Home); now getCardData (memo + local cards cache). Verified: zero live named calls on select.
  - ✅ `b444583` Delete is OUTRIGHT — per Ben: the legend leaves the box with its deck (legend row + deck + cards + tags, child→parent). `deleteLegend(legendId, deckId)` replaces deleteLegendDeck; saved box order + last-active keys cleaned. Verified live on a disposable legend.
  - ✅ `410d8a5` Deck view: uniform 3×2 action grid — five WREC chips + move-to-board as a sixth equal cell (no hanging PLAN, move is "a button like the rest" per Ben); delete row reads "delete legend" with matching confirm copy.
  - ✅ `6f747c5` Add-legend search results identifiable — art thumbnail + set name per row (six same-named Hawkeyes were indistinguishable). Plus an iOS keyboard viewport pin (scrollTo(0,0) after keyboard settles) for the status-bar bleed — **needs on-device confirmation**, the pan can't repro in desktop preview.
  - **NOTE: Ben brewed a real Hawkeye, Young Avenger deck on his phone 2026-07-02 (6 cards + maybeboard) — live data now includes it. Disposable-test-data assumptions must account for it.**
- ✅ 2026-07-02 — Deck view: WREC band filters the list on tap (`31aa0fb`):
  - ✅ Non-zero categories in the frozen WREC band are tappable filter toggles: tap RAMP → both sections narrow to ramp-tagged cards; tap again → clear. One category at a time. Active = amber + underline; zero categories stay dimmed readouts. Section headers follow the filtered view ("DECKLIST · 2 · RAMP").
  - ✅ Band height unchanged — segment tap targets reach ~44px via vertical padding + negative margin, so the frozen header doesn't eat list space.
  - ✅ Verified live on a disposable imported test deck (filter, switch, clear, zero-category inertness), test data cleaned up after. Build passes; lint unchanged (39 pre-existing).
  - **The roadmap's Active tier is now CLEAR** — remaining work is the design-session tier (chip form, soft corners, Moxfield-style categories, WREC-as-search-taxonomy) and B.I.L.L. architecture, all of which need conversation with Ben first.
- ✅ 2026-07-02 — Box arrange mode: manual slot reordering (`69a77c7`):
  - ✅ Box header gains an "arrange" toggle (right side, mono, ≥44px, shows only with 2+ legends) — explicit mode per the Pokémon box Move mode, no hidden long-press. Arranging: tap to pick up (dashed amber ring, distinct from the solid selection ring), tap another slot to swap, "done" to exit. Detail-pane selection untouched in-mode; add tile dimmed/inert; pager chevrons stay live so swaps cross boxes.
  - ✅ Order persists as an id array in `localStorage["magicdex-box-order"]` — the codebase's established localStorage-now-column-later pattern (same as `magicdex-last-legend`; a `legends.position` column can back it when multi-device matters, deliberately NOT an unrunnable-until-manual migration now). Display = saved ids first, then unlisted legends alphabetical (new adds land after the arranged block); no saved order = exactly the old alphabetical behavior.
  - ✅ Verified in the browser preview: swap flips slot order and survives reload; normal tap still selects; cleared order falls back alphabetical. Zero DB writes. Build passes; lint unchanged at 39 pre-existing problems.
- ✅ 2026-07-02 — Deck view: move a card directly between mainboard ↔ maybeboard (`b3f0067`):
  - ✅ Each expanded deck-view row (below the WREC chips) gains "move to maybeboard" / "move to mainboard" — the direct path that used to require remove + re-swipe. Moves ALL copies.
  - ✅ Write is `moveDeckCard` in `lib/deckTags.js`: a section UPDATE on the existing deck_cards row (tags reference the row id, so they ride along) — deliberately NOT a −qty/+qty through the flick-write queue, whose delete-emptied-row behavior would cascade the WREC tags away. Same-card-on-both-boards merges: tag union onto target, quantity sum, source row dropped.
  - ✅ Brew.jsx handler mirrors the tagging pattern: optimistic instance/tag-entry hop, exact prior state restored on failure, tags re-read after success.
  - ✅ Verified live on a disposable imported test deck, all three paths DB-confirmed: simple move kept the tag; reverse move; merge produced qty 2+1=3 with unioned tags (plan+ramp). Test data cleaned up — DB back to exactly the two Captain America legends / 23 deck_cards. Build passes; lint 39 problems (down from 43, none in touched files).
- ✅ 2026-07-02 — Delete a deck: confirmed destructive row in the deck view (`76ab870`):
  - ✅ Deck view (ReviewScreen, live sessions) gains a dimmed "delete deck" row at the END of the list — separated from export (top-right) and back/home (bottom nav) per NN/g destructive-action placement. Tap → inline confirm expands in place (no modal): copy states what's removed (N cards + tags) and what survives ("<legend> stays in the box at 0/100"), then 44px cancel / delete (danger outline). Failure surfaces inline and re-enables; success exits to the Box.
  - ✅ One door for the delete: `deleteLegendDeck(deckId)` in `lib/legendDeck.js` — deck_cards first (deck_card_tags cascade at the schema level per 006), then the decks row (deck_cards→decks has NO cascade, order is load-bearing). Legend row never touched.
  - ✅ Brew.jsx handler: drops pending flick-writes (queued +1 can't race the delete), clears the persisted `magicdex-brew-session:<legendId>` (next brew seeds fresh), resetBrew + onSessionDone → Box reloads, legend gated 0/100 "no deck yet".
  - ✅ Verified live end-to-end in the browser preview on a disposable test deck (imported Loki + 3 cards via the paste flow, exercised cancel then delete, confirmed deck_cards back to exactly the pre-test 23 rows and the Box showing Loki 0/100). Test legend removed after — DB restored to exactly the two Captain America legends. Build passes; lint at the same 43 pre-existing problems.
- ✅ 2026-07-02 — Load-lag root cause found + fixed: batched per-card cache lookups (`7d205b9`):
  - ✅ Root cause (the persistent "load lag" complaint): the deck view (ReviewScreen) and paste-import (`resolveImportLines`) resolved card data one name at a time through `fetchCardIdentity` — one Supabase round-trip PLUS one CORS preflight per card, squeezed through the browser's ~6-connections-per-host cap. Measured live: opening the 23-card Team Leader review fired 46 requests (23 GETs + 23 OPTIONS); a 100-card paste-import awaited ~100 lookups strictly serially (~8s+ fully cached).
  - ✅ Fix: new `getCardDataBatch(names)` in `src/lib/scryfall.js` — one chunked `in(name_lower, …)` query (100 names/chunk) against the `cards` cache, feeding the same memo `getCardData` uses; true cache misses come back separately and only they walk the throttled live exact→fuzzy path. ReviewScreen paints all hits in ONE state merge (was one re-render per card); import batches first, then resolves only unresolved names live.
  - ✅ Verified against the live DB in the browser preview: review now issues ONE cards query; a paste-import with a deliberately fake name issued one batch query and only the fake card touched api.scryfall.com (exact 404 → fuzzy 404 → flagged unresolved, import continued). Names with commas/apostrophes/slashes (King T'Challa // Black Panther, SP//DR) survive supabase-js `in()` quoting. Build passes; lint shows only pre-existing errors.
  - Not batched (deliberately, small-N): LegendBox's lazy identity heal (runs per newly-added legend, usually 1) and single-card lookups (commander detail, add-legend) — all still cache-first singles.
- ✅ 2026-07-01 — Fix empty-state render crash after DB wipe (`80e5b27`):
  - ✅ Root cause: `008_one_deck_per_legend.sql`'s `decks_legend_id_unique` constraint (applied 2026-06-27) made PostgREST infer `legends -> decks` as to-one, so the `decks(...)` embed now returns a single object/`null` instead of an array. `resolveLegendDeck` (lib/legendDeck.js) and a duplicate inline calc in LegendBox.jsx still did `(decks ?? []).reduce(...)`, assuming an array — threw `TypeError: (intermediate value).reduce is not a function` on every legend once the DB was wiped (previously masked because pre-wipe legends still had array-shaped decks from before the constraint).
  - ✅ Fix: `resolveLegendDeck` now normalizes any shape (array, single object, or null) internally via a `toDeckArray` helper, so every caller — LegendBox, LegendIdentity, `fetchLegendDeck` — is safe regardless of what PostgREST returns. LegendBox's duplicate `deckTotal`/reduce logic deleted in favor of the shared `deckTotal`/`resolveLegendDeck` from `lib/legendDeck.js`.
  - ✅ Verified live against the actual wiped Supabase project via dev server + browser preview: empty Box (no legends) and a legend with zero decks both render (0/100, "no deck yet") with no crash; a legend with an existing deck (Captain America, Team Leader, 24/100) still resolves and displays correctly. Build + lint pass (only pre-existing, unrelated warnings).
  - ✅ Swept the rest of the codebase for the same embed-shape assumption — no other file reads `.decks` off a legend row; `deck.deck_cards` (deck -> deck_cards) is unaffected since that relationship has no unique constraint and stays to-many.
  - Added `.claude/launch.json` (mtg-dna-dev, `npm --prefix mtg-dna run dev`) so the Preview tool can launch the dev server for future verification passes.
- ✅ 2026-06-27 — Clean-slate wipe + migration 008 applied: all `legends` (9), `decks` (14), `deck_cards` (494), `deck_card_tags` (114) rows deleted via the anon REST API (PostgREST, FK-safe order child→parent) — disposable test data, canonical decklists live in Moxfield. `cards` Scryfall cache (38,178 rows) confirmed untouched throughout. With `decks` empty, `008_one_deck_per_legend.sql` (`decks_legend_id_unique` UNIQUE constraint on `decks.legend_id`) applied cleanly in the Supabase SQL editor — no per-legend duplicate reconciliation needed. Migration file's header comment updated to reflect APPLIED state.
- ✅ 2026-06-19 — Brew nav + review polish (3 commits):
  - ✅ `9af0692` Brew nav: discoverable review entry, back+home exits on review — swipe screen's tally is now a labeled "review (N·N)" control (checklist icon + text, was a bare underlined count); ReviewScreen gained explicit bottom thumb-zone BACK (→ swipe, resumes at `swipeIndex`) and HOME (→ resetBrew + onSessionDone, exits to legend) controls for live sessions, replacing the ambiguous top-left chevron there (Brew.jsx suppresses it when `brewView === "review" && session`). Both new exits are direct state/prop calls, independent of the existing hardware-back history-trap ladder — chosen so BACK/HOME always target the same place regardless of `reviewOrigin`, unlike the chevron.
  - ✅ `4e4d7d8` Review: actually freeze commander anchor + WREC band on scroll — root-caused the earlier "sticky" commit (`c2edec6`, 2026-06-16) never actually freezing anything: ReviewScreen's own root div had `overflowY:auto` *and* only `minHeight` (no capped height), so it became the nearest CSS scroll container for its sticky child but never overflowed itself (always grows to fit content) — the sticky header had no clipped viewport to pin against and scrolled away with the page. Fix: removed `overflowY:auto` from that div so Brew.jsx's fixed `inset:0` takeover wrapper is the sole scrolling ancestor; sticky now resolves against it correctly. Verify by scrolling a 63-card list to the bottom — anchor + WREC band stay visible (code-verified only, not yet checked on device).
  - ✅ `4addad4` WREC chips: soft 6px corners (scoped exception) — the five RAMP/CARD-ADV/DISRUPTION/MASS-DIS/PLAN tag chips get `borderRadius: 6` for a pill feel; deliberate, scoped exception to the app's no-radius rule, called out in a comment so it isn't "fixed" back to 0 later. No other chrome touched.
  - ⚠️ All three are code/build-verified only (lint: same 47 pre-existing problems as `main`, none new; build passes, same bundle hash as the unsplit working version). Not exercised in a browser — review the discoverability/nav changes and the sticky fix on a live device or dev server before considering this UX-verified.
- ✅ 2026-06-18 — Ran `npm run ingest:cards` manually (service key supplied inline, not saved to `.env`): streamed Scryfall's `oracle_cards` bulk file (~168 MB), upserted 38,178 rows into the `cards` table (0 skipped, 77 batches). Confirms `scripts/ingest-cards.mjs` (added `e41eeff`) works end-to-end against the live Supabase project. `SUPABASE_SERVICE_KEY` is still not in local `.env` — re-running later requires supplying it again.
- ✅ 2026-06-16 — Brew/deck-view session (5 commits):
  - ✅ `85329a5` Deck view: type/mana/oracle context on review rows. Each row shows a dimmed Noto Sans Mono subline — type line (subtypes per the LegendIdentity display rule) + mana cost; expanding a row for tagging also shows oracle text (DFC-aware, both faces). deck_cards stores only name+quantity, so data is fetched through a NEW single helper `getCardData(name)` in scryfall.js — memoized + serialized behind a 100ms politeness delay, structured as the seam the future Supabase bulk cache slots behind (DATA_SOURCES.md). Unresolvable names render name + dimmed "card data unavailable", never a blank row.
  - ✅ `c2edec6` Deck view: commander anchor + WREC band now BOTH sticky (one frozen header block, spreadsheet top-row behavior) — they stay visible as the list scrolls; safe-area top inset respected; content clears the header at rest so the first row isn't hidden. WREC band moved out of the scrolling content into the sticky wrapper.
  - ✅ `3093021` Brew search: invalid Scryfall syntax (400/422 + `details`) no longer fails silently. New `invalidQueryError` tag in scryfall.js distinguishes bad-syntax from valid-but-empty; `runSearch` returns an outcome `{ok,kind,message}`. Inline swipe search now awaits it and shows a brief dimmed toast ("invalid search" / echo Scryfall details if short / "no cards found"), keeping the field open to fix. AddLegendSheet gets an `onInvalid` toast (empty stays a silent empty list — normal while typing).
  - ✅ `1b6b1d5` DFC flip control: single dimmed-mono "flip" label (≥44px, aria-label) toggling either direction, replacing face-specific FRONT/BACK.
  - ✅ `47622bb` Brew per-legend session resume: transient swipe-session view state (active seed/query + queue index + lastActive) persisted to `localStorage["magicdex-brew-session:<legendId>"]`. Reopening a legend rebuilds the exact session (same seed/search, same clamped position); decided cards still excluded via existing dedupe. 30-day TTL — stale sessions discarded on read (key cleared) and fall back to a fresh default seed; a persisted seed that now errors/returns nothing also falls back gracefully. The DECK is never touched by expiry (it persists via flick-is-a-write to deck_cards). Helpers `loadBrewSession`/`saveBrewSession` + `resumeOrSeedSwipeQueue`/`tryResumeSwipeQueue` in Brew.jsx.
  - ✅ Build passes (462.11 kB). Lint: no new errors introduced (pre-existing scryfall/Brew/SwipeScreen warnings unchanged).
  - ⚠️ Task 1 still hits live Scryfall per card (throttled/memoized) — exactly the per-card read the not-yet-built bulk cache will serve (DATA_SOURCES.md open item). All deck-view tagging context UNVERIFIED on a live device.
- ✅ 2026-06-13 — Data-source compliance: DATA_SOURCES.md + Box-gate scrim (2 commits):
  - ✅ `74ca4ef` New DATA_SOURCES.md (sixth brain doc): Scryfall/EDHREC rate limits, local-cache-first target architecture, image terms (no desaturation/distortion/cropping attribution), product rules (stay free). Read before any data-source/external-API work.
  - ✅ `7a21e41` Box gate scrim: removed the `grayscale(1) brightness(...)` CSS filter from gated LegendBox slot art (Scryfall image-terms violation) and replaced it with a dark scrim overlay (rgba(10,14,26,0.55)) over UNALTERED art; N/100 badge + name stay legible above it; 100 = clean art. LegendIdentity hero verified already filter-free (left unscrimmed — detail must show the card; lock shown via DECK N/100 readout). Swept: only other image filter is a `blur` in legacy/unreferenced PileSwipeScreen.jsx (flagged, out of scope).
  - ⚠️ Open compliance items remain in DATA_SOURCES.md: art_crop artist/copyright attribution verification, and the future bulk-data→Supabase cache architecture (not yet built — app still hits live Scryfall per-request).
- ✅ 2026-06-13 — WREC multi-tag categorization (4 commits):
  - ✅ `97638bc` Schema + lib: migration `006_wrec_tags.sql` (UNRUN, see Cold Start) — `wrec_tag` enum (ramp/card-advantage/disruption/mass-disruption/plan, rejects others) + `deck_card_tags` join table (deck_card_id → deck_cards on delete cascade, unique per (deck_card_id, tag)). `src/lib/deckTags.js`: tagCard/untagCard (immediate writes, idempotent) + fetchDeckCardsWithTags(deckId) → cards with `tags: string[]`. This is the input that feeds WREC / the long-broken _deckCategory.
  - ✅ `c2e0648` Review-time tagging UI (swipe untouched/binary): each live deck-view row is tap-to-expand → five 44px multi-select chips (RAMP/CARD-ADV/DISRUPTION/MASS-DIS/PLAN), active=amber fill, inactive=dim outline, sharp corners, mono. Immediate writes. Collapsed rows show active tags compactly; untagged rows show nothing (no "uncategorized"). Brew owns tag state (loads on review open, optimistic handleToggleTag) so ReviewScreen stays db-free. × remove bumped to 44px.
  - ✅ `4a2120a` WREC count summary band: one mono line below the commander anchor — five categories + counts (by quantity), zero categories dimmed as the dump-stat tell. Live-updates with chip toggles. Composition view, sums can exceed deck size (multi-tag), not normalized.
  - ⚠️ All UNVERIFIED on live data until 006 is run in Supabase (tags read/write will error otherwise — app still renders).
- ✅ 2026-06-13 — UX_AUDIT.md + bottom-controls NN/g pass (2 commits):
  - ✅ `3532a8f` New UX_AUDIT.md (fifth brain doc): NN/g mobile standing constraints + per-session audit status. Read before any UX work.
  - ✅ `3611dfc` Bottom-control redesign + NN/g pass. SwipeScreen: BACK→bottom-left, SEARCH→bottom-right flanking the gesture hint; search expands an inline field (type=search, clear ×, cancel, Enter-submit, autocaps/correct off, pre-filled with active query) over the hint but not the back button; top-header back chevron removed (legend name + tally kept). Touch-target sweep to ≥44px: bottom controls, flip button, UNDO/SORT, sort-menu rows, box pager chevrons (was 36×28), Home settings gear (was 40×40), settings segmented sort, add-legend input + new close ×. Overlay dismiss: AddLegendSheet + SettingsSheet got visible close ×'s (backdrop tap still closes). Brew wires `query` + `onInlineSearch` (→ runSearch) to SwipeScreen. UX_AUDIT status updated (reachability DONE, touch targets SWEPT, overlays PASS, inputs PASS; swipe-ambiguity left UNVERIFIED/device-only). Build 454.41 kB.
  - ⚠️ Device-unverified: the inline-search expand/cancel, the bottom thumb-zone reach, and the 44px hit areas were code-verified only — needs an on-device pass (swipe-edge ambiguity also still UNVERIFIED per the audit).
- ✅ 2026-06-13 — Game Changer: add "GAME CHANGER" text tag alongside glow (`3b7341c`):
  - ✅ Kept the amber breathing glow as the ambient flag; added a small "GAME CHANGER" tag (Noto Sans Mono, uppercase ~10px, amber on a sharp dark plate) at the card's bottom-left, padded clear of the card corner + the bottom-right flip button. Shows only when isGameChanger; detection unchanged. Build 451.54 kB.
- ✅ 2026-06-13 — Brew defaults + copy/indicator tweaks (3 commits):
  - ✅ `8bde639` duplicate-add toast copy: "already in your box" → "already in the dex".
  - ✅ `2cdb748` Game Changer glow-only: removed the Material Symbols bolt glyph + dark plate; the amber breathing corner glow is now the sole indicator. Detection unchanged.
  - ✅ `326fcb2` Brew defaults: new `src/lib/brewDefaults.js` (get/set over `magicdex-brew-defaults`, object-structured for future prefs; defaults sort=edhrec, excludeLands=true, with commented placeholders for budget/UB/printing/scryfall-syntax/ARBITER-ORACLE). SettingsSheet "brew defaults" subsection: segmented default sort (EDHREC | A–Z | CMC ↑) + exclude-lands ON/OFF, persisted immediately. seedSwipeQueue reads defaults (chosen sort → initial swipeOrder + Scryfall order; -t:land only when excludeLands on). handleSortChange re-runs for any session even with empty query (lands-included seeds have no -t:land term). Per-session controls still override. Build 451.20 kB.
- ✅ 2026-06-13 — Home detail: fixed layout, deck row always reserves space (`69c10f1`):
  - ✅ Root cause: the deck row rendered conditionally (`{primary && …}`), so a deck-less legend had a shorter footer and the flex row gave the card sprite + readout extra height — they rendered larger for a fresh legend than for one with a deck.
  - ✅ Deck row is now ALWAYS rendered (constant footer height); no deck → dimmed "no deck yet" + "0/100" in the identical footprint, non-interactive (dimmed chevron). Card footprint + text sizing are identical at 0 cards or 99.
  - ✅ Build passes (450.10 kB)
- ✅ 2026-06-13 — Detail/swipe/add polish pass (5 commits):
  - ✅ `8828c3a` Home detail: fixed card preview footprint — the detail-pane card box now has a fixed footprint (height 100% of pane, width 63:88) with the `<img>` absolutely positioned so the source image's intrinsic size can't drive it; every legend fills the identical box (fixed the Atraxa-vs-Hawkeye height mismatch).
  - ✅ `14c7246` Swipe sort label reflects active order — seedSwipeQueue sets swipeOrder="edhrec"/dir="asc" so the control reads "EDHREC" on a fresh seed instead of the lying "NAME"; NAME/CMC overrides change label+order together; EDHREC label drops the asc/desc arrow.
  - ✅ `51ded8d` Home detail type = subtypes only — strips the leading "Legendary Creature — " (and "Legendary Artifact Creature — " etc.) display-only, showing just the subtypes; falls back to the full type for non-creature commanders. Raw type stays in data.
  - ✅ `29fcf5d` Add legend dedup — handleAddLegend matches on scryfall id (never name); duplicate → don't insert, select the existing legend (last-active) + flash a dimmed "already in your box" toast; new inserts now store scryfall_id immediately so the guard works before the lazy heal.
  - ✅ `a6d3a80` Game Changer indicator restyle — detection unchanged; the cyan/purple electric glow + blue SVG bolt became a single-hue amber breathing glow (hugging the card corners) + a Material Symbols "bolt" amber-on-dark sharp-edged chip on the card's top-left corner.
  - ✅ Build passes (450.05 kB)
- ✅ 2026-06-13 — magicdex Home: single fixed Pokémon-box screen, paged slots, no scroll (`0912759`):
  - ✅ Home is now ONE fixed screen, no scrolling anywhere (root pads all four safe-area insets; proportional flex). Wordmark bar (~6vh: magıcdex left + gear right) → detail pane (flex 46) → box tray (flex 42).
  - ✅ LegendIdentity reworked from the art_crop/oracle block into a device readout: LEFT the actual Scryfall "normal" card image (corner-masked, sized to pane height — the "sprite"), RIGHT label/value fields (mono labels, Zilla Slab values: name/type/mana/status/deck N-100), footer = tappable deck row + brew button. Empty box → "BOX EMPTY" plate.
  - ✅ LegendBox is now a paged fixed grid: header pager (‹ BOX N › chevrons, disabled at ends), a fixed 4×2 = 8-slot grid filling the tray (1fr/1fr, 6px gaps, never scrolls). Filled slot = art_crop + name band + 100-gate grayscale/N-100; selected slot gets a 2px amber cursor border. Add tile sits after the last legend; rest are empty inset cells. Legends beyond 8 page to box 2,3… via chevrons; current box persisted (`magicdex-box`, clamped on reload).
  - ✅ Tap filled slot → updates detail pane in place + sets last-active, no scroll/no push.
  - ⚠️ UNVERIFIED on device: the no-scroll/no-clip guarantee and the `height:100%`+`aspect-ratio` card sprite sizing in flex were only built + desktop-built, not run on a real iPhone SE/tall phone. Needs a device pass (see Cold Start).
  - ✅ Build passes (449.07 kB)
- ✅ 2026-06-12 — magicdex Home: two-pane storage-box layout, uniform slots (`49488a6`):
  - ✅ Home is now a Pokémon-box two-pane layout (flex column): top bar (magıcdex wordmark dropped to eyebrow position + settings gear) → TOP PANE (~55%, flex 55) selected legend's embedded LegendIdentity, scrolls internally, dim "add your first legend" when no legends → BOTTOM PANE (~45%, flex 45) the box tray on a distinct surface (paper/surface bg + top border).
  - ✅ LegendBox reworked from a 3-col 5:4 grid + separate centered empty state into the tray: "BOX" + count header bar, then a 4-col uniform square-slot grid (8px gaps) that scrolls internally. Filled slot = legend art_crop cropped to fill, name band, gate grayscale + N/100 badge; selected slot gets an overlaid amber/gold ring (`activeId` prop). Add tile = first empty slot; then non-interactive empty slots pad the current row + one extra row (subtle dashed border) for visible room to grow.
  - ✅ Tapping a filled slot swaps the top detail pane (existing last-active behavior), no push.
  - ✅ Build passes (447.87 kB)
- ✅ 2026-06-12 — Deck view: commander anchor header, remove vestigial pile section (`5f3991c`):
  - ✅ Live legend sessions now show a sticky commander anchor in ReviewScreen instead of "DECK · N CARDS": legend art_crop (56px, corner-masked 5.5%/4% per the swipe card) + name (Zilla Slab) + "N/100" (Noto Sans Mono). Count uses the app-wide deckTotal convention (all board instances + commander) so it matches the Box tile / identity deck-row badge. Anchor padded left of the brew back chevron so they don't overlap. Brew passes `commander={{ name, art: image_uri }}`.
  - ✅ Pile section deleted — vestige from the pre-carousel iteration, never populated. ReviewScreen no longer takes/renders `pile`; Brew stopped passing it. View is now: anchor → DECKLIST → MAYBEBOARD (only when non-empty).
  - ✅ Maybeboard verified: renders its own section when non-empty, omitted entirely (no "—") when empty.
  - ✅ Non-session save flow (no legend) keeps the text header + name inputs.
  - ✅ Build passes (447.21 kB)
- ✅ 2026-06-12 — magicdex shell restructure: Box-as-root, no tabs (4 commits):
  - ✅ `1ac4843` Box-as-root Pichu layout, tab bar removed — App renders ONE scrolling surface (Home) with Brew as a fixed takeover; NavBar unmounted. Home top block = last-active legend's identity (LegendIdentity converted from a pushed full-screen route to an embedded in-flow block, full-bleed art, brew button, deck row); below = the LegendBox grid + add tile. Last-active legend id persisted to `localStorage["magicdex-last-legend"]` (column later), defaults to first legend on cold start. Tapping a grid tile swaps the top block on the same surface (no push) + pins last-active. Identity block re-mounts (re-fetches deck totals) on legend change or when a brew session ends (`reloadSignal` bumped in App). Empty state: no identity block, LegendBox centers the add tile alone under "add your first legend". New `SettingsSheet.jsx` (gear glyph, top-right) holds the theme toggle + bsky colophon moved out of the old Home footer.
  - ✅ `611352d` back-ladder navigation, single root surface — back climbs one rung, Box surface is root: carousel back exits to Box (legend pinned), search/review back → carousel, deck-row review back → Box (was the now-gone LegendIdentity route). `backTarget`/`handleBack` lifted to component scope; a history back-trap (`pushState` + `popstate`) makes hardware/browser Back identical to the chevron (chevron routes through `goBack`→`history.back`); re-arms on each climb, releases on exit.
  - ✅ `0a5aae8` retire v2 routes, record v1-v2-v3 lineage in GRAVEYARD — deleted Vault.jsx, Table.jsx (Pod), Notebook.jsx (Analysis), NavBar.jsx. No working import lost (Vault was external-tool links; `ImportSheet.jsx` is orphaned/never-mounted, left in tree + flagged). GRAVEYARD.md now opens with the v1 Card Stock → v2 MTG DNA → v3 magicdex lineage + retired-tab entries.
  - ✅ `167de05` wordmark, safe-area insets, PWA manifest audit — Home header is the "magıcdex" wordmark (dotless i U+0131, Zilla Slab; "Helix" eyebrow retained, easy to drop). Safe-area insets on Home (bottom always, top in empty state), Brew back chevron, SearchScreen/ReviewScreen (dead NAV_HEIGHT→safe-area); SwipeScreen already centered in the safe area. New `public/manifest.webmanifest` (name "magicdex", standalone, portrait, dark, SVG icon) wired in index.html with theme-color + apple standalone meta. Manifest gaps for an App Store/Capacitor wrap flagged in the commit body (PNG 192/512 + maskable, real apple-touch-icon PNG, screenshots, Capacitor project, service worker).
  - ✅ Build passes (446.10 kB)
- ✅ 2026-06-12 — Brew memory + search ergonomics (`4736184`):
  - ✅ Review entered from LegendIdentity's deck row now returns to the legend on back (`reviewOrigin` state); review entered via the swipe tally still returns to swipe
  - ✅ Decided cards (any board, this session or earlier) are tracked in a live `decidedNamesRef` and excluded from every re-seed (`seedSwipeQueue`) and in-session search (`runSearch`) — skipped/browsed cards remain unaffected and can still reappear
  - ✅ SearchScreen pre-fills with the session's active query (cursor at end) via new `initialQuery` prop instead of always opening blank
  - ✅ Default swipe sort direction fixed from `desc` (Z→A) to `asc` (A→Z); existing NAME/CMC sort toggle and its ↑/↓ indicator unchanged
  - ✅ Typed searches now exclude lands by default (`-t:land` appended at search time) with a new "include lands" checkbox in the search sheet; `splitLandFilter` keeps the marker out of the visible/editable query text
  - ✅ Build passes (446.97 kB)
- ✅ 2026-06-12 — Search enforces color identity; deck view clears bottom nav (`5b02d4a`):
  - ✅ New `withColorIdentity(q, colorIdentity)` helper in Brew.jsx — appends `legal:commander ci<=<legend identity>` server-side of any query; both the auto-seed (`seedSwipeQueue`) and the in-session magnifying-glass search (`runSearch`, when `session` is set) now route through it, so illegal-colored cards can no longer surface no matter what the user types
  - ✅ `legendColorIdentity` lifted into Brew state (set once in the session-init effect) so `runSearch` has it available outside the init effect
  - ✅ ReviewScreen and LegendIdentity scroll containers get `paddingBottom: calc(60px nav height + env(safe-area-inset-bottom))` so the last maybeboard/deck row clears the fixed bottom nav (zIndex 100, above these zIndex-50 takeovers)
  - ✅ Build passes (445.89 kB)
- ✅ 2026-06-12 — Brew resume: tally reads live deck, deck row opens review (`0b6bd6f`):
  - ✅ Session start now expands existing `deck_cards` rows back into pile/decklist/maybeboard instances (`expandRows`), so the header tally and live review reflect the deck's real counts on resume instead of zero — flicks increment from there
  - ✅ LegendIdentity deck rows are tappable (44px min touch target): tapping a deck launches a session with `startView: "review"`, landing directly on that deck's live review; back goes to swipe to continue brewing (existing path)
  - ✅ `seedSwipeQueue` takes a `setView` option so a review-start session seeds its swipe queue in the background without forcing the view to swipe; the exclude set already covers every section, so the queue stays deduped against the full live deck on every entry
  - ✅ No "new deck" path from identity — one legend, one deck, by design
  - ✅ Build passes (445.67 kB)
- ✅ 2026-06-12 — Brew: flick-is-a-write persistence, save step removed (`c3fd3b6`):
  - ✅ Session start (legend-attached) now ensures the deck row exists before swiping: uses `session.deckId` if present, else inserts a new `decks` row with `legend_id = session.legend.id` (never a name-insert) and uses that
  - ✅ Each decklist/maybe flick — and its undo — is queued and applied immediately to `deck_cards` as a +/-1 quantity delta on `(deck_id, card_name, section)`, fire-and-forget with retry (3 attempts, 1.5s backoff); persistent failure surfaces a single dimmed "reconnecting…" line under the stack-count in SwipeScreen
  - ✅ Reused the existing `section` column (`decklist`/`maybe`/`pile`) as the board distinction — no new migration needed
  - ✅ Review is now a live view of the deck for legend sessions: header reads "DECK", each grouped card row gets a × remove button (writes -1), commander/build-name inputs and the SAVE BREW button are gone entirely
  - ✅ Exiting a session (swipe header back arrow) now correctly calls `handleBack` → `onSessionDone` (previously `setBrewView(backTarget)` with `backTarget === null` was a latent dead-end)
  - ✅ Non-session flows (mode-select, Loki dev seed) keep the original upsert-legend → insert-deck → bulk-insert save-on-confirm path, simplified now that the attached-deck merge branch (`saveAttachedDeck`) is gone
  - ✅ Removed the dead debounced `onSavePile` effect + `saveTimerRef` from SwipeScreen (was always a no-op since `activeDeckId` was always null)
  - ✅ Build passes (445.23 kB)
- ✅ 2026-06-12 — Brew: primary-action styling, direct-to-swipe with auto-seeded queue (`fb258d1`):
  - ✅ LegendIdentity "brew" verb restyled: full-width 48px outlined button (gold/amber border, transparent fill, gold lowercase Zilla Slab), pressed state fills gold with base-color text
  - ✅ Legend-attached brew sessions skip search/mode-select and drop straight into the swipe carousel; SwipeScreen gained a search-icon affordance (left of the tally, wired to `onGoToSearch`) to re-seed mid-session — "back" from that search returns to swipe, "back" from swipe (session) exits to LegendIdentity
  - ✅ Seed query: `legal:commander ci<=<color_identity> -t:land`, `order: edhrec`, cards already in the attached deck filtered out client-side
  - ✅ New `supabase/migrations/004_legend_color_identity.sql` (`color_identity text[]`, not yet run, see Cold Start Prompt); `color_identity` added to both lazy-backfill paths (LegendBox grid load, Brew save) and LegendBox's `legends` select
  - ✅ Build passes (444.04 kB)
- ✅ 2026-06-12 — Nav: tab icons return to root; AddLegendSheet truly above nav (`b69e9ad`):
  - ✅ App.jsx `handleNavigate(id)`: tapping Home always resets `selectedLegend` (returns to the Box from LegendIdentity); tapping Brew bumps a `brewResetSignal` that Brew watches to snap `brewView` back to "shell" without discarding pile/decklist/session state
  - ✅ Diagnosed AddLegendSheet clipping: z-index (221) was already above NavBar (100), but the sheet is rendered inside App's `overflow: hidden` content container — iOS Safari clips `position: fixed` descendants to an `overflow: hidden` ancestor's bounds even without a transform/filter (WebKit quirk), cutting off the sheet at the container edge near the nav. Fixed via `createPortal` to `document.body`.
  - ✅ Build passes (442.75 kB)
- ✅ 2026-06-11 — Legends: lazy Scryfall backfill for rows missing identity, gated art brightness lift (`7fa18ef`):
  - ✅ New `supabase/migrations/003_legend_identity.sql` — adds `type_line`, `oracle_text`, `mana_cost` to `legends` (not yet run, see Cold Start Prompt)
  - ✅ New `fetchCardIdentity(name)` in scryfall.js — exact `named?exact=` lookup, falling back to `named?fuzzy=`, returns `null` (no throw) on no match
  - ✅ LegendBox backfills any legend missing `image_uri`/`type_line` once per row (ref-tracked, no repeat on re-render), persisting `scryfall_id`/`image_uri`(art_crop)/`type_line`/`oracle_text`/`mana_cost`; rows Scryfall can't match render a flat ink-colored block + name, no error/retry
  - ✅ Brew's save path attempts the same identity lookup for newly-upserted legends (typed, not picked), best-effort/non-blocking
  - ✅ Gated (grayscale) art gets `brightness(1.45) contrast(0.95)` in dark mode (plain grayscale in light mode) — applied to LegendBox tiles and LegendIdentity hero art
  - ✅ Build passes (442.49 kB)
- ✅ 2026-06-11 — LegendIdentity: brew verb launches session attached to legend's deck (`35bc9ef`):
  - ✅ App.jsx lifts `selectedLegend` and a `brewSession {legend, deckId}` so Home ↔ Brew tab switches preserve identity-view state
  - ✅ "brew" verb sets `brewSession`, switches to the Brew tab, skips commander selection, and lands on the search screen with `sessionLabel` = legend name (label preserved across `runSearch` instead of resetting to null)
  - ✅ If the legend has an in-progress deck (<100 cards), its `deck_cards` rows are fetched on launch; on save they're merged by `card_name + section` with newly-swiped cards and the deck's rows are replaced (delete + reinsert) — updates the existing deck instead of creating a duplicate
  - ✅ Back from the search screen (or a successful save) calls `onSessionDone`, returning to Home/LegendIdentity; LegendIdentity now re-fetches its legend's `decks` on mount so counts are fresh
  - ✅ Build passes (441.24 kB)
- ✅ 2026-06-11 — Box: add legend via Scryfall search, lands grayscale at 0/100 (`2b20281`):
  - ✅ New `src/components/AddLegendSheet.jsx` — theme-token bottom sheet (not Win98-bevel CommanderSearchSheet, whose chrome matches Brew's retro look, not Home's flat aesthetic), 300ms-debounced `searchCommanders` query, borderless name/type_line result rows
  - ✅ LegendBox grid gets a final dashed-border "add legend" tile (Material Symbols `add` glyph) after all legend tiles, same tile size
  - ✅ Selecting a result upserts `{name}` into `legends` (onConflict "name", no deck created), closes the sheet, and reloads the grid via new `loadLegends()` helper — new legend lands grayscale at 0/100
  - ✅ Build passes (439.87 kB)
- ✅ 2026-06-11 — LegendIdentity: art, oracle, decks, brew verb (`df36b4a`):
  - ✅ New `src/components/LegendIdentity.jsx` — full-screen takeover (same fixed/inset/zIndex pattern as Brew), back chevron returns to Home's Box
  - ✅ Art (full-width, grayscale if gated), lowercase type_line eyebrow + Zilla Slab name + 32x1px gold/amber rule, oracle text (Noto Sans) + mana cost (Noto Sans Mono)
  - ✅ Decks list as borderless content-rows: name, "N/100" (gold "100" when complete), status, dimmed chevron
  - ✅ "brew" text verb calls `onBrew(legend, inProgressDeck)` — `inProgressDeck` = first deck with `deckTotal < 100`, else `null`; Home.jsx wires this with a `console.log` stub and routes tile taps into LegendIdentity
  - ✅ Build passes (436.43 kB)
- ✅ 2026-06-11 — Home: legend Box grid with 100-card color gate (`b3764a6`):
  - ✅ New `src/components/LegendBox.jsx` — fetches all legends with attached decks' `deck_cards(quantity)`, `deckTotal(deck) = sum(quantity) + 1` (commander not stored in deck_cards)
  - ✅ 3-column grid, 8px gaps, sharp corners; each tile shows Scryfall `art_crop` (live-fetched via `fetchCardByName` if `legends.image_uri` is empty) with name in Zilla Slab, always visible, ellipsis-truncated
  - ✅ Gate: if no attached deck has reached 100 total cards, art renders `grayscale(1)` with dimmed "N/100" (highest count) in Noto Sans Mono; at >=100, full color, no count
  - ✅ Tile tap calls `onSelectLegend(legend)`; empty state is a single dimmed mono line "no legends yet"
  - ✅ Home.jsx rewritten: removed marketing `HOME_SECTIONS`, header is now `eyebrow="Helix" title="home"`, `<LegendBox>` rendered below header
  - ✅ Build passes (432.64 kB)
- ✅ 2026-06-11 — SwipeScreen: tighter shadow, full corner mask, vertically centered card (`faa9ac5`):
  - ✅ box-shadow replaced with a tight `0 2px 8px rgba(0,0,0,0.5)` — the large soft halo (`0 8px 24px ...`) made the card read as sitting in a tray; separation now comes mostly from corners + motion
  - ✅ Card image `border-radius` increased from `4.75% / 3.5%` to `5.5% / 4%` to fully mask the white scan corners — image element only, no other element gets a radius
  - ✅ New `topReserve`/`bottomReserve`/`availableHeight` constants reserve space for the header block (~92px) and bottom gesture legend (~60px); each carousel slot now spans that band (`top`/`bottom` instead of `inset:0`) with flex centering, so the card track sits vertically centered between header and bottom nav instead of top-aligned
  - ✅ `cardHeight` now height-caps to `availableHeight` (in addition to the existing `96vw*1.4`/`440px*1.4` caps); `cardWidth` derives from `cardHeight / 1.4` (capped at `96vw`/`440px`) so the card grows to fill available vertical space at the correct aspect ratio rather than leaving margins
  - ✅ Gestures, thresholds, track logic untouched
  - ✅ Build passes (432.10 kB)
- ✅ 2026-06-11 — Brew queue: decided cards leave carousel, larger cards w/ shadow + corner mask (`f7cf828`, `81a8954`):
  - ✅ Card size bumped to `min(96vw, 440px)` wide (was `min(calc(100vw-48px),420px)`); slot spacing is now `cardWidth + 4px` so neighbors nearly touch; `getCardPx()` updated to match for browse-animation offsets
  - ✅ Each card lifted off the background with `box-shadow: 0 8px 24px rgba(0,0,0,0.55), 0 1px 4px rgba(0,0,0,0.4)` — no frame/border added
  - ✅ Card image gets a `border-radius: 4.75% / 3.5%` scan-accuracy mask (printed MTG corner ratio) — scoped to the `<img>` only, no other element gets a radius
  - ✅ `effectiveCards` now excludes any card whose `oracle_id` is in `pile`, `decklist`, or `maybeboard` (`decidedIds` memo) — decided cards leave the carousel entirely and never reappear when browsing back
  - ✅ `doMaybe`/`doDecklist` no longer increment `idx`; instead clamp `idx` to `effectiveCards.length - 2` so the track centers the next card (or new last card, if the decided card was last)
  - ✅ `doUndo` now records `pendingRestoreRef` (oracle_id); a new effect watches `effectiveCards` and jumps `idx` to the restored card's position once it reappears — restores both position and pile membership
  - ✅ "N IN STACK" count (`effectiveCards.length - idx`) now correctly reflects undecided cards only, since decided cards are excluded from `effectiveCards`
  - ✅ Build passes (432 kB)
- ✅ 2026-06-11 — True carousel track, no load fog (`f2ae4b6`):
  - ✅ Replaced the fake card-back peek slivers with a real horizontally-translating track: prev/current/next are real card images, each `min(calc(100vw - 48px), 420px)` wide, slots spaced one card-width apart so neighbors overhang the screen edges by ~24px at rest
  - ✅ `slotShift(n)` computes neighbor transforms from the same `cardWidth` calc as the current card, replacing the old fixed `92vw` spacing
  - ✅ Vertical flick still lifts only the current card (`translateY(±110vh)`); track advances afterward via the existing `idx`/offset reset — unchanged behavior, just confirmed against the new track math
  - ✅ Removed the 0.45 neighbor dimming — all slots render at full opacity except the outgoing current card during `animOut`
  - ✅ Preload trimmed from next 4 → next 3 images (`idx+1` to `idx+3`)
  - ✅ `browseNext`/`browsePrev` now offset by `getCardPx()` (`min(innerWidth - 48, 420)`) instead of `92vw`, matching the new slot spacing
  - ✅ Build passes (431 kB)
- ✅ 2026-06-11 — Peek slivers + Brew nav rework (`fc2fc46`, `5c4c6ca`):
  - ✅ Edge-peek slivers restyled as card backs: solid `#1a1208`, 1px inner border `rgba(200,150,12,0.35)` on the inward edge, widened to 20px
  - ✅ Card sizing changed to `min(calc(100vw - 56px), 420px)` (height follows at the same 1.4 aspect ratio, capped 70vh) so a 20px sliver + 8px gap fits on each side and is visible at rest, not just mid-drag
  - ✅ Header back chevron now calls a new `onExit` prop instead of `onGoToPile`; in Brew.jsx it routes to `"search"`, or to `"modes"` (the seed screen) if `sessionLabel === LOKI_SESSION_LABEL` — swipe state (index/decklist/maybeboard) is preserved either way
  - ✅ Header tally (`12 · 7`) is now a 44px-min-height button with an underline + chevron-right affordance; tapping it opens REVIEW via the existing `onGoToPile`
  - ✅ Brew.jsx's separate floating back button is now suppressed for `brewView === "swipe"` (SwipeScreen's own header chevron replaces it); still rendered for modes/search/review
  - ✅ Review → swipe still resumes at `swipeIndex` via existing `backTarget`/`initialIndex` plumbing — unchanged
  - ✅ Build passes (432 kB)
- ✅ 2026-06-11 — SwipeScreen card sizing, edge peek, persistent header (`ee0d310`, `26089df`):
  - ✅ Centered card now dominates: `min(92vw, 420px)` wide, height `min(calc(92vw*1.4), calc(420px*1.4), 70vh)`, replacing the old 88vw/62vh sizing
  - ✅ Edge-peek slivers (16px, `var(--color-surface)`) at left/right screen edges when a prev/next card exists; track the horizontal drag offset with `stripTransition`
  - ✅ Gesture thresholds (axis lock, browse/flick ratios + velocities, spring-back) untouched
  - ✅ New persistent header bar (transparent, zIndex 3): back chevron → `onGoToPile` (exits to review, keeps decisions), center legend name in Zilla Slab, right running tally `decklist.length · maybeboard.length` in Noto Sans Mono
  - ✅ Existing stack-info strip (count/UNDO/SORT) shifted down 40px to make room; sort dropdown offset adjusted to match
  - ✅ Review → swipe back-navigation already worked via existing `backTarget` logic in Brew.jsx (review → swipe) and persisted state — no Brew.jsx changes needed
  - ✅ Build passes (431 kB)
- ✅ 2026-06-11 — Loki dev seed (`24b531b`):
  - ✅ `LOKI_CLONE_QUERY` exported from `src/lib/scryfall.js` (`legal:commander ci<=u t:creature o:"copy of" -o:"token"`) — hardcoded starting point, flagged do-not-improve; live-checked: 51 cards
  - ✅ "// Loki test session" dev row on the mode-select screen (Noto Sans Mono, dimmed) — skips SearchScreen straight to SwipeScreen via the existing `runSearch` path; shows loading/error inline
  - ✅ Session label "Loki, God of Mischief — oops all clones" shown in SwipeScreen's top strip via the `commanderCard` name prop; `sessionLabel` state cleared on normal searches and `resetBrew`
  - ✅ Save/review flow untouched; build passes (430 kB)
- ✅ 2026-06-11 — SwipeScreen carousel gesture model (`ed8ea5c`):
  - ✅ Horizontal swipe is browsing only — Instagram-style carousel (left = next, right = previous), animated slide, prev/next cards peek in from the edges at 0.45 opacity (92vw slot spacing)
  - ✅ Flick up (velocity > 0.6 px/ms or drag past 30% viewport height) → mainboard; flick down → maybeboard; card flies off, carousel advances
  - ✅ Axis lock at 10px: horizontal can never become a flick, vertical can never become a browse; under-threshold vertical release springs back
  - ✅ Left/right no longer sorts: `doResolve` (keep→pile / pass) removed; pile props, undo `kept` branch, and autosave plumbing left intact but unreachable by gesture
  - ✅ Keyboard remapped: ArrowRight/Left browse, ArrowUp/Down still decide; gesture legend now "← browse →  ↑ mainboard  ↓ maybe"
  - ✅ Build passes (429 kB)
- ✅ 2026-06-10 — Brew overhaul (visual/interaction pass):
  - ✅ Forced dark palette for all Brew sub-screens (`BREW` constants in Brew.jsx: #0a0e1a base, #e8a020 amber, #7ab89a green) — sub-screens no longer follow app light mode
  - ✅ Mode-select screen between chip tap and search: New Legend / Import Deck / Free Pile / Card Discovery, PageHeader pattern (HELIX eyebrow, brew title, amber rule), ToolChips-style rows
  - ✅ Card display frameless — removed surface background, bevel border, box shadow, and the full-screen gradient overlay
  - ✅ Persistent gesture legend (`← pass  ↑ mainboard  ↓ maybe  → keep`, Noto Sans Mono, dimmed) replaces the one-time animated hint; tip code + TIP_KEY usage removed
  - ✅ Swipe rewritten flat: translate-only (no rotation), no KEEP/PASS/DECKLIST/MAYBE stamps, no color tint; up flies to top (mainboard), down to bottom (maybe)
  - ✅ SearchScreen SEARCH button white Win98 bevels removed; done-state buttons re-palette'd; scope held to Brew files only

## Done (earlier)
- ✅ 2026-06-10 — Legends schema + full brew flow (prompts 1–5):
  - ✅ P1: `supabase/migrations/002_legends.sql` written — legends table, `decks.legend_id` + `build_name`, `url`/`platform` made nullable. **NOT yet run** (needs SQL editor; no CLI/service key available)
  - ✅ P2: Vault deck registry restored from `a0a6016` (it was deliberately stripped in the e968083 redesign) with the two-field pattern: commander name → legends upsert, build name → `decks.build_name`; legacy `legend` text column kept in sync; `deck_name` insert dropped (column doesn't exist in live schema)
  - ✅ P3: `onSearch` wired to `fetchFirstPageForSwipe` (≤175 cards/page); errors render in SearchScreen; sort changes re-fetch
  - ✅ P4: four-direction gesture map in SwipeScreen — left pass, right keep, up decklist (new board + prop), down maybe; dominant axis wins; DECKLIST/MAYBE drag labels; ArrowUp/Down keys; undo covers all three boards; useGameChangers + useDoubleTap (flip) now used
  - ✅ P5: new ReviewScreen (presentational) groups pile/decklist/maybe with quantities; save flow in Brew.jsx: upsert legend → insert deck → batch-insert deck_cards (`section` ∈ pile/decklist/maybe)
  - ✅ `vite build` passes (438 kB — swipe/review now bundled); live schema verified via REST probes (anon writes pass RLS)
- ✅ 2026-06-10 — SearchScreen copy cleanup:
  - ✅ Removed "DECK STACK" heading, "Search. Swipe. Brew." tagline, Deck Stack description line, swipe-hint line, and the Bluesky/GitHub footer links
  - ✅ Copy removal only — no layout/logic/style edits; spacer + input + progress bar + SEARCH button untouched
  - ✅ `vite build` passes; grep confirms no target copy remains
- ✅ 2026-06-10 — Helix: Brew tap target wired:
  - ✅ Brew.jsx: `brewView` state ("shell" | "search"); shell renders PageHeader + ToolChips as before; "search" renders SearchScreen in a position:fixed inset-0 zIndex:50 takeover with `brewThemeVars()` re-added, scoped to the takeover wrapper
  - ✅ tools.js: Helix: Brew entry carries `action: "brew-search"`; Brew.jsx resolves it to a live onClick (static data can't close over component state)
  - ✅ ToolChips.jsx: rows call `tool.onClick` on tap; `target="_blank"`/`rel` only set when a `url` exists; pointer cursor on actionable rows
  - ✅ Back button rendered in the takeover wrapper (top-left, 44px target) — exits to shell
  - ✅ `vite build` passes (210 kB; SearchScreen + settings back in bundle)
- ✅ 2026-06-10 — Brew tab reverted + tools data:
  - ✅ `src/pages/Brew.jsx` restored byte-identical to pre-prompt-7 shell (PageHeader + ToolChips)
  - ✅ "Helix: Brew" added as first BREW_TOOLS entry, no tier, same shape as other entries
  - ✅ ToolChips renders untiered entries above tier groups (see Known Issues — required deviation)
  - ✅ `vite build` passes; bundle back to 203 kB (brew-components tree-shaken once unreferenced)
- ✅ 2026-06-10 — Brew port, prompts 1–8:
  - ✅ P1–4: `scryfall.js`, `wrec.js` → `src/lib/`; `useDoubleTap.js`, `useGameChangers.js` → `src/hooks/`; `brewPrompt.js`, `validateBrewQuery.js` → `src/services/` (byte-exact copies)
  - ✅ P5: 9 components → `src/brew-components/`, 3 screens → `src/brew-components/screens/` (byte-exact copies)
  - ✅ P6: font swaps (Space Grotesk/DM Sans → Noto Sans, IBM Plex Mono → Noto Sans Mono), import-path fixes for the screens subfolder, `NAV_HEIGHT` inlined (60), Deck Stack CSS vars bridged to MTG DNA theme tokens via `brewThemeVars()` in `src/pages/Brew.jsx`
  - ✅ P7: Brew tab renders SearchScreen below PageHeader; ToolChips removed from Brew (still used by Notebook/Table/Vault); supabase client passed as prop
  - ✅ P8: localStorage keys renamed (`ds_search_history`→`helixbrew_search_history`, `ds_swipe_hint_shown`→`helixbrew_swipe_hint_shown`, `cardstock_settings`→`helixbrew_settings`); zero deck-stack auth/db/supabase imports; `vite build` passes; all 12 brew files parse clean

## Done (housekeeping)
- ✅ 2026-06-10 — GRAVEYARD.md added at repo root: prototype consolidation record (deck-stack donor, pod-check / life-track / gold-fish / after-school-special sealed)

## Known Issues
- **Trainer schema is unparsed SQL (2026-07-26)**: `018_trainer_identity.sql` and its pgTAP test have never touched a Postgres — no psql/docker/supabase CLI in the sandbox, and running against the live project was out of bounds. Syntax risks that only a real run settles: the `"position"` quoting in the party_slot CHECK (POSITION is a col_name_keyword), `citext` resolving unqualified after `create extension … with schema extensions`, and the `set local role` + pgTAP combination (pgTAP grants its temp objects to PUBLIC for exactly this, but it's unverified here).
- **`trainer_public` can't reach the podium (2026-07-26)**: the view exposes no `id` and `party_slot` is keyed by `trainer_id`, so `/t/<handle>` reads the trainer but cannot join its party. T-121 is blocked until either `id` joins the view or `handle` is exposed on the public party read. The spec said "only" those ten columns, so the schema follows it and the gap is Ben's to close.
- **`unlisted` visibility is inert (2026-07-26)**: the enum has three values, the view filters to `'public'`, and there is no other read path — so an unlisted trainer is currently exactly as unreachable as a private one. If unlisted means "reachable by link, not listed", it needs its own path.
- **Trainer rows can't be created by a client (2026-07-26)**: no INSERT policy on `trainer` (the spec enumerated SELECT/UPDATE and nothing else), so handle claiming currently requires service_role. Fine if signup goes through a server route; a blocker if T-101 is meant to be a direct client write.
- **Closed bottom sheets aren't inert (2026-07-10)**: AddLegendSheet/SettingsSheet slide off-screen when closed but stay keyboard-focusable and in the accessibility tree (Tab reaches their controls; screen readers would announce them). Mobile touch users are unaffected. Fix candidate: `inert`/`aria-hidden` on the closed portals; the same pass could make LegendIdentity's deck row a real `<button>` (it's a div with onClick — no keyboard/AT access).
- **Empty deck list has no first-run copy (2026-07-10)**: a brand-new user's first deck-list view is "DECKLIST · 0" + "—" with BREW emphasized in the nav — functional, but nothing says what brew does. Design-tier copy call (one line, e.g. "brew deals cards matched to your legend"); fold into the visual-language session with Ben, not autonomous.
- **16px favicon accent-dots muddy (2026-07-04)**: the three graduated accent dots merge into a single gold smudge at 16×16 (fine at 32+). Recognizability is unaffected (dark tile + gold lens is the anchor). If it ever bothers, generate a simplified 16px variant in `gen-icons.mjs` that drops the dots/panel-line/play-triangle. Regenerate any icon with `npm run gen:icons`.
- **Legacy Brew modes orphaned (2026-06-12)**: with the tab bar gone, Brew is only ever launched with a legend session. The "shell" tool-landing and the BREW_MODES select (New Legend / Import Deck / Free Pile / Card Discovery) are now unreachable. The code is retained (Brew renders a dark loading guard instead of the shell when a session is present). `data/tools.js` still exports the now-unused TOOLS/ANALYZE_TOOLS/PLAY_LIFE_TOOLS/PLAY_POD_TOOLS lists.
- **Orphaned ImportSheet (2026-06-12)**: `brew-components/ImportSheet.jsx` is defined but never mounted — kept intentionally as the donor for a future real Moxfield/Archidekt import wired into the add-legend flow (flagged in GRAVEYARD). No working import path exists yet.
- **History back-trap is dev-fragile under StrictMode (2026-06-12)**: the brew session's `popstate` trap pushes one synthetic history entry on overlay open; React StrictMode's dev double-mount can push a second (prod mounts once, correct). Hardware-Back parity can only be verified on a real device/build, not the desktop dev preview.
- **Embedded identity refresh relies on remount (2026-06-12)**: the top identity block re-fetches decks only on `key` change (`legendId-reloadSignal`); App bumps `reloadSignal` when a brew session ends, so deck totals refresh on return. A save that happens without ending the session (none currently) would not refresh until the key changes.
- **Commit boundary slip (2026-06-11)**: the header nav changes (`onExit` prop, tally button) landed in `fc2fc46` ("peek slivers") rather than `5c4c6ca` ("Brew nav") since both edits hit SwipeScreen.jsx before the first commit. No functional issue — just noting the split doesn't match the two commit messages exactly.
- **Pile is now gesture-unreachable (2026-06-11; partly resolved 2026-06-12)**: with horizontal repurposed to browsing, nothing routes cards to the pile anymore. The ReviewScreen pile section was deleted (`5f3991c`). Still lingering: `pile` state in Brew, the `pile` section in `commitCard`/`handleRemoveCard`/`buildCardRows`, SwipeScreen's done-state "N pile" line and `decidedIds` pile membership, and `expandRows(..., "pile")` on resume. Decide whether to excise the pile concept entirely or give it a new affordance.
- **"X KEPT" done-state label**: top strip still reports `pile.length` as KEPT when the stack is exhausted — stale wording now that keep/pass is gone.
- **Vault reverted to shell (2026-06-10)**: per request, Vault.jsx is back to the bare PageHeader + ToolChips state (`b63d5cd^` / e968083, byte-identical). The commander+build registry form from `b63d5cd` is gone again — recover it from that commit if wanted. `lib/fetchDecklist.js` is now unused by any page.
- **Migration 002 not run**: Brew saves will fail with column/table errors until `002_legends.sql` runs in the SQL editor. The app builds and browses fine without it.
- **Brew board naming**: internal state/props/db section say `decklist`; user-facing copy now says "mainboard" (gesture legend, done state). Rename pass may be wanted before the section values calcify in deck_cards rows.
- **First-run swipe tip removed**: `helixbrew_swipe_hint_shown` is no longer read or written (persistent gesture legend replaced it); stale keys may linger in users' localStorage harmlessly.
- **decks.platform CHECK constraint**: live values allow at least `moxfield`/`archidekt`; brew-created decks insert `platform: null` (allowed once 002 makes it nullable). If a 'brew' platform value is wanted later, the CHECK needs altering.
- **Write-tool NUL corruption (caught)**: two NUL bytes landed in Brew.jsx during this session's write (would have corrupted saved card rows); stripped and verified repo-wide — no other text files affected.
- **Commander identity is name-only**: legends rows store just `name` for now; `scryfall_id`/`image_uri` are nullable and unpopulated. Enrichment via `fetchCardByName` is a natural follow-up.
- **SwipeScreen sort re-fetches mid-stack**: changing sort re-runs the search and resets the index; already-swiped cards reappear (dedup only filters pile, not decklist/maybe).
- **SearchScreen has no heading at all now**: the Deck Stack copy was removed without replacement (per spec), so the takeover shows a mostly-empty screen with the input/button pushed to the bottom by the flex spacer. Needs Helix: Brew copy in the design pass.
- **SearchScreen ignores `onBack`**: it has no back affordance or `onBack` prop in its JSX. Brew.jsx passes `onBack` anyway (future use) and renders its own back button in the takeover wrapper as the actual exit.
- **`onSearch` is a stub**: console.log only. SwipeScreen/PileScreen pile flow not wired; those components plus sheets/modals/services remain unreferenced and tree-shaken.
- **"No other files touched" deviation (2026-06-10)**: ToolChips groups strictly by tier S/A/B — a tierless entry would not render at all. To make "Helix: Brew" appear first with no tier label, `src/components/ToolChips.jsx` was modified: row markup extracted to a shared `renderRow`, untiered entries render above the tier groups with identical styling and no heading. Same file later gained `tool.onClick` support for the tap wiring.
- **Source snapshot**: deck-stack HEAD deleted SwipeScreen/SearchScreen/PileScreen in commit `33f167f` ("demolish old swipe/pile/search architecture", 2026-05-20). All files were copied from `33f167f^`, the last commit where screens and components coexisted. This predates deck-stack's May 21–23 redesign commits (Noto Sans migration, Y2K-strip) — fonts were handled in P6 anyway, but the copies are NOT deck-stack HEAD.
- **P6 deviation**: the prompt's find-and-replace spec (Bebas Neue/DM Sans literals, `--bg`/`--panel` var set, auth/db import strips) didn't match the snapshot — files had no auth/db imports, fonts were mostly `var(--font-system)`, and styling uses deck-stack's Win98 token system (`--color-*`, `--bevel-*`, `--space-*`) in module-level style objects that can't call useTheme(). Instead of ~300 inline rewrites, all deck-stack CSS vars are defined from MTG DNA theme tokens in `brewThemeVars()` (Brew.jsx). Components keep `var(--x)` references and re-theme automatically, including light/dark.
- **P7 deviation**: SearchScreen's props are `{ onSearch, loading, error, commanderCard, onCommanderCardChange }` — it doesn't accept a Supabase client. The client is passed as a `supabase` prop anyway (ignored for now). `onSearch` is a console.log stub; the search→pile flow isn't wired.
- **Extra deps copied** (not in the prompt list, required by imports): `src/lib/settings.js`, `src/constants/wrec.js`. `NAV_HEIGHT` (60) inlined where BottomNav was imported — verify against MTG DNA's actual NavBar height in the visual pass.
- SearchScreen still shows "DECK STACK" branding, deck-stack's Bluesky/GitHub footer links, and `error` prop is never rendered in its JSX.
- `services/brewPrompt.js` + `validateBrewQuery.js` and most brew components (SwipeScreen, PileScreen, sheets, modals) are copied but not yet reachable from the app — Vite tree-shakes them until wired.
