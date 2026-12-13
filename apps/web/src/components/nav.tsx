import { Link, useNavigate } from "@tanstack/react-router";
import { createContext, useContext, type ReactNode } from "react";
import { useCase } from "@/lib/case/store";
import type { ModuleId } from "@/lib/case/progress";

export const NavigationGuard = createContext<((dest: Dest) => boolean) | null>(null);

/** Router-agnostic links so the same components work in the Wix static export. */
export type Tab = "overview" | ModuleId;
export type Dest = { to: "/" } | { to: "/login"; guest?: boolean } | { to: "/app"; tab?: Tab };

export function AppLink({ dest, className, children, onClick, guide, ariaLabel, current }: { dest: Dest; className?: string; children: ReactNode; onClick?: () => void; /** marks the element the voice guide points at */ guide?: string; ariaLabel?: string; current?: boolean }) {
  const guard = useContext(NavigationGuard);
  const { caseId } = useCase();
  if (dest.to === "/app")
    return (
      <Link to="/app" search={{ tab: dest.tab ?? "overview", ...(caseId ? { case: caseId } : {}) } as never} className={className} onClick={(event) => { if (guard && !guard(dest)) { event.preventDefault(); return; } onClick?.(); }} data-guide={guide} aria-label={ariaLabel} aria-current={current ? "page" : undefined}>
        {children}
      </Link>
    );
  if (dest.to === "/login")
    return (
      <Link to="/login" search={(dest.guest ? { guest: 1 } : {}) as never} className={className} onClick={onClick}>
        {children}
      </Link>
    );
  return (
    <Link to="/" className={className} onClick={onClick}>
      {children}
    </Link>
  );
}

export function useGo() {
  const navigate = useNavigate();
  const guard = useContext(NavigationGuard);
  const { caseId } = useCase();
  return (dest: Dest) =>
    guard && !guard(dest) ? Promise.resolve() : dest.to === "/app"
      ? navigate({ to: "/app", search: { tab: dest.tab ?? "overview", ...(caseId ? { case: caseId } : {}) } as never })
      : dest.to === "/login"
        ? navigate({ to: "/login", search: (dest.guest ? { guest: 1 } : {}) as never })
        : navigate({ to: "/" });
}