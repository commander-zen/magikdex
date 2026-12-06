-- 038_deck_stats_cards.sql — the saved score behind each deckStats Bracket Card
--
-- ⚠️ NOT YET APPLIED TO PRODUCTION.
--
-- A printed deckStats card carries a QR code. That QR points at
-- /c/<id> on the deck-stats site, a permanent page for ONE deck, and that page
-- reads this table. So when the owner swaps cards and runs a new analysis, the
-- row changes and the SAME printed QR shows the new score and all five vectors.
--
-- ── Identity ────────────────────────────────────────────────────────────────
-- id is a short hash of the deck's Moxfield/Archidekt identity (not of its
-- contents), computed by deck-stats/api/analyze.js. Re-analysing the same deck
-- link always lands on the same row. Pasted lists have no stable identity, so
-- they get no row and no page.
--
-- ── Who writes ──────────────────────────────────────────────────────────────
-- Only the deck-stats serverless function, with the service-role key
-- (SUPABASE_SERVICE_ROLE_KEY, Vercel env, never the browser). Values come from
-- ScryCheck's response, never from the request body, so a page can't be forged
-- by posting numbers at it. Anyone may READ: the page is public by design.
--
-- ── Refresh policy ──────────────────────────────────────────────────────────
-- A row changes only when the owner re-runs the analysis (ScryCheck asked that
-- a deck be checked when it changes, not on every view). scoring_version rides
-- along because ScryCheck re-scores: a number is only meaningful with the
-- version that produced it (see 035).

create table if not exists public.deck_stats_cards (
  id              text primary key check (id ~ '^[0-9a-f]{10}$'),
  source_url      text not null,
  name            text,
  commanders      text[] not null default '{}',
  score           text,
  bracket         smallint check (bracket between 1 and 5),
  vectors         jsonb not null default '{}'::jsonb,
  scrycheck_url   text,
  scoring_version text,
  scored_at       timestamptz not null default now(),
  created_at      timestamptz not null default now()
);

alter table public.deck_stats_cards enable row level security;

drop policy if exists "deck_stats_cards are public" on public.deck_stats_cards;
create policy "deck_stats_cards are public"
  on public.deck_stats_cards for select
  to anon, authenticated
  using (true);

-- No insert/update/delete policy: only the service role (which bypasses RLS)
-- can write.
