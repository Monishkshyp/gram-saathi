#!/usr/bin/env python3
"""Tracker tool. --check | --render | --create (GitHub via `gh api`, repo-scoped REST only)."""
import sys, json, subprocess, time, collections, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from issues_data import I
REPO = "Monishkshyp/gram-saathi"
ROOT = pathlib.Path(__file__).resolve().parents[2]
MS = {1: ("M1 — Secure vertical slice (MUST, target 6 Dec 2026)", "2026-12-06T18:30:00Z",
          "Working new full-stack foundation: Supabase Auth session bridge, normalized database with RLS, one complete user journey. Fallback: existing live site."),
      2: ("M2 — Full functionality parity (SHOULD, by 12 Dec as time allows)", "2026-12-12T18:30:00Z",
          "All existing Gram Saathi functionality integrated into the new architecture."),
      3: ("M3 — Hardening and production readiness (post-hackathon)", None,
          "Advanced improvements, security hardening, observability, real-user readiness.")}
PL = {0: "P0-critical", 1: "P1-high", 2: "P2-medium", 3: "P3-low"}

def check():
    ids = {i["id"] for i in I}
    need = {f"GS-{n:03d}" for n in range(1, 33)} | {f"GS-{n}" for n in range(101, 110)} | {f"GS-{n}" for n in range(201, 223)}
    miss = sorted(need - ids)
    bad = sorted({d for i in I for d in i["deps"] if d not in ids})
    print("issues:", len(I), "missing original IDs:", miss, "bad deps:", bad)
    return not miss and not bad

def body(i):
    deps = ", ".join(i["deps"]) or "none"
    return (f"**{i['id']}** · {PL[i['P']]} · {i['M']} · Milestone {i['ms']}\n\n"
            f"**Evidence status:** {i['ev']}\n**Engineering estimate:** {i['eng']} day(s) (effort, not calendar time)\n**Depends on:** {deps}\n\n"
            f"### Acceptance criteria\n{i['accept']}\n\n### Verification required to close\n{i['verify']}\n"
            + (f"\n### Notes\n{i['note']}\n" if i["note"] else "")
            + "\n_Close only after the verification evidence is attached in a comment. Source: scripts/tracker/issues_data.py_\n")

def render():
    by = collections.defaultdict(list)
    for i in I: by[i["ms"]].append(i)
    out = ["# Master checklist", "", "Generated from `scripts/tracker/issues_data.py` — do not edit by hand. Effort = engineering days (not calendar).", ""]
    tot = collections.defaultdict(float)
    for i in I: tot[i["M"]] += i["eng"]
    out += ["| Priority group | Engineering days |", "|---|---:|"] + [f"| {k} | {v:.2f} |" for k, v in tot.items()] + [""]
    for m in (1, 2, 3):
        out += [f"## {MS[m][0]}", "", "| ID | Title | P | MoSCoW | Eng d | Depends on | Evidence |", "|---|---|---|---|---:|---|---|"]
        for i in sorted(by[m], key=lambda x: (x["P"], x["id"])):
            out.append(f"| {i['id']} | {i['title']} | {PL[i['P']][:2]} | {i['M']} | {i['eng']} | {', '.join(i['deps']) or '—'} | {i['ev']} |")
        out.append("")
    (ROOT / "docs" / "MASTER_CHECKLIST.md").write_text("\n".join(out))
    print("rendered", len(I))

def gh(args, data=None):
    cmd = ["gh", "api"] + args
    r = subprocess.run(cmd, input=json.dumps(data) if data is not None else None, capture_output=True, text=True)
    if r.returncode: raise RuntimeError(r.stderr[:400] + r.stdout[:300])
    return json.loads(r.stdout) if r.stdout.strip() else {}

def create():
    colors = {"P0-critical": "b60205", "P1-high": "d93f0b", "P2-medium": "fbca04", "P3-low": "0e8a16",
              "moscow:must": "5319e7", "moscow:should": "1d76db", "moscow:post": "c5def5", "blocked": "000000"}
    labels = set(PL.values()) | {"moscow:" + i["M"].lower() for i in I} | {"area:" + a for i in I for a in i["areas"]} | {"blocked"}
    for l in sorted(labels):
        try: gh([f"repos/{REPO}/labels", "-X", "POST", "--input", "-"], {"name": l, "color": colors.get(l, "ededed")})
        except RuntimeError as e:
            if "already_exists" not in str(e): print("label", l, e)
    msn = {}
    for n, (t, due, d) in MS.items():
        p = {"title": t, "description": d}
        if due: p["due_on"] = due
        try: msn[n] = gh([f"repos/{REPO}/milestones", "-X", "POST", "--input", "-"], p)["number"]
        except RuntimeError as e: print("milestone", n, e); raise
    done = json.loads(open("/tmp/gs_created.json").read()) if pathlib.Path("/tmp/gs_created.json").exists() else {}
    for i in sorted(I, key=lambda x: (x["ms"], x["P"], x["id"])):
        if i["id"] in done: continue
        lab = [PL[i["P"]], "moscow:" + i["M"].lower()] + ["area:" + a for a in i["areas"]]
        r = gh([f"repos/{REPO}/issues", "-X", "POST", "--input", "-"],
               {"title": f"[{i['id']}] {i['title']}", "body": body(i), "labels": lab, "milestone": msn[i["ms"]]})
        done[i["id"]] = r["number"]; open("/tmp/gs_created.json", "w").write(json.dumps(done)); time.sleep(1.2)
    print("created", len(done))

if __name__ == "__main__":
    a = sys.argv[1] if len(sys.argv) > 1 else "--check"
    if a == "--check": sys.exit(0 if check() else 1)
    if a == "--render": check(); render()
    if a == "--create":
        if not check(): sys.exit(1)
        create()
