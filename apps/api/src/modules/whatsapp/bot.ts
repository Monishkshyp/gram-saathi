import { detectIssues, emptyCase, type CaseState, type DocKind, type Issue } from '@gram-saathi/domain';
import crypto from 'node:crypto';
import type { ScanResult } from '../../ai/prompts.ts';
import { hasFigures, illustrationMessage, inheritanceChecklist, parseShareAnswer, parseWill, shareQuestion, sourcesMessage, stopsHere, WILL_Q, type InheritAnswers, type ShareKey } from './inheritance.ts';

/**
 * Gram Saathi on WhatsApp: one simple guided flow for a family member with a basic phone.
 * Photo of the land record -> read back what we found -> two short questions -> the problems and the next office visit.
 * Pure logic: no network, no database. The routes file feeds it messages and sends back the replies it returns.
 */

export type Lang = 'hi' | 'en';
export type Step = 'new' | 'consent' | 'photo' | 'confirm' | 'idcheck' | 'alive' | 'family' | 'will' | 'shares' | 'done';
export interface Session {
  step: Step; lang: Lang; c: CaseState; scans: number; updatedAt: number;
  /** Owners named in the record, asked about one at a time (alive = true/false once answered). */
  owners?: { name: string; alive: boolean | null }[];
  /** Photos already read and added to the current case in this chat (fingerprint of the exact file + what was read), so the same photo is not sent to the AI twice. Cleared by "new" and "delete", like everything else read in the chat. */
  seen?: { sha: string; scan: ScanResult }[];
  /** Typed corrections, oldest first (kept for this chat only). */
  edits?: { key: FixKey; from: string; to: string }[];
  /** A later land record that disagrees with what the person already confirmed or typed. Nothing in the case is changed by it. */
  conflicts?: { key: FixKey; kept: string; other: string; typed?: boolean }[];
  /** Record numbers still to be checked one by one against the paper (every read number is checked, whatever the AI's confidence). */
  idQueue?: IdKey[];
  /** Every value the AI read for this case, per field, oldest first, kept apart from the current value (provenance). */
  readings?: Partial<Record<FixKey, { value: string; confidence: number; photo: number }[]>>;
  /** The person's statements about the inheritance (will, and the optional share questions). Never verified; results are never stored. */
  inherit?: InheritAnswers;
  /** Share questions still to ask; inheritDone once the share questions were finished (or stopped early). */
  sq?: ShareKey[]; inheritDone?: boolean;
  /** The case facts the finished share answers were given against. If any of them changes, the answers and any example are withdrawn. */
  inheritBasis?: string;
  /** How many share examples (with numbers) this chat has sent, and which one is still valid. A withdrawn example is never shown again. */
  exampleNo?: number; liveExample?: number;
}
type IdKey = 'khewat' | 'khatauni' | 'khasra';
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
const ID_KEYS = new Set(['khewat', 'khatauni', 'khasra']);
const ID_ORDER: IdKey[] = ['khewat', 'khatauni', 'khasra'];
export type FixKey = 'khewat' | 'khatauni' | 'khasra' | 'owner' | 'area' | 'village' | 'tehsil' | 'share';
const FIX_WORDS: [RegExp, FixKey][] = [
  [/^(khewat|खेवट|khata|खाता)$/iu, 'khewat'], [/^(khatauni|खतौनी)$/iu, 'khatauni'], [/^(khasra|खसरा|survey)$/iu, 'khasra'],
  [/^(owner|owners|malik|मालिक|name|naam|नाम)$/iu, 'owner'], [/^(area|rakba|raqba|रकबा|क्षेत्रफल)$/iu, 'area'],
  [/^(village|gaon|gaanv|गाँव|गांव|mauza|मौजा|मौज़ा)$/iu, 'village'], [/^(tehsil|तहसील)$/iu, 'tehsil'], [/^(share|hissa|हिस्सा)$/iu, 'share'],
];
const FIX_MAX: Record<FixKey, number> = { khewat: 40, khatauni: 40, khasra: 40, owner: 200, area: 60, village: 80, tehsil: 80, share: 40 };
/** Words that offer two readings ("112/5/2 or 112//5/2"): the bot must ask, not pick one. */
const ALTERNATIVES = /(^|\s)(or|ya|yaa|या|अथवा)(\s|$)|\?/iu;
export type Correction = { key: FixKey; value: string } | { key?: FixKey; unclear: 'alternatives' | 'no-value' | 'no-field' | 'too-long' };
export const isFix = (c: Correction | null): c is { key: FixKey; value: string } => !!c && 'value' in c;

/**
 * "khasra 112//5/2", "खसरा: 112//5/2", "owner Ramesh Kumar", "रकबा 15 कनाल 4 मरला" -> a correction typed by the person, kept exactly as typed.
 * Returns { unclear } instead of guessing when the message names a field but gives no single value, offers two readings, or is a bare number.
 */
export function parseCorrection(text: string): Correction | null {
  const t = text.trim();
  const m = t.match(/^([^\s:=\-–]+)\s*(?:number|no\.?|नंबर|नं\.?)?\s*[:=\-–]?\s*(\S(?:.*\S)?)?$/su);
  const hit = m ? FIX_WORDS.find(([re]) => re.test(m[1]!)) : undefined;
  if (!hit) {
    // A bare record number ("112//5/2", "K-014") without saying which number it is
    if (t.length <= 40 && /\d/.test(t) && /[/\-–]/.test(t) && !/\s/.test(t)) return { unclear: 'no-field' };
    return null;
  }
  const key = hit[1]; const value = m![2];
  if (!value || /^(no|number|नं|नंबर)$/iu.test(value)) return { key, unclear: 'no-value' };
  if (value.length > FIX_MAX[key]) return { key, unclear: 'too-long' };
  if (ALTERNATIVES.test(value)) return { key, unclear: 'alternatives' };
  if ((ID_KEYS.has(key) || key === 'area') && !/\d/.test(value)) return { key, unclear: 'no-value' };
  // Two separate numbers for one record number ("112/5/2 112//5/2", "45//12, 46//1"). A Haryana "min" suffix (part of a khasra) is allowed.
  if (ID_KEYS.has(key) && (/[,;]/.test(value) || value.replace(/\s*(मिन|min)\.?$/iu, '').trim().split(/\s+/).filter(w => /\d/.test(w)).length > 1)) return { key, unclear: 'alternatives' };
  return { key, value };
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

export function newSession(now = Date.now()): Session { return { step: 'new', lang: 'hi', c: emptyCase(), scans: 0, updatedAt: now, owners: undefined, seen: undefined, edits: undefined, conflicts: undefined, idQueue: undefined, readings: undefined, inherit: undefined, sq: undefined, inheritDone: undefined, inheritBasis: undefined, exampleNo: undefined, liveExample: undefined }; }

const norm = (s: string) => s.trim().toLowerCase().replace(/[।.!?]+$/u, '');
const YES = new Set(['1', 'haan', 'han', 'ha', 'hā', 'yes', 'y', 'ok', 'हाँ', 'हां', 'हा', 'जी', 'जी हाँ', 'ठीक', 'sahi', 'सही']);
const NO = new Set(['2', 'nahi', 'nahin', 'na', 'no', 'n', 'नहीं', 'नही', 'ना', 'galat', 'गलत', 'ग़लत']);
const RESET = new Set(['naya', 'new', 'restart', 'reset', 'नया', 'फिर से', 'start']);
const GREET = /^(hi|hello|hey|namaste|namaskar|नमस्ते|नमस्कार|राम राम|ram ram|start)\b/iu;

const T = {
  welcome: {
    hi: '🙏 नमस्ते! मैं *ग्राम साथी* हूँ।\nमैं आपकी ज़मीन के काग़ज़ (जमाबंदी / इंतक़ाल) पढ़कर बताता हूँ कि कौन-सी बात ठीक करनी है और किस दफ़्तर में क्या लेकर जाना है।\n\n*ज़रूरी बात:* आपकी भेजी फ़ोटो एक AI सेवा पढ़ेगी। जानकारी सिर्फ़ इस बातचीत के लिए हमारे सर्वर पर रखी जाती है, आपके आख़िरी संदेश के लगभग 24 घंटे बाद अपने-आप मिट जाती है, और आप कभी भी *मिटाओ* लिखकर इसे मिटा सकते हैं। WhatsApp (Meta) और AI सेवा अपने नियमों से संदेश रख सकते हैं। यह सलाह है, क़ानूनी फ़ैसला नहीं।\n\nक्या आप सहमत हैं? *1* लिखें = हाँ, *2* = नहीं\n(English के लिए *English* लिखें)',
    en: '🙏 Namaste! I am *Gram Saathi*.\nI read your land papers (Jamabandi / mutation) and tell you what needs fixing and what to carry to which office.\n\n*Please note:* an AI service will read the photo you send. Your details are kept on our server only for this chat, deleted automatically about 24 hours after your last message, and you can type *delete* at any time. WhatsApp (Meta) and the AI service may keep messages under their own rules. This is guidance, not a legal decision.\n\nDo you agree? Type *1* = yes, *2* = no\n(हिंदी के लिए *हिंदी* लिखें)',
  },
  declined: { hi: 'ठीक है, कोई बात नहीं। जब चाहें *नमस्ते* लिखकर फिर से शुरू करें। 🙏', en: 'No problem. Type *hi* whenever you want to start again. 🙏' },
  askPhoto: {
    hi: '📸 अब अपनी *जमाबंदी* (या इंतक़ाल) की एक साफ़ फ़ोटो भेजें।\n• काग़ज़ को सीधा, रोशनी में रखें\n• पूरा पन्ना फ़ोटो में आए\n• हाथ की परछाईं न पड़े',
    en: '📸 Now send one clear photo of your *Jamabandi* (or mutation).\n• Keep the paper flat, in good light\n• The whole page should be in the photo\n• No shadow of your hand',
  },
  reading: { hi: '⏳ पढ़ रहा हूँ… 20-30 सेकंड लगेंगे।', en: '⏳ Reading… this takes 20-30 seconds.' },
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
  fixed: (label: string, value: string, from: string) => ({
    hi: from && from !== value ? `✏️ ${label} \`${from}\` से बदलकर \`${value}\` कर दिया (आपने लिखा)।` : `✏️ ${label}: \`${value}\` (आपने लिखा)।`,
    en: from && from !== value ? `✏️ ${label} changed from \`${from}\` to \`${value}\` (as you typed it).` : `✏️ ${label} set to \`${value}\` (as you typed it).`,
  }),
  unclear: {
    alternatives: { hi: '🤔 आपने एक से ज़्यादा मान लिखे हैं। काग़ज़ पर जो *एक* मान दिखता है, सिर्फ़ वही लिखें, जैसे: *खसरा 112//5/2*। पक्का न हो तो पटवारी से पूछें; मैं अंदाज़ा नहीं लगाऊँगा।', en: '🤔 You wrote more than one value. Type only the *one* value you can see on the paper, like: *khasra 112//5/2*. If you are not sure, ask the patwari; I will not guess.' },
    'no-value': { hi: '🤔 शब्द के बाद मान भी लिखें, जैसे: *खसरा 112//5/2*, *रकबा 16 कनाल*, या *मालिक रमेश कुमार*।', en: '🤔 Write the value after the word, like: *khasra 112//5/2*, *area 16 kanal* or *owner Ramesh Kumar*.' },
    'no-field': { hi: '🤔 यह कौन-सा नंबर है? पहले नाम लिखें: *खसरा …*, *खेवट …* या *खतौनी …*', en: '🤔 Which number is this? Write its name first: *khasra …*, *khewat …* or *khatauni …*' },
    'too-long': { hi: '🤔 यह एक जगह के लिए बहुत लंबा है। छोटा करके फिर लिखें।', en: '🤔 That is too long for one entry. Please type it again, shorter.' },
  },
  idQ: (label: string, value: string, i: number, n: number) => ({
    hi: `🔢 *${label}* (${i + 1}/${n}) — काग़ज़ से *एक-एक निशान* मिलाएँ: \`${value}\`\n(// और / अलग होते हैं; 0 और O, 1 और / भी)\n*1* = बिल्कुल यही है\nग़लत है तो सही नंबर लिखें, जैसे *112//5/2*\n*2* = काग़ज़ पर साफ़ नहीं पढ़ पा रहा`,
    en: `🔢 *${label}* (${i + 1} of ${n}) — compare with your paper *character by character*: \`${value}\`\n(// and / are different; so are 0 and O, 1 and /)\n*1* = exactly the same\nIf it is different, type the correct number, like *112//5/2*\n*2* = I can't read it clearly on the paper`,
  }),
  idUnchecked: (label: string) => ({ hi: `ठीक है, ${label} को "आपने नहीं मिलाया" लिखकर रख रहा हूँ। इसे पटवारी से पक्का करें।`, en: `OK, I will keep ${label} marked "not checked by you". Confirm it with the patwari.` }),
  ownerLocked: { hi: 'मालिक का नाम मालिकों वाले सवालों से पहले ही बदला जा सकता है। बदलना हो तो *नया* लिखें और फ़ोटो फिर से भेजें।', en: 'Owner names can only be changed before the owner questions. To change them, type *new* and send the photo again.' },
  needPhoto: { hi: 'पहले जमाबंदी की फ़ोटो भेजें; फिर मैंने जो पढ़ा उसे आप ठीक कर सकते हैं।', en: 'Send a photo of the record first; then you can correct what I read.' },
  sameRecord: { hi: '✅ यह काग़ज़ उन्हीं बातों से मेल खाता है जिनकी आपने पुष्टि की थी। केस में जोड़ दिया।', en: '✅ This paper matches what you already confirmed. I added it to your case.' },
  conflict: (lines: string) => ({
    hi: `⚠️ यह काग़ज़ आपके केस से मेल *नहीं* खाता:\n${lines}\nमैंने आपके केस में *कुछ नहीं बदला*। अगर यह दूसरी ज़मीन है तो अलग केस के लिए *नया* लिखें। अगर ज़मीन वही है तो काग़ज़ आपस में अलग हैं: पटवारी से पूछें कि कौन-सी बात सही और ताज़ा है।`,
    en: `⚠️ This paper does *not* match your case:\n${lines}\nI have *not* changed your case. If this is a different piece of land, type *new* for a separate case. If it is the same land, the papers disagree: ask the patwari which entry is correct and current.`,
  }),
  familyQ: {
    hi: '🙏 दुख की बात है। अब परिवार के *सभी* सदस्यों के नाम और रिश्ता लिखें, कॉमा से अलग करके। बेटियों को भी लिखें, शादीशुदा हों तब भी।\nजैसे: *मीरा पत्नी, राजू बेटा, सीता बेटी*\n(कोई और नहीं है तो *0* लिखें)',
    en: '🙏 Sorry for your loss. Now write the name and relation of *every* family member, separated by commas. Include daughters, married or not.\nFor example: *Meera wife, Raju son, Sita daughter*\n(type *0* if there is no one)',
  },
  familyRetry: { hi: 'समझ नहीं पाया। ऐसे लिखें: *मीरा पत्नी, राजू बेटा, सीता बेटी* (या *0*)', en: 'I did not understand. Write like this: *Meera wife, Raju son, Sita daughter* (or *0*)' },
  pickNumber: { hi: 'कृपया *1* या *2* लिखें।', en: 'Please type *1* or *2*.' },
  voice: { hi: '🎤 आवाज़ वाला संदेश अभी समझ नहीं पाता। कृपया फ़ोटो भेजें या लिखकर बताएँ।', en: '🎤 I cannot understand voice notes yet. Please send a photo or type your answer.' },
  other: { hi: 'कृपया फ़ोटो भेजें या लिखकर जवाब दें।', en: 'Please send a photo or type your reply.' },
  deleted: { hi: '🗑️ आपकी सारी जानकारी ग्राम साथी के सर्वर से मिटा दी गई। इस चैट के संदेश आपके फ़ोन और WhatsApp पर रहते हैं; उन्हें आप WhatsApp में मिटा सकते हैं। फिर से शुरू करने के लिए *नमस्ते* लिखें।', en: '🗑️ Everything you shared has been deleted from Gram Saathi\'s server. The messages in this chat stay on your phone and with WhatsApp; you can delete them in WhatsApp. Type *hi* to start again.' },
  deceased: (name: string) => ({
    hi: `🔴 इस कॉपी में *${name}* अभी भी मालिक के रूप में दर्ज हैं, और आपने बताया कि उनका देहांत हो चुका है (यह आपकी बताई बात है; मैंने जाँची नहीं)।\nहरियाणा में लागू क़ानून के अनुसार विरासत में ज़मीन पाने वाले को इसकी सूचना पटवारी को देनी होती है, जो इसे इंतक़ाल रजिस्टर में दर्ज करता है (पंजाब भू-राजस्व अधिनियम, 1887, धारा 34)। इंतक़ाल पहले से दर्ज या लंबित हो सकता है — यह जमाबंदी में सिर्फ़ कैफ़ियत में भी दिख सकता है।`,
    en: `🔴 *${name}* is still named as an owner on this copy, and you told me they have passed away (reported by you; I have not checked it).\nUnder the law that applies in Haryana, a person who gets land by inheritance must report it to the patwari, who enters it in the mutation register (Punjab Land Revenue Act, 1887, s. 34). A mutation may already be entered or pending — it may show only as a remark on the Jamabandi.`,
  }),
  stepCopy: {
    hi: '👣 *ज़रूरी नहीं, सिर्फ़ जानकारी:* अगर कोई बैंक, अदालत या दफ़्तर यह रिकॉर्ड माँगे तो उसे आम तौर पर *प्रमाणित प्रति (फ़र्द)* चाहिए, फ़ोटो या मुफ़्त ऑनलाइन प्रिंट नहीं। हरियाणा में जमाबंदी और इंतक़ाल की प्रमाणित प्रति तहसील के फ़र्द केंद्र से मिलती है (हरियाणा सेवा का अधिकार अधिनियम में अधिसूचित सेवा)।\nइस काग़ज़ से मैं कोई और क़दम नहीं सुझा रहा।',
    en: '👣 *Not required, just so you know:* if a bank, court or office asks for this record, they usually want a *certified copy (fard)*, not a photo or a free online print. In Haryana, certified copies of the Jamabandi and mutations are issued at the tehsil fard centre (a service notified under the Haryana Right to Service Act).\nI am not suggesting any other step from this paper.',
  },
  disclaimer: { hi: '_यह सलाह है, क़ानूनी फ़ैसला नहीं। अंतिम निर्णय पटवारी / तहसील कार्यालय का है।_', en: '_This is guidance, not a legal decision. The Patwari / tehsil office decides._' },
  familyAgain: { hi: '📝 नई सूची पुरानी की जगह लेगी। हिस्सों के आपके जवाब और कोई भी उदाहरण हटा दिया गया है; वसीयत के बारे में फिर से पूछूँगा।', en: '📝 The new list will replace the old one. Your share answers and any share example have been withdrawn; I will ask about the will again.' },
  after: { hi: 'और काग़ज़ (जैसे मृत्यु प्रमाण पत्र) है तो उसकी फ़ोटो भेजें। नया केस: *नया* लिखें। सब मिटाने के लिए: *मिटाओ*', en: 'Have another paper (like the death certificate)? Send its photo. New case: type *new*. To delete everything: *delete*' },
};

const LABEL: Record<FixKey | 'year', { hi: string; en: string }> = {
  owner: { hi: 'मालिक', en: 'Owner' }, share: { hi: 'हिस्सा', en: 'Share' }, village: { hi: 'गाँव', en: 'Village' }, tehsil: { hi: 'तहसील', en: 'Tehsil' },
  khewat: { hi: 'खेवट', en: 'Khewat' }, khatauni: { hi: 'खतौनी', en: 'Khatauni' }, khasra: { hi: 'खसरा', en: 'Khasra' }, area: { hi: 'रकबा', en: 'Area' }, year: { hi: 'साल', en: 'Year' },
};
/** Fields a later land record is compared on. */
const CONFLICT_KEYS: FixKey[] = ['owner', 'khewat', 'khatauni', 'khasra', 'village', 'area'];
const fmt = (k: string, v: string) => (ID_KEYS.has(k) ? `\`${v}\`` : `*${v}*`);
const areaOf = (c: CaseState) => (c.record.area.value ? `${c.record.area.value}${c.record.unit.value ? ' ' + c.record.unit.value : ''}` : '');

const ISSUE_HI: Record<string, string> = {
  'deceased-owner': 'मालिक का देहांत हो चुका है, पर रिकॉर्ड में अभी भी उन्हीं का नाम है। विरासत का इंतक़ाल (नाम चढ़वाना) करवाना होगा।',
  'name-id-mismatch': 'आपके पहचान पत्र और दूसरे काग़ज़ में नाम की वर्तनी अलग है।',
  'name-owner-mismatch': 'आवेदक का नाम रिकॉर्ड में लिखे मालिक के नाम से मेल नहीं खाता।',
  area: 'अलग-अलग काग़ज़ों में ज़मीन का रकबा (क्षेत्रफल) अलग लिखा है।',
  'heirs-away': 'कुछ वारिस गाँव से बाहर रहते हैं — उनकी सहमति के काग़ज़ लगेंगे।',
  'old-record': 'आपकी जमाबंदी की कॉपी पुरानी है — नई कॉपी निकलवाएँ।',
  remarks: 'रिकॉर्ड के "कैफ़ियत" (remarks) कॉलम में कुछ लिखा है — पटवारी से इसका मतलब पूछें।',
  'low-confidence': 'फ़ोटो से पढ़ी कुछ बातें पक्की नहीं हैं — असली काग़ज़ से मिलाएँ।',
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

/**
 * What the case holds now, after a reading: values come from the case (so a value the person typed is shown as typed, never
 * the photo's version), with a note where this photo shows something different, and a plain line for record numbers not read.
 */
function readBack(c: CaseState, s: ScanResult, lang: Lang): string {
  const f = s.fields; const hi = lang === 'hi'; const notes: string[] = [];
  const show = (key: FixKey | 'year') => {
    const cur = (c.record as any)[key] as { value: string; source: string; confidence?: number };
    const label = LABEL[key][lang];
    const read = f[key]?.value ?? null;
    if (!cur?.value) {
      // Record numbers that were not read are named, so a missing number is never silently skipped.
      if (key === 'khewat' || key === 'khasra') return `• ${label}: ${hi ? '— पढ़ा नहीं जा सका ⚠️ (काग़ज़ पर दिखे तो लिखें)' : '— not read ⚠️ (type it if you can see it on the paper)'}`;
      return null;
    }
    const v = key === 'area' ? areaOf(c) : cur.value;
    if (cur.source === 'self' || cur.source === 'confirmed') {
      if (read && read.trim() !== cur.value.trim()) notes.push(hi ? `• ${label}: इस फ़ोटो में ${fmt(key, read)} दिखा; आपका ${cur.source === 'self' ? 'लिखा' : 'पुष्टि किया'} ${fmt(key, cur.value)} रखा है` : `• ${label}: this photo shows ${fmt(key, read)}; I kept ${fmt(key, cur.value)} that you ${cur.source === 'self' ? 'typed' : 'confirmed'}`);
      return `• ${label}: ${fmt(key, v)} ${cur.source === 'self' ? (hi ? '✏️ (आपने लिखा)' : '✏️ (you typed this)') : (hi ? '(आपने पुष्टि की)' : '(you confirmed this)')}`;
    }
    const conf = cur.confidence ?? 1;
    // Record numbers are shown character for character in monospace, so "112//5/2" cannot look like "112/5/2".
    // Live test, 12 Dec 2026: the AI read "112//5/2" as "112/5/2" four times out of four, each time with confidence 1.0.
    // Confidence is therefore never treated as proof: EVERY record number that was read is flagged here and then
    // checked by the person one by one (step 'idcheck'), whatever confidence the AI reported.
    if (ID_KEYS.has(key)) return `• ${label}: \`${v}\`${hi ? ' ⚠️ (आगे एक-एक करके मिलाएँगे)' : ' ⚠️ (you will check this next)'}`;
    return `• ${label}: *${v}*${conf < LOW ? (hi ? ' (पक्का नहीं)' : ' (not sure)') : ''}`;
  };
  const lines = (['owner', 'share', 'village', 'tehsil', 'khewat', 'khatauni', 'khasra', 'area', 'year'] as const).map(show).filter(Boolean);
  const head = hi ? '📄 मैंने आपके काग़ज़ में यह पढ़ा:' : '📄 This is what I read:';
  const diff = notes.length ? `\n\n${hi ? '📝 आपकी लिखी/पुष्टि की गई बातें नहीं बदलीं:' : '📝 What you typed or confirmed was not changed:'}\n${notes.join('\n')}` : '';
  const demo = s.synthetic ? (hi ? '\n_(यह नमूना / डेमो काग़ज़ है)_' : '\n_(This is a sample / demo paper)_') : '';
  return `${head}\n${lines.join('\n')}${diff}${demo}`;
}

/** Fields of a new land record that disagree with what the person already confirmed or typed. */
function conflictsWith(c: CaseState, scan: ScanResult): { key: FixKey; kept: string; other: string; typed: boolean }[] {
  const out: { key: FixKey; kept: string; other: string; typed: boolean }[] = [];
  for (const k of CONFLICT_KEYS) {
    const cur = (c.record as any)[k] as { value: string; source: string };
    const read = scan.fields[k]?.value;
    if (!read || !cur?.value || (cur.source !== 'confirmed' && cur.source !== 'self')) continue;
    if (read.trim() !== cur.value.trim()) out.push({ key: k, kept: cur.value, other: read, typed: cur.source === 'self' });
  }
  return out;
}

/** What the checklist is based on, and how each value got there. Nothing here has been checked against the official record. */
function basis(s: Session): string {
  const c = s.c; const hi = s.lang === 'hi';
  const how = (k: FixKey, src: string) => {
    const id = ID_KEYS.has(k);
    if (src === 'self') {
      const read = (s.readings?.[k] ?? []).map(r => r.value).filter(v => v !== (c.record as any)[k].value);
      const was = read.length ? (hi ? ` (फ़ोटो में पढ़ा गया था: ${read.map(v => fmt(k, v)).join(', ')})` : ` (the photo was read as ${read.map(v => fmt(k, v)).join(', ')})`) : '';
      return (hi ? 'आपने लिखा' : 'you typed it') + was;
    }
    if (src === 'confirmed') return id ? (hi ? 'पढ़ा गया, आपने काग़ज़ से मिलाया' : 'read from the photo, you checked it against the paper') : (hi ? 'पढ़ा गया, आपने पुष्टि की' : 'read from the photo, you confirmed it');
    if (src === 'extracted') return id ? (hi ? 'फ़ोटो से पढ़ा, आपने *नहीं* मिलाया ⚠️' : 'read from the photo, *not* checked by you ⚠️') : (hi ? 'फ़ोटो से पढ़ा, पुष्टि नहीं हुई' : 'read from the photo, not confirmed');
    return hi ? 'पढ़ा नहीं जा सका' : 'not read';
  };
  const keys: FixKey[] = ['owner', 'village', 'tehsil', 'khewat', 'khatauni', 'khasra', 'area'];
  const lines = keys.map(k => { const f = (c.record as any)[k] as { value: string; source: string }; const v = k === 'area' ? areaOf(c) : f.value; return `• ${LABEL[k][s.lang]}: ${v ? `${fmt(k, v)} — ${how(k, f.source)}` : `— ${how(k, 'empty')}`}`; });
  const edits = (s.edits ?? []).filter(e => e.from && e.from !== e.to).map(e => `• ${LABEL[e.key][s.lang]}: ${fmt(e.key, e.from)} → ${fmt(e.key, e.to)}`);
  return `${hi ? '📋 *यह सूची इन बातों पर आधारित है* (सरकारी रिकॉर्ड से जाँची नहीं गईं):' : '📋 *This list is based on* (none of it checked against the official record):'}\n${lines.join('\n')}${edits.length ? `\n${hi ? '✏️ आपके सुधार:' : '✏️ Your corrections:'}\n${edits.join('\n')}` : ''}`;
}

/** Extra plain-language findings the shared issue rules do not cover in this chat: conflicting papers, missing record numbers, no heirs listed. */
function chatFindings(s: Session): string[] {
  const c = s.c; const hi = s.lang === 'hi'; const out: string[] = [];
  if (s.conflicts?.length) out.push(`🔴 ${hi ? 'आपके काग़ज़ आपस में अलग हैं' : 'Your papers disagree'}: ${s.conflicts.map(x => `${LABEL[x.key][s.lang]} ${fmt(x.key, x.kept)} ${hi ? 'बनाम' : 'vs'} ${fmt(x.key, x.other)}`).join('; ')}. ${hi ? 'आवेदन से पहले पटवारी से पूछें कि कौन-सा सही और ताज़ा है।' : 'Ask the patwari which is correct and current before applying.'}`);
  const missing = (['khewat', 'khasra'] as const).filter(k => !c.record[k].value);
  if (missing.length) out.push(`🟡 ${hi ? `काग़ज़ से पढ़ा नहीं जा सका: ${missing.map(k => LABEL[k].hi).join(', ')}। दफ़्तर में ये नंबर चाहिए होंगे — काग़ज़ पर दिखें तो लिखें (जैसे *खसरा 112//5/2*), वरना पटवारी से पूछें।` : `Not read from your paper: ${missing.map(k => LABEL[k].en).join(', ')}. The office will need these numbers — type them if you can see them (like *khasra 112//5/2*), or ask the patwari.`}`);
  const unchecked = ID_ORDER.filter(k => c.record[k].value && c.record[k].source === 'extracted');
  if (unchecked.length) out.push(`🟡 ${hi ? `आपने काग़ज़ से नहीं मिलाया: ${unchecked.map(k => `${LABEL[k].hi} ${fmt(k, c.record[k].value)}`).join(', ')}। इस्तेमाल से पहले एक-एक निशान मिलाएँ या पटवारी से पक्का करें।` : `Not checked against your paper: ${unchecked.map(k => `${LABEL[k].en} ${fmt(k, c.record[k].value)}`).join(', ')}. Check it character by character before using it, or confirm it with the patwari.`}`);
  if (c.ownerDeceased && !c.heirs.length) out.push(`🟡 ${hi ? 'परिवार के सदस्यों के नाम नहीं मिले। विरासत इंतक़ाल में हर वारिस (शादीशुदा बेटियाँ भी) का नाम चाहिए; पटवारी पूरी सूची माँगेंगे।' : 'No family members were listed. An inheritance mutation needs every legal heir (married daughters too); the patwari will ask for the full list.'}`);
  return out;
}

/** Units the shared area check cannot convert (kanal, marla, sarsai, bigha, biswa, killa). Such areas are shown exactly as written and never compared. */
const LOCAL_UNIT = /kanal|marla|sarsai|bigha|biswa|kill?a|कनाल|मरला|सरसाई|बीघा|बिस्वा|किल्ला|किला/iu;
const METRIC_UNIT = /hectare|\bha\b|acre|sq\.?\s?m|square met|हेक्टेयर|एकड़/iu;
/** The shared rules may compare areas only when the record's unit is stated and is one they convert exactly. */
function areaComparable(c: CaseState): boolean {
  const text = `${c.record.area.value} ${c.record.unit.value}`;
  return !LOCAL_UNIT.test(text) && METRIC_UNIT.test(text);
}

/** Every case fact a share example depends on, apart from the share answers themselves: the deceased, the family list, the record's owner and share, the state. */
const basisOf = (s: Session) => JSON.stringify([s.c.jurisdiction, s.c.ownerDeceased, s.c.deceasedName, s.c.heirs.map(h => [h.name, h.relation, h.alive]), s.c.record.owner.value, s.c.record.share.value]);
type Superseded = 'deceased' | 'family' | 'record' | 'state' | 'reanswer' | 'family-cmd' | 'new-case';
const SUPERSEDED: Record<Superseded, { hi: string; en: string }> = {
  deceased: { hi: 'उसके बाद दिवंगत व्यक्ति बदला', en: 'the person who died changed after it was sent' },
  family: { hi: 'उसके बाद परिवार की सूची बदली', en: 'the family list changed after it was sent' },
  record: { hi: 'उसके बाद रिकॉर्ड में मालिक या हिस्सा बदला', en: "the record's owner or share changed after it was sent" },
  state: { hi: 'उसके बाद राज्य बदला', en: 'the state changed after it was sent' },
  reanswer: { hi: 'आप हिस्सों के सवालों के जवाब फिर से दे रहे हैं', en: 'you are answering the share questions again' },
  'family-cmd': { hi: 'आप परिवार की सूची बदल रहे हैं', en: 'you are changing the family list' },
  'new-case': { hi: 'आपने नया केस शुरू किया', en: 'you started a new case' },
};
/** The explicit notice that an earlier example no longer applies (once), or '' if no example with numbers is live. */
function supersede(s: Session, why: Superseded[]): string {
  const n = s.liveExample; s.liveExample = undefined;
  if (!n || !why.length) return '';
  const r = why.map(w => SUPERSEDED[w][s.lang]).join(s.lang === 'hi' ? '; ' : '; ');
  return s.lang === 'hi'
    ? `⚠️ *हिस्सों का उदाहरण ${n} वापस लिया गया* — ${r}। उसके अंक अब लागू नहीं हैं: उनका इस्तेमाल न करें, न आगे भेजें। वे आगे किसी संदेश में नहीं दिखेंगे।`
    : `⚠️ *Share example ${n} is withdrawn* — ${r}. Its numbers no longer apply: do not use or forward them. They will not appear in any later message.`;
}
/** If a fact changed after the share questions were answered, withdraw the answers (keeping only the will answer, which the checklist uses) and say which fact changed. */
function withdrawIfStale(s: Session): Superseded[] | null {
  if (!s.inheritDone || s.inheritBasis === basisOf(s)) return null;
  const was = JSON.parse(s.inheritBasis ?? '[]') as unknown[], now = JSON.parse(basisOf(s)) as unknown[];
  const diff = (i: number) => JSON.stringify(was[i]) !== JSON.stringify(now[i]);
  const why: Superseded[] = [];
  if (diff(1) || diff(2)) why.push('deceased');
  if (diff(3)) why.push('family');
  if (diff(4) || diff(5)) why.push('record');
  if (diff(0)) why.push('state');
  s.inherit = s.inherit?.will ? { will: s.inherit.will } : {}; s.inheritDone = false; s.inheritBasis = undefined; s.sq = undefined;
  return why;
}

function result(s: Session, now: Date): string[] {
  const stale = withdrawIfStale(s);
  const notice = stale ? supersede(s, stale) : '';
  const c = s.c, lang = s.lang;
  const hi = lang === 'hi';
  const comparable = areaComparable(c);
  // Area findings need a conversion; for kanal / marla (or a missing unit) there is no supported one, so none is made.
  const issues = detectIssues(c, now).filter(i => i.id !== 'low-confidence' && (comparable || !i.id.startsWith('area-')));
  const icon = (i: Issue) => (i.severity === 'high' ? '🔴' : i.severity === 'medium' ? '🟡' : '⚪');
  // The deceased-owner finding is worded for WhatsApp: it cites the law it relies on and does not assume no mutation is pending.
  const issueText = (i: Issue) => (i.id === 'deceased-owner' ? T.deceased(c.deceasedName)[lang].replace(/^🔴 /u, '') : hi ? ISSUE_HI[i.id.startsWith('area-') ? 'area' : i.id] ?? i.title : `${i.title}. ${i.action}`);
  const lines = [...chatFindings(s), ...issues.slice(0, 5).map(i => `${icon(i)} ${issueText(i)}`)];
  const first = lines.length
    ? `${hi ? (lines.length > 1 ? `🔍 मुझे *${lines.length}* बातें मिलीं जिन पर ध्यान देना है:` : '🔍 मुझे *1* बात मिली जिस पर ध्यान देना है:') : `🔍 I found *${lines.length}* thing${lines.length > 1 ? 's' : ''} to sort out:`}\n\n${lines.join('\n\n')}`
    : hi ? '✅ जो जाँच मैं इस काग़ज़ और आपके जवाबों से कर सकता हूँ, उनमें मुझे कोई दिक़्क़त नहीं मिली।' : '✅ In the checks I can do from this paper and your answers, I did not find a problem.';
  const areaChecked = comparable ? (hi ? ', और आपने और काग़ज़ भेजे हों तो रकबा मेल खाता है या नहीं' : ', and (if you sent more papers) whether the area matches') : '';
  const areaNot = comparable ? '' : (hi ? ', अलग-अलग काग़ज़ों में रकबा मेल खाता है या नहीं (कनाल / मरला जैसा लिखा है वैसा ही दिखाया है; मैं इन्हें बदलता या मिलाता नहीं)' : ', whether the area matches other papers (kanal / marla are shown exactly as written; I do not convert or compare them)');
  const scope = hi
    ? `🔎 *मैंने जाँचा:* गुज़र चुके मालिक का नाम रिकॉर्ड में है या नहीं, यह कॉपी कितनी पुरानी है, कैफ़ियत (remarks) कॉलम${areaChecked}।\n*नहीं जाँच सका:* यह सबसे नई जमाबंदी है या नहीं, इस पन्ने पर न दिखे पुराने या लंबित इंतक़ाल, क़र्ज़/गिरवी, कोर्ट केस, ज़मीन की असली हद${areaNot}। ये सिर्फ़ पटवारी / तहसील बता सकते हैं।`
    : `🔎 *What I checked:* whether an owner who has passed away is still named in the record, how old this copy is, the remarks column${areaChecked}.\n*What I could not check:* whether this is the latest record, older or pending mutations not on this page, loans or mortgages, court cases, the boundaries on the ground${areaNot}. Only the patwari / tehsil can confirm those.`;
  const owners = s.owners ?? [];
  const dead = owners.filter(o => o.alive === false);
  const ownerLines = owners.length > 1 ? (hi ? '👥 *मालिक:*\n' : '👥 *Owners:*\n') + owners.map(o => o.alive === false
    ? (hi ? `• ${o.name}: देहांत हो गया → इनके हिस्से की विरासत की सूचना पटवारी को दें (अगर पहले से दर्ज न हो)` : `• ${o.name}: passed away → report the inheritance of their share to the patwari (unless it is already entered)`)
    : (hi ? `• ${o.name}: जीवित → इनके हिस्से के बारे में इस बातचीत में कोई क़दम नहीं` : `• ${o.name}: alive → no step for their share in this chat`)).join('\n')
    + (dead.length > 1 ? (hi ? `\n_यह बातचीत ${dead[0]!.name} के परिवार के लिए है। गुज़र चुके हर मालिक की विरासत अलग से देखी जाती है; बाकी के लिए *नया* लिखकर फिर से शुरू करें।_` : `\n_This chat covers ${dead[0]!.name}'s family. Each owner who has passed away is a separate inheritance; type *new* to go through the others._`) : '') : null;
  const body = `${first}\n\n${basis(s)}\n\n${scope}`;
  // An explicit notice that an earlier example is withdrawn goes first, before the new summary.
  const out = [...(notice ? [notice] : []), ...(ownerLines ? [ownerLines, body] : [body])];
  const deceasedOnRecord = issues.some(i => i.id === 'deceased-owner');
  if (deceasedOnRecord) {
    const prov = (src: string) => (src === 'self' ? (hi ? 'आपने लिखा' : 'you typed it') : src === 'confirmed' ? (hi ? 'आपने मिलाया' : 'checked by you') : (hi ? 'आपने नहीं मिलाया' : 'not checked by you'));
    const identifiers = ID_ORDER.map(k => (c.record[k].value ? `${LABEL[k][lang]} \`${c.record[k].value}\` (${prov(c.record[k].source)})` : `${LABEL[k][lang]}: ${hi ? 'पढ़ा नहीं जा सका' : 'not read'}`));
    out.push(`${inheritanceChecklist({ lang, jurisdiction: c.jurisdiction, deceased: c.deceasedName, will: s.inherit?.will, identifiers })}\n\n${T.disclaimer[lang]}`);
    out.push(illustrationMessage(s.inherit, !!s.inheritDone, c.deceasedName, c.heirs.map(h => ({ name: h.name, relation: h.relation })), c.jurisdiction, lang, s.liveExample));
  } else out.push(`${T.stepCopy[lang]}\n\n${T.disclaimer[lang]}`);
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

/** "1" on the read-back confirms everything except record numbers, which are checked one by one (see 'idcheck'). */
function confirmRecord(c: CaseState): void {
  for (const [k, v] of Object.entries(c.record)) if (v.source === 'extracted' && !ID_KEYS.has(k)) { v.source = 'confirmed'; delete v.confidence; }
}

/** Remembers what the AI read for each field (kept apart from the current value, for provenance). */
function noteReadings(s: Session, scan: ScanResult): void {
  const photo = (s.readings ? Math.max(0, ...Object.values(s.readings).flat().map(r => r!.photo)) : 0) + 1;
  for (const k of [...ID_ORDER, 'owner', 'area', 'village', 'tehsil', 'share'] as FixKey[]) {
    const v = scan.fields[k]?.value; if (!v) continue;
    s.readings = { ...(s.readings ?? {}), [k]: [...(s.readings?.[k] ?? []), { value: v, confidence: scan.fields[k]!.confidence, photo }].slice(-8) };
  }
}

/** After the record numbers are checked (or none were read): the owner questions. */
function startOwners(s: Session): string[] {
  s.step = 'alive'; s.idQueue = undefined;
  const names = parseOwners(s.c.record.owner.value);
  s.owners = (names.length ? names : [s.c.record.owner.value]).map(name => ({ name, alive: null }));
  return [T.aliveQ(s.owners[0]!.name, 0, s.owners.length)[s.lang]];
}

/** The next record number to check, or the owner questions when none is left. */
function nextId(s: Session): string[] {
  const q = (s.idQueue ?? []).filter(k => s.c.record[k].value && s.c.record[k].source === 'extracted');
  s.idQueue = q;
  if (!q.length) return startOwners(s);
  const total = ID_ORDER.filter(k => s.c.record[k].value).length;
  const done = total - q.length;
  return [T.idQ(LABEL[q[0]!][s.lang], s.c.record[q[0]!].value, done, total)[s.lang]];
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
    if (RESET.has(text) && s.step !== 'new' && s.step !== 'consent') { const notice = supersede(s, ['new-case']); const lang = s.lang; Object.assign(s, newSession(s.updatedAt), { lang, step: 'photo' }); return [...(notice ? [notice] : []), T.askPhoto[L()]]; }
  }
  if (m.kind === 'audio') return [T.voice[L()]];

  if (m.kind === 'text' && ['sources', 'source', 'स्रोत'].includes(text)) return [sourcesMessage(L()), ...(s.step === 'new' || s.step === 'consent' ? [] : s.step === 'done' ? [T.after[L()]] : repeatQuestion(s, d.now()))];
  if (m.kind === 'text' && ['shares', 'हिस्से'].includes(text)) {
    if (s.step !== 'done' || !s.c.ownerDeceased) return [L() === 'hi' ? 'हिस्सों का उदाहरण तभी, जब बातचीत पूरी हो और किसी मालिक का देहांत हुआ हो।' : 'A share illustration is only available at the end of a conversation where an owner has passed away.', ...(s.step === 'new' || s.step === 'consent' ? [] : s.step === 'done' ? [T.after[L()]] : repeatQuestion(s, d.now()))];
    // Starting again withdraws any earlier illustration: answers are cleared and nothing derived was ever stored.
    const notice = supersede(s, ['reanswer']);
    s.inherit = {}; s.inheritDone = false; s.inheritBasis = undefined; s.step = 'shares';
    s.sq = ['will', 'hsa', 'sex', 'date', 'property', 'interest', ...(s.c.heirs.some(h => h.relation === 'Mother') ? [] : ['mother' as const]), 'family'];
    return [...(notice ? [notice] : []), shareQuestion(s.sq[0]!, s.c.deceasedName, L(), s.c.record.share.value)];
  }
  if (m.kind === 'text' && ['family', 'परिवार'].includes(text)) {
    if (s.step !== 'done' || !s.c.ownerDeceased) return [L() === 'hi' ? 'परिवार की सूची बदलना बातचीत पूरी होने के बाद ही, जब किसी मालिक का देहांत हुआ हो।' : 'The family list can be changed at the end of a conversation where an owner has passed away.', ...(s.step === 'new' || s.step === 'consent' ? [] : s.step === 'done' ? [T.after[L()]] : repeatQuestion(s, d.now()))];
    // A new family list changes who would inherit, so every share answer and any example are withdrawn at once.
    const notice = supersede(s, ['family-cmd']);
    s.inherit = undefined; s.inheritDone = false; s.inheritBasis = undefined; s.sq = undefined; s.step = 'family';
    return [...(notice ? [notice] : []), T.familyAgain[L()], ...repeatQuestion(s, d.now())];
  }
  // A typed correction ("khasra 112//5/2", "owner …", "area …") at any point after a reading. Unclear ones are asked about, never guessed.
  // Not during the share questions, whose answers are fractions such as "1/2".
  if (m.kind === 'text' && s.step !== 'new' && s.step !== 'consent' && s.step !== 'shares') {
    let fix = parseCorrection(m.text);
    // While a record number is being checked, a bare value ("112//5/2") is a correction to that number.
    if (s.step === 'idcheck' && s.idQueue?.length && !YES.has(text) && !NO.has(text) && (!fix || (!isFix(fix) && fix.unclear === 'no-field'))) fix = parseCorrection(`${s.idQueue[0]} ${m.text}`);
    if (fix && !(s.step === 'family' && fix.key === 'owner')) {
      if (s.step === 'photo') return [T.needPhoto[L()]];
      // After the result, an unclear or refused correction repeats only the short "what next" line, not the whole checklist.
      const again = s.step === 'done' ? [T.after[L()]] : repeatQuestion(s, d.now());
      if (!isFix(fix)) return [fix.unclear === 'no-field' ? T.unclear['no-field'][L()] : T.unclear[fix.unclear][L()], ...again];
      if (fix.key === 'owner' && s.step !== 'confirm' && s.step !== 'idcheck') return [T.ownerLocked[L()], ...again];
      const from = fix.key === 'area' ? areaOf(s.c) : (s.c.record as any)[fix.key].value as string;
      (s.c.record as any)[fix.key] = { value: fix.value, source: 'self' };
      if (fix.key === 'area' && /\p{L}/u.test(fix.value)) s.c.record.unit = { value: '', source: 'self' }; // the unit is part of what was typed
      s.edits = [...(s.edits ?? []), { key: fix.key, from, to: fix.value }].slice(-20);
      if (s.idQueue) s.idQueue = s.idQueue.filter(k => k !== fix.key); // a typed number is the person's own; it needs no further check
      return [T.fixed(LABEL[fix.key][L()], fix.value, from)[L()], ...repeatQuestion(s, d.now())];
    }
  }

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
      if (YES.has(text)) {
        confirmRecord(s.c);
        // Every record number that was read is checked by the person, one at a time, whatever the AI's confidence.
        s.idQueue = ID_ORDER.filter(k => s.c.record[k].value && s.c.record[k].source === 'extracted');
        if (!s.idQueue.length) return startOwners(s);
        s.step = 'idcheck'; return nextId(s);
      }
      if (NO.has(text)) { s.step = 'photo'; return [T.askPhoto[L()]]; }
      if (m.kind === 'media') break; // a new photo instead of an answer: read it
      return [T.pickNumber[L()], T.confirmQ[L()]];
    }
    case 'idcheck': {
      const k = (s.idQueue ?? [])[0];
      if (!k) return startOwners(s);
      if (YES.has(text)) { s.c.record[k] = { value: s.c.record[k].value, source: 'confirmed' }; return nextId(s); }
      if (NO.has(text)) { s.idQueue = s.idQueue!.slice(1); return [T.idUnchecked(LABEL[k][L()])[L()], ...nextId(s)]; }
      return [T.pickNumber[L()], ...nextId(s)]; // a photo or anything else: not read, not taken as an answer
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
      if (text === '0') { s.c.heirs = []; s.step = 'will'; return [WILL_Q[L()]]; }
      const fam = parseFamily(m.text);
      if (!fam) return [T.familyRetry[L()]];
      s.c.heirs = fam.map((h, i) => ({ id: `h${i + 1}`, name: h.name, relation: h.relation, alive: true, away: false }));
      s.step = 'will';
      const hi = L() === 'hi';
      const got = `${hi ? '📝 परिवार (आपकी दी हुई सूची):' : '📝 Family (as you listed them):'} ${fam.map(h => `${h.name} (${relLabel(h.relation, L())})`).join(', ')}`;
      return [got, WILL_Q[L()]];
    }
    case 'will': {
      const w = m.kind === 'text' ? parseWill(text) : null;
      if (!w) return [L() === 'hi' ? 'कृपया *1*, *2*, *3* या *4* लिखें।' : 'Please type *1*, *2*, *3* or *4*.', WILL_Q[L()]];
      s.inherit = { ...(s.inherit ?? {}), will: w }; s.step = 'done';
      return result(s, d.now());
    }
    case 'shares': {
      const k = (s.sq ?? [])[0];
      if (!k) { s.step = 'done'; return result(s, d.now()); }
      const v = m.kind === 'text' ? parseShareAnswer(k, m.text) : undefined;
      if (v === undefined) return [L() === 'hi' ? 'समझ नहीं पाया; दिए गए विकल्पों में से लिखें।' : 'I did not understand; please answer with one of the options.', shareQuestion(k, s.c.deceasedName, L(), s.c.record.share.value)];
      s.inherit = { ...(s.inherit ?? {}), [k]: v } as InheritAnswers; s.sq = s.sq!.slice(1);
      if (stopsHere(k, v) || !s.sq.length) {
        s.sq = undefined; s.inheritDone = true; s.inheritBasis = basisOf(s); s.step = 'done';
        // Number each example that has figures, so a later withdrawal can name exactly which one no longer applies.
        if (hasFigures(s.inherit, s.c.heirs.map(h => ({ name: h.name, relation: h.relation })), s.c.jurisdiction)) { s.exampleNo = (s.exampleNo ?? 0) + 1; s.liveExample = s.exampleNo; }
        return result(s, d.now());
      }
      return [shareQuestion(s.sq[0]!, s.c.deceasedName, L(), s.c.record.share.value)];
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
    if (!isRecord) {
      s.seen = [...(s.seen ?? []), { sha, scan }].slice(-8);
      applyScan(s.c, scan, d.now());
      const hi = L() === 'hi';
      const what = scan.kind === 'death_certificate' ? (hi ? 'मृत्यु प्रमाण पत्र' : 'death certificate') : scan.kind === 'legal_heir' ? (hi ? 'वारिस / परिवार का काग़ज़' : 'heir / family paper') : (hi ? 'काग़ज़' : 'paper');
      const ack = `✅ ${hi ? `${what} मिल गया, केस में जोड़ दिया।` : `Got the ${what} and added it to your case.`}`;
      if (s.step === 'done') return [ack, ...result(s, d.now())];
      return [ack, T.askPhoto[L()]];
    }
    noteReadings(s, scan);
    if (s.step === 'done') {
      // The record was already confirmed: a later land record never overwrites it and never restarts the questions.
      const diff = conflictsWith(s.c, scan);
      s.seen = [...(s.seen ?? []), { sha, scan }].slice(-8);
      s.c.docs.push({ id: `wa-${s.c.docs.length + 1}`, name: scan.kind, kind: scan.kind as DocKind, addedAt: d.now().toISOString(), summary: scan.summary, facts: scan.facts, synthetic: scan.synthetic });
      if (diff.length) {
        for (const x of diff) if (!(s.conflicts ?? []).some(y => y.key === x.key && y.other === x.other)) s.conflicts = [...(s.conflicts ?? []), x];
        const lines = diff.map(x => `• ${LABEL[x.key][L()]}: ${L() === 'hi' ? `आपके केस में ${fmt(x.key, x.kept)} (${x.typed ? 'आपने लिखा' : 'आपने पुष्टि की'}), इस काग़ज़ में ${fmt(x.key, x.other)}` : `your case has ${fmt(x.key, x.kept)} (${x.typed ? 'you typed it' : 'you confirmed it'}), this paper shows ${fmt(x.key, x.other)}`}`).join('\n');
        return [T.conflict(lines)[L()], ...result(s, d.now())];
      }
      return [T.sameRecord[L()], ...result(s, d.now())];
    }
    s.seen = [...(s.seen ?? []), { sha, scan }].slice(-8);
    applyScan(s.c, scan, d.now());
    s.step = 'confirm'; s.owners = undefined;
    return [`${readBack(s.c, scan, L())}\n\n${T.fixHint[L()]}\n\n${T.confirmQ[L()]}`];
  }
  if (s.step === 'done' && m.kind === 'text' && (GREET.test(m.text) || YES.has(text))) return result(s, d.now());
  return s.step === 'photo' ? [T.askPhoto[L()]] : [T.other[L()]];
}

/** The question the person is on, asked again after a side message (a correction, a note). */
function repeatQuestion(s: Session, now: Date): string[] {
  const L = s.lang;
  if (s.step === 'confirm') return [T.confirmQ[L]];
  if (s.step === 'idcheck') return nextId(s);
  if (s.step === 'alive') { const o = s.owners ?? []; const i = o.findIndex(x => x.alive === null); return i >= 0 ? [T.aliveQ(o[i]!.name, i, o.length)[L]] : []; }
  if (s.step === 'will') return [WILL_Q[L]];
  if (s.step === 'shares') return s.sq?.length ? [shareQuestion(s.sq[0]!, s.c.deceasedName, L, s.c.record.share.value)] : [];
  if (s.step === 'family') { const o = s.owners ?? []; return [o.length > 1 ? T.familyOf(s.c.deceasedName)[L] : T.familyQ[L]]; }
  if (s.step === 'done') return result(s, now);
  if (s.step === 'photo') return [T.askPhoto[L]];
  return [];
}

function relLabel(r: string, lang: Lang): string {
  if (lang === 'en') return r.toLowerCase();
  return ({ Spouse: 'पति/पत्नी', Son: 'बेटा', Daughter: 'बेटी', Mother: 'माँ', Father: 'पिता', Grandson: 'पोता', Granddaughter: 'पोती', Brother: 'भाई', Sister: 'बहन' } as Record<string, string>)[r] ?? r;
}

/** Hand-off line for the reading step, so the routes file can send it before the slow scan. */
export const readingMessage = (lang: Lang) => T.reading[lang];
