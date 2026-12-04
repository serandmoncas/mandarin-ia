import type { AudioRef, Syllable, WordEntry } from "@/lib/dictionary/schema";
import type { Tone } from "@/lib/pinyin";
import { spokenTones } from "./spoken";

export type ToneLevel = 1 | 2;

export type ToneItem = {
  id: string;
  hanzi: string;
  /** Citation syllables, for PinyinText. */
  syllables: Syllable[];
  meaning: string;
  audio: AudioRef[];
  /** Number of syllables. */
  level: ToneLevel;
  /** Spoken tones: the correct answer. */
  answer: Tone[];
  /** Citation (written) tones. */
  written: Tone[];
  /** Learning order (lower = learn first). */
  order: number;
  /** Toneless pinyin, e.g. "shui guo"; used to find contrasts. */
  base: string;
};

/** Words that can be used in the tone trainer: with audio, 1–2 syllables, no neutral tone. */
export function buildTonePool(words: WordEntry[]): ToneItem[] {
  return words
    .filter((w) => w.audio.length > 0)
    .filter((w) => w.syllables.length === 1 || w.syllables.length === 2)
    .filter((w) => w.syllables.every((s) => s.tone !== 5))
    .map((w) => ({
      id: w.id,
      hanzi: w.simplified,
      syllables: w.syllables,
      meaning: w.meaningsEs[0],
      audio: w.audio,
      level: w.syllables.length as ToneLevel,
      answer: spokenTones(w.syllables),
      written: w.syllables.map((s) => s.tone as Tone),
      order: w.order,
      base: w.pinyinNumbered.replace(/\d/g, "").trim().toLowerCase(),
    }))
    .sort((a, b) => a.order - b.order);
}

/** "1".."4" for one syllable, "3+3"-style for two. */
export function answerKey(tones: Tone[]): string {
  return tones.join("+");
}

/** Another item with the same toneless syllable(s) whose spoken tones equal `tones`, or null. */
export function findContrast(pool: ToneItem[], item: ToneItem, tones: Tone[]): ToneItem | null {
  const key = answerKey(tones);
  return pool.find((o) => o.id !== item.id && o.base === item.base && answerKey(o.answer) === key) ?? null;
}
