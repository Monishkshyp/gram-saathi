import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { api, ApiError, RETRY_DELAYS_MS } from "@/lib/api";
import { emptyCase } from "./defaults";
import { applyLand, caseFromRows, INPUT_MODULES, type CaseRow, type FamRow, type InputModule, type InputRow, type LandRow } from "@gram-saathi/domain/from-rows";
import { isLang, translate, type DictKey, type Lang } from "./i18n";
import { sampleCase } from "./sample";
import { RECORD_KEYS, type CaseState, type DocKind, type Heir, type Provenance, type ScannedDoc } from "./types";

export type User = { name: string; contact: string; method: "email" | "guest" };
export type Mode = "loading" | "anon" | "account" | "guest";
export type SaveState = "idle" | "saving" | "saved" | "error";
type AiConsent = { granted: boolean | null; noticeVersion: string; provider: string };

type Store = {
  ready: boolean;
  /** The first request could not reach the server (asleep or offline). The person is NOT signed out; they can retry. */
  bootError: boolean;
  retryBoot: () => void;
  mode: Mode;
  user: User | null;
  caseId: string | null;
  cases: { id: string; name: string }[];
  switchCase: (id: string) => Promise<void>;
  /** Creates a case, switches to it and resolves to its id. */
  createCase: (name: string, jurisdiction: string) => Promise<string>;
  deleteCase: (id: string) => Promise<void>;
  c: CaseState;
  update: (fn: (draft: CaseState) => CaseState) => void;
  saveState: SaveState;
  retrySave: () => void;
  /** Guest only: an in-memory sample family case. Nothing is sent to the server. */
  startGuest: () => void;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, fullName: string) => Promise<{ verified: boolean }>;
  signOut: () => Promise<void>;
  /** Irreversible. The server re-checks the password and erases the account and all its data; then local state is cleared. */
  deleteAccount: (password: string) => Promise<void>;
  refreshDocs: () => Promise<void>;
  reloadLand: () => Promise<void>;
  ai: AiConsent;
  setAiConsent: (granted: boolean) => Promise<void>;
  lang: Lang;
  setLang: (l: Lang) => void;
  /** False until the person has picked a language once (first visit shows the big picker). Null while loading. */
  langChosen: boolean | null;
  t: (k: DictKey) => string;
  /** Saathi Mitra (helper mode): null until known; guests never have it. */
  helper: { enabled: boolean; org: string; noticeVersion: string } | null;
  setHelper: (enabled: boolean, org?: string) => Promise<void>;
};

const LANG_KEY = "gram-saathi-lang"; // a UI preference only; no case data ever touches browser storage
const Ctx = createContext<Store | null>(null);

// ---------- server <-> UI mapping ----------
type CaseRowFull = CaseRow & { id: string; name: string; version: number };
type DocRow = { id: string; title: string; kind: DocKind; detected_kind: DocKind | null; created_at: string; summary: string | null; facts: Record<string, string> | null; synthetic: boolean };

const toDoc = (d: DocRow): ScannedDoc => ({ id: d.id, name: d.title, kind: d.kind !== "other" ? d.kind : (d.detected_kind ?? "other"), addedAt: d.created_at, summary: d.summary ?? "", facts: d.facts ?? {}, synthetic: d.synthetic });

type Loaded = { c: CaseState; version: number; inputVersions: Partial<Record<InputModule, number>> };

async function loadCase(id: string): Promise<Loaded> {
  const [row, land, fam, docs, ...inputs] = await Promise.all([
    api<CaseRowFull>("GET", `/api/cases/${id}`),
    api<{ fields: LandRow[] }>("GET", `/api/cases/${id}/land`),
    api<{ members: FamRow[] }>("GET", `/api/cases/${id}/family`),
    api<{ documents: DocRow[] }>("GET", `/api/cases/${id}/documents`),
    ...INPUT_MODULES.map((m) => api<{ data: Record<string, unknown>; version: number }>("GET", `/api/cases/${id}/inputs/${m}`)),
  ]);
  const inputRows: Partial<Record<InputModule, InputRow>> = {};
  const versions: Partial<Record<InputModule, number>> = {};
  INPUT_MODULES.forEach((m, i) => {
    inputRows[m] = inputs[i]!;
    versions[m] = inputs[i]!.version;
  });
  // Same mapping the Sahayak backend uses (packages/domain/src/from-rows.ts), so both always calculate from identical state.
  const c = caseFromRows(row, land.fields, fam.members, inputRows);
  c.docs = docs.documents.map(toDoc);
  return { c, version: row.version, inputVersions: versions };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function CaseProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const route = useRouterState({ select: s => ({ path: s.location.pathname, search: s.location.search as Record<string, unknown> }) });
  const [mode, setMode] = useState<Mode>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [caseId, setCaseId] = useState<string | null>(null);
  const [helper, setHelperState] = useState<Store["helper"]>(null);
  const [cases, setCases] = useState<{ id: string; name: string }[]>([]);
  const [c, setC] = useState<CaseState>(emptyCase);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [ai, setAi] = useState<AiConsent>({ granted: null, noticeVersion: "", provider: "" });
  const [lang, setLangState] = useState<Lang>("hi");
  const [langChosen, setLangChosen] = useState<boolean | null>(null);
  const [bootError, setBootError] = useState(false);
  const [bootTry, setBootTry] = useState(0);

  const latest = useRef(c); // what the screen shows
  const saved = useRef<CaseState>(c); // what the server is known to hold
  const caseVersion = useRef(0);
  const inputVersions = useRef<Partial<Record<InputModule, number>>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const saveTries = useRef(0);
  const flushRef = useRef<() => void>(() => {});
  const modeRef = useRef<Mode>("loading");
  const caseRef = useRef<string | null>(null);
  modeRef.current = mode;
  caseRef.current = caseId;

  // Pin the active case in the URL for reloads and shared links. No case data is put in browser storage.
  // Selection remains controlled by the case picker; step Back/Next keep the selected case.
  useEffect(() => {
    if (mode !== "account" || !caseId || route.path !== "/app" || route.search.case === caseId) return;
    void navigate({ to: "/app", search: { tab: route.search.tab ?? "overview", case: caseId } as never, replace: true });
  }, [mode, caseId, route.path, route.search.case, navigate]);

  useEffect(() => {
    try {
      const l = localStorage.getItem(LANG_KEY);
      if (isLang(l)) setLangState(l);
      setLangChosen(isLang(l));
    } catch {
      setLangChosen(true); // storage unavailable: never block the page on the picker
    }
  }, []);
  const setLang = (l: Lang) => {
    setLangState(l);
    setLangChosen(true);
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {
      /* ignore */
    }
  };
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const adopt = useCallback((l: Loaded, id: string) => {
    latest.current = l.c;
    saved.current = structuredClone(l.c);
    caseVersion.current = l.version;
    inputVersions.current = l.inputVersions;
    setCaseId(id);
    setC(l.c);
  }, []);

  const loadAi = useCallback(async () => {
    try {
      const r = await api<{ granted: boolean; noticeVersion: string; provider: string }>("GET", "/api/consents/ai");
      setAi({ granted: r.granted, noticeVersion: r.noticeVersion, provider: r.provider });
    } catch {
      setAi({ granted: false, noticeVersion: "", provider: "" });
    }
  }, []);

  const enterAccount = useCallback(
    async (me: { email: string; profile: { full_name: string | null } | null }) => {
      let list = (await api<{ cases: { id: string; name: string }[] }>("GET", "/api/cases")).cases;
      if (!list[0]) {
        const made = await api<{ id: string; name: string }>("POST", "/api/cases", { name: "My case", jurisdictionState: "HR" });
        list = [{ id: made.id, name: made.name }];
      }
      // Only select a case already returned by this user's case list. A forged URL never loads another user's case.
      const requested = new URLSearchParams(window.location.search).get("case");
      const id = list.find(x => x.id === requested)?.id ?? list[0]!.id;
      adopt(await loadCase(id), id);
      setCases(list.map((x) => ({ id: x.id, name: x.name })));
      setUser({ name: me.profile?.full_name || me.email.split("@")[0] || "Friend", contact: me.email, method: "email" });
      setMode("account");
      void loadAi();
      void api<NonNullable<Store["helper"]>>("GET", "/api/helper").then(setHelperState, () => setHelperState(null));
    },
    [adopt, loadAi],
  );

  const reset = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    latest.current = emptyCase();
    saved.current = emptyCase();
    setC(latest.current);
    setCaseId(null);
    setCases([]);
    setUser(null);
    setAi({ granted: null, noticeVersion: "", provider: "" });
    setHelperState(null);
    setSaveState("idle");
    setMode("anon");
  }, []);

  // first load: is there a session?
  useEffect(() => {
    let alive = true;
    setBootError(false);
    (async () => {
      try {
        const me = await api<{ email: string; profile: { full_name: string | null } | null }>("GET", "/api/me");
        // If the person already chose "try the sample" while this check was in flight, stay in the sample (sign-in is untouched).
        if (alive && modeRef.current !== "guest") await enterAccount(me);
      } catch (e) {
        // A sleeping server is not a signed-out user: keep the session cookies, say what is happening and let the person retry.
        if (alive && modeRef.current !== "guest") { if (e instanceof ApiError && e.code === "unavailable") setBootError(true); else setMode("anon"); }
      }
    })();
    const out = () => {
      if (modeRef.current === "account") reset();
    };
    window.addEventListener("gs:signed-out", out);
    return () => {
      alive = false;
      window.removeEventListener("gs:signed-out", out);
    };
  }, [enterAccount, reset, bootTry]);

  // ---------- saving ----------
  const persist = useCallback(async () => {
    const id = caseRef.current;
    if (!id || modeRef.current !== "account") return;
    const next = structuredClone(latest.current);
    const prev = saved.current;
    try {
      // 1) case core
      const core = (x: CaseState) => ({ jurisdictionState: x.jurisdiction, applicantName: x.applicant.name, applicantIdName: x.applicant.idName, applicantRelation: x.applicant.relation, applicantPhone: x.applicant.phone, ownerDeceased: x.ownerDeceased, deceasedName: x.deceasedName, deathDate: x.deathDate || null });
      const a = core(prev), b = core(next);
      const changed = Object.fromEntries(Object.entries(b).filter(([k, v]) => !same((a as any)[k], v)));
      if (Object.keys(changed).length) {
        const r = await api<CaseRowFull>("PATCH", `/api/cases/${id}`, { version: caseVersion.current, ...changed });
        caseVersion.current = r.version;
        prev.jurisdiction = next.jurisdiction; prev.applicant = next.applicant; prev.ownerDeceased = next.ownerDeceased; prev.deceasedName = next.deceasedName; prev.deathDate = next.deathDate;
      }
      // 2) land record fields (provenance travels with every value)
      for (const k of RECORD_KEYS) {
        const p = prev.record[k], n = next.record[k];
        if (p.value === n.value && p.source === n.source && p.confidence === n.confidence) continue;
        if (!p.value && !n.value) { prev.record[k] = n; continue; }
        await api("PUT", `/api/cases/${id}/land/${k}`, { value: n.value, source: n.source === "empty" ? "self" : n.source, ...(n.confidence != null ? { confidence: n.confidence } : {}) });
        prev.record[k] = n;
      }
      // 3) family: only people with a name exist on the server; parents are created before children
      const named = (hs: Heir[]) => hs.filter((h) => h.name.trim());
      const nextHeirs = named(next.heirs);
      const nextIds = new Set(nextHeirs.map((h) => h.id));
      for (const h of prev.heirs) if (!nextIds.has(h.id) && !next.heirs.some((x) => x.id === h.id && !x.name.trim())) {
        await api("DELETE", `/api/cases/${id}/family/${h.id}`).catch((e) => { if (!(e instanceof ApiError && e.status === 404)) throw e; });
        prev.heirs = prev.heirs.filter((x) => x.id !== h.id);
      }
      const body = (h: Heir) => ({ name: h.name.trim(), relation: h.relation, alive: h.alive, away: h.away, docStatus: h.docStatus ?? "missing", claimant: !!h.claimant, phone: h.phone ?? "", parentId: h.parentId && nextIds.has(h.parentId) ? h.parentId : null });
      const known = new Set(prev.heirs.map((h) => h.id));
      let pending = nextHeirs.filter((h) => !known.has(h.id));
      while (pending.length) {
        const ready = pending.filter((h) => !h.parentId || known.has(h.parentId) || !nextIds.has(h.parentId));
        if (!ready.length) break;
        for (const h of ready) { await api("POST", `/api/cases/${id}/family`, { id: h.id, ...body(h) }); known.add(h.id); prev.heirs.push(structuredClone(h)); }
        pending = pending.filter((h) => !known.has(h.id));
      }
      for (const h of nextHeirs) {
        const old = prev.heirs.find((x) => x.id === h.id);
        if (old && !same(body(old), body(h))) { await api("PUT", `/api/cases/${id}/family/${h.id}`, body(h)); prev.heirs = prev.heirs.map((x) => (x.id === h.id ? structuredClone(h) : x)); }
      }
      // 4) documents removed from the list
      for (const d of prev.docs) if (!next.docs.some((x) => x.id === d.id)) {
        await api("DELETE", `/api/cases/${id}/documents/${d.id}`).catch((e) => { if (!(e instanceof ApiError && e.status === 404)) throw e; });
        prev.docs = prev.docs.filter((x) => x.id !== d.id);
      }
      // 5) module inputs (optimistic-concurrency versions)
      for (const m of INPUT_MODULES) {
        if (same((prev as any)[m], (next as any)[m])) continue;
        const r = await api<{ version: number }>("PUT", `/api/cases/${id}/inputs/${m}`, { version: inputVersions.current[m] ?? 0, data: (next as any)[m] });
        inputVersions.current[m] = r.version;
        (prev as any)[m] = structuredClone((next as any)[m]);
      }
      if (!timer.current) setSaveState("saved");
      if (saveTries.current > 0) { saveTries.current = 0; window.dispatchEvent(new CustomEvent("gs:connection", { detail: { state: "online" } })); }
    } catch (e) {
      if (e instanceof ApiError && e.code === "version_conflict") {
        try { adopt(await loadCase(id), id); setSaveState("saved"); window.dispatchEvent(new CustomEvent("gs:notice", { detail: "conflict" })); return; } catch { /* fall through */ }
      }
      // Server asleep or connection dropped: keep the edits on screen and keep trying (about two minutes), then fall back to the manual retry button.
      if (e instanceof ApiError && e.code === "unavailable" && saveTries.current < RETRY_DELAYS_MS.length) {
        const wait = RETRY_DELAYS_MS[saveTries.current++]!;
        window.dispatchEvent(new CustomEvent("gs:connection", { detail: { state: "retrying", attempt: saveTries.current } }));
        setSaveState("saving");
        setTimeout(() => flushRef.current(), wait);
        return;
      }
      setSaveState("error");
    }
  }, [adopt]);

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setSaveState("saving");
    chain.current = chain.current.then(persist); // one save at a time; edits made meanwhile schedule the next pass
  }, [persist]);

  flushRef.current = flush;

  // Leaving with edits that have not reached the server would lose them (nothing is kept in browser storage by design), so the browser asks first.
  const saveStateRef = useRef<SaveState>("idle");
  saveStateRef.current = saveState;
  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => { if (modeRef.current === "account" && (saveStateRef.current === "saving" || saveStateRef.current === "error")) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, []);

  const update = useCallback(
    (fn: (d: CaseState) => CaseState) => {
      const next = fn(structuredClone(latest.current));
      latest.current = next;
      setC(next);
      if (modeRef.current !== "account") return;
      setSaveState("saving");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, 700);
    },
    [flush],
  );

  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden" && timer.current) flush(); };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [flush]);

  // ---------- auth & misc ----------
  const login = useCallback(async (email: string, password: string) => {
    await api("POST", "/api/auth/login", { email, password });
    const me = await api<{ email: string; profile: { full_name: string | null } | null }>("GET", "/api/me");
    await enterAccount(me);
  }, [enterAccount]);

  const signup = useCallback(async (email: string, password: string, fullName: string) => {
    const r = await api<{ verified?: boolean }>("POST", "/api/auth/signup", { email, password, ...(fullName.trim() ? { fullName: fullName.trim() } : {}) });
    if (r.verified) {
      const me = await api<{ email: string; profile: { full_name: string | null } | null }>("GET", "/api/me");
      await enterAccount(me);
    }
    return { verified: !!r.verified };
  }, [enterAccount]);

  const signOut = useCallback(async () => {
    if (modeRef.current === "account") {
      if (timer.current) { await new Promise<void>((res) => { flush(); chain.current.then(() => res()); }); }
      let confirmed = false;
      try {
        confirmed = (await api<{ revoked?: boolean }>("POST", "/api/auth/logout"))?.revoked !== false;
      } catch {
        // The request failed, so this browser's cookies are still in place. Stay signed in and say so, rather than showing a signed-out screen that a reload would undo.
        window.dispatchEvent(new CustomEvent("gs:notice", { detail: "signout-failed" }));
        return;
      }
      reset();
      if (!confirmed) window.dispatchEvent(new CustomEvent("gs:notice", { detail: "signout-unconfirmed" }));
      return;
    }
    reset();
  }, [flush, reset]);

  const deleteAccount = useCallback(async (password: string) => {
    await api("POST", "/api/account/delete", { password, confirm: "DELETE" });
    reset();
  }, [reset]);

  const startGuest = useCallback(() => {
    const s = sampleCase();
    latest.current = s;
    saved.current = structuredClone(s);
    setC(s);
    setCaseId(null);
    setUser({ name: "Guest (sample data)", contact: "", method: "guest" });
    setMode("guest");
  }, []);

  const refreshDocs = useCallback(async () => {
    const id = caseRef.current;
    if (!id) return;
    const { documents } = await api<{ documents: DocRow[] }>("GET", `/api/cases/${id}/documents`);
    const docs = documents.map(toDoc);
    latest.current = { ...latest.current, docs };
    saved.current = { ...saved.current, docs: structuredClone(docs) };
    setC((x) => ({ ...x, docs }));
  }, []);

  const reloadLand = useCallback(async () => {
    const id = caseRef.current;
    if (!id) return;
    const { fields } = await api<{ fields: LandRow[] }>("GET", `/api/cases/${id}/land`);
    const n = structuredClone(latest.current);
    applyLand(n, fields);
    latest.current = n;
    saved.current = { ...saved.current, record: structuredClone(n.record) };
    setC(n);
  }, []);

  const setAiConsent = useCallback(async (granted: boolean) => {
    await api("PUT", "/api/consents/ai", { granted, noticeVersion: ai.noticeVersion });
    setAi((a) => ({ ...a, granted }));
  }, [ai.noticeVersion]);

  const settle = useCallback(async () => {
    if (timer.current) flush();
    await chain.current; // finish any pending save before leaving this case
  }, [flush]);

  const switchCase = useCallback(async (id: string) => {
    if (modeRef.current !== "account" || id === caseRef.current) return;
    await settle();
    adopt(await loadCase(id), id);
    setSaveState("idle");
  }, [adopt, settle]);

  const createCase = useCallback(async (name: string, jurisdiction: string) => {
    await settle();
    const made = await api<{ id: string; name: string }>("POST", "/api/cases", { name: name.trim().slice(0, 200) || "New case", jurisdictionState: jurisdiction });
    setCases((x) => [{ id: made.id, name: made.name }, ...x]);
    adopt(await loadCase(made.id), made.id);
    setSaveState("idle");
    return made.id;
  }, [adopt, settle]);

  const deleteCase = useCallback(async (id: string) => {
    await settle();
    await api("DELETE", `/api/cases/${id}`);
    const rest = cases.filter((x) => x.id !== id);
    if (!rest.length) {
      const made = await api<{ id: string; name: string }>("POST", "/api/cases", { name: "My case", jurisdictionState: "HR" });
      rest.push({ id: made.id, name: made.name });
    }
    setCases(rest);
    if (id === caseRef.current) adopt(await loadCase(rest[0]!.id), rest[0]!.id);
  }, [adopt, settle, cases]);

  const setHelper = useCallback(async (enabled: boolean, org?: string) => {
    setHelperState(await api<NonNullable<Store["helper"]>>("PUT", "/api/helper", { enabled, ...(org !== undefined ? { org } : {}) }));
  }, []);

  const value = useMemo<Store>(
    () => ({ ready: mode !== "loading", bootError, retryBoot: () => setBootTry((n) => n + 1), mode, user, caseId, cases, switchCase, createCase, deleteCase, c, update, saveState, retrySave: () => { saveTries.current = 0; flush(); }, startGuest, login, signup, signOut, deleteAccount, refreshDocs, reloadLand, ai, setAiConsent, lang, setLang, langChosen, t: (k) => translate(lang, k), helper, setHelper }),
    [bootError, mode, user, caseId, cases, switchCase, createCase, deleteCase, c, update, saveState, flush, startGuest, login, signup, signOut, deleteAccount, refreshDocs, reloadLand, ai, setAiConsent, lang, langChosen, helper, setHelper],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCase(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useCase must be used inside CaseProvider");
  return s;
}
