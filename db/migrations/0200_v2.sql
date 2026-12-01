-- 0200_v2: anonymity (generated alias + avatar), admins, pickup note, gift approval, email outbox.
-- See docs/design.md, section "v2". Additive only: v1 columns (profiles.image, profiles.search_key) stay but are
-- no longer read or written. profiles.alias/avatar become NOT NULL, so this file ships together with the v2 code.

-- ---------- Generated identities ----------
alter table profiles
  add column alias  text,
  add column avatar text,
  add column email  text; -- private: copied from the auth session, used only for admin views and gift emails

-- Backfill: every existing profile gets a random icon and a unique "{adjective} {noun}" name. The combinations are
-- dealt out in random order, so " 2", " 3", ... suffixes appear only once all of them are in use.
-- The lists mirror AVATARS / ALIAS_ADJECTIVES in src/contracts.ts (tests/people/identity.test.ts checks this file).
with adjectives(adjective) as (
  select unnest(array[
    'იდუმალი', 'ფარული', 'ცბიერი', 'მხიარული', 'ჭკვიანი', 'თბილი', 'ხალისიანი', 'მოციმციმე',
    'ნიღბიანი', 'ცნობისმოყვარე', 'უჩინარი', 'ჯადოსნური', 'მომღიმარი', 'თოვლიანი', 'ლაღი', 'კეთილი',
    'გულუხვი', 'ოქროსფერი', 'ფიფქიანი', 'მეოცნებე',
    'ბედნიერი', 'ცელქი', 'ნაზი', 'მამაცი', 'ბრწყინვალე', 'ფუმფულა', 'ცქრიალა', 'მშვიდი',
    'ზღაპრული', 'ტკბილი', 'მზიანი', 'წყნარი', 'გაბედული', 'მოსიყვარულე', 'ყინულოვანი', 'ვარსკვლავიანი',
    'მოხერხებული', 'დიდებული', 'ნათელი', 'სიტყვაძუნწი'
  ])
),
icons(slug, noun) as (
  select * from unnest(
    array['tree', 'reindeer', 'snowman', 'penguin', 'bear', 'gingerbread', 'candy-cane', 'cocoa', 'pudding',
          'tangerine', 'bell', 'ornament', 'stocking', 'mitten', 'candle', 'gift', 'sleigh', 'nutcracker',
          'chichilaki', 'star'],
    array['ნაძვის ხე', 'ირემი', 'თოვლის კაცი', 'პინგვინი', 'თეთრი დათვი', 'ჯანჯაფილის კაცუნა', 'კანფეტის ჯოხი',
          'კაკაოს ფინჯანი', 'საშობაო პუდინგი', 'მანდარინი', 'ზარი', 'საახალწლო ბურთი', 'საშობაო წინდა',
          'ხელთათმანი', 'სანთელი', 'საჩუქარი', 'მარხილი', 'მაკნატუნა', 'ჩიჩილაკი', 'ვარსკვლავი']
  )
),
combos as (
  select a.adjective || ' ' || i.noun as base, i.slug,
         row_number() over (order by random()) - 1 as idx
    from adjectives a cross join icons i
),
total as (select count(*) as n from combos),
people as (
  select user_id, row_number() over (order by random()) - 1 as k
    from profiles
   where alias is null
)
update profiles p
   set alias  = c.base || case when people.k >= total.n then ' ' || (people.k / total.n + 1)::text else '' end,
       avatar = c.slug
  from people
  cross join total
  join combos c on c.idx = people.k % total.n
 where p.user_id = people.user_id;

-- Private email for existing accounts, from Neon Auth's own user table when this branch has it.
do $$
begin
  if to_regclass('neon_auth."user"') is not null then
    execute 'update profiles p set email = u.email from neon_auth."user" u where u.id = p.user_id and p.email is null';
  end if;
end
$$;

alter table profiles
  alter column alias set not null,
  alter column avatar set not null,
  add constraint profiles_alias_key unique (alias),
  add constraint profiles_alias_check check (char_length(alias) between 1 and 100),
  add constraint profiles_avatar_check check (avatar in (
    'tree', 'reindeer', 'snowman', 'penguin', 'bear', 'gingerbread', 'candy-cane', 'cocoa', 'pudding', 'tangerine',
    'bell', 'ornament', 'stocking', 'mitten', 'candle', 'gift', 'sleigh', 'nutcracker', 'chichilaki', 'star'
  ));

-- ---------- Admins ----------
-- Granted manually by user id (scripts/grant-admin.ts), never by email match.
create table admins (
  user_id    uuid primary key references profiles(user_id) on delete cascade,
  granted_at timestamptz not null default now()
);

-- ---------- Events ----------
alter table events
  add column pickup_note text check (pickup_note is null or char_length(pickup_note) between 1 and 300);

-- ---------- Gifts ----------
-- One row per giver per drawn event once the Santa first marks the gift. No row = "not_ready".
-- Only src/server/draw/** reads or writes this table (it is keyed by the secret pairing).
create table gifts (
  event_id    uuid not null,
  giver_id    uuid not null,
  status      text not null default 'not_ready' check (status in ('not_ready', 'ready', 'approved')),
  ready_at    timestamptz,
  approved_at timestamptz,
  approved_by uuid references profiles(user_id) on delete set null,
  updated_at  timestamptz not null default now(),
  primary key (event_id, giver_id),
  foreign key (event_id, giver_id) references assignments (event_id, giver_id) on delete cascade,
  check (
    (status = 'not_ready' and ready_at is null and approved_at is null)
    or (status = 'ready' and ready_at is not null and approved_at is null)
    or (status = 'approved' and ready_at is not null and approved_at is not null)
  )
);

-- ---------- Email outbox ----------
-- Every notification is recorded here before it is sent. The unique key makes a second
-- "your gift is ready" email for the same gift impossible.
create table email_outbox (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('gift_ready')),
  event_id    uuid references events(id) on delete cascade,
  giver_id    uuid,
  to_email    text, -- null when the recipient has no known address (delivery then fails, retryable)
  subject     text not null,
  text        text not null,
  html        text not null,
  status      text not null default 'queued'
              check (status in ('queued', 'sending', 'sent', 'failed', 'skipped_no_provider')),
  attempts    integer not null default 0,
  provider_id text,
  last_error  text check (last_error is null or char_length(last_error) <= 1000),
  claimed_at  timestamptz, -- when a sender took the row ('sending'); stale claims can be retried
  created_at  timestamptz not null default now(),
  sent_at     timestamptz,
  updated_at  timestamptz not null default now(),
  constraint email_outbox_one_per_gift unique (kind, event_id, giver_id),
  check (kind <> 'gift_ready' or (event_id is not null and giver_id is not null)),
  foreign key (event_id, giver_id) references gifts (event_id, giver_id) on delete cascade
);
