# Bloque de tonos — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Una página `/tonos` donde oyes una palabra real, eliges su tono y recibes feedback inmediato, con progreso guardado en el navegador.

**Architecture:** Lógica pura en `src/lib/tones/` (tonos hablados, banco de palabras, progreso, armado de sesión), probada con vitest sin DOM. La página servidor arma el banco desde el diccionario y se lo pasa a un componente cliente `ToneTrainer`, que reproduce el audio y guarda cada respuesta en `localStorage`.

**Tech Stack:** Next.js 16 (App Router, ver `node_modules/next/dist/docs/` antes de tocar la página), React 19, TypeScript, Tailwind 4, vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-04-bloque-tonos-design.md`

## Global Constraints

- Interfaz en español; ruta `/tonos`; identificadores y comentarios en inglés; commits en español (Conventional Commits).
- Solo palabras visibles (`getDictionary()` ya filtra) **con audio** (`audio.length > 0`).
- Colores de tono: 1 `#e53935`, 2 `#fb8c00`, 3 `#43a047`, 4 `#1e88e5` (usar `toneColor` de `src/lib/pinyin.ts`).
- Sesión de **20** preguntas. Nivel 2 se desbloquea con **≥ 80 %** de acierto en las **últimas 40** respuestas de nivel 1. Sesiones de nivel 2 llevan **25 %** de preguntas de nivel 1.
- La respuesta correcta es el tono **hablado**. Corrección al spec: el diccionario guarda los tonos de cita también para 一 y 不 (一起 = [1,3], 不是 = [4,4]); el sandhi se calcula en la app (Tarea 1).
- Se excluyen palabras con algún tono neutro (5) y palabras de más de 2 sílabas.
- Sin puntos, rachas ni premios. Sin servicios nuevos.
- Clave de almacenamiento: `mandarin-ia:tonos:v1`.

## Review Focus

1. Sin `NEXT_PUBLIC_AUDIO_BASE_URL` o con el audio caído: la pregunta debe seguir siendo respondible y mostrar «No se pudo cargar el audio», no quedarse en blanco (Tarea 5).
2. `localStorage` corrupto, vacío o bloqueado (modo privado): la página arranca con progreso vacío, sin error (Tarea 3).
3. Banco vacío (fixture o diccionario sin audio): la página dice «Todavía no hay palabras con audio para practicar» (Tarea 5).
4. Menos de 20 palabras elegibles: la sesión es tan larga como el banco, sin repetir palabras (Tarea 4).
5. Doble toque rápido en un botón de respuesta: cuenta una sola respuesta (Tarea 5).

---

### Task 1: Tonos hablados (sandhi)

**Files:**
- Create: `src/lib/tones/spoken.ts`
- Test: `src/lib/tones/spoken.test.ts`

**Interfaces:**
- Consumes: `Syllable` de `src/lib/dictionary/schema.ts`, `Tone` de `src/lib/pinyin.ts`.
- Produces: `spokenTones(syllables: Syllable[]): Tone[]`

Reglas (en orden, sobre los tonos de cita):
- 3 seguido de 3 → el primero pasa a 2.
- 不 (`hanzi === "不"`) seguido de tono 4 → 2.
- 一 (`hanzi === "一"`) no final: seguido de 4 → 2; seguido de 1, 2 o 3 → 4. Final o seguido de 5: queda 1.

- [ ] **Step 1: Write the failing tests**

```ts
it("3+3 se dice 2+3", () => expect(spokenTones(syl([["水",3],["果",3]]))).toEqual([2,3]));
it("不 antes de 4 se dice 2", () => expect(spokenTones(syl([["不",4],["是",4]]))).toEqual([2,4]));
it("不 antes de 1 no cambia", () => expect(spokenTones(syl([["不",4],["吃",1]]))).toEqual([4,1]));
it("一 antes de 3 se dice 4", () => expect(spokenTones(syl([["一",1],["起",3]]))).toEqual([4,3]));
it("一 antes de 4 se dice 2", () => expect(spokenTones(syl([["一",1],["个",4]]))).toEqual([2,4]));
it("一 final no cambia", () => expect(spokenTones(syl([["第",4],["一",1]]))).toEqual([4,1]));
it("una sílaba no cambia", () => expect(spokenTones(syl([["好",3]]))).toEqual([3]));
```
(`syl` es un helper local del test que arma `Syllable[]` con `pinyin: ""`.)

- [ ] **Step 2:** `npx vitest run src/lib/tones/spoken.test.ts` → FAIL (módulo no existe).
- [ ] **Step 3:** Implementar `spokenTones` en `src/lib/tones/spoken.ts`.
- [ ] **Step 4:** Mismo comando → PASS.
- [ ] **Step 5: Commit** — `feat(tonos): calcular el tono hablado (3+3, 一 y 不)`

### Task 2: Banco de palabras

**Files:**
- Create: `src/lib/tones/pool.ts`
- Test: `src/lib/tones/pool.test.ts`

**Interfaces:**
- Consumes: `WordEntry`, `AudioRef` (schema), `spokenTones` (Tarea 1).
- Produces:

```ts
export type ToneLevel = 1 | 2;
export type ToneItem = {
  id: string;            // word id
  hanzi: string;         // simplified
  syllables: Syllable[]; // citation syllables, for PinyinText
  meaning: string;       // meaningsEs[0]
  audio: AudioRef[];     // 1..3 voices
  level: ToneLevel;      // = number of syllables
  answer: Tone[];        // spoken tones (Task 1)
  written: Tone[];       // citation tones
  order: number;         // WordEntry.order (lower = learn first)
};
export function buildTonePool(words: WordEntry[]): ToneItem[];
/** A different item with the same toneless syllable(s) whose answer equals `tones`, or null. */
export function findContrast(pool: ToneItem[], item: ToneItem, tones: Tone[]): ToneItem | null;
/** "1".."4" for level 1; "3+3"-style keys for level 2. */
export function answerKey(tones: Tone[]): string;
```

- [ ] **Step 1: Write the failing tests** (palabras armadas en el test con un helper `word(id, tones, {audio})`):
  - excluye palabras sin audio, con algún tono 5 y de 3+ sílabas;
  - `level` 1 para 好, 2 para 水果;
  - 水果 tiene `answer [2,3]` y `written [3,3]`;
  - el resultado va ordenado por `order` ascendente;
  - `findContrast`: con 妈 (ma1) y 马 (ma3) en el banco, `findContrast(pool, 妈, [3])` devuelve 马; con [2] devuelve `null`; nunca devuelve el mismo item;
  - `answerKey([2,3]) === "2+3"`, `answerKey([4]) === "4"`.
- [ ] **Step 2:** `npx vitest run src/lib/tones/pool.test.ts` → FAIL.
- [ ] **Step 3:** Implementar. La sílaba sin tono sale de `pinyinNumbered` quitando dígitos (`"ma1" → "ma"`, `"shui3 guo3" → "shui guo"`).
- [ ] **Step 4:** → PASS.
- [ ] **Step 5: Commit** — `feat(tonos): banco de palabras con audio para practicar tonos`

### Task 3: Progreso en el navegador

**Files:**
- Create: `src/lib/tones/progress.ts`
- Test: `src/lib/tones/progress.test.ts`

**Interfaces:**
- Consumes: `Tone`, `ToneLevel`, `answerKey` (Tarea 2).
- Produces:

```ts
export const STORAGE_KEY = "mandarin-ia:tonos:v1";
export type Attempt = { id: string; level: ToneLevel; voice: string; answer: string; given: string; at: string }; // answer/given = answerKey
export type ToneStats = {
  level: ToneLevel;                       // unlocked level
  byTone: Record<1 | 2 | 3 | 4, { right: number; total: number }>; // per syllable, all attempts
  confusions: { answer: string; given: string; count: number }[];  // level-1 mistakes, most frequent first
};
export function loadAttempts(storage: Pick<Storage, "getItem"> | null): Attempt[];
export function saveAttempts(storage: Pick<Storage, "setItem"> | null, attempts: Attempt[]): void;
export function computeStats(attempts: Attempt[]): ToneStats;
```

- [ ] **Step 1: Write the failing tests:**
  - `loadAttempts` devuelve `[]` con `null`, con JSON inválido, con un no-array y si `getItem` lanza; descarta elementos sin las 6 claves;
  - `saveAttempts` no lanza si `setItem` lanza (cuota llena) ni con `null`; guarda como máximo las últimas **2000** respuestas;
  - `computeStats`: 39 aciertos de nivel 1 → `level 1`; 32 de 40 últimas → `level 2`; 31 de 40 → `level 1`; respuestas viejas fuera de las últimas 40 no cuentan;
  - `byTone`: un intento de nivel 2 `answer "2+3"`, `given "3+3"` suma `total` a tonos 2 y 3, y `right` solo al 3 (se compara sílaba por sílaba);
  - `confusions` ordenadas por `count` descendente.
- [ ] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS.
- [ ] **Step 5: Commit** — `feat(tonos): progreso de tonos guardado en el navegador`

### Task 4: Armar la sesión

**Files:**
- Create: `src/lib/tones/session.ts`
- Test: `src/lib/tones/session.test.ts`

**Interfaces:**
- Consumes: `ToneItem`, `ToneStats`.
- Produces: `buildSession(pool: ToneItem[], stats: ToneStats, rng: () => number, size = 20): ToneItem[]`

Reglas:
- Nivel 1 desbloqueado: solo items de nivel 1. Nivel 2: `round(size * 0.25)` de nivel 1 y el resto de nivel 2.
- Sin repetir items dentro de la sesión; si no alcanzan, la sesión es más corta.
- Peso de cada item = `1 + 2 * tasa de error de su tono más fallado` (de `stats.byTone`; tono sin datos = 0,5) multiplicado por un factor de frecuencia que favorece `order` bajo: candidatos limitados a los **300** primeros por `order` de cada nivel. Sorteo ponderado sin reemplazo con `rng`.

- [ ] **Step 1: Write the failing tests** (rng determinista con semilla, p. ej. mulberry32 local al test):
  - nivel 1: 20 items, todos `level 1`, ids únicos;
  - nivel 2: 5 de nivel 1 y 15 de nivel 2;
  - banco de 7 items → sesión de 7;
  - banco vacío → `[]`;
  - con `byTone[2]` en 10 % de acierto y el resto en 100 %, sobre 200 sesiones, los items de tono 2 salen en promedio más que los de tono 1;
  - nunca incluye items fuera de los 300 primeros por `order` cuando hay más de 300.
- [ ] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS.
- [ ] **Step 5: Commit** — `feat(tonos): armado de sesiones de 20 preguntas`

### Task 5: Página `/tonos` y entrenador

**Files:**
- Create: `src/lib/audio.ts` (mover `audioUrl` desde `AudioButton.tsx` y exportarla; `AudioButton` la importa)
- Create: `src/components/tones/ToneTrainer.tsx` (`"use client"`)
- Create: `src/app/tonos/page.tsx`
- Modify: `src/app/layout.tsx` (agregar `{ href: "/tonos", label: "Tonos" }` a `NAV`, antes de Frases)
- Test: `src/components/tones/ToneTrainer.test.tsx`

**Interfaces:**
- Consumes: todo lo anterior; `PinyinText`, `toneColor`.
- Produces: `ToneTrainer({ pool }: { pool: ToneItem[] })`; `page.tsx` hace `buildTonePool(getDictionary().words)` y renderiza `<ToneTrainer pool={pool} />` con `metadata.title = "Tonos"`.

Comportamiento del componente:
- Al montar: `loadAttempts(window.localStorage)` (en `try`), `computeStats`, `buildSession(pool, stats, Math.random)`.
- Pregunta: contador `n / total`; reproduce automáticamente una voz al azar de `item.audio`; botón «Otra vez». Nivel 1: 4 botones `1 ˉ`, `2 ˊ`, `3 ˇ`, `4 ˋ` en el color de su tono. Nivel 2: 16 botones en una grilla de 4 filas (primera sílaba) × 4 columnas (segunda), con etiqueta `a+b`.
- Al responder (una sola vez por pregunta; los botones quedan deshabilitados): guarda el `Attempt`, muestra «✓ Correcto» o «✗ Era 2+3», la palabra (`hanzi`, `PinyinText`, `meaning`) y vuelve a sonar. Si `answer` ≠ `written`: «Se escribe 3+3, se dice 2+3». Si falló y `findContrast` encuentra palabra para lo que eligió: botón «Oír lo que elegiste (马 mǎ)». Botón «Siguiente».
- Al final: «Acertaste 17 de 20», acierto por tono de la sesión, y si `computeStats` acaba de pasar a nivel 2, «Desbloqueaste palabras de dos sílabas». Botón «Otra tanda».
- Banco vacío: «Todavía no hay palabras con audio para practicar». Audio que falla o sin base URL: texto «No se pudo cargar el audio», los botones siguen activos.

- [ ] **Step 1: Write the failing tests** (mock de `window.Audio` con `play` que resuelve; `vi.stubEnv("NEXT_PUBLIC_AUDIO_BASE_URL", "https://x")`; banco de 3 items de nivel 1 armados con `buildTonePool`):
  - muestra «1 / 3» y 4 botones de tono;
  - al tocar el correcto muestra «✓ Correcto» y guarda 1 intento en `localStorage[STORAGE_KEY]`;
  - doble clic rápido guarda un solo intento;
  - al fallar muestra «✗ Era 3»;
  - tras 3 respuestas muestra «Acertaste» y «Otra tanda»;
  - banco vacío muestra el mensaje de vacío;
  - sin base URL muestra «No se pudo cargar el audio» y los botones siguen habilitados;
  - con `localStorage` que lanza en `getItem`, la página igual muestra la primera pregunta.
- [ ] **Step 2:** `npx vitest run src/components/tones` → FAIL.
- [ ] **Step 3:** Implementar `src/lib/audio.ts`, `ToneTrainer`, la página y el enlace del menú.
- [ ] **Step 4:** `npm test && npm run lint` → todo PASS, sin errores de lint.
- [ ] **Step 5:** `DICTIONARY_PATH=data/fixtures/dictionary.sample.json npm run build` → build OK.
- [ ] **Step 6: Commit** — `feat(tonos): página /tonos con el entrenador de tonos`

### Task 6: Verificación real y documentos

**Files:**
- Modify: `docs/superpowers/specs/2026-12-04-bloque-tonos-design.md` (corregir la línea de 一/不: el diccionario guarda tonos de cita; la app calcula el hablado)
- Modify: `BACKLOG.md` (bloque de tonos hecho, con fecha; pendiente: medir el acierto tras 8 sesiones)

- [ ] **Step 1:** `npm run dev` con `data/dictionary.json` real; abrir `/tonos` en el navegador. Verificar: suena el audio, 20 preguntas, feedback, resumen, «Otra tanda», y que al recargar el progreso sigue (DevTools → Local Storage → `mandarin-ia:tonos:v1`).
- [ ] **Step 2:** Revisar 水果 o 可以 en nivel 2 forzando el nivel (editar el almacenamiento): se acepta 2+3 y aparece «Se escribe 3+3, se dice 2+3».
- [ ] **Step 3:** Actualizar spec y BACKLOG.
- [ ] **Step 4: Commit** — `docs(tonos): backlog y corrección del spec sobre 一 y 不`
