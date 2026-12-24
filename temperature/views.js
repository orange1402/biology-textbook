const $=id=>document.getElementById(id)
const word=x=>typeof x==='string'?x:''
const quizKey=['0','1','1','1,2,3']
const quizShort=[
  ['甲','乙','兩者都是','無法推論'],
  ['吸收外界熱','增加呼吸作用','體溫降低耗氧','低溫停產熱'],
  ['甲','乙','兩者都會','兩者都不會'],
  ['汗多散熱多','甲產散相等','乙熱累積30','排汗≠散熱']
]
const shiftLabels=[
  '棉被本身不會持續產生熱量',
  '流很多汗，體溫仍可能上升',
  '青蛙的體溫接近室溫，細胞仍會產生熱量',
  '外溫動物的體溫可能比內溫動物高',
  '維持體溫需要消耗養分',
  '跟我原本想的差不多'
]
const stuckLabels=[
  '區塊一　熱量收支',
  '區塊二　曲線與流汗',
  '區塊三　調節規則',
  '區塊四　動物與能量',
  '區塊五　換個情境',
  '都很順暢'
]
const rulePairs=[
  ['皮膚血管','擴張','收縮'],
  ['排汗量','增加','減少'],
  ['肌肉','發抖','不發抖']
]
const correctRule='121221'

function el(type,text='',css=''){
  const d=document.createElement(type);d.textContent=text;d.className=css;return d
}
function button(label,fn){
  const b=el('button',label);b.onclick=fn;return b
}
function card(title){
  const d=el('div','','card');d.append(el('h2',title));$('content').append(d);return d
}
function table(headings,lines){
  const wrap=el('div','','scroll'),t=el('table')
  for(const [i,items] of [headings,...lines].entries()){
    const tr=el('tr')
    for(const v of items){
      const td=el(i?'td':'th');td.append(v??'—');tr.append(td)
    }
    t.append(tr)
  }
  wrap.append(t);return wrap
}
function metrics(data){
  const row=el('div','','metrics')
  for(const [name,value] of data){
    const d=el('div',name,'card');d.append(el('strong',value));row.append(d)
  }
  $('content').append(row)
}
function decodeCodes(code,labels){
  if(!code || typeof code!=='string')return []
  return code.split(',').map(i=>labels[Number(i)]).filter(Boolean)
}
function describeRule(code){
  if(typeof code!=='string' || !/^[12]{6}$/.test(code))return '未測試'
  return rulePairs.map(([name,a,b],r)=>{
    const hi=code[r*2]==='1'?a:b
    const lo=code[r*2+1]==='1'?a:b
    return `${name}（${hi}／${lo}）`
  }).join('、')
}
function answers(w){
  const q=w?.quiz
  const sub=Array.isArray(q?.submitted)?q.submitted:[]
  const both=sub.includes(1)&&sub.includes(2)
  const first=Array.isArray(q?.first)&&q.first.length===4?q.first:['','','','']
  const last=Array.isArray(q?.last)&&q.last.length===4?q.last:['','','','']
  return {
    both,
    q1a:first[0]===quizKey[0],
    q1b:first[1]===quizKey[1],
    q2a:first[2]===quizKey[2],
    q2b:first[3]===quizKey[3],
    first,last,
    firstText:first.map((c,i)=>decodeCodes(c,quizShort[i]).join('、')||'未提交'),
    lastText:last.map((c,i)=>decodeCodes(c,quizShort[i]).join('、')||'未提交')
  }
}
export function analyse(active,all){
  const items=all.filter(x=>x.work),done=items.map(x=>answers(x.work)).filter(x=>x.both)
  return {
    year:active.year,group:active.id,total:active.seats.length,saved:items.length,both:done.length,
    q1a:done.filter(x=>x.q1a).length,
    q1b:done.filter(x=>x.q1b).length,
    q2a:done.filter(x=>x.q2a).length,
    q2b:done.filter(x=>x.q2b).length
  }
}
const percent=(n,m)=>m?Math.round(n/m*100)+'%':'—'
function bars(d){
  const c=card('各小題初答答對率')
  c.append(el('p','以兩組皆已提交並存檔的人數為分母，統計各題第一次提交的答對率。'))
  for(const [name,n] of [
    ['1A　內溫／外溫判斷',d.q1a],
    ['1B　耗氧量推論',d.q1b],
    ['2A　選手體溫變化',d.q2a],
    ['2B　排汗與散熱複選',d.q2b]
  ]){
    const bar=el('progress');bar.max=d.both||1;bar.value=n;bar.setAttribute('aria-label',name)
    c.append(el('b',name+'　'+n+' / '+d.both+' 人　'+percent(n,d.both)),bar)
  }
}
export function sharedSummary(sums){
  sums.sort((a,b)=>a.group.localeCompare(b.group,'zh-Hant',{numeric:true}))
  const d={}
  for(const k of ['total','saved','both','q1a','q1b','q2a','q2b'])d[k]=sums.reduce((n,s)=>n+(s[k]||0),0)
  metrics([['已同步班級',sums.length],['有效座號',d.total],['已儲存',d.saved],['兩組皆完成',d.both]])
  const c=card('全校統計')
  if(!sums.length){c.append(el('p','本學年度尚無體溫單元班級摘要。'));return}
  c.append(table(['班級','已儲存 / 人數','1A 動物','1B 耗氧','2A 選手','2B 排汗','更新時間'],sums.map(s=>[
    s.group.split('-')[1],s.saved+' / '+s.total,
    ...[s.q1a,s.q1b,s.q2a,s.q2b].map(n=>percent(n,s.both)),
    s.updated?.toDate().toLocaleString('zh-TW')
  ])))
  bars(d)
}
function detail(n,w){
  const a=answers(w)
  const d=el('details');d.append(el('summary','查看回答'))
  const list=el('div');list.style.cssText='white-space:normal;max-width:28em;min-width:16em'
  const curve=Array.isArray(w.curve?.first)?w.curve.first.join('、')+' °C':'未比對'
  for(const [k,v] of [
    ['1A（初答／最近）',a.firstText[0]+' ／ '+a.lastText[0]],
    ['1B（初答／最近）',a.firstText[1]+' ／ '+a.lastText[1]],
    ['2A（初答／最近）',a.firstText[2]+' ／ '+a.lastText[2]],
    ['2B（初答／最近）',a.firstText[3]+' ／ '+a.lastText[3]],
    ['首次預測曲線',curve],
    ['首次調節規則',describeRule(w.rules?.first)],
    ['想法修正',decodeCodes(w.feedback?.shifts,shiftLabels).join('、')],
    ['問題',word(w.feedback?.curiosity).trim()],
    ['卡住的地方',decodeCodes(w.feedback?.stuck,stuckLabels).join('、')],
    ['建議',word(w.feedback?.suggestion).trim()]
  ])list.append(el('p',k+'　'+(v||'未填')))
  d.append(list);return d
}
function project(text){
  const edited=prompt('請移除姓名、座號與可辨識的細節，再確認投影文字。',text)
  if(!edited?.trim())return
  $('projected').textContent=edited;$('projection').showModal()
}
function graph(c,all){
  const valid=all.map(x=>x.work?.curve?.first).filter(p=>Array.isArray(p)&&p.length===5&&p.every(n=>Number.isFinite(n)&&n>=35&&n<=40))
  c.append(el('p','首次比對時記錄的五個體溫預測點（0～20 分鐘），共 '+valid.length+' 條曲線。藍線為個別預測，橘線為教材模擬結果。'))
  if(!valid.length)return
  const make=(name,attrs)=>{
    const item=document.createElementNS('http://www.w3.org/2000/svg',name)
    for(const [k,v] of Object.entries(attrs))item.setAttribute(k,v)
    return item
  }
  const svg=make('svg',{viewBox:'0 0 640 275',role:'img','aria-label':'全班體溫預測曲線'})
  svg.append(
    make('rect',{x:60,y:25,width:270,height:200,fill:'#fff5e9'}),
    make('rect',{x:330,y:25,width:270,height:200,fill:'#ecf8f4'})
  )
  const zoneA=make('text',{x:195,y:42,'text-anchor':'middle',fill:'#9a5520','font-size':'13'});zoneA.textContent='跑步'
  const zoneB=make('text',{x:465,y:42,'text-anchor':'middle',fill:'#1c6b54','font-size':'13'});zoneB.textContent='休息'
  svg.append(zoneA,zoneB)
  for(let i=0;i<=5;i++){
    const temp=35+i, y=225-i*40
    const t=make('text',{x:50,y:y+5,'text-anchor':'end',fill:'#4e687a'});t.textContent=temp+'°C'
    svg.append(t,make('line',{x1:60,y1:y,x2:600,y2:y,stroke:'#dce5ec'}))
  }
  for(let i=0;i<5;i++){
    const x=60+135*i
    const l=make('text',{x,y:253,'text-anchor':'middle',fill:'#4e687a'});l.textContent=(i*5)+' 分'
    svg.append(l,make('line',{x1:x,y1:25,x2:x,y2:225,stroke:'#e5edf2','stroke-dasharray':'3 4'}))
  }
  const smoothPath=coords=>{
    const n=coords.length, dx=[], m=[], t=new Array(n)
    for(let i=0;i<n-1;i++){dx[i]=coords[i+1][0]-coords[i][0];m[i]=dx[i]?(coords[i+1][1]-coords[i][1])/dx[i]:0}
    t[0]=m[0];t[n-1]=m[n-2]
    for(let i=1;i<n-1;i++)t[i]=(m[i-1]*m[i]<=0)?0:(m[i-1]+m[i])/2
    for(let i=0;i<n-1;i++){
      if(m[i]===0){t[i]=0;t[i+1]=0}
      else{const a=t[i]/m[i],b=t[i+1]/m[i],s=a*a+b*b;if(s>9){const k=3/Math.sqrt(s);t[i]=k*a*m[i];t[i+1]=k*b*m[i]}}
    }
    let d=`M${coords[0][0].toFixed(2)},${coords[0][1].toFixed(2)}`
    for(let i=0;i<n-1;i++){const st=dx[i]/3;d+=`C${(coords[i][0]+st).toFixed(2)},${(coords[i][1]+t[i]*st).toFixed(2)} ${(coords[i+1][0]-st).toFixed(2)},${(coords[i+1][1]-t[i+1]*st).toFixed(2)} ${coords[i+1][0].toFixed(2)},${coords[i+1][1].toFixed(2)}`}
    return d
  }
  const curve=(points,reference=false)=>make('path',{
    d:smoothPath(points.map((n,i)=>[60+i*135,225-(n-35)*40])),
    fill:'none',stroke:reference?'#c25b15':'#067ba8','stroke-width':reference?4:2,opacity:reference?1:0.42
  })
  for(const p of valid)svg.append(curve(p))
  const reference=curve([37,37.4,37.6,37.4,37.1],true)
  c.append(svg,button('顯示／隱藏參考曲線',()=>reference.isConnected?reference.remove():svg.append(reference)))
}
export function render(active,work,view,unlock){
  $('content').replaceChildren()
  const saved=work.filter(x=>x.work)
  const d=analyse(active,work)
  if(view==='summary'){
    metrics([['有效座號',d.total],['已綁定',work.length],['已儲存',d.saved],['尚無紀錄',d.total-d.saved]])
    bars(d)
    const combos=new Map()
    for(const {work:w} of saved){
      const a=answers(w)
      if(!a.both)continue
      const k=a.firstText[3]
      combos.set(k,(combos.get(k)||0)+1)
    }
    const c=card('題組 2B　排汗與散熱的初答組合')
    if(combos.size)c.append(table(['回答組合','人數'],[...combos].sort((a,b)=>b[1]-a[1])))
    else c.append(el('p','目前還沒有完整作答。'))
    c.append(el('p','課堂追問　如果選手乙改到乾燥通風的環境騎車，排汗量一樣是 15，他的體溫還會持續上升嗎？'))

    const tested=saved.map(x=>x.work?.rules?.first).filter(code=>typeof code==='string'&&/^[12]{6}$/.test(code))
    if(tested.length){
      const okCount=tested.filter(code=>code===correctRule).length
      const rc=card('3B　體溫調節規則首次模擬')
      rc.append(el('p',`已測試人數 ${tested.length} 人，第一次就設定完全正確（維持在綠帶內）共 ${okCount} 人（${percent(okCount,tested.length)}）。`))
    }
  }else if(view==='private'){
    const c=card('依座號檢視')
    c.append(el('p','僅供授課教師與管理者查看，請先停止分享螢幕。'))
    const mark=(ok,text)=>text==='未提交'?'未提交':(ok?'✓ ':'✕ ')+text
    c.append(table(['座號','狀態','進度','1A','1B','2A','2B','詳細','綁定'],active.seats.map(n=>{
      const found=work.find(x=>x.n===n), w=found?.work, a=answers(w)
      return [
        n,
        w?'已儲存':found?'未存檔':'尚未綁定',
        w?(w.section+'/6'):null,
        w?mark(a.q1a,a.firstText[0]):null,
        w?mark(a.q1b,a.firstText[1]):null,
        w?mark(a.q2a,a.firstText[2]):null,
        w?mark(a.q2b,a.firstText[3]):null,
        w?detail(n,w):null,
        found?button('解除',()=>unlock(n)):null
      ]
    })))
  }else if(view==='questions'){
    const questions=saved.map(x=>word(x.work.feedback?.curiosity).trim()).filter(Boolean)
    const c=card('學生提問　'+questions.length+' 則')
    c.append(el('p','自由文字可能包含個人資訊。請先私下預覽，確認後再投影。'))
    for(const text of questions)c.append(el('p',text),button('整理後投影',()=>project(text)))
  }else if(view==='feedback'){
    for(const [title,key,labels] of [['想法修正','shifts',shiftLabels],['卡住的區塊','stuck',stuckLabels]]){
      const counts=new Map()
      for(const {work:w} of saved)for(const v of new Set(decodeCodes(w.feedback?.[key],labels)))counts.set(v,(counts.get(v)||0)+1)
      card(title+'（複選）').append(table(['回饋','人數'],[...counts].sort((a,b)=>b[1]-a[1])))
    }
    const c=card('學生建議')
    for(const {work:w} of saved)if(word(w.feedback?.suggestion).trim())c.append(el('p',w.feedback.suggestion.trim()))
  }else graph(card('預測曲線'),saved)
}
