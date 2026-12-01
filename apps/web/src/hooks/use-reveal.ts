import { useEffect } from "react";

/** Eases elements marked `.rv` in as they scroll into view. Anything already on screen, or without IntersectionObserver, just stays visible. */
export function useReveal(deps: unknown[] = []) {
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const els = [...document.querySelectorAll<HTMLElement>(".rv")].filter((el) => el.getBoundingClientRect().top > window.innerHeight * 0.9);
    els.forEach((el, i) => { el.dataset.rv = "pre"; el.style.transitionDelay = `${(i % 4) * 70}ms`; });
    const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { (e.target as HTMLElement).dataset.rv = "in"; io.unobserve(e.target); } }), { threshold: 0.12 });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
