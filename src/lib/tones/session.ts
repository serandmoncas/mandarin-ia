import type { ToneItem, ToneLevel } from "./pool";
import type { ToneStats } from "./progress";

const CANDIDATES_PER_LEVEL = 300;
const LEVEL1_SHARE_IN_LEVEL2 = 0.25;
const UNKNOWN_ERROR_RATE = 0.5;

function errorRate(stats: ToneStats, tone: number): number {
  if (tone < 1 || tone > 4) return UNKNOWN_ERROR_RATE;
  const s = stats.byTone[tone as 1 | 2 | 3 | 4];
  return s.total === 0 ? UNKNOWN_ERROR_RATE : 1 - s.right / s.total;
}

/** Items whose tones you miss more weigh more: 1 + 2 × error rate of their weakest tone. */
function weight(item: ToneItem, stats: ToneStats): number {
  return 1 + 2 * Math.max(...item.answer.map((t) => errorRate(stats, t)));
}

/** Weighted draw of `count` distinct items. */
function draw(items: ToneItem[], count: number, stats: ToneStats, rng: () => number): ToneItem[] {
  const left = items.map((item) => ({ item, w: weight(item, stats) }));
  const picked: ToneItem[] = [];
  while (picked.length < count && left.length > 0) {
    const total = left.reduce((sum, c) => sum + c.w, 0);
    let r = rng() * total;
    let idx = left.findIndex((c) => (r -= c.w) < 0);
    if (idx === -1) idx = left.length - 1;
    picked.push(left[idx].item);
    left.splice(idx, 1);
  }
  return picked;
}

function candidates(pool: ToneItem[], level: ToneLevel): ToneItem[] {
  return pool
    .filter((i) => i.level === level)
    .sort((a, b) => a.order - b.order)
    .slice(0, CANDIDATES_PER_LEVEL);
}

function shuffle<T>(xs: T[], rng: () => number): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The questions for one session: frequent words first, weighted toward your weak tones. */
export function buildSession(pool: ToneItem[], stats: ToneStats, rng: () => number, size = 20): ToneItem[] {
  if (stats.level === 1) return draw(candidates(pool, 1), size, stats, rng);
  const fromLevel1 = Math.round(size * LEVEL1_SHARE_IN_LEVEL2);
  const easy = draw(candidates(pool, 1), fromLevel1, stats, rng);
  const hard = draw(candidates(pool, 2), size - easy.length, stats, rng);
  return shuffle([...easy, ...hard], rng);
}
