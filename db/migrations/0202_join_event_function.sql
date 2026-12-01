-- Join in ONE database call. The event row lock is now held only for the in-database work (about a millisecond)
-- instead of across ~6 client round trips, so a QR rush on one event is no longer serialised on network latency.
-- Same rules and order as the previous TypeScript implementation (src/server/events/service.ts joinEvent):
--   unknown code -> not_found; already a member -> ok (already); not open -> event_closed;
--   DB clock at/after draw_at -> deadline_passed; removed by organiser -> forbidden; full -> event_full; else insert.
create or replace function join_event(p_code text, p_user uuid)
returns table (result text, event_id uuid, already_member boolean)
language plpgsql
as $$
declare
  ev record;
  members int;
begin
  select e.id, e.status, e.capacity, e.draw_at
    into ev
    from events e
   where e.join_code = p_code
     for update;
  if not found then
    return query select 'not_found'::text, null::uuid, false;
    return;
  end if;

  if exists (select 1 from event_members m where m.event_id = ev.id and m.user_id = p_user) then
    return query select 'ok'::text, ev.id, true;
    return;
  end if;
  if ev.status <> 'open' then
    return query select 'event_closed'::text, ev.id, false;
    return;
  end if;
  -- clock_timestamp(), read after the lock is granted (now() is frozen at transaction start).
  if clock_timestamp() >= ev.draw_at then
    return query select 'deadline_passed'::text, ev.id, false;
    return;
  end if;
  if exists (select 1 from event_removed_members r where r.event_id = ev.id and r.user_id = p_user) then
    return query select 'forbidden'::text, ev.id, false;
    return;
  end if;
  select count(*) into members from event_members m where m.event_id = ev.id;
  if members >= ev.capacity then
    return query select 'event_full'::text, ev.id, false;
    return;
  end if;

  insert into event_members (event_id, user_id) values (ev.id, p_user) on conflict do nothing;
  return query select 'ok'::text, ev.id, not found;
end;
$$;
