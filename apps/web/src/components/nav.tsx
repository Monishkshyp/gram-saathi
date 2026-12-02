import { Link, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { ModuleId } from "@/lib/case/progress";

/** Router-agnostic links so the same components work in the Wix static export. */
export type Tab = "overview" | ModuleId;
export type Dest = { to: "/" } | { to: "/simple" } | { to: "/login"; guest?: boolean } | { to: "/app"; tab?: Tab };

export function AppLink({ dest, className, children, onClick }: { dest: Dest; className?: string; children: ReactNode; onClick?: () => void }) {
  if (dest.to === "/app")
    return (
      <Link to="/app" search={{ tab: dest.tab ?? "overview" } as never} className={className} onClick={onClick}>
        {children}
      </Link>
    );
  if (dest.to === "/login")
    return (
      <Link to="/login" search={(dest.guest ? { guest: 1 } : {}) as never} className={className} onClick={onClick}>
        {children}
      </Link>
    );
  if (dest.to === "/simple")
    return (
      <Link to="/simple" className={className} onClick={onClick}>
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
  return (dest: Dest) =>
    dest.to === "/app"
      ? navigate({ to: "/app", search: { tab: dest.tab ?? "overview" } as never })
      : dest.to === "/login"
        ? navigate({ to: "/login", search: (dest.guest ? { guest: 1 } : {}) as never })
        : dest.to === "/simple"
          ? navigate({ to: "/simple" })
          : navigate({ to: "/" });
}