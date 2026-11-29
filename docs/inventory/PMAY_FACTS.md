# PMAY-G fact table (generated from `apps/web/src/lib/case/pmay-facts.ts`)

Last checked 2026-11-29 against official pages only. **official** = stated on the cited page; **unconfirmed** = only in older/draft guidance, shown as a caution, never a rejection; **not-found** = no official source found, so the app labels it illustrative.

| id | rule | value | jurisdiction | effective | status | source |
|---|---|---|---|---|---|---|
| assist.plain | Unit assistance per house | ₹1,20,000 | Plain areas | 2024-08-09 | official | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713 |
| assist.hill | Unit assistance per house | ₹1,30,000 | North-Eastern States, Himachal Pradesh, Uttarakhand, UT of J&K, UT of Ladakh | 2024-08-09 | official | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2043921 |
| toilet | Toilet support (SBM-G / convergence), separate from unit assistance | up to ₹12,000 | All | 2024-11-19 | official | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713 |
| mgnrega | MGNREGA unskilled labour for the house | up to 95 days; wage per PIB ₹90.95/day (state wage rates differ) | All | 2024-11-19 | official | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713 |
| instalments.count | Number of instalments | Official sources say assistance is paid in stages (a Sept 2025 official document mentions 'three installments'); the 2nd Draft Guideline says each State/UT decides the number and amounts, and the last instalment must be paid after completion | State-decided | unknown | not-found | https://rural.assam.gov.in/sites/default/files/Draft%20Guideline%20PMAY-G_0.pdf |
| excl.kcc | Excluded: Kisan Credit Card with credit limit | ₹50,000 or above | All | 2024-11-19 | official | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713 |
| excl.govt | Excluded: government employee in the household | any | All | 2024-11-19 | official | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713 |
| excl.enterprise | Excluded: non-agricultural enterprise | owned/registered (PIB: 'non-agricultural enterprises'; draft says 'registered') | All | 2024-11-19 | official | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713 |
| excl.income | Excluded: monthly household income over | ₹15,000 (raised from ₹10,000) | All | 2024-11-19 | official | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713 |
| excl.tax | Excluded: pays income tax | any | All | 2024-11-19 | official | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713 |
| excl.fridge | Excluded: owns a refrigerator | any | All | 2024-11-19 | official | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713 |
| excl.landline | Excluded: owns a landline phone | any | All | 2024-11-19 | official | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713 |
| excl.irrigated | Excluded: irrigated land | more than 2.5 acres (strictly more) | All | 2024-11-19 | official | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713 |
| excl.rooms | Eligible houses: zero, one or two rooms with kutcha walls and roof (SECC 2011) | excluded if pucca or more than 2 rooms | All | 2024-11-19 | official | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713 |
| removed.twowheeler | Removed criteria: fishing boat and motorised two-wheeler ownership | no longer excludes | All | 2024-11-19 | official | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713 |
| excl.motor34 | Motorised 3/4-wheeler ownership | listed in the older draft; NOT confirmed in the Nov 2024 summary | All | unknown | unconfirmed | https://rural.assam.gov.in/sites/default/files/Draft%20Guideline%20PMAY-G_0.pdf |
| excl.farmequip | Mechanised 3/4-wheeler farm equipment | listed in the older draft; NOT confirmed in the Nov 2024 summary | All | unknown | unconfirmed | https://rural.assam.gov.in/sites/default/files/Draft%20Guideline%20PMAY-G_0.pdf |
| excl.unirrigated | 5 acres or more of land (older draft: irrigated for two crop seasons / with equipment) | listed in the older draft; NOT confirmed in the Nov 2024 summary | All | unknown | unconfirmed | https://rural.assam.gov.in/sites/default/files/Draft%20Guideline%20PMAY-G_0.pdf |
| funding | Centre:State cost sharing (not used for the beneficiary's amount) | NE and Himalayan States 90:10, other States 60:40, UTs without legislature 100% Centre | State-wise | 2025-04-01 | official | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2117394 |

## Findings and uncertainties
- Unit assistance ₹1.20 lakh (plain) / ₹1.30 lakh (NE states, HP, Uttarakhand, J&K, Ladakh): PIB 9 Aug 2024 and 19 Nov 2024.
- **Instalment split: no official percentage found.** PIB/Lok Sabha pages say only that payment is in instalments; the (undated) 2nd Draft Guideline says each State decides the number and amounts and the last is paid after completion (section 5.7.1), first within 7 working days of sanction (5.4.1), completion within 18 months (5.6.2). An Odisha district document (older, scheme-era) shows four instalments (20k/35k/45k/30k): evidence that the split is state-specific. The app's equal thirds are labelled illustrative.
- PIB 19 Nov 2024 confirms exclusions were cut from 13 to 10, the fishing boat/motorised two-wheeler rule was removed and income raised to ₹15,000/month. It lists KCC ≥₹50,000, government employees, non-agricultural enterprises, income over ₹15,000 or income-tax payers, and households owning refrigerators, landline phones or irrigated land over 2.5 acres. It does NOT list all ten criteria individually: motorised 3/4-wheeler, mechanised farm equipment and the 5-acre rule are therefore treated as unconfirmed cautions. **Open question for MK or the gram panchayat:** the full current list of ten.
- The income rule: PIB says household 'monthly income over ₹15,000'; the app tests the highest-earning member (the earlier guideline's wording). Not resolved by the sources.
- Professional tax appears in the draft only; the app's "pays income tax" follows PIB.
- The pmayg.nic.in / pmayg.dord.gov.in Framework PDF could not be fetched from this environment (client error), so the Framework itself was not read directly.
