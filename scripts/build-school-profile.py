"""학교별 프로필(출제 특징·시험 형식·경쟁·합격자 내신) 생성 → 유형검사 대학 추천과 내 대학 진단에 씀.
사용법: python3 scripts/build-school-profile.py <school_profile.csv> <competition_2026.csv> <ipgyeol_2026.csv> lib/data/diag.json > lib/data/school-profile.json
- school_profile.csv: 기출 DB 학교별 요약(최근 3개년 문항 기준)
- competition_2026.csv: 2026학년도 대학 공개 입시결과의 논술 자연계 경쟁률·실질경쟁률·최저 충족률
- ipgyeol_2026.csv: 2026학년도 논술 합격자 학생부 등급(9등급제, 학교가 공개한 지표 그대로)
- diag.json: 2028 시행계획(학생부 반영) + 2027 모집요강(시험 시간·문항 수·시험일)
"""
import csv, json, re, sys

prof = {r["school"]: r for r in csv.DictReader(open(sys.argv[1], encoding="utf-8-sig"))}
comp = {r["school"]: r for r in csv.DictReader(open(sys.argv[2], encoding="utf-8-sig"))}
ipg = {r["school"]: r for r in csv.DictReader(open(sys.argv[3], encoding="utf-8-sig"))}
diag = json.load(open(sys.argv[4]))["schools"]
past = json.load(open("lib/data/past-items.json"))["items"]
# 그림·그래프로 먼저 보면 유리한 소재(기출 태그 기준)
VIS = set("접선 넓이 정적분과 넓이 그래프 개형 교점의 개수 교점 개수 실근의 개수 점과 직선 사이의 거리 코사인법칙 사인법칙 원주각 삼각형의 넓이 외접원 내접원 닮음 자취 포물선 타원 쌍곡선 정사영 이면각 삼수선의 정리 벡터의 내적 곡선의 길이 평행이동 대칭이동 공통접선 법선 로그함수의 그래프 변곡점 대칭성".split(" ") + ["정적분과 넓이", "그래프 개형", "교점의 개수", "실근의 개수", "점과 직선 사이의 거리", "삼각형의 넓이", "삼수선의 정리", "벡터의 내적", "곡선의 길이", "로그함수의 그래프"])


def visual(code):
    its = past.get(code, [])
    ys = sorted({i["y"] for i in its})[-3:]
    rec = [i for i in its if i["y"] in ys]
    tagged = [i for i in rec if i["tg"]]
    if len(tagged) < 10 or len(tagged) < 0.7 * len(rec):  # 태그가 부실한 학교는 판단하지 않음(신뢰도 우선)
        return None
    return round(100 * sum(any(t in VIS for t in i["tg"]) for i in tagged) / len(tagged))

ALIAS = {"YONSEI": "YSU", "HONGIK": "HIU"}  # diag 코드 → 기출 DB 코드


def items_count(it):
    it = re.sub(r"\([^)]*\)", "", it)
    nums = [int(x) for x in re.findall(r"(\d+)\s*(?:문항|문제|개)", it)]
    if "=" in it:
        tot = re.search(r"=\s*(\d+)\s*문항", it)
        return int(tot.group(1)) if tot else None
    if re.search(r"\+|·", it) and len(nums) >= 2:
        return sum(nums[:2])
    if nums and not re.search(r"~|내외|이내|최대", it):
        return nums[0]
    if nums and re.search(r"내외", it):
        return nums[0]
    return None


def num(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


out = {}
for s in diag:
    code = s["code"]
    p = prof.get(ALIAS.get(code, code))
    c = comp.get(s["short"], {})
    g = ipg.get(s["short"], {})
    m = s["exam"]["minutes"]
    n = items_count(s["exam"]["items"]) if s["exam"]["items"] else None
    lang = bool(re.search(r"언어논술|인문", s["exam"]["type"] + s["exam"]["items"]))
    row = {
        "name": s["short"],
        "minutes": int(m) if m else None,
        "items": n,
        "perItem": round(int(m) / n, 1) if m and n and not lang else None,
        "recordPct": s["recordPct"],
        "rate": num(c.get("nonsul_rate_natural")),
        "real": num(c.get("real_rate")) if not c.get("unsure") else None,
        "pass": num(c.get("csat_min_pass_rate")),
        "naesin": num(g.get("nonsul")),
        "naesinMetric": re.split(r"[,(;]", g.get("metric") or "")[0].strip()[:30] if g.get("nonsul") else None,
    }
    if p and int(p["n_recent3"]) >= 10:
        row.update({
            "n": int(p["n_recent3"]),
            "years": p["recent_years"].replace("/", "·"),
            "units": {k: int(p[f"pct_{k}"]) for k in ["수학Ⅰ", "수학Ⅱ", "미적분", "확률과통계", "기하"]},
            "geom": int(p["pct_geom"]), "shortPct": int(p["pct_short"]), "proof": int(p["pct_proof"]),
            "cls": int(p["pct_분류"]), "visual": visual(ALIAS.get(code, code)), "lvl": float(p["lvl_mean"]),
            "topUnits": [u.split(" > ")[-1] for u in p["top_units"].split(";")[:3] if u],
            "topForms": [f for f in p["top_forms"].split(";")[:3] if f],
        })
    out[code] = row

json.dump({
    "built": "2026-11-29",
    "note": "출제 특징은 기출 DB 최근 3개년 문항(10문항 이상인 학교만), 경쟁률·충족률·합격자 내신은 2026학년도 대학 공개 입시결과(9등급제), 시험 형식은 2027 모집요강.",
    "schools": out,
}, sys.stdout, ensure_ascii=False, indent=1)
