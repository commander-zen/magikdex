// POST /api/analyze — runs a ScryCheck analysis and returns what the card prints.
//
// Two request shapes, the same two ScryCheck accepts:
//   { "url": "<moxfield-or-archidekt-deck-url>" }
//   { "deckName": "…", "commanders": ["…"], "deckList": "1 Sol Ring\n…" }
//
// Lifted from magikdex/api/scrycheck.js. Same rules:
// ⚠️ SCRYCHECK_API_KEY lives in Vercel env and is read ONLY here. ScryCheck's
// terms forbid browser-side calls and committing the key.
//
// ⚠️ THE ONE DIFFERENCE, AND IT MATTERS: magikdex requires a Supabase session
// before it will spend a call. Bracket Card has no accounts, so the controls are
// a per-IP throttle, a global cap under ScryCheck's per-minute limit, a pause
// when ScryCheck says the key is out of requests, and a cache. That is a speed
// bump, not a lock — anyone who rotates IPs can still burn the daily quota
// (500 fresh checks per UTC day by default, per ScryCheck's v1 docs). If
// ScryCheck usage ever looks wrong, tighten this first.

const crypto = require("node:crypto");

const SCRYCHECK_ENDPOINT = "https://scrycheck.com/api/v1/analyze";

// Pasted lists are capped well above any real Commander list (100 lines of
// "1 Card Name (SET) 123" is ~4k chars) so a junk body never reaches ScryCheck.
const MAX_LIST_CHARS = 20_000;
const MAX_NAME_CHARS = 150;

function isSupportedDeckUrl(raw) {
  try {
    const host = new URL(raw).hostname.replace(/^www\./, "").toLowerCase();
    return host === "moxfield.com" || host === "archidekt.com";
  } catch {
    return false;
  }
}

// ScryCheck v1 error codes → what this function answers. Codes and their HTTP
// statuses are from ScryCheck's v1 API docs. UNAUTHORIZED is handled apart
// (it means OUR key is wrong, not the visitor's deck), and so are the two
// limit codes (they pause every request on this instance, see below).
const ERROR_MAP = {
  INVALID_REQUEST:         [400, "ScryCheck couldn't read that deck. Check the link or list."],
  UNSUPPORTED_SOURCE:      [400, "ScryCheck reads Moxfield and Archidekt links only."],
  DECK_NOT_FOUND:          [404, "Couldn't find that deck. Is it public?"],
  NOT_ANALYZED:            [404, "ScryCheck hasn't graded that deck yet. Try again."],
  SOURCE_UNAVAILABLE:      [502, "Moxfield or Archidekt didn't answer. Try again in a few minutes."],
  ANALYSIS_FAILED:         [502, "ScryCheck couldn't analyze that deck."],
  TEMPORARILY_UNAVAILABLE: [503, "ScryCheck is down for a moment. Try again in a few minutes."],
};

const NOT_CONFIGURED = "Deck analysis isn't configured on this deploy yet.";

// Turn the request body into exactly what gets sent to ScryCheck, or an error
// message. Only whitelisted fields are forwarded.
function buildPayload(body) {
  const url = String(body?.url ?? "").trim();
  if (url) {
    return isSupportedDeckUrl(url)
      ? { payload: { url } }
      : { error: "Paste a public Moxfield or Archidekt deck link." };
  }

  const deckList = String(body?.deckList ?? "").trim();
  const commanders = (Array.isArray(body?.commanders) ? body.commanders : [])
    .map(c => String(c ?? "").trim()).filter(Boolean);
  const deckName = String(body?.deckName ?? "").trim().slice(0, MAX_NAME_CHARS);

  if (!deckList) return { error: "Paste a deck link or a deck list." };
  if (deckList.length > MAX_LIST_CHARS) return { error: "That list is too long for one Commander deck." };
  if (!commanders.length) return { error: "Name your commander." };
  if (commanders.length > 2 || commanders.some(c => c.length > MAX_NAME_CHARS)) {
    return { error: "One commander, or two for partners." };
  }
  return { payload: { deckName: deckName || commanders.join(" & "), commanders, deckList } };
}

// ── Throttles and cache ─────────────────────────────────────────────────────
// All in-process: a warm instance remembers, a recycled one forgets. The cache
// is what makes re-tapping "analyze" on the same deck free — Adam asked that a
// deck only be checked when it actually changes.
// 12 so one person can fill a whole Sheet (9 decks) and fix a couple of typos
// without hitting the wall.
const IP_LIMIT = 12;
const IP_WINDOW_MS = 10 * 60_000;
// ScryCheck v1's default limit for the whole key is 60 requests per minute.
// Stay under it here so a burst fails with our message instead of theirs.
const GLOBAL_LIMIT = 50;
const GLOBAL_WINDOW_MS = 60_000;
const hits = new Map();
let globalHits = [];

// When ScryCheck says the key is out of requests (RATE_LIMITED per minute,
// QUOTA_EXCEEDED per day, or X-Quota-Remaining: 0 on a good answer), every
// request on this instance waits until ScryCheck says it may go again, so we
// stop spending calls that can only fail. ScryCheck's terms forbid working
// around its limits; this is the opposite.
let pausedUntil = 0;
let pauseReason = null;

function pause(ms, reason) {
  if (!(ms > 0)) return;
  const until = Date.now() + Math.min(ms, 25 * 60 * 60_000);
  if (until > pausedUntil) { pausedUntil = until; pauseReason = reason; }
}

function retryAfterMs(apiRes) {
  const secs = Number(apiRes.headers.get("retry-after"));
  return Number.isFinite(secs) && secs > 0 ? secs * 1000 : 0;
}

// X-Quota-Reset is an ISO time (the next 00:00 UTC).
function quotaResetMs(apiRes) {
  const at = Date.parse(apiRes.headers.get("x-quota-reset") ?? "");
  return Number.isFinite(at) ? at - Date.now() : 0;
}

function waitWords(ms) {
  const mins = Math.ceil(ms / 60_000);
  if (mins <= 1) return "in a minute";
  if (mins < 90) return `in about ${mins} minutes`;
  return `in about ${Math.round(mins / 60)} hours`;
}

function sendPaused(res) {
  const ms = pausedUntil - Date.now();
  res.setHeader("Retry-After", String(Math.ceil(ms / 1000)));
  res.status(429).json({
    error: pauseReason === "quota"
      ? `Bracket Card has graded all the decks it can today. Try again ${waitWords(ms)}.`
      : `Lots of decks being checked right now. Try again ${waitWords(ms)}.`,
  });
}

function overRateLimit(ip) {
  const now = Date.now();
  globalHits = globalHits.filter(t => now - t < GLOBAL_WINDOW_MS);
  if (globalHits.length >= GLOBAL_LIMIT) return "global";
  const times = (hits.get(ip) ?? []).filter(t => now - t < IP_WINDOW_MS);
  if (times.length >= IP_LIMIT) return "ip";
  times.push(now);
  hits.set(ip, times);
  globalHits.push(now);
  if (hits.size > 1000) {
    for (const [k, v] of hits) if (!v.some(t => now - t < IP_WINDOW_MS)) hits.delete(k);
  }
  return null;
}

// A pasted list is keyed by its own text, so a hit is always that exact list.
// A LINK is not: the owner can edit the deck on Moxfield, re-analyze, and a
// long cache would hand back the old grade under a new date. Links are cached
// only long enough to absorb a double tap. (ScryCheck also caches by deckHash
// on its side — the response says cache.hit — so an unchanged deck re-checked
// after 5 minutes is cheap for them, not a fresh analysis.)
const CACHE_TTL_MS = 6 * 60 * 60_000;
const URL_CACHE_TTL_MS = 5 * 60_000;
const cache = new Map();

function cached(key) {
  const hit = cache.get(key);
  const ttl = key.startsWith('{"url"') ? URL_CACHE_TTL_MS : CACHE_TTL_MS;
  if (hit && Date.now() - hit.at < ttl) return hit.data;
  cache.delete(key);
  return null;
}

function remember(key, data) {
  if (cache.size > 300) cache.delete(cache.keys().next().value);
  cache.set(key, { at: Date.now(), data });
}

// ⚠️ THE VECTOR KEYS ARE NOT THE LABELS. ScryCheck's API says velocity /
// efficiency / lethality where its site shows Speed / Mana base / Threats —
// proven against a live analysis in magikdex. This map is that seam.
function normalize(data, payload) {
  const v = data.vectors ?? {};
  const num = n => (typeof n === "number" && Number.isFinite(n) ? Math.round(n) : null);
  const commanders = Array.isArray(data.commanders) ? data.commanders.filter(Boolean) : [];
  return {
    commanders: commanders.length ? commanders : (payload.commanders ?? []),
    name: data.name ?? payload.deckName ?? null,
    score: data.powerLevel?.level != null ? String(data.powerLevel.level) : null,
    bracket: data.bracket?.number ?? null,
    // Pasted lists get an analysis page too (verified live 2026-10-01: source
    // "manual", deckUrl scrycheck.com/deck/<hash>).
    deckUrl: data.deckUrl ?? null,
    sourceUrl: payload.url ?? null,
    // THE PROOF ON A PRINTED CARD. A card is a grade of one exact list on one
    // day: change one card and the five bars no longer describe the deck.
    // deckHash is ScryCheck's fingerprint of the list (16 hex, verified live
    // 2026-11-10) and scoringVersion is the model that graded it. ScryCheck
    // sends no timestamp, so gradedAt is OUR server's clock, never the
    // browser's.
    // How sure the grade is (ScryCheck v1 docs: check incomplete,
    // totalCardCount and importWarnings before relying on a result).
    // incomplete = fewer than 95 cards recognized; a total over 99 is an
    // overstuffed list. The card page warns on any of these.
    incomplete: data.incomplete === true,
    totalCardCount: num(data.totalCardCount),
    importWarnings: Array.isArray(data.importWarnings)
      ? data.importWarnings.map(w => (typeof w?.code === "string" ? w.code : null)).filter(Boolean)
      : [],
    warnings: Array.isArray(data.summary?.warnings)
      ? data.summary.warnings.filter(w => typeof w === "string").slice(0, 3)
      : [],
    deckHash: typeof data.deckHash === "string" ? data.deckHash : null,
    scoringVersion: typeof data.scoringVersion === "string" ? data.scoringVersion : null,
    gradedAt: new Date().toISOString(),
    vectors: {
      speed:       num(v.velocity),
      consistency: num(v.consistency),
      interaction: num(v.interaction),
      manaBase:    num(v.efficiency),
      threats:     num(v.lethality),
    },
  };
}

// EDHREC's themes for the deck's commander(s), as play-style suggestions.
//
// Read from magikdex's own cache (cards + legend_themes in Supabase, both
// world-readable with the publishable anon key). EDHREC's feed is unofficial
// and is never called at request time (DATA_SOURCES.md); the cache is
// refreshed by magikdex's `ingest:legend-edhrec`.
//
// Suggestions only. A miss of any kind is an empty list, never an error: the
// card prints fine and free text still works.
async function themesFor(commanders) {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!base || !key || !commanders.length) return [];
  const get = async path => {
    const res = await fetch(`${base}/rest/v1/${path}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    return res.ok ? res.json() : [];
  };
  const oracleIdOf = async name => {
    const lower = name.toLowerCase();
    let rows = await get(`cards?select=oracle_id&name_lower=eq.${encodeURIComponent(lower)}&limit=1`);
    // ScryCheck may name a double-faced commander by its front face alone.
    if (!rows.length && !lower.includes("//")) {
      rows = await get(`cards?select=oracle_id&name_lower=like.${encodeURIComponent(`${lower} //*`)}&limit=1`);
    }
    return rows[0]?.oracle_id ?? null;
  };
  try {
    const lists = await Promise.all(commanders.map(async name => {
      const id = await oracleIdOf(name);
      if (!id) return [];
      const rows = await get(`legend_themes?select=theme_name,theme_slug&legend_oracle_id=eq.${id}&order=rank.asc&limit=200`);
      return rows.map(t => t.theme_name || t.theme_slug).filter(Boolean);
    }));
    // Partners: interleave the two ranked lists so both commanders' top
    // themes come first, then drop repeats.
    const out = [];
    for (let i = 0; i < Math.max(...lists.map(l => l.length), 0); i++) {
      for (const l of lists) if (l[i] && !out.some(t => t.toLowerCase() === l[i].toLowerCase())) out.push(l[i]);
    }
    return out;
  } catch {
    return [];
  }
}

// ── The deck's permanent page (Ben, 2026-12-04) ─────────────────────────────
// The printed QR points at /d/<id>, which shows the LATEST grade saved here.
// Every analysis saves its result: a new deck gets a new page, and a
// re-analysis that carries { page: { id, token } } overwrites that page's row,
// so a printed card keeps working. Scans read the row (api/deck.js) and never
// call ScryCheck.
//
// No accounts, so the owner proves a page is theirs with a secret token kept
// in their browser; only its sha256 is stored. Table: bracket_cards
// (magikdex/supabase/migrations/041), service-role only.
//
// A save that fails, or SUPABASE_SERVICE_ROLE_KEY not set yet, never costs the
// owner their card: it comes back with page: null and the QR falls back to
// the deck list, as before.
const PAGE_ID = /^[A-Za-z0-9]{10}$/;
const ID_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

const newPageId = () => Array.from({ length: 10 }, () => ID_CHARS[crypto.randomInt(ID_CHARS.length)]).join("");
const hashToken = t => crypto.createHash("sha256").update(t).digest("hex");

function pagesDb() {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return null;
  // New-style sb_secret_ keys go in apikey only; a legacy service_role JWT
  // goes in both headers.
  const headers = { apikey: key, "Content-Type": "application/json" };
  if (!key.startsWith("sb_")) headers.Authorization = `Bearer ${key}`;
  return (path, init = {}) =>
    fetch(`${base}/rest/v1/${path}`, { ...init, headers: { ...headers, ...init.headers } });
}

// The page a request asks to update. undefined = none (a new deck).
function readPageRef(body) {
  const p = body?.page;
  if (p == null) return { ref: undefined };
  const id = String(p.id ?? ""), token = String(p.token ?? "");
  if (!PAGE_ID.test(id) || token.length < 20 || token.length > 100) return { error: true };
  return { ref: { id, token } };
}

const ownerFilter = ref => `id=eq.${ref.id}&edit_token_hash=eq.${hashToken(ref.token)}`;

async function ownsPage(db, ref) {
  const res = await db(`bracket_cards?select=id&${ownerFilter(ref)}`);
  if (!res.ok) throw new Error(`bracket_cards check ${res.status}`);
  return (await res.json()).length === 1;
}

// Only what ScryCheck returned (see normalize), plus our gradedAt.
function pageRow(stats) {
  const v = stats.vectors;
  return {
    title: stats.name,
    commanders: stats.commanders,
    source_url: stats.sourceUrl,
    scrycheck_url: stats.deckUrl,
    score: stats.score,
    bracket: stats.bracket,
    speed: v.speed, consistency: v.consistency, interaction: v.interaction,
    mana_base: v.manaBase, threats: v.threats,
    deck_hash: stats.deckHash,
    scoring_version: stats.scoringVersion,
    graded_at: stats.gradedAt,
    updated_at: new Date().toISOString(),
  };
}

// → { id, token } or null. Overwrites ref's row, or makes a new page.
async function savePage(db, stats, ref) {
  if (ref) {
    const res = await db(`bracket_cards?${ownerFilter(ref)}`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(pageRow(stats)),
    });
    if (!res.ok) throw new Error(`bracket_cards update ${res.status}`);
    return (await res.json()).length ? ref : null;
  }
  const token = crypto.randomBytes(24).toString("base64url");
  // 62^10 ids make a clash near impossible, but a primary-key 409 gets a retry.
  for (let attempt = 0; attempt < 2; attempt++) {
    const id = newPageId();
    const res = await db("bracket_cards", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ id, edit_token_hash: hashToken(token), ...pageRow(stats) }),
    });
    if (res.ok) return { id, token };
    if (res.status !== 409) throw new Error(`bracket_cards insert ${res.status}`);
  }
  return null;
}

// The stats plus where their page is. Never throws.
async function withPage(stats, ref) {
  const db = pagesDb();
  if (!db) {
    console.warn("analyze: SUPABASE_SERVICE_ROLE_KEY not set, deck page not saved");
    return { ...stats, page: null };
  }
  try {
    return { ...stats, page: await savePage(db, stats, ref) };
  } catch (err) {
    console.error("analyze: deck page not saved", err);
    return { ...stats, page: null };
  }
}

module.exports = async (req, res) => {
  if (req.method !== "POST") { res.status(405).json({ error: "POST only" }); return; }

  const { ref: pageRef, error: pageError } = readPageRef(req.body);
  if (pageError) { res.status(400).json({ error: "This card's page link is broken. Make a new card instead." }); return; }

  const API_KEY = process.env.SCRYCHECK_API_KEY;
  if (!API_KEY) {
    console.error("analyze: missing SCRYCHECK_API_KEY");
    res.status(500).json({ error: NOT_CONFIGURED });
    return;
  }

  const { payload, error } = buildPayload(req.body);
  if (error) { res.status(400).json({ error }); return; }

  // A re-analysis may only overwrite a page this browser made. Checked before
  // ScryCheck is called, so a wrong token never spends a request.
  const db = pageRef && pagesDb();
  if (db) {
    let owns = true;
    try { owns = await ownsPage(db, pageRef); } catch (err) { console.error("analyze: page check failed", err); }
    if (!owns) {
      res.status(403).json({ error: "This deck's page was made in another browser, so it can't be updated from here. Make a new card instead." });
      return;
    }
  }

  // The cache holds the grade only; the page is saved on every request. A
  // LINK re-analyzed onto its page skips the cache: the owner says the deck
  // just changed on Moxfield, so a 5-minute-old grade is the wrong answer.
  // (A pasted list is keyed by its own text, so its cache is always right.)
  const cacheKey = JSON.stringify(payload);
  const hit = pageRef && payload.url ? null : cached(cacheKey);
  if (hit) { res.status(200).json(await withPage(hit, pageRef)); return; }

  if (Date.now() < pausedUntil) { sendPaused(res); return; }

  const ip = String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim() || "unknown";
  const limited = overRateLimit(ip);
  if (limited) {
    res.status(429).json({
      error: limited === "global"
        ? "Lots of decks being checked right now. Try again in a minute."
        : "That's a lot of decks. Give it a few minutes.",
    });
    return;
  }

  try {
    const apiRes = await fetch(SCRYCHECK_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        "X-ScryCheck-API-Key": API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    let json = null;
    try { json = await apiRes.json(); } catch { /* handled below */ }
    const code = json?.error?.code;

    // A key problem, never the visitor's fault. Per ScryCheck's v1 docs a bad
    // sc_live_ key is 401 UNAUTHORIZED, and a missing or non-ScryCheck key is
    // a plain 404 {"error":"Not found"} with no code. A 404 WITH a code
    // (DECK_NOT_FOUND, NOT_ANALYZED) is about the deck, so it falls through.
    if (apiRes.status === 401 || code === "UNAUTHORIZED" || (apiRes.status === 404 && !code)) {
      console.error(`analyze: ${apiRes.status} from ScryCheck, check SCRYCHECK_API_KEY`);
      res.status(500).json({ error: NOT_CONFIGURED });
      return;
    }

    if (code === "RATE_LIMITED" || code === "QUOTA_EXCEEDED") {
      const quota = code === "QUOTA_EXCEEDED";
      pause(retryAfterMs(apiRes) || (quota ? quotaResetMs(apiRes) : 60_000) || 60_000, quota ? "quota" : "rate");
      console.warn(`analyze: ${code} from ScryCheck`, json?.error?.requestId ?? "");
      sendPaused(res);
      return;
    }

    if (!json) { res.status(502).json({ error: "Unexpected response from ScryCheck." }); return; }

    if (json.success === false) {
      const [status, message] = ERROR_MAP[code] ?? [502, "Analysis failed. Try again."];
      if (status >= 500) console.error(`analyze: ${code ?? apiRes.status} from ScryCheck`, json?.error?.requestId ?? "");
      const wait = retryAfterMs(apiRes);
      if (wait) res.setHeader("Retry-After", String(Math.ceil(wait / 1000)));
      res.status(status).json({ error: message });
      return;
    }

    // Last fresh check of the day: stop here rather than spend the next
    // request on a sure QUOTA_EXCEEDED.
    if (apiRes.headers.get("x-quota-remaining") === "0") pause(quotaResetMs(apiRes), "quota");

    const stats = normalize(json.data ?? {}, payload);
    stats.themes = await themesFor(stats.commanders);
    remember(cacheKey, stats);
    res.status(200).json(await withPage(stats, pageRef));
  } catch (err) {
    console.error("analyze: proxy error", err);
    res.status(502).json({ error: "Couldn't reach ScryCheck." });
  }
};
