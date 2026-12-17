import { answerSheets, answerSheetsMissing } from "@/lib/site";

/** 실제 답안지 모음: 학교 → 학년도·회차 표. 다운로드는 /download/as-<id>로 집계한다 */
export default function AnswerSheets() {
  const schools = [...new Set(answerSheets.map((a) => a.school))];
  return (
    <>
      <p className="faint">학교마다 가장 최근 양식부터 모았어요. PDF는 대학 원본에서 답안지 쪽만 그대로 떼어 낸 것이에요(가이드북에 그림으로 실린 것은 그 쪽 전체). 파일마다 출처(대학·자료·쪽·주소)를 적었고, 저작권은 각 대학에 있어요. 실제 시험지 크기는 대학이 따로 밝히지 않은 경우가 많아요(예: 경북대는 A3 세로로 추정).</p>
      {schools.map((s) => (
        <section key={s} style={{ marginTop: 28 }}>
          <h2 style={{ fontSize: 22 }}>{s}</h2>
          <div className="tablebox"><table className="stat" style={{ marginBottom: 0 }}>
            <thead><tr><th>학년도</th><th>구분</th><th>회차·계열</th><th>쪽</th><th>출처</th><th /></tr></thead>
            <tbody>
              {answerSheets.filter((a) => a.school === s).sort((a, b) => b.year - a.year || a.kind.localeCompare(b.kind)).map((a) => (
                <tr key={a.id}>
                  <td>{a.year}</td><td>{a.kind}</td><td>{a.session}</td><td>{a.pages}</td>
                  <td><a href={a.url} target="_blank" rel="noopener noreferrer">{a.doc}</a>{a.note && <div className="faint">{a.note}</div>}</td>
                  <td><a className="btn ghost" style={{ padding: "6px 14px", fontSize: 14 }} href={`/download/as-${a.id}?from=answer-sheets`}>PDF</a></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </section>
      ))}
      <section style={{ marginTop: 36 }}>
        <h2 style={{ fontSize: 22 }}>아직 못 구한 학교 ({answerSheetsMissing.length}곳)</h2>
        <p className="faint">아래 학교는 대학이 공개한 가이드북·기출·모의·선행학습 영향평가 자료와 입학처를 모두 확인했지만 답안지 양식이 없었어요. 새로 공개되면 추가할게요.</p>
        <div className="tablebox"><table className="stat" style={{ marginBottom: 0 }}>
          <thead><tr><th>학교</th><th>결과</th><th>확인한 자료</th></tr></thead>
          <tbody>{answerSheetsMissing.map((m) => <tr key={m.school}><td>{m.school}</td><td>{m.why}</td><td className="faint">{m.checked}</td></tr>)}</tbody>
        </table></div>
      </section>
    </>
  );
}
