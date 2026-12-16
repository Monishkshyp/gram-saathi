# Annotation guide: writing down what each document really says

Your job is to record **exactly what is visible on the page**: nothing corrected, nothing filled in, nothing guessed. The AI is scored against what you write. A mistake here becomes a false "error" (or a false "correct") for the AI, so take your time, and **mark doubt instead of resolving it**.

Templates: `apps/api/eval/templates/annotation.template.json` and `manifest-document.template.json`. A filled-in synthetic example: `test-fixtures/synthetic/eval-jamabandi/annotations/SY-JB-0001.json` (clear page) and `SY-JB-0003.json` (handwriting and an ambiguous number).

## 1. What to collect

Haryana Jamabandi (record-of-rights) pages first, because that is what the bot is built for. A few mutation (intkal) pages and non-land papers (a death certificate, an ID) are useful too, to check that the bot recognises them as other papers.

Aim for **50–100 pages**, with a spread of image problems. Tag every problem that applies (`capture.quality`):

| Tag | Meaning | Target |
|---|---|---|
| `clear` | Sharp, flat, evenly lit | ≥ 10 |
| `faint_print` | Pale or worn printing, poor photocopy | ≥ 5 |
| `handwriting` | Key values handwritten (also list them in `content.handwritten_fields`) | ≥ 5 |
| `blur` | Out of focus or shaken | ≥ 5 |
| `glare` | Flash or light reflection over text | ≥ 5 |
| `cropped` | Part of the page cut off in the photo | ≥ 5 |
| `damaged` | Torn, stained, folded or eaten paper | ≥ 5 |
| `skewed`, `shadow`, `low_light`, `low_resolution`, `folded` | As named | when seen |

Also record the scripts on the page (`content.script`, e.g. `["Devanagari"]`, or with `Gurmukhi` / `Urdu` / `Latin`) and the printed record year. Use `capture.source` for how the image was made: `phone_photo`, `scan`, `screenshot`, `pdf_download`, `photo_of_screen`.

## 2. The document as a whole

- `is_land_record`: is this a Jamabandi or mutation page?
- `kind`: `record_of_rights`, `mutation`, `death_certificate`, `identity` or `other`.
- `human_readable`: can **you** read the key values (owner, khewat, khasra, area)?
  - `yes`: all of them;
  - `partly`: some of them;
  - `no`: none of them reliably.

  This is compared with whether the bot accepted the page or asked for a new photo.

## 3. Each field: one status

The 13 fields are the ones the bot reads: `village`, `tehsil`, `district`, `year`, `khewat`, `khatauni`, `khasra`, `area`, `unit`, `owner`, `share`, `landUse`, `remarks`.

| Status | Use when | `value` | `candidates` |
|---|---|---|---|
| `visible` | You can read it with certainty | **Exactly as written** | — |
| `absent` | This page has no such entry (e.g. the remarks column is empty) | — | — |
| `unreadable` | The entry exists but you cannot read it: faded, covered, cut off, scribbled | — | — |
| `ambiguous` | You can read it, but two or more readings are defensible (a smudged digit, `/` or `//`?) | — | every defensible reading |
| `not_annotated` | You did not review this field | — | — |

**Never** turn an `unreadable` or `ambiguous` field into a `visible` one by guessing, by knowing the family, or by checking the online record. Write what this page shows. If you know the right value from elsewhere, put it in `note`, not in `value`.

### Writing a value exactly

- **Copy every character**: `112//5/2` is not `112/5/2`; `K-014` is not `K014`; `45//12 मिन` keeps `मिन`. Keep dots, dashes, brackets and spaces as printed.
- **Keep the original script.** A Devanagari name stays in Devanagari, and you do not transliterate. Type it in Unicode (Google Indic keyboard or the phone's Hindi keyboard), not in a legacy font, so it saves in the standard Unicode form. `eval:validate` flags anything that isn't.
- **Owner**: the whole owner entry as printed, including relation words and shares (`रमेश कुमार पुत्र हरि सिंह 1/2 हिस्सा`). Also list each owner separately under `owners` (name as written, script, status). That is how name accuracy is measured.
- **Area and unit**: `area` is the number part as printed (`8`, `0-16-4`, `16.5`), `unit` the unit words (`कनाल 4 मरला`). If the page writes them in one string you cannot split, put it all in `area`, set `unit` to `absent`, and explain in `note`.
- **Remarks** (कैफ़ियत): the text as printed. Remarks often record pending mutations, loans or stays, so be careful here.
- Do not "fix" spelling, expand abbreviations, convert digits (१२ stays १२) or units.

## 4. Second review (required for khewat, khatauni, khasra)

One wrong character in a record number points at different land. So a **second person** independently reads `khewat`, `khatauni` and `khasra` (and anything else they choose):

1. The second reviewer looks at the image **without seeing the first reviewer's values**, and writes their own reading.
2. Compare. If both agree, fill `review.second` with `agreed: true` and the fields checked.
3. If you disagree, list it in `disagreements` and look together. If you still disagree after looking together, the field becomes `ambiguous` with both readings as `candidates`. Do not let one person decide.
4. The second reviewer must be a different person from the first (the validator checks this).

Until the second review agrees, record numbers are **not scored** (they show as "awaiting second review"). Reviewers are identified by initials or a code, never by full name.

## 5. Dev and held-out

- **Give every image of the same paper the same `source_document_id`** (`HR-SRC-0001`): a second photo, a retake, a scan and a crop of one Jamabandi page are one paper. The split is decided per paper, so no paper can be in both dev and held-out. `eval:validate` refuses a manifest that splits one paper, and flags two images whose reviewed village and record numbers are identical but whose source IDs differ.
- `npm run eval:split` puts about 30% of **papers** into **held-out**, spread across image-quality mixes and chosen by a hash of the source ID, so nobody picks which ones. Images already assigned never move; a new photo of an assigned paper joins that paper's split.
- **Dev** documents are for looking at failures and trying prompt or code changes.
- **Held-out** documents are only for measuring a finished change. Do not open their run reports while you are still changing things. Each held-out run is logged with its reason. If the held-out set has been used to choose between many versions, it is no longer a fair test; collect a fresh held-out set.

## 6. Before you finish

```bash
npm run eval:hash        # every file's sha256 into the manifest
npm run eval:validate    # must say "No problems found."
```

The validator also lists record numbers still awaiting a second review, fields not annotated, and progress against the 50-document target.

## 7. Worked examples (synthetic)

| Page shows | Status | Value | Candidates |
|---|---|---|---|
| Khasra clearly `112//5/2` | `visible` | `112//5/2` | |
| Khasra `112/5/2` or `112//5/2`; the second slash may be a speck | `ambiguous` | | `["112/5/2", "112//5/2"]` |
| Khatauni `14?`, last digit smudged, could be 0 or 8 | `ambiguous` | | `["140", "148"]` |
| Owner written by hand, illegible | `unreadable` (and `handwritten: true`) | | |
| Khasra row cut off at the bottom of the photo | `unreadable`, note "cut off" | | |
| Remarks column empty | `absent` | | |
| You know the family's real khewat, but the page shows a different one | `visible` with **what the page shows**; put your concern in `note` | | |
