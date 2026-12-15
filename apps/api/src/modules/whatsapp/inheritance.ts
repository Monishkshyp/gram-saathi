import { classIIllustration, parseQ, qFmt, type Answer, type InheritanceFacts, type Reason } from '@gram-saathi/domain';

/**
 * Haryana inheritance preparation (WhatsApp): the checklist, the optional conditional share illustration, and the
 * "sources" message. Pure text and rules; bot.ts owns the conversation. Design preview wording, not legally approved.
 */

export type Lang = 'hi' | 'en';
export type Will = 'none' | 'exists' | 'disputed' | 'unsure';
export type ShareKey = 'will' | 'hsa' | 'sex' | 'date' | 'property' | 'interest' | 'mother' | 'family';
/** The person's own statements about the inheritance. Provenance: "you told me". Nothing here is verified. Derived results are never stored. */
export interface InheritAnswers {
  will?: Will; hsa?: Answer; sex?: 'male' | 'female' | 'unsure'; date?: Answer; property?: 'separate' | 'ancestral' | 'unsure';
  /** The deceased's share of the khewat exactly as typed ("1/2"); null = not sure. */
  interest?: string | null; mother?: Answer; family?: Answer;
}

/** Where each statement comes from, when it was checked, and what kind of evidence it is. Keep in step with docs/evaluation/whatsapp/INHERITANCE_SOURCES.md. */
export const SOURCES_CHECKED = '2026-12-16';
export const SOURCES = [
  { id: 'plra-34', publisher: 'Punjab Land Revenue Act, 1887 (as applied in Haryana)', ref: 's. 34', status: 'official law', use: 'an inheritance is reported to the patwari' },
  { id: 'hslsa-guide', publisher: 'Haryana State Legal Services Authority, "जन-कल्याणकारी योजनाओं का संग्रह" (2022 PDF)', ref: 'printed p. 118 (mutation via patwari, receipt); p. 123 "Check List for Intkal", inheritance row', status: 'official published guidance (older; not a complete current checklist)', use: 'documents listed for inheritance' },
  { id: 'rev-services', publisher: 'Revenue & Disaster Management Dept, Haryana — Revenue Services list (revenueharyana.gov.in)', ref: 'row 8 "Attestation of uncontested mutations": Circle Revenue Officer; row 1 certified copies at Fard Centre', status: 'current official service information', use: 'who attests uncontested mutations; certified copies' },
  { id: 'rev-status', publisher: 'Revenue Haryana — Check Mutation Status page', ref: 'disclaimer: for information only, not a certified document', status: 'current official service information', use: 'checking an existing case' },
  { id: 'hsa-1956', publisher: 'Hindu Succession Act, 1956 (India Code, current text)', ref: 'ss. 2, 4, 6(3), 8, 9, 10, 15–16, 20, 30; Class I Schedule', status: 'official law', use: 'the conditional share illustration only' },
] as const;

const say = (lang: Lang, hi: string, en: string) => (lang === 'hi' ? hi : en);

export function sourcesMessage(lang: Lang): string {
  return say(lang,
    `ℹ️ *स्रोत और सीमाएँ* (जाँचे गए: 16 दिसंबर 2026)\n• पंजाब भू-राजस्व अधिनियम, 1887, धारा 34 (हरियाणा में लागू): विरासत की सूचना पटवारी को — आधिकारिक क़ानून\n• हरियाणा राज्य विधिक सेवा प्राधिकरण, "जन-कल्याणकारी योजनाओं का संग्रह", पृष्ठ 118 और 123 ("Check List for Intkal") — आधिकारिक प्रकाशित मार्गदर्शन, पुराना; आज की पूरी सूची नहीं\n• राजस्व एवं आपदा प्रबंधन विभाग, हरियाणा, राजस्व सेवाओं की सूची: निर्विवाद इंतक़ाल का सत्यापन सर्कल राजस्व अधिकारी करते हैं — मौजूदा सरकारी सेवा जानकारी\n• Revenue Haryana का इंतक़ाल-स्थिति पेज: सिर्फ़ जानकारी के लिए, प्रमाणित दस्तावेज़ नहीं\n• हिंदू उत्तराधिकार अधिनियम, 1956 (India Code): सिर्फ़ शर्तों वाले हिस्से के उदाहरण के लिए\nतैयारी के सुझाव ("अगर हो तो साथ रखें") किसी सरकारी सूची से नहीं हैं। यह क़ानूनी रूप से सत्यापित या किसी विशेषज्ञ से जाँचा नहीं गया है। फ़ीस, समय और काग़ज़ दफ़्तर से पक्का करें।`,
    `ℹ️ *Sources and limits* (checked 16 Dec 2026)\n• Punjab Land Revenue Act, 1887, s. 34 (as applied in Haryana): an inheritance is reported to the patwari — official law\n• Haryana State Legal Services Authority, "जन-कल्याणकारी योजनाओं का संग्रह", pages 118 and 123 ("Check List for Intkal") — official published guidance; older, not a complete current list\n• Revenue & Disaster Management Dept, Haryana, Revenue Services list: uncontested mutations are attested by the Circle Revenue Officer — current official service information\n• Revenue Haryana mutation-status page: for information only, not a certified document\n• Hindu Succession Act, 1956 (India Code): used only for the conditional share illustration\nThe "useful to keep ready" items are preparation advice, not from an official list. Nothing here is legally verified or reviewed by an expert. Confirm fees, timelines and papers with the office.`);
}

/* ---------- the checklist ---------- */

export interface ChecklistInput {
  lang: Lang; jurisdiction: string; deceased: string; will: Will | undefined;
  /** Record numbers with how they got there, already formatted (e.g. "khewat `K-014` (you typed it)"). */
  identifiers: string[];
}

export function inheritanceChecklist(i: ChecklistInput): string {
  const { lang, deceased: name } = i;
  if (i.jurisdiction !== 'HR') {
    return say(lang,
      `👣 *आपका अगला क़दम:* ${name} की विरासत के बारे में अपने राजस्व दफ़्तर से पूछें।\nमेरे पास सिर्फ़ हरियाणा का मार्गदर्शन है, इसलिए यहाँ कोई काग़ज़ों की सूची नहीं दे रहा। दफ़्तर से पूछें: आवेदन का तरीक़ा, ज़रूरी काग़ज़, फ़ीस और समय।`,
      `👣 *Your next step:* ask your revenue office about the inheritance for ${name}.\nI only have Haryana guidance, so I am not giving a document list here. Ask the office how to apply, which papers are needed, the fees and the time it takes.`);
  }
  const will = i.will ?? 'unsure';
  const guideRows = {
    none: say(lang, '• मृत्यु प्रमाण पत्र\n• वारिसों की सूची के साथ आवेदन (प्रार्थना-पत्र)', '• Death certificate\n• An application with the list of heirs'),
    exists: say(lang, '• वसीयत की कॉपी और मृत्यु प्रमाण पत्र\n_वसीयत की कॉपी से यह साबित नहीं होता कि वसीयत वैध है।_', '• Copy of the will, and the death certificate\n_A copy of a will does not prove that the will is valid._'),
    disputed: say(lang, '• वसीयत की कॉपी और मृत्यु प्रमाण पत्र\n_आपने बताया कि वसीयत पर विवाद है या वह पक्की नहीं है। वह वैध है या नहीं, यह राजस्व अधिकारी या अदालत तय करेंगे; मैं नहीं कह सकता।_', '• Copy of the will, and the death certificate\n_You said the will is disputed or uncertain. Whether it is valid is for the revenue officer or a court; I cannot say._'),
    unsure: say(lang, 'आपने नहीं बताया कि वसीयत है या नहीं, इसलिए दोनों रास्ते:\n• वसीयत हो तो: वसीयत की कॉपी और मृत्यु प्रमाण पत्र\n• वसीयत न हो तो: मृत्यु प्रमाण पत्र और वारिसों की सूची के साथ आवेदन', 'You have not told me whether there is a will, so both routes:\n• If there is a will: copy of the will and the death certificate\n• If there is no will: death certificate and an application with the list of heirs'),
  }[will];
  const familyNote = will === 'exists' || will === 'disputed' ? '' : say(lang, '\n_आपकी दी हुई परिवार की सूची आपकी अपनी सूची है, वारिसों का प्रमाणित फ़ैसला नहीं।_', '\n_The family list you gave me is your own list, not a certified decision on who the heirs are._');
  return say(lang,
    `👣 *आपका अगला क़दम:* ${name} की विरासत (विरासत इंतक़ाल) के बारे में पटवारी / तहसील से बात करें।\n• पहले पूछें कि क्या परिवार में किसी ने पहले ही आवेदन किया है, या इंतक़ाल पहले से दर्ज या लंबित है — अगर हाँ, तो दोबारा आवेदन से पहले उसी केस को आगे बढ़ाएँ। _मैंने कोई सरकारी रिकॉर्ड नहीं देखा। ऑनलाइन इंतक़ाल-स्थिति सिर्फ़ जानकारी है, प्रमाणित दस्तावेज़ नहीं।_\n• निर्विवाद इंतक़ाल का सत्यापन सर्कल राजस्व अधिकारी करते हैं। न इंतक़ाल, न जमाबंदी मालिकाना हक़ का अंतिम सबूत है।\n\n📗 *हरियाणा की प्रकाशित पुस्तिका में दिए काग़ज़* (हरियाणा राज्य विधिक सेवा प्राधिकरण; पुरानी पुस्तिका — आज की हर ज़रूरत इसमें न हो, यह संभव है):\n${guideRows}${familyNote}\n\n🗂️ *अगर हों तो साथ रखें* (तैयारी का सुझाव, सरकारी सूची नहीं):\n• यह जमाबंदी और सही नंबर: ${i.identifiers.join('; ')}\n• पहले के इंतक़ाल की रसीद, संदर्भ नंबर, नोटिस या आदेश\n• ज़मीन जिस काग़ज़ से मिली (जैसे रजिस्ट्री), अगर हो\n\n❓ *संबंधित दफ़्तर से पक्का करें:*\n• अभी आवेदन कैसे होता है (फ़ॉर्म, ऑनलाइन या दफ़्तर में) और और क्या चाहिए\n• पहचान पत्र, शपथ पत्र, गवाह, नोटिस, किसी की हाज़िरी या प्रतिनिधि की ज़रूरत है या नहीं\n• मौजूदा फ़ीस और कितना समय लगेगा\n\nℹ️ स्रोत और सीमाएँ देखने के लिए *स्रोत* लिखें।`,
    `👣 *Your next step:* talk to the patwari / tehsil about the inheritance (virasat intkal) for ${name}.\n• First ask whether someone in the family has already applied, or a mutation is already entered or pending — if so, follow that case before applying again. _I have not checked any government record. The online mutation status is for information only and is not a certified document._\n• Uncontested mutations are attested by the Circle Revenue Officer. Neither a mutation nor the Jamabandi is final proof of ownership.\n\n📗 *Listed in Haryana's published guide* (Haryana State Legal Services Authority; an older guide that may not include every current requirement):\n${guideRows}${familyNote}\n\n🗂️ *Useful to keep ready, if available* (preparation advice, not an official list):\n• This Jamabandi and the exact numbers: ${i.identifiers.join('; ')}\n• Any earlier mutation receipt, reference number, notice or order\n• The document by which the land was acquired (such as a deed), if there is one\n\n❓ *Confirm with the office that handles it:*\n• how to apply now (form, online or at the office) and what else is needed\n• whether ID, an affidavit, witnesses, notices, anyone's presence or a representative is needed\n• current fees and how long it takes\n\nℹ️ For sources and limits, type *sources*.`);
}

/* ---------- the optional conditional illustration ---------- */

export const WILL_Q = {
  hi: '📜 क्या इस ज़मीन के लिए कोई वसीयत है?\n*1* = कोई वसीयत नहीं (जहाँ तक हमें पता है)\n*2* = हाँ, वसीयत है\n*3* = वसीयत है, पर उस पर विवाद है या वह पक्की नहीं\n*4* = पता नहीं',
  en: '📜 Is there a will for this land?\n*1* = no will, as far as we know\n*2* = yes, there is a will\n*3* = there is a will, but it is disputed or uncertain\n*4* = not sure',
};
export function parseWill(t: string): Will | null { return ({ '1': 'none', '2': 'exists', '3': 'disputed', '4': 'unsure' } as const)[t.trim() as '1'] ?? null; }

export function shareQuestion(k: ShareKey, name: string, lang: Lang, recordShare: string): string {
  const q: Record<ShareKey, [string, string]> = {
    will: [WILL_Q.hi, WILL_Q.en],
    hsa: [`क्या *${name}* हिंदू, सिख, जैन या बौद्ध धर्म के थे, और किसी अनुसूचित जनजाति के सदस्य नहीं थे? (हिंदू उत्तराधिकार अधिनियम इन्हीं पर लागू होता है; मैं नाम देखकर अंदाज़ा नहीं लगाता।)\n*1* = हाँ  *2* = नहीं  *3* = पता नहीं`, `Did *${name}* follow the Hindu, Sikh, Jain or Buddhist religion, and was not a member of a Scheduled Tribe? (The Hindu Succession Act covers these; I do not guess this from a name.)\n*1* = yes  *2* = no  *3* = not sure`],
    sex: [`*${name}* पुरुष थे या महिला?\n*1* = पुरुष  *2* = महिला  *3* = पता नहीं / नहीं बताना`, `Was *${name}* a man or a woman?\n*1* = man  *2* = woman  *3* = not sure / prefer not to say`],
    date: [`क्या *${name}* का देहांत 9 सितंबर 2005 को या उसके बाद हुआ?\n*1* = हाँ  *2* = नहीं, उससे पहले  *3* = पता नहीं`, `Did *${name}* die on or after 9 September 2005?\n*1* = yes  *2* = no, before that  *3* = not sure`],
    property: [`यह ज़मीन *${name}* के पास कैसे थी?\n*1* = उनकी अपनी (ख़रीदी, आवंटित, या वसीयत/दान में मिली)\n*2* = पुश्तैनी / संयुक्त परिवार की\n*3* = पता नहीं`, `How did *${name}* hold this land?\n*1* = their own (bought, allotted, or received by a will or gift)\n*2* = ancestral / joint-family land\n*3* = not sure`],
    interest: [`इस खेवट में *${name}* का कितना हिस्सा था? ऐसे लिखें: *1/2*, या *1* अगर पूरा खेवट सिर्फ़ उन्हीं के नाम था। पता न हो तो *0* लिखें।${recordShare ? `\n(रिकॉर्ड में हिस्सा \`${recordShare}\` पढ़ा गया था।)` : ''}`, `What share of this khewat was in *${name}*'s name? Type it like *1/2*, or *1* if the whole khewat was in that name only. Type *0* if not sure.${recordShare ? `\n(The record was read as share \`${recordShare}\`.)` : ''}`],
    mother: [`क्या *${name}* की माँ जीवित हैं?\n*1* = हाँ  *2* = नहीं  *3* = पता नहीं`, `Is *${name}*'s mother alive?\n*1* = yes  *2* = no  *3* = not sure`],
    family: [`क्या इनमें से कुछ लागू होता है?\n• ${name} की कोई संतान उनसे पहले गुज़र गई और उसके बच्चे हैं\n• सूची में से कोई ${name} के बाद गुज़र गया\n• गोद लिया बच्चा\n• ${name} के देहांत के बाद पैदा हुआ या होने वाला बच्चा\n• एक से ज़्यादा या अनिश्चित पति/पत्नी\n• कोई रिश्ता जिस पर विवाद है\n*1* = इनमें से कुछ नहीं, सूची पूरी है  *2* = हाँ, कुछ लागू है  *3* = पता नहीं`, `Do any of these apply?\n• a child of ${name} died before them, leaving children\n• someone in the list died after ${name}\n• an adopted child\n• a child born after ${name} died, or expected\n• more than one, or an uncertain, wife/husband\n• a relationship that someone disputes\n*1* = none of these, the list is complete  *2* = yes, something applies  *3* = not sure`],
  };
  return k === "will" ? q[k][lang === "hi" ? 0 : 1] : `🧮 ${q[k][lang === "hi" ? 0 : 1]}`;
}

/** Parses an answer; returns undefined to ask again. "Not sure" is always a valid answer and is kept as unknown. */
export function parseShareAnswer(k: ShareKey, t: string): InheritAnswers[ShareKey] | undefined {
  const x = t.trim();
  if (k === 'will') return parseWill(x) ?? undefined;
  if (k === 'interest') {
    if (x === '0' || /^(not sure|pata nahi|पता नहीं)$/iu.test(x)) return null;
    const v = parseQ(x); return v && v.n > 0n && v.n <= v.d ? x : undefined;
  }
  const three = { '1': 0, '2': 1, '3': 2 } as Record<string, number>; const i = three[x]; if (i === undefined) return undefined;
  if (k === 'sex') return (['male', 'female', 'unsure'] as const)[i];
  if (k === 'property') return (['separate', 'ancestral', 'unsure'] as const)[i];
  if (k === 'family') return (['no', 'yes', 'unsure'] as const)[i]; // "1 = none apply" → complications: no
  return (['yes', 'no', 'unsure'] as const)[i];
}

/** True when this answer already rules out a number, so no more questions are needed. */
export function stopsHere(k: ShareKey, v: InheritAnswers[ShareKey]): boolean {
  if (k === 'will') return v !== 'none';
  if (k === 'hsa' || k === 'date') return v !== 'yes';
  if (k === 'sex') return v !== 'male';
  if (k === 'property') return v !== 'separate';
  if (k === 'interest') return v === null;
  if (k === 'mother') return v === 'unsure';
  if (k === 'family') return v !== 'no';
  return false;
}

export function factsOf(a: InheritAnswers, family: { name: string; relation: string }[]): InheritanceFacts {
  const listedMother = family.some(m => m.relation === 'Mother');
  return {
    hsaApplies: a.hsa ?? 'unsure', diedOnOrAfter2005: a.date ?? 'unsure', deceasedSex: a.sex ?? 'unsure', will: a.will ?? 'unsure',
    property: a.property ?? 'unsure', interest: a.interest ? parseQ(a.interest) : null,
    family, motherAlive: listedMother ? 'listed' : a.mother ?? 'unsure', complications: a.family ?? 'unsure',
  };
}

const REASON: Record<string, [string, string]> = {
  jurisdiction: ['सिर्फ़ हरियाणा शामिल है।', 'Only Haryana is covered.'],
  'hsa-not-applicable': ['आपने बताया कि हिंदू उत्तराधिकार अधिनियम लागू नहीं होता; तब दूसरा क़ानून तय करता है, जिसके नियम मेरे पास नहीं हैं।', 'You said the Hindu Succession Act does not apply; other law then decides, and I have no rules for it.'],
  'hsa-unknown': ['यह पता नहीं कि हिंदू उत्तराधिकार अधिनियम लागू होता है या नहीं।', 'It is not known whether the Hindu Succession Act applies.'],
  female: ['महिला की संपत्ति के नियम अलग हैं (धारा 15–16); यह टूल उनका हिसाब नहीं करता।', "A woman's property follows different rules (ss. 15–16); this tool does not calculate them."],
  'sex-unknown': ['पुरुष या महिला — यह पता नहीं, और दोनों के नियम अलग हैं।', 'Whether the deceased was a man or a woman is not known, and the rules differ.'],
  'before-2005': ['9 सितंबर 2005 से पहले हुई मृत्यु में खेती की ज़मीन पर दूसरे नियम लागू हो सकते थे; यह टूल उसका हिसाब नहीं करता।', 'For a death before 9 Sep 2005, other rules could apply to agricultural land; this tool does not calculate that.'],
  'date-unknown': ['मृत्यु 9 सितंबर 2005 से पहले हुई या बाद में, यह पता नहीं।', 'Whether the death was before or after 9 Sep 2005 is not known.'],
  will: ['वसीयत (या विवादित वसीयत) से यह ज़मीन तय हो सकती है (धारा 30)। मैं बिना-वसीयत वाला हिसाब नहीं करता, और वसीयत वैध है या नहीं, यह नहीं कह सकता।', 'A will (or a disputed will) may decide this land (s. 30). I do not calculate a no-will distribution, and I cannot say whether the will is valid.'],
  'will-unknown': ['वसीयत है या नहीं, यह पता नहीं। "पता नहीं" को "वसीयत नहीं" नहीं माना जाता।', 'Whether there is a will is not known. "Not sure" is not treated as "no will".'],
  coparcenary: ['पुश्तैनी / संयुक्त परिवार की ज़मीन में पहले काल्पनिक बँटवारा माना जाता है (धारा 6(3)); यह टूल उसका हिसाब नहीं करता।', 'Ancestral / joint-family land first needs a notional partition (s. 6(3)); this tool does not calculate that.'],
  'property-unknown': ['ज़मीन उनकी अपनी थी या पुश्तैनी, यह पता नहीं।', 'Whether the land was their own or ancestral is not known.'],
  'interest-unknown': ['खेवट में उनका हिस्सा पता नहीं।', 'Their share of the khewat is not known.'],
  'interest-invalid': ['खेवट में उनका हिस्सा पता नहीं।', 'Their share of the khewat is not known.'],
  'complex-family': ['पहले गुज़री संतान, बाद में हुई मृत्यु, गोद लेना, होने वाला बच्चा, एक से ज़्यादा या अनिश्चित पति/पत्नी, या विवादित रिश्ते के नियम यह टूल शामिल नहीं करता।', 'A pre-deceased child, a later death, adoption, an expected child, more than one or an uncertain spouse, or a disputed relationship needs rules this tool does not cover.'],
  'family-unsure': ['परिवार की सूची पूरी है या नहीं, यह पता नहीं।', 'Whether the family list is complete is not known.'],
  'mother-unknown': ['उनकी माँ जीवित हैं या नहीं, यह पता नहीं (माँ पहली श्रेणी की वारिस हैं)।', 'Whether their mother is alive is not known (a mother is a Class I heir).'],
  'several-spouses': ['सूची में एक से ज़्यादा पति/पत्नी हैं; यह टूल यह स्थिति शामिल नहीं करता।', 'The list has more than one spouse; this tool does not cover that.'],
  branch: ['सूची में पोते/पोती हैं, यानी कोई संतान पहले गुज़र गई; यह टूल वह शाखा शामिल नहीं करता।', 'Grandchildren in the list mean a child died earlier; this tool does not cover that branch.'],
  'other-relation': ['सूची में कोई ऐसा रिश्ता है जो यह टूल शामिल नहीं करता।', 'Someone in the list has a relationship this tool does not cover.'],
  'no-class1': ['सूची में पहली श्रेणी का कोई वारिस (पत्नी, बेटा, बेटी, माँ) नहीं है; दूसरी श्रेणियाँ यह टूल शामिल नहीं करता।', 'No Class I heir (wife, son, daughter, mother) is in the list; other classes are not covered by this tool.'],
};
const KIND: Record<Reason['kind'], [string, string]> = {
  unknown: ['पता नहीं', 'not known'], legal: ['क़ानूनी कारण', 'legal reason'], coverage: ['इस टूल की सीमा, क़ानूनी रोक नहीं', 'a limit of this tool, not a legal bar'],
};
const REL: Record<string, [string, string]> = { Spouse: ['पत्नी', 'wife'], Son: ['बेटा', 'son'], Daughter: ['बेटी', 'daughter'], Mother: ['माँ', 'mother'] };

/** The illustration (or why there is none), computed fresh from the answers every time: nothing derived is stored, so a changed answer can never leave a stale number. */
export function illustrationMessage(a: InheritAnswers | undefined, complete: boolean, deceased: string, family: { name: string; relation: string }[], jurisdiction: string, lang: Lang): string {
  if (!a || !complete) return say(lang, `🧮 शर्तों के साथ हिस्सों का उदाहरण (हिंदू उत्तराधिकार अधिनियम) देखने के लिए *हिस्से* लिखें। कुछ छोटे सवाल पूछूँगा; हर सवाल में "पता नहीं" चुन सकते हैं।`, `🧮 For a conditional illustration of shares under the Hindu Succession Act, type *shares*. I will ask a few short questions; each has a "not sure" option.`);
  const r = classIIllustration(factsOf(a, family), jurisdiction);
  if (r.status === 'unavailable') {
    const lines = r.reasons.slice(0, 4).map(x => `• ${REASON[x.code]?.[lang === 'hi' ? 0 : 1] ?? x.code} _(${KIND[x.kind][lang === 'hi' ? 0 : 1]})_`).join('\n');
    return say(lang,
      `🧮 *हिस्सों का कोई अंक नहीं दे रहा*, क्योंकि:\n${lines}\nऊपर दी गई तैयारी की सूची फिर भी काम की है; पटवारी / तहसील या किसी योग्य वकील से पूछें। जवाब बदलने हों तो फिर से *हिस्से* लिखें।`,
      `🧮 *No share numbers*, because:\n${lines}\nThe preparation checklist above still applies; ask the patwari / tehsil or a qualified lawyer. To change your answers, type *shares* again.`);
  }
  const hi = lang === 'hi';
  const rows = r.lines.map(l => `• ${l.name ? `${l.name} ` : ''}(${REL[l.relation]![hi ? 0 : 1]}${l.name ? '' : hi ? ', नाम नहीं दिया' : ', name not given'}): ${hi ? `उनके हिस्से का ${qFmt(l.ofInterest)} = पूरे खेवट का ${qFmt(l.ofHolding)}` : `${qFmt(l.ofInterest)} of their interest = ${qFmt(l.ofHolding)} of the whole khewat`}`).join('\n');
  return say(lang,
    `🧮 *शर्तों के साथ उदाहरण — यह सत्यापित हक़ या इंतक़ाल का आदेश नहीं है।*\nअगर हिंदू उत्तराधिकार अधिनियम लागू होता है, इस ज़मीन की कोई प्रभावी वसीयत नहीं है, बताई गई परिवार की सूची पूरी है, और यह ${deceased} का अपना (अलग) हिस्सा है, तो ${deceased} के हिस्से (\`${a.interest}\` खेवट का, जैसा आपने लिखा) का उदाहरण के तौर पर बँटवारा:\n${rows}\nहिसाब: पहली श्रेणी के वारिस साथ में पाते हैं (धारा 9)। विधवा का एक हिस्सा, और हर बेटे, हर बेटी और माँ का एक-एक हिस्सा (धारा 10, नियम 1–2): ${r.shares} हिस्से, इसलिए हर एक को 1/${r.shares}। बेटी का हिस्सा उतना ही है चाहे वह शादीशुदा हो या कहीं और रहती हो।\nये सब शर्तें आपकी बताई बातें हैं; आपके "हाँ" कहने से वे सत्यापित नहीं होतीं। यह काग़ज़ पर हिस्सा है — इससे यह तय नहीं होता कि कौन-सा खेत किसे मिलेगा। ज़मीन का बँटवारा और इंतक़ाल अलग क़दम हैं, और न इंतक़ाल, न जमाबंदी मालिकाना हक़ का अंतिम सबूत है।`,
    `🧮 *Conditional illustration — not a verified entitlement or mutation order.*\nIf the Hindu Succession Act applies, there is no effective will for this property, the stated family list is complete, and this is the deceased's separate property interest, the illustrative distribution of ${deceased}'s interest (\`${a.interest}\` of the khewat, as you typed it) is:\n${rows}\nWorking: Class I heirs take together (s. 9). The widow takes one share, and each son, each daughter and the mother take one share each (s. 10, Rules 1–2): ${r.shares} shares, so 1/${r.shares} each. A daughter's share is the same whether she is married or lives elsewhere.\nAll of these conditions are things you told me; confirming them does not make them verified. This is a share on paper — it does not say which plot anyone gets. Dividing the land (partition) and recording a mutation are separate steps, and neither a mutation nor the Jamabandi is final proof of ownership.`);
}
