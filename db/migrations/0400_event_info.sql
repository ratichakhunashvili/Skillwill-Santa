-- The budget and the two dates shown to participants, editable by admins. They live in the single draw_state row.
alter table draw_state
  add column budget text not null default '' check (char_length(budget) <= 100),
  add column draw_day text not null default '' check (char_length(draw_day) <= 100),
  add column hand_over text not null default '' check (char_length(hand_over) <= 100);

-- The values that were in src/config.ts.
update draw_state set budget = '50', draw_day = '12/17/2026', hand_over = '12/21/2026';
