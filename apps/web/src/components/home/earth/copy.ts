// Homepage text, kept apart from the component so tests can check it against the share rules (see home-sample.test.ts).
/**
 * The homepage sample family, as facts. The ¼ shown on the homepage must be what the website's share rules give for exactly
 * these facts (tested). Synthetic people.
 */
export const HOME_SAMPLE = {
  deceasedName: "Ramesh Kumar", deathDate: "2019-03-10", owner: "Ramesh Kumar — 1", // the whole khewat
  heirs: [["Meera", "Spouse"], ["Raju", "Son"], ["Vikram", "Son"], ["Sita", "Daughter"]] as const,
  conditions: { religion: "hindu", deceasedSex: "male", will: "no", property: "self", hsa: "yes", mother: "no", family: "no" } as const,
  shown: "1/4",
};
export const SHOWN_GLYPH: Record<string, string> = { "1/4": "¼" };

export const HOME_COPY = {
  en: {
    where: "Where we work", sample: "Sample case", how: "How it works",
    h1: "Your land papers, made clear.", tag: "ज़मीन के काग़ज़, अब आसान भाषा में।",
    sub: "Photograph your Jamabandi. See what it says, who inherits, what is blocking the family, and which office to visit next. In Hindi or English, read aloud.",
    start: "Start my family's case", see: "See how it works",
    p1: "Never asks for Aadhaar, bank or OTP numbers", p2: "Guidance only. Revenue officers decide mutations; ownership disputes go to a civil court.",
    loading: "Loading Earth imagery", loadFail: "3D Earth unavailable. Showing still imagery.",
    iH: "Built for India's land records.", iP: "Pick any of 36 states and union territories. Each uses its own words for the record, the office and the officer: Jamabandi in Haryana, Khatauni in Uttar Pradesh, 7/12 in Maharashtra.",
    k1: "Researched in depth:", k1v: "Haryana", k2: "Tailored, in beta:", k2v: "Uttar Pradesh, Maharashtra, Karnataka, Telangana", k3: "Everywhere else:", k3v: "general guidance, clearly marked",
    src: "Boundaries as shown by the Survey of India, via DataMeet.",
    hH: "Starting in Haryana.", hP: "Jamabandi, intkal and the Patwari's office are mapped first and in depth. From here we go down to one village, one murabba, and one family's killa.",
    sH: "One family's plot, checked.", sNote: "Sample case. Ramesh Kumar and family are not real people.",
    steps: [["Read the paper", "A photo of the Jamabandi. Owner Ramesh Kumar (the whole khewat), khewat 112, khasra 45//12 and one killa are read out for the family to check."], ["Map the family", "Ramesh died in 2019; his mother died before him. The family lists his wife Meera, sons Raju and Vikram, and daughter Sita. If the Act applies, there is no will, the land was his own and the list is complete, the example is ¼ each of his share, on paper, not plots."], ["Find what blocks them", "The record still shows Ramesh, so an inheritance mutation is needed. Sita lives in Delhi: ask the office how she can take part."], ["Know the next visit", "Ask the patwari whether anyone has already applied. Haryana's published guide lists the death certificate and an application with the heirs' list; confirm anything else with the office."]],
    caseT: "Ramesh Kumar's land", shares: "Example shares, conditional", sharesNote: "¼ each of Ramesh's share, on paper, only if the conditions hold. Not a verified entitlement or mutation order.", bad: "Record still shows Ramesh (died 2019): inheritance mutation needed. Sita lives in Delhi.", next: "Next:", nextV: "Ask the patwari if anyone has applied; carry the death certificate and the heirs' list. Confirm anything else with the office.",
    fieldNote: "Punjab drone photograph; sample overlay only, not a survey, partition or legal boundary.",
    fH: "One case file for the land, the family and the house.", fP: "Land problems are rarely one form. They are papers in different places, heirs in different cities and offices nobody explains. Gram Saathi keeps it in one place and tells you the next step.",
    feats: [["Read your papers", "Jamabandi, mutation, death certificate. Every value is shown for you to check before it is used."], ["Map the family", "Spouse, sons and daughters, heirs living away. A share example appears only when its conditions are met, and is never a decision."], ["Find what blocks you", "A deceased owner still on record, a spelling that does not match, an area that differs. Each with its evidence."], ["Know the next visit", "Which office, what to carry, in what order. Patwari, tehsil, gram panchayat or simply online."], ["Check house schemes", "A first look at PMAY-G and nine other land and housing schemes, with the rule each answer comes from."], ["Saathi Mitra for helpers", "CSC operators and volunteers run many families' cases, record each family's consent and plan one trip per office."]],
    rH: "What is real today.", rP: "No invented users or results. This is what the product does now, and where it stops.",
    facts: [["36", "States and union territories to choose from. Haryana researched in depth, the rest marked beta."], ["10", "Land and housing schemes checked, five central and five from Haryana."], ["2", "Languages, Hindi and English, with every step read aloud."], ["0", "Aadhaar, bank or OTP numbers asked for, anywhere."]],
    note: "Gram Saathi prepares and explains. It does not decide ownership, approve a scheme or replace the Patwari, the tehsil or a lawyer.",
    cH: "Start with one photo.", cP: "No app to install. Works in any phone browser, or ask your village Saathi Mitra to sit with you.",
    tryDemo: "Try the sample case", privacy: "Privacy", about: "About", footLine: "Land, family and home papers, explained for rural India.",
    credits: "Guidance, not a legal decision. Revenue officers decide mutations, which only update the record; ownership disputes are decided by a civil court. Earth imagery: NASA Visible Earth (Blue Marble Next Generation). Clouds after turban/webgl-earth. India and state boundaries: DataMeet, CC BY 4.0. Farmland: DP Singh Bhullar (Bhullargraphic), Punjab aerial photograph, CC BY-SA 4.0; colour-graded and resized. Sample parcel overlays are illustrative.",
  },
  hi: {
    where: "हम कहाँ काम करते हैं", sample: "नमूना केस", how: "कैसे काम करता है",
    h1: "ज़मीन के काग़ज़, अब साफ़-साफ़।", tag: "Your land papers, made clear.",
    sub: "अपनी जमाबंदी की फ़ोटो लें। देखें उसमें क्या लिखा है, वारिस कौन है, परिवार को क्या रोक रहा है, और अगला किस दफ़्तर जाना है। हिंदी या अंग्रेज़ी में, बोलकर भी।",
    start: "अपने परिवार का केस शुरू करें", see: "देखें कैसे काम करता है",
    p1: "आधार, बैंक या OTP नंबर कभी नहीं माँगता", p2: "सिर्फ़ सलाह। इंतक़ाल राजस्व अधिकारी दर्ज करते हैं; मालिकाना हक़ का विवाद दीवानी अदालत में।",
    loading: "पृथ्वी की तस्वीरें लोड हो रही हैं", loadFail: "3D पृथ्वी उपलब्ध नहीं है। स्थिर तस्वीरें दिख रही हैं।",
    iH: "भारत के ज़मीन रिकॉर्ड के लिए बना।", iP: "36 राज्य और केंद्र शासित प्रदेश चुन सकते हैं। हर जगह रिकॉर्ड, दफ़्तर और अधिकारी के अपने नाम हैं: हरियाणा में जमाबंदी, उत्तर प्रदेश में खतौनी, महाराष्ट्र में 7/12।",
    k1: "गहराई से जाँचा गया:", k1v: "हरियाणा", k2: "ख़ास तैयारी, बीटा में:", k2v: "उत्तर प्रदेश, महाराष्ट्र, कर्नाटक, तेलंगाना", k3: "बाकी सब जगह:", k3v: "सामान्य मार्गदर्शन, साफ़ लिखा हुआ",
    src: "सीमाएँ भारतीय सर्वेक्षण विभाग के अनुसार, DataMeet से।",
    hH: "हरियाणा से शुरुआत।", hP: "जमाबंदी, इंतक़ाल और पटवारी दफ़्तर पहले और गहराई से समझे गए हैं। यहाँ से हम एक गाँव, एक मुरब्बा और एक परिवार के किल्ले तक जाते हैं।",
    sH: "एक परिवार की ज़मीन, जाँची गई।", sNote: "नमूना केस। रमेश कुमार और परिवार असली लोग नहीं हैं।",
    steps: [["काग़ज़ पढ़ें", "जमाबंदी की फ़ोटो। मालिक रमेश कुमार (पूरा खेवट), खेवट 112, खसरा 45//12 और एक किल्ला परिवार को पढ़कर सुनाए जाते हैं ताकि वे जाँच लें।"], ["परिवार जोड़ें", "रमेश का 2019 में देहांत हुआ; उनकी माँ उनसे पहले गुज़र चुकी थीं। परिवार ने पत्नी मीरा, बेटे राजू और विक्रम, और बेटी सीता बताए। अगर अधिनियम लागू होता है, वसीयत नहीं है, ज़मीन उनकी अपनी थी और सूची पूरी है, तो उदाहरण में हर एक को उनके हिस्से का ¼ — काग़ज़ पर, खेत के टुकड़े नहीं।"], ["रुकावट पहचानें", "रिकॉर्ड में अब भी रमेश का नाम है, इसलिए विरासत इंतक़ाल चाहिए। सीता दिल्ली में रहती हैं: दफ़्तर से पूछें कि वे कैसे शामिल हों।"], ["अगला दफ़्तर जानें", "पटवारी से पूछें कि किसी ने पहले ही आवेदन तो नहीं किया। हरियाणा की प्रकाशित पुस्तिका में मृत्यु प्रमाण पत्र और वारिसों की सूची के साथ आवेदन दिए हैं; बाकी दफ़्तर से पक्का करें।"]],
    caseT: "रमेश कुमार की ज़मीन", shares: "हिस्सों का उदाहरण, शर्तों के साथ", sharesNote: "रमेश के हिस्से का ¼ हर एक को, काग़ज़ पर, सिर्फ़ तब जब शर्तें पूरी हों। सत्यापित हक़ या इंतक़ाल का आदेश नहीं।", bad: "रिकॉर्ड में अब भी रमेश (देहांत 2019): विरासत इंतक़ाल चाहिए। सीता दिल्ली में रहती हैं।", next: "अगला:", nextV: "पटवारी से पूछें कि किसी ने आवेदन तो नहीं किया; मृत्यु प्रमाण पत्र और वारिसों की सूची साथ रखें। बाकी दफ़्तर से पक्का करें।",
    fieldNote: "पंजाब की ड्रोन तस्वीर; नमूना रेखाएँ हैं, सर्वे या कानूनी सीमा नहीं।",
    fH: "ज़मीन, परिवार और घर की एक फ़ाइल।", fP: "ज़मीन की दिक़्क़त कभी एक फ़ॉर्म की नहीं होती। काग़ज़ अलग-अलग जगह, वारिस अलग-अलग शहर, और दफ़्तर जिन्हें कोई नहीं समझाता। ग्राम साथी सब एक जगह रखता है और अगला क़दम बताता है।",
    feats: [["काग़ज़ पढ़ें", "जमाबंदी, इंतक़ाल, मृत्यु प्रमाण पत्र। हर जानकारी इस्तेमाल से पहले आपको जाँचने के लिए दिखाई जाती है।"], ["परिवार जोड़ें", "पति/पत्नी, बेटे-बेटियाँ, बाहर रहने वाले वारिस। हिस्सों का उदाहरण सिर्फ़ तब दिखता है जब उसकी शर्तें पूरी हों, और वह कभी फ़ैसला नहीं होता।"], ["रुकावट पहचानें", "रिकॉर्ड में दिवंगत मालिक, नाम की अलग वर्तनी, अलग रकबा। हर बात के सबूत के साथ।"], ["अगला दफ़्तर जानें", "कौन-सा दफ़्तर, क्या ले जाना है, किस क्रम में। पटवारी, तहसील, ग्राम पंचायत या ऑनलाइन।"], ["आवास योजनाएँ जाँचें", "PMAY-G और नौ अन्य ज़मीन व आवास योजनाओं की पहली जाँच, हर जवाब के नियम के साथ।"], ["मदद करने वालों के लिए साथी मित्र", "CSC संचालक और स्वयंसेवक कई परिवारों के केस चलाते हैं, हर परिवार की सहमति दर्ज करते हैं और हर दफ़्तर का एक चक्कर तय करते हैं।"]],
    rH: "आज क्या सच में बना है।", rP: "कोई बनावटी उपयोगकर्ता या नतीजे नहीं। यह है जो उत्पाद आज करता है, और कहाँ रुकता है।",
    facts: [["36", "राज्य और केंद्र शासित प्रदेश। हरियाणा गहराई से, बाकी बीटा।"], ["10", "ज़मीन और आवास योजनाएँ, पाँच केंद्र की और पाँच हरियाणा की।"], ["2", "भाषाएँ, हिंदी और अंग्रेज़ी, हर क़दम बोलकर।"], ["0", "आधार, बैंक या OTP नंबर, कहीं नहीं माँगे जाते।"]],
    note: "ग्राम साथी तैयारी कराता है और समझाता है। मालिकाना हक़ तय नहीं करता, योजना मंज़ूर नहीं करता, न पटवारी, तहसील या वकील की जगह लेता है।",
    cH: "एक फ़ोटो से शुरुआत करें।", cP: "कोई ऐप नहीं डाउनलोड करना। किसी भी फ़ोन के ब्राउज़र में चलता है, या गाँव के साथी मित्र के साथ बैठें।",
    tryDemo: "नमूना केस आज़माएँ", privacy: "गोपनीयता", about: "परिचय", footLine: "ज़मीन, परिवार और घर के काग़ज़, ग्रामीण भारत के लिए आसान भाषा में।",
    credits: "यह सलाह है, क़ानूनी फ़ैसला नहीं। इंतक़ाल राजस्व अधिकारी दर्ज करते हैं और वह सिर्फ़ रिकॉर्ड बदलता है; मालिकाना हक़ का विवाद दीवानी अदालत तय करती है। पृथ्वी की तस्वीरें: NASA Visible Earth। बादल: turban/webgl-earth से। भारत और राज्यों की सीमाएँ: DataMeet, CC BY 4.0। खेतों की तस्वीर: डी. पी. सिंह भुल्लर, पंजाब, CC BY-SA 4.0; रंग व आकार बदले गए। नमूना सीमाएँ केवल समझाने के लिए हैं।",
  },
};
