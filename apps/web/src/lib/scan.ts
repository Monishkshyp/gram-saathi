import { RECORD_KEYS, type DocKind, type RecordKey } from "./case/types";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // matches the server limit (UPLOAD_MAX_BYTES default)

export type ScanResult = {
  kind: DocKind;
  language: string;
  summary: string;
  synthetic: boolean;
  quality: { readable: boolean; note: string };
  fields: Partial<Record<RecordKey, { value: string | null; confidence: number }>>;
  facts: Record<string, string>;
};

/** Shape returned by POST /api/cases/:id/documents/:did/extract and GET .../extraction */
export type Extraction = {
  id: string;
  document_id: string;
  status: "processing" | "completed" | "failed";
  summary: string | null;
  readable: boolean | null;
  quality_note: string | null;
  detected_kind: DocKind | null;
  language: string | null;
  synthetic: boolean;
  created_at?: string;
  fields: { kind: "record" | "fact"; key: string; value: string; confidence: number | null; state: string }[];
};

export function toScanResult(e: Extraction): ScanResult {
  const fields: ScanResult["fields"] = {};
  const facts: Record<string, string> = {};
  for (const f of e.fields) {
    if (f.kind === "record" && (RECORD_KEYS as readonly string[]).includes(f.key)) fields[f.key as RecordKey] = { value: f.value, confidence: f.confidence ?? 0.5 };
    else if (f.kind === "fact") facts[f.key] = f.value;
  }
  return { kind: e.detected_kind ?? "other", language: e.language ?? "", summary: e.summary ?? "", synthetic: e.synthetic, quality: { readable: e.readable ?? true, note: e.quality_note ?? "" }, fields, facts };
}
