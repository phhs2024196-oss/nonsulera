"""AI 첨삭 시범 문항 은행 만들기.
사용법: python3 -I build.py <rubric_survey.csv> <yaml_dir> <out.json>
- rubric_survey.csv: 문항별 채점기준 출처 분류(official/self/...). official만 '점수', self는 '피드백만'.
- 출력 JSON은 기출 원문·채점기준이 들어 있어 커밋 금지 → encrypt.mjs로 암호화해 lib/data/grading-bank.enc.ts
"""
import csv, json, sys, re, datetime, yaml
csv_path, ydir, out = sys.argv[1:4]
R = list(csv.DictReader(open(csv_path, encoding="utf-8-sig")))
SCORE = ["CAU", "GCU", "KNU", "INHA", "AJOU", "DKU", "KW"]
FEED = ["KKU"]
PER = 6  # 학교당 시범 문항 수

def year_of(r):
    try: return int(r["year"] or 0)
    except ValueError: return 0

def load(i):
    try: return yaml.safe_load(open(f"{ydir}/{i}.yaml", encoding="utf-8"))
    except Exception as e: return None

def sol_text(sp):
    sols = sp.get("solutions") or []
    b = [s for s in sols if s.get("audience") == "B"] or sols
    if not b: return ""
    s = b[0]
    return "\n".join(str(st.get("content", "")).strip() for st in (s.get("steps") or []))

def subpart(sp):
    rb = sp.get("rubric") or {}
    crit = [{"id": c.get("id"), "type": c.get("mark_type"), "points": c.get("points"), "evidence": str(c.get("evidence", "")).strip(),
             "depends_on": c.get("depends_on") or []} for c in (rb.get("criteria") or [])]
    ans = sp.get("answer") or {}
    return {"id": str(sp.get("id")), "stem": str(sp.get("stem", "")).strip(), "points": sp.get("points"),
            "answer": {k: ans.get(k) for k in ("kind", "value", "equivalents") if k in ans},
            "criteria": crit, "deductions": rb.get("deductions") or [], "solution": sol_text(sp)}

items, skipped = [], []
for mode, schools in (("score", SCORE), ("feedback", FEED)):
    cls = "official" if mode == "score" else "self"
    for s in schools:
        rows = sorted([r for r in R if r["school"] == s and r["class"] == cls], key=lambda r: (-year_of(r), r["id"]))
        n = 0
        for r in rows:
            if n >= PER: break
            d = load(r["id"])
            if not d: skipped.append((r["id"], "load")); continue
            sps = [subpart(x) for x in (d.get("subparts") or [])]
            bad = [x["id"] for x in sps if mode == "score" and (not x["criteria"] or sum((c["points"] or 0) for c in x["criteria"]) != (x["points"] or -1))]
            if not sps or bad: skipped.append((r["id"], f"rubric sum {bad}")); continue
            if "불일치" in r["evidence_snippet"]: skipped.append((r["id"], "배점 불일치")); continue
            src = d.get("source") or {}
            items.append({"id": d["id"], "school": s, "inst": src.get("institution"), "year": src.get("admission_year"),
                "exam": f'{src.get("admission_type","")} {src.get("track","")}'.strip(), "no": src.get("question_no"),
                "mode": mode, "points": d.get("points"), "intent": str(d.get("intent", "")).strip(),
                "stimuli": [{"label": x.get("label"), "body": str(x.get("body", "")).strip()} for x in (d.get("stimuli") or [])],
                "stem": str(d.get("stem", "")).strip(), "subparts": sps,
                "cite": f'{src.get("institution")} {src.get("admission_year")}학년도 {src.get("admission_type","")} {src.get("track","")} 문제 {src.get("question_no")}',
                "rubric_note": r["evidence_snippet"]})
            n += 1
json.dump({"built": datetime.date.today().isoformat(), "items": items}, open(out, "w", encoding="utf-8"), ensure_ascii=False)
print(len(items), "items;", "skipped", len(skipped), skipped[:8])
