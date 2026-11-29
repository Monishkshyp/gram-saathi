import { useEffect, useState } from "react";
import { useCase } from "@/lib/case/store";

/**
 * Tells the person what is happening when the server is asleep or the connection drops, in plain words, and never implies their entries are lost.
 * Free hosting pauses an idle server and takes about a minute to wake it; reads and saves are retried automatically meanwhile.
 */
export function ConnectionBanner() {
  const { bootError, retryBoot, lang } = useCase();
  const [retrying, setRetrying] = useState(false);
  const [conflict, setConflict] = useState(false);
  useEffect(() => {
    const on = (e: Event) => setRetrying((e as CustomEvent<{ state: string }>).detail?.state === "retrying");
    let t: ReturnType<typeof setTimeout> | undefined;
    const note = (e: Event) => { if ((e as CustomEvent<string>).detail === "conflict") { setConflict(true); clearTimeout(t); t = setTimeout(() => setConflict(false), 15000); } };
    window.addEventListener("gs:connection", on); window.addEventListener("gs:notice", note);
    return () => { window.removeEventListener("gs:connection", on); window.removeEventListener("gs:notice", note); clearTimeout(t); };
  }, []);
  const hi = lang === "hi";
  if (bootError)
    return (
      <div role="alert" data-testid="connection-failed" className="fixed inset-x-0 top-0 z-[60] flex flex-wrap items-center justify-center gap-3 bg-destructive px-4 py-3 text-sm text-destructive-foreground">
        <span>{hi ? "सर्वर तक नहीं पहुँच पा रहे। आप साइन-आउट नहीं हुए हैं।" : "Cannot reach the server. You are still signed in."}</span>
        <button onClick={retryBoot} className="h-8 rounded-full bg-background px-4 font-semibold text-foreground">{hi ? "फिर कोशिश करें" : "Try again"}</button>
      </div>
    );
  if (conflict)
    return (
      <div role="status" data-testid="edit-conflict" className="fixed inset-x-0 top-0 z-[60] flex flex-wrap items-center justify-center gap-3 bg-warn px-4 py-2 text-sm text-foreground">
        <span>{hi ? "यह केस दूसरी विंडो में बदला गया था, इसलिए नया संस्करण दिखाया गया है। आपका बदलाव सेव नहीं हुआ — कृपया उसे फिर से करें।" : "This case was changed in another window, so the latest version is now shown. Your last edit was not saved — please make it again."}</span>
        <button onClick={() => setConflict(false)} className="h-7 rounded-full bg-background px-3 font-semibold">{hi ? "ठीक है" : "OK"}</button>
      </div>
    );
  if (!retrying) return null;
  return (
    <div role="status" data-testid="connection-waking" className="fixed inset-x-0 top-0 z-[60] bg-warn px-4 py-2 text-center text-sm text-foreground">
      {hi ? "सर्वर जाग रहा है (लगभग एक मिनट लग सकता है)। आपकी भरी जानकारी इसी स्क्रीन पर सुरक्षित है और अपने आप सहेजी जाएगी।" : "The server is waking up — this can take about a minute. What you entered stays on this screen and saves automatically."}
    </div>
  );
}
