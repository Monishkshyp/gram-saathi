import { useEffect, useState } from "react";
import { useCase } from "@/lib/case/store";

/**
 * Tells the person what is happening when the server is asleep or the connection drops, in plain words, and never implies their entries are lost.
 * Free hosting pauses an idle server and takes about a minute to wake it; reads and saves are retried automatically meanwhile.
 */
export function ConnectionBanner() {
  const { bootError, retryBoot, lang } = useCase();
  const [retrying, setRetrying] = useState(false);
  useEffect(() => {
    const on = (e: Event) => setRetrying((e as CustomEvent<{ state: string }>).detail?.state === "retrying");
    window.addEventListener("gs:connection", on);
    return () => window.removeEventListener("gs:connection", on);
  }, []);
  const hi = lang === "hi";
  if (bootError)
    return (
      <div role="alert" data-testid="connection-failed" className="fixed inset-x-0 top-0 z-[60] flex flex-wrap items-center justify-center gap-3 bg-destructive px-4 py-3 text-sm text-destructive-foreground">
        <span>{hi ? "सर्वर तक नहीं पहुँच पा रहे। आप साइन-आउट नहीं हुए हैं।" : "Cannot reach the server. You are still signed in."}</span>
        <button onClick={retryBoot} className="h-8 rounded-full bg-background px-4 font-semibold text-foreground">{hi ? "फिर कोशिश करें" : "Try again"}</button>
      </div>
    );
  if (!retrying) return null;
  return (
    <div role="status" data-testid="connection-waking" className="fixed inset-x-0 top-0 z-[60] bg-warn px-4 py-2 text-center text-sm text-foreground">
      {hi ? "सर्वर जाग रहा है (लगभग एक मिनट लग सकता है)। आपकी भरी जानकारी इसी स्क्रीन पर सुरक्षित है और अपने आप सहेजी जाएगी।" : "The server is waking up — this can take about a minute. What you entered stays on this screen and saves automatically."}
    </div>
  );
}
