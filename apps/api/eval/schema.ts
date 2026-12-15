/**
 * Formats for the private WhatsApp extraction evaluation set: the dataset manifest (no personal details) and one
 * ground-truth annotation per document. Validation is strict and explains every problem in plain words.
 * See docs/evaluation/whatsapp/ANNOTATION_GUIDE.md and DATA_GOVERNANCE.md.
 */
import { SCAN_RECORD_KEYS } from '../src/ai/prompts.ts';

export const FIELD_KEYS = SCAN_RECORD_KEYS; // village, tehsil, district, year, khewat, khatauni, khasra, area, unit, owner, share, landUse, remarks
export type FieldKey = (typeof FIELD_KEYS)[number];
/** Record numbers: one wrong character points at different land. These need a second, independent review. */
export const IDENTIFIER_KEYS = ['khewat', 'khatauni', 'khasra'] as const;
export const QUALITY_TAGS = ['clear', 'faint_print', 'handwriting', 'blur', 'glare', 'cropped', 'damaged', 'skewed', 'low_light', 'shadow', 'low_resolution', 'folded'] as const;
export const SOURCES = ['phone_photo', 'scan', 'screenshot', 'pdf_download', 'photo_of_screen', 'other'] as const;
export const SPLITS = ['dev', 'heldout', 'unassigned'] as const;
export const FIELD_STATUS = ['visible', 'absent', 'unreadable', 'ambiguous', 'not_annotated'] as const;

export interface DataUse {
  /** "approved" only after the permitted-use questions in DATA_GOVERNANCE.md are answered in writing. */
  status: 'not_established' | 'approved' | 'suspended';
  approved_by: string; approved_on: string;
  /** Sending these documents to an external AI service is a separate approval. */
  ai_provider_processing_approved: boolean;
  /** e.g. "openai". Real runs refuse any other provider. */
  approved_provider: string;
  retention_until: string; notes: string;
}
export interface ManifestDoc {
  doc_id: string;
  /**
   * The underlying paper this image shows (e.g. HR-SRC-0001). Every photo, scan, crop or retake of the same paper shares it,
   * and all of them must be in the same split, so a document can never be in both development and held-out.
   */
  source_document_id: string;
  file: string; mime: string; sha256: string;
  split: (typeof SPLITS)[number];
  permission: { status: 'granted' | 'pending' | 'withdrawn'; record_ref: string; ai_provider_allowed: boolean };
  capture: { quality: (typeof QUALITY_TAGS)[number][]; source: (typeof SOURCES)[number]; pages: number };
  content: { script: string[]; language: string; handwritten_fields: FieldKey[]; record_year: string; district_code?: string };
  notes: string;
}
export interface Manifest {
  schema: 'gs-eval-manifest/1'; dataset_id: string; synthetic: boolean; state: string; document_type: string;
  data_use: DataUse; documents: ManifestDoc[];
}
export interface TruthField {
  status: (typeof FIELD_STATUS)[number];
  /** Exactly as visible on the page (every slash, dash, letter and the original script). Only for status "visible". */
  value?: string | null;
  /** For status "ambiguous": every reading a careful reviewer could defend. */
  candidates?: string[];
  handwritten?: boolean; note?: string;
}
export interface Annotation {
  schema: 'gs-eval-annotation/1'; doc_id: string;
  document: { is_land_record: boolean; kind: string; human_readable: 'yes' | 'partly' | 'no'; notes: string };
  fields: Record<FieldKey, TruthField>;
  /** Each recorded owner name as written, in the original script; optional but needed for name metrics. */
  owners?: { name: string; script: string; status: 'visible' | 'unreadable' | 'ambiguous' }[];
  review: {
    first: { reviewer: string; date: string };
    /** Independent second look at the record numbers (and anything else listed). */
    second?: { reviewer: string; date: string; fields: FieldKey[]; agreed: boolean; disagreements: string[] };
  };
}

const ID_RE = /^[A-Z]{2,4}-[A-Z]{2,4}-\d{4}$/; // e.g. HR-JB-0001: no names, villages or numbers from the document
const SRC_RE = /^[A-Z]{2,4}-SRC-\d{4}$/; // e.g. HR-SRC-0001
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function validateManifest(m: any): string[] {
  const e: string[] = [];
  if (m?.schema !== 'gs-eval-manifest/1') e.push('manifest.schema must be "gs-eval-manifest/1"');
  if (typeof m?.dataset_id !== 'string' || !m.dataset_id) e.push('manifest.dataset_id is missing');
  if (typeof m?.synthetic !== 'boolean') e.push('manifest.synthetic must be true or false');
  const du = m?.data_use;
  if (!du || !['not_established', 'approved', 'suspended'].includes(du.status)) e.push('manifest.data_use.status must be not_established, approved or suspended');
  if (du?.status === 'approved' && (!du.approved_by || !DATE_RE.test(du.approved_on ?? ''))) e.push('manifest.data_use: an approval needs approved_by and approved_on (YYYY-MM-DD)');
  if (du && typeof du.ai_provider_processing_approved !== 'boolean') e.push('manifest.data_use.ai_provider_processing_approved must be true or false');
  if (!Array.isArray(m?.documents)) { e.push('manifest.documents must be a list'); return e; }
  const ids = new Set<string>(); const shas = new Set<string>();
  for (const [i, d] of m.documents.entries()) {
    const at = `documents[${i}]${d?.doc_id ? ` (${d.doc_id})` : ''}`;
    if (!ID_RE.test(d?.doc_id ?? '')) e.push(`${at}: doc_id must look like HR-JB-0001 (anonymous; never a name, village or record number)`);
    if (ids.has(d?.doc_id)) e.push(`${at}: duplicate doc_id`); ids.add(d?.doc_id);
    if (!SRC_RE.test(d?.source_document_id ?? '')) e.push(`${at}: source_document_id must look like HR-SRC-0001; give every photo of the same paper the same one`);
    if (typeof d?.file !== 'string' || d.file.includes('..') || d.file.startsWith('/')) e.push(`${at}: file must be a path inside the dataset folder`);
    else if (!d.file.includes(d.doc_id)) e.push(`${at}: file name should be the doc_id (e.g. documents/${d.doc_id}.jpg), not the original file name`);
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(d?.mime)) e.push(`${at}: mime must be image/jpeg, image/png, image/webp or application/pdf`);
    if (!/^[0-9a-f]{64}$/.test(d?.sha256 ?? '')) e.push(`${at}: sha256 missing (run npm run eval:hash)`);
    else { if (shas.has(d.sha256)) e.push(`${at}: the same file is listed twice (same sha256)`); shas.add(d.sha256); }
    if (!(SPLITS as readonly string[]).includes(d?.split)) e.push(`${at}: split must be dev, heldout or unassigned`);
    if (!['granted', 'pending', 'withdrawn'].includes(d?.permission?.status)) e.push(`${at}: permission.status must be granted, pending or withdrawn`);
    if (typeof d?.permission?.ai_provider_allowed !== 'boolean') e.push(`${at}: permission.ai_provider_allowed must be true or false`);
    if (!Array.isArray(d?.capture?.quality) || !d.capture.quality.length || d.capture.quality.some((q: string) => !(QUALITY_TAGS as readonly string[]).includes(q))) e.push(`${at}: capture.quality must list one or more of ${QUALITY_TAGS.join(', ')}`);
    if (!(SOURCES as readonly string[]).includes(d?.capture?.source)) e.push(`${at}: capture.source must be one of ${SOURCES.join(', ')}`);
    if (!Array.isArray(d?.content?.script) || !d.content.script.length) e.push(`${at}: content.script must list the scripts on the page (e.g. Devanagari)`);
    if (m.synthetic === false && /sample|synthetic|demo/i.test(d?.notes ?? '')) e.push(`${at}: a real dataset should not contain synthetic documents; keep them in the synthetic fixture`);
  }
  // All images of one paper must sit in one split.
  const splitOf = new Map<string, Set<string>>();
  for (const d of m.documents) if (d?.source_document_id && d.split !== 'unassigned') splitOf.set(d.source_document_id, new Set([...(splitOf.get(d.source_document_id) ?? []), d.split]));
  for (const [src, sp] of splitOf) if (sp.size > 1) e.push(`${src}: images of the same paper are in more than one split (${[...sp].join(', ')}); move them all to one`);
  return e;
}

/**
 * A second guard for when two images of one paper were given different source IDs by mistake: their reviewed
 * village + khewat + khatauni + khasra are identical. Returns pairs found in different splits (or with different source IDs).
 */
export function sameContentAcrossSources(docs: ManifestDoc[], ann: Map<string, Annotation>): { a: string; b: string; crossSplit: boolean }[] {
  const sig = (a?: Annotation) => {
    if (!a) return null;
    const v = (k: FieldKey) => (a.fields[k]?.status === 'visible' ? a.fields[k].value : null);
    const ids = [v('khewat'), v('khatauni'), v('khasra')];
    return ids.filter(Boolean).length >= 2 ? [v('village'), ...ids].join('|') : null;
  };
  const seen = new Map<string, ManifestDoc>(); const out: { a: string; b: string; crossSplit: boolean }[] = [];
  for (const d of docs) {
    const s = sig(ann.get(d.doc_id)); if (!s) continue;
    const prev = seen.get(s);
    if (prev && prev.source_document_id !== d.source_document_id) out.push({ a: prev.doc_id, b: d.doc_id, crossSplit: prev.split !== d.split });
    else if (!prev) seen.set(s, d);
  }
  return out;
}

export function validateAnnotation(a: any, doc?: ManifestDoc): string[] {
  const e: string[] = []; const at = `annotation ${a?.doc_id ?? '?'}`;
  if (a?.schema !== 'gs-eval-annotation/1') e.push(`${at}: schema must be "gs-eval-annotation/1"`);
  if (doc && a?.doc_id !== doc.doc_id) e.push(`${at}: doc_id does not match the manifest (${doc.doc_id})`);
  if (!['yes', 'partly', 'no'].includes(a?.document?.human_readable)) e.push(`${at}: document.human_readable must be yes, partly or no`);
  if (typeof a?.document?.is_land_record !== 'boolean') e.push(`${at}: document.is_land_record must be true or false`);
  for (const k of FIELD_KEYS) {
    const f = a?.fields?.[k];
    if (!f) { e.push(`${at}: fields.${k} is missing (use status "not_annotated" if it was not reviewed)`); continue; }
    if (!(FIELD_STATUS as readonly string[]).includes(f.status)) { e.push(`${at}: fields.${k}.status must be one of ${FIELD_STATUS.join(', ')}`); continue; }
    if (f.status === 'visible' && (typeof f.value !== 'string' || !f.value.length)) e.push(`${at}: fields.${k} is "visible" but has no value; if it cannot be read use "unreadable"`);
    if (f.status === 'visible' && typeof f.value === 'string' && f.value !== f.value.normalize('NFC')) e.push(`${at}: fields.${k}.value is not in Unicode NFC form; re-type it with a Unicode keyboard (see ANNOTATION_GUIDE.md §3)`);
    if (f.status !== 'visible' && f.value) e.push(`${at}: fields.${k} has a value but status "${f.status}"; only "visible" fields carry a value (use candidates for "ambiguous")`);
    if (f.status === 'ambiguous' && (!Array.isArray(f.candidates) || f.candidates.length < 2)) e.push(`${at}: fields.${k} is "ambiguous" and needs at least two candidates`);
  }
  if (!a?.review?.first?.reviewer || !DATE_RE.test(a?.review?.first?.date ?? '')) e.push(`${at}: review.first needs reviewer (an initial or code, not a full name) and date (YYYY-MM-DD)`);
  const s = a?.review?.second;
  if (s) {
    if (!s.reviewer || !DATE_RE.test(s.date ?? '')) e.push(`${at}: review.second needs reviewer and date`);
    if (s.reviewer && s.reviewer === a?.review?.first?.reviewer) e.push(`${at}: the second review must be by a different person`);
    if (typeof s.agreed !== 'boolean') e.push(`${at}: review.second.agreed must be true or false`);
  }
  return e;
}

/** Identifier fields that have an agreed, independent second review (only these count as ground truth for identifier metrics by default). */
export function secondReviewed(a: Annotation): Set<string> {
  const s = a.review.second;
  return new Set(s && s.agreed && s.reviewer !== a.review.first.reviewer ? s.fields : []);
}
