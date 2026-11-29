import json, collections, sys
sys.path.insert(0, '.')
from conv import value
k = json.load(open('keep.json'))
names = json.load(open('/home/user/nonsulera/lib/data/past-items.json'))['names']
def tier(x):
    L = int(x['level'][1]); pos = int(x['sub']) if str(x['sub']).isdigit() else 1
    later = pos > max(1, (x['nsub'] + 1) // 2)
    return {3: 1, 4: 2, 5: 3, 6: 5}[L] + (1 if later and L < 6 else 0)
bank = []
for x in k:
    eqs = [v[0] for v in (value(e) for e in x['eq']) if v]
    parts = [f"[{s['label']}] {s['body'].strip()}" if s['label'] else s['body'].strip() for s in x.get('stims', [])]
    bank.append({'id': f"{x['id']}#{x['sub']}", 'subj': x['subj'], 'tier': tier(x), 'school': names.get(x['school'], x['school']).replace('대학교', '대'),
                 'year': x['year'], 'mock': x['id'].split('-')[1].startswith('M'), 'stims': parts, 'stem': (x['stem'] or '').strip(),
                 'q': (x['q'] or '').strip(), 'ans': (str(x['ans']).strip().strip('$') if '\\' in str(x['ans']) else value(x['ans'])[2].replace('\\log', '\\ln')), 'num': x['num'], 'alt': eqs})
print(collections.Counter((b['subj'], b['tier']) for b in bank).most_common())
print(len({b['school'] for b in bank}), 'schools')
import re
pat=re.compile(r'\(\d\)\s*(에서|의|을|를|과|와|번)|앞에서|위에서 구한|앞 문항|앞의 결과|위의 결과|\d-\d\]?\s*(에서|의 결과|의 답)|이전 문항|소문항 ?\(?\d')
import math
bank=[b for b in bank if not pat.search(b['q']) and math.isfinite(b['num'])]
for b in bank: b['alt']=[a for a in b['alt'] if math.isfinite(a)]
print(len(bank))
json.dump({'built': '2026-11-30', 'items': bank}, open('skill-bank.json', 'w'), ensure_ascii=False, allow_nan=False)
