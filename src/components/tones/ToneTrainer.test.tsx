import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WordEntry } from "@/lib/dictionary/schema";
import { buildTonePool } from "@/lib/tones/pool";
import { STORAGE_KEY } from "@/lib/tones/progress";
import { ToneTrainer } from "./ToneTrainer";

function word(id: string, numbered: string, tone: number, order: number): WordEntry {
  return {
    id,
    simplified: id,
    traditional: id,
    pinyin: numbered,
    pinyinNumbered: numbered,
    syllables: [{ hanzi: id, pinyin: numbered, tone }],
    meaningsEs: [`sig-${id}`],
    hskLevel: 1,
    freqRank: 1,
    order,
    examples: [],
    audio: [{ voice: "zh-CN-XiaoxiaoNeural", path: `${id}.mp3` }],
    status: "auto_checked",
    flags: [],
  } as unknown as WordEntry;
}

// Three words, all tone 3, so the correct button is always "3".
const pool = buildTonePool([word("好", "hao3", 3, 1), word("我", "wo3", 3, 2), word("你", "ni3", 3, 3)]);

function stubAudio() {
  vi.stubGlobal(
    "Audio",
    class {
      currentTime = 0;
      addEventListener() {}
      play() {
        return Promise.resolve();
      }
    },
  );
}

function saved(): unknown[] {
  return JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]") as unknown[];
}

describe("ToneTrainer", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubEnv("NEXT_PUBLIC_AUDIO_BASE_URL", "https://cdn.example/audio");
    stubAudio();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("muestra el contador y 4 botones de tono", async () => {
    render(<ToneTrainer pool={pool} />);
    expect(await screen.findByText("1 / 3")).toBeInTheDocument();
    for (const t of ["1", "2", "3", "4"]) expect(screen.getByRole("button", { name: `Tono ${t}` })).toBeInTheDocument();
  });

  it("al acertar muestra Correcto y guarda un intento", async () => {
    render(<ToneTrainer pool={pool} />);
    fireEvent.click(await screen.findByRole("button", { name: "Tono 3" }));
    expect(screen.getByText("✓ Correcto")).toBeInTheDocument();
    expect(saved()).toHaveLength(1);
  });

  it("doble toque cuenta una sola respuesta", async () => {
    render(<ToneTrainer pool={pool} />);
    const btn = await screen.findByRole("button", { name: "Tono 3" });
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(saved()).toHaveLength(1);
  });

  it("al fallar muestra el tono correcto", async () => {
    render(<ToneTrainer pool={pool} />);
    fireEvent.click(await screen.findByRole("button", { name: "Tono 1" }));
    expect(screen.getByText("✗ Era 3")).toBeInTheDocument();
  });

  it("al terminar muestra el resumen y Otra tanda", async () => {
    render(<ToneTrainer pool={pool} />);
    for (let k = 0; k < 3; k++) {
      fireEvent.click(await screen.findByRole("button", { name: "Tono 3" }));
      fireEvent.click(screen.getByRole("button", { name: /Siguiente|Ver resultado/ }));
    }
    expect(await screen.findByText(/Acertaste 3 de 3/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Otra tanda" })).toBeInTheDocument();
  });

  it("banco vacío muestra el mensaje", () => {
    render(<ToneTrainer pool={[]} />);
    expect(screen.getByText("Todavía no hay palabras con audio para practicar")).toBeInTheDocument();
  });

  it("sin base URL avisa y deja responder", async () => {
    vi.stubEnv("NEXT_PUBLIC_AUDIO_BASE_URL", "");
    render(<ToneTrainer pool={pool} />);
    expect(await screen.findByText("No se pudo cargar el audio")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tono 3" })).toBeEnabled();
  });

  it("si localStorage falla, igual muestra la primera pregunta", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(<ToneTrainer pool={pool} />);
    expect(await screen.findByText("1 / 3")).toBeInTheDocument();
  });
});
