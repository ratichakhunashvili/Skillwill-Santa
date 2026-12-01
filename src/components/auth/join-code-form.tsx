"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { JOIN_CODE_ALPHABET, JOIN_CODE_LENGTH } from "@/contracts";
import { errorClass, inputClass, labelClass, primaryButton } from "./styles";

/** Accepts a bare code ("abc 234"), or a pasted invite link, and returns the 6-character code or null. */
export function extractJoinCode(raw: string): string | null {
  const fromLink = raw.match(/\/j\/([^/?#\s]+)/i);
  const compact = (fromLink ? fromLink[1] : raw).replace(/[\s-]+/g, "").toUpperCase();
  if (compact.length !== JOIN_CODE_LENGTH) return null;
  for (const ch of compact) if (!JOIN_CODE_ALPHABET.includes(ch)) return null;
  return compact;
}

export function JoinCodeForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const code = extractJoinCode(value);
    if (!code) {
      setError("კოდი უნდა შედგებოდეს 6 სიმბოლოსგან (ასოები და ციფრები).");
      return;
    }
    setError(null);
    router.push(`/j/${code}`);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div>
        <label htmlFor="code" className={labelClass}>
          ღონისძიების კოდი
        </label>
        <input
          id="code"
          name="code"
          value={value}
          onChange={(e) => setValue(e.target.value.toUpperCase())}
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
          placeholder="მაგ.: K7M2QX"
          className={`${inputClass} text-center font-mono text-xl uppercase tracking-[0.3em]`}
        />
      </div>
      {error ? (
        <p role="alert" className={errorClass}>
          {error}
        </p>
      ) : null}
      <button type="submit" className={primaryButton}>
        გაგრძელება
      </button>
    </form>
  );
}
