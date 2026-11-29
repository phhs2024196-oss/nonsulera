import json, re, collections, sys
sys.path.insert(0, '.')
from conv import value
r = json.load(open('raw.json'))
SUBJ = {'수학': '공통수학', '수학Ⅰ': '대수', '수학Ⅱ': '미적분Ⅰ', '미적분': '미적분Ⅱ', '확률과통계': '확률과 통계', '확률과 통계': '확률과 통계', '기하': '기하'}
FIG = re.compile(r'그림|도형은 아래|아래 그래프|figure|!\[|<img|표와 같|다음 표', re.I)
why = collections.Counter(); keep = []
for x in r:
    if x['dep']: why['dep'] += 1; continue
    st = (x['stem'] or '') + (x['q'] or '') + ''.join(t['body'] for t in x.get('stims', []))
    if x['stim'] and len(x.get('stims', [])) != x['stim']: why['stimbad'] += 1; continue
    if FIG.search(st): why['fig'] += 1; continue
    if len(st) > 2000: why['long'] += 1; continue
    u = (x['unit'] or [None])[0] or ((x['subjects'] or [None])[0] if len(x['subjects'] or []) == 1 else None)
    if u not in SUBJ: why['unit:' + str(u)] += 1; continue
    v = value(x['ans'])
    if not v: why['ans'] += 1; continue
    keep.append({**x, 'subj': SUBJ[u], 'num': v[0], 'canon': v[1]})
print(len(keep), why.most_common(12))
print(collections.Counter((k['subj'], k['level']) for k in keep).most_common())
json.dump(keep, open('keep.json', 'w'), ensure_ascii=False)
