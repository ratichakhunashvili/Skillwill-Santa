-- 0300_one_draw: one draw for everyone (docs/superpowers/specs/2026-12-16-one-draw-design.md).
-- Replaces events, anonymous identities, wishlists, the gift flow and the email outbox. DROPS the old tables.

create table participants (
  user_id     uuid primary key,
  first_name  text not null check (char_length(first_name) between 1 and 40),
  last_name   text not null check (char_length(last_name) between 1 and 40),
  group_name  text check (group_name is null or char_length(group_name) between 1 and 40),
  email       text not null,
  wish        text not null default '' check (char_length(wish) <= 1000),
  -- SECRET until read by its own giver. The column makes "gives once", unique makes "receives once".
  receiver_id uuid unique references participants(user_id),
  joined_at   timestamptz not null default now(),
  check (receiver_id <> user_id)
);

-- A person the organiser removed cannot join again.
create table removed (
  user_id    uuid primary key,
  removed_at timestamptz not null default now()
);

-- Exactly one row. Joining, removing, drawing and redoing lock it, so they never overlap the wrong way.
create table draw_state (
  id       boolean primary key default true check (id),
  drawn_at timestamptz
);
insert into draw_state default values;

alter table admins drop constraint if exists admins_user_id_fkey;
drop function if exists join_event(text, uuid);
drop table if exists email_outbox, gifts, assignments, event_removed_members, event_members, events,
  wishlist_items, profiles;
drop type if exists event_status;
