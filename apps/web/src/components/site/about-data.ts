/**
 * Static facts shown on the About page (/about).
 *
 * Every status here was checked against release `staging @ 98fc3ed` (live from 16 Dec 2026, 13:26 UTC; it includes
 * PRs #97-#101) on 16 Dec 2026; the evidence for each line is recorded in docs/evidence/ABOUT_PAGE.md. When a different
 * release is deployed, re-check and update this file, RELEASE and the test counts in About.tsx together.
 * 22 Dec 2026: same release; added the team's WhatsApp checks on a real phone (16 Dec, invented record; 20 Dec) and
 * the first real record tried by the team (19-20 Dec, one Haryana Jamabandi, family's agreement). No code changes.
 */

export const RELEASE = {
  commit: "98fc3ed",
  liveSince: "16 Dec 2026",
  checked: "22 Dec 2026",
} as const;

export type Status = "live" | "team" | "test" | "plan" | "pend";

export const STATUS_LABEL: Record<Status, string> = {
  live: "In release",
  team: "Team-confirmed",
  test: "Tested",
  plan: "In progress",
  pend: "Pending",
};

const REAL_RECORD = "Also tried by the team on 19–20 Dec 2026 with one real Haryana Jamabandi from a team member’s family, used with their agreement";
const WA_LIVE = "Checked by the team on a real phone after this release went live: on 16 Dec 2026 with an invented record (photo, every record number, family, checklist, shares and delete, recorded for our demo video) and on 20 Dec 2026 with one real Haryana Jamabandi from a team member’s family, used with their agreement. Not independently checked.";

export const FEATURES: { t: string; s: Status[]; d: string }[] = [
  { t: "Read a land record on the website", s: ["live", "test"], d: "Upload a photo or PDF; the AI proposes fields; nothing is saved until you confirm. Live-tested with invented papers on 29 Nov 2026 (earlier release). " + REAL_RECORD + ": every field the AI read matched the paper. One record is not an accuracy figure." },
  { t: "Review, correct and keep corrections", s: ["live", "test"], d: "Field-by-field confirmation on the website; record numbers with “/” always flagged. Same live tests, 29 Nov 2026 (earlier release)." },
  { t: "Family details and problems found", s: ["live", "test", "team"], d: "Add family members; flags such as a deceased owner still on record, with plain next steps. " + REAL_RECORD + "." },
  { t: "Record check for inheritance shares", s: ["live", "test"], d: "Replays a holding’s mutation chain with exact fractions. Covered by software tests; never says a record is legal or proven. " + REAL_RECORD + "; the team reports it worked as expected." },
  { t: "Website share example, only when the facts support it", s: ["live", "test"], d: "Shows a conditional share example for one narrow stated case only; otherwise no numbers, with the reason. Checked on 12 invented cases, then live on staging on 16 Dec 2026 with the sample family (guest mode, nothing saved): numbers appeared only once every condition was answered, and a will, ancestral land, a woman’s property, a death before 9 Sep 2005, an incomplete family list or the Act not applying each removed them." },
  { t: "WhatsApp: photo to next step", s: ["live", "test", "team"], d: "Every record number is put to you to check, one at a time; you can correct numbers, names, area, village and share by typing; the checklist shows what it is based on. Chats are now kept encrypted in our database, so a chat can continue after the server sleeps or restarts. Automated tests with invented readings. " + WA_LIVE + " On the real record, every field the bot read matched the paper." },
  { t: "WhatsApp: Haryana inheritance checklist", s: ["live", "test", "team"], d: "Separates what Haryana’s published guide lists, what is useful to keep ready, and what to confirm with the office; type “sources” to see them. Wording is a design preview, not reviewed by a legal or revenue expert. " + WA_LIVE },
  { t: "Delete a case or your whole account", s: ["live", "test"], d: "Account deletion was checked live on 29 Nov 2026 (earlier release): sign-in record, case, documents and stored file removed." },
  { t: "Housing-scheme screening (PMAY-G)", s: ["live", "test"], d: "Also in the app: eligibility and a money plan from official notices, worked out by fixed rules, not AI." },
  { t: "Real-document evaluation method", s: ["live", "plan"], d: "The tools to measure reading, correction and checklist quality are in the release and run on invented data. No formal real-document evaluation yet; the team has tried one real record (above)." },
];

const NOT_RECHECKED = "Contents checked during our team’s research. Our automated checking environment could not connect to this website, so it did not recheck them; that is a limit of where it ran from, not a sign the source is invalid.";

export const SOURCES: { t: string; st: [Status, string]; url: string; lbl: string; more: string[] }[] = [
  {
    t: "Haryana State Legal Services Authority guide",
    st: ["test", "Link checked 16 Dec 2026"],
    url: "https://cdnbbsr.s3waas.gov.in/s3100d9f30ca54b18d14821dc88fea0631/uploads/2022/06/2022062983.pdf#page=126",
    lbl: "Older official guidance, not an exhaustive current checklist.",
    more: [
      "A Hindi guide to public services for paralegal volunteers. PDF page 126 (printed page 123) is the application form for getting a mutation (intkal) sanctioned, with a checklist of papers by type of mutation.",
      "For inheritance it lists a copy of the will and the death certificate, or the death certificate with an application listing the heirs. PDF page 127 is the form to request a copy of the Jamabandi or a mutation.",
      "The file dates from 2015 (last modified 2017). Current requirements may differ; check with the tehsil.",
    ],
  },
  {
    t: "Haryana mutation-status service",
    st: ["team", "Checked in team research"],
    url: "https://revenueharyana.gov.in/Home/CheckMutationAndRegistry/?tab=status",
    lbl: "A Haryana lookup for the status of a mutation. The page itself says the information shown is not a certified document for legal, judicial or official proceedings.",
    more: ["Useful for following up on a mutation you have applied for. What it displays is not proof for legal, court or official use.", NOT_RECHECKED],
  },
  {
    t: "Certified-copy SOP",
    st: ["team", "Checked in team research"],
    url: "https://revenueharyana.gov.in/User_Manual/Certified%20Copies_SOP.pdf",
    lbl: "How to obtain certified copies of a Jamabandi, mutation, deed or Fard Badar. It is not a procedure for inheritance applications.",
    more: ["Use it to get certified copies of records before an office visit. It does not describe how to apply for an inheritance mutation.", NOT_RECHECKED],
  },
];

export const LIMITS: [string, string][] = [
  ["AI can misread", "Record numbers, names and unclear or damaged pages can be read wrongly, even when the AI seems sure. Always compare with the paper."],
  ["Share examples are narrow and conditional", "Numbers appear only for one stated case (Haryana, a man who died on or after 9 Sep 2005, no will, his own land, a complete simple family). They depend on the facts given. No numbers does not mean anyone has no right to inherit."],
  ["We don’t decide anything", "Revenue officers decide whether to record a mutation, and a mutation does not decide ownership. Disputes about ownership, heirs or a will go to a civil court. Gram Saathi does not certify ownership, validate wills or approve mutations."],
  ["Unfinished priorities", "A real-document evaluation (one real record tried so far), review of the checklist by a qualified local expert, and a formal legal and privacy review have not been completed."],
];

/** [statement as written on /privacy, what has actually checked it]. Restating the policy is not verification. */
export const PRIVACY: [string, string][] = [
  ["AI reads your papers only after you agree to the AI notice, and only when you ask.", "Checked by automated tests only."],
  ["Website documents are kept in a private store that only our server opens, after checking they are yours.", "Automated tests; a live upload and download on staging, 29 Nov 2026 (earlier release)."],
  ["You can delete one case, or your whole account, from inside the app.", "Account deletion checked once on staging, 29 Nov 2026 (earlier release). Case deletion: automated tests only."],
  ["Activity logs are kept up to 400 days and AI-usage counters up to 180 days.", "Automated tests only; the clean-up has not been run against live data."],
  ["WhatsApp chats are kept encrypted in the database so they survive a server restart; they are not used after 24 hours from the last message and are deleted at the next check, or at once when you type “delete”.", "Automated tests (incl. a restart and the 24-hour expiry). The restart case was reported on staging, 16 Dec 2026; the 24-hour removal has not been observed live."],
];

export const CONTACT_EMAIL = "grahmsathi@gmail.com";
export const REPO_URL = "https://github.com/Monishkshyp/gram-saathi";
