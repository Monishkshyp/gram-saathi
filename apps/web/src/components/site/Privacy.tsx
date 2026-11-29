import { Link } from "@tanstack/react-router";
import { useCase } from "@/lib/case/store";

/** What Gram Saathi stores, who sees it, how long it is kept and how to erase it. Written from the implementation (docs/PRIVACY.md lists the code behind each statement). */
export function Privacy() {
  const { lang } = useCase();
  const hi = lang === "hi";
  const L = (en: string, h: string) => (hi ? h : en);
  return (
    <main className="mx-auto max-w-3xl px-5 py-10 text-[15px] leading-relaxed" data-testid="privacy-page">
      <p className="text-sm"><Link to="/" className="text-primary underline">← Gram Saathi</Link></p>
      <h1 className="mt-4 font-display text-3xl font-bold">{L("Privacy, retention and deletion", "गोपनीयता, डेटा रखने की अवधि और मिटाना")}</h1>
      <p className="mt-2 text-muted-foreground">{L("Plain-language summary of what this app does with your information. Land and family records are sensitive; we keep as little as we can.", "यह ऐप आपकी जानकारी के साथ क्या करता है, उसका सरल सार। ज़मीन और परिवार के रिकॉर्ड संवेदनशील हैं, इसलिए हम कम से कम रखते हैं।")}</p>

      <h2 className="mt-8 text-xl font-semibold">{L("What we store", "हम क्या रखते हैं")}</h2>
      <ul className="mt-2 list-disc space-y-1 pl-6">
        <li>{L("Your sign-in: email address, name if you gave one, and a password handled by our sign-in provider (we never see or store the password itself).", "आपका साइन-इन: ईमेल, नाम (यदि दिया), और पासवर्ड जो हमारे साइन-इन प्रदाता के पास रहता है (हम पासवर्ड नहीं देखते)।")}</li>
        <li>{L("Your cases: land-record details, family members, the numbers you enter for housing, money and valuation, and which checklist items you ticked.", "आपके केस: ज़मीन रिकॉर्ड, परिवार के सदस्य, आवास/पैसे/मूल्य के आँकड़े और चेकलिस्ट की टिक।")}</li>
        <li>{L("Documents you upload, in a private store that only this server can open (after checking the document is yours), plus what the AI read from each one.", "आपके अपलोड किए दस्तावेज़ एक निजी भंडार में, जिसे केवल यह सर्वर खोल सकता है (पहले जाँचकर कि दस्तावेज़ आपका है), और AI ने जो पढ़ा।")}</li>
        <li>{L("Your Ask Saathi conversations and your AI consent record.", "आपकी Ask Saathi बातचीत और AI सहमति का रिकॉर्ड।")}</li>
        <li>{L("A security log of actions (such as sign-in or deleting a case) and daily AI-usage counters. They contain no document contents.", "क्रियाओं (जैसे साइन-इन, केस मिटाना) का सुरक्षा लॉग और रोज़ के AI उपयोग के काउंटर। इनमें दस्तावेज़ की सामग्री नहीं होती।")}</li>
      </ul>
      <p className="mt-2">{L("Nothing about your case is kept in your browser, except your language choice. The sample (guest) case never leaves your device.", "आपके केस की कोई जानकारी ब्राउज़र में नहीं रखी जाती, केवल भाषा की पसंद। नमूना (अतिथि) केस आपके उपकरण से बाहर नहीं जाता।")}</p>

      <h2 className="mt-8 text-xl font-semibold">{L("When data goes to an AI service", "AI सेवा को डेटा कब जाता है")}</h2>
      <p className="mt-2">{L("Only after you agree to the AI notice, and only when you ask: the document you choose, or your question plus a short summary of your case, is sent to the AI provider named in the notice to read it or write an answer. Withdrawing consent stops this. Numbers such as shares, funding gaps and land value are calculated by Gram Saathi, not by the AI.", "केवल AI सूचना पर सहमति देने के बाद और जब आप माँगें: आपका चुना दस्तावेज़, या आपका सवाल और केस का छोटा सार, सूचना में बताए AI प्रदाता को भेजा जाता है। सहमति वापस लेने पर यह रुक जाता है। हिस्से, फंडिंग गैप और ज़मीन का मूल्य जैसे आँकड़े Gram Saathi गिनता है, AI नहीं।")}</p>

      <h2 className="mt-8 text-xl font-semibold">{L("How long we keep it", "कितने समय तक रखते हैं")}</h2>
      <ul className="mt-2 list-disc space-y-1 pl-6">
        <li>{L("Your cases, documents and conversations: until you delete them. We do not expire them automatically.", "आपके केस, दस्तावेज़ और बातचीत: जब तक आप मिटा न दें। हम इन्हें अपने आप नहीं हटाते।")}</li>
        <li>{L("Security log: up to 400 days, then removed. AI-usage counters: up to 180 days. Rate-limit counters: about a day.", "सुरक्षा लॉग: अधिकतम 400 दिन, फिर हटा दिया जाता है। AI उपयोग काउंटर: 180 दिन। दर-सीमा काउंटर: लगभग एक दिन।")}</li>
        <li>{L("Our database host may keep its own backups. Deleted data can remain in those backups until they expire; this app cannot reach into them, and their length is set by the host, not shown here.", "हमारा डेटाबेस होस्ट अपने बैकअप रख सकता है। मिटाया डेटा उन बैकअप में उनकी अवधि पूरी होने तक रह सकता है; यह ऐप उन तक नहीं पहुँच सकता, और अवधि होस्ट तय करता है।")}</li>
      </ul>

      <h2 className="mt-8 text-xl font-semibold">{L("Deleting your data", "अपना डेटा मिटाना")}</h2>
      <ul className="mt-2 list-disc space-y-1 pl-6">
        <li>{L("Delete one case (button above your case): removes its record, family, documents, readings and conversations immediately.", "एक केस मिटाएँ (केस के ऊपर बटन): उसका रिकॉर्ड, परिवार, दस्तावेज़, AI पठन और बातचीत तुरंत हट जाते हैं।")}</li>
        <li>{L("Delete your account (Account and privacy, after you sign in): removes your sign-in and every case, document, reading, conversation and consent record. You must type your password again and the word DELETE. It cannot be undone.", "खाता मिटाएँ (साइन-इन के बाद 'खाता और गोपनीयता'): आपका साइन-इन और हर केस, दस्तावेज़, पठन, बातचीत और सहमति रिकॉर्ड हट जाता है। पासवर्ड दोबारा और शब्द DELETE लिखना होगा। इसे वापस नहीं किया जा सकता।")}</li>
        <li>{L("Stored files are removed at once; if the file store is briefly unreachable, the removal is queued and retried automatically. Earlier security-log entries stay only without your account ID.", "संग्रहित फ़ाइलें तुरंत हटती हैं; यदि फ़ाइल भंडार कुछ देर अनुपलब्ध हो तो हटाना कतार में रखकर अपने आप दोहराया जाता है। पुराने सुरक्षा लॉग में आपकी खाता-पहचान नहीं रहती।")}</li>
      </ul>

      <p className="mt-8 text-sm text-muted-foreground">{L("This page describes how the app works today. It is not legal advice. For a request we cannot meet from inside the app, contact the project team.", "यह पृष्ठ बताता है कि ऐप आज कैसे काम करता है। यह कानूनी सलाह नहीं है। यदि कोई अनुरोध ऐप में पूरा न हो सके तो प्रोजेक्ट टीम से संपर्क करें।")}</p>
    </main>
  );
}
