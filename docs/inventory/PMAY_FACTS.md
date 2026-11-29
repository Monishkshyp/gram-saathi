# PMAY-G verified fact inventory

Official sources retrieved 29 November 2026. Eligibility uses the detailed Ministry reply of 3 December 2024 rather than conflicting exclusion wording in the 19 November summary. This table is generated from packages/domain/src/pmay-facts.ts.

| ID | Rule | Value | Status | Retrieved | Source |
|---|---|---|---|---|---|
| assist.plain | Unit assistance per house | ₹1,20,000 | official | 2026-11-29 | [PIB, Ministry of Rural Development — PMAY-G, 19 Nov 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713) |
| assist.hill | Unit assistance per house | ₹1,30,000 | official | 2026-11-29 | [PIB, Cabinet approval of PMAY-G 2024-25 to 2028-29, 9 Aug 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2043921) |
| toilet | Toilet support (SBM-G / convergence), separate from unit assistance | up to ₹12,000 | official | 2026-11-29 | [PIB, Ministry of Rural Development — PMAY-G, 19 Nov 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713) |
| mgnrega | MGNREGA unskilled labour for the house | up to 95 days; wage per PIB ₹90.95/day (state wage rates differ) | official | 2026-11-29 | [PIB, Ministry of Rural Development — PMAY-G, 19 Nov 2024](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2074713) |
| instalments.count | Instalment percentage split | Not verified in the available official reply; confirm applicable stages and amounts with the State/UT or block office | not-found | 2026-11-29 | [PIB, Lok Sabha written reply, 1 Apr 2025](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2117394) |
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

Reconciliation: refrigerator/landline criteria were removed. Specified motorised vehicles/farm equipment and the unirrigated-land cutoff remain exclusions. Income is per member; irrigated land includes equality. The tax input covers income OR professional tax.

Housing: pucca wall and/or roof, or more than two rooms, is filtered out. The semi-pucca input does not specify wall/roof materials and remains unknown pending official assessment. Removed-asset fields in older cases do not exclude.

Instalments: the April 2025 reply does not establish a percentage split. The earlier Assam draft URL returned 404 on retrieval; its timing claims were removed. Planner thirds remain explicitly illustrative; confirm the applicable stages locally. Screening is not official approval.
