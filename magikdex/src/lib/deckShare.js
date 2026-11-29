// A public link to a deck (Ben, 2026-11-29): anyone who opens it sees the
// deck read-only in Magikdex, with its stats, and no account needed.
//
// Like the Bracket Card handoff (bracketCardLink.js), the deck rides in the
// URL FRAGMENT (#deck=…), which browsers never send to a server. Nothing is
// uploaded or stored, so no deck becomes public by accident: only someone who
// holds the link can see it, and the link is a snapshot of the deck at the
// moment it was shared.
//
//   #deck=z.<base64url(deflate-raw(json))>   compressed, where the browser can
//   #deck=j.<base64url(json)>                plain, where it can't
//   json = { v: 1, c: [commander, partner?], l: "1 Sol Ring\n…" }

// Always the deployed site, never window.location: in the native shell the
// origin is capacitor://localhost, which nobody else can open.
export const MAGIKDEX_URL = "https://magikdex.vercel.app/";
const PREFIX = "#deck=";

const toBase64Url = bytes => {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromBase64Url = str => {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

async function pipe(bytes, stream) {
  const s = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(s).arrayBuffer());
}

export async function deckShareLink({ commanders, list }) {
  const json = new TextEncoder().encode(JSON.stringify({ v: 1, c: commanders.filter(Boolean), l: list }));
  if (typeof CompressionStream === "function") {
    try { return `${MAGIKDEX_URL}${PREFIX}z.${toBase64Url(await pipe(json, new CompressionStream("deflate-raw")))}`; }
    catch { /* fall through to plain */ }
  }
  return `${MAGIKDEX_URL}${PREFIX}j.${toBase64Url(json)}`;
}

export function hasSharedDeck(hash) {
  return typeof hash === "string" && hash.startsWith(PREFIX);
}

// The shared deck in a URL hash → { commanders: [names], cards: [{ name, quantity }] },
// or null when the hash isn't a deck or can't be read. Everything in it is
// whatever the link's author typed, so it is treated as plain text only.
export async function readSharedDeck(hash) {
  if (!hasSharedDeck(hash)) return null;
  try {
    const body = hash.slice(PREFIX.length);
    const kind = body.slice(0, 2);
    let bytes = fromBase64Url(body.slice(2));
    if (kind === "z.") {
      if (typeof DecompressionStream !== "function") return null;
      bytes = await pipe(bytes, new DecompressionStream("deflate-raw"));
    } else if (kind !== "j.") {
      return null;
    }
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (data?.v !== 1 || typeof data.l !== "string") return null;
    const commanders = (Array.isArray(data.c) ? data.c : [])
      .filter(n => typeof n === "string" && n.trim())
      .slice(0, 2)
      .map(n => n.slice(0, 200));
    const cards = [];
    for (const line of data.l.split("\n").slice(0, 300)) {
      const m = line.trim().match(/^(\d{1,3})\s+(.{1,200})$/);
      if (m) cards.push({ name: m[2].trim(), quantity: Number(m[1]) });
    }
    if (!cards.length && !commanders.length) return null;
    return { commanders, cards };
  } catch {
    return null;
  }
}
