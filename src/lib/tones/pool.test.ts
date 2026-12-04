import { describe, expect, it } from "vitest";
import type { WordEntry } from "@/lib/dictionary/schema";
import { answerKey, buildTonePool, findContrast } from "./pool";

const AUDIO = [{ voice: "zh-CN-XiaoxiaoNeural", path: "a.mp3" }];

function word(id: string, numbered: string, tones: number[], opts: { audio?: boolean; order?: number } = {}): WordEntry {
  const chars = [...id];
  return {
    id,
    simplified: id,
    traditional: id,
    pinyin: numbered,
    pinyinNumbered: numbered,
    syllables: chars.map((hanzi, i) => ({ hanzi, pinyin: "", tone: tones[i] })),
    meaningsEs: [`sig-${id}`],
    hskLevel: 1,
    freqRank: 1,
    order: opts.order ?? 1,
    examples: [],
    audio: opts.audio === false ? [] : AUDIO,
    status: "auto_checked",
    flags: [],
  } as unknown as WordEntry;
}

const words = [
  word("好", "hao3", [3], { order: 3 }),
  word("水果", "shui3 guo3", [3, 3], { order: 2 }),
  word("妈", "ma1", [1], { order: 1 }),
  word("马", "ma3", [3], { order: 4 }),
  word("你", "ni3", [3], { audio: false }),
  word("谢谢", "xie4 xie5", [4, 5]),
  word("图书馆", "tu2 shu1 guan3", [2, 1, 3]),
];

describe("buildTonePool", () => {
  const pool = buildTonePool(words);

  it("excluye sin audio, con tono neutro y de 3+ sílabas", () => {
    expect(pool.map((i) => i.id).sort()).toEqual(["好", "妈", "水果", "马"].sort());
  });

  it("asigna el nivel por número de sílabas", () => {
    expect(pool.find((i) => i.id === "好")?.level).toBe(1);
    expect(pool.find((i) => i.id === "水果")?.level).toBe(2);
  });

  it("la respuesta es el tono hablado y guarda el escrito", () => {
    const item = pool.find((i) => i.id === "水果");
    expect(item?.answer).toEqual([2, 3]);
    expect(item?.written).toEqual([3, 3]);
    expect(item?.meaning).toBe("sig-水果");
  });

  it("ordena por order ascendente", () => {
    expect(pool.map((i) => i.order)).toEqual([1, 2, 3, 4]);
  });
});

describe("findContrast", () => {
  const pool = buildTonePool(words);
  const ma = pool.find((i) => i.id === "妈")!;

  it("encuentra la palabra con la misma sílaba y el tono elegido", () => {
    expect(findContrast(pool, ma, [3])?.id).toBe("马");
  });
  it("devuelve null si no existe", () => expect(findContrast(pool, ma, [2])).toBeNull());
  it("nunca devuelve el mismo item", () => expect(findContrast(pool, ma, [1])).toBeNull());
});

describe("answerKey", () => {
  it("une con +", () => expect(answerKey([2, 3])).toBe("2+3"));
  it("una sílaba", () => expect(answerKey([4])).toBe("4"));
});
