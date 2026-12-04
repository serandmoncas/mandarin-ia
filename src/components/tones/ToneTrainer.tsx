"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PinyinText } from "@/components/PinyinText";
import { audioUrl } from "@/lib/audio";
import type { AudioRef } from "@/lib/dictionary/schema";
import { toneColor, type Tone } from "@/lib/pinyin";
import { answerKey, findContrast, type ToneItem } from "@/lib/tones/pool";
import { computeStats, loadAttempts, saveAttempts, type Attempt } from "@/lib/tones/progress";
import { buildSession } from "@/lib/tones/session";

const TONE_MARKS: Record<1 | 2 | 3 | 4, string> = { 1: "ˉ", 2: "ˊ", 3: "ˇ", 4: "ˋ" };
const BASIC: (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];

type Result = { item: ToneItem; given: string };

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function pinyinOf(item: ToneItem): string {
  return item.syllables.map((s) => s.pinyin).join(" ");
}

export function ToneTrainer({ pool }: { pool: ToneItem[] }) {
  const [session, setSession] = useState<ToneItem[] | null>(null);
  const [index, setIndex] = useState(0);
  const [voice, setVoice] = useState<AudioRef | null>(null);
  const [given, setGiven] = useState<string | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [audioFailed, setAudioFailed] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const startLevel = useRef<1 | 2>(1);
  const answered = useRef(false);
  const playerRef = useRef<HTMLAudioElement | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const play = useCallback((audio: AudioRef | null) => {
    const base = process.env.NEXT_PUBLIC_AUDIO_BASE_URL;
    playerRef.current?.pause();
    if (!audio || !base) {
      playerRef.current = null;
      setAudioFailed(true);
      return;
    }
    const player = new Audio(audioUrl(base, audio.path));
    playerRef.current = player;
    // Events from a player that is no longer current must not touch the new question.
    const fail = () => {
      if (playerRef.current === player) setAudioFailed(true);
    };
    player.addEventListener("error", fail);
    player
      .play()
      .then(() => {
        if (playerRef.current === player) setAutoplayBlocked(false);
      })
      .catch((err: unknown) => {
        if (playerRef.current !== player) return;
        // Browsers block autoplay without a tap; that is not a broken clip.
        if (err instanceof DOMException && err.name === "NotAllowedError") setAutoplayBlocked(true);
        else setAudioFailed(true);
      });
  }, []);

  const ask = useCallback(
    (item: ToneItem) => {
      const v = item.audio[Math.floor(Math.random() * item.audio.length)] ?? null;
      answered.current = false;
      setGiven(null);
      setAudioFailed(false);
      setVoice(v);
      play(v);
    },
    [play],
  );

  const start = useCallback(() => {
    const stats = computeStats(loadAttempts(safeStorage()));
    startLevel.current = stats.level;
    const next = buildSession(pool, stats, Math.random);
    setSession(next);
    setIndex(0);
    setResults([]);
    setUnlocked(false);
    if (next.length > 0) ask(next[0]);
  }, [pool, ask]);

  // The session is random and reads localStorage, so it is built on the client only.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- client-only initialization
    start();
  }, [start]);

  if (pool.length === 0) {
    return <p className="text-subtle">Todavía no hay palabras con audio para practicar</p>;
  }
  if (!session) return <p className="text-subtle">Preparando…</p>;

  const done = index >= session.length;
  if (done) {
    const right = results.filter((r) => r.given === answerKey(r.item.answer)).length;
    const sessionStats = computeStats(
      results.map((r) => ({ id: r.item.id, level: r.item.level, voice: "", answer: answerKey(r.item.answer), given: r.given, at: "" })),
    );
    return (
      <div className="flex flex-col gap-4">
        <p className="text-2xl font-bold">
          Acertaste {right} de {results.length}
        </p>
        <ul className="flex flex-col gap-1">
          {BASIC.filter((t) => sessionStats.byTone[t].total > 0).map((t) => (
            <li key={t} style={{ color: toneColor(t) }}>
              Tono {t}: {sessionStats.byTone[t].right} de {sessionStats.byTone[t].total}
            </li>
          ))}
        </ul>
        {unlocked && <p className="font-semibold">Desbloqueaste palabras de dos sílabas</p>}
        <button type="button" onClick={start} className="min-h-12 rounded-2xl bg-accent px-4 font-semibold text-white">
          Otra tanda
        </button>
      </div>
    );
  }

  const item = session[index];
  const correctKey = answerKey(item.answer);
  const isLast = index === session.length - 1;

  function answer(key: string) {
    if (answered.current) return;
    answered.current = true;
    setGiven(key);
    const storage = safeStorage();
    const attempt: Attempt = {
      id: item.id,
      level: item.level,
      voice: voice?.voice ?? "",
      answer: correctKey,
      given: key,
      at: new Date().toISOString(),
    };
    const all = [...loadAttempts(storage), attempt];
    saveAttempts(storage, all);
    if (startLevel.current === 1 && computeStats(all).level === 2) setUnlocked(true);
    setResults((r) => [...r, { item, given: key }]);
    play(voice);
  }

  function next() {
    const n = index + 1;
    setIndex(n);
    if (n < session!.length) ask(session![n]);
  }

  const contrast =
    given !== null && given !== correctKey
      ? findContrast(pool, item, given.split("+").map((t) => Number(t) as Tone))
      : null;

  const buttonClass =
    "min-h-14 rounded-2xl border-2 bg-surface text-lg font-semibold disabled:opacity-60 active:scale-95";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Tonos</h1>
        <span className="text-subtle">
          {index + 1} / {session.length}
        </span>
      </div>

      <button
        type="button"
        onClick={() => play(voice)}
        aria-label="Oír otra vez"
        className="mx-auto min-h-16 rounded-full border border-line bg-surface px-8 text-lg"
      >
        🔊 Otra vez
      </button>
      {autoplayBlocked && !audioFailed && <p className="text-center text-subtle">Toca 🔊 para oír</p>}
      {audioFailed && <p className="text-center text-subtle">No se pudo cargar el audio</p>}

      {item.level === 1 ? (
        <div className="grid grid-cols-2 gap-3">
          {BASIC.map((t) => (
            <button
              key={t}
              type="button"
              aria-label={`Tono ${t}`}
              disabled={given !== null}
              onClick={() => answer(String(t))}
              className={buttonClass}
              style={{ borderColor: toneColor(t), color: toneColor(t) }}
            >
              {t} {TONE_MARKS[t]}
            </button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-2">
          {BASIC.flatMap((a) =>
            BASIC.map((b) => (
              <button
                key={`${a}+${b}`}
                type="button"
                aria-label={`Tonos ${a}+${b}`}
                disabled={given !== null}
                onClick={() => answer(`${a}+${b}`)}
                className={`${buttonClass} text-base`}
                style={{ borderColor: toneColor(a) }}
              >
                <span style={{ color: toneColor(a) }}>{a}</span>+<span style={{ color: toneColor(b) }}>{b}</span>
              </button>
            )),
          )}
        </div>
      )}

      {given !== null && (
        <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
          <p className="text-lg font-semibold">{given === correctKey ? "✓ Correcto" : `✗ Era ${correctKey}`}</p>
          <p lang="zh-CN" className="font-hanzi text-3xl">
            {item.hanzi}
          </p>
          <PinyinText syllables={item.syllables} />
          <p className="text-subtle">{item.meaning}</p>
          {answerKey(item.written) !== correctKey && (
            <p className="text-sm">
              Se escribe {answerKey(item.written)}, se dice {correctKey}
            </p>
          )}
          {contrast && (
            <button
              type="button"
              onClick={() => play(contrast.audio[0] ?? null)}
              className="self-start rounded-full border border-line px-4 py-2 text-sm"
            >
              Oír lo que elegiste ({contrast.hanzi} {pinyinOf(contrast)})
            </button>
          )}
          <button type="button" onClick={next} className="mt-2 min-h-12 rounded-2xl bg-accent px-4 font-semibold text-white">
            {isLast ? "Ver resultado" : "Siguiente"}
          </button>
        </div>
      )}
    </div>
  );
}
