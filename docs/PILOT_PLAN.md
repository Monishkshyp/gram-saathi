# Pilot plan — PROPOSED, not started (issue #62)

Nothing here has happened. No partner, village or user has agreed to anything. This describes how we would learn whether Gram Saathi helps, safely, after the hackathon.

## Goal
Find out whether a supervised helper can use Gram Saathi to prepare a family for an inheritance mutation (intkal) and a PMAY-G application with fewer wasted visits and fewer paperwork mistakes, without harming anyone through a wrong answer.

## Preconditions (must be done first)
1. A legal and privacy review of the consent, retention and deletion design (issue #67).
2. A named partner who would supervise: a panchayat or common service centre, or a legal-aid group. We would ask; we have not.
3. Written consent from each family, in their language, saying what is stored, who sees it, and how to delete it.
4. Redaction rule: no Aadhaar, bank or OTP numbers enter the system; staff check this at upload.
5. A human reviewer (the helper, with a patwari or lawyer available) reads every output before it is used.

## Shape
- **Small and supervised:** a handful of volunteer families in one area, sessions with a helper present. The number is a decision for the partner and an ethics check, not a target we claim today.
- **Hindi and English only,** PMAY-G only, one state at first.
- **Real documents, handled under consent,** never used to train anything.
- **A stop rule:** pause immediately if any output is found to be wrong in a way that could mislead a family.

## What we would measure (defined before we start)
| Question | Measure |
|---|---|
| Does it read real papers correctly? | Share of extracted fields the helper had to correct, by field type |
| Does it find real problems? | Issues the helper agrees are real vs false alarms and missed issues |
| Are the answers safe? | Number of wrong or unsupported statements found in review (target: zero uncorrected) |
| Does it save effort? | Helper's estimate of time to prepare the packet, compared with their usual way |
| Do families understand it? | Whether the family can explain the next step back in their own words |
| Is it trusted and wanted? | Helper and family feedback in their own words; would they use it again |

We would publish the results either way, including failures.

## Risks and how we would handle them
- **Wrong rule or misread document:** human review, stop rule, source links, deterministic calculations.
- **Privacy harm:** consent, private storage, deletion on request, no data shared with the partner beyond the case itself.
- **Over-trust:** the app already says outputs are guidance, not legal advice; the helper repeats this.
- **Cost:** AI spend is capped per user and in total.
- **Connectivity and device limits:** test on the helper's phone and on a throttled connection first.

## What we need from a partner
A place and a supervising person, a few volunteer families, and an agreement on who may see what. We offer the tool, support, and a written report.

## Timeline (proposal)
After the hackathon and exams: review and partner conversation, then a short supervised trial, then a written report and a decision to stop, fix or expand.
