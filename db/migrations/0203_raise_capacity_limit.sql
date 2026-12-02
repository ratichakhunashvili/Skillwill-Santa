-- Raise the per-event participant limit from 1,000 to 5,000 (MAX_CAPACITY in src/contracts.ts).
alter table events drop constraint if exists events_capacity_check;
alter table events add constraint events_capacity_check check (capacity between 3 and 5000);
