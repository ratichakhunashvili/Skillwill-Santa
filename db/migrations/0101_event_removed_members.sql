-- A person the host removed cannot rejoin the same event with its code.
-- (Leaving voluntarily does not block rejoining.)
create table event_removed_members (
  event_id   uuid not null references events(id) on delete cascade,
  user_id    uuid not null references profiles(user_id) on delete cascade,
  removed_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
