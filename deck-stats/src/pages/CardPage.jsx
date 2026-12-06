// The card page (index.html): one deck in, its Bracket Card out (Ben,
// 2026-11-10: "user puts in a link or pastes in a decklist and gets a
// [card]"). Ben, 2026-12-06: "way too busy" → one input (the link; a list is
// one tap away), then "this is your bracket card" with three next steps:
// print it, add another deck (the sheet of 9), print the list as proxies (the
// play test page). Everything else is folded away under the card.
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, ExternalLink, Layers, LayoutGrid, Printer, RefreshCw } from "lucide-react";
import { renderPDF, MAX_CARDS, PAPERS } from "@/lib/card";
import { KEYS, load, store, slug, cardStats, cardSVG, sheetFor, readHandoff, pageUrl, saidAbout } from "@/lib/deck";
import { useFonts, usePaper } from "@/hooks/use-stored";
import { SiteShell, PageIntro } from "@/components/site-shell";
import { DeckForm } from "@/components/deck-form";
import { StyleEditor } from "@/components/style-editor";
import { PaperPicker } from "@/components/paper-picker";
import { PrintPreview } from "@/components/print-preview";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";

const PRINT_HINT = "Print at 100% / actual size, not “fit to page”. Measure the 50 mm bar to check, cut on the marks, then sleeve.";

export default function CardPage() {
  const [card, setCardState] = useState(() => load(KEYS.deck)?.card ?? null);
  const [paper, setPaper] = usePaper();
  const [prefill, setPrefill] = useState(null);
  const [sheetFull, setSheetFull] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [pageStale, setPageStale] = useState(false);
  const [fresh, setFresh] = useState(false);   // the form is open for a different deck
  const fonts = useFonts();
  const resultRef = useRef(null);
  const formRef = useRef(null);

  const setCard = next => { setCardState(next); store(KEYS.deck, { card: next }); };

  // A deck sent from magikdex, now and whenever only the fragment changes.
  useEffect(() => {
    const take = () => readHandoff().then(h => {
      if (!h) return;
      setUpdating(false);   // a sent deck is a new deck, never this one's page
      setFresh(true);
      setPrefill(h);
      formRef.current?.scrollIntoView({ block: "start" });
    });
    take();
    addEventListener("hashchange", take);
    return () => removeEventListener("hashchange", take);
  }, []);

  function onCard(next) {
    if (updating) {
      // The same deck, re-graded onto the same page: keep what the owner said
      // about it. If the page couldn't be saved, keep pointing at it anyway
      // (it still shows the old grade) and say so.
      const saved = Boolean(next.page);
      next = { ...next, page: next.page ?? card.page, gameStyle: card.gameStyle, tags: card.tags };
      setPageStale(!saved);
      setUpdating(false);
    } else {
      setPageStale(false);
    }
    setCard(next);   // one deck, one card: a new deck replaces it
    setFresh(false);
    setSheetFull(false);
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  // Deck changed → grade it again onto the SAME page, so the QR on every
  // printed copy shows the new grade (Ben, 2026-12-04). Refills the form
  // with this deck: a link as-is (Moxfield already has the changes), a pasted
  // list ready to edit.
  function startUpdate() {
    const s = card.stats;
    setPrefill(s.sourceUrl
      ? { update: true, url: s.sourceUrl }
      : { update: true, commander: s.commanders?.[0] ?? "", partner: s.commanders?.[1] ?? "", list: card.list ?? "" });
    setUpdating(true);
    requestAnimationFrame(() => scrollTo({ top: 0, behavior: "smooth" }));
  }

  function startFresh() {
    setFresh(true);
    requestAnimationFrame(() => scrollTo({ top: 0, behavior: "smooth" }));
  }

  function download() {
    renderPDF([sheetFor([card], paper)]).save(`bracket-card-${slug(cardStats(card).title)}.pdf`);
  }

  // Copies this deck onto the sheet page's list, then goes there. The same
  // grade isn't added twice.
  function toSheet() {
    const sheet = load(KEYS.sheet) ?? {};
    const cards = Array.isArray(sheet.cards) ? sheet.cards : [];
    const same = c => c.stats.gradedAt === card.stats.gradedAt && c.stats.deckHash === card.stats.deckHash;
    if (!cards.some(same)) {
      if (cards.length >= MAX_CARDS) { setSheetFull(true); return; }
      store(KEYS.sheet, { cards: [...cards, structuredClone(card)] });
    }
    location.href = "/sheet.html";
  }

  const ready = fonts === "ready";
  // One input until there's a card. Then the card, with the input back only to
  // re-analyze this deck or start a different one.
  const showForm = !card || updating || fresh;
  return (
    <SiteShell page="card">
      {showForm && (
        <>
          {updating ? <PageIntro title="Re-analyze your deck" /> : <Hero />}
          <div ref={formRef} className="mt-8 scroll-mt-4 sm:scroll-mt-24">
            {updating && (
              <Alert className="mb-5">
                <RefreshCw aria-hidden />
                <AlertDescription className="text-foreground">
                  <p>Re-analyzing <span className="font-semibold">{cardStats(card).title}</span>. The new grade replaces the old one on this deck&rsquo;s page, so cards you already printed show it when scanned.</p>
                  <Button variant="link" className="mt-1 h-auto min-h-11 px-0" onClick={() => setUpdating(false)}>Back to your card</Button>
                </AlertDescription>
              </Alert>
            )}
            <DeckForm
              linkFirst
              submitLabel={updating ? "Re-analyze and update the page" : "Make my Bracket Card"}
              onCard={onCard} prefill={prefill} page={updating ? card.page : null}
            />
            <ScryCheckCredit />
            {card && fresh && (
              <Button variant="link" className="mt-2 h-auto min-h-11 px-0" onClick={() => setFresh(false)}>Back to your card</Button>
            )}
          </div>
          {!updating && <WhyBracketCard />}
        </>
      )}

      {fonts === "error" && (
        <Alert variant="destructive" role="alert" className="mt-4">
          <AlertTriangle aria-hidden />
          <AlertDescription className="text-foreground">The card fonts failed to load. Refresh to try again.</AlertDescription>
        </Alert>
      )}

      {card && ready && !showForm && (
        <div ref={resultRef} className="scroll-mt-4 sm:scroll-mt-24">
          <PageIntro title="This is your Bracket Card" />
          <PrintPreview svg={cardSVG(card)} label={`Bracket Card for ${cardStats(card).title}`} className="mt-6 max-w-xl" />
          <GradeCheck stats={card.stats} />
          {!card.stats.gradedAt && (
            <Alert variant="warning" className="mt-4">
              <AlertTriangle aria-hidden />
              <AlertDescription className="text-foreground">Undated: make this deck&rsquo;s card again to date its grade.</AlertDescription>
            </Alert>
          )}
          {/* ScryCheck's terms ask for a link to the grade's own page. */}
          {analysisUrl(card.stats) && (
            <a href={analysisUrl(card.stats)} target="_blank" rel="noopener"
               className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-2 hover:text-primary">
              Graded by ScryCheck: see the full analysis
              <ExternalLink aria-hidden className="size-4" />
              <span className="sr-only">(opens scrycheck.com in a new tab)</span>
            </a>
          )}

          <Button size="lg" className="mt-6 w-full" onClick={download}><Printer aria-hidden />Print it</Button>
          <p className="mt-2 text-sm text-muted-foreground">Print the PDF at 100% / actual size, not &ldquo;fit to page&rdquo;.</p>

          <ul className="mt-5 space-y-2">
            <li>
              <NextRow as="button" onClick={toSheet} Icon={LayoutGrid} title="Add another deck" desc="Put this card on a sheet of 9, then add the next deck" />
              {sheetFull && (
                <p role="alert" className="mt-2 text-sm text-destructive">
                  Your sheet is full ({MAX_CARDS}). <a href="/sheet.html" className="underline underline-offset-2">Remove a deck there</a> first.
                </p>
              )}
            </li>
            <li>
              <NextRow href="/playtest.html" Icon={Layers} title="Print the full list as proxies" desc="Every card in this deck at real size, plus its tokens" />
            </li>
          </ul>

          {/* Everything else, closed until asked for. */}
          <Accordion type="multiple" className="mt-8 space-y-2">
            <AccordionItem value="style">
              <AccordionTrigger>
                <span className="block font-semibold">Game style and play style</span>
                <span className="block truncate text-sm text-muted-foreground">{saidAbout(card) || "Not set yet"}</span>
              </AccordionTrigger>
              <AccordionContent><StyleEditor card={card} onChange={setCard} /></AccordionContent>
            </AccordionItem>
            <AccordionItem value="page">
              <AccordionTrigger>
                <span className="block font-semibold">Changed the deck?</span>
                <span className="block truncate text-sm text-muted-foreground">Update its page without reprinting</span>
              </AccordionTrigger>
              <AccordionContent><DeckPageNote card={card} stale={pageStale} onUpdate={startUpdate} /></AccordionContent>
            </AccordionItem>
            <AccordionItem value="paper">
              <AccordionTrigger>
                <span className="block font-semibold">Paper</span>
                <span className="block truncate text-sm text-muted-foreground">{PAPERS[paper]?.label}</span>
              </AccordionTrigger>
              <AccordionContent><PaperPicker value={paper} onChange={setPaper} hint={PRINT_HINT} /></AccordionContent>
            </AccordionItem>
          </Accordion>

          <Button variant="link" className="mt-4 h-auto min-h-11 px-0" onClick={startFresh}>Make a card for a different deck</Button>
        </div>
      )}
    </SiteShell>
  );
}

// The front door, laid out like ScryCheck's (Ben, 2026-12-06): the name, one
// line of what it is, and the form right under it.
function Hero() {
  return (
    <div className="pt-12 text-center sm:pt-16">
      <h1 className="flex items-center justify-center gap-3 whitespace-nowrap font-display text-[clamp(1.75rem,9.5vw,3.75rem)] uppercase leading-none tracking-tight">
        <span aria-hidden className="hidden h-14 w-10 shrink-0 place-items-center rounded-[4px] border-[3px] border-primary sm:grid">
          <span className="h-5 w-3 rounded-[2px] bg-primary" />
        </span>
        Bracket Card
      </h1>
      <p className="mx-auto mt-4 max-w-[26ch] text-balance text-xl text-muted-foreground">
        Your deck&rsquo;s power level and bracket, on a card for the deck box
      </p>
    </div>
  );
}

// Where ScryCheck lists recent decks, this page says why the card exists.
// Ben's case for it, in his words where he gave them (2026-11-10 and
// 2026-12-06): the pregame bracket talk has failed; a card is a proper
// answer to it.
const WHY = [
  {
    title: "The pregame talk doesn’t work",
    body: "“It’s like a seven.” “Bracket three, I think.” Everyone grades their own deck, nobody means the same thing, and the table finds out the truth on turn four.",
  },
  {
    title: "A grade, not a guess",
    body: "ScryCheck reads your actual list and scores every deck the same way. Bracket Card puts its power level and bracket on a card the size of a Magic card. Print it, sleeve it, keep it in the deck box.",
  },
  {
    title: "Hand it over before you shuffle",
    body: "Everyone at the table sees the same numbers, from the same source, in two seconds. Scan the QR for the full breakdown. That’s the whole conversation.",
  },
  {
    title: "It stays honest when the deck changes",
    body: "The card says when it was graded. Its QR opens the deck’s own page, which always shows the latest grade. Swap cards, re-analyze, and every copy you’ve printed is current again. No reprint.",
  },
];

function WhyBracketCard() {
  return (
    <section aria-labelledby="why" className="mt-16 border-t border-border pt-10">
      <h2 id="why" className="font-mono text-[13px] font-bold uppercase tracking-wider text-muted-foreground">Why Bracket Card</h2>
      <div className="mt-6 space-y-7">
        {WHY.map(({ title, body }) => (
          <div key={title}>
            <h3 className="text-lg font-bold leading-snug">{title}</h3>
            <p className="mt-1.5 text-[17px] leading-relaxed text-muted-foreground">{body}</p>
          </div>
        ))}
      </div>
      <p className="mt-8 text-[17px] leading-relaxed">
        It&rsquo;s a system in good faith. It can&rsquo;t stop anyone sandbagging, but it gives the table one honest place to start.
      </p>
    </section>
  );
}

// Always on the card page (Ben: "I also always want the scrycheck credit"),
// and it carries ScryCheck's note that every graded deck becomes a public page.
function ScryCheckCredit() {
  return (
    <p className="mt-4 text-sm text-muted-foreground">
      <a href="https://scrycheck.com/" target="_blank" rel="noopener" className="font-semibold text-foreground underline underline-offset-2 hover:text-primary">
        Graded by ScryCheck<span className="sr-only"> (opens scrycheck.com in a new tab)</span>
      </a>
      , the best EDH tool you don&rsquo;t know about (yet). It saves every deck it grades as a public page on scrycheck.com.
    </p>
  );
}

// A full-width row that says where it goes.
function NextRow({ as = "a", Icon, title, desc, ...props }) {
  const Comp = as;
  return (
    <Comp {...props} type={as === "button" ? "button" : undefined}
          className="flex w-full min-h-16 items-center gap-4 rounded-lg border border-border bg-card px-4 py-3 text-left hover:border-control hover:bg-raised cursor-pointer">
      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground"><Icon aria-hidden className="size-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-muted-foreground">{desc}</span>
      </span>
      <ArrowRight aria-hidden className="size-5 shrink-0 text-primary" />
    </Comp>
  );
}

// Where the QR goes, and the way to keep it current. A card with no page
// (made before pages existed, or its save failed) says where its QR goes
// instead.
function DeckPageNote({ card, stale, onUpdate }) {
  if (!card.page?.id) {
    return (
      <p className="text-sm text-muted-foreground">
        This card&rsquo;s QR goes to {card.stats.sourceUrl ? "your deck list" : "the ScryCheck analysis"}, not to a deck page, so it won&rsquo;t show a newer grade. Make the card again to give it one.
      </p>
    );
  }
  return (
    <div>
      <p className="text-sm text-muted-foreground">
        The QR opens this deck&rsquo;s own page, which always shows its latest grade. Changed the deck? Re-analyze it here. The printed card keeps working, no reprint needed.
      </p>
      {stale && (
        <p role="alert" className="mt-2 text-sm text-destructive">The new grade couldn&rsquo;t be saved to the deck page, so it still shows the old one. Try re-analyzing again.</p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {card.page.token && (
          <Button variant="secondary" onClick={onUpdate}><RefreshCw aria-hidden />Re-analyze this deck</Button>
        )}
        <Button variant="outline" asChild>
          <a href={pageUrl(card.page.id)} target="_blank" rel="noopener">
            Open the deck page<ExternalLink aria-hidden />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </Button>
      </div>
    </div>
  );
}

// ScryCheck's own page for this grade (its terms ask for a link to it). Only
// a scrycheck.com address is linked.
function analysisUrl(stats) {
  const u = stats?.deckUrl;
  return typeof u === "string" && u.startsWith("https://scrycheck.com/") ? u : null;
}

const IMPORT_WARNINGS = {
  inconsistentArchidektCategories: "Some Archidekt cards have conflicting category tags and were counted in the main deck. Check their categories on Archidekt.",
};

// A grade of a list that didn't import cleanly is not one to print with
// confidence. Says why, in ScryCheck's terms, and what to do.
function GradeCheck({ stats }) {
  const lines = [];
  const total = stats?.totalCardCount;
  if (stats?.incomplete) {
    lines.push(`ScryCheck recognized fewer than 95 cards in this list${total != null ? ` (it counted ${total})` : ""}, so this grade is less reliable.`);
    for (const w of stats.warnings ?? []) lines.push(w);
  } else if (total != null && total > 99) {
    lines.push(`ScryCheck counted ${total} cards in this list, more than a Commander deck holds.`);
  }
  for (const code of stats?.importWarnings ?? []) {
    lines.push(IMPORT_WARNINGS[code] ?? "ScryCheck flagged a problem with how this list imported.");
  }
  if (!lines.length) return null;
  return (
    <Alert variant="warning" role="alert" className="mt-4">
      <AlertTriangle aria-hidden />
      <AlertDescription className="text-foreground">
        <p className="font-semibold">Check this list before you print.</p>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          {[...new Set(lines)].map(l => <li key={l}>{l}</li>)}
        </ul>
        <p className="mt-1">Fix the list, then make the card again.</p>
      </AlertDescription>
    </Alert>
  );
}
