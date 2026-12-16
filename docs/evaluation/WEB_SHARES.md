# Website share calculator: what changed and the regression evidence

**Design preview wording, not legally approved.** Synthetic data only. Checked on 16 Dec 2026.

## The old calculator (`packages/domain/src/shares.ts`, `illustrateShares`)

It was used by the Family tree screen, the case packet and the figures given to Sahayak. It:

- gave each listed wife a full share (s. 10 Rule 1: widows together take one share);
- gave a pre-deceased son's children his share, ignoring his widow (Rules 3–4);
- treated the whole khewat as the deceased's when no share was written ("defaults to whole");
- used an owner share read from an unchecked scan;
- silently left out a mother who was not listed (she is a Class I heir);
- had no checks for:
  - the deceased's sex (ss. 15–16);
  - a will (s. 30);
  - deaths before 9 Sep 2005;
  - ancestral land (s. 6(3));
  - whether the Act applies (s. 2);
  - the state.

## The new calculator

The website now uses the same guarded engine as WhatsApp (`classIIllustration`). Numbers appear only for one narrow case: Haryana; the Act applies; a man who died on or after 9 Sep 2005; no will; his own land; his share in the record checked by a person; a complete family whose Class I heirs are only one wife, sons, daughters and the mother. Otherwise the result is **no numbers**, with each reason labelled *not known yet* or *a limit of this tool*, plus: "No numbers does not mean that anyone has no right to inherit."

Where the inputs come from:

- **Record-check answers (already saved):** man or woman, religion, will, own or ancestral land.
- **Family screen:** the date of death and the family list.
- **The record:** the deceased's share in the owner field.
- **Three new answers on the Family tree screen**, saved with the record check as `proof.shareCheck`, so no database change was needed:
  - whether the Act applies, including Scheduled Tribe;
  - whether the mother is alive, asked only when she is not listed;
  - whether the list is complete, with no case the tool does not cover.

**Changed facts.**

- The three new answers are tied to the deceased, the family list and the state. If any of these changes, the answers stop counting and the screen says so.
- Everything else is read afresh on every render, so a change shows at once. This covers the other answers, the date of death and the share in the record.
- Nothing derived is stored.
- The packet and Sahayak use the same function. The figure is the share of the whole khewat; the old "total" column, which added an heir's existing share using fuzzy name matching, was dropped.

## Before and after: the same 12 synthetic cases

In the "after" run, the person has answered the three new questions for that family, so only the defect decides the result.

| Case | Old calculator | New calculator |
|---|---|---|
| A. Wife, son, daughter; 1/2 share; mother not alive | 1/6 each (mother never considered) | 1/3 of his share = 1/6 of the khewat each, labelled conditional |
| B. Two wives listed | 1/8 each, **each wife a full share** | No numbers: more than one spouse (a limit of this tool) |
| C. Son died earlier, his child listed | Child took his share (son's widow ignored) | No numbers: deceased child / branch (a limit of this tool) |
| D. No share written for the deceased | **Whole khewat assumed**: 1/3 each | No numbers: share not known (not known yet) |
| E. The deceased was a woman | 1/6 each (rules for a man) | No numbers: ss. 15–16 (a limit of this tool) |
| F. There is a will | 1/6 each | No numbers: s. 30, validity not judged (a limit of this tool) |
| G. Died before 9 Sep 2005 | 1/6 each | No numbers: "does not mean the heirs have no rights" (a limit of this tool) |
| H. Ancestral land | 1/6 each | No numbers: s. 6(3) notional partition (a limit of this tool) |
| I. Not Hindu, Sikh, Jain or Buddhist | 1/6 each | No numbers: another law decides (a limit of this tool) |
| J. Share only from an unchecked scan | 1/6 each | No numbers: share not checked yet (not known yet) |
| K. Sex, will, land type not answered | 1/6 each | No numbers: each not known yet |
| L. Outside Haryana | 1/6 each | No numbers: Haryana only (a limit of this tool) |

The tests are in `packages/domain/src/shares.test.ts`. They cover:

- every row above;
- each changed fact (family added, removed or marked not alive, relation, name, deceased, state, ownership fraction, applicability, property, family completeness, mother, will, date), checked in the screen result, the packet and Sahayak together;
- the wording.

`apps/api/test/calc.test.ts` checks that Sahayak receives the same figures as the screen, from hand-computed values.

## Checked in a real browser (locally, synthetic case)

1. With nothing answered: no numbers, six "not known yet" reasons.
2. All questions answered: the example, 1/3 of the share = 1/6 of the khewat each.
3. After a reload: still there (the answers are saved).
4. Land changed to "ancestral": the example is withdrawn.
5. A daughter added: the Family tree step locks until the earlier steps are confirmed again. After that, the panel says the earlier answers were cleared. It shows no numbers and no fraction on the tree.

The axe accessibility scan passes on the Family tree screen.

## Homepage sample (aligned 16 Dec 2026)

**Before:**
- "His wife Meera, sons Raju and Vikram, and daughter Sita each get an illustrative quarter", with no conditions.
- "Her consent is needed before the mutation can go ahead", and a next step of "Sita's consent affidavit first, then the death certificate, family ID and record copy".
- The parcel drawn as four strips of land.
- "The tehsil decides."

**After:** the sample states its facts:
- Ramesh owned the whole khewat;
- he died in 2019;
- his mother died before him;
- wife, two sons and a daughter.

It also states the conditions: the Act applies, no will, his own land, the list is complete. The result is shown as "¼ each of his share, on paper, not plots", with the label "not a verified entitlement or mutation order".

The next step is the published-guide route: ask whether anyone has applied; the death certificate and an application with the heirs' list; confirm anything else with the office. Sita living in Delhi is "ask the office how she can take part", not a required consent or affidavit.

The parcel is one tint (shares on paper, not strips). The "blocked" stage marks the whole parcel, because the blocker is the record.

**Tests and checks:**
- The text and the sample's facts now live in `apps/web/src/components/home/earth/copy.ts`.
- `home-sample.test.ts` runs those facts through the same share engine and checks that it gives exactly the ¼ shown, for each person.
- Changing any condition (will, ancestral land, a death before 2005, a living mother) changes or removes the numbers.
- Both languages are checked for the conditions and for none of the removed claims.
- Checked in a browser: stages 1–3, English and Hindi. The accessibility scan passes.

## Who decides: wording

Everywhere on the website (Family, Family tree, Record check, case packet, Sahayak figures and fallback, homepage), "the revenue office or a court decides" is replaced by the same distinction as WhatsApp:

- Revenue officers decide whether to record a mutation, which only updates the record and does not decide ownership.
- A dispute about ownership, the heirs, a will or the shares is decided by a civil court.

Sources: Punjab Land Revenue Act s. 45; Suraj Bhan v. Financial Commissioner (2007) 6 SCC 186; Jitendra Singh v. State of M.P. (2021). See `whatsapp/INHERITANCE_SOURCES.md`.

## Not changed

- The record check (Khewat Proof Engine) rules and its own questions (only its closing sentence was reworded).
