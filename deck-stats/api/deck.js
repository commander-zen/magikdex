// GET /api/deck?id=<10 chars> — the latest saved grade for one deck's page.
//
// This is what a scanned QR reads (deck.html, served at /d/<id>). It only
// reads bracket_cards, which api/analyze.js writes on every analysis. It
// NEVER calls ScryCheck: a deck is re-graded when its owner re-analyzes it,
// not when someone scans the card.
//
// Every value is what ScryCheck returned, except gradedAt (our server's clock
// when it was graded, the card's "as of" date). The edit token hash is never
// selected.

const PAGE_ID = /^[A-Za-z0-9]{10}$/;
const COLUMNS = [
  "id", "title", "commanders", "source_url", "scrycheck_url", "score", "bracket",
  "speed", "consistency", "interaction", "mana_base", "threats",
  "deck_hash", "scoring_version", "graded_at",
].join(",");

module.exports = async (req, res) => {
  if (req.method !== "GET") { res.status(405).json({ error: "GET only" }); return; }

  const id = String(req.query?.id ?? "");
  if (!PAGE_ID.test(id)) { res.status(404).json({ error: "No Bracket Card here." }); return; }

  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) {
    console.error("deck: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY missing");
    res.status(500).json({ error: "Deck pages aren't configured on this deploy yet." });
    return;
  }

  // Same header rule as analyze.js: sb_secret_ keys go in apikey only.
  const headers = { apikey: key };
  if (!key.startsWith("sb_")) headers.Authorization = `Bearer ${key}`;

  try {
    const dbRes = await fetch(`${base}/rest/v1/bracket_cards?select=${COLUMNS}&id=eq.${id}`, { headers });
    if (!dbRes.ok) throw new Error(`bracket_cards read ${dbRes.status}`);
    const [row] = await dbRes.json();
    if (!row) { res.status(404).json({ error: "No Bracket Card here." }); return; }

    // A re-analysis shows up within a minute; scans in between share one read.
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60, stale-while-revalidate=300");
    res.status(200).json({
      id: row.id,
      name: row.title,
      commanders: row.commanders ?? [],
      sourceUrl: row.source_url,
      deckUrl: row.scrycheck_url,
      score: row.score,
      bracket: row.bracket,
      vectors: {
        speed: row.speed,
        consistency: row.consistency,
        interaction: row.interaction,
        manaBase: row.mana_base,
        threats: row.threats,
      },
      deckHash: row.deck_hash,
      scoringVersion: row.scoring_version,
      gradedAt: row.graded_at,
    });
  } catch (err) {
    console.error("deck: read failed", err);
    res.status(502).json({ error: "Couldn't load this deck. Try again in a moment." });
  }
};
