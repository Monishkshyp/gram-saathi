import { MessageCircle } from "lucide-react";
import { useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useCase } from "@/lib/case/store";
import { readGuideMode, type GuideMode } from "@/components/app/SaathiGuide";

/** A plain, always-visible "Ask" button for Sahayak. It sits above the phone tab bar inside the app. */
export function AskButton({ open, onOpen }: { open: boolean; onOpen: () => void }) {
  const { lang } = useCase();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { user } = useCase();
  const [gm, setGm] = useState<GuideMode>(() => readGuideMode());
  useEffect(() => { const f = (e: Event) => setGm((e as CustomEvent<GuideMode>).detail); window.addEventListener("saathi:guide", f); return () => window.removeEventListener("saathi:guide", f); }, []);
  if (open) return null;
  const inApp = path.startsWith("/app");
  if (inApp && user && gm !== "off") return null; // the voice guide has its own "Speak" button and passes questions to Sahayak
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="Open Sahayak"
      data-testid="ask-button"
      className={`${inApp && user ? "workspace-floating-ask" : ""} fixed right-4 z-30 inline-flex h-14 items-center gap-2 rounded-full bg-primary px-4 sm:px-5 text-base font-semibold text-primary-foreground shadow-soft transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary print:hidden ${inApp ? "bottom-[calc(104px+env(safe-area-inset-bottom))] lg:bottom-6" : "bottom-5"}`}
    >
      <MessageCircle className="h-5 w-5" aria-hidden />
      {lang === "hi" ? "पूछें" : "Ask"}
      <span className="hidden text-sm font-normal opacity-80 sm:inline">{lang === "hi" ? "सहायक" : "Sahayak"}</span>
    </button>
  );
}
