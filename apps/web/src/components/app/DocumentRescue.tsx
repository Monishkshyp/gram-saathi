import { useEffect, useRef, useState } from "react";
import { Download, Wand2, X } from "lucide-react";
import { Btn } from "./ui";
import { DEFAULT_CONTROLS, enhance, estimateQuality, suggestControls, type Controls, type Pixels, type Quality } from "@/lib/rescue";

/** Document Rescue — checks a photo's quality and lets the person improve it ON THIS DEVICE before it is uploaded. */
export function DocumentRescue({ onClose, onUse }: { onClose: () => void; onUse: (blob: Blob, name: string) => void }) {
  const [name, setName] = useState("");
  const [q, setQ] = useState<Quality | null>(null);
  const [c, setC] = useState<Controls>(DEFAULT_CONTROLS);
  const [err, setErr] = useState("");
  const base = useRef<Pixels | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  const draw = (ctl: Controls) => {
    if (!base.current || !canvas.current) return;
    const out = enhance(base.current, ctl);
    canvas.current.width = out.width;
    canvas.current.height = out.height;
    canvas.current.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(out.data), out.width, out.height), 0, 0);
  };
  useEffect(() => draw(c), [c]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = async (f?: File) => {
    if (!f) return;
    setErr("");
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return setErr("Choose a JPG, PNG or WEBP photo. For a PDF, upload it directly — it cannot be enhanced here.");
    const url = URL.createObjectURL(f);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const s = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * s)), h = Math.max(1, Math.round(img.naturalHeight * s));
      const cv = document.createElement("canvas");
      cv.width = w; cv.height = h;
      const ctx = cv.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0, w, h);
      const px = ctx.getImageData(0, 0, w, h);
      base.current = { width: w, height: h, data: px.data };
      setName(f.name.replace(/\.[^.]+$/, "") + "-enhanced.jpg");
      setQ(estimateQuality(base.current));
      setC({ ...DEFAULT_CONTROLS });
      draw(DEFAULT_CONTROLS);
    } catch {
      setErr("Could not open this image. Try another photo.");
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  const toBlob = () => new Promise<Blob | null>((res) => canvas.current?.toBlob(res, "image/jpeg", 0.9));
  const set = (k: keyof Controls, v: number | boolean) => setC((x) => ({ ...x, [k]: v }));
  const slider = (k: "brightness" | "contrast" | "sharpness", label: string, min: number, max: number) => (
    <label className="block text-xs font-medium">{label}: {c[k]}
      <input type="range" min={min} max={max} value={c[k]} onChange={(e) => set(k, Number(e.target.value))} className="mt-1 w-full" />
    </label>
  );

  return (
    <div role="dialog" aria-modal="true" aria-label="Document Rescue" className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3">
      <div className="max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-border bg-card p-5 shadow-soft">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Document Rescue</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-full p-2 hover:bg-muted"><X className="h-5 w-5" /></button>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">Check how clear your photo is and improve it before scanning. The score estimates image quality, not reading accuracy. Everything here runs on your device — nothing is uploaded until you choose “Scan this version”.</p>
        <input type="file" accept="image/jpeg,image/png,image/webp" className="mt-3 block w-full text-sm" onChange={(e) => void load(e.target.files?.[0])} />
        {err && <p role="alert" className="mt-2 text-sm text-destructive">{err}</p>}
        {q && (
          <div className="mt-4 grid gap-4 md:grid-cols-[1.4fr_1fr]">
            <canvas ref={canvas} className="max-h-[60vh] w-full rounded-xl border border-border object-contain" aria-label="Enhanced preview" />
            <div className="space-y-3">
              <p className="font-display text-3xl font-bold">{q.score}<small className="text-base font-normal text-muted-foreground">/100</small></p>
              <p className="text-xs text-muted-foreground">Estimated from brightness {q.brightness}/255, contrast {q.contrast} and edge clarity {q.edge}. This is not OCR confidence.</p>
              <ul className="space-y-1 text-sm">{q.flags.map((f) => <li key={f.text} className={f.tone === "warn" ? "text-destructive" : "text-primary"}>• {f.text}</li>)}</ul>
              {slider("brightness", "Brightness", -50, 50)}
              {slider("contrast", "Contrast", 50, 200)}
              {slider("sharpness", "Sharpness", 0, 100)}
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={c.gray} onChange={(e) => set("gray", e.target.checked)} /> Black &amp; white</label>
              <div className="flex flex-wrap gap-2">
                <Btn variant="outline" onClick={() => setC(suggestControls(q))}><Wand2 className="h-4 w-4" /> Auto-improve</Btn>
                <Btn variant="outline" onClick={() => setC({ ...DEFAULT_CONTROLS })}>Reset</Btn>
              </div>
              <div className="flex flex-wrap gap-2">
                <Btn onClick={async () => { const b = await toBlob(); if (b) { onUse(b, name); onClose(); } }}>Scan this version</Btn>
                <Btn variant="outline" onClick={async () => { const b = await toBlob(); if (!b) return; const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(b), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }}><Download className="h-4 w-4" /> Download</Btn>
              </div>
              <p className="text-xs text-muted-foreground">Torn, stained or missing parts cannot be repaired here — always check every value against the paper.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
