import { describe, expect, it } from "vitest";
import type { Syllable } from "@/lib/dictionary/schema";
import { spokenTones } from "./spoken";

function syl(pairs: [string, number][]): Syllable[] {
  return pairs.map(([hanzi, tone]) => ({ hanzi, pinyin: "", tone }));
}

describe("spokenTones", () => {
  it("3+3 se dice 2+3", () => expect(spokenTones(syl([["水", 3], ["果", 3]]))).toEqual([2, 3]));
  it("不 antes de 4 se dice 2", () => expect(spokenTones(syl([["不", 4], ["是", 4]]))).toEqual([2, 4]));
  it("不 antes de 1 no cambia", () => expect(spokenTones(syl([["不", 4], ["吃", 1]]))).toEqual([4, 1]));
  it("一 antes de 3 se dice 4", () => expect(spokenTones(syl([["一", 1], ["起", 3]]))).toEqual([4, 3]));
  it("一 antes de 4 se dice 2", () => expect(spokenTones(syl([["一", 1], ["个", 4]]))).toEqual([2, 4]));
  it("一 final no cambia", () => expect(spokenTones(syl([["第", 4], ["一", 1]]))).toEqual([4, 1]));
  it("一 antes de tono neutro no cambia", () => expect(spokenTones(syl([["一", 1], ["下", 5]]))).toEqual([1, 5]));
  it("una sílaba no cambia", () => expect(spokenTones(syl([["好", 3]]))).toEqual([3]));
});
