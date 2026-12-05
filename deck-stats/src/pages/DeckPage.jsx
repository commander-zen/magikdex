// A deck's permanent page (deck.html, served at /d/<id>): where a printed
// Bracket Card's QR goes (Ben, 2026-12-04). It shows the LATEST grade the
// owner saved: power, bracket, the five vectors and the "as of" date. Each
// time the owner re-analyzes the deck, this page changes and the printed card
// doesn't have to.
//
// It reads the saved grade from /api/deck and NEVER calls ScryCheck: a scan
// is free. Every number is ScryCheck's, so the credit and the link to its
// analysis are as loud here as on the card page.
//
// Kept light for a phone that just scanned a card: no jsPDF, no card fonts.
import { useEffect, useState } from "react";
import { AlertCircle, ArrowRight, ExternalLink, List } from "lucide-react";
import { VECTORS, gradeDate, deckTitle } from "@/lib/tags";
import { SiteShell, PageIntro, Step } from "@/components/site-shell";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";

// /d/<id> in production, /deck.html?id=<id> on a local dev server.
function pageId() {
  return location.pathname.match(/^\/d\/([A-Za-z0-9]{10})\/?$/)?.[1]
    ?? new URLSearchParams(location.search).get("id")
    ?? "";
}

export default function DeckPage() {
  const [state, setState] = useState({ status: "loading" });

  useEffect(() => {
    let live = true;
    (async () => {
      const id = pageId();
      if (!/^[A-Za-z0-9]{10}$/.test(id)) { setState({ status: "missing" }); return; }
      try {
        const res = await fetch(`/api/deck?id=${id}`);
        const json = await res.json().catch(() => null);
        if (!live) return;
        if (res.status === 404) setState({ status: "missing" });
        else if (!res.ok || !json) setState({ status: "error", message: json?.error ?? "Couldn't load this deck. Try again in a moment." });
        else setState({ status: "ready", deck: json });
      } catch {
        if (live) setState({ status: "error", message: "Couldn't reach Bracket Card. Check your connection." });
      }
    })();
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (state.status === "ready") document.title = `${deckTitle(state.deck) || "Deck"} · Bracket Card`;
  }, [state]);

  return (
    <SiteShell page="deck">
      {state.status === "loading" && <Loading />}
      {state.status === "missing" && (
        <Problem title="No Bracket Card here." message="This link doesn't match a saved deck. Check the QR or link and try again." />
      )}
      {state.status === "error" && <Problem title="Couldn't load this deck." message={state.message} />}
      {state.status === "ready" && <Grade deck={state.deck} />}
    </SiteShell>
  );
}

function Grade({ deck }) {
  const date = gradeDate(deck.gradedAt);
  const proof = [deck.deckHash && `list #${deck.deckHash.slice(0, 8)}`, deck.scoringVersion?.split("+")[0]].filter(Boolean).join(" · ");
  const analysis = typeof deck.deckUrl === "string" && deck.deckUrl.startsWith("https://scrycheck.com/") ? deck.deckUrl : null;
  const list = safeLink(deck.sourceUrl);

  return (
    <>
      <PageIntro title={deckTitle(deck) || "Untitled deck"}>
        <p>The latest grade its owner saved. A printed card shows the grade from the day it was printed; this page always shows the newest one.</p>
      </PageIntro>

      <section aria-labelledby="grade" className="mt-8">
        <h2 id="grade" className="sr-only">Grade</h2>
        <dl className="grid grid-cols-2 gap-3">
          <Stat label="Power level" value={deck.score} />
          <Stat label="Bracket" value={deck.bracket} />
        </dl>
        <p className="mt-3 font-mono text-sm">
          {date
            ? <>as of <time dateTime={deck.gradedAt} className="font-bold">{date}</time></>
            : <span className="text-muted-foreground">undated</span>}
          {proof && <span className="text-muted-foreground"> · {proof}</span>}
        </p>
      </section>

      <Step id="profile" title="Play profile" className="mt-10">
        <ul className="space-y-4 rounded-lg border border-border bg-card p-4">
          {VECTORS.map(v => <Vector key={v.key} label={v.label} value={deck.vectors?.[v.key]} />)}
        </ul>
        <p className="mt-2 text-sm text-muted-foreground">Each is ScryCheck&rsquo;s 0&ndash;100 reading of the deck.</p>
      </Step>

      {/* Loud on purpose, as on the card page: every number here is ScryCheck's. */}
      <a href={analysis ?? "https://scrycheck.com/"} target="_blank" rel="noopener"
         className="mt-10 flex min-h-14 items-center gap-3 rounded-lg border border-border bg-card px-4 py-2 hover:border-control">
        <span className="rounded-sm bg-primary px-2 py-1 font-mono text-[12px] font-bold uppercase tracking-wider text-primary-foreground">Graded by ScryCheck</span>
        <span className="min-w-0 flex-1 text-sm text-muted-foreground">{analysis ? "See the full analysis on scrycheck.com" : "scrycheck.com"}</span>
        <ExternalLink aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <span className="sr-only">(opens scrycheck.com in a new tab)</span>
      </a>

      <ul className="mt-3 space-y-2">
        {list && (
          <li>
            <Row href={list} external Icon={List} title="See the deck list" desc={new URL(list).hostname.replace(/^www\./, "")} />
          </li>
        )}
        <li>
          <Row href="/" Icon={ArrowRight} title="Make a Bracket Card for your deck" desc="Free. Paste a link or a list, print, sleeve." />
        </li>
      </ul>
    </>
  );
}

function Stat({ label, value }) {
  const has = value != null && value !== "";
  return (
    <div className="rounded-lg border border-border bg-card px-4 py-3">
      <dt className="font-mono text-[13px] font-bold uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className={`font-display text-5xl leading-tight ${has ? "" : "text-muted-foreground"}`}>{has ? value : "—"}</dd>
    </div>
  );
}

// Ungraded shows an em dash, never a zero: zero is a real ScryCheck reading.
function Vector({ label, value }) {
  const has = typeof value === "number";
  const name = label.charAt(0) + label.slice(1).toLowerCase();
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-mono text-[13px] font-bold uppercase tracking-wider">{label}</span>
        <span className={`font-mono text-lg font-bold ${has ? "" : "text-muted-foreground"}`}>{has ? value : "—"}</span>
      </div>
      <div role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={100}
           aria-valuenow={has ? value : undefined} aria-valuetext={has ? `${value} of 100` : "not graded"}
           className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-raised">
        {has && <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />}
      </div>
    </li>
  );
}

function Row({ href, external, Icon, title, desc }) {
  return (
    <a href={href} {...(external ? { target: "_blank", rel: "noopener" } : {})}
       className="flex w-full min-h-16 items-center gap-4 rounded-lg border border-border bg-card px-4 py-3 hover:border-control hover:bg-raised">
      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground"><Icon aria-hidden className="size-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block truncate text-sm text-muted-foreground">{desc}</span>
      </span>
      {external && <><ExternalLink aria-hidden className="size-4 shrink-0 text-muted-foreground" /><span className="sr-only">(opens in a new tab)</span></>}
    </a>
  );
}

// The deck list link came from the owner's input (checked as Moxfield or
// Archidekt by analyze.js); only those two hosts are ever linked.
function safeLink(u) {
  try {
    const url = new URL(u);
    const host = url.hostname.replace(/^www\./, "");
    return url.protocol === "https:" && (host === "moxfield.com" || host === "archidekt.com") ? url.href : null;
  } catch {
    return null;
  }
}

function Loading() {
  return (
    <div className="pt-8 sm:pt-12" aria-busy="true">
      <span className="sr-only" role="status">Loading this deck&rsquo;s grade…</span>
      <Skeleton className="h-10 w-3/4" />
      <div className="mt-8 grid grid-cols-2 gap-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="mt-10 h-64" />
    </div>
  );
}

function Problem({ title, message }) {
  return (
    <>
      <PageIntro title={title} />
      <Alert variant="destructive" role="alert" className="mt-4">
        <AlertCircle aria-hidden />
        <AlertDescription className="text-foreground">{message}</AlertDescription>
      </Alert>
      <a href="/" className="mt-6 inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-2 hover:text-primary">
        Make a Bracket Card for your deck <ArrowRight aria-hidden className="size-4" />
      </a>
    </>
  );
}
