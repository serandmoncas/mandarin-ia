import type { Syllable } from "@/lib/dictionary/schema";
import type { Tone } from "@/lib/pinyin";

/**
 * Tones as they are spoken, from citation tones: 3+3 → 2+3, 不 before 4 → 2,
 * non-final 一 → 2 before 4 and → 4 before 1/2/3. The dictionary stores citation tones.
 */
export function spokenTones(syllables: Syllable[]): Tone[] {
  const citation = syllables.map((s) => s.tone as Tone);
  return citation.map((tone, i) => {
    const next = citation.at(i + 1);
    if (next === undefined) return tone;
    const hanzi = syllables[i].hanzi;
    if (hanzi === "一" && next !== 5) return next === 4 ? 2 : 4;
    if (hanzi === "不" && next === 4) return 2;
    if (tone === 3 && next === 3) return 2;
    return tone;
  });
}
