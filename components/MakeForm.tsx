"use client";

import { useActionState, useState } from "react";
import { makeCards, type MakeState } from "@/app/make/actions";

const INITIAL: MakeState = { status: "idle" };

type PlaceOption = { slug: string; name: string; kind: "us-state" | "country"; art: string | null };

export default function MakeForm({
  places,
  messages,
  storeReady,
}: {
  places: PlaceOption[];
  messages: Array<{ id: string; text: string }>;
  storeReady: boolean;
}) {
  const [state, action, pending] = useActionState(makeCards, INITIAL);
  const [placeSlug, setPlaceSlug] = useState("");
  const [art, setArt] = useState<"general" | "place">("general");
  const [count, setCount] = useState(4);
  const [town, setTown] = useState("");
  const place = places.find((p) => p.slug === placeSlug);
  const placeHasArt = Boolean(place?.art);

  if (!storeReady || state.status === "setting_up") {
    return (
      <div className="rp-note" role="status">
        <p className="rp-note-title">We’re still setting up.</p>
        <p>Making your own cards opens soon. Every card will get its own permanent code, so we only turn this on once those codes can be saved.</p>
      </div>
    );
  }

  const states = places.filter((p) => p.kind === "us-state");
  const countries = places.filter((p) => p.kind === "country");

  return (
    <form action={action} className="rp-form mk-form">
      <div className="rp-hp" aria-hidden="true">
        <label>
          Leave this empty
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <fieldset className="mk-step">
        <legend className="mk-legend"><span>1</span> Where does it start?</legend>
        <label className="rp-label" htmlFor="mk-place">State or country</label>
        <select
          id="mk-place"
          name="place"
          className="rp-input mk-select"
          required
          value={placeSlug}
          onChange={(e) => {
            setPlaceSlug(e.target.value);
            if (!places.find((p) => p.slug === e.target.value)?.art) setArt("general");
          }}
        >
          <option value="" disabled>Choose a place</option>
          <optgroup label="United States">
            {states.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
          </optgroup>
          <optgroup label="Everywhere else">
            {countries.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
          </optgroup>
        </select>
        <label className="rp-label" htmlFor="mk-town">
          Town <span className="rp-optional">Optional</span>
        </label>
        <input id="mk-town" name="town" type="text" className="rp-input" maxLength={40} autoComplete="off" placeholder="Ankeny"
          value={town} onChange={(e) => setTown(e.target.value)} />
        <p className="rp-hint">The card will say “This Ripple started in {place ? (town.trim() ? `${town.trim()}, ${place.name}` : place.name) : "…"}”. Never a street or an address.</p>
      </fieldset>

      <fieldset className="mk-step">
        <legend className="mk-legend"><span>2</span> Choose the art</legend>
        <div className="mk-choices mk-choices-2">
          <label className="mk-choice">
            <input type="radio" name="art" value="general" checked={art === "general"} onChange={() => setArt("general")} />
            <span className="mk-art mk-art-general" aria-hidden="true" />
            <span className="mk-choice-text">Ripple</span>
          </label>
          <label className={`mk-choice${placeHasArt ? "" : " mk-choice-off"}`}>
            <input type="radio" name="art" value="place" disabled={!placeHasArt} checked={art === "place"} onChange={() => setArt("place")} />
            {placeHasArt ? (
              <span className="mk-art" style={{ backgroundImage: `url(${place!.art})` }} aria-hidden="true" />
            ) : (
              <span className="mk-art mk-art-empty" aria-hidden="true" />
            )}
            <span className="mk-choice-text">
              {place ? (placeHasArt ? `${place.name} watercolor` : `${place.name} art is still being painted`) : "Your place’s watercolor"}
            </span>
          </label>
        </div>
      </fieldset>

      <fieldset className="mk-step">
        <legend className="mk-legend"><span>3</span> Choose a message</legend>
        <div className="mk-messages">
          <label className="mk-message mk-surprise">
            <input type="radio" name="message" value="surprise" defaultChecked />
            <span><b>Surprise me</b><br />Each card gets its own message from the collection.</span>
          </label>
          {messages.map((m) => (
            <label className="mk-message" key={m.id}>
              <input type="radio" name="message" value={m.id} />
              <span>{m.text}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mk-step">
        <legend className="mk-legend"><span>4</span> How many?</legend>
        <div className="mk-count">
          <button type="button" className="mk-count-btn" aria-label="One fewer" onClick={() => setCount((c) => Math.max(1, c - 1))} disabled={count <= 1}>−</button>
          <input name="count" type="number" min={1} max={24} value={count} className="rp-input mk-count-input" aria-label="Number of cards"
            onChange={(e) => setCount(Math.min(24, Math.max(1, Number(e.target.value) || 1)))} />
          <button type="button" className="mk-count-btn" aria-label="One more" onClick={() => setCount((c) => Math.min(24, c + 1))} disabled={count >= 24}>+</button>
        </div>
        <p className="rp-hint">Up to 24 at a time. Each card gets its own code, because each one travels on its own.</p>
      </fieldset>

      {state.status === "invalid" && <p className="rp-error" role="alert">{state.message}</p>}
      {state.status === "error" && (
        <p className="rp-error" role="alert">That didn’t work. Nothing was made — please try once more.</p>
      )}

      <button type="submit" className="btn btn-primary rp-submit" disabled={pending}>
        {pending ? "Making your cards…" : count === 1 ? "Make my card" : `Make my ${count} cards`}
      </button>
      <p className="rp-hint mk-after">Every card is credit-card size. Next you’ll choose how to print: laminate at home, a two-sided sheet, or a card printer for heavy-duty recycled cards.</p>
    </form>
  );
}
