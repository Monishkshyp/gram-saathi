# Real staging journeys (synthetic data, real services)

Target: https://gram-saathi-staging.onrender.com (Render + real Supabase + real OpenAI). Account: synthetic `demo03@demo.gramsaathi.test`. The person signed in and back in by hand; every other step was a real request to the staging API from the signed-in browser session (cookies and CSRF header exactly as the app sends them). The invented jamabandi PDF was generated for the run and is stamped as a sample.

## Journey 1 — 29 Nov 2026 (UTC times)

| Time | Step | Result |
|---|---|---|
| 16:30:04 | AI consent read and granted | 200 |
| 16:30:05 | Case created ("Journey 1 (synthetic)") | 201 |
| 16:30:07 | Synthetic PDF uploaded to private storage | 201 |
| 16:30:27 | AI extraction (real OpenAI call) | 201 in 12.6 s; 13 fields; 9 checked fields all match the invented sample; owner and area correct |
| 16:30:27 | Land record before confirmation | 0 fields (nothing written without confirmation) |
| 16:30:30 | Fields confirmed | 200; land record 11 fields, all `confirmed` |
| 16:30:50 | Case details (deceased owner, applicant) | 200 |
| 16:30:52 | 3 family members saved | 201 ×3 |
| 16:30:52 | Money plan and housing answers saved | 200 ×2 |
| 16:31:00 | Contextual chat (streaming) | 200; 158 chunks; first token 4.9 s of 6.7 s; reply used the case facts and flagged the share discrepancy |
| ~16:31 | Issues screen (UI) | urgent: deceased owner on record; soon: name spelling mismatch |
| ~16:31 | Money screen (UI) | cost ₹3,30,000; support ₹1,99,000; gap ₹1,31,000 (checked by hand: 90k+140k+100k; PMAY 1.2L + MGNREGA 27k + toilet 12k + savings 40k) |
| ~16:31 | Approve screen (UI) | draft packet and checklist shown; not marked approved (family consents not given) |
| 16:31:33 | Snapshot, then logout | 200 `{revoked:true}`; `/api/me` 401 |
| 17:11:29 | Signed in again by hand; re-read everything | same case id; land 11 (all confirmed); family 3; documents 1; money savings 40000; conversation 1 with 2 messages; UI shows the case |

Limits: steps were driven through the API from the browser, not clicked one by one (the click-through is covered by the CI browser journey on a fake server). Packet approval was not exercised. One run only; journeys 2 and 3 are still to do.
