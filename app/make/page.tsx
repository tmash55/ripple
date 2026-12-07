import type { Metadata } from "next";
import Link from "next/link";
import MadeList from "@/components/MadeList";
import MakeForm from "@/components/MakeForm";
import RippleMark from "@/components/RippleMark";
import { PLACES } from "@/lib/places";
import { getStore } from "@/lib/store";
import "../r/[code]/scan.css";
import "./make.css";

export const metadata: Metadata = {
  title: "Make a Ripple",
  description: "Make your own Ripple cards to print at home. Free, no account.",
};

// The message library changes when Jenna approves a line, so read it fresh.
export const dynamic = "force-dynamic";

export default async function MakePage() {
  const store = getStore();
  const library = store ? await store.cardLibrary().catch(() => null) : null;
  const places = PLACES.map(({ slug, name, kind, art }) => ({ slug, name, kind, art }));

  return (
    <main className="rp-page">
      <div className="rp-col">
        <Link className="rp-brand" href="/" prefetch={false}>
          <RippleMark />
          Ripple
        </Link>

        <div className="rp-hero">
          <p className="rp-eyebrow">Free · no account</p>
          <h1 className="rp-message">Make a Ripple</h1>
          <p className="rp-lede">
            Print a card, leave it where a stranger will find it, and let it
            travel. Every card gets its own permanent code, so you can always
            see where it has been.
          </p>
        </div>

        <div className="rp-block">
          <MakeForm
            places={places}
            messages={library?.messages ?? []}
            storeReady={store !== null && library !== null}
          />
        </div>

        <MadeList />

        <p className="rp-foot">
          No account. No name. Cards say only the state or country they
          started in, and a town if you add one.
        </p>
      </div>
    </main>
  );
}
