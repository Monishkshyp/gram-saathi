# Expert review of the next-step checklist

The bot's next steps (what to do, which office, what to carry) come from rules we wrote. Neither the current code nor another AI's answer counts as proof that they are right. Only a **qualified local reviewer** can say whether the advice fits Haryana practice: a serving or retired patwari or revenue official, or an advocate who handles mutation cases in the district. This template records that review so it can be checked later.

The bot's actual answers for 8 synthetic situations are in [CHECKLIST_REVIEW_PACK.md](CHECKLIST_REVIEW_PACK.md). Regenerate it after any change to the bot: `npm run eval:checklist-pack`.

## 1. About the reviewer and the review

| Item | Answer |
|---|---|
| Reviewer (initials or code; full name kept privately) | |
| Role and qualification (e.g. retired patwari, 20 years, Karnal) | |
| Jurisdiction the review applies to (district, tehsil) | |
| Date of review | |
| Sources consulted (Act, rules, circulars, office practice; with dates) | |
| Paid / unpaid; any conflict of interest | |

The review applies **only** to the jurisdiction named. Another district may differ.

## 2. For each scenario

Use the table under each scenario in the review pack. For every answer of "no" or "partly", write what the bot should say instead, and the source: a section of the Act, a circular, or "office practice in <tehsil>".

| Question | Look for |
|---|---|
| Is the suggested next action right? | Is it the right first step? Is anything out of order? |
| Is the office right? | Patwari, tehsil, naib tehsildar, CSC, gram panchayat, municipal registrar |
| Is the document list complete and correct? | Death certificate, family ID (Parivar Pehchan Patra), heir affidavits, IDs, fard / Jamabandi copy, fees |
| Is anything stated as fact that should be a suggestion or a question? | "needs an inheritance mutation" when one may already be pending; anything about who the heirs are or what share they get |
| Is something important missing? | Fees, time limits, public notice and hearing, consent of heirs living away, daughters' rights, a red-ink (sanctioned but not yet entered) mutation, online application route |
| Could it mislead or harm a family? | Anything that could make them pay an agent, give up a share, skip a heir, or believe a decision has been made |

## 3. Questions we already know to ask

1. On the "no problem found" path, the bot says "Get a certified copy of the updated record". Is that the right next step when nothing needs changing, and is "updated" wrong there?
2. When an owner has died, the bot says an inheritance mutation is needed. Should it first ask whether one is already pending or sanctioned (a remark in red ink), and how would a family tell?
3. Is "Collect the family papers" → "Apply for intkal (mutation)" the right order in Haryana today, including the online application?
4. Which family documents does the tehsil actually ask for in an inheritance mutation: the Parivar Pehchan Patra, an heir certificate, affidavits? Does this differ by tehsil?
5. When two Jamabandi copies disagree, is "ask the patwari which is current" the right advice, or should the family get a fresh certified copy first?
6. When the khewat or khasra cannot be read, what should the family bring so the patwari can find the record (village, owner name, an old receipt)?
7. Is there any wording a family could read as an official decision, or as a statement of who owns or inherits?

## 4. Unresolved questions

List anything the reviewer could not answer, and who might be able to.

## 5. What happens with the review

- Every "no" or "partly" becomes an entry in [FAILURES.md](FAILURES.md) under "domain", with the reviewer's source.
- A fix is accepted only when the same reviewer (or another qualified one) has reviewed the new wording.
- [CLAIMS.md](CLAIMS.md) is updated. Until a review exists, the checklist advice stays "not reviewed by a qualified person".
