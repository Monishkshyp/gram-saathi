import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

/** Renders PDF pages to <canvas> with pdf.js (lazy-loaded). Works on iOS Safari and phones, where <object>/<iframe> PDFs often show blank. */
export function PdfPreview({ blob, name, labels }: { blob: Blob; name: string; labels: { loading: string; failed: string; open: string; page: (n: number, t: number) => string } }) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<{ status: "loading" | "ready" | "error"; pages: number }>({ status: "loading", pages: 0 });

  useEffect(() => {
    let dead = false;
    let doc: { destroy: () => Promise<void> } | null = null;
    setState({ status: "loading", pages: 0 });
    (async () => {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      const workerUrl = (await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url")).default;
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      const data = new Uint8Array(await blob.arrayBuffer()) // not fetch(blobUrl): CSP connect-src 'self' blocks blob: fetches;
      const task = pdfjs.getDocument({ data, isEvalSupported: false, enableXfa: false });
      const pdf = await task.promise;
      doc = pdf;
      if (dead || !host.current) return;
      host.current.replaceChildren();
      const shown = Math.min(pdf.numPages, 10); // preview cap; the file itself is untouched
      const width = Math.max(240, host.current.clientWidth - 16);
      for (let n = 1; n <= shown; n++) {
        const page = await pdf.getPage(n);
        if (dead) return;
        const base = page.getViewport({ scale: 1 });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: (width / base.width) * dpr });
        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
        canvas.className = "mx-auto mb-3 block bg-white shadow";
        canvas.setAttribute("role", "img");
        canvas.setAttribute("aria-label", labels.page(n, pdf.numPages));
        host.current.appendChild(canvas);
        await page.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
        if (n === 1) setState({ status: "ready", pages: pdf.numPages });
      }
      if (!dead) setState({ status: "ready", pages: pdf.numPages });
    })().catch((e) => { console.error("pdf preview failed", e); if (!dead) setState({ status: "error", pages: 0 }); });
    return () => { dead = true; void doc?.destroy(); };
  }, [blob]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="max-h-[560px] overflow-auto p-2" data-testid="pdf-preview" data-status={state.status}>
      {state.status === "loading" && <p className="flex items-center gap-2 p-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />{labels.loading}</p>}
      {state.status === "error" && (
        <p role="alert" className="p-4 text-sm text-muted-foreground">
          {labels.failed} <a href={url} target="_blank" rel="noopener" className="underline">{labels.open}</a>
        </p>
      )}
      <div ref={host} aria-label={name} />
    </div>
  );
}
