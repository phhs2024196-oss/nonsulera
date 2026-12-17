import { answerSheets, answerSheetsMissing } from "@/lib/site";

/** 실제 답안지 모음: 학교 → 학년도·회차 표. 다운로드는 /download/as-<id>로 집계한다 */
export default function AnswerSheets() {
  const schools = [...new Set(answerSheets.map((a) => a.school))];
  return (
    <>
      <p className="faint">PDF는 대학 원본에서 답안지 쪽만 그대로 떼어 낸 것이에요. 파일마다 출처(대학·자료·쪽·주소)를 적었고, 저작권은 각 대학에 있어요. 실제 시험지 크기는 대학이 따로 밝히지 않은 경우가 많아요(예: 경북대는 A3 세로로 추정).</p>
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
        <p className="faint">대학이 공개한 가이드북·기출·모의·영향평가 자료에서 별도 답안지 양식을 찾지 못했어요. 문제지에 답을 쓰는 방식이거나 양식을 공개하지 않은 경우예요. 찾는 대로 추가할게요.</p>
        <p className="d">{answerSheetsMissing.map((m) => m.school).join(", ")}</p>
      </section>
    </>
  );
}
