-- Extraction metadata the UI needs to show reading quality; additive and non-destructive.
alter table public.document_extractions
  add column readable boolean,
  add column quality_note text check (quality_note is null or char_length(quality_note) <= 500),
  add column detected_kind text check (detected_kind is null or char_length(detected_kind) <= 60),
  add column language text check (language is null or char_length(language) <= 80);
