const $=id=>document.getElementById(id)
const labels={insulin:'胰島素',glucagon:'升糖素',adrenaline:'腎上腺素'}
const word=x=>typeof x==='string'?x:''
const arr=x=>Array.isArray(x)?x.filter(t=>typeof t==='string'):[]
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
function answers(w){
  const {q1,q2}=w?.verification_answers||{}
  const flags=arr(q2?.q2b),both=q1?.answered===true&&q2?.answered===true
  return {both,q1:q1?.value==='B',a:q2?.q2a==='release',b:flags.length===2&&flags.includes('glucagon')&&flags.includes('adrenaline'),
    q:word(q1?.value),flags,hormones:flags.map(f=>labels[f]).filter(Boolean).join('、'),dir:q2?.q2a==='release'?'肝醣 → 血糖':'血糖 → 肝醣'}
}
export function analyse(active,all){
  const items=all.filter(x=>x.work),done=items.map(x=>answers(x.work)).filter(x=>x.both)
  return {year:active.year,group:active.id,total:active.seats.length,saved:items.length,both:done.length,
    q1:done.filter(x=>x.q1).length,a:done.filter(x=>x.a).length,b:done.filter(x=>x.b).length}
}
const percent=(n,m)=>m?Math.round(n/m*100)+'%':'—'
function bars(d){
  const c=card('各小題答對率')
  c.append(el('p','以兩組皆已提交並存檔的人數為分母。'))
  for(const [name,n] of [['1　曲線判讀',d.q1],['2a　轉換方向',d.a],['2b　激素組合',d.b]]){
    const bar=el('progress');bar.max=d.both||1;bar.value=n;bar.setAttribute('aria-label',name)
    c.append(el('b',name+'　'+n+' / '+d.both+' 人　'+percent(n,d.both)),bar)
  }
}
export function sharedSummary(sums){
  sums.sort((a,b)=>a.group.localeCompare(b.group,'zh-Hant',{numeric:true}))
  const d={}
  for(const k of ['total','saved','both','q1','a','b'])d[k]=sums.reduce((n,s)=>n+s[k],0)
  metrics([['已同步班級',sums.length],['有效座號',d.total],['已儲存',d.saved],['兩組皆完成',d.both]])
  const c=card('全校統計')
  if(!sums.length){c.append(el('p','本學年度尚無班級摘要。'));return}
  c.append(table(['班級','已儲存 / 人數','曲線判讀','轉換方向','激素組合','更新時間'],sums.map(s=>[
    s.group.split('-')[1],s.saved+' / '+s.total,...[s.q1,s.a,s.b].map(n=>percent(n,s.both)),s.updated?.toDate().toLocaleString('zh-TW')
  ])))
  bars(d)
}
function detail(n,w){
  const a=answers(w)
  const d=el('details');d.append(el('summary','查看回答'))
  const list=el('div');list.style.cssText='white-space:normal;max-width:26em;min-width:14em'
  for(const [k,v] of [['曲線',a.q],['方向',a.dir],['激素',a.hormones],['想法修正',arr(w.reflection_shifts).join('、')],
    ['問題',word(w.curiosity_question)],['卡住的地方',arr(w.ux_feedback?.stuck_sections).join('、')],['建議',word(w.ux_feedback?.suggestion)]])
    list.append(el('p',k+'　'+(v||'未填')))
  d.append(list);return d
}
function project(text){
  const edited=prompt('請移除姓名、座號與可辨識的細節，再確認投影文字。',text)
  if(!edited?.trim())return
  $('projected').textContent=edited;$('projection').showModal()
}
function graph(c,all){
  const valid=all.map(x=>x.work?.prediction).filter(p=>Array.isArray(p)&&p.length===5&&p.every(n=>Number.isFinite(n)&&n>=0&&n<=200))
  c.append(el('p','首次比對時記錄的五個預測點，共 '+valid.length+' 條曲線。藍線為個別預測，橘線為教材參考值。'))
  if(!valid.length)return
  const make=(name,attrs)=>{
    const item=document.createElementNS('http://www.w3.org/2000/svg',name)
    for(const [k,v] of Object.entries(attrs))item.setAttribute(k,v)
    return item
  }
  const svg=make('svg',{viewBox:'0 0 640 275',role:'img','aria-label':'全班血糖預測曲線'})
  for(let i=0;i<5;i++){
    const y=225-i*50
    const t=make('text',{x:41,y:y+5,'text-anchor':'end',fill:'#4e687a'});t.textContent=i*50
    const l=make('text',{x:70+125*i,y:253,'text-anchor':'middle',fill:'#4e687a'})
    l.textContent=['進食前','飯後 1h','飯後 3h','睡眠 4h','睡眠 8h'][i]
    svg.append(t,l,make('line',{x1:50,y1:y,x2:615,y2:y,stroke:'#dce5ec'}))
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
  const curve=(points,reference=false)=>make('path',{d:smoothPath(points.map((n,i)=>[70+i*125,225-n])),fill:'none',stroke:reference?'#c25b15':'#067ba8','stroke-width':reference?4:2,opacity:reference?1:0.42})
  for(const p of valid)svg.append(curve(p))
  const reference=curve([88,140,102,90,86],true)
  c.append(svg,button('顯示／隱藏參考曲線',()=>reference.isConnected?reference.remove():svg.append(reference)))
}
export function render(active,work,view,unlock){
  $('content').replaceChildren()
  const saved=work.filter(x=>x.work)
  const d=analyse(active,work)
  if(view==='summary'){
    metrics([['有效座號',d.total],['已綁定',work.length],['已儲存',d.saved],['尚無紀錄',d.total-d.saved]])
    bars(d)
    const options=new Map()
    for(const {work:w} of saved){
      const a=answers(w)
      if(!a.both)continue
      const k=a.dir+'　'+(a.hormones||'未選')
      options.set(k,(options.get(k)||0)+1)
    }
    const c=card('題組 2　轉換方向與激素的選擇')
    if(options.size)c.append(table(['回答組合','人數'],[...options].sort((a,b)=>b[1]-a[1])))
    else c.append(el('p','目前還沒有完整作答。'))
    c.append(el('p','課堂追問　如果他吃過午餐，上台時一樣緊張，你還會選相同的激素嗎？'))
  }else if(view==='private'){
    const c=card('依座號檢視')
    c.append(el('p','僅供授課教師與管理者查看，請先停止分享螢幕。'))
    c.append(table(['座號','狀態','曲線','轉換方向','激素','詳細','綁定'],active.seats.map(n=>{
      const found=work.find(x=>x.n===n), w=found?.work,a=answers(w)
      return [n,w?'已儲存':found?'未存檔':'尚未綁定',w?a.q:null,w?a.dir:null,w?a.hormones:null,w?detail(n,w):null,found?button('解除',()=>unlock(n)):null]
    })))
  }else if(view==='questions'){
    const questions=saved.map(x=>word(x.work.curiosity_question).trim()).filter(Boolean)
    const c=card('學生提問　'+questions.length+' 則')
    c.append(el('p','自由文字可能包含個人資訊。請先私下預覽，確認後再投影。'))
    for(const text of questions)c.append(el('p',text),button('整理後投影',()=>project(text)))
  }else if(view==='feedback'){
    for(const [title,select] of [['想法修正',w=>w.reflection_shifts],['卡住的區塊',w=>w.ux_feedback?.stuck_sections]]){
      const counts=new Map()
      for(const {work:w} of saved)for(const v of new Set(arr(select(w))))counts.set(v,(counts.get(v)||0)+1)
      card(title+'（複選）').append(table(['回饋','人數'],[...counts]))
    }
    const c=card('學生建議')
    for(const {work:w} of saved)if(word(w.ux_feedback?.suggestion))c.append(el('p',w.ux_feedback.suggestion))
  }else graph(card('預測曲線'),saved)
}
