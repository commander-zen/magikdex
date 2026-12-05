// The card page (index.html): one deck in, its Bracket Card out (Ben,
// 2026-11-10: "user puts in a link or pastes in a decklist and gets a
// [card]"). The sheet of nine and the play test print are their own pages.
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, Download, ExternalLink, Layers, LayoutGrid, RefreshCw } from "lucide-react";
import { renderPDF, MAX_CARDS } from "@/lib/card";
import { KEYS, load, store, slug, cardStats, cardSVG, sheetFor, readHandoff, pageUrl } from "@/lib/deck";
import { useFonts, usePaper } from "@/hooks/use-stored";
import { SiteShell, PageIntro, Step, StickyAction } from "@/components/site-shell";
import { DeckForm } from "@/components/deck-form";
import { StyleEditor } from "@/components/style-editor";
import { PaperPicker } from "@/components/paper-picker";
import { PrintPreview } from "@/components/print-preview";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";

const PRINT_HINT = "Print at 100% / actual size, not “fit to page”. Measure the 50 mm bar to check, cut on the marks, then sleeve.";

export default function CardPage() {
  const [card, setCardState] = useState(() => load(KEYS.deck)?.card ?? null);
  const [paper, setPaper] = usePaper();
  const [prefill, setPrefill] = useState(null);
  const [sheetFull, setSheetFull] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [pageStale, setPageStale] = useState(false);
  const fonts = useFonts();
  const resultRef = useRef(null);
  const formRef = useRef(null);

  const setCard = next => { setCardState(next); store(KEYS.deck, { card: next }); };

  // A deck sent from magikdex, now and whenever only the fragment changes.
  useEffect(() => {
    const take = () => readHandoff().then(h => {
      if (!h) return;
      setUpdating(false);   // a sent deck is a new deck, never this one's page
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
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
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
  return (
    <SiteShell page="card">
      <PageIntro title="Your deck’s power level, on a card.">
        <p>Add a deck and get a Magic-card-sized Bracket Card. Print it, sleeve it, and hand it over before you shuffle.</p>
      </PageIntro>

      {/* Loud on purpose (Ben, 2026-11-10): every number on the card is
          ScryCheck's, and the page says so before it asks for anything. */}
      <a href="https://scrycheck.com/" target="_blank" rel="noopener"
         className="mt-5 flex min-h-14 items-center gap-3 rounded-lg border border-border bg-card px-4 py-2 hover:border-control">
        <span className="rounded-sm bg-primary px-2 py-1 font-mono text-[12px] font-bold uppercase tracking-wider text-primary-foreground">Graded by ScryCheck</span>
        <span className="min-w-0 flex-1 text-sm text-muted-foreground">The best EDH tool you don&rsquo;t know about (yet).</span>
        <ExternalLink aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <span className="sr-only">(opens scrycheck.com in a new tab)</span>
      </a>

      <Step n={1} id="step-deck" title="Add your deck">
        <div ref={formRef} className="scroll-mt-4 sm:scroll-mt-24">
          {updating && (
            <Alert className="mb-5">
              <RefreshCw aria-hidden />
              <AlertDescription className="text-foreground">
                <p>Re-analyzing <span className="font-semibold">{cardStats(card).title}</span>. The new grade replaces the old one on this deck&rsquo;s page, so cards you already printed show it when scanned.</p>
                <Button variant="link" className="mt-1 h-auto min-h-11 px-0" onClick={() => setUpdating(false)}>Make a card for a different deck instead</Button>
              </AlertDescription>
            </Alert>
          )}
          <DeckForm
            submitLabel={updating ? "Re-analyze and update the page" : card ? "Make a new card" : "Make my Bracket Card"}
            onCard={onCard} prefill={prefill} page={updating ? card.page : null}
          />
        </div>
        {fonts === "error" && (
          <Alert variant="destructive" role="alert" className="mt-4">
            <AlertTriangle aria-hidden />
            <AlertDescription className="text-foreground">The card fonts failed to load. Refresh to try again.</AlertDescription>
          </Alert>
        )}
      </Step>

      {card && ready && (
        <div ref={resultRef} className="scroll-mt-4 sm:scroll-mt-24">
          <Step n={2} id="step-card" title="Your Bracket Card">
            <PrintPreview svg={cardSVG(card)} label={`Bracket Card for ${cardStats(card).title}`} className="max-w-xl" />
            <GradeCheck stats={card.stats} />
            {analysisUrl(card.stats) && (
              <a href={analysisUrl(card.stats)} target="_blank" rel="noopener"
                 className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-2 hover:text-primary">
                See this deck&rsquo;s full analysis on ScryCheck
                <ExternalLink aria-hidden className="size-4" />
                <span className="sr-only">(opens scrycheck.com in a new tab)</span>
              </a>
            )}
            <DeckPageNote card={card} stale={pageStale} onUpdate={startUpdate} />
            {!card.stats.gradedAt && (
              <Alert variant="warning" className="mt-4">
                <AlertTriangle aria-hidden />
                <AlertDescription className="text-foreground">Undated: make this deck&rsquo;s card again to date its grade.</AlertDescription>
              </Alert>
            )}
            <div className="mt-6">
              <StyleEditor card={card} onChange={setCard} />
            </div>
          </Step>

          <Step n={3} id="step-print" title="Print it">
            <PaperPicker value={paper} onChange={setPaper} hint={PRINT_HINT} />
          </Step>

          <section aria-labelledby="more" className="mt-10">
            <h2 id="more" className="mb-3 text-lg font-bold">More with this deck</h2>
            <ul className="space-y-2">
              <li>
                <NextRow as="button" onClick={toSheet} Icon={LayoutGrid} title="Add it to a sheet of 9" desc="Print several decks’ cards on one page" />
                {sheetFull && (
                  <p role="alert" className="mt-2 text-sm text-destructive">
                    Your sheet is full ({MAX_CARDS}). <a href="/sheet.html" className="underline underline-offset-2">Remove a deck there</a> first.
                  </p>
                )}
              </li>
              <li>
                <NextRow href="/playtest.html" Icon={Layers} title="Print play test cards" desc="Every card in this deck, at real size, plus its tokens" />
              </li>
            </ul>
          </section>

          {/* Held in thumb reach the whole time the card is on screen. */}
          <StickyAction>
            <Button size="lg" className="w-full" onClick={download}><Download aria-hidden />Download PDF</Button>
          </StickyAction>
        </div>
      )}
    </SiteShell>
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
      <p className="mt-4 text-sm text-muted-foreground">
        This card&rsquo;s QR goes to {card.stats.sourceUrl ? "your deck list" : "the ScryCheck analysis"}, not to a deck page, so it won&rsquo;t show a newer grade. Make the card again to give it one.
      </p>
    );
  }
  return (
    <div className="mt-5 rounded-lg border border-border bg-card p-4">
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
