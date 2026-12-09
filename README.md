# Ripple

A little kindness. Every state. All connected.

Ripple is a kindness-card movement: print a card, do something kind, leave the card anywhere for a stranger to find — then they take the next turn. This is the marketing site (Next.js) plus a printable card sheet, and it doubles as a **template repo** for new projects in this design language.

## Running it

```bash
npm install
npm run dev      # http://localhost:4173
npm run build    # static production build
```

## Structure

- `app/page.tsx` — the whole landing page (server-rendered sections)
- `app/globals.css` — the entire design system as CSS (tokens in `:root`)
- `app/layout.tsx` — Inter Variable via `next/font` (the weight axis matters: 652/456/300)
- `components/SiteMotion.tsx` — the motion layer (GSAP ScrollTrigger + Lenis), one client-side effect that animates the server-rendered DOM
- `public/assets/` — generated watercolor artwork: hero valley (still + ambient loop), 50 state cards, card cinemagraphs, dusk CTA backdrop
- `DESIGN.md` — **read this before touching any UI.** The design language as a spec (getdesign.md `alpha` format): tokens, rationale, motion rules, artwork prompt contract.

## Using this as a template

1. Clone, then read `DESIGN.md` — it is the style's source of truth.
2. Swap copy in `app/page.tsx`; keep the section skeleton (one viewport per scene).
3. New artwork must follow the prompt contract in `DESIGN.md » Artwork` so it matches the existing set.
4. Tokens change in exactly two places, together: `app/globals.css` (`:root`) and `DESIGN.md` (YAML front matter).

## History

Originally built as a single static `index.html` (see git history) on a design language extracted from mobbin.com; ported to Next.js App Router with byte-identical CSS and markup. Artwork generated with Higgsfield (Nano Banana Pro stills, Seedance loops using matched start/end frames for seamless looping).

## Genesis batch (first 50 cards)

- `data/genesis-codes.json` — the 50 permanent card codes. Never edit or regenerate; they are printed.
- `data/genesis-messages.ts` — one message per card. **Draft** until the client signs off.
- `/print/genesis` — print sheets, 4 cards per US Letter page, each with its own QR code.
- `/r/{code}` — the page a QR code opens.
- `supabase/migrations/` — the data model and the 50-card seed, as applied to the Ripple Supabase project on 2026-11-24.
- **Lineage:** a printed card is a `card` ripple whose stories form a chain as it changes hands. "Pass it on" makes a `link` ripple of the person's own; stories recorded on a link are the next generation after the story it branched from. See `supabase/migrations/20261124210000_pass_it_on_branching.sql`.
- `app/reached/` — "Things that reached me": a private list kept in the visitor's own browser (`lib/device.ts`, localStorage). The only thing asked of the server is counts of what came after their story or link (`reach()` in `supabase/migrations/20261124220000_reach.sql`).
- `app/contact/`, `app/privacy/`, `app/terms/` — plain pages sharing `components/DocPage.tsx`. Contact messages (removal requests, problems) are stored privately and read on the review page's Messages tab; Ripple publishes no email address. The privacy and terms wording is a plain-language draft, not reviewed by a lawyer.
- Link previews: `app/opengraph-image.tsx` (site) and `app/r/[code]/opengraph-image.tsx` (each card or link shows its own sentence). Icons: `app/icon.svg`, `app/favicon.ico`, `app/apple-icon.tsx`.
- The homepage describes only what exists. The print-at-home sheet is gone (it made cards with no code). The fifty-state gallery and the card fan are kept as artwork, worded as where a ripple could travel; nothing claims a card exists in a state.
- `app/review/` — the story review queue (password-protected, not indexed). Stories stay hidden from the public until someone approves them here. Also shows scans, stories, shares, longest chain and places reached.

## Make a Ripple (self-made cards)

- `/make` — pick a place (state or country, optional town), art (general Ripple design, or the place's watercolor where one exists), an approved message or "Surprise me", and 1–24 cards. No account.
- `make_ripples()` mints one permanent code per card **before** anything prints, and gives each card the next running number (GENESIS is #1–#50, so self-made cards start at #51). The number is only a label; the QR and link always use the random code.
- `/make/{batch id}` — print options. Every card is credit-card size (CR80, 3.375 × 2.125 in): **laminate at home** (front + back side by side, 4 per page, fold into a credit-card pouch), **two-sided sheet** (8 per page, backs mirrored for long-edge duplex), or **card printer** (one CR80 page per face, for a direct-to-card printer loaded with recycled cards). Color or low ink; US Letter or A4. The batch id is a random UUID kept in the maker's browser (`lib/made.ts`), listed under "Cards you've made" on `/make`.
- Places: `data/places.json` (`scripts/generate-places.mjs`) — US states as `us-ia`, countries as ISO codes (`fr`). Slugs are permanent.
- Messages: `public.card_messages`. Only `approved` lines can be printed; GENESIS #1 starts approved, the other 49 start as drafts until Jenna signs off.
- Schema: `supabase/migrations/20261207000000_make_your_own.sql` + the generated seed (`scripts/generate-make-seed.mjs`). **Not yet applied.** It also stops the public role from reading the tables directly (the site only uses functions).

Before printing, set the real domain (see `.env.example`): `NEXT_PUBLIC_SITE_URL=https://your-domain`.
Until then every sheet is stamped "placeholder domain — do not print".
