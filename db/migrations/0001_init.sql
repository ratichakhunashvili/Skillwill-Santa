-- 0001_init: shared schema agreed in docs/design.md.
-- Later changes go in new files: 01xx_* (Worker 1), 02xx_* (Worker 2). Never edit an applied file.

create extension if not exists pg_trgm;

-- One row per signed-in person. user_id = Neon Auth user id (neon_auth.user.id).
-- No FK into neon_auth: that schema is managed by Neon.
create table profiles (
  user_id      uuid primary key,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  image        text,
  -- lower-cased display name plus its Latin<->Georgian transliteration, for search.
  search_key   text not null default '',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index profiles_search_key_trgm on profiles using gin (search_key gin_trgm_ops);

-- One wishlist per person, shared across all their events.
create table wishlist_items (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references profiles(user_id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 200),
  note       text check (note is null or char_length(note) <= 1000),
  url        text check (url is null or (char_length(url) <= 2000 and url ~* '^https?://')),
  price_gel  numeric(10,2) check (price_gel is null or price_gel >= 0),
  position   integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index wishlist_items_owner on wishlist_items (owner_id, position, created_at);

create type event_status as enum ('open', 'drawn', 'cancelled_too_few');

create table events (
  id            uuid primary key default gen_random_uuid(),
  host_id       uuid not null references profiles(user_id),
  name          text not null check (char_length(btrim(name)) between 1 and 120),
  budget_gel    numeric(10,2) not null check (budget_gel > 0),
  capacity      integer not null check (capacity between 3 and 1000),
  exchange_date date not null,
  draw_at       timestamptz not null,        -- join cutoff + scheduled draw time
  join_code     text not null unique check (join_code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  status        event_status not null default 'open',
  drawn_at      timestamptz,                 -- set when status becomes 'drawn'
  closed_at     timestamptz,                 -- set when status leaves 'open' (drawn or cancelled)
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index events_due on events (draw_at) where status = 'open';
create index events_host on events (host_id);

create table event_members (
  event_id  uuid not null references events(id) on delete cascade,
  user_id   uuid not null references profiles(user_id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (event_id, user_id)            -- one seat per person per event
);
create index event_members_user on event_members (user_id);

-- SECRET. Only src/server/draw/** may read or write this table.
create table assignments (
  event_id    uuid not null references events(id) on delete cascade,
  giver_id    uuid not null,
  receiver_id uuid not null,
  created_at  timestamptz not null default now(),
  primary key (event_id, giver_id),          -- gives once
  unique (event_id, receiver_id),            -- receives once
  check (giver_id <> receiver_id),           -- never self
  foreign key (event_id, giver_id)    references event_members (event_id, user_id),
  foreign key (event_id, receiver_id) references event_members (event_id, user_id)
);
