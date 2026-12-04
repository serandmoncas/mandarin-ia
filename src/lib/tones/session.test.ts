import { describe, expect, it } from "vitest";
import type { Tone } from "@/lib/pinyin";
import type { ToneItem } from "./pool";
import { computeStats, type ToneStats } from "./progress";
import { buildSession } from "./session";

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function item(n: number, level: 1 | 2, tones: Tone[]): ToneItem {
  return {
    id: `w${level}-${n}`,
    hanzi: "字",
    syllables: [],
    meaning: "",
    audio: [{ voice: "v", path: "p.mp3" }],
    level,
    answer: tones,
    written: tones,
    order: n,
    base: `b${n}`,
  };
}

const toneOf = (n: number) => ((n % 4) + 1) as Tone;
const level1 = (count: number) => Array.from({ length: count }, (_, n) => item(n, 1, [toneOf(n)]));
const level2 = (count: number) => Array.from({ length: count }, (_, n) => item(n, 2, [toneOf(n), toneOf(n + 1)]));

const fresh = computeStats([]);
const unlocked: ToneStats = { ...fresh, level: 2 };

describe("buildSession", () => {
  it("nivel 1: 20 preguntas de una sílaba sin repetir", () => {
    const s = buildSession([...level1(100), ...level2(100)], fresh, mulberry32(1));
    expect(s).toHaveLength(20);
    expect(s.every((i) => i.level === 1)).toBe(true);
    expect(new Set(s.map((i) => i.id)).size).toBe(20);
  });

  it("nivel 2: 5 de una sílaba y 15 de dos", () => {
    const s = buildSession([...level1(100), ...level2(100)], unlocked, mulberry32(2));
    expect(s.filter((i) => i.level === 1)).toHaveLength(5);
    expect(s.filter((i) => i.level === 2)).toHaveLength(15);
  });

  it("banco chico: sesión más corta", () => expect(buildSession(level1(7), fresh, mulberry32(3))).toHaveLength(7));
  it("banco vacío: sesión vacía", () => expect(buildSession([], fresh, mulberry32(4))).toEqual([]));

  it("pregunta más los tonos que más fallas", () => {
    const weak: ToneStats = {
      ...fresh,
      byTone: { 1: { right: 10, total: 10 }, 2: { right: 1, total: 10 }, 3: { right: 10, total: 10 }, 4: { right: 10, total: 10 } },
    };
    const rng = mulberry32(5);
    let tone1 = 0;
    let tone2 = 0;
    for (let k = 0; k < 200; k++) {
      for (const i of buildSession(level1(100), weak, rng)) {
        if (i.answer[0] === 1) tone1 += 1;
        if (i.answer[0] === 2) tone2 += 1;
      }
    }
    expect(tone2).toBeGreaterThan(tone1);
  });

  it("solo usa las 300 primeras por order", () => {
    const s = buildSession(level1(400), fresh, mulberry32(6));
    expect(s.every((i) => i.order < 300)).toBe(true);
  });
});
