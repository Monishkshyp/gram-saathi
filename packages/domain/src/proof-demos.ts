import { known, unread, type Chain, type InheritanceEntry, type PartitionEntry, type Val } from "./proof.ts";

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

const brothers = [{ id: "jagdish", name: "Jagdish" }, { id: "ramesh", name: "Ramesh" }, { id: "dinesh", name: "Dinesh" }];
const part = (parcels: { personId: string; area: Val<string> }[]): PartitionEntry => ({
  kind: "partition", id: "p1", mutationNo: "6120", partitionDate: known("2019-04-15"), entryDate: known("2019-06-03"), parcels,
});
const twoBrothers = (parcels: { personId: string; area: Val<string> }[]): Chain => ({
  khewat: "204", village: "Demo Nagar", people: brothers.slice(0, 2), area: known("8K-0M"),
  start: [{ personId: "jagdish", share: "1/2" }, { personId: "ramesh", share: "1/2" }],
  entries: [part(parcels)],
});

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
  {
    id: "partition-ok",
    title: "Partition adds up",
    titleHi: "बँटवारा सही",
    story: "Two brothers each held an undivided 1/2 of an 8K-0M khewat. The partition gave each a separate 4K-0M parcel.",
    storyHi: "दो भाइयों के पास 8K-0M खेवट का 1/2-1/2 अविभाजित हिस्सा था। बँटवारे में दोनों को 4K-0M का अलग टुकड़ा मिला।",
    chain: twoBrothers([{ personId: "jagdish", area: known("4K-0M") }, { personId: "ramesh", area: known("4 kanal") }]),
  },
  {
    id: "partition-mismatch",
    title: "Partition area does not add up",
    titleHi: "बँटवारे का रकबा नहीं मिलता",
    story: "Same 8K-0M khewat, but the parcels written are 4K-0M and 4K-10M: 10 marla more than the khewat has.",
    storyHi: "वही 8K-0M खेवट, पर लिखे गए टुकड़े 4K-0M और 4K-10M हैं: खेवट से 10 मरला ज़्यादा।",
    chain: twoBrothers([{ personId: "jagdish", area: known("4K-0M") }, { personId: "ramesh", area: known("4K-10M") }]),
  },
  {
    id: "partition-missing",
    title: "Parcel area unread",
    titleHi: "टुकड़े का रकबा पढ़ा नहीं गया",
    story: "Same partition, but Ramesh's parcel area could not be read from the paper.",
    storyHi: "वही बँटवारा, पर रमेश के टुकड़े का रकबा काग़ज़ से पढ़ा नहीं जा सका।",
    chain: twoBrothers([{ personId: "jagdish", area: known("4K-0M") }, { personId: "ramesh", area: unread() }]),
  },
  {
    id: "partition-unequal",
    title: "Unequal but complete partition",
    titleHi: "बराबर नहीं, पर पूरा बँटवारा",
    story: "Three brothers each held 1/3 of an 8K-0M khewat (notionally 2K-13M-3S each). The parcels are 3K-0M, 2K-10M and 2K-10M: the total is right, but the split is not equal.",
    storyHi: "तीन भाइयों के पास 8K-0M खेवट का 1/3-1/3 था (हिसाब से हर एक का 2K-13M-3S)। टुकड़े 3K-0M, 2K-10M और 2K-10M हैं: कुल सही है, पर बँटवारा बराबर नहीं।",
    chain: {
      khewat: "204", village: "Demo Nagar", people: brothers, area: known("8K-0M"),
      start: brothers.map((b) => ({ personId: b.id, share: "1/3" })),
      entries: [part([{ personId: "jagdish", area: known("3K-0M") }, { personId: "ramesh", area: known("2K-10M") }, { personId: "dinesh", area: known("2 kanal 10 marla") }])],
    },
  },
];
