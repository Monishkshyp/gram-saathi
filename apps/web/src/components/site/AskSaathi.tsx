import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { Briefcase, MessageSquarePlus, Mic, Send, Square, Volume2, VolumeX, X } from "lucide-react";
import { useCase } from "@/lib/case/store";
import { listen, say, stopSpeaking, voiceSupported } from "@/lib/case/speech";
import { cn } from "@/lib/utils";
import { ApiError, api, streamChat, type Citation } from "@/lib/api";
import { AiConsentCard } from "@/components/app/AiConsent";

type Msg = { role: "user" | "assistant"; content: string; degraded?: boolean; citations?: Citation[]; calculated?: string[]; grounding?: string; figures?: string[] };
const SAATHI_LANGS = ["Auto", "Hindi", "English", "Hinglish"] as const;
type Lang = (typeof SAATHI_LANGS)[number];
const API_LANG: Record<Lang, string> = { Auto: "auto", Hindi: "hi", English: "en", Hinglish: "hinglish" };
const GREETING =
  "Namaste! I am Sahayak. You can speak or type in your language. Ask me about your land record, family papers or housing schemes — I will use the details saved in your case.";

const SUGGESTIONS = [
  "Mere pitaji ka naam abhi bhi record mein hai",
  "Which papers do I need for PMAY-G?",
  "What is a mutation?",
];

const LANG_LABEL: Record<Lang, string> = {
  Auto: "Auto",
  Hindi: "हिन्दी",
  English: "English",
  Hinglish: "Hinglish",
};

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : (
      <Fragment key={i}>{part.replace(/[`*]/g, "")}</Fragment>
    ),
  );
}

function Rich({ text }: { text: string }) {
  return (
    <div className="space-y-1.5">
      {text.split("\n").map((line, i) => {
        const t = line.trim();
        if (!t) return null;
        const bullet = t.match(/^[-*•]\s+(.*)$/);
        const num = t.match(/^(\d+)[.)]\s+(.*)$/);
        if (bullet)
          return (
            <p key={i} className="flex gap-2">
              <span className="text-primary">•</span>
              <span>{inline(bullet[1] ?? "")}</span>
            </p>
          );
        if (num)
          return (
            <p key={i} className="flex gap-2">
              <span className="font-mono text-xs leading-6 text-primary">{num[1]}.</span>
              <span>{inline(num[2] ?? "")}</span>
            </p>
          );
        return <p key={i}>{inline(t.replace(/^#+\s*/, ""))}</p>;
      })}
    </div>
  );
}

export function AskSaathi() {
  const { c, caseId, mode, ai, lang: uiLang } = useCase();
  const [open, setOpen] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [lang, setLang] = useState<Lang>("Auto");
  const [input, setInput] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [convId, setConvId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const sendRef = useRef<(t: string) => void>(() => {});
  const endRef = useRef<HTMLDivElement>(null);
  const loadedFor = useRef<string | null>(null);
  const account = mode === "account" && !!caseId;
  const ready = account && ai.granted === true;

  // The conversation lives on the server: reopening (or another device) resumes the latest one.
  useEffect(() => {
    if (!open || !ready || !caseId || loadedFor.current === caseId) return;
    loadedFor.current = caseId;
    (async () => {
      try {
        const { conversations } = await api<{ conversations: { id: string }[] }>("GET", `/api/cases/${caseId}/conversations`);
        const last = conversations[0];
        if (!last) return;
        const { messages } = await api<{ messages: { role: "user" | "assistant"; content: string; degraded: boolean }[] }>("GET", `/api/cases/${caseId}/conversations/${last.id}/messages`);
        setConvId(last.id);
        setMsgs(messages.map((m) => ({ role: m.role, content: m.content, degraded: m.degraded })));
      } catch {
        /* a failed history load must not block asking a new question */
      }
    })();
  }, [open, ready, caseId]);

  useEffect(() => {
    // a different case has its own conversations: never show one case's chat in another
    abortRef.current?.abort(); setMsgs([]); setConvId(null); setError(null); loadedFor.current = null;
  }, [caseId]);

  useEffect(() => {
    // signing out or switching accounts must never leave another person's chat on screen
    if (!account) { abortRef.current?.abort(); setMsgs([]); setConvId(null); loadedFor.current = null; setError(null); }
  }, [account]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, open, busy]);

  const speechLang = lang === "Hindi" ? "hi" : lang === "English" ? "en" : uiLang;

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || busy || !ready || !caseId) return;
    setError(null);
    setInput("");
    setMsgs((m) => [...m, { role: "user", content: t }, { role: "assistant", content: "" }]);
    setBusy(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let spoken = "";
    try {
      await streamChat(
        caseId,
        { message: t, language: API_LANG[lang], ...(convId ? { conversationId: convId } : {}) },
        {
          onMeta: (m) => setConvId(m.conversationId),
          onDelta: (delta) => {
            spoken += delta;
            setMsgs((m) => {
              const copy = [...m];
              const last = copy[copy.length - 1];
              if (last && last.role === "assistant") copy[copy.length - 1] = { ...last, content: last.content + delta };
              return copy;
            });
          },
          onSources: (g) => setMsgs((m) => m.map((x, i) => (i === m.length - 1 ? { ...x, citations: g.citations, calculated: g.calculated, grounding: g.grounding.status, figures: g.grounding.unverifiedFigures } : x))),
          onDone: (d) => { if (d.degraded) setMsgs((m) => m.map((x, i) => (i === m.length - 1 ? { ...x, degraded: true } : x))); },
        },
        ctrl.signal,
      );
      if (autoSpeak && spoken.trim()) say(spoken, speechLang);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) {
        const msg = e instanceof ApiError ? (e.status === 429 ? `${e.message}${e.retryAfter ? ` Try again in ${Math.max(1, Math.ceil(e.retryAfter / 60))} min.` : ""}` : e.message) : "Saathi could not answer right now.";
        setError(msg);
        setInput(t);
      }
      setMsgs((m) => {
        const last = m[m.length - 1];
        if (last && last.role === "assistant" && !last.content) return m.slice(0, -2);
        return m;
      });
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  sendRef.current = (t: string) => void send(t);
  useEffect(() => {
    const onAsk = (e: Event) => {
      const text = (e as CustomEvent<string>).detail;
      setOpen(true);
      if (text) setTimeout(() => sendRef.current(text), 50);
    };
    window.addEventListener("saathi:ask", onAsk);
    return () => window.removeEventListener("saathi:ask", onAsk);
  }, []);

  const mic = () => {
    if (listening) return;
    setAutoSpeak(true);
    const stop = listen(uiLang, (t) => setInput((x) => (x ? `${x} ${t}` : t)), () => setListening(false));
    if (stop) setListening(true);
  };

  const newConversation = () => {
    abortRef.current?.abort();
    stopSpeaking();
    setMsgs([]);
    setConvId(null);
    setError(null);
  };

  const providerName = ai.provider === "openai" ? "OpenAI" : ai.provider === "gemini" ? "Gemini" : "AI";

  return (
    <>
      <button
        onClick={() => setOpen((o) => { if (o) stopSpeaking(); return !o; })}
        className="fixed bottom-5 right-5 z-50 flex print:hidden items-center gap-3 rounded-full bg-forest py-2 pl-2 pr-5 text-forest-foreground shadow-soft transition-transform hover:-translate-y-0.5"
        aria-label="Open Sahayak"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-leaf font-display text-lg font-semibold text-leaf-foreground">स</span>
        <span className="font-semibold">Sahayak</span>
      </button>

      {open && (
        <div className="fixed bottom-20 right-3 z-50 flex h-[min(780px,calc(100svh-6rem))] w-[min(560px,calc(100vw-1.5rem))] animate-rise flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-soft sm:bottom-24 sm:right-5">
          <div className="flex items-center justify-between bg-forest px-5 py-4 text-forest-foreground">
            <div>
              <p className="font-display text-xl">Sahayak</p>
              <p className="text-xs text-forest-foreground/70">Talk or type{ready ? ` · powered by ${providerName}` : ""}</p>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => setAutoSpeak((v) => !v)} aria-label={autoSpeak ? "Turn voice replies off" : "Turn voice replies on"} className={cn("rounded-full p-1.5 hover:bg-forest-foreground/15", autoSpeak && "bg-forest-foreground/15")}>
                {autoSpeak ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              {ready && (
                <button onClick={newConversation} aria-label="Start a new conversation" title="New conversation" className="rounded-full p-1.5 hover:bg-forest-foreground/15">
                  <MessageSquarePlus className="h-4 w-4" />
                </button>
              )}
              <button onClick={() => { setOpen(false); stopSpeaking(); }} aria-label="Close" className="rounded-full p-1.5 hover:bg-forest-foreground/15">
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {ready && (
            <div className="flex items-center gap-2 border-b border-border bg-secondary px-4 py-2 text-xs text-secondary-foreground">
              <Briefcase className="h-3.5 w-3.5 shrink-0" />
              <span className="min-w-0 flex-1 truncate">Using your saved case{c.record.village.value ? ` · ${c.record.village.value}` : ""}. Your conversation is saved to your account.</span>
            </div>
          )}
          {ready && (
            <div className="flex items-center gap-1 overflow-x-auto border-b border-border px-4 py-2">
              {SAATHI_LANGS.map((l) => (
                <button key={l} onClick={() => setLang(l)} className={cn("rounded-full px-3 py-1 text-xs font-medium", lang === l ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground", l === "Hindi" && "font-deva")}>
                  {l === "Hindi" ? "हिन्दी" : l}
                </button>
              ))}
            </div>
          )}

          {!account ? (
            <div className="flex-1 space-y-3 bg-muted p-5 text-sm">
              <p className="font-semibold">{mode === "guest" ? "Ask Sahayak is available after you sign in." : "Please sign in to ask Sahayak."}</p>
              <p className="text-muted-foreground">The sample case is not saved and cannot use AI. Create a free account to save your case and ask questions about it.</p>
            </div>
          ) : ai.granted !== true ? (
            <div className="flex-1 space-y-3 overflow-y-auto bg-muted p-5">
              {ai.granted === null ? <p className="text-sm text-muted-foreground">Checking your settings…</p> : <AiConsentCard purpose="chat" />}
            </div>
          ) : (
            <div className="flex-1 space-y-3 overflow-y-auto bg-muted p-4">
              <div className="max-w-[94%] rounded-2xl border border-border bg-background px-4 py-3 text-sm leading-relaxed">{GREETING}</div>
              {msgs.map((m, i) => (
                <div key={i} className={cn("max-w-[88%] rounded-md px-4 py-2.5 text-sm leading-relaxed", m.role === "user" ? "ml-auto bg-primary text-primary-foreground" : "border border-border bg-background")}>
                  {m.role === "assistant" ? (
                    m.content ? (
                      <>
                        <Rich text={m.content} />
                        {m.citations && m.citations.length > 0 && (
                          <div className="mt-2 border-t border-border pt-2 text-[11px]" data-testid="sources">
                            <p className="font-semibold text-muted-foreground">Official sources</p>
                            {m.citations.map((c) => (
                              <p key={c.id}>[{c.id}] <a href={c.url} target="_blank" rel="noreferrer noopener" className="underline">{c.title}</a>{c.status === "draft" ? " — draft guidance, not confirmed" : ""}</p>
                            ))}
                          </div>
                        )}
                        {(m.grounding === "uncited" || m.grounding === "unverified_figures") && <p className="mt-2 text-[11px] font-medium text-destructive" data-testid="unverified">Not verified: this answer {m.grounding === "unverified_figures" ? `contains figures (${(m.figures ?? []).join(", ")}) that are not in our official sources` : "does not cite an official source"}. Please confirm with your gram panchayat or the official portal.</p>}
                        {m.calculated && m.calculated.length > 0 && <p className="mt-2 text-[11px] text-muted-foreground" data-testid="calculated">Figures in this answer were calculated by Gram Saathi from your case entries (not by the AI): {m.calculated.join(", ")}. They are estimates or illustrations, not legal or final amounts.</p>}
                        {m.grounding === "unverified_claims" && <p className="mt-2 text-[11px] font-medium text-destructive" data-testid="unverified">Not verified: this answer conflicts with the revised scheme rules. Confirm with your gram panchayat.</p>}
                        {m.grounding === "refused" && <p className="mt-2 text-[11px] text-muted-foreground">No verified official source for this question.</p>}
                        {m.degraded && <p className="mt-2 text-[11px] text-muted-foreground">The AI service was unavailable, so this is a basic answer. Please check important details with an official source.</p>}
                      </>
                    ) : (
                      <span className="inline-flex gap-1 py-1" aria-label="Saathi is thinking">
                        {[0, 1, 2].map((d) => (<span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" style={{ animationDelay: `${d * 120}ms` }} />))}
                      </span>
                    )
                  ) : (
                    m.content
                  )}
                </div>
              ))}
              {msgs.length === 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} onClick={() => send(s)} className="rounded-full border border-primary/40 bg-background px-3 py-1.5 text-left text-xs text-primary hover:bg-primary hover:text-primary-foreground">{s}</button>
                  ))}
                </div>
              )}
              {error && <p role="alert" className="rounded-md border border-destructive/40 bg-background px-3 py-2 text-xs text-destructive">{error}</p>}
              <div ref={endRef} />
            </div>
          )}

          {ready && (
            <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="border-t border-border p-3">
              <div className="flex gap-2">
                <input value={input} maxLength={2000} onChange={(e) => setInput(e.target.value)} placeholder="Type your question…" className="h-10 flex-1 rounded-full border border-input bg-background px-4 text-sm outline-none focus:border-primary" />
                {voiceSupported() && !busy && (
                  <button type="button" onClick={mic} aria-label="Speak your question" className={cn("flex h-10 w-10 items-center justify-center rounded-full border border-border", listening && "animate-pulse border-primary bg-secondary")}>
                    <Mic className="h-4 w-4" />
                  </button>
                )}
                {busy ? (
                  <button type="button" onClick={() => abortRef.current?.abort()} aria-label="Stop" className="flex h-10 w-10 items-center justify-center rounded-full bg-foreground text-background"><Square className="h-3.5 w-3.5" /></button>
                ) : (
                  <button type="submit" aria-label="Send" className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground"><Send className="h-4 w-4" /></button>
                )}
              </div>
              <p className="mt-2 text-center text-[10px] text-muted-foreground">Guidance only — ownership and approvals stay with the authorities.</p>
            </form>
          )}
        </div>
      )}
    </>
  );
}
