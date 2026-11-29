# 실력검사 문항 은행 만들기

결과물: `lib/data/skill-bank.json` (답 포함 → 서버 코드에서만 import).

1. `extract.py`: 사업 저장소(phhs2024196-oss/-) 여러 브랜치의 기출 문항 YAML에서 답 종류가 value인 소문항을 뽑아 raw.json. (브랜치별 최신 파일, git cat-file --batch)
2. `filt.py`: 그림·표 필요, 앞 문항 의존(depends_on), 너무 긴 글, 단원 불명, 답 해석 불가 문항 제외 → keep.json. 과목은 2022 개정 이름으로 바꿈(수학→공통수학, 수학Ⅰ→대수, 수학Ⅱ→미적분Ⅰ, 미적분→미적분Ⅱ).
3. `bank.py`: 난이도 단계(L3→1, L4→2, L5→3, L6→5, 뒤쪽 소문항 +1; 사이트에서 4로 상한), 앞 소문항을 가리키는 문장·무한대 답 제외 → skill-bank.json.
5. `encrypt.mjs`: 답이 든 은행을 SKILL_KEY(Vercel 환경변수)로 암호화해 `lib/data/skill-bank.enc.ts`로 만든다. 평문 JSON은 커밋 금지(.gitignore). 키를 바꾸면 Vercel 값도 같이 바꿀 것.
4. `conv.py`: LaTeX 답 → sympy 수치값.

필요: `pip install sympy pyyaml`. 경로는 스크립트 안 상수를 맞춰 쓸 것.
