/**
 * Static facts shown on the About page (/about).
 *
 * Every status here was checked against release `staging @ 59029ff` on 16 Dec 2026; the evidence for
 * each line is recorded in docs/evidence/ABOUT_PAGE.md. When a different release is
 * deployed (for example after PRs #97-#99), re-check and update this file and RELEASE together.
 */

export const RELEASE = {
  commit: "59029ff",
  liveSince: "13 Dec 2026",
  checked: "16 Dec 2026",
} as const;

export type Status = "live" | "team" | "test" | "plan" | "pend";

export const STATUS_LABEL: Record<Status, string> = {
  live: "In release",
  team: "Team-confirmed",
  test: "Tested",
  plan: "In progress",
  pend: "Pending",
};

export const FEATURES: { t: string; s: Status[]; d: string }[] = [
  { t: "Read a land record on the website", s: ["live", "test"], d: "Upload a photo or PDF; the AI proposes fields; nothing is saved until you confirm. Live-tested with invented papers on 29 Nov 2026 (earlier release)." },
  { t: "Review, correct and keep corrections", s: ["live", "test"], d: "Field-by-field confirmation; record numbers with “/” always flagged. Same live tests, 29 Nov 2026." },
  { t: "Family details and problems found", s: ["live", "test"], d: "Add family members; flags such as a deceased owner still on record, with plain next steps." },
  { t: "Record check for inheritance shares", s: ["live", "test"], d: "Replays a holding’s mutation chain with exact fractions. Covered by software tests; never says a record is legal or proven." },
  { t: "WhatsApp: photo to next step", s: ["live", "team"], d: "The bot code is in release 59029ff. Tested on a real phone on 12 Dec 2026 (team-reported, Meta test number). The team reports the number answering on 16 Dec 2026: availability only, not a fresh full journey, and not independently checked." },
  { t: "Delete a case or your whole account", s: ["live", "test"], d: "Account deletion was checked live on 29 Nov 2026: sign-in record, case, documents and stored file removed." },
  { t: "Housing-scheme screening (PMAY-G)", s: ["live", "test"], d: "Also in the app: eligibility and a money plan from official notices, worked out by fixed rules, not AI." },
  { t: "WhatsApp evaluation and better corrections", s: ["plan"], d: "Open pull request #97; not merged or deployed. Tested with mocks and invented examples only." },
  { t: "Haryana inheritance checklist and share illustration", s: ["plan"], d: "Open pull request #98 (builds on #97); not merged or deployed." },
  { t: "Website share calculator using the guarded rules", s: ["plan"], d: "Open pull request #99 (builds on #98): shows no share numbers unless the facts support them. Not merged or deployed." },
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
  ["Shares depend on facts", "Inheritance shares are conditional: they are only as good as the family facts given and the assumptions stated with them."],
  ["We don’t decide anything", "Gram Saathi does not certify ownership, validate wills or approve mutations. Those decisions belong to the revenue office and courts."],
  ["Unfinished priorities", "A real-document evaluation, review by a practising expert, and a formal legal and privacy review have not been completed."],
];

/** [statement as written on /privacy, what has actually checked it]. Restating the policy is not verification. */
export const PRIVACY: [string, string][] = [
  ["AI reads your papers only after you agree to the AI notice, and only when you ask.", "Checked by automated tests only."],
  ["Website documents are kept in a private store that only our server opens, after checking they are yours.", "Automated tests; a live upload and download on staging, 29 Nov 2026 (earlier release)."],
  ["You can delete one case, or your whole account, from inside the app.", "Account deletion checked once on staging, 29 Nov 2026 (earlier release). Case deletion: automated tests only."],
  ["Activity logs are kept up to 400 days and AI-usage counters up to 180 days.", "Automated tests only; the clean-up has not been run against live data."],
  ["WhatsApp chats are held in server memory, removed about 24 hours after the last message, or at once when you type “delete”.", "Automated tests; “delete” team-reported on a real phone, 12 Dec 2026. The 24-hour removal has not been observed live."],
];

export const CONTACT_EMAIL = "grahmsathi@gmail.com";
export const REPO_URL = "https://github.com/Monishkshyp/gram-saathi";
