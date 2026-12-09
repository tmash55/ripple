import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RememberMade } from "@/components/MadeList";
import PrintButton from "@/components/PrintButton";
import QrCode from "@/components/QrCode";
import RippleMark from "@/components/RippleMark";
import { placeArt } from "@/lib/places";
import { SITE_URL_IS_PLACEHOLDER, rippleUrl, rippleUrlForPrint } from "@/lib/site";
import { getStore, type MadeBatch } from "@/lib/store";
import "./cards.css";

export const metadata: Metadata = {
  title: "Your Ripple cards",
  // A batch link is private to whoever made it.
  robots: { index: false, follow: false },
};

type Format = "home" | "sheet" | "printer";
type Paper = "letter" | "a4";
type Ink = "color" | "low";
type Props = {
  params: Promise<{ batch: string }>;
  searchParams: Promise<{ format?: string; paper?: string; ink?: string }>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const pad = (n: number) => String(n).padStart(6, "0");
type Card = MadeBatch["cards"][number];

// Every card is credit-card size (CR80): 3.375 × 2.125 in, landscape.
//   home     fold-over strip: front and back side by side, fold, laminate. 4 per page.
//   sheet    two-sided: a page of fronts, then a page of backs mirrored so
//            they line up when the paper is flipped on its long edge. 8 per page.
//   printer  one card per page at exactly card size, front then back, for a
//            direct-to-card printer loaded with recycled PVC or paper cards.
const PER_PAGE: Record<Format, number> = { home: 4, sheet: 8, printer: 1 };

function chunk<T>(list: readonly T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n));
  return out;
}

/** The picture on a card: the place's watercolor, or the general Ripple rings. */
function Art({ card, ink }: { card: Card; ink: Ink }) {
  const src = card.art === "place" ? placeArt(card.originPlace) : null;
  if (src && ink === "color") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="mc-art mc-art-img" src={src} alt="" />;
  }
  return (
    <div className="mc-art mc-art-rings" aria-hidden="true">
      <RippleMark />
    </div>
  );
}

function Front({ card, ink }: { card: Card; ink: Ink }) {
  const size = card.message.length > 150 ? " mc-msg-s" : card.message.length > 95 ? " mc-msg-m" : "";
  return (
    <div className="mc-face mc-front">
      <Art card={card} ink={ink} />
      <div className="mc-front-text">
        <p className={`mc-message${size}`}>{card.message}</p>
        <div className="mc-brand"><RippleMark /><span>RIPPLE</span></div>
      </div>
    </div>
  );
}

function Back({ card, place }: { card: Card; place: string }) {
  const printed = rippleUrlForPrint(card.code);
  const slash = printed.lastIndexOf("/") + 1;
  return (
    <div className="mc-face mc-back">
      <QrCode className="mc-qr" value={rippleUrl(card.code)} label={`QR code for Ripple #${pad(card.number)}`} />
      <div className="mc-back-text">
        <p className="mc-reason">This found you for a reason</p>
        <p className="mc-pass">It’s yours to keep. If one day you want to pass it along, scan here.</p>
        <p className="mc-url">
          {printed.slice(0, slash)}
          <b>{printed.slice(slash)}</b>
        </p>
        <p className="mc-origin">Started in {place}</p>
        <p className="mc-foot">Ripple #{pad(card.number)}</p>
      </div>
    </div>
  );
}

function SheetFoot({ i, n, label }: { i: number; n: number; label?: string }) {
  return (
    <div className="mc-sheet-foot">
      <span className="mc-inch" title="Should measure 1 inch" />
      <span>
        Ripple · page {i + 1} of {n}
        {label ? ` · ${label}` : ""} · print at 100%
      </span>
    </div>
  );
}

export default async function BatchPage({ params, searchParams }: Props) {
  const { batch } = await params;
  const q = await searchParams;
  if (!UUID.test(batch)) notFound();
  const store = getStore();
  const made = store ? await store.batchCards(batch).catch(() => null) : null;
  if (!made || made.cards.length === 0) notFound();

  const format: Format = q.format === "sheet" ? "sheet" : q.format === "printer" ? "printer" : "home";
  const paper: Paper = q.paper === "a4" ? "a4" : "letter";
  const ink: Ink = q.ink === "low" ? "low" : "color";
  const groups = chunk(made.cards, PER_PAGE[format]);
  const first = made.cards[0].number;
  const last = made.cards[made.cards.length - 1].number;

  // One list of printed pages, so page breaks and page numbers are simple.
  type Page = { key: string; kind: "home" | "fronts" | "backs" | "card-front" | "card-back"; cards: Card[] };
  const pages: Page[] =
    format === "home"
      ? groups.map((cards, i) => ({ key: `h${i}`, kind: "home", cards }))
      : format === "sheet"
        ? groups.flatMap((cards, i) => [
            { key: `f${i}`, kind: "fronts" as const, cards },
            { key: `b${i}`, kind: "backs" as const, cards },
          ])
        : made.cards.flatMap((c) => [
            { key: `${c.code}f`, kind: "card-front" as const, cards: [c] },
            { key: `${c.code}b`, kind: "card-back" as const, cards: [c] },
          ]);
  const pageSize = format === "printer" ? "3.375in 2.125in" : paper === "a4" ? "A4" : "letter";
  const help: Record<Format, string> = {
    home: "Print at 100% scale (not “fit to page”). Cut on the dashed line, fold on the dotted line with the printing outside, then slip it into a credit-card laminating pouch.",
    sheet: "Print double-sided, flipping on the long edge, at 100% scale. Heavier cardstock works best. Cut on the dashed lines.",
    printer: "For a card printer loaded with blank CR80 cards (recycled PVC, PET or paper). Choose two-sided printing in the printer’s settings: each card is a front page followed by its back.",
  };

  const href = (next: Partial<{ format: Format; paper: Paper; ink: Ink }>) => {
    const p = new URLSearchParams({ format, paper, ink, ...next });
    return `/make/${made.id}?${p.toString()}`;
  };
  const Opt = ({ on, to, children }: { on: boolean; to: string; children: React.ReactNode }) => (
    <Link href={to} replace scroll={false} className={`mc-opt${on ? " mc-opt-on" : ""}`} aria-current={on ? "true" : undefined}>
      {children}
    </Link>
  );

  return (
    <div className={`mc-root mc-${paper} mc-ink-${ink} mc-fmt-${format}`}>
      {/* @page can't be switched by a class, so the paper size is set here. */}
      <style>{`@media print{@page{size:${pageSize};margin:0}}`}</style>
      <RememberMade item={{ batchId: made.id, place: made.place, count: made.cards.length, firstNumber: first, lastNumber: last }} />

      <div className="mc-toolbar">
        <div className="mc-tb-text">
          <p className="mc-tb-title">
            {made.cards.length === 1 ? "Your card is ready" : `Your ${made.cards.length} cards are ready`}
            <span> · #{pad(first)}{last !== first ? `–#${pad(last)}` : ""} · started in {made.place}</span>
          </p>
          <p className="mc-tb-help">
            {help[format]}
            {format !== "printer" && " The 1 inch mark at the bottom of each page should measure 1 inch."}
          </p>
          {SITE_URL_IS_PLACEHOLDER && <p className="mc-warn">Placeholder domain — do not print.</p>}
          <div className="mc-opts">
            <span className="mc-opts-group">
              <Opt on={format === "home"} to={href({ format: "home" })}>Laminate at home</Opt>
              <Opt on={format === "sheet"} to={href({ format: "sheet" })}>Two-sided sheet</Opt>
              <Opt on={format === "printer"} to={href({ format: "printer" })}>Card printer</Opt>
            </span>
            <span className="mc-opts-group">
              <Opt on={ink === "color"} to={href({ ink: "color" })}>Color</Opt>
              <Opt on={ink === "low"} to={href({ ink: "low" })}>Low ink</Opt>
            </span>
            {format !== "printer" && <span className="mc-opts-group">
              <Opt on={paper === "letter"} to={href({ paper: "letter" })}>US Letter</Opt>
              <Opt on={paper === "a4"} to={href({ paper: "a4" })}>A4</Opt>
            </span>}
          </div>
        </div>
        <div className="mc-tb-actions">
          <PrintButton className="mc-btn" />
          <Link className="mc-link" href="/make">Make more</Link>
        </div>
      </div>

      {pages.map((page, i) => {
        const brk = i < pages.length - 1 ? " mc-break" : "";
        if (page.kind === "card-front" || page.kind === "card-back") {
          const c = page.cards[0];
          return (
            <div className={`mc-cardpage${brk}`} key={page.key}>
              {page.kind === "card-front" ? <Front card={c} ink={ink} /> : <Back card={c} place={made.place} />}
            </div>
          );
        }
        return (
          <div className={`mc-sheet mc-sheet-${page.kind}${brk}`} key={page.key}>
            <div className="mc-grid">
              {page.cards.map((c) =>
                page.kind === "home" ? (
                  <div className="mc-fold" key={c.code}>
                    <Front card={c} ink={ink} />
                    <Back card={c} place={made.place} />
                  </div>
                ) : (
                  <div className="mc-cut" key={c.code}>
                    {page.kind === "fronts" ? <Front card={c} ink={ink} /> : <Back card={c} place={made.place} />}
                  </div>
                ),
              )}
            </div>
            <SheetFoot
              i={i}
              n={pages.length}
              label={page.kind === "fronts" ? "fronts" : page.kind === "backs" ? "backs (print on the reverse)" : undefined}
            />
          </div>
        );
      })}

      <div className="mc-list">
        <h2>Where your cards go</h2>
        <p>Each card has its own page. Bookmark this one to come back; it’s also saved in this browser under Make a Ripple.</p>
        <ul>
          {made.cards.map((c) => (
            <li key={c.code}>
              <a href={`/r/${c.code}`}>Ripple #{pad(c.number)}</a> <span>{c.code}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
