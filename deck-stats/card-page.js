// The permanent Bracket Card page: /c/<id>. Shows the latest saved score for
// one deck. Reads only; the numbers are refreshed by the owner re-analyzing.

const VECTORS = [
  ["speed", "SPEED"],
  ["consistency", "CONSISTENCY"],
  ["threats", "THREATS"],
  ["manaBase", "MANA BASE"],
  ["interaction", "INTERACTION"],
];

const $ = sel => document.querySelector(sel);

function fail(text) {
  $("#msg").textContent = text;
}

// Only ever link out to https pages: the stored URLs came from the analyzer,
// but a link is cheap to check.
const safe = u => { try { return new URL(u).protocol === "https:" ? u : null; } catch { return null; } };

async function main() {
  const id = location.pathname.split("/").filter(Boolean).pop() ?? "";
  let res;
  try { res = await fetch(`/api/card?id=${encodeURIComponent(id)}`); }
  catch { return fail("Couldn't reach deckStats. Check your connection."); }
  const row = await res.json().catch(() => null);
  if (!res.ok || !row) return fail(row?.error ?? "Couldn't load this card.");

  const title = row.commanders?.length ? row.commanders.join(" // ") : row.name || "untitled deck";
  document.title = `${title} · Bracket Card`;
  $("#title").textContent = title;
  $("#tag").textContent = [
    row.score && `power ${row.score}`,
    row.bracket != null && `bracket ${row.bracket}`,
  ].filter(Boolean).join(" · ");
  $("#asof").textContent = row.scored_at ? `as of ${row.scored_at.slice(0, 10)}` : "";

  $("#vectors").replaceChildren(...VECTORS.map(([key, label]) => {
    const n = row.vectors?.[key];
    const has = typeof n === "number";
    const el = document.createElement("div");
    el.className = "vec";
    const name = document.createElement("b");
    name.textContent = label;
    const track = document.createElement("div");
    track.className = "track";
    const fill = document.createElement("i");
    fill.style.width = has ? `${Math.max(0, Math.min(100, n))}%` : "0";
    track.append(fill);
    const val = document.createElement("output");
    // Ungraded is a dash, never a zero: zero is a real ScryCheck reading.
    val.textContent = has ? String(Math.round(n)) : "—";
    el.append(name, track, val);
    return el;
  }));

  const deck = safe(row.source_url), sc = safe(row.scrycheck_url);
  if (deck) $("#deck").href = deck; else $("#deck").hidden = true;
  if (sc) $("#scrycheck").href = sc; else $("#scrycheck").hidden = true;

  $("#msg").hidden = true;
  $("#card").hidden = false;
}

main();
