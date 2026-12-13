import { useEffect } from "react";

/** iOS browser chrome and the keyboard can shrink the visible area without resizing the layout viewport. */
export function useWorkspaceViewport() {
  useEffect(() => {
    const viewport = window.visualViewport;
    let frame = 0;
    const sync = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const root = document.documentElement.style;
        root.setProperty("--workspace-vheight", `${viewport?.height ?? window.innerHeight}px`);
        root.setProperty("--workspace-vtop", `${viewport?.offsetTop ?? 0}px`);
      });
    };
    sync();
    window.addEventListener("resize", sync);
    viewport?.addEventListener("resize", sync);
    viewport?.addEventListener("scroll", sync);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", sync);
      viewport?.removeEventListener("resize", sync);
      viewport?.removeEventListener("scroll", sync);
      document.documentElement.style.removeProperty("--workspace-vheight");
      document.documentElement.style.removeProperty("--workspace-vtop");
    };
  }, []);
}
