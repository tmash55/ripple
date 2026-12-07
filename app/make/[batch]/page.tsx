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

type Format = "fold" | "flat";
type Paper = "letter" | "a4";
type Ink = "color" | "low";
type Props = {
  params: Promise<{ batch: string }>;
  searchParams: Promise<{ format?: string; paper?: string; ink?: string }>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const pad = (n: number) => String(n).padStart(6, "0");
type Card = MadeBatch["cards"][number];

function Url({ code }: { code: string }) {
  const printed = rippleUrlForPrint(code);
  const slash = printed.lastIndexOf("/") + 1;
  return (
    <p className="mc-url">
      {printed.slice(0, slash)}
      <b>{printed.slice(slash)}</b>
    </p>
  );
}

/** The picture on a card: the place's watercolor, or the general Ripple rings. */
function Art({ card, ink, className }: { card: Card; ink: Ink; className: string }) {
  const src = card.art === "place" ? placeArt(card.originPlace) : null;
  if (src && ink === "color") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={`${className} mc-art-img`} src={src} alt="" />;
  }
  return (
    <div className={`${className} mc-art-rings`} aria-hidden="true">
      <RippleMark />
    </div>
  );
}

/** Fold-over: front and back side by side on one side of the paper. Fold, then laminate. */
function FoldCard({ card, place, ink }: { card: Card; place: string; ink: Ink }) {
  return (
    <div className="mc-fold">
      <div className="mc-panel mc-front">
        <Art card={card} ink={ink} className="mc-art" />
        <p className="mc-message">{card.message}</p>
        <div className="mc-brand"><RippleMark /><span>RIPPLE</span></div>
      </div>
      <div className="mc-panel mc-back">
        <p className="mc-reason">This found you for a reason</p>
        <p className="mc-forward">
          Someone wanted to pass a little kindness forward, and now you’re part
          of the story. This card is yours. No strings.
        </p>
        <QrCode className="mc-qr" value={rippleUrl(card.code)} label={`QR code for Ripple #${pad(card.number)}`} />
        <p className="mc-pass">If one day you want to pass it along, scan here.</p>
        <p className="mc-nopress">See where it has been, and add your part if you’d like.</p>
        <Url code={card.code} />
        <p className="mc-origin">This Ripple started in {place}</p>
        <p className="mc-foot">Ripple #{pad(card.number)}</p>
      </div>
    </div>
  );
}

/** Flat: one face, like the GENESIS cards. */
function FlatCard({ card, place, ink }: { card: Card; place: string; ink: Ink }) {
  return (
    <div className="mc-flat">
      <Art card={card} ink={ink} className="mc-flat-art" />
      <p className="mc-reason">This found you for a reason</p>
      <p className="mc-message mc-flat-message">{card.message}</p>
      <div className="mc-flat-scan">
        <QrCode className="mc-qr mc-flat-qr" value={rippleUrl(card.code)} label={`QR code for Ripple #${pad(card.number)}`} />
        <div>
          <p className="mc-pass">If one day you want to pass it along, scan here.</p>
          <p className="mc-nopress">See where it has been, and add your part if you’d like.</p>
        </div>
      </div>
      <Url code={card.code} />
      <p className="mc-foot">Ripple #{pad(card.number)} · started in {place}</p>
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

  const format: Format = q.format === "flat" ? "flat" : "fold";
  const paper: Paper = q.paper === "a4" ? "a4" : "letter";
  const ink: Ink = q.ink === "low" ? "low" : "color";
  const perSheet = format === "fold" ? 2 : 4;
  const sheets: Card[][] = [];
  for (let i = 0; i < made.cards.length; i += perSheet) sheets.push(made.cards.slice(i, i + perSheet));
  const first = made.cards[0].number;
  const last = made.cards[made.cards.length - 1].number;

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
    <div className={`mc-root mc-${paper} mc-ink-${ink}`}>
      {/* @page can't be switched by a class, so the paper size is set here. */}
      <style>{`@media print{@page{size:${paper === "a4" ? "A4" : "letter"};margin:0}}`}</style>
      <RememberMade item={{ batchId: made.id, place: made.place, count: made.cards.length, firstNumber: first, lastNumber: last }} />

      <div className="mc-toolbar">
        <div className="mc-tb-text">
          <p className="mc-tb-title">
            {made.cards.length === 1 ? "Your card is ready" : `Your ${made.cards.length} cards are ready`}
            <span> · #{pad(first)}{last !== first ? `–#${pad(last)}` : ""} · started in {made.place}</span>
          </p>
          <p className="mc-tb-help">
            Print at 100% scale (not “fit to page”). {format === "fold"
              ? "Cut on the dashed line, fold on the dotted line with the printing outside, then laminate if you like."
              : "Cut on the dashed lines, then laminate if you like."}{" "}
            The 1 inch square on each sheet should measure 1 inch.
          </p>
          {SITE_URL_IS_PLACEHOLDER && <p className="mc-warn">Placeholder domain — do not print.</p>}
          <div className="mc-opts">
            <span className="mc-opts-group">
              <Opt on={format === "fold"} to={href({ format: "fold" })}>Fold-over</Opt>
              <Opt on={format === "flat"} to={href({ format: "flat" })}>Flat</Opt>
            </span>
            <span className="mc-opts-group">
              <Opt on={ink === "color"} to={href({ ink: "color" })}>Color</Opt>
              <Opt on={ink === "low"} to={href({ ink: "low" })}>Low ink</Opt>
            </span>
            <span className="mc-opts-group">
              <Opt on={paper === "letter"} to={href({ paper: "letter" })}>US Letter</Opt>
              <Opt on={paper === "a4"} to={href({ paper: "a4" })}>A4</Opt>
            </span>
          </div>
        </div>
        <div className="mc-tb-actions">
          <PrintButton className="mc-btn" />
          <Link className="mc-link" href="/make">Make more</Link>
        </div>
      </div>

      {sheets.map((cards, i) => (
        <div className={`mc-sheet mc-sheet-${format}${i < sheets.length - 1 ? " mc-sheet-break" : ""}`} key={i}>
          {cards.map((card) =>
            format === "fold" ? (
              <FoldCard key={card.code} card={card} place={made.place} ink={ink} />
            ) : (
              <FlatCard key={card.code} card={card} place={made.place} ink={ink} />
            ),
          )}
          <div className="mc-sheet-foot">
            <span className="mc-inch" title="Should measure 1 inch" />
            <span>
              Ripple · sheet {i + 1} of {sheets.length} · print at 100%
            </span>
          </div>
        </div>
      ))}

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
