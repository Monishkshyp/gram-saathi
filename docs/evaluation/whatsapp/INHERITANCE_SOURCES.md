# WhatsApp inheritance journey: sources, rules used and limits

**Design preview wording.** Not legally approved, not reviewed by an expert, not a complete legal audit. Sources were read on **16 Dec 2026**. The code keeps the same list in `apps/api/src/modules/whatsapp/inheritance.ts` (`SOURCES`, `SOURCES_CHECKED`), and the bot shows it when the person types `sources` / `स्रोत`.

## 1. Source-by-source verification

| # | Source (publisher, place) | What was actually read | Used for | Evidence status | Notes and contradictions |
|---|---|---|---|---|---|
| 1 | Punjab Land Revenue Act, 1887, s. 34 (applied in Haryana); India Code and the PRS reproduction | s. 34(1) and (3) text: a person acquiring a right by succession reports it to the patwari, who enters it in the register of mutations | "An inheritance is reported to the patwari" | Official law | The 2025 Haryana amendment (s. 111-A, omission of s. 114) concerns **partition**. It is **not** used here and is not turned into an inheritance requirement or deadline. Not re-read in this pass |
| 2 | Haryana State Legal Services Authority, "जन-कल्याणकारी योजनाओं का संग्रह" (cdnbbsr.s3waas.gov.in PDF, 2022) | Printed p. 118: the application goes through the patwari and a receipt is issued. Printed p. 123, "Check List for Intkal", inheritance row (legacy font, decoded by hand): *"विरासत के लिये वसीयत की कापी व मृत्यु प्रमाण-पत्र या मृत्यु प्रमाण-पत्र व वारसान की सूची सहित प्रार्थना-पत्र"* | The "Listed in Haryana's published guide" group: a will copy plus the death certificate, **or** the death certificate plus an application with the heirs' list | Official published guidance, **older**; not a complete current checklist | An automated reader summarised the heirs' list as a "succession certificate". That is wrong, and was corrected by decoding the text. The old fee figure and registration requirements were **not** copied |
| 3 | Revenue & Disaster Management Dept, Haryana, *Revenue Services* list (revenueharyana.gov.in/Home/RevenueServices/, opened in a browser) | Row 8: "Attestation of uncontested mutations", 30 days, **Circle Revenue Officer**. Row 1: certified copies at Fard Centre level (1 day, Duty Patwari) | "Uncontested mutations are attested by the Circle Revenue Officer", so a patwari's entry is not the final approval | Current official service information | The 30 days is a service time limit. It is **not** shown as a promise |
| 4 | Revenue Haryana, *Check Mutation Status* page | Disclaimer: "यह विवरण केवल जानकारी प्राप्त करने के उद्देश्य से प्रदान किया गया है। इसे किसी भी प्रकार के कानूनी, न्यायिक अथवा आधिकारिक कार्यवाही में प्रमाणित दस्तावेज के रूप में उपयोग नहीं किया जा सकता।" | "The online mutation status is for information only and is not a certified document"; we claim no lookup | Current official service information | — |
| 5 | Revenue Haryana, *Certified Copies SOP* (PDF) | Title page only: "Standard Operating Procedure — Certified Copies of Jamabandi, Mutation, Fard Badar & Deed" | Background only | Official SOP (title page read) | Not an inheritance-application SOP, and not used as one |
| 6 | Haryana press releases (prms.prharyana.gov.in) 3094 (22 Jun 2026) and 4991 (2 Sep 2026) | 3094: inheritance, family partition and decree mutations "within a maximum of 10 days". 4991: patwari 5 days, kanungo 3 days, CRO 3 days | Not used | Official press releases | They disagree with each other and with the 30 days in the services table. **No timeline is shown** |
| 7 | Hindu Succession Act, 1956, current text on India Code (indiacode.gov.in/act/3371dabc…, opened in a browser) | ss. 2, 4 (sub-s. (2) "Omitted by Act 39 of 2005, s. 2 (w.e.f. 9-9-2005)"), 5, 6(3), 8, 9, 10 Rules 1–4, 15, 16, 20, 30, and the Class I Schedule | The conditional illustration only | Official law (consolidated text) | The India Code PDF link in the brief now redirects to the site's home page. The Act was read on its new item page instead |
| 8 | PIB, 9 Sep 2005, Hindu Succession (Amendment) Act 2005 | Comes into force 9 Sep 2005; s. 6 daughters as coparceners | Date guard (deaths on or after 9 Sep 2005) | Official explanation, not statutory text | The release does not mention s. 4(2); the omission was confirmed from the Act text (source 7) |
| 9 | Punjab Land Revenue Act, 1887, s. 45 (India Code; P&H High Court judgments applying it) | s. 45: a person aggrieved by an entry in the record of rights or annual record may sue in a civil court for a declaration of their right | "If anyone disputes ownership, the heirs or a will, a civil court decides" | Official law | Civil courts declare rights; they do not themselves correct revenue entries. We do not say how to file, the time limits, or the costs |
| 10 | Supreme Court of India: Suraj Bhan v. Financial Commissioner (2007) 6 SCC 186; Jitendra Singh v. State of M.P., SLP (C) 13146/2021, order of 6 Sep 2021 (sci.gov.in) | "mutation entry does not confer any right, title or interest"; it is for fiscal purposes; a person claiming title "has to approach the appropriate civil court" | "A mutation only updates the record for land revenue: it does not decide who owns the land" | Case law | Read: the 2021 order (official PDF) and summaries of Suraj Bhan. Not a complete survey of case law |

**Who decides what (wording used everywhere since 16 Dec 2026).** "Revenue officers decide whether to record a mutation; an uncontested mutation is attested by the Circle Revenue Officer. A mutation only updates the record for land revenue: it does not decide who owns the land. If anyone disputes who owns the land, who the heirs are or whether a will is valid, a civil court decides." (Sources 1, 3, 9, 10.) It replaces the earlier "the revenue office or a court decides", which lumped the two together.

## 2. What the checklist shows (Haryana only)

1. **Next step and existing case.** Talk to the patwari or tehsil. First ask whether someone has already applied, or a mutation is entered or pending. "I have not checked any government record", and online status is information only. Uncontested mutations are attested by the Circle Revenue Officer. Neither a mutation nor the Jamabandi is final proof of ownership.
2. **📗 Listed in Haryana's published guide** (source 2; older, may not include every current requirement). The route depends on what the person said about a will:
   - no will: death certificate, plus an application with the list of heirs;
   - a will: will copy plus death certificate, and "a copy does not prove the will is valid";
   - a disputed or uncertain will: the same, plus "the revenue officer or a court decides; I cannot say";
   - not sure: both routes.

   It adds: "The family list you gave me is your own list, not a certified decision on who the heirs are."
3. **🗂️ Useful to keep ready, if available** (preparation advice, not an official list): this Jamabandi with the exact record numbers and their provenance; any earlier mutation receipt, reference, notice or order; the acquisition document (such as a deed).
4. **❓ Confirm with the office:** how to apply now and what else is needed; whether ID, an affidavit, witnesses, notices, attendance or a representative is needed; current fees and timelines.

Not stated as universal requirements: Aadhaar or Family ID for every heir, a notarised affidavit, NOCs or consent from everyone, physical attendance, a legal-heir or succession certificate, or probate. None of them is said never to be needed either. They appear only as things to confirm. Outside Haryana, no Haryana list is shown.

## 3. The conditional share illustration

Offered only after a result where an owner has died. It starts when the person types `shares` / `हिस्से`. The questions stop at the first answer that rules out a number, and every question has a "not sure" option. The answers are kept as the person's statements. The numbers are **computed fresh from the answers each time and never stored**: typing `shares` again clears the answers, and the earlier numbers and any will-dependent checklist route disappear at once (tested).

**Calculated (exact fractions, `packages/domain/src/hsa-illustration.ts`) only when every one of these is stated:**
- the Act applies (Hindu, Sikh, Jain or Buddhist, and not a Scheduled Tribe member; never inferred from a name);
- the deceased was a man;
- he died on or after 9 Sep 2005;
- there is no will;
- the land was his own (separate) interest;
- his interest in the khewat is typed as a fraction;
- the family list is complete, and none of these apply: a pre-deceased child, a later death, adoption, a child in the womb, more than one or an uncertain spouse, or a disputed relationship;
- Class I heirs in the list are only one widow, sons, daughters and the mother (a mother not in the list is asked about).

The rule: s. 9 (Class I take together) and s. 10 Rules 1–2 (the widow one share; each son, daughter and the mother one share each). Each heir gets 1/n of **his interest**, and 1/n × his interest of the whole khewat. Example: a wife, mother, son and daughter with a 1/2 interest gives 1/4 each of his interest, which is 1/8 each of the khewat.

**Not calculated.** The reason is shown with one of two labels. *Not known yet*: a fact is missing. *A limit of this tool*: the case is outside what the tool works out. Every "no numbers" answer also says: "No numbers does not mean that anyone has no right to inherit. It only means this tool cannot give an example for this case; the revenue office or a court decides." No exclusion is labelled as a legal bar or as a loss of rights.

| Case | Reason given | Label |
|---|---|---|
| Act applicability, sex, date, will, property type, interest, mother or family completeness "not sure" | the fact is not known | not known yet |
| The person says the Act does not apply | another law decides, and this tool has no rules for it | a limit of this tool |
| A will exists, or is disputed | a will can decide how the land passes (s. 30); the tool does not assess wills or say whether one is valid | a limit of this tool |
| Female deceased | ss. 15–16 differ | a limit of this tool |
| Death before 9 Sep 2005 | different rules may have applied to agricultural land then; "that does not mean the heirs have no rights" | a limit of this tool |
| Ancestral or joint-family land | s. 6(3) notional partition first | a limit of this tool |
| Pre-deceased child, later death, adoption, child in womb, several or uncertain spouses, disputed relationship, grandchildren in the list, other relations, no Class I heir | rules not modelled (Rules 3–4, s. 20, Class II, and others) | a limit of this tool |
| Another state | Haryana only | a limit of this tool |

**Changed facts withdraw an example.** The numbers are computed fresh from the answers and never stored. When the share questions are finished, the bot notes the case facts they were answered against: the deceased, the family list (names, relations, alive), the record's owner and share, and the state. Anything that changes these withdraws the answers and the example, leaving only the will answer (the checklist uses it), and the next result says so. This covers:

**The withdrawal is announced, once, and the old figures never come back.** Every example with numbers is numbered in the chat ("share example 1"). When it is withdrawn, the first message is an explicit notice: "⚠️ *Share example 1 is withdrawn* — <reason>. Its numbers no longer apply: do not use or forward them. They will not appear in any later message." It comes before any new summary. The reason is one of:

- the family list changed;
- the record's owner or share changed;
- the person who died changed;
- the state changed;
- you are answering the share questions again;
- you are changing the family list;
- you started a new case.

No notice is sent when the earlier result had no numbers. The tests check every path, followed by the later messages: the repeated result (summary and checklist), sources, other text, corrections, another photo, and WhatsApp re-delivering earlier messages. None shows the old figures or repeats the notice.

- a typed correction of the share or owner;
- the `family` / `परिवार` command, which replaces the list, withdraws every share answer and asks about the will again;
- any other path.

Re-answering `shares` clears all answers the moment it starts. So a changed applicability, sex, date, property, interest, mother or family-completeness answer replaces the earlier example everywhere it appeared, in the share section and in the will-dependent checklist route. Tests cover each fact (`whatsapp-inheritance.test.ts`).

The output always reads "Conditional illustration — not a verified entitlement or mutation order", lists every condition, and says that confirming the conditions does not make them verified. It also says it does not allocate plots, that partition and mutation are separate steps, and that neither a mutation nor the Jamabandi is final proof of ownership.

## 4. Website impact and remaining gaps

- **The website is unchanged.** Its family graph still uses the older `illustrateShares` (`packages/domain/src/shares.ts`), which needs a follow-up. It:
  - gives each widow a separate share (s. 10 Rule 1 says the widows share one);
  - does not apply Rule 4 inside a pre-deceased son's branch;
  - has no checks on applicability, will, sex, date or property type;
  - assumes the whole holding when no share is written.
- **Unresolved:**
  - which personal law applies is the person's statement only;
  - the Punjab/Haryana amendments to the Land Revenue Act were not each re-read for this pass;
  - the HSLSA checklist is old;
  - current office practice, forms, fees and timelines vary and are unverified;
  - no qualified person has reviewed any wording.
