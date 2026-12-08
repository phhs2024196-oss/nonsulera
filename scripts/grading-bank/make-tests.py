"""시범 채점 테스트 답안 만들기(대학 예시답안 기반, 실제 학생 답안 아님).
사용법: python3 -I make-tests.py <yaml_dir> <out.json> ID [ID ...]
V0 예시답안 전체(기대: 만점) / V1 가운데 단계 하나 삭제(기대: 그 항목+그 항목에 의존하는 항목 감점) / V2 마지막 단계만(답만, 기대: 근거 항목 0점)
기대 점수는 '공식 기준을 기계적으로 적용했을 때'의 값이며, 사람 채점자가 다르게 볼 수 있는 경우는 range로 둔다.
"""
import json, sys, yaml
ydir, out, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
cases = []
for i in ids:
    d = yaml.safe_load(open(f"{ydir}/{i}.yaml", encoding="utf-8"))
    for sp in d["subparts"]:
        crit = {c["id"]: c for c in sp["rubric"]["criteria"]}
        sols = [s for s in sp.get("solutions", []) if s.get("audience") == "B"] or sp.get("solutions", [])
        steps = sols[0]["steps"]
        mx = sum(c["points"] for c in crit.values())
        def lost(removed):
            gone = set(removed); ch = True
            while ch:
                ch = False
                for c in crit.values():
                    if c["id"] not in gone and set(c.get("depends_on") or []) & gone: gone.add(c["id"]); ch = True
            return gone
        tag = f"{i}#{sp['id']}"
        cases.append({"case": tag + "-V0", "item": i, "sub": sp["id"], "answer": "\n".join(str(s["content"]) for s in steps), "expect": [mx, mx], "note": "예시답안 전체"})
        if len(steps) >= 3:
            k = len(steps) // 2
            gone = lost(steps[k].get("criteria") or [])
            pts = mx - sum(crit[g]["points"] for g in gone if g in crit)
            # 의존 항목은 학생이 다른 줄에서 보충했을 수 있어 하한~상한
            direct = mx - sum(crit[g]["points"] for g in (steps[k].get("criteria") or []) if g in crit)
            cases.append({"case": tag + "-V1", "item": i, "sub": sp["id"], "answer": "\n".join(str(s["content"]) for j, s in enumerate(steps) if j != k),
                          "expect": [pts, direct], "note": f"단계 {steps[k]['id']} 삭제({','.join(steps[k].get('criteria') or [])})"})
        last = steps[-1]
        a_only = sum(crit[g]["points"] for g in (last.get("criteria") or []) if g in crit and crit[g].get("mark_type") in ("A","B"))
        cases.append({"case": tag + "-V2", "item": i, "sub": sp["id"], "answer": str(last["content"]), "expect": [0, a_only], "note": "마지막 단계만"})
json.dump(cases, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(cases), "cases")
