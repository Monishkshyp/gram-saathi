import { useEffect, useRef, useState, type ReactNode } from "react";
import { GitBranch } from "lucide-react";
import { illustrateShares, SHARE_LABEL } from "@/lib/case/shares";
import { useCase } from "@/lib/case/store";
import type { Heir } from "@/lib/case/types";
import { cn } from "@/lib/utils";
import { AppLink } from "@/components/nav";
import { Disclaimer, Panel, Pill, Toggle, useL } from "../ui";
import { SharePanel } from "./SharePanel";

type NodeData = { id: string; name: string; relation: string; alive: boolean; away?: boolean; owner?: boolean };

export function GraphModule() {
  const { c, update } = useCase();
  const L = useL();
  const treeViewport = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = treeViewport.current; if (el) el.scrollLeft = Math.max(0, (el.scrollWidth - el.clientWidth) / 2); }, [c.heirs.length]);
  const [sel, setSel] = useState<string | null>(null);
  const [showShares, setShowShares] = useState(true);
  // The conditional example (or why there is none), worked out from the saved case on every render; nothing derived is stored.
  const result = illustrateShares(c);
  const shares = result?.status === "illustration" ? result : null;
  const shareOf = (id: string) => shares?.lines.find((l) => l.heirId === id);
  const rel = (h: Heir, ...r: string[]) => r.includes(h.relation.toLowerCase());

  const parents = c.heirs.filter((h) => rel(h, "mother", "father"));
  const spouses = c.heirs.filter((h) => rel(h, "spouse", "wife", "husband"));
  const siblings = c.heirs.filter((h) => rel(h, "brother", "sister"));
  const kids = c.heirs.filter((h) => rel(h, "son", "daughter"));
  const grand = c.heirs.filter((h) => rel(h, "grandson", "granddaughter"));
  const other = c.heirs.filter((h) => !parents.includes(h) && !spouses.includes(h) && !siblings.includes(h) && !kids.includes(h) && !grand.includes(h));
  const orphanGrand = grand.filter((g) => !kids.some((k) => k.id === g.parentId));

  const owner: NodeData = { id: "owner", name: c.deceasedName || c.record.owner.value.split(/[—;]/)[0]?.trim() || L("Land owner", "ज़मीन मालिक"), relation: L("Recorded owner", "दर्ज मालिक"), alive: !c.ownerDeceased, owner: true };
  const selected = c.heirs.find((h) => h.id === sel);

  const Node = ({ n }: { n: NodeData }) => {
    const s = shareOf(n.id);
    return (
      <button
        onClick={() => setSel(n.owner ? null : n.id)}
        className={cn(
          "relative w-40 rounded-2xl border-2 px-3 py-3 text-left transition-all hover:-translate-y-0.5",
          n.alive ? "border-primary bg-card shadow-soft" : "border-dashed border-muted-foreground/50 bg-muted text-muted-foreground",
          sel === n.id && "ring-4 ring-leaf",
          n.owner && "w-48 border-forest bg-forest text-forest-foreground",
        )}
      >
        <span className="block truncate font-display font-semibold">{n.name || "—"}</span>
        <span className={cn("block text-xs", n.owner ? "text-forest-foreground/75" : "text-muted-foreground")}>{n.relation}</span>
        <span className="mt-1.5 flex flex-wrap gap-1">
          <span className={cn("rounded-full px-1.5 py-0.5 font-mono text-[9px] uppercase", n.owner ? "bg-forest-foreground/15 text-forest-foreground" : n.alive ? "bg-ok/20 text-primary" : "bg-foreground/10")}>{n.alive ? L("living", "जीवित") : L("deceased", "दिवंगत")}</span>
          {n.away && <span className="rounded-full bg-warn/25 px-1.5 py-0.5 font-mono text-[9px] uppercase text-foreground">{L("away", "बाहर")}</span>}
        </span>
        {showShares && s && <span className="absolute -right-2 -top-2 rounded-full bg-leaf px-2 py-0.5 font-mono text-[11px] font-semibold text-leaf-foreground" title={SHARE_LABEL[L("1", "0") === "0" ? 0 : 1]}>{s.ofHolding}</span>}
      </button>
    );
  };
  const Row = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className="relative">
      <p className="mb-2 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
      <div className="flex flex-wrap items-start justify-center gap-4">{children}</div>
    </div>
  );
  const Line = () => <div className="mx-auto h-8 w-0.5 bg-border" />;

  return (
    <div className="space-y-5">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Panel className="min-w-0" title={L("Family tree", "वंश वृक्ष")} icon={<GitBranch className="h-4 w-4" />} action={shares && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showShares} onChange={(e) => setShowShares(e.target.checked)} className="accent-primary" /> {L("Show shares", "हिस्से दिखाएँ")}</label>}>
          {c.heirs.length === 0 && !c.deceasedName ? (
            <p className="text-sm text-muted-foreground">
              {L("Add family members first.", "पहले परिवार के सदस्य जोड़ें।")} <AppLink dest={{ to: "/app", tab: "family" }} className="font-semibold text-primary underline">{L("Open Family", "परिवार खोलें")}</AppLink>
            </p>
          ) : (
            <div className="min-w-0 max-w-full">
              <p className="mb-3 text-xs text-muted-foreground sm:hidden">{L("Swipe across the tree to see every family member. Tap a person for details.", "सभी सदस्यों को देखने के लिए वृक्ष को बाएँ-दाएँ खिसकाएँ। जानकारी के लिए व्यक्ति पर टैप करें।")}</p>
              <div ref={treeViewport} className="w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain pb-2" role="region" aria-label={L("Family tree diagram", "परिवार वृक्ष का चित्र")} tabIndex={0}>
              <div className="min-w-[560px] py-2">
                {parents.length > 0 && (
                  <>
                    <Row label={L("Parents", "माता-पिता")}>{parents.map((h) => <Node key={h.id} n={h} />)}</Row>
                    <Line />
                  </>
                )}
                <Row label={L("Owner & spouse", "मालिक और जीवनसाथी")}>
                  {siblings.map((h) => <Node key={h.id} n={h} />)}
                  <div className="flex items-center gap-2">
                    <Node n={owner} />
                    {spouses.map((h) => (
                      <div key={h.id} className="flex items-center gap-2">
                        <span className="h-0.5 w-6 bg-primary" />
                        <Node n={h} />
                      </div>
                    ))}
                  </div>
                </Row>
                {kids.length > 0 && (
                  <>
                    <Line />
                    <div className="mx-auto h-0.5 bg-border" style={{ width: `${Math.max(0, kids.length - 1) * 176}px` }} />
                    <div className="flex flex-wrap items-start justify-center gap-4">
                      {kids.map((k) => {
                        const gk = grand.filter((g) => g.parentId === k.id);
                        return (
                          <div key={k.id} className="flex flex-col items-center">
                            <div className="h-4 w-0.5 bg-border" />
                            <Node n={k} />
                            {gk.length > 0 && (
                              <>
                                <div className="h-6 w-0.5 bg-border" />
                                <div className="flex gap-2">{gk.map((g) => <Node key={g.id} n={g} />)}</div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{L("Children", "संतान")}</p>
                  </>
                )}
                {(other.length > 0 || orphanGrand.length > 0) && (
                  <div className="mt-8">
                    <Row label={L("Other relatives", "अन्य रिश्तेदार")}>{[...other, ...orphanGrand].map((h) => <Node key={h.id} n={h} />)}</Row>
                  </div>
                )}
              </div>
              </div>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-4 border-t border-border pt-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="h-3 w-5 rounded border-2 border-primary" /> {L("living", "जीवित")}</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-5 rounded border-2 border-dashed border-muted-foreground/60" /> {L("deceased", "दिवंगत")}</span>
            {shares && <span className="flex items-center gap-1.5"><span className="rounded-full bg-leaf px-1.5 font-mono text-[10px] text-leaf-foreground">{shares.lines[0]?.ofHolding}</span> {L("conditional example: share of the whole khewat (not a verified entitlement)", "शर्तों के साथ उदाहरण: पूरे खेवट में हिस्सा (सत्यापित हक़ नहीं)")}</span>}
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel title={selected ? selected.name || "—" : L("Tap a person", "किसी व्यक्ति पर टैप करें")}>
            {selected ? (
              <div className="space-y-3 text-sm">
                <p className="text-muted-foreground">{selected.relation}</p>
                <Toggle label={L("Living", "जीवित")} checked={selected.alive} onChange={(v) => update((d) => ({ ...d, heirs: d.heirs.map((h) => (h.id === selected.id ? { ...h, alive: v } : h)) }))} />
                <Toggle label={L("Has given consent", "सहमति दी")} checked={!!c.consents[selected.id]} onChange={(v) => update((d) => ({ ...d, consents: { ...d.consents, [selected.id]: v } }))} />
                <p>{L("Papers:", "काग़ज़:")} <Pill tone={selected.docStatus === "verified" ? "good" : selected.docStatus === "have" ? "low" : "medium"}>{selected.docStatus ?? "missing"}</Pill></p>
                {shareOf(selected.id) && (
                  <p className="rounded-xl bg-secondary px-3 py-2">
                    {L("Conditional example:", "शर्तों के साथ उदाहरण:")} <b>{shareOf(selected.id)!.ofInterest}</b> {L(`of ${c.deceasedName}'s share`, `${c.deceasedName} के हिस्से का`)} = <b>{shareOf(selected.id)!.ofHolding}</b> {L("of the whole khewat", "पूरे खेवट का")}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{L("See status, papers and consent for each person.", "हर व्यक्ति की स्थिति, काग़ज़ और सहमति देखें।")}</p>
            )}
          </Panel>
          {result && <SharePanel shares={result} />}
        </div>
      </div>
      <Disclaimer>{result ? L("A share example is never a decision. Revenue officers decide whether to record a mutation, which only updates the record and does not decide ownership. If anyone disputes who owns the land, who the heirs are or the shares, a civil court decides.", "हिस्सों का उदाहरण कभी फ़ैसला नहीं होता। इंतक़ाल दर्ज करना है या नहीं, यह राजस्व अधिकारी तय करते हैं; इंतक़ाल सिर्फ़ रिकॉर्ड बदलता है, मालिकाना हक़ तय नहीं करता। अगर कोई इस पर विवाद करे कि ज़मीन किसकी है, वारिस कौन हैं या हिस्से कितने हैं, तो दीवानी (सिविल) अदालत तय करती है।") : L("A share example can be shown when the recorded owner has passed away.", "रिकॉर्ड वाले मालिक के निधन पर हिस्सों का उदाहरण दिख सकता है।")}</Disclaimer>
    </div>
  );
}