import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { AppLink, type Dest } from "@/components/nav";
import { useCase } from "@/lib/case/store";
import { cn } from "@/lib/utils";
import { LanguageSelect } from "@/components/shared/LanguageSelect";

export function HomeNav() {
  const { t, user } = useCase();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 20);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);

  const links: { label: string; dest?: Dest; href?: string; soon?: boolean }[] = [
    { label: t("home"), href: "#top" },
    { label: t("landToHome"), href: "#paths" },
    { label: t("landClarity"), href: "#paths" },
    { label: t("documents"), dest: { to: "/app", tab: "scan" } },
    { label: t("schemes"), dest: { to: "/app", tab: "schemes" } },
    { label: t("planner"), dest: { to: "/app", tab: "money" } },
    { label: t("contractors"), soon: true },
  ];

  return (
    <header className="fixed inset-x-0 top-0 z-40 px-3 pt-3 md:px-6 md:pt-5">
      <div
        className={cn(
          "mx-auto flex max-w-[1400px] items-center justify-between gap-3 rounded-full border px-3 py-2 transition-all duration-300",
          scrolled ? "border-border bg-background/85 shadow-soft backdrop-blur-xl" : "nav-dark border-white/10 bg-[#102f24]/40 text-foreground backdrop-blur",
        )}
      >
        <a href="#top" className="flex shrink-0 items-center gap-2 pl-2">
          <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-[12px] border border-[#d5ee8e]/60 bg-gradient-to-br from-[#e7f5b8] to-[#bfe477] font-display text-[15px] font-black leading-none text-[#153c2d] shadow-sm">
            Gस
          </span>
          <span className="font-display text-lg font-bold tracking-tight">GramSaathi</span>
        </a>

        <nav className="hidden items-center gap-1 rounded-full bg-secondary/70 p-1 backdrop-blur xl:flex">
          {links.map((l) =>
            l.soon ? (
              <span key={l.label} className="flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm text-muted-foreground">
                {l.label}
                <span className="rounded-full border border-border px-1.5 text-[10px] uppercase tracking-wider">soon</span>
              </span>
            ) : l.dest ? (
              <AppLink key={l.label} dest={l.dest} className="rounded-full px-3.5 py-2 text-sm font-medium text-foreground/80 transition-colors hover:bg-background/60 hover:text-foreground">
                {l.label}
              </AppLink>
            ) : (
              <a key={l.label} href={l.href} className="rounded-full px-3.5 py-2 text-sm font-medium text-foreground/80 transition-colors hover:bg-background/60 hover:text-foreground">
                {l.label}
              </a>
            ),
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <LanguageSelect />
          <AppLink
            dest={user ? { to: "/app" } : { to: "/login" }}
            className="hidden h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-transform hover:-translate-y-0.5 sm:inline-flex"
          >
            {user ? t("workspace") : t("login")}
          </AppLink>
          <button className="grid h-10 w-10 place-items-center rounded-full border border-border xl:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu">
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="mx-auto mt-2 max-w-[1400px] rounded-3xl border border-border bg-background/95 p-4 backdrop-blur xl:hidden">
          {links.map((l) =>
            l.dest ? (
              <AppLink key={l.label} dest={l.dest} onClick={() => setOpen(false)} className="block py-2 font-display text-2xl">
                {l.label}
              </AppLink>
            ) : (
              <a key={l.label} href={l.href ?? "#"} onClick={() => setOpen(false)} className={cn("block py-2 font-display text-2xl", l.soon && "text-muted-foreground")}>
                {l.label} {l.soon && <span className="text-xs">(soon)</span>}
              </a>
            ),
          )}
          <AppLink dest={user ? { to: "/app" } : { to: "/login" }} onClick={() => setOpen(false)} className="mt-3 flex h-12 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground">
            {user ? t("workspace") : t("login")}
          </AppLink>
        </nav>
      )}
    </header>
  );
}