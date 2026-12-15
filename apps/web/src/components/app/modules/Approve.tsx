import { useState } from "react";
import { Check, Copy, Download, Printer, Send } from "lucide-react";
import { buildPacket, buildShareMessage } from "@/lib/case/packet";
import { useCase } from "@/lib/case/store";
import { cn } from "@/lib/utils";
import { Btn, Disclaimer, Panel, Pill, Toggle, useL } from "../ui";

export function ApproveModule() {
  const { c, update } = useCase();
  const L = useL();
  const [copied, setCopied] = useState(false);
  const packet = buildPacket(c);
  const items = [
    { id: "record", label: L("I checked every record field against the paper", "मैंने हर फ़ील्ड काग़ज़ से मिलाया") },
    { id: "family", label: L("The family list is complete, including daughters", "परिवार की सूची पूरी है, बेटियों सहित") },
    { id: "shares", label: L("Everyone understands shares shown are only illustrations", "सब समझते हैं कि हिस्से केवल उदाहरण हैं") },
    { id: "private", label: L("No Aadhaar, bank or OTP numbers are in this packet", "इसमें आधार, बैंक या OTP नहीं है") },
    { id: "share-ok", label: L("The family agrees to share this packet", "परिवार इसे साझा करने को सहमत है") },
  ];
  const living = c.heirs.filter((h) => h.alive);
  const ticked = items.filter((i) => c.checks[i.id]).length;
  const consented = living.filter((h) => c.consents[h.id]).length;
  const ready = ticked === items.length && consented === living.length && living.length > 0;
  const fileName = `gram-saathi-${(c.record.village.value || "case").replace(/\W+/g, "-").toLowerCase()}.txt`;

  const download = () => {
    const url = URL.createObjectURL(new Blob([packet], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title={`${L("Checklist", "जाँच सूची")} (${ticked}/${items.length})`}>
          <div className="space-y-2">
            {items.map((i) => <Toggle key={i.id} label={i.label} checked={!!c.checks[i.id]} onChange={(v) => update((d) => ({ ...d, checks: { ...d.checks, [i.id]: v } }))} />)}
          </div>
        </Panel>
        <Panel title={`${L("Family consent", "परिवार की सहमति")} (${consented}/${living.length})`}>
          {living.length === 0 ? <p className="text-sm text-muted-foreground">{L("Add family members first.", "पहले सदस्य जोड़ें।")}</p> : (
            <div className="space-y-2">
              {living.map((h) => <Toggle key={h.id} label={`${h.name || "—"} · ${h.relation}`} hint={h.away ? L("Lives away — ask the office how they can participate", "बाहर रहते हैं — शामिल होने का तरीका दफ़्तर से पूछें") : undefined} checked={!!c.consents[h.id]} onChange={(v) => update((d) => ({ ...d, consents: { ...d.consents, [h.id]: v } }))} />)}
            </div>
          )}
        </Panel>
      </div>

      <Panel
        title={<span className="flex items-center gap-2">{L("Case packet", "केस पैकेट")} <Pill tone={ready ? "good" : "medium"}>{ready ? L("review recorded", "समीक्षा दर्ज") : L("draft", "मसौदा")}</Pill></span>}
        action={
          <div className="flex flex-wrap gap-2">
            <Btn variant="outline" className="h-9" onClick={() => window.print()}><Printer className="h-4 w-4" /> {L("Print / PDF", "प्रिंट / PDF")}</Btn>
            <Btn variant="outline" className="h-9" onClick={download}><Download className="h-4 w-4" /> {L("Download", "डाउनलोड")}</Btn>
            <Btn variant="outline" className="h-9" onClick={() => void navigator.clipboard.writeText(packet).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); })}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? L("Copied", "कॉपी हुआ") : L("Copy", "कॉपी")}</Btn>
            <a href={`https://wa.me/?text=${encodeURIComponent(buildShareMessage(c))}`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"><Send className="h-4 w-4" /> WhatsApp</a>
          </div>
        }
      >
        {!ready && <p className="mb-3 rounded-xl bg-warn/15 px-3 py-2 text-sm">{L("Complete the checklist and record the family responses to finish this review. These ticks are user-entered and do not verify signatures or legal consent. You can still print a draft.", "समीक्षा पूरी करने के लिए सूची और परिवार के जवाब दर्ज करें। टिक उपयोगकर्ता भरता है; इससे हस्ताक्षर या कानूनी सहमति सत्यापित नहीं होती।")}</p>}
        <div className="print-area">
          <pre tabIndex={0} aria-label="Document packet text" className={cn("max-h-[520px] overflow-auto whitespace-pre-wrap rounded-2xl border border-border bg-background p-5 font-mono text-xs leading-relaxed print:max-h-none print:border-0")}>{packet}{ready ? `\n\nFAMILY RESPONSES RECORDED BY USER: ${living.map((h) => h.name).join(", ")} · ${new Date().toLocaleDateString("en-IN")}` : "\n\nDRAFT — family responses not fully recorded"}</pre>
        </div>
      </Panel>
      <Disclaimer>{L("The packet helps you at the office. It is not a legal document and does not prove ownership.", "पैकेट दफ़्तर में मदद के लिए है। यह कानूनी दस्तावेज़ नहीं है।")}</Disclaimer>
    </div>
  );
}