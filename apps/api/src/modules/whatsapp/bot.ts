import { buildRoadmap, detectIssues, emptyCase, type CaseState, type DocKind, type Issue } from '@gram-saathi/domain';
import crypto from 'node:crypto';
import type { ScanResult } from '../../ai/prompts.ts';

/**
 * Gram Saathi on WhatsApp: one simple guided flow for a family member with a basic phone.
 * Photo of the land record -> read back what we found -> two short questions -> the problems and the next office visit.
 * Pure logic: no network, no database. The routes file feeds it messages and sends back the replies it returns.
 */

export type Lang = 'hi' | 'en';
export type Step = 'new' | 'consent' | 'photo' | 'confirm' | 'alive' | 'family' | 'done';
export interface Session {
  step: Step; lang: Lang; c: CaseState; scans: number; updatedAt: number;
  /** Owners named in the record, asked about one at a time (alive = true/false once answered). */
  owners?: { name: string; alive: boolean | null }[];
  /** Photos already read and added to the current case in this chat (fingerprint of the exact file + what was read), so the same photo is not sent to the AI twice. Cleared by "new" and "delete", like everything else read in the chat. */
  seen?: { sha: string; scan: ScanResult }[];
}
export type Incoming =
  | { kind: 'text'; text: string }
  | { kind: 'media'; mediaId: string; mime: string }
  | { kind: 'audio' }
  | { kind: 'other' };
export interface BotDeps {
  /** Download a photo or PDF the user sent. */
  readMedia(mediaId: string): Promise<{ bytes: Buffer; mime: string }>;
  /** Read a document with the AI provider (same prompt and validation as the web app). */
  scan(bytes: Buffer, mime: string, state: string): Promise<ScanResult>;
  /** Called just before a real AI reading starts (not for a photo already read in this chat), e.g. to send "Reading…". */
  onReading?(): Promise<void>;
  now(): Date;
  maxScansPerSession: number;
}

export const NOTICE_VERSION = 'wa-2026-12';
const LOW = 0.6;
/** Record numbers decide which land is meant, so anything below this is flagged for a character-by-character check. */
const ID_SURE = 0.9;
const ID_KEYS = new Set(['khewat', 'khatauni', 'khasra']);
const ID_WORDS: [RegExp, 'khewat' | 'khatauni' | 'khasra'][] = [[/^(khewat|खेवट|khata|खाता)$/iu, 'khewat'], [/^(khatauni|खतौनी)$/iu, 'khatauni'], [/^(khasra|खसरा|survey)$/iu, 'khasra']];

/** "khasra 112//5/2", "खसरा: 112//5/2" → a correction typed by the person (kept exactly as typed). */
export function parseCorrection(text: string): { key: 'khewat' | 'khatauni' | 'khasra'; value: string } | null {
  const m = text.trim().match(/^([^\s:=\-–]+)\s*(?:number|no\.?|नंबर|नं\.?)?\s*[:=\-–]?\s*(\S(?:.*\S)?)$/iu);
  if (!m) return null;
  const hit = ID_WORDS.find(([re]) => re.test(m[1]!));
  if (!hit || m[2]!.length > 40 || /^(no|number|नं|नंबर)$/iu.test(m[2]!)) return null;
  return { key: hit[1], value: m[2]! };
}

/** "Aarav Kumar (1/2); Meera Kumar (1/2)" → ["Aarav Kumar", "Meera Kumar"]. Shares and notes in brackets are dropped; names are kept as written. */
export function parseOwners(value: string): string[] {
  const out: string[] = [];
  for (const part of value.split(/;|\n|,|\s+and\s+|\s+और\s+|\s*&\s*/iu)) {
    const name = part.replace(/\([^)]*\)/gu, ' ').replace(/[—–-]?\s*\d+\s*\/\s*\d+\s*(share|hissa|हिस्सा)?\s*$/iu, ' ').replace(/\s+/g, ' ').trim();
    if (name.length >= 2 && /\p{L}/u.test(name) && !out.includes(name)) out.push(name.slice(0, 80));
  }
  return out.slice(0, 6);
}

export function newSession(now = Date.now()): Session { return { step: 'new', lang: 'hi', c: emptyCase(), scans: 0, updatedAt: now, owners: undefined, seen: undefined }; }

const norm = (s: string) => s.trim().toLowerCase().replace(/[।.!?]+$/u, '');
const YES = new Set(['1', 'haan', 'han', 'ha', 'hā', 'yes', 'y', 'ok', 'हाँ', 'हां', 'हा', 'जी', 'जी हाँ', 'ठीक', 'sahi', 'सही']);
const NO = new Set(['2', 'nahi', 'nahin', 'na', 'no', 'n', 'नहीं', 'नही', 'ना', 'galat', 'गलत', 'ग़लत']);
const RESET = new Set(['naya', 'new', 'restart', 'reset', 'नया', 'फिर से', 'start']);
const GREET = /^(hi|hello|hey|namaste|namaskar|नमस्ते|नमस्कार|राम राम|ram ram|start)\b/iu;

const T = {
  welcome: {
    hi: '🙏 नमस्ते! मैं *ग्राम साथी* हूँ।\nमैं AI से आपके ज़मीन के काग़ज़ (जमाबंदी / इंतक़ाल) पढ़ने, संभावित बातें पहचानने और दफ़्तर के लिए सवाल व काग़ज़ सुझाने में मदद करता हूँ। पढ़ने में गलती हो सकती है; मूल काग़ज़ से मिलाएँ।\n\n*ज़रूरी बात:* आपकी भेजी फ़ोटो एक AI सेवा पढ़ेगी। जानकारी सिर्फ़ इस बातचीत के लिए हमारे सर्वर पर रखी जाती है, आपके आख़िरी संदेश के लगभग 24 घंटे बाद अपने-आप मिट जाती है, और आप कभी भी *मिटाओ* लिखकर इसे मिटा सकते हैं। WhatsApp (Meta) और AI सेवा अपने नियमों से संदेश रख सकते हैं। यह सलाह है, क़ानूनी फ़ैसला नहीं।\n\nक्या आप सहमत हैं? *1* लिखें = हाँ, *2* = नहीं\n(English के लिए *English* लिखें)',
    en: '🙏 Namaste! I am *Gram Saathi*.\nI use AI to propose a reading of your land papers (Jamabandi / mutation), flag possible issues and suggest questions and papers for an office visit. Readings can be wrong; please compare them with the original.\n\n*Please note:* an AI service will read the photo you send. Your details are kept on our server only for this chat, deleted automatically about 24 hours after your last message, and you can type *delete* at any time. WhatsApp (Meta) and the AI service may keep messages under their own rules. This is guidance, not a legal decision.\n\nDo you agree? Type *1* = yes, *2* = no\n(हिंदी के लिए *हिंदी* लिखें)',
  },
  declined: { hi: 'ठीक है, कोई बात नहीं। जब चाहें *नमस्ते* लिखकर फिर से शुरू करें। 🙏', en: 'No problem. Type *hi* whenever you want to start again. 🙏' },
  askPhoto: {
    hi: '📸 अब अपनी *जमाबंदी* (या इंतक़ाल) की एक साफ़ फ़ोटो भेजें।\n• काग़ज़ को सीधा, रोशनी में रखें\n• पूरा पन्ना फ़ोटो में आए\n• हाथ की परछाईं न पड़े',
    en: '📸 Now send one clear photo of your *Jamabandi* (or mutation).\n• Keep the paper flat, in good light\n• The whole page should be in the photo\n• No shadow of your hand',
  },
  reading: { hi: '⏳ पढ़ रहा हूँ… कृपया इंतज़ार करें। समय बदल सकता है।', en: '⏳ Reading… please wait. The time can vary.' },
  samePhoto: { hi: '📎 यह वही फ़ोटो है जो आप इस चैट में पहले भेज चुके हैं। यह आपके केस में पहले से है, इसलिए मैंने इसे दोबारा नहीं पढ़ा और कुछ नहीं बदला। अगर काग़ज़ बदला है तो नई फ़ोटो लें।', en: '📎 This is the same photo you already sent in this chat. It is already in your case, so I did not read it again and nothing has changed. If the paper has changed, take a new photo.' },
  retake: {
    hi: '😕 फ़ोटो साफ़ नहीं पढ़ी जा सकी। कृपया दोबारा भेजें:\n• रोशनी में, बिना परछाईं\n• फ़ोन को काग़ज़ के ठीक ऊपर रखें\n• पूरा पन्ना दिखे',
    en: '😕 I could not read that photo clearly. Please send it again:\n• in good light, no shadow\n• hold the phone straight above the paper\n• show the whole page',
  },
  scanFailed: { hi: '⚠️ अभी फ़ोटो पढ़ नहीं पाया। थोड़ी देर बाद फिर भेजें।', en: '⚠️ I could not read it right now. Please try again in a little while.' },
  limit: { hi: 'आज के लिए फ़ोटो की सीमा पूरी हो गई। कल फिर कोशिश करें, या अपने नज़दीकी CSC / ग्राम साथी मित्र से मदद लें।', en: 'You have reached today\'s photo limit. Please try tomorrow, or ask your nearest CSC / Saathi Mitra helper.' },
  confirmQ: { hi: 'क्या यह सही है? *1* = हाँ सही है, *2* = नहीं, दोबारा फ़ोटो भेजूँगा', en: 'Is this correct? *1* = yes, *2* = no, I will send a new photo' },
  aliveQ: (owner: string, i = 0, n = 1) => ({
    hi: `👤 ${n > 1 ? `रिकॉर्ड में *${n}* मालिक हैं। मालिक ${i + 1}/${n}: ` : 'रिकॉर्ड में मालिक '}*${owner || 'जो लिखे हैं'}* — क्या वे अभी जीवित हैं?\n*1* = हाँ, जीवित हैं\n*2* = नहीं, उनका देहांत हो गया है`,
    en: `👤 ${n > 1 ? `The record names *${n}* owners. Owner ${i + 1} of ${n}: ` : 'The record shows '}*${owner || 'the owner'}* — is this person alive?\n*1* = yes\n*2* = no, they have passed away`,
  }),
  familyOf: (name: string) => ({
    hi: `🙏 दुख की बात है। अब *${name}* के परिवार के *सभी* सदस्यों के नाम और रिश्ता लिखें, कॉमा से अलग करके। बेटियों को भी लिखें, शादीशुदा हों तब भी।\nजैसे: *मीरा पत्नी, राजू बेटा, सीता बेटी*\n(कोई और नहीं है तो *0* लिखें)`,
    en: `🙏 Sorry for your loss. Now write the name and relation of *every* family member of *${name}*, separated by commas. Include daughters, married or not.\nFor example: *Meera wife, Raju son, Sita daughter*\n(type *0* if there is no one)`,
  }),
  fixHint: {
    hi: '🔢 खेवट और खसरा नंबर काग़ज़ से *एक-एक निशान* मिलाकर देखें (जैसे // और / अलग होते हैं)। कोई नंबर ग़लत हो तो ऐसे लिखें: *खसरा 112//5/2* या *खेवट K-014*',
    en: '🔢 Compare the khewat and khasra numbers with the paper *character by character* (// and / are different). If a number is wrong, type it like: *khasra 112//5/2* or *khewat K-014*',
  },
  fixed: (label: string, value: string) => ({ hi: `✏️ ${label} बदलकर \`${value}\` कर दिया।`, en: `✏️ ${label} changed to \`${value}\`.` }),
  familyQ: {
    hi: '🙏 दुख की बात है। अब परिवार के *सभी* सदस्यों के नाम और रिश्ता लिखें, कॉमा से अलग करके। बेटियों को भी लिखें, शादीशुदा हों तब भी।\nजैसे: *मीरा पत्नी, राजू बेटा, सीता बेटी*\n(कोई और नहीं है तो *0* लिखें)',
    en: '🙏 Sorry for your loss. Now write the name and relation of *every* family member, separated by commas. Include daughters, married or not.\nFor example: *Meera wife, Raju son, Sita daughter*\n(type *0* if there is no one)',
  },
  familyRetry: { hi: 'समझ नहीं पाया। ऐसे लिखें: *मीरा पत्नी, राजू बेटा, सीता बेटी* (या *0*)', en: 'I did not understand. Write like this: *Meera wife, Raju son, Sita daughter* (or *0*)' },
  pickNumber: { hi: 'कृपया *1* या *2* लिखें।', en: 'Please type *1* or *2*.' },
  voice: { hi: '🎤 आवाज़ वाला संदेश अभी समझ नहीं पाता। कृपया फ़ोटो भेजें या लिखकर बताएँ।', en: '🎤 I cannot understand voice notes yet. Please send a photo or type your answer.' },
  other: { hi: 'कृपया फ़ोटो भेजें या लिखकर जवाब दें।', en: 'Please send a photo or type your reply.' },
  deleted: { hi: '🗑️ इस बॉट की सक्रिय चैट मेमोरी साफ़ कर दी गई। इससे WhatsApp, AI प्रदाता, आपके फ़ोन या अलग वेबसाइट केस में रखी प्रतियाँ नहीं मिटतीं। फिर से शुरू करने के लिए *नमस्ते* लिखें।', en: '🗑️ I cleared this bot\'s active chat memory. This does not delete copies held by WhatsApp, the AI provider or your phone, or any separate website case. Type *hi* to start again.' },
  disclaimer: { hi: '_यह सलाह है, क़ानूनी फ़ैसला नहीं। ज़रूरी बातें संबंधित दफ़्तर या योग्य स्थानीय विशेषज्ञ से जाँचें।_', en: '_This is guidance, not a legal decision. Confirm requirements with the relevant office or a qualified local expert._' },
  after: { hi: 'और काग़ज़ (जैसे मृत्यु प्रमाण पत्र) है तो उसकी फ़ोटो भेजें। नया केस: *नया* लिखें। बॉट की चैट साफ़ करने के लिए: *मिटाओ*', en: 'Have another paper (like the death certificate)? Send its photo. New case: type *new*. To clear this bot chat: *delete*' },
};

const ISSUE_HI: Record<string, string> = {
  'deceased-owner': 'मालिक का देहांत हो चुका है, पर रिकॉर्ड में अभी भी उन्हीं का नाम है। राजस्व कार्यालय से पूछें कि विरासत का इंतक़ाल करना है या नहीं।',
  'name-id-mismatch': 'आपके पहचान पत्र और दूसरे काग़ज़ में नाम की वर्तनी अलग है।',
  'name-owner-mismatch': 'आवेदक का नाम रिकॉर्ड में लिखे मालिक के नाम से मेल नहीं खाता।',
  area: 'अलग-अलग काग़ज़ों में ज़मीन का रकबा (क्षेत्रफल) अलग लिखा है।',
  'heirs-away': 'कुछ परिवार के सदस्य बाहर रहते हैं — उनके शामिल होने का तरीका दफ़्तर से पूछें।',
  'old-record': 'आपकी जमाबंदी की कॉपी पुरानी है — नई कॉपी निकलवाएँ।',
  remarks: 'रिकॉर्ड के "कैफ़ियत" (remarks) कॉलम में कुछ लिखा है — पटवारी से इसका मतलब पूछें।',
  'low-confidence': 'फ़ोटो से पढ़ी कुछ बातें पक्की नहीं हैं — असली काग़ज़ से मिलाएँ।',
};
const CARRY_HI: Record<string, string> = {
  "Affidavit only if the office requires it": "शपथ पत्र केवल दफ़्तर की माँग पर",
  "Participation documents for family living away, if required": "बाहर रहने वाले परिवार के शामिल होने के काग़ज़, यदि माँगे जाएँ",
  'Death certificate': 'मृत्यु प्रमाण पत्र',
  'Legal-heir / family list (as your state requires)': 'वारिसों / परिवार की सूची (राज्य की माँग के अनुसार)',
  'ID of each applicant': 'हर आवेदक का पहचान पत्र',
  'Latest record copy': 'जमाबंदी की नई कॉपी',
  'Two IDs showing each spelling': 'दोनों वर्तनी वाले दो पहचान पत्र',
  'Self-declaration / affidavit': 'स्व-घोषणा / शपथ पत्र',
  'Consent affidavit': 'सहमति का शपथ पत्र',
  "Heir's ID copy": 'वारिस के पहचान पत्र की कॉपी',
  'Heir details': 'वारिसों का ब्योरा',
  'Consent of heirs living away': 'बाहर रहने वाले वारिसों की सहमति',
  'Record copy': 'जमाबंदी की कॉपी',
  'Village, tehsil and khasra / survey number': 'गाँव, तहसील और खसरा नंबर',
  'Khasra / survey number': 'खसरा नंबर',
  'Small copy fee where applicable': 'कॉपी की छोटी फ़ीस',
};
const RELATIONS: [RegExp, string][] = [
  [/^(पत्नी|wife|patni|biwi|बीवी|घरवाली)$/iu, 'Spouse'], [/^(पति|husband|pati)$/iu, 'Spouse'],
  [/^(बेटा|पुत्र|लड़का|son|beta|putra)$/iu, 'Son'], [/^(बेटी|पुत्री|लड़की|daughter|beti|putri)$/iu, 'Daughter'],
  [/^(माँ|मां|माता|mother|maa|mata)$/iu, 'Mother'], [/^(पिता|पिताजी|बाप|father|pita|papa)$/iu, 'Father'],
  [/^(पोता|grandson|pota)$/iu, 'Grandson'], [/^(पोती|granddaughter|poti)$/iu, 'Granddaughter'],
  [/^(भाई|brother|bhai)$/iu, 'Brother'], [/^(बहन|sister|behen|bahan)$/iu, 'Sister'],
];

/** "मीरा पत्नी, राजू बेटा" -> heirs. The relation is the last word of each part. Returns null when nothing could be understood. */
export function parseFamily(text: string): { name: string; relation: string }[] | null {
  const parts = text.split(/[,\n;،]+|\s+और\s+|\s+and\s+/iu).map(p => p.replace(/[-–:()]/g, ' ').trim()).filter(Boolean);
  const out: { name: string; relation: string }[] = [];
  for (const p of parts) {
    const words = p.split(/\s+/);
    if (words.length < 2) return null;
    const rel = RELATIONS.find(([re]) => re.test(words[words.length - 1]!));
    const relFirst = rel ? null : RELATIONS.find(([re]) => re.test(words[0]!)); // also accept "बेटी सीता"
    if (!rel && !relFirst) return null;
    const name = (rel ? words.slice(0, -1) : words.slice(1)).join(' ').slice(0, 80);
    out.push({ name, relation: (rel ?? relFirst)![1] });
  }
  return out.length ? out.slice(0, 20) : null;
}

const RECORD_KINDS = new Set(['record_of_rights', 'mutation']);

function readBack(s: ScanResult, lang: Lang): string {
  const f = s.fields; const hi = lang === 'hi';
  const show = (label: string, key: string) => {
    const v = f[key]; if (!v?.value) return null;
    // Record numbers (khewat, khasra…) are shown character for character in monospace, so "112//5/2" cannot look like "112/5/2".
    // Live test, 12 Dec 2026: the AI read "112//5/2" as "112/5/2" four times out of four, each time with confidence 1.0.
    // So a number with a slash is always flagged for a character-by-character check, whatever the AI's confidence says.
    if (ID_KEYS.has(key)) return `• ${label}: \`${v.value}\`${v.confidence < ID_SURE || v.value.includes('/') ? (hi ? ' ⚠️ (ध्यान से मिलाएँ)' : ' ⚠️ (please check)') : ''}`;
    return `• ${label}: *${v.value}*${v.confidence < LOW ? (hi ? ' (पक्का नहीं)' : ' (not sure)') : ''}`;
  };
  const area = f.area?.value ? `${f.area.value}${f.unit?.value ? ' ' + f.unit.value : ''}` : null;
  const lines = [
    show(hi ? 'मालिक' : 'Owner', 'owner'), show(hi ? 'हिस्सा' : 'Share', 'share'), show(hi ? 'गाँव' : 'Village', 'village'), show(hi ? 'तहसील' : 'Tehsil', 'tehsil'),
    show(hi ? 'खेवट' : 'Khewat', 'khewat'), show(hi ? 'खतौनी' : 'Khatauni', 'khatauni'), show(hi ? 'खसरा' : 'Khasra', 'khasra'),
    area ? `• ${hi ? 'रकबा' : 'Area'}: *${area}*${(f.area?.confidence ?? 1) < LOW ? (hi ? ' (पक्का नहीं)' : ' (not sure)') : ''}` : null,
    show(hi ? 'साल' : 'Year', 'year'),
  ].filter(Boolean);
  const head = hi ? '📄 AI का पढ़ा हुआ — अपने काग़ज़ से मिलाएँ:' : '📄 AI reading — compare it with your paper:';
  const demo = s.synthetic ? (hi ? '\n_(यह नमूना / डेमो काग़ज़ है)_' : '\n_(This is a sample / demo paper)_') : '';
  return `${head}\n${lines.join('\n')}${demo}`;
}

function result(s: Session, now: Date): string[] {
  const c = s.c, lang = s.lang;
  const hi = lang === 'hi';
  const issues = detectIssues(c, now).filter(i => i.id !== 'low-confidence');
  const road = buildRoadmap(c).filter(s => !s.done && s.id !== 'check-record' && s.id !== 'house');
  const icon = (i: Issue) => (i.severity === 'high' ? '🔴' : i.severity === 'medium' ? '🟡' : '⚪');
  const issueText = (i: Issue) => (hi ? ISSUE_HI[i.id.startsWith('area-') ? 'area' : i.id] ?? i.title : `${i.title}. ${i.action}`);
  const first = issues.length
    ? `${hi ? (issues.length > 1 ? `🔍 मुझे *${issues.length}* बातें मिलीं जिन पर ध्यान देना है:` : '🔍 मुझे *1* बात मिली जिस पर ध्यान देना है:') : `🔍 I found *${issues.length}* thing${issues.length > 1 ? 's' : ''} to sort out:`}\n\n${issues.slice(0, 5).map(i => `${icon(i)} ${issueText(i)}`).join('\n\n')}`
    : hi ? '✅ जो जाँच मैं इस काग़ज़ और आपके जवाबों से कर सकता हूँ, उनमें मुझे कोई दिक़्क़त नहीं मिली।' : '✅ In the checks I can do from this paper and your answers, I did not find a problem.';
  const scope = hi
    ? '🔎 *मैंने जाँचा:* गुज़र चुके मालिक का नाम रिकॉर्ड में है या नहीं, यह कॉपी कितनी पुरानी है, कैफ़ियत (remarks) कॉलम, और आपने और काग़ज़ भेजे हों तो रकबा मेल खाता है या नहीं।\n*नहीं जाँच सका:* यह सबसे नई जमाबंदी है या नहीं, इस पन्ने पर न दिखे पुराने या लंबित इंतक़ाल, क़र्ज़/गिरवी, कोर्ट केस, या ज़मीन की असली हद। संबंधित राजस्व कार्यालय, बैंक या अदालत से जाँचें; यह चैट उन रिकॉर्ड का सत्यापन नहीं करती।'
    : '🔎 *What I checked:* whether an owner who has passed away is still named in the record, how old this copy is, the remarks column, and (if you sent more papers) whether the area matches.\n*What I could not check:* whether this is the latest record, older or pending mutations not on this page, loans or mortgages, court cases, or the boundaries on the ground. Check with the relevant revenue office, lender or court; this chat does not verify those records.';
  const owners = s.owners ?? [];
  const dead = owners.filter(o => o.alive === false);
  const ownerLines = owners.length > 1 ? (hi ? '👥 *मालिक:*\n' : '👥 *Owners:*\n') + owners.map(o => o.alive === false
    ? (hi ? `• ${o.name}: देहांत बताया गया → दर्ज हिस्से को अपडेट करने के बारे में राजस्व कार्यालय से पूछें` : `• ${o.name}: reported deceased → ask the revenue office about updating their recorded share`)
    : (hi ? `• ${o.name}: जीवित बताया गया → यह चैट दर्ज अधिकारों की पुष्टि नहीं करती` : `• ${o.name}: reported alive → this chat has not verified their recorded rights`)).join('\n')
    + (dead.length > 1 ? (hi ? `\n_यह बातचीत ${dead[0]!.name} के परिवार के लिए है। गुज़र चुके हर मालिक का इंतक़ाल अलग होता है; बाकी के लिए *नया* लिखकर फिर से शुरू करें।_` : `\n_This chat covers ${dead[0]!.name}'s family. Each owner who has passed away needs a separate inheritance mutation; type *new* to go through the others._`) : '') : null;
  const out = ownerLines ? [ownerLines, `${first}\n\n${scope}`] : [`${first}\n\n${scope}`];
  const step = road[0];
  if (step) {
    const carry = step.carry.map(x => `• ${hi ? CARRY_HI[x] ?? x : x}`).join('\n');
    const where = hi ? (step.id === 'collect' ? 'ग्राम पंचायत / नगर पालिका (मृत्यु प्रमाण पत्र), CSC (परिवार पहचान पत्र)' : 'पटवारी / तहसील कार्यालय; जाने से पहले समय जाँचें') : step.where;
    out.push(`${hi ? '👣 *आपका अगला क़दम:*' : '👣 *Your next step:*'} ${hi ? step.titleHi : step.title}\n${hi ? '📍 कहाँ:' : '📍 Where:'} ${where}\n${hi ? '🎒 साथ ले जाएँ:' : '🎒 Carry:'}\n${carry}${road[1] ? `\n\n${hi ? 'उसके बाद:' : 'After that:'} ${hi ? road[1].titleHi : road[1].title}` : ''}\n\n${T.disclaimer[lang]}`);
  } else out.push(T.disclaimer[lang]);
  out.push(T.after[lang]);
  return out;
}

function applyScan(c: CaseState, s: ScanResult, now: Date): void {
  if (RECORD_KINDS.has(s.kind)) {
    for (const [k, v] of Object.entries(s.fields)) {
      const cur = (c.record as any)[k]; if (!cur || !v.value) continue;
      if (cur.source === 'confirmed' || cur.source === 'self') continue; // never overwrite what the family confirmed
      (c.record as any)[k] = { value: v.value, source: 'extracted', confidence: v.confidence };
    }
  }
  c.docs.push({ id: `wa-${c.docs.length + 1}`, name: s.kind, kind: s.kind as DocKind, addedAt: now.toISOString(), summary: s.summary, facts: s.facts, synthetic: s.synthetic });
  if (s.kind === 'death_certificate' && !c.ownerDeceased) { c.ownerDeceased = true; c.deceasedName ||= c.record.owner.value; }
}

function confirmRecord(c: CaseState): void {
  for (const v of Object.values(c.record)) if (v.source === 'extracted') { v.source = 'confirmed'; delete v.confidence; }
}

/** Handle one incoming message. Mutates the session; returns the replies to send, in order. */
export async function handle(s: Session, m: Incoming, d: BotDeps): Promise<string[]> {
  s.updatedAt = d.now().getTime();
  const text = m.kind === 'text' ? norm(m.text) : '';
  const L = () => s.lang;

  if (m.kind === 'text') {
    if (['मिटाओ', 'mitao', 'delete', 'stop', 'बंद'].includes(text)) { const lang = s.lang; Object.assign(s, newSession(s.updatedAt)); return [T.deleted[lang]]; }
    if (text === 'english') { s.lang = 'en'; if (s.step === 'new' || s.step === 'consent') { s.step = 'consent'; return [T.welcome.en]; } }
    if (['हिंदी', 'हिन्दी', 'hindi'].includes(text)) { s.lang = 'hi'; if (s.step === 'new' || s.step === 'consent') { s.step = 'consent'; return [T.welcome.hi]; } }
    if (RESET.has(text) && s.step !== 'new' && s.step !== 'consent') { const lang = s.lang; Object.assign(s, newSession(s.updatedAt), { lang, step: 'photo' }); return [T.askPhoto[L()]]; }
  }
  if (m.kind === 'audio') return [T.voice[L()]];

  switch (s.step) {
    case 'new': {
      if (m.kind === 'text' && /[a-z]/i.test(m.text) && !/[ऀ-ॿ]/u.test(m.text) && !GREET.test(m.text)) s.lang = 'en';
      s.step = 'consent'; return [T.welcome[L()]];
    }
    case 'consent': {
      if (YES.has(text)) { s.step = 'photo'; s.c.consents.whatsappNotice = true; return [T.askPhoto[L()]]; }
      if (NO.has(text)) { Object.assign(s, newSession(s.updatedAt)); return [T.declined[L()]]; }
      return [T.welcome[L()]];
    }
    case 'confirm': {
      if (m.kind === 'text') {
        const fix = parseCorrection(m.text);
        if (fix) {
          (s.c.record as any)[fix.key] = { value: fix.value, source: 'self' };
          const label = { khewat: L() === 'hi' ? 'खेवट' : 'Khewat', khatauni: L() === 'hi' ? 'खतौनी' : 'Khatauni', khasra: L() === 'hi' ? 'खसरा' : 'Khasra' }[fix.key];
          return [T.fixed(label, fix.value)[L()], T.confirmQ[L()]];
        }
      }
      if (YES.has(text)) {
        confirmRecord(s.c); s.step = 'alive';
        const names = parseOwners(s.c.record.owner.value);
        s.owners = (names.length ? names : [s.c.record.owner.value]).map(name => ({ name, alive: null }));
        return [T.aliveQ(s.owners[0]!.name, 0, s.owners.length)[L()]];
      }
      if (NO.has(text)) { s.step = 'photo'; return [T.askPhoto[L()]]; }
      if (m.kind === 'media') break; // a new photo instead of an answer: read it
      return [T.pickNumber[L()], T.confirmQ[L()]];
    }
    case 'alive': {
      const owners = s.owners ?? (s.owners = [{ name: s.c.record.owner.value, alive: null }]);
      const i = owners.findIndex(o => o.alive === null);
      const cur = owners[i]!;
      if (!YES.has(text) && !NO.has(text)) return [T.pickNumber[L()], T.aliveQ(cur.name, i, owners.length)[L()]];
      cur.alive = YES.has(text); // each owner gets their own answer; one answer is never applied to everyone
      const next = owners.findIndex(o => o.alive === null);
      if (next >= 0) return [T.aliveQ(owners[next]!.name, next, owners.length)[L()]];
      const dead = owners.filter(o => o.alive === false);
      if (!dead.length) { s.c.ownerDeceased = false; s.step = 'done'; return result(s, d.now()); }
      s.c.ownerDeceased = true; s.c.deceasedName = dead[0]!.name; s.step = 'family';
      return [owners.length > 1 ? T.familyOf(dead[0]!.name)[L()] : T.familyQ[L()]];
    }
    case 'family': {
      if (m.kind !== 'text') return [T.familyRetry[L()]];
      if (text === '0') { s.step = 'done'; return result(s, d.now()); }
      const fam = parseFamily(m.text);
      if (!fam) return [T.familyRetry[L()]];
      s.c.heirs = fam.map((h, i) => ({ id: `h${i + 1}`, name: h.name, relation: h.relation, alive: true, away: false }));
      s.step = 'done';
      const hi = L() === 'hi';
      const got = `${hi ? '📝 परिवार:' : '📝 Family:'} ${fam.map(h => `${h.name} (${relLabel(h.relation, L())})`).join(', ')}`;
      return [got, ...result(s, d.now())];
    }
  }

  // 'photo', 'done' (another paper), or a photo sent during 'confirm'
  if (m.kind === 'media') {
    let scan: ScanResult; let sha = '';
    try {
      const f = await d.readMedia(m.mediaId);
      sha = crypto.createHash('sha256').update(f.bytes).digest('hex');
      // Exactly the same file as one already read and added to this case: nothing to do. No AI call, no use of the photo
      // limit, no change to the case or the conversation; repeat the question the person is on.
      if ((s.seen ?? []).some(x => x.sha === sha)) {
        const again = s.step === 'confirm' ? T.confirmQ : s.step === 'done' ? T.after : T.askPhoto;
        return [T.samePhoto[L()], again[L()]];
      }
      if (s.scans >= d.maxScansPerSession) return [T.limit[L()]];
      s.scans += 1;
      await d.onReading?.().catch(() => {});
      scan = await d.scan(f.bytes, f.mime, s.c.jurisdiction);
    } catch { return [T.scanFailed[L()]]; }
    const key = ['owner', 'khewat', 'khasra', 'area'].filter(k => scan.fields[k]?.value).length;
    const isRecord = RECORD_KINDS.has(scan.kind);
    if (!scan.quality.readable || (isRecord && key < 2)) return [T.retake[L()]];
    // Only a usable reading is remembered: a blurry photo sent again gets a real second try.
    s.seen = [...(s.seen ?? []), { sha, scan }].slice(-8);
    applyScan(s.c, scan, d.now());
    if (!isRecord) {
      const hi = L() === 'hi';
      const what = scan.kind === 'death_certificate' ? (hi ? 'मृत्यु प्रमाण पत्र' : 'death certificate') : scan.kind === 'legal_heir' ? (hi ? 'वारिस / परिवार का काग़ज़' : 'heir / family paper') : (hi ? 'काग़ज़' : 'paper');
      const ack = `✅ ${hi ? `${what} मिल गया, केस में जोड़ दिया।` : `Got the ${what} and added it to your case.`}`;
      if (s.step === 'done') return [ack, ...result(s, d.now())];
      return [ack, T.askPhoto[L()]];
    }
    s.step = 'confirm'; s.owners = undefined;
    return [`${readBack(scan, L())}\n\n${T.fixHint[L()]}\n\n${T.confirmQ[L()]}`];
  }
  if (s.step === 'done' && m.kind === 'text' && (GREET.test(m.text) || YES.has(text))) return result(s, d.now());
  return s.step === 'photo' ? [T.askPhoto[L()]] : [T.other[L()]];
}

function relLabel(r: string, lang: Lang): string {
  if (lang === 'en') return r.toLowerCase();
  return ({ Spouse: 'पति/पत्नी', Son: 'बेटा', Daughter: 'बेटी', Mother: 'माँ', Father: 'पिता', Grandson: 'पोता', Granddaughter: 'पोती', Brother: 'भाई', Sister: 'बहन' } as Record<string, string>)[r] ?? r;
}

/** Hand-off line for the reading step, so the routes file can send it before the slow scan. */
export const readingMessage = (lang: Lang) => T.reading[lang];
