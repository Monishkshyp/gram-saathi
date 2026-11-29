# PMAY-G verified fact inventory

Retrieved 29 November 2026. Eligibility uses the detailed Ministry of Rural Development reply of 3 December 2024, which supersedes conflicting exclusion wording in the 19 November summary for the revised FY2024–29 phase. Values below are generated from packages/domain/src/pmay-facts.ts.

| ID | Rule | Value | Status | Retrieved | Source |
|---|---|---|---|---|---|
| assist.plain | Unit assistance per house | ₹1,20,000 | official | 2026-11-29 | [PIB, Ministry of Rural Development — PMAY-G, 19 Nov 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713) |
| assist.hill | Unit assistance per house | ₹1,30,000 | official | 2026-11-29 | [PIB, Cabinet approval of PMAY-G 2024-25 to 2028-29, 9 Aug 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2043921) |
| toilet | Toilet support (SBM-G / convergence), separate from unit assistance | up to ₹12,000 | official | 2026-11-29 | [PIB, Ministry of Rural Development — PMAY-G, 19 Nov 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713) |
| mgnrega | MGNREGA unskilled labour for the house | up to 95 days; wage per PIB ₹90.95/day (state wage rates differ) | official | 2026-11-29 | [PIB, Ministry of Rural Development — PMAY-G, 19 Nov 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713) |
| instalments.count | Number of instalments | Official sources say assistance is paid in stages (a Sept 2025 official document mentions 'three installments'); the 2nd Draft Guideline says each State/UT decides the number and amounts, and the last instalment must be paid after completion | not-found | 2026-11-29 | [PMAY-G 2nd Draft Guideline (Ministry of Rural Development, hosted by Assam Rural Development; undated draft)](https://rural.assam.gov.in/sites/default/files/Draft%20Guideline%20PMAY-G_0.pdf) |
| excl.kcc | Excluded: Kisan Credit Card with credit limit | ₹50,000 or above | official | 2026-11-29 | [PIB, Ministry of Rural Development, Lok Sabha reply, 3 Dec 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2080091) |
| excl.govt | Excluded: government employee in the household | any | official | 2026-11-29 | [PIB, Ministry of Rural Development — PMAY-G, 19 Nov 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713) |
| excl.enterprise | Excluded: government-registered non-agricultural enterprise | any | official | 2026-11-29 | [PIB, Ministry of Rural Development, Lok Sabha reply, 3 Dec 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2080091) |
| excl.income | Excluded: any family member earns per month | more than ₹15,000 | official | 2026-11-29 | [PIB, Ministry of Rural Development, Lok Sabha reply, 3 Dec 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2080091) |
| excl.tax | Excluded: income tax or professional tax payment | any | official | 2026-11-29 | [PIB, Ministry of Rural Development, Lok Sabha reply, 3 Dec 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2080091) |
| excl.fridge | Removed: refrigerator ownership | does not exclude | official | 2026-11-29 | [PIB, Ministry of Rural Development, Lok Sabha reply, 3 Dec 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2080091) |
| excl.landline | Removed: landline ownership | does not exclude | official | 2026-11-29 | [PIB, Ministry of Rural Development, Lok Sabha reply, 3 Dec 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2080091) |
| excl.irrigated | Excluded: irrigated land | 2.5 acres or more | official | 2026-11-29 | [PIB, Ministry of Rural Development, Lok Sabha reply, 3 Dec 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2080091) |
| excl.rooms | Eligible houses: zero, one or two rooms with kutcha walls and roof (SECC 2011) | excluded if pucca wall and/or roof, or more than 2 rooms | official | 2026-11-29 | [PIB, Ministry of Rural Development — PMAY-G, 19 Nov 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713) |
| removed.twowheeler | Removed criteria: fishing boat and motorised two-wheeler ownership | no longer excludes | official | 2026-11-29 | [PIB, Ministry of Rural Development — PMAY-G, 19 Nov 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713) |
| excl.motor34 | Excluded: motorised three/four-wheeler ownership | any | official | 2026-11-29 | [PIB, Ministry of Rural Development, Lok Sabha reply, 3 Dec 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2080091) |
| excl.farmequip | Excluded: mechanised three/four-wheeler agricultural equipment | any | official | 2026-11-29 | [PIB, Ministry of Rural Development, Lok Sabha reply, 3 Dec 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2080091) |
| excl.unirrigated | Excluded: unirrigated land | 5 acres or more | official | 2026-11-29 | [PIB, Ministry of Rural Development, Lok Sabha reply, 3 Dec 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2080091) |
| funding | Centre:State cost sharing (not used for the beneficiary's amount) | NE and Himalayan States 90:10, other States 60:40, UTs without legislature 100% Centre | official | 2026-11-29 | [PIB, Lok Sabha written reply, 1 Apr 2025](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2117394) |

Reconciliation: refrigerator and landline criteria were removed; motorised three/four-wheelers, specified farm equipment and the unirrigated-land threshold remain exclusions. The income test concerns any member, not aggregate household income. The irrigated cutoff includes equality. The tax input covers income OR professional tax.

Housing: pucca wall and/or roof or more than two rooms is filtered out. The current semi-pucca input does not specify wall/roof materials, so it remains unknown pending official assessment; no approval is inferred. Removed-asset fields in older saved cases are ignored for exclusion.

Instalment splits remain illustrative. Draft timing guidance is marked draft; no fixed first-instalment percentage is asserted. Screening is not approval or verification of beneficiary-list inclusion.
