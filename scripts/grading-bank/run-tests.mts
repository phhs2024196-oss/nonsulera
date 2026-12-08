// 시범 채점 테스트 실행(실제 API 호출, 비용 발생). 결과는 파일로만 남긴다.
// 사용법: ANTHROPIC_API_KEY=... GRADING_KEY=... npx tsx --conditions=react-server scripts/grading-bank/run-tests.mts cases.json out.json [최대건수]
import fs from "fs";
import { getItem, grade, costUsd, MODEL } from "../../lib/grading";

type Case = { case: string; item: string; sub: string; answer: string; expect: [number, number]; note: string };
const [, , inp, out, lim] = process.argv;
const all = JSON.parse(fs.readFileSync(inp, "utf8")) as Case[];
// 문항마다 V1이 있는 첫 소문항의 V0·V1·V2만
const pick: Case[] = [];
for (const id of [...new Set(all.map((c) => c.item))]) {
  const sub = all.find((c) => c.item === id && c.case.endsWith("-V1"))?.sub;
  pick.push(...all.filter((c) => c.item === id && c.sub === sub));
}
const rows: Record<string, unknown>[] = [];
let usd = 0;
for (const c of pick.slice(0, Number(lim ?? 999))) {
  const x = getItem(c.item);
  if (!x) { console.log(`ERR  ${c.case} 은행에 없음`); continue; }
  const label = x.subparts.length > 1 ? `[${c.sub}번 답안만 제출함. 다른 소문항은 풀지 않음]\n` : "";
  try {
    const { result, usage } = await grade(x, label + c.answer);
    const ids = new Set(x.subparts.find((s) => s.id === c.sub)?.criteria.map((q) => q.id));
    const subCrit = result.criteria.filter((k) => ids.has(k.id));
    const got = subCrit.reduce((a, k) => a + (k.awarded ?? 0), 0);
    const ok = got >= c.expect[0] && got <= c.expect[1];
    usd += costUsd(MODEL, usage.in, usage.out);
    rows.push({ case: c.case, note: c.note, expect: c.expect, got, ok, conf: result.confidence, needsHuman: result.needsHuman, flags: result.flags,
      crit: subCrit.map((k) => `${k.id}:${k.awarded}/${k.max}${k.flag ? "(확인필요)" : ""}`).join(" "), usage, overall: result.overall });
    console.log(`${ok ? "PASS" : "FAIL"} ${c.case} 기대 ${c.expect.join("~")} 결과 ${got} (${usage.in}/${usage.out} tok)`);
  } catch (e) {
    rows.push({ case: c.case, error: String(e) });
    console.log(`ERR  ${c.case} ${e}`);
  }
}
fs.writeFileSync(out, JSON.stringify({ model: MODEL, usd, rows }, null, 1));
console.log(`합계 ${rows.length}건, PASS ${rows.filter((r) => r.ok).length}, 비용 약 $${usd.toFixed(2)}`);
