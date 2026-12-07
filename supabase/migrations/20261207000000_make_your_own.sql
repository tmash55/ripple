-- Make your own Ripple (ripple.cards/make).
--
-- NOT YET APPLIED. Additive: nothing about the GENESIS cards changes.
--
-- A person picks a place (and optionally a town), art, an approved message
-- or "Surprise me", and how many cards. make_ripples() then mints one
-- permanent code per card, BEFORE anything is printed, so a printed QR never
-- exists without its page.
--
--   places         where a Ripple can start: US states (us-ia) and countries (fr).
--                  Slugs are stored on printed cards and never change.
--   card_messages  the message library. Only 'approved' lines can be printed.
--                  Jenna approves; draft lines are invisible to the make page.
--   batches        + source ('genesis' | 'self' | 'order'): one row per
--                  "Make my cards" press, so a set printed together stays together.
--   ripples        + origin_place, origin_town, art, status. `message` stays a
--                  copied text column, so editing the library never changes a
--                  printed card.
--
-- Card numbers: GENESIS is #1–#50. Every card made after that takes the next
-- number from one sequence (#51, #52, …). The number is a label printed on
-- the card; the link and QR always use the random code.
--
-- Also closes direct table reads for the public role. The site only ever
-- uses the functions below, and with SELECT open anyone could list every
-- code and story in one request.

-- ── places ───────────────────────────────────────────────────────────────
create table public.places (
  slug       text primary key check (slug ~ '^([a-z]{2}|us-[a-z]{2})$'),
  name       text not null,
  kind       text not null check (kind in ('us-state', 'country')),
  country    text not null check (country ~ '^[A-Z]{2}$'),
  sort_order integer not null,
  created_at timestamptz not null default now()
);

-- ── message library ──────────────────────────────────────────────────────
create table public.card_messages (
  id          uuid primary key default gen_random_uuid(),
  text        text not null unique check (char_length(text) between 1 and 220),
  status      text not null default 'draft' check (status in ('draft', 'approved', 'retired')),
  source      text,                                  -- e.g. 'GENESIS #1'
  sort_order  integer not null default 1000,
  approved_at timestamptz,
  created_at  timestamptz not null default now()
);

-- ── batches and ripples ──────────────────────────────────────────────────
alter table public.batches
  add column if not exists source text not null default 'genesis'
    check (source in ('genesis', 'self', 'order')),
  add column if not exists made_by_session text;   -- daily-rotating hash, for rate limits only

alter table public.ripples
  add column if not exists origin_place text references public.places (slug),
  add column if not exists origin_town  text
    check (origin_town is null or origin_town ~ '^[[:alpha:]][[:alpha:] .''’-]{0,39}$'),
  add column if not exists art          text check (art is null or art in ('place', 'general')),
  add column if not exists status       text not null default 'active'
    check (status in ('active', 'retired'));

create sequence if not exists public.card_number_seq start with 51;

-- One number per printed card across every batch (links have no number).
create unique index if not exists ripples_card_number_uidx
  on public.ripples (number) where kind = 'card' and number is not null;
create index if not exists batches_session_created_idx
  on public.batches (made_by_session, created_at);
create index if not exists batches_source_created_idx
  on public.batches (source, created_at);

-- ── what the make page shows ─────────────────────────────────────────────
create or replace function public.card_library()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'places', coalesce((
      select jsonb_agg(jsonb_build_object('slug', p.slug, 'name', p.name, 'kind', p.kind)
                       order by p.sort_order)
      from public.places p), '[]'::jsonb),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'text', m.text)
                       order by m.sort_order, m.created_at)
      from public.card_messages m where m.status = 'approved'), '[]'::jsonb)
  );
$$;

-- ── minting ──────────────────────────────────────────────────────────────
-- The one door for making cards. p_message_id null = "Surprise me": each
-- card gets its own random approved message. Returns the batch id; the print
-- sheet reads the cards back with batch_cards().
create or replace function public.make_ripples(
  p_place      text,
  p_town       text,
  p_message_id uuid,
  p_count      integer,
  p_art        text,
  p_session    text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_place   public.places%rowtype;
  v_town    text := nullif(btrim(coalesce(p_town, '')), '');
  v_label   text;
  v_batch   uuid;
  v_message text;
  v_count   integer;
  i         integer;
begin
  select * into v_place from public.places where slug = lower(btrim(coalesce(p_place, '')));
  if not found then
    raise exception 'unknown place';
  end if;
  if v_town is not null and v_town !~ '^[[:alpha:]][[:alpha:] .''’-]{0,39}$' then
    raise exception 'town should be letters only, up to 40 characters';
  end if;
  if p_count is null or p_count < 1 or p_count > 24 then
    raise exception 'make between 1 and 24 cards at a time';
  end if;
  if coalesce(p_art, '') not in ('place', 'general') then
    raise exception 'unknown art';
  end if;
  if p_message_id is not null and not exists (
    select 1 from public.card_messages where id = p_message_id and status = 'approved'
  ) then
    raise exception 'that message is not available';
  end if;
  if not exists (select 1 from public.card_messages where status = 'approved') then
    raise exception 'no messages are available yet';
  end if;

  -- Abuse brakes. Honest use is a few sheets; these bound a script.
  if p_session is not null then
    select coalesce(sum(n), 0) into v_count from (
      select (select count(*) from public.ripples r where r.batch_id = b.id) as n
      from public.batches b
      where b.made_by_session = p_session and b.created_at > now() - interval '1 day'
    ) s;
    if v_count + p_count > 120 then
      raise exception 'that is a lot of cards for one day — come back tomorrow';
    end if;
  end if;
  select count(*) into v_count
  from public.ripples r join public.batches b on b.id = r.batch_id
  where b.source = 'self' and r.created_at > now() - interval '1 hour';
  if v_count + p_count > 5000 then
    raise exception 'Ripple is making a lot of cards right now — try again later';
  end if;

  v_label := case when v_town is null then v_place.name else v_town || ', ' || v_place.name end;

  insert into public.batches (slug, name, title, place, released_on, source, made_by_session)
  values (
    'made-' || replace(gen_random_uuid()::text, '-', ''),
    v_place.name,
    'Made on ripple.cards — ' || v_label,
    v_label,
    current_date,
    'self',
    p_session
  )
  returning id into v_batch;

  for i in 1..p_count loop
    if p_message_id is null then
      select text into v_message from public.card_messages
      where status = 'approved' order by random() limit 1;
    else
      select text into v_message from public.card_messages where id = p_message_id;
    end if;

    insert into public.ripples
      (code, number, batch_id, message, kind, base_generation, origin_place, origin_town, art)
    values
      (private.new_ripple_code(), nextval('public.card_number_seq'), v_batch, v_message,
       'card', 0, v_place.slug, v_town, p_art);
  end loop;

  return v_batch;
end;
$$;

-- ── the print sheet ──────────────────────────────────────────────────────
-- A batch id is a random UUID, known only to the browser that made it.
create or replace function public.batch_cards(p_batch uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case when b.id is null then null else jsonb_build_object(
    'id',          b.id,
    'place',       b.place,
    'place_name',  b.name,
    'released_on', b.released_on,
    'cards', coalesce((
      select jsonb_agg(jsonb_build_object(
               'code', r.code, 'number', r.number, 'message', r.message,
               'origin_place', r.origin_place, 'art', r.art)
             order by r.number)
      from public.ripples r where r.batch_id = b.id and r.status = 'active'), '[]'::jsonb)
  ) end
  from (select 1) one
  left join public.batches b on b.id = p_batch and b.source in ('self', 'order');
$$;

-- ── permissions ──────────────────────────────────────────────────────────
alter table public.places        enable row level security;
alter table public.card_messages enable row level security;
revoke all on public.places, public.card_messages from public, anon, authenticated;
revoke all on sequence public.card_number_seq from public, anon, authenticated;

-- The site reads only through functions. No direct listing of codes or stories.
revoke select on public.batches, public.ripples, public.moments from anon;

revoke all on function public.card_library()                                   from public, authenticated;
revoke all on function public.make_ripples(text, text, uuid, integer, text, text) from public, authenticated;
revoke all on function public.batch_cards(uuid)                                  from public, authenticated;
grant execute on function public.card_library()                                   to anon;
grant execute on function public.make_ripples(text, text, uuid, integer, text, text) to anon;
grant execute on function public.batch_cards(uuid)                                  to anon;
