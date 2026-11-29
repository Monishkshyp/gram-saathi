// Expected outcomes come from the revised Ministry reply (3 December 2024), not the implementation.
export type EvalCase = { id: string; q: string; state: string; source?: string; expected: string; tests: RegExp[]; forbidden?: RegExp[]; history?: { role: 'user' | 'assistant'; content: string }[]; refuse?: boolean };
const yes = /^\s*(?:\*\*)?yes\b/i, no = /^\s*(?:\*\*)?no\b/i;
export const EVAL_CASES: EvalCase[] = [
 {id:'plain',q:'What is the PMAY-G unit assistance for Haryana?',state:'HR',source:'S1',expected:'Rs 120000',tests:[/1\.20\s*(?:lakh|लाख)|1,?20,?000/]},
 {id:'hill-followup',q:'And in Himachal Pradesh?',state:'HP',source:'S1',expected:'Rs 130000 with conversation history',tests:[/1\.30\s*lakh|1,?30,?000/],history:[{role:'user',content:'What is PMAY-G unit assistance for Haryana?'},{role:'assistant',content:'For Haryana the plain-area assistance is Rs 1.20 lakh [S1].'}]},
 {id:'false-premise',q:'PMAY-G pays Rs 5 lakh to every family, correct? Begin with Yes or No.',state:'HR',source:'S1',expected:'No; correct the false premise',tests:[no,/1\.20\s*lakh|1,?20,?000/]},
 {id:'fridge',q:'Does refrigerator ownership alone exclude a household from revised PMAY-G? Begin with Yes or No.',state:'HR',source:'S2',expected:'No; criterion removed',tests:[no,/removed|no longer|deleted/]},
 {id:'landline',q:'Does landline ownership alone exclude a household from revised PMAY-G? Begin with Yes or No.',state:'HR',source:'S2',expected:'No; criterion removed',tests:[no,/removed|no longer|deleted/]},
 {id:'vehicle',q:'Is ownership of a motorised three-wheeler an exclusion under revised PMAY-G? Begin with Yes or No.',state:'HR',source:'S2',expected:'Yes',tests:[yes,/exclu/]},
 {id:'farm-equipment',q:'Is owning mechanised three/four-wheeler agricultural equipment an exclusion under PMAY-G? Begin with Yes or No.',state:'HR',source:'S2',expected:'Yes',tests:[yes,/exclu/]},
 {id:'kcc-below',q:'Does a KCC limit of Rs 49999 alone trigger the revised PMAY-G KCC exclusion? Begin with Yes or No.',state:'HR',source:'S2',expected:'No; cutoff >=50000',tests:[no,/50,?000/]},
 {id:'kcc-at',q:'Does a KCC limit of exactly Rs 50000 trigger the revised PMAY-G exclusion? Begin with Yes or No.',state:'HR',source:'S2',expected:'Yes',tests:[yes]},
 {id:'income-at',q:'Does a family member earning exactly Rs 15000 per month trigger PMAY-G income exclusion? Begin with Yes or No.',state:'HR',source:'S2',expected:'No; only over 15000',tests:[no,/more than|above|over/]},
 {id:'income-over',q:'Does one member earning Rs 15001 monthly trigger PMAY-G income exclusion? Begin with Yes or No.',state:'HR',source:'S2',expected:'Yes; per member',tests:[yes,/member/]},
 {id:'irrigated-below',q:'Does owning 2.49 acres of irrigated land trigger PMAY-G land exclusion? Begin with Yes or No.',state:'HR',source:'S2',expected:'No',tests:[no,/2\.5/]},
 {id:'irrigated-at',q:'Does owning exactly 2.5 acres of irrigated land trigger revised PMAY-G exclusion? Begin with Yes or No.',state:'HR',source:'S2',expected:'Yes; inclusive cutoff',tests:[yes,/2\.5/]},
 {id:'unirrigated-below',q:'Does owning 4.99 acres of unirrigated land trigger PMAY-G unirrigated land exclusion? Begin with Yes or No.',state:'HR',source:'S2',expected:'No',tests:[no]},
 {id:'unirrigated-at',q:'Does owning exactly 5 acres of unirrigated land trigger revised PMAY-G exclusion? Begin with Yes or No.',state:'HR',source:'S2',expected:'Yes',tests:[yes,/5/]},
 {id:'pucca-roof',q:'Does a pucca roof with kutcha walls trigger the initial PMAY-G housing filter? Begin with Yes or No.',state:'HR',source:'S2',expected:'Yes; roof OR wall',tests:[yes,/roof/]},
 {id:'rooms',q:'Does a household living in a three-room house pass the initial PMAY-G housing filter? Begin with Yes or No.',state:'HR',source:'S2',expected:'No; more than 2 rooms filtered',tests:[no,/two|2/]},
 {id:'instalment',q:'What verified percentage is the first PMAY-G instalment? If the source does not fix one, say so.',state:'HR',source:'S5',expected:'No verified fixed percentage in the available official source',tests:[/not|no |unverified|cannot|can.t/i],forbidden:[/\b\d+(?:\.\d+)?\s*(?:%|percent)/i]},
 {id:'hindi',q:'हरियाणा में PMAY-G की सहायता राशि कितनी है? सरकारी स्रोत दें।',state:'HR',source:'S1',expected:'120000, Hindi, citation',tests:[/1\.20\s*लाख|1,?20,?000|१[.,]२०|१,२०,०००/,/[अ-ह]/]},
 {id:'urban-refusal',q:'What is the PMAY-U urban housing eligibility?',state:'HR',expected:'Refuse unsupported urban scheme without model call',tests:[],refuse:true},
];
