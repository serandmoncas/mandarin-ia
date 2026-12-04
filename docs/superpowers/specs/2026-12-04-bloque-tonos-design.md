# Diseño — Bloque de tonos

> Fecha: 2026-12-04 · Estado: aprobado por Sergio (2026-12-04) · Tamaño: cambio pequeño (diseño corto)
> Base: informe «La mejor forma de aprender mandarín» (https://claude.ai/artifact/AcyQrMEja7ecv9bHmjhTV6) y el diseño general (`2026-10-29-mandarin-ia-design.md` §4.1, bloque 1).

## Intención y porqué

El entrenamiento perceptivo de tonos es la técnica con más evidencia para un adulto que empieza (Wang et al. 1999: 69 % → 90 % en 8 sesiones, sostenido a 6 meses). Sergio decidió adelantarlo: va antes que la fase 2 (login + repaso), para empezar a entrenar el oído ya con los 13.931 audios de la tanda 1.

## Metas, no-metas, anti-metas

- **Metas:** un ejercicio diario de ~4–5 min: oír una palabra real, elegir su tono, feedback inmediato. Funciona sin cuenta y sin conexión (con el audio ya descargado). Muestra el acierto por tono para ver progreso real.
- **No-metas:** pronunciar o evaluar la voz (fase 4); repaso FSRS de palabras (fase 2); sincronizar el progreso entre dispositivos.
- **Anti-metas:** puntos, rachas o premios; sesiones que se alargan solas; enseñar con palabras sin audio.

## Restricciones

- Solo palabras visibles (`auto_checked`) con audio: hoy 2000 (523 de una sílaba, 1404 de dos).
- Sin backend nuevo: el progreso vive en el navegador.
- Costo cero: no llama a ningún servicio; el audio ya está en Supabase Storage.

## Enfoques considerados

| Enfoque | Qué es | Por qué no / por qué sí |
| --- | --- | --- |
| **A. Identificar el tono** *(elegido por Sergio)* | Oyes la palabra y eliges 1, 2, 3 o 4 (en dos sílabas, la combinación) | Es el formato del estudio con mejores resultados y usa las 2000 palabras |
| B. Pares mínimos | Oyes una y eliges entre dos palabras que solo cambian en el tono | Solo hay 118 sílabas con dos o más tonos, 4 con los cuatro y 37 pares de dos sílabas: se agota rápido |
| C. A con pocas opciones al inicio | Empieza con 2 tonos y sube a 4 | Agrega lógica sin evidencia clara de que ayude; se puede sumar después si A resulta muy difícil |

## Cómo funciona (decisiones de Claude, salvo el enfoque)

**Sesión:** 20 preguntas (~4 min). Al terminar, resumen: acierto de la sesión y por tono. Botón para otra tanda (sesión extra), sin insistir.

**Pregunta:**
1. Suena el audio automáticamente, con una de las 3 voces al azar (variedad de voces). Se puede repetir.
2. Botones grandes con los tonos (1 ˉ, 2 ˊ, 3 ˇ, 4 ˋ), cada uno con su color de tono de la app.
3. Al responder: verde o rojo, se revela la palabra (carácter, pinyin en color, significado) y vuelve a sonar. Si fallaste, puedes oír tu respuesta equivocada al lado de la correcta con una palabra real que tenga ese tono, cuando exista una con la misma sílaba.

```
┌──────────────────────────────┐
│ Tonos          7 / 20         │
│                               │
│          🔊  (otra vez)       │
│                               │
│  [ 1 ˉ ]  [ 2 ˊ ]             │
│  [ 3 ˇ ]  [ 4 ˋ ]             │
│                               │
│  ✓ 好  hǎo  bueno  →          │
└──────────────────────────────┘
```

**Niveles:**
- *Nivel 1:* palabras de una sílaba.
- *Nivel 2:* palabras de dos sílabas; eliges la combinación (botones 4×4 agrupados por primera sílaba).
- Pasa al nivel 2 con ≥ 80 % de acierto en las últimas 40 respuestas del nivel 1. Las sesiones del nivel 2 mezclan un 25 % de preguntas del nivel 1.

**Qué palabras salen:** más a menudo los tonos que más fallas (por ejemplo 2 vs 3) y palabras frecuentes primero. Se excluyen las sílabas con tono neutro.

**Cambios de tono al hablar (sandhi):** la respuesta correcta es el tono que **se oye**. 3+3 suena 2+3, y la app lo explica al revelar («se escribe 3+3, se dice 2+3»). *Corrección (4 dic, al implementar):* el diccionario guarda los tonos de cita también para 一 y 不 (一起 = 1+3, 不是 = 4+4), así que la app calcula el tono hablado de 3+3, 一 y 不 (`src/lib/tones/spoken.ts`).

**Progreso guardado en el navegador:** cada respuesta (palabra, voz, tono correcto, respuesta, fecha). De ahí salen el nivel, el acierto por tono y los tonos que más confundes. Cuando exista el login (fase 2), se sube a la cuenta.

**Dónde vive:** nueva ruta `/tonos`, enlazada en el menú junto a Frases y Créditos.

## Lo que queda al implementador

- Formato exacto del almacenamiento local y su migración futura a Supabase.
- Cómo se precarga el audio de la siguiente pregunta para que no haya espera.
- Cómo se sortea con peso por tono fallado (cualquier esquema simple sirve).
- Verificar contra el diccionario cómo vienen marcados el 3+3 y el tono neutro.
