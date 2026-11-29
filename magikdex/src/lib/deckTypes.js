// Type helpers shared by the deck view, the stats panel and the shared-deck
// page, moved out of ReviewScreen so all three bucket cards the same way.

// Type bucketing. Rules are evaluated IN ORDER, so a multi-type card lands in
// its primary bucket (Artifact Creature → Creatures, Enchantment Land → Lands).
// TYPE_ORDER is the on-screen reading order (Moxfield-familiar; lands last) and
// is the one knob to re-sequence groups without touching bucketing. NOTE: the
// exact live Moxfield sub-order couldn't be extracted (SPA); this is the
// standard type precedence — adjust to taste.
export const TYPE_RULES = [
  [/\bCreature\b/,     "Creature"],
  [/\bPlaneswalker\b/, "Planeswalker"],
  [/\bBattle\b/,       "Battle"],
  [/\bLand\b/,         "Land"],
  [/\bInstant\b/,      "Instant"],
  [/\bSorcery\b/,      "Sorcery"],
  [/\bArtifact\b/,     "Artifact"],
  [/\bEnchantment\b/,  "Enchantment"],
];
export const TYPE_ORDER = ["Creature", "Planeswalker", "Battle", "Instant", "Sorcery", "Artifact", "Enchantment", "Land", "Other"];
export const TYPE_LABEL = {
  Creature: "CREATURES", Planeswalker: "PLANESWALKERS", Battle: "BATTLES",
  Instant: "INSTANTS", Sorcery: "SORCERIES", Artifact: "ARTIFACTS",
  Enchantment: "ENCHANTMENTS", Land: "LANDS", Other: "OTHER",
};
// Device UAT — group by the FRONT face, Moxfield-style. A printed type line
// joins faces with "//" ("Instant // Land" for an MDFC like Malakir Rebirth),
// and matching the whole string filed those under Lands. Moxfield files them by
// their front face and instead annotates the lands header with how many are
// playable as lands (see isMdfcLand / "including mdfc" below).
export function frontTypeLine(card) {
  return (card?.type_line ?? "").split("//")[0];
}
export function typeBucket(card) {
  const t = frontTypeLine(card);
  for (const [re, bucket] of TYPE_RULES) if (re.test(t)) return bucket;
  return "Other";
}

// A card whose BACK face is a land while its front isn't — it files under its
// front face's group but still counts toward the mana base ("38 including mdfc").
export function isMdfcLand(card) {
  const t = card?.type_line ?? "";
  if (!t.includes("//")) return false;
  const [front, ...back] = t.split("//");
  return !/\bLand\b/.test(front) && /\bLand\b/.test(back.join("//"));
}

