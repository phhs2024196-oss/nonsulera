import katex from "katex";
// $$..$$ 블록, $..$ 줄 안 수식, 빈 줄은 문단 (서버·브라우저 공용)
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const tex = (t: string, display: boolean) => {
  try { return katex.renderToString(t, { throwOnError: false, strict: false, displayMode: display, output: "html" }); } catch { return esc(t); }
};
export function richHtml(src: string) {
  return String(src ?? "").split(/\n\s*\n/).map((para) => {
    const html = para.split(/(\$\$[\s\S]+?\$\$|\$[^$]+\$)/g).map((p) => {
      if (p.startsWith("$$") && p.endsWith("$$") && p.length > 4) return tex(p.slice(2, -2), true);
      if (p.startsWith("$") && p.endsWith("$") && p.length > 2) return tex(p.slice(1, -1), false);
      return esc(p).replace(/\n/g, "<br/>");
    }).join("");
    return `<p>${html}</p>`;
  }).join("");
}
