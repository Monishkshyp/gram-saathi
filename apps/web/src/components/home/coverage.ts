import { STATES } from "@/lib/case/states";

export type Coverage = "researched" | "formats" | "generic";

/** What the app actually offers for a state, derived from the same table the workspace uses (never a separate hand-kept list). */
export function coverageOf(code: string): Coverage {
  const s = (STATES as Record<string, (typeof STATES)[keyof typeof STATES]>)[code];
  if (!s) return "generic";
  if (s.status === "researched") return "researched";
  return s.recordName !== "Record of Rights (RoR)" ? "formats" : "generic";
}
