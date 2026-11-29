import sys, subprocess, yaml, json, collections
S = sys.argv[1]
bt = dict(l.split() for l in open(f"{S}/branchtime.txt"))
best = {}
for l in open(f"{S}/itemmap.txt"):
    b, p = l.split()
    if p not in best or int(bt[b]) > int(bt[best[p]]): best[p] = b
specs = [f"{b}:{p}" for p, b in best.items()]
proc = subprocess.run(["git", "cat-file", "--batch"], input=("\n".join(specs) + "\n").encode(), capture_output=True, cwd="/home/user/-")
out = proc.stdout; i = 0; docs = []
for sp in specs:
    nl = out.index(b"\n", i); hdr = out[i:nl].decode(); i = nl + 1
    if hdr.endswith("missing"): continue
    size = int(hdr.split()[2]); body = out[i:i+size]; i += size + 1
    try: docs.append(yaml.safe_load(body.decode()))
    except Exception as e: print("ERR", sp, e, file=sys.stderr)
kinds = collections.Counter(); rows = []
for d in docs:
    if not isinstance(d, dict): continue
    for sp in d.get("subparts") or []:
        a = sp.get("answer") or {}
        kinds[a.get("kind")] += 1
        if a.get("kind") == "value":
            rows.append({"id": d["id"], "sub": str(sp.get("id")), "school": d.get("school"), "level": d.get("level"),
                "subjects": (d.get("curriculum") or {}).get("subjects"), "unit": (d.get("curriculum") or {}).get("unit_path"),
                "dep": sp.get("depends_on") or [], "nsub": len(d.get("subparts") or []), "stim": len(d.get("stimuli") or []), "stims": [{"label": str(s.get("label") or ""), "body": s.get("body") or ""} for s in (d.get("stimuli") or []) if isinstance(s, dict)],
                "stem": d.get("stem"), "q": sp.get("stem"), "ans": a.get("value"), "eq": a.get("equivalents") or [],
                "pts": sp.get("points"), "year": (d.get("source") or {}).get("admission_year"), "origin": d.get("origin"),
                "status": d.get("status"), "type": d.get("item_type")})
print(len(docs), kinds.most_common(), len(rows), file=sys.stderr)
json.dump(rows, open(f"{S}/sk/raw.json", "w"), ensure_ascii=False)
