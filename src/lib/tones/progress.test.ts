import { describe, expect, it } from "vitest";
import { computeStats, loadAttempts, saveAttempts, STORAGE_KEY, type Attempt } from "./progress";

function att(answer: string, given: string, level: 1 | 2 = 1): Attempt {
  return { id: "好", level, voice: "v", answer, given, at: "2026-12-04T00:00:00Z" };
}

function mem(initial?: string) {
  const data: Record<string, string> = initial === undefined ? {} : { [STORAGE_KEY]: initial };
  return {
    data,
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
  };
}

describe("loadAttempts", () => {
  it("vacío sin storage", () => expect(loadAttempts(null)).toEqual([]));
  it("vacío sin clave", () => expect(loadAttempts(mem())).toEqual([]));
  it("vacío con JSON inválido", () => expect(loadAttempts(mem("{nope"))).toEqual([]));
  it("vacío si no es un array", () => expect(loadAttempts(mem('{"a":1}'))).toEqual([]));
  it("vacío si getItem lanza", () =>
    expect(
      loadAttempts({
        getItem: () => {
          throw new Error("blocked");
        },
      }),
    ).toEqual([]));
  it("descarta elementos incompletos", () => {
    const good = att("3", "3");
    expect(loadAttempts(mem(JSON.stringify([good, { id: "x" }, 5])))).toEqual([good]);
  });
});

describe("saveAttempts", () => {
  it("no lanza si setItem lanza", () =>
    expect(() =>
      saveAttempts(
        {
          setItem: () => {
            throw new Error("quota");
          },
        },
        [att("1", "1")],
      ),
    ).not.toThrow());
  it("no lanza sin storage", () => expect(() => saveAttempts(null, [])).not.toThrow());
  it("guarda como máximo las últimas 2000", () => {
    const s = mem();
    const many = Array.from({ length: 2005 }, (_, i) => ({ ...att("1", "1"), id: String(i) }));
    saveAttempts(s, many);
    const saved = JSON.parse(s.data[STORAGE_KEY]) as Attempt[];
    expect(saved).toHaveLength(2000);
    expect(saved[0].id).toBe("5");
  });
});

describe("computeStats", () => {
  const rights = (n: number) => Array.from({ length: n }, () => att("3", "3"));
  const wrongs = (n: number) => Array.from({ length: n }, () => att("3", "2"));

  it("39 aciertos no bastan para nivel 2", () => expect(computeStats(rights(39)).level).toBe(1));
  it("32 de 40 desbloquea nivel 2", () => expect(computeStats([...wrongs(8), ...rights(32)]).level).toBe(2));
  it("31 de 40 no desbloquea", () => expect(computeStats([...wrongs(9), ...rights(31)]).level).toBe(1));
  it("solo cuentan las últimas 40 de nivel 1", () =>
    expect(computeStats([...rights(40), ...wrongs(9), ...rights(31)]).level).toBe(1));
  it("intentos de nivel 2 no cuentan para desbloquear", () =>
    expect(computeStats([...wrongs(9), ...rights(31), ...Array.from({ length: 10 }, () => att("2+3", "2+3", 2))]).level).toBe(1));

  it("byTone compara sílaba por sílaba", () => {
    const s = computeStats([att("2+3", "3+3", 2)]);
    expect(s.byTone[2]).toEqual({ right: 0, total: 1 });
    expect(s.byTone[3]).toEqual({ right: 1, total: 1 });
    expect(s.byTone[1]).toEqual({ right: 0, total: 0 });
  });

  it("confusions de nivel 1 ordenadas por frecuencia", () => {
    const s = computeStats([att("2", "3"), att("4", "1"), att("2", "3"), att("1", "1")]);
    expect(s.confusions).toEqual([
      { answer: "2", given: "3", count: 2 },
      { answer: "4", given: "1", count: 1 },
    ]);
  });
});
