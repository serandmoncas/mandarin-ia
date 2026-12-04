import type { Metadata } from "next";
import { ToneTrainer } from "@/components/tones/ToneTrainer";
import { getDictionary } from "@/lib/dictionary/get";
import { buildTonePool } from "@/lib/tones/pool";

export const metadata: Metadata = { title: "Tonos" };

export default function TonesPage() {
  const pool = buildTonePool(getDictionary().words);
  return <ToneTrainer pool={pool} />;
}
