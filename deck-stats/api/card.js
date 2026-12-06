// GET /api/card?id=<10 hex> — the saved score behind one Bracket Card page.
//
// Read-only and public: the row was written by /api/analyze from ScryCheck's own
// response (see supabase/migrations/038). Reading never calls ScryCheck, so a
// scan can't spend quota; the score changes only when the owner re-analyzes.

module.exports = async (req, res) => {
  if (req.method !== "GET") { res.status(405).json({ error: "GET only" }); return; }

  const id = String(req.query?.id ?? "");
  if (!/^[0-9a-f]{10}$/.test(id)) { res.status(404).json({ error: "No such card." }); return; }

  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!base || !key) { res.status(500).json({ error: "Cards aren't configured on this deploy yet." }); return; }

  try {
    const r = await fetch(
      `${base}/rest/v1/deck_stats_cards?id=eq.${id}&select=name,commanders,score,bracket,vectors,source_url,scrycheck_url,scoring_version,scored_at&limit=1`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
    );
    if (!r.ok) throw new Error(`supabase ${r.status}`);
    const row = (await r.json())[0];
    if (!row) { res.status(404).json({ error: "No such card." }); return; }
    // A minute at the edge: a re-analysis shows up quickly, a busy table doesn't
    // get hit on every scan.
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=600");
    res.status(200).json(row);
  } catch (err) {
    console.error("card: read failed", err);
    res.status(502).json({ error: "Couldn't load this card. Try again in a moment." });
  }
};
