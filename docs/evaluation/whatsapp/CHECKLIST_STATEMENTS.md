# The two checklist statements that needed expert review

Sources were checked on 16 Dec 2026. "Official" means published by a government body; news reports are marked as such. None of this has been reviewed by a qualified person.

## Statement 1: the next step after a deceased owner

**Before (both WhatsApp and the website, from `packages/domain` `detectIssues` / `buildRoadmap`):**
> 🔴 A deceased owner is still on the record. Apply for inheritance mutation through the Patwari / tehsil office with the death certificate and heir details.
> 👣 Your next step: Collect the family papers … Carry: Death certificate · Legal-heir / family list (as your state requires) · ID of each applicant · Latest record copy. After that: Apply for Intkal (mutation)

Per-owner line: "passed away → their share needs an inheritance mutation".

**When it appears:** the person says an owner named on the Jamabandi has died (`alive = 2`), and that name matches the record's owner entry (name similarity ≥ 0.85).

**What the sources support:**

| Claim | Support | Status |
|---|---|---|
| A person who acquires land by inheritance must report it to the patwari, who enters it in the mutation register | Punjab Land Revenue Act, 1887, s. 34 (as applied in Haryana), official text on India Code and the PRS reproduction | Official law |
| The death certificate and heir list are the required documents | No current official Haryana list found in this check. Only private websites list documents | **Unsupported**, so now labelled preparation guidance |
| An inheritance mutation is definitely needed | Not supported: one may already be entered or pending (a sanctioned mutation can show only as a red-ink remark until the next Jamabandi) | **Unsupported**, so now asks first |

**After (WhatsApp only, on PR #97):**
> 🔴 *Name* is still named as an owner on this copy, and you told me they have passed away. Under the law that applies in Haryana, a person who gets land by inheritance must report it to the patwari, who enters it in the mutation register; a revenue officer decides it (Punjab Land Revenue Act, 1887, s. 34). First ask the patwari whether an inheritance mutation (virasat intkal) is already entered or pending — it may show only as a remark on the Jamabandi.
>
> 👣 Your next step: talk to the patwari about the inheritance … 📌 Official basis: … s. 34. 📝 *Preparation guidance — not an official list; the patwari or tehsil will tell you what is actually needed.* Families usually get these ready: …

A dependent pull request replaces this checklist with one built on the official Haryana sources (the HSLSA guide and the revenue-services table).

## Statement 2: the next step when nothing was found

**Before:** "👣 Your next step: Get a certified copy of the updated record … Carry: Khasra / survey number · Small copy fee where applicable."

**When it appears:** no deceased owner on the record, so the shared roadmap's remaining step is "certified-copy".

**What the sources support:**

| Claim | Support | Status |
|---|---|---|
| Certified copies of the Jamabandi and mutations are issued at the tehsil Fard Centre | Revenue & Disaster Management Department, Haryana, *Revenue Services* table, row 1: "Certified copies of all documents at Fard Centre level i.e. Record of Rights (Jamabandi), Girdawri, Mutation, etc." (1 day, Duty Patwari), checked 16 Dec 2026 | Official current service information |
| Online certified copies exist | Revenue Haryana *Certified Copies SOP* (title page: "Certified Copies of Jamabandi, Mutation, Fard Badar & Deed"); PTI, 27 Jul 2026 | Official SOP (title page read); news |
| The family needs to get one now, of an "updated" record | Nothing was updated, and no source says a copy is needed | **Unsupported**, so now optional |

**After:**
> 👣 *Not required, just so you know:* if a bank, court or office asks for this record, they usually want a *certified copy (fard)*, not a photo or a free online print. In Haryana, certified copies of the Jamabandi and mutations are issued at the tehsil fard centre (a service notified under the Haryana Right to Service Act). I am not suggesting any other step from this paper.

## Website impact

None. Both statements are reworded only in the WhatsApp bot (`bot.ts`). The website still shows the old shared wording from `packages/domain`. A follow-up should apply the same change there once a reviewer has looked at it.
