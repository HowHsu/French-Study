import {parse,rawURL} from "./deck.mjs"
const el = id=>document.getElementById(id)
const msg = text=>el("message").textContent=text
const read = (key,fallback)=>JSON.parse(localStorage.getItem("fr:"+key)) ?? fallback
function save(key,value) {
  try { localStorage.setItem("fr:"+key,JSON.stringify(value)) }
  catch { msg("本机存储失败，请检查剩余空间和浏览器设置。"); throw Error("storage") }
}
const imported = new Map(read("library",[]))
const builtins = new Map()
const library = new Map()
function rowsFor(key) {
  return builtins.get(key) ?? read(key,[])
}
let session = read("session",null)
const history = read("history",{})
const source = read("source",{})
for (const key of ["repo","branch","path"]) if(source[key]) el(key).value=source[key]

const baseTitle = t=>t.replace(/\s*·\s*第\s*\d+\s*组.*$/,"")
function balancedSlices(n) {
  if(n<=40) return []
  let k=Math.max(2,Math.round(n/32))
  for(const c of [k,k-1,k+1])
    if(c>=2 && n%c===0 && n/c>=28 && n/c<=38) { k=c; break }
  const q=Math.floor(n/k), rem=n%k, out=[]
  for(let g=0,pos=0;g<k;g++) {
    const len=q+(g<rem?1:0)
    out.push([pos,pos+len])
    pos+=len
  }
  return out
}
function updateBatch() {
  const rows = rowsFor(el("deck").value), group = el("group").value
  const pool = rows.filter(r=>!group || baseTitle(r.title)===group)
  const slices = rows.some(r=>r.prompt) ? [] : balancedSlices(pool.length)
  const need = slices.length>1
  el("batchWrap").hidden=!need
  if(!need) { el("batch").replaceChildren(new Option("全部","")); return }
  const opts=[new Option("全部分组（共 "+pool.length+" 条 · "+slices.length+" 组）","")]
  slices.forEach(([a,b],idx)=>{
    opts.push(new Option("第 "+(idx+1)+" 组（"+(a+1)+"–"+b+" · "+(b-a)+" 条）",a+":"+b))
  })
  el("batch").replaceChildren(...opts)
}
function select() {
  const rows = rowsFor(el("deck").value)
  el("group").replaceChildren(new Option("全部分类",""),
    ...Array.from(new Set(rows.map(r=>baseTitle(r.title))),t=>new Option(t,t)))
  updateBatch()
  el("form").hidden=!rows.some(r=>r.je)
  const exercise=rows.some(r=>r.prompt)
  el("direction").hidden=exercise
  const unit=exercise ? " 道题" : " 个词条"
  el("summary").textContent=rows.length ? rows.length+unit+" · "+(el("group").length-1)+" 个分类" : "请选择 Markdown 词表，开始第一次复习。"
}
function menu(key=read("last","")) {
  el("home").hidden=false
  el("quiz").hidden=true
  el("options").hidden=!library.size
  el("source").open=!library.size
  el("resume").hidden=!session
  el("deck").replaceChildren(...Array.from(library,([id,name])=>new Option(name,id)))
  if(library.has(key)) el("deck").value=key
  select()
}
el("deck").onchange=select
el("group").onchange=updateBatch
function add(name,id,md) {
  const rows=parse(md)
  save(id,rows)
  library.set(id,name)
  imported.set(id,name)
  save("library",[...imported])
  save("last",id)
  menu(id)
  msg(name+"：已导入 "+rows.length+" 条")
}
el("file").onchange=async e=>{
  try {
    for(const f of e.target.files) add(f.name,"file:"+f.name,await f.text())
  } catch(err) { msg(err.message) }
  finally { e.target.value="" }
}
el("fetch").onclick=async()=>{
  const [repo,branch,path]=["repo","branch","path"].map(k=>el(k).value.trim())
  try {
    const url=rawURL(repo,branch,path)
    msg("下载中…")
    el("fetch").disabled=true
    const response=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer",cache:"no-store"})
    if(!response.ok) throw Error("下载失败，请检查仓库是否公开、分支及路径。")
    add(path,"url:"+url,await response.text())
    save("source",{repo,branch,path})
  } catch(err) { msg(err.message) }
  finally { el("fetch").disabled=false }
}

function day() {
  const t=new Date()
  return Date.UTC(t.getFullYear(),t.getMonth(),t.getDate())/86400000
}
el("start").onclick=()=>{
  const deck=el("deck").value, group=el("group").value, batch=el("batch").value
  const reverse=!el("direction").hidden && !!el("direction").selectedIndex
  const combined=!el("form").hidden && !!el("form").selectedIndex
  const mode=el("mode").selectedIndex
  let pool=rowsFor(deck).filter(r=>!group || baseTitle(r.title)===group)
  if(batch!=="") {
    const [a,b]=batch.split(":").map(Number)
    pool=pool.slice(a,b)
  }
  const rows=pool.map(r=>({...r,key:JSON.stringify([deck,r.id,reverse,combined])}))
  let queue=rows
  if(mode===0) {
    const due=rows.filter(r=>history[r.key]?.due<=day()).sort((a,b)=>history[a.key].due-history[b.key].due)
    queue=due.slice(0,30).concat(rows.filter(r=>!history[r.key]).slice(0,5))
  }
  if(mode===2) queue=rows.filter(r=>history[r.key]?.wrong)
  if(!queue.length) return msg("此范围内暂无待复习词条。")
  if(session && !confirm("开始新一轮会替换未完成的断点，继续吗？")) return
  save("last",deck)
  session={queue,total:queue.length,reverse,combined,mode}
  save("session",session)
  render()
}
function render(show=false) {
  msg("")
  el("home").hidden=true
  el("quiz").hidden=false
  const {queue,total,reverse,combined}=session
  const r=queue[0], french=combined && r.je ? r.fr+" · "+r.je : r.fr
  el("count").textContent="已完成 "+(total-queue.length)+" / "+total+" · 剩余 "+queue.length
  el("bar").value=(total-queue.length)/total
  el("prompt").classList.toggle("exercise",!!r.prompt)
  el("prompt").textContent=r.prompt ?? (reverse?r.zh:french)
  el("answer").textContent=show?(r.answer ?? (reverse?french:r.zh)):""
  el("note").textContent=show?[r.ipa,r.note].filter(Boolean).join("  "):""
  el("ratings").hidden=!show
  el("question").hidden=show
}

function rate(n) {
  const {queue,mode}=session
  const r=queue[0], old=history[r.key] || {level:-1}
  const today=day()
  if(!n) history[r.key]={level:-1,due:today,wrong:2}
  else {
    const next={...old,wrong:Math.max(0,(old.wrong||0)-1)}
    if(mode!==1 && old.last!==today) {
      next.level=Math.min(6,Math.max(0,old.level+n-1))
      next.due=today+[1,3,7,14,30,60,120][next.level]
      next.last=today
    }
    if(next.due!==undefined) history[r.key]=next
  }
  save("history",history)
  queue.shift()
  if(!n) queue.push(r)
  if(!queue.length) session=null
  save("session",session)
  if(session) render()
  else {menu();msg("本轮已完成。")}
}
el("resume").onclick=()=>render()
el("back").onclick=()=>menu()
el("known").onclick=()=>rate(2)
el("show").onclick=()=>render(true)
el("ratings").querySelectorAll("button").forEach((b,i)=>b.onclick=()=>rate(i))
document.addEventListener("keydown",e=>{
  if(!el("quiz").hidden && e.key==="Enter" && !e.repeat && e.target===document.body) rate(2)
})
async function init(){
  msg("正在读取内置词表…")
  el("home").hidden=true
  const loaded=await Promise.allSettled(self.catalog.map(async ([,file])=>{
    const response=await fetch("./vocabulary/"+file)
    if(!response.ok) throw Error(file)
    return parse(await response.text())
  }))
  const failed=[]
  self.catalog.forEach(([name,file],i)=>{
    const result=loaded[i]
    if(result.status==="rejected") return failed.push(name)
    builtins.set(file,result.value)
    library.set(file,name)
  })
  for(const [id,name] of imported) library.set(id,name)
  menu()
  msg(failed.length ? "未能加载："+failed.join("、")+"。请联网刷新。" : "")
}
init()
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").then(()=>navigator.serviceWorker.ready)
    .then(()=>el("offline").textContent="离线缓存就绪").catch(()=>msg("离线缓存不可用"))
}
