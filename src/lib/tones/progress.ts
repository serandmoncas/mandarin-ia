import type { ToneLevel } from "./pool";

export const STORAGE_KEY = "mandarin-ia:tonos:v1";
const MAX_SAVED = 2000;
const UNLOCK_WINDOW = 40;
const UNLOCK_RATE = 0.8;

/** One answered question. `answer` and `given` are answerKey strings ("3", "2+3"). */
export type Attempt = { id: string; level: ToneLevel; voice: string; answer: string; given: string; at: string };

type BasicTone = 1 | 2 | 3 | 4;

export type ToneStats = {
  /** Highest unlocked level. */
  level: ToneLevel;
  /** Per-syllable accuracy over all attempts. */
  byTone: Record<BasicTone, { right: number; total: number }>;
  /** Level-1 mistakes, most frequent first. */
  confusions: { answer: string; given: string; count: number }[];
};

function isAttempt(x: unknown): x is Attempt {
  if (typeof x !== "object" || x === null) return false;
  const a = x as Record<string, unknown>;
  return (
    typeof a.id === "string" &&
    (a.level === 1 || a.level === 2) &&
    typeof a.voice === "string" &&
    typeof a.answer === "string" &&
    typeof a.given === "string" &&
    typeof a.at === "string"
  );
}

/** Reads saved attempts; any problem (no storage, blocked, corrupt) yields an empty list. */
export function loadAttempts(storage: Pick<Storage, "getItem"> | null): Attempt[] {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isAttempt) : [];
  } catch {
    return [];
  }
}

/** Saves the most recent attempts; failures (quota, private mode) are ignored. */
export function saveAttempts(storage: Pick<Storage, "setItem"> | null, attempts: Attempt[]): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(attempts.slice(-MAX_SAVED)));
  } catch {
    // Progress is a convenience; never break the exercise over it.
  }
}

export function computeStats(attempts: Attempt[]): ToneStats {
  const byTone: ToneStats["byTone"] = {
    1: { right: 0, total: 0 },
    2: { right: 0, total: 0 },
    3: { right: 0, total: 0 },
    4: { right: 0, total: 0 },
  };
  const confusionCounts = new Map<string, { answer: string; given: string; count: number }>();

  for (const a of attempts) {
    const expected = a.answer.split("+");
    const given = a.given.split("+");
    expected.forEach((t, i) => {
      const tone = Number(t);
      if (tone < 1 || tone > 4) return;
      const slot = byTone[tone as BasicTone];
      slot.total += 1;
      if (given.at(i) === t) slot.right += 1;
    });
    if (a.level === 1 && a.answer !== a.given) {
      const key = `${a.answer}>${a.given}`;
      const entry = confusionCounts.get(key) ?? { answer: a.answer, given: a.given, count: 0 };
      entry.count += 1;
      confusionCounts.set(key, entry);
    }
  }

  const recent = attempts.filter((a) => a.level === 1).slice(-UNLOCK_WINDOW);
  const recentRight = recent.filter((a) => a.answer === a.given).length;
  const level: ToneLevel =
    recent.length >= UNLOCK_WINDOW && recentRight / UNLOCK_WINDOW >= UNLOCK_RATE ? 2 : 1;

  const confusions = [...confusionCounts.values()].sort((x, y) => y.count - x.count);
  return { level, byTone, confusions };
}
