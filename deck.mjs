export function parse(md) {
  let title = "默认", headers = [], rows = [], seen = new Set()
  for (let line of md.split(/\r?\n/)) {
    line = line.trim()
    if (line.startsWith("## ")) title = line.slice(3)
    if (!line.startsWith("|")) { headers = []; continue }
    let cells = line.slice(1).replace(/\|$/, "").split(/(?<!\\)\|/).map(s=>s.trim().replaceAll("\\|","|"))
    if (!headers.length) { headers = cells; continue }
    if (/^:?-{2,}/.test(cells[0])) continue
    const d = Object.fromEntries(headers.map((h,i)=>[h,cells[i]]))
    if (d.题目 && d.答案 && d.ID) {
      if (seen.has(d.ID)) throw Error("题号重复："+d.ID)
      seen.add(d.ID)
      rows.push({id:d.ID,title,prompt:d.题目.replaceAll("<br>","\n"),
        answer:d.答案,note:d.说明?.replaceAll("<br>","\n")})
      continue
    }
    const verb = d["动词不定式（IPA）"]
    const fr = d.法语 || verb?.replace(/\s+\/.*$/,"")
    const zh = d.中文 || d.中文意思
    if (!fr || !zh) continue
    const id = d.ID || JSON.stringify([title,fr,zh])
    if (seen.has(id)) continue
    seen.add(id)
    rows.push({id,fr,zh,title,je:d["Je 形式"],ipa:d.音标 || verb?.slice(fr.length).trim(),
      note:d.例句 || d["常用口语搭配／多义项"]})
  }
  if (!rows.length) throw Error("未识别到法语和中文词条，请检查 Markdown 表头。")
  return rows
}

export function rawURL(repo,branch,path) {
  const match = repo.trim().replace(/\/$/,"").replace(/\.git$/,"").match(/^https:\/\/github\.com\/([\w-]+\/[\w.-]+)$/i)
  const parts = [branch.trim(),path.trim()].flatMap(s=>s.split("/"))
  if (!match || !/\.md$/i.test(path.trim()) || parts.some(s=>!s || s==="." || s===".."))
    throw Error("请检查 GitHub 仓库地址、分支和 .md 文件路径。")
  return "https://raw.githubusercontent.com/"+match[1]+"/"+parts.map(encodeURIComponent).join("/")
}
