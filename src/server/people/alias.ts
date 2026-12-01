import "server-only";
import { randomInt } from "node:crypto";
import { pool } from "@/server/db";
import { ALIAS_ADJECTIVES, AVATARS, type AvatarSlug } from "@/contracts";

// Generated public identities: "{adjective} {avatar noun}", unique across all profiles.
// While some of the 20 × 20 combinations are unused a new name is always one of them; only when every
// combination is taken does a " 2", " 3", ... suffix appear (lowest level first).

const SLUGS = new Set<string>(AVATARS.map((a) => a.slug));
const NOUN_BY_SLUG = new Map<string, string>(AVATARS.map((a) => [a.slug, a.noun]));
const MAX_ATTEMPTS = 8;

export interface AliasPick {
  alias: string;
  avatar: AvatarSlug;
}

interface Base {
  base: string;
  avatar: AvatarSlug;
}

export function isAvatarSlug(v: unknown): v is AvatarSlug {
  return typeof v === "string" && SLUGS.has(v);
}

export function nounOf(avatar: AvatarSlug): string {
  return NOUN_BY_SLUG.get(avatar)!;
}

/** The adjective an alias starts with, or null for a name that was not generated from the list. */
export function adjectiveOf(alias: string): string | null {
  for (const adjective of ALIAS_ADJECTIVES) {
    if (alias.startsWith(`${adjective} `)) return adjective;
  }
  return null;
}

export function randomAdjective(): string {
  return ALIAS_ADJECTIVES[randomInt(ALIAS_ADJECTIVES.length)];
}

function bases(adjectives: readonly string[], avatars: readonly AvatarSlug[]): Base[] {
  const out: Base[] = [];
  for (const adjective of adjectives) {
    for (const avatar of avatars) out.push({ base: `${adjective} ${nounOf(avatar)}`, avatar });
  }
  return out;
}

/** All adjective × icon combinations (800): used for a new profile. */
export function allBases(): Base[] {
  return bases(ALIAS_ADJECTIVES, AVATARS.map((a) => a.slug));
}

/** One adjective, one icon: used when someone switches icon (the adjective stays). */
export function basesForAvatar(adjective: string, avatar: AvatarSlug): Base[] {
  return bases([adjective], [avatar]);
}

/** Every other adjective with the same icon: used for "re-roll my name". */
export function basesForReroll(currentAdjective: string | null, avatar: AvatarSlug): Base[] {
  const others = ALIAS_ADJECTIVES.filter((a) => a !== currentAdjective);
  return bases(others, [avatar]);
}

/**
 * A name nobody holds right now: the lowest suffix level that still has a free name, chosen at random within it.
 * Level 1 is the bare base; level n > 1 appends " n". With k bases and N profiles, levels 1..floor(N/k)+2 hold
 * more than N candidates, so a free one always exists.
 */
async function pickFreeAlias(candidates: Base[]): Promise<AliasPick> {
  const { rows } = await pool.query<{ alias: string; avatar: AvatarSlug }>(
    `with b as (select * from unnest($1::text[], $2::text[]) as b(base, avatar)),
          l as (select generate_series(1, (select count(*)::int from profiles) / $3::int + 2) as n),
          c as (select case when l.n = 1 then b.base else b.base || ' ' || l.n end as alias, b.avatar, l.n
                  from b cross join l)
     select c.alias, c.avatar
       from c
      where not exists (select 1 from profiles p where p.alias = c.alias)
      order by c.n, random()
      limit 1`,
    [candidates.map((c) => c.base), candidates.map((c) => c.avatar), candidates.length],
  );
  return rows[0];
}

function isAliasConflict(err: unknown): boolean {
  const e = err as { code?: string; constraint?: string };
  return e?.code === "23505" && e.constraint === "profiles_alias_key";
}

/**
 * Picks a free name and hands it to `write` (an insert or update of profiles.alias). If another request took the
 * same name in the meantime the unique constraint rejects the write and a new name is picked. `write` must run
 * outside a transaction (a failed statement would abort it).
 */
export async function withFreeAlias<T>(candidates: Base[], write: (pick: AliasPick) => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const pick = await pickFreeAlias(candidates);
    try {
      return await write(pick);
    } catch (err) {
      if (!isAliasConflict(err)) throw err;
    }
  }
  throw new Error("could not allocate a unique alias");
}
