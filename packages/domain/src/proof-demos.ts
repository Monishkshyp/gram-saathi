import { known, unread, type Chain, type InheritanceEntry } from "./proof.ts";

/** Synthetic demo chains (made-up people and villages) for the Khewat Proof Engine. */
const h = (over: Partial<InheritanceEntry> & Pick<InheritanceEntry, "id" | "mutationNo" | "deceasedId" | "family" | "recorded">): InheritanceEntry => ({
  kind: "inheritance",
  deathDate: known("2012-03-14"),
  entryDate: known("2012-08-02"),
  deceasedSex: known("male"),
  religion: known("hindu"),
  will: known(false),
  property: known("self"),
  ...over,
});

const ramFamily = [
  { id: "kamla", name: "Kamla Devi", relation: "widow" as const, alive: true },
  { id: "suresh", name: "Suresh", relation: "son" as const, alive: true },
  { id: "mahesh", name: "Mahesh", relation: "son" as const, alive: true },
  { id: "geeta", name: "Geeta", relation: "daughter" as const, alive: true },
];
const ramPeople = [{ id: "ram", name: "Ram Singh" }, ...ramFamily.map(({ id, name }) => ({ id, name }))];

export type ProofDemo = { id: string; title: string; titleHi: string; story: string; storyHi: string; chain: Chain };

export const PROOF_DEMOS: ProofDemo[] = [
  {
    id: "clean",
    title: "Clean inheritance",
    titleHi: "सही विरासत",
    story: "Ram Singh died in 2012. His widow, two sons and a daughter each got 1/4.",
    storyHi: "राम सिंह की 2012 में मृत्यु हुई। पत्नी, दो बेटों और बेटी को 1/4-1/4 मिला।",
    chain: {
      khewat: "112", village: "Demo Nagar", people: ramPeople, start: [{ personId: "ram", share: "1" }],
      entries: [h({ id: "m1", mutationNo: "4471", deceasedId: "ram", family: ramFamily,
        recorded: ramFamily.map((m) => ({ personId: m.id, share: known("1/4") })) })],
    },
  },
  {
    id: "daughter-left-out",
    title: "Daughter left out",
    titleHi: "बेटी का नाम छूटा",
    story: "Same family, but the mutation split the land between the widow and sons only.",
    storyHi: "वही परिवार, पर नामांतरण में ज़मीन सिर्फ़ पत्नी और बेटों में बाँटी गई।",
    chain: {
      khewat: "112", village: "Demo Nagar", people: ramPeople, start: [{ personId: "ram", share: "1" }],
      entries: [h({ id: "m1", mutationNo: "4471", deceasedId: "ram", family: ramFamily,
        recorded: [{ personId: "kamla", share: known("1/3") }, { personId: "suresh", share: known("1/3") }, { personId: "mahesh", share: known("1/3") }] })],
    },
  },
  {
    id: "predeceased-son",
    title: "Son died first",
    titleHi: "बेटे की पहले मृत्यु",
    story: "Hari Ram held 1/2 of the khewat. His son Vijay died before him; Vijay's widow and two children share Vijay's portion.",
    storyHi: "हरि राम के पास खेवट का 1/2 था। बेटा विजय उनसे पहले गुज़र गया; विजय का हिस्सा उसकी पत्नी और दो बच्चों में बँटता है।",
    chain: {
      khewat: "87", village: "Demo Nagar",
      people: [{ id: "hari", name: "Hari Ram" }, { id: "bhim", name: "Bhim Singh" }, { id: "santosh", name: "Santosh" }, { id: "vijay", name: "Vijay" }, { id: "rekha", name: "Rekha (Vijay's widow)" }, { id: "amit", name: "Amit" }, { id: "pooja", name: "Pooja" }],
      start: [{ personId: "hari", share: "1/2" }, { personId: "bhim", share: "1/2" }],
      entries: [h({ id: "m1", mutationNo: "5102", deceasedId: "hari", deathDate: known("2016-11-20"), entryDate: known("2017-02-10"),
        family: [
          { id: "santosh", name: "Santosh", relation: "son", alive: true },
          { id: "vijay", name: "Vijay", relation: "son", alive: false },
          { id: "rekha", name: "Rekha", relation: "son's widow", alive: true, via: "vijay" },
          { id: "amit", name: "Amit", relation: "grandson", alive: true, via: "vijay" },
          { id: "pooja", name: "Pooja", relation: "granddaughter", alive: true, via: "vijay" },
        ],
        recorded: [{ personId: "santosh", share: known("1/4") }, { personId: "rekha", share: known("1/12") }, { personId: "amit", share: known("1/12") }, { personId: "pooja", share: known("1/12") }] })],
    },
  },
  {
    id: "before-2005",
    title: "Death before 2005",
    titleHi: "2005 से पहले मृत्यु",
    story: "Old mutation from 1998. For agricultural land, state tenure law may have applied then, so this goes to an expert.",
    storyHi: "1998 का पुराना नामांतरण। तब खेती की ज़मीन पर राज्य का क़ानून लागू हो सकता था, इसलिए विशेषज्ञ देखें।",
    chain: {
      khewat: "112", village: "Demo Nagar", people: ramPeople, start: [{ personId: "ram", share: "1" }],
      entries: [h({ id: "m1", mutationNo: "2210", deceasedId: "ram", deathDate: known("1998-06-01"), entryDate: known("1998-12-15"), family: ramFamily,
        recorded: [{ personId: "kamla", share: known("1/3") }, { personId: "suresh", share: known("1/3") }, { personId: "mahesh", share: known("1/3") }] })],
    },
  },
  {
    id: "oversold",
    title: "Sold more than owned",
    titleHi: "हिस्से से ज़्यादा बेचा",
    story: "After a clean inheritance, Suresh (who held 1/4) sold 1/2 of the khewat to an outsider.",
    storyHi: "सही विरासत के बाद सुरेश (जिसके पास 1/4 था) ने खेवट का 1/2 किसी बाहरी को बेच दिया।",
    chain: {
      khewat: "112", village: "Demo Nagar", people: [...ramPeople, { id: "buyer", name: "Naresh Kumar (buyer)" }], start: [{ personId: "ram", share: "1" }],
      entries: [
        h({ id: "m1", mutationNo: "4471", deceasedId: "ram", family: ramFamily, recorded: ramFamily.map((m) => ({ personId: m.id, share: known("1/4") })) }),
        { kind: "sale", id: "m2", mutationNo: "4890", fromId: "suresh", toId: "buyer", share: known("1/2"), deedDate: known("2014-05-09"), entryDate: known("2014-07-21") },
      ],
    },
  },
  {
    id: "unknown",
    title: "Information missing",
    titleHi: "जानकारी अधूरी",
    story: "The date of death could not be read, and one share has not been checked against the paper yet.",
    storyHi: "मृत्यु की तारीख़ पढ़ी नहीं जा सकी, और एक हिस्सा अभी काग़ज़ से मिलाया नहीं गया।",
    chain: {
      khewat: "112", village: "Demo Nagar", people: ramPeople, start: [{ personId: "ram", share: "1" }],
      entries: [h({ id: "m1", mutationNo: "4471", deceasedId: "ram", deathDate: unread(), family: ramFamily,
        recorded: ramFamily.map((m, i) => ({ personId: m.id, share: i === 3 ? { value: "1/4", confirmed: false } : known("1/4") })) })],
    },
  },
];
