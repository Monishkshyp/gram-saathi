import { useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { ApiError } from "@/lib/api";
import { useCase } from "@/lib/case/store";
import { Btn } from "./ui";

const PROVIDER_LABEL: Record<string, string> = { openai: "OpenAI", gemini: "Google Gemini", none: "an AI provider" };

/** Shown wherever AI is about to be used. Consent is recorded on the server and checked there on every AI call. */
export function AiConsentCard({ purpose }: { purpose: "scan" | "chat" }) {
  const { ai, setAiConsent } = useCase();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const who = PROVIDER_LABEL[ai.provider] ?? "an AI provider";
  return (
    <div className="rounded-2xl border border-primary/30 bg-secondary/50 p-4 text-sm">
      <p className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4 text-primary" /> Before you use the AI</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
        <li>{purpose === "scan" ? "The document you choose" : "Your question and a short summary of your case"} is sent to {who} to {purpose === "scan" ? "read it" : "write an answer"}.</li>
        <li>Gram Saathi does not use it for anything else. {who}'s own data terms apply to what it receives.</li>
        <li>Nothing the AI reads changes your land record until you review and confirm it.</li>
        <li>This is guidance — not a legal opinion, approval or certified valuation. You can withdraw this consent at any time.</li>
      </ul>
      {err && <p role="alert" className="mt-2 text-destructive">{err}</p>}
      <div className="mt-3">
        <Btn onClick={async () => { setBusy(true); setErr(""); try { await setAiConsent(true); } catch (e) { setErr(e instanceof ApiError ? e.message : "Could not save your choice."); } finally { setBusy(false); } }} disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} I agree — allow AI on my documents and questions
        </Btn>
      </div>
    </div>
  );
}
