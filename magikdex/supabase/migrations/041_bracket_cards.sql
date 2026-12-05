-- 041_bracket_cards.sql — a permanent page per Bracket Card deck
--
-- Ben, 2026-12-04: a printed Bracket Card goes out of date when the owner
-- changes the deck. The QR now points at bracketcard/d/<id>, a page that
-- shows the LATEST saved ScryCheck grade, so the printed card keeps working.
--
-- One row per deck page. The owner re-analyzes → the row is overwritten (same
-- id, so the printed QR still resolves). A scan only READS this row and never
-- calls ScryCheck.
--
-- Bracket Card has no accounts, so ownership is a secret edit token kept in
-- the owner's browser; only its sha256 is stored here.
--
-- Written and read ONLY by deck-stats' Vercel functions with the service-role
-- key: RLS on with no policies, and no grants to anon/authenticated. Every
-- value is what ScryCheck returned (see deck-stats/api/analyze.js normalize()),
-- except graded_at, which is our server's clock (ScryCheck sends no timestamp).

begin;

create table public.bracket_cards (
  id               text primary key check (id ~ '^[A-Za-z0-9]{10}$'),
  edit_token_hash  text not null,
  title            text,
  commanders       text[] not null default '{}',
  source_url       text,                    -- Moxfield / Archidekt link, if any
  scrycheck_url    text,                    -- ScryCheck's deckUrl
  score            text,                    -- powerLevel.level
  bracket          smallint,                -- bracket.number
  speed            smallint,                -- vectors.velocity
  consistency      smallint,                -- vectors.consistency
  interaction      smallint,                -- vectors.interaction
  mana_base        smallint,                -- vectors.efficiency
  threats          smallint,                -- vectors.lethality
  deck_hash        text,
  scoring_version  text,
  graded_at        timestamptz not null,    -- the "as of" date
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

alter table public.bracket_cards enable row level security;
revoke all on public.bracket_cards from anon, authenticated;

commit;
