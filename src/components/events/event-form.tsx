"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createEventAction, updateEventAction } from "@/app/actions/events";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { MAX_CAPACITY, MIN_PARTICIPANTS, type ErrorCode, type EventInput } from "@/contracts";
import { errorMessage, georgianFieldError, ka } from "@/i18n/ka";

type FieldKey = keyof EventInput;
type Errors = Partial<Record<FieldKey | "form", string>>;

const FIELD_KEYS: readonly FieldKey[] = ["name", "budgetGel", "capacity", "exchangeDate", "drawAtLocal", "pickupNote"];
const PICKUP_MAX = 300;

export type EventFormProps =
  | { mode: "create" }
  | { mode: "edit"; eventId: string; initial: EventInput };

function parseNumber(raw: string): number | null {
  const n = Number(raw.replace(",", ".").trim());
  return raw.trim() !== "" && Number.isFinite(n) ? n : null;
}

/** Create / edit form for an event. Date-time is entered as Asia/Tbilisi wall-clock time. */
export function EventForm(props: EventFormProps) {
  const router = useRouter();
  const initial = props.mode === "edit" ? props.initial : null;
  const [name, setName] = useState(initial?.name ?? "");
  const [budget, setBudget] = useState(initial ? String(initial.budgetGel) : "");
  const [capacity, setCapacity] = useState(initial ? String(initial.capacity) : "10");
  const [exchangeDate, setExchangeDate] = useState(initial?.exchangeDate ?? "");
  const [drawAt, setDrawAt] = useState(initial?.drawAtLocal ?? "");
  const [pickupNote, setPickupNote] = useState(initial?.pickupNote ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next: Errors = {};
    const budgetGel = parseNumber(budget);
    const cap = parseNumber(capacity);
    if (!name.trim()) next.name = errorMessage("validation");
    if (budgetGel === null || budgetGel <= 0) next.budgetGel = ka.eventForm.invalidNumber;
    if (cap === null || !Number.isInteger(cap) || cap < MIN_PARTICIPANTS || cap > MAX_CAPACITY) {
      next.capacity = ka.eventForm.invalidNumber;
    }
    if (!exchangeDate) next.exchangeDate = errorMessage("validation");
    if (!drawAt) next.drawAtLocal = errorMessage("validation");
    if (pickupNote.trim().length > PICKUP_MAX) next.pickupNote = errorMessage("validation");
    if (Object.keys(next).length > 0 || budgetGel === null || cap === null) {
      setErrors(next);
      return;
    }
    setErrors({});

    const input: EventInput = {
      name: name.trim(),
      budgetGel,
      capacity: cap,
      exchangeDate,
      drawAtLocal: drawAt,
      pickupNote: pickupNote.trim() || null,
    };

    startTransition(async () => {
      if (props.mode === "create") {
        const res = await createEventAction(input);
        if (res.ok) {
          router.push(`/events/${res.data.eventId}`);
          return;
        }
        setErrors(mapError(res.error, res.fieldErrors));
        return;
      }
      const res = await updateEventAction(props.eventId, input);
      if (res.ok) {
        router.push(`/events/${props.eventId}`);
        return;
      }
      setErrors(mapError(res.error, res.fieldErrors));
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Field id="ev-name" label={ka.eventForm.name} error={errors.name}>
        <Input
          id="ev-name"
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={ka.eventForm.namePlaceholder}
          maxLength={120}
          autoComplete="off"
          invalid={!!errors.name}
          required
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="ev-budget" label={ka.eventForm.budget} hint={ka.eventForm.budgetHint} error={errors.budgetGel}>
          <Input
            id="ev-budget"
            name="budgetGel"
            inputMode="decimal"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            placeholder="50"
            invalid={!!errors.budgetGel}
            required
          />
        </Field>
        <Field
          id="ev-capacity"
          label={ka.eventForm.capacity(MIN_PARTICIPANTS, MAX_CAPACITY)}
          hint={ka.eventForm.capacityHint}
          error={errors.capacity}
        >
          <Input
            id="ev-capacity"
            name="capacity"
            inputMode="numeric"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            invalid={!!errors.capacity}
            required
          />
        </Field>
      </div>

      <Field id="ev-draw" label={ka.eventForm.drawAt} hint={ka.eventForm.drawAtHint} error={errors.drawAtLocal}>
        <Input
          id="ev-draw"
          name="drawAtLocal"
          type="datetime-local"
          value={drawAt}
          onChange={(e) => setDrawAt(e.target.value)}
          invalid={!!errors.drawAtLocal}
          required
        />
      </Field>

      <Field id="ev-exchange" label={ka.eventForm.exchangeDate} hint={ka.eventForm.exchangeDateHint} error={errors.exchangeDate}>
        <Input
          id="ev-exchange"
          name="exchangeDate"
          type="date"
          value={exchangeDate}
          onChange={(e) => setExchangeDate(e.target.value)}
          invalid={!!errors.exchangeDate}
          required
        />
      </Field>

      <Field
        id="ev-pickup"
        label={ka.eventForm.pickupNote}
        optionalLabel={ka.common.optional}
        hint={ka.eventForm.pickupNoteHint}
        error={errors.pickupNote}
      >
        <Textarea
          id="ev-pickup"
          name="pickupNote"
          value={pickupNote}
          onChange={(e) => setPickupNote(e.target.value)}
          placeholder={ka.eventForm.pickupNotePlaceholder}
          maxLength={PICKUP_MAX}
          rows={3}
          invalid={!!errors.pickupNote}
        />
      </Field>

      <p className="text-meta text-muted">{ka.eventForm.timezoneNote}</p>

      {errors.form ? <FormError>{errors.form}</FormError> : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <ButtonLink
          href={props.mode === "edit" ? `/events/${props.eventId}` : "/events"}
          variant="secondary"
        >
          {ka.common.cancel}
        </ButtonLink>
        <Button type="submit" disabled={pending}>
          {pending ? ka.common.saving : props.mode === "create" ? ka.eventForm.create : ka.eventForm.saveChanges}
        </Button>
      </div>
    </form>
  );
}

function mapError(code: ErrorCode, fieldErrors?: Record<string, string>): Errors {
  const out: Errors = {};
  for (const key of FIELD_KEYS) {
    const text = georgianFieldError(fieldErrors?.[key]);
    if (text) out[key] = text;
  }
  if (code === "draw_time_in_past") out.drawAtLocal = errorMessage(code);
  else if (code === "exchange_before_draw") out.exchangeDate = errorMessage(code);
  else if (code === "capacity_below_members") out.capacity = errorMessage(code);
  else out.form = errorMessage(code);
  return out;
}
