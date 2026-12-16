import { useEffect, useState } from "react";
import { Plus, Trash2, UserPlus, Users } from "lucide-react";
import { AddPersonWizard } from "./AddPersonWizard";
import { useCase } from "@/lib/case/store";
import { RELATIONS, type DocStatus, type Heir } from "@/lib/case/types";
import { cn } from "@/lib/utils";
import { Btn, Disclaimer, Panel, Pill, SelectInput, Stat, TextInput, Toggle, askSaathi, useL } from "../ui";

const DOC_OPTS: { value: DocStatus; label: string }[] = [
  { value: "missing", label: "Papers missing" },
  { value: "have", label: "Papers with family" },
  { value: "verified", label: "Papers checked" },
];

export function FamilyModule() {
  const { c, update } = useCase();
  const L = useL();
  const [wizard, setWizard] = useState(false);
  useEffect(() => { const open = () => setWizard(true); window.addEventListener("saathi:add-person", open); return () => window.removeEventListener("saathi:add-person", open); }, []);
  const setHeir = (id: string, patch: Partial<Heir>) => update((d) => ({ ...d, heirs: d.heirs.map((h) => (h.id === id ? { ...h, ...patch } : h)) }));
  const children = c.heirs.filter((h) => /^(son|daughter)$/i.test(h.relation));
  const living = c.heirs.filter((h) => h.alive);
  const claimants = c.heirs.filter((h) => h.claimant);
  const missing = c.heirs.filter((h) => (h.docStatus ?? "missing") === "missing");

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label={L("Members", "सदस्य")} value={c.heirs.length} />
        <Stat label={L("Living", "जीवित")} value={living.length} tone="good" />
        <Stat label={L("Claimants", "दावेदार")} value={claimants.length} />
        <Stat label={L("Papers missing", "काग़ज़ बाकी")} value={missing.length} tone={missing.length ? "warn" : "good"} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title={L("You (the applicant)", "आप (आवेदक)")}>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput label={L("Your name", "आपका नाम")} value={c.applicant.name} onChange={(v) => update((d) => ({ ...d, applicant: { ...d.applicant, name: v } }))} />
            <TextInput label={L("Name as on your ID", "ID पर नाम")} value={c.applicant.idName} onChange={(v) => update((d) => ({ ...d, applicant: { ...d.applicant, idName: v } }))} hint={L("Spelling differences are flagged.", "वर्तनी का अंतर पकड़ा जाएगा।")} />
            <TextInput label={L("Relation to the land owner", "ज़मीन मालिक से रिश्ता")} value={c.applicant.relation} placeholder="Spouse / Son / Self" onChange={(v) => update((d) => ({ ...d, applicant: { ...d.applicant, relation: v } }))} />
            <TextInput label={L("Phone (optional)", "फ़ोन (वैकल्पिक)")} value={c.applicant.phone} type="tel" onChange={(v) => update((d) => ({ ...d, applicant: { ...d.applicant, phone: v.replace(/[^\d+ ]/g, "").slice(0, 15) } }))} />
          </div>
        </Panel>
        <Panel title={L("Owner on the record", "रिकॉर्ड में मालिक")}>
          <Toggle label={L("The recorded owner has passed away", "रिकॉर्ड वाले मालिक का निधन हो गया है")} checked={c.ownerDeceased} onChange={(v) => update((d) => ({ ...d, ownerDeceased: v }))} hint={L("Turns on inheritance mutation steps.", "विरासत नामांतरण के कदम जुड़ेंगे।")} />
          {c.ownerDeceased && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <TextInput label={L("Name of the deceased", "दिवंगत का नाम")} value={c.deceasedName} onChange={(v) => update((d) => ({ ...d, deceasedName: v }))} />
              <TextInput label={L("Date of death", "मृत्यु तिथि")} type="date" value={c.deathDate} onChange={(v) => update((d) => ({ ...d, deathDate: v }))} />
            </div>
          )}
        </Panel>
      </div>

      {wizard ? (
        <AddPersonWizard onAdd={(h) => update((d) => ({ ...d, heirs: [...d.heirs, h] }))} onClose={() => setWizard(false)} />
      ) : (
        <button onClick={() => setWizard(true)} data-testid="add-person-start" data-guide="add-person" className="flex min-h-16 w-full items-center justify-center gap-3 rounded-3xl bg-primary px-6 text-lg font-semibold text-primary-foreground">
          <UserPlus className="h-6 w-6" /> {L("Add a family member, one question at a time", "परिवार का सदस्य जोड़ें, एक-एक सवाल में")}
        </button>
      )}

      <Panel
        title={L("Family members & heirs", "परिवार और वारिस")}
        icon={<Users className="h-4 w-4" />}
        action={
          <Btn variant="outline" onClick={() => update((d) => ({ ...d, heirs: [...d.heirs, { id: crypto.randomUUID(), name: "", relation: "Son", alive: true, away: false, docStatus: "missing", claimant: true }] }))}>
            <Plus className="h-4 w-4" /> {L("Add member", "सदस्य जोड़ें")}
          </Btn>
        }
      >
        {c.heirs.length === 0 ? (
          <p className="text-sm text-muted-foreground">{L("Add the spouse, children and parents of the owner. Include daughters and anyone who has passed away.", "मालिक के पति/पत्नी, बच्चे और माता-पिता जोड़ें। बेटियाँ और दिवंगत सदस्य भी।")}</p>
        ) : (
          <ul className="space-y-3">
            {c.heirs.map((h) => {
              const grand = /^grand/i.test(h.relation);
              return (
                <li key={h.id} className={cn("rounded-2xl border bg-background p-4", h.alive ? "border-border" : "border-dashed border-muted-foreground/40")}>
                  <div className="grid gap-3 md:grid-cols-[1.3fr_1fr_1fr_auto] md:items-end">
                    <TextInput label={L("Name", "नाम")} value={h.name} onChange={(v) => setHeir(h.id, { name: v })} />
                    <SelectInput label={L("Relation to owner", "मालिक से रिश्ता")} value={h.relation as (typeof RELATIONS)[number]} onChange={(v) => setHeir(h.id, { relation: v })} options={RELATIONS.map((r) => ({ value: r, label: r }))} />
                    <SelectInput label={L("Documents", "दस्तावेज़")} value={h.docStatus ?? "missing"} onChange={(v) => setHeir(h.id, { docStatus: v })} options={DOC_OPTS} />
                    <button onClick={() => update((d) => ({ ...d, heirs: d.heirs.filter((x) => x.id !== h.id && x.parentId !== h.id) }))} aria-label={`Remove ${h.name || "member"}`} className="grid h-12 w-12 place-items-center rounded-xl border border-border text-muted-foreground hover:border-destructive hover:text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  {grand && (
                    <SelectInput
                      className="mt-3 md:max-w-sm"
                      label={L("Child of", "किसकी संतान")}
                      value={h.parentId ?? ""}
                      onChange={(v) => setHeir(h.id, v ? { parentId: v } : { parentId: "" })}
                      options={[{ value: "", label: "—" }, ...children.map((x) => ({ value: x.id, label: x.name || x.relation }))]}
                    />
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(
                      [
                        ["alive", h.alive, L("Living", "जीवित"), L("Deceased", "दिवंगत")],
                        ["away", h.away, L("Lives away", "बाहर रहते हैं"), L("Lives in village", "गाँव में")],
                        ["claimant", !!h.claimant, L("Claimant", "दावेदार"), L("Not claiming", "दावा नहीं")],
                      ] as const
                    ).map(([key, on, yes, no]) => (
                      <button key={key} onClick={() => setHeir(h.id, { [key]: !on })} aria-pressed={on} className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold", on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:border-primary")}>
                        {on ? yes : no}
                      </button>
                    ))}
                    {(h.docStatus ?? "missing") === "missing" && <Pill tone="medium" className="self-center">{L("needs ID / relation proof", "पहचान/रिश्ते का प्रमाण चाहिए")}</Pill>}
                    {c.consents[h.id] && <Pill tone="good" className="self-center">{L("consented", "सहमति दी")}</Pill>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
      <div className="flex flex-wrap items-center gap-3">
        <Btn variant="outline" onClick={() => askSaathi("Who in my family counts as a legal heir for this land, and what papers does each person need?")}>{L("Ask Saathi who counts as an heir", "साथी से पूछें: वारिस कौन?")}</Btn>
      </div>
      <Disclaimer>{L("Gram Saathi records who the family says the heirs are; it does not decide who the legal heirs are. Revenue officers decide whether to record a mutation, which only updates the record. If anyone disputes who the heirs are, a civil court decides.", "ग्राम साथी सिर्फ़ यह लिखता है कि परिवार किसे वारिस बताता है; क़ानूनी वारिस कौन है, यह तय नहीं करता। इंतक़ाल दर्ज करना है या नहीं, यह राजस्व अधिकारी तय करते हैं, और इंतक़ाल सिर्फ़ रिकॉर्ड बदलता है। अगर कोई इस पर विवाद करे कि वारिस कौन हैं, तो दीवानी (सिविल) अदालत तय करती है।")}</Disclaimer>
    </div>
  );
}