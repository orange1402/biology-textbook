(()=>{

'use strict'
const $=s=>document.getElementById(s)
const paths={
  arrow:'M4 12H20M14 6L20 12L14 18',
  pin:'M20 10C20 16 12 22 12 22S4 16 4 10A8 8 0 1 1 20 10ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10',
  undo:'M3 11A9 9 0 1 1 6 19M3 4V11H10',
  help:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M9 9A3 3 0 1 1 13 12Q12 12.6 12 14M12 17V17.2',
  book:'M12 6C9 4 6 4 2 5V20Q7 18 12 20Q17 18 22 20V5Q17 3 12 6V20',
  moon:'M21 14A9.3 9.3 0 0 1 10 3A9.3 9.3 0 1 0 21 14ZM18 2V8M15 5H21',
  temp:'M9 14V5A3 3 0 0 1 15 5V14A5 5 0 1 1 9 14M12 10V18M11 18H13',
  cold:'M12 2V22M3.3 7L20.7 17M3.3 17L20.7 7M9 4L12 7L15 4M9 20L12 17L15 20M3 10L7 9L6 5M21 10L17 9L18 5M3 14L7 15L6 19M21 14L17 15L18 19',
  fire:'M13 2C13 7 7 8 9 13Q6 12 6 9C-2 25 25 27 19 11Q17 6 13 2ZM12 14Q6 20 12 22Q18 21 12 14Z',
  warn:'M10 4Q12 1 14 4L22 18Q23 21 20 21H4Q1 21 2 18ZM12 9V13M12 17V17.1',
 cross:'M5 5L19 19M5 19L19 5',check:'M4 12L10 18L20 6',
  cloud:'M6 19A5 5 0 0 1 6 9A7 7 0 0 1 19 9A5 5 0 0 1 18 19Z',
  lock:'M6 10H18Q20 10 20 12V19Q20 21 18 21H6Q4 21 4 19V12Q4 10 6 10M7 10V7A5 5 0 0 1 17 7V10',
  leaf:'M3 21L15 9M6 18C-1 4 14 6 21 3Q20 24 6 18Z'
}
const icon=k=>`<svg class="i ${k}" viewBox="0 0 24 24" aria-hidden="true">${paths[k]?`<path d="${paths[k]}" fill="none" stroke="currentColor" stroke-width="${k==='pause'?4:2}" stroke-linecap="round" stroke-linejoin="round"/>`:`<use href="#${k}" width="24" height="24"/>`}</svg>`
const face=i=>`<span class="portrait ${i?'l':'g'}" aria-hidden="true"></span>`
for(const [id,k] of Object.entries({reset:'undo',journal:'book',help:'help',close:'cross'})) $(id).insertAdjacentHTML('afterbegin',icon(k))


// 各陣列依序列出六個時段的局部氣溫、日照造成的等效增溫，均為教學模型。
const nodes={
 H:{name:'洞口',x:14,y:56,links:'AC',air:[21,23,25,26,25,23],sun:[0,0,0,0,0,0]},
 A:{name:'向陽岩',x:33,y:32.5,links:'HCB',air:[18,26,33,36,31,19],sun:[14,10,8,10,5,3]},
 B:{name:'沙丘',x:66,y:32.5,links:'ADF',air:[18,26,33,36,31,19],sun:[14,10,8,10,5,3]},
 C:{name:'灌叢',x:32,y:79.5,links:'HAD',air:[18,24,29,31,28,18],sun:[0,0,0,0,0,0]},
 D:{name:'石縫',x:65,y:79.5,links:'CBF',air:[19,25,30,31,29,19],sun:[0,0,0,0,0,0]},
 F:{name:'枯木',x:85,y:56,links:'BD',air:[18,25,33,31,29,19],sun:[9,10,8,0,0,0]}
}
const places=Object.keys(nodes),species=['沙鼠','蜥蜴'],foodIcons=['seed','bug']
const meals=[
 [{B:4},{C:3},{B:5,D:3},{A:5,F:4},{B:4,C:3},{}],
 [{},{F:4},{A:3,C:2},{B:4,D:3},{B:2},{}]
]
// 第二天 08:00～10:00，灌叢多一份昆蟲。預報、地圖與行動結算共用同一份資料。
function mealsAt(d,t){
 const insects=meals[1][t]
 return [meals[0][t],d===1&&t===1?{...insects,C:1}:insects]
}
const stages=['清晨','上午','近午','正午','午後','傍晚','入夜']
const time=t=>String(6+2*t).padStart(2,'0')+':00'
const reach=(i,temp)=>i===1&&(temp<27||temp>38)?1:2

const days=[
 {name:'晴朗',symbol:'sun',delta:[0,0,0,0,0,0],light:[1,1,1,1,1,1],home:[21,23,25,26,25,23],night:21,loss:[2,1],
 next:'寒流來襲，上午多雲',summary:['清晨晴朗','上午晴朗','三處出現烈日','枯木轉陰，沙丘仍熱','午後轉涼','日落前降溫']},
 {name:'寒流',symbol:'cold',delta:[-5,-8,-14,-15,-12,-5],light:[.2,.25,1,1,.5,.4],home:[20,21,21,22,21,20],night:17,loss:[5,1],
 next:'熱浪來襲，高溫持續較久',summary:['清晨多雲','雲層尚未散去','雲層散去','中午短暫放晴','雲量增加','傍晚寒冷']},
 {name:'熱浪',symbol:'fire',delta:[6,8,6,3,4,5],light:[1,1,.9,.8,1,1],home:[22,24,27,28,27,25],night:21,loss:[2,1],
 next:'兩隻動物都撐到隔天清晨就過關',summary:['清晨升溫','烈日提早出現','三處仍有烈日','枯木轉陰，沙丘仍熱','兩處仍有烈日','日落前轉涼']}
]
const titleDay=d=>`第 ${d+1} 天`
const rule=d=>`沙鼠 ${days[d].loss[0]+1} 點、蜥蜴 ${days[d].loss[1]+1} 點`
function climate(p,t,d){
 const site=nodes[p],weather=days[d]
 const air=p==='H'?weather.home[t]:site.air[t]+weather.delta[t]
 const sun=Math.round(site.sun[t]*weather.light[t])
 const hot=air>=33&&sun>0
 const light=hot?'烈日':!sun?'陰影':weather.light[t]<=.5?'多雲':'日照'
 return {air,sun,hot,light}
}

function trail(from,to){
 const q=[[from]],seen=new Set([from])
 while(q.length){
  const r=q.shift(),end=r[r.length-1]
  if(end===to)return r
  for(const k of nodes[end].links) if(!seen.has(k)){q.push([...r,k]);seen.add(k)}
 }
}
const start=()=>[
 {p:'H',temp:37,e:8,hot:false},
 {p:'H',temp:19,e:6,hot:false}
]
// 選路時僅計算可見條件。活動力由出發前的體溫決定。
function preview(a,i,p,t,d){
 const {air,sun,light,hot}=climate(p,t,d)
 const dist=trail(a.p,p).length-1
 const far=dist>reach(i,a.temp)
 const shade=i===1&&a.temp>41&&sun>0
 const move=i===0?dist:Number(dist===2)
 const cold=Number(i===0&&air<20)
 return {air,sun,light,hot,dist,far,shade,move,cold,cost:1+move+cold,gain:mealsAt(d,t)[i][p]||0}
}
function step(a,i,p,t,d){
 const opt=preview(a,i,p,t,d)
 if(opt.far||opt.shade)throw Error('這回合無法到達該地點')
 const {air,sun,hot,cost,gain}=opt
 // 以一個時段內逐漸接近的溫度近似熱交換。沙鼠以消耗能量維持體溫。
 const target=i?air+sun:hot?38.6:37
 const raw=(a.temp+3*target)/4
 const temp=i?Math.round(raw):Math.round(raw*10)/10
 const e=Math.max(0,a.e+gain-cost)
 const fail=hot&&a.hot?'heat':e===0?'empty':t===5&&p!=='H'?'late':''
 return {p,temp,e,hot,gain,cost,fail,air,light:opt.light,dist:opt.dist,cold:opt.cold,move:opt.move}
}

function settle(pair,t,d){
 const issues=pair.map(a=>a.fail)
 const night=t===6&&!issues.some(Boolean)
 if(night)pair.forEach((a,i)=>{if(a.e<=days[d].loss[i])issues[i]='night'})
 return {night,issues,over:night||issues.some(Boolean),won:night&&!issues.some(Boolean)}
}
// 同一個換日函數同時供隔晨起點、結算和圖表使用，避免重複扣款。
function dawn(pair,d){
 const {night:air,loss}=days[d]
 return pair.map((a,i)=>{
  const e=Math.max(0,a.e-loss[i])
  return {p:'H',temp:e>0?(i?air:37):null,e,hot:false,gain:0,cost:loss[i],night:true,air,light:'洞內'}
 })
}
let history=[start()],day=0,turn=0,who=0,choice=[null,null]
let runs=[history],oldRun=null,answers=[[],[],[]]
const current=()=>history[turn]
const status=()=>settle(current(),turn,day)
// 沒有另選地點就留在原地。過熱的蜥蜴仍須遵守陰影限制。
const destination=i=>choice[i]??current()[i].p
const needsShade=()=>!status().over&&preview(current()[1],1,destination(1),turn,day).shade
const now=()=>day*6+turn
function freshPicks(){choice=[null,null];who=0}
function keep(){
 if(!now())return
 const failed=status().issues.some(Boolean)
 if(failed||!oldRun?.failed)oldRun={runs:runs.map(h=>h.slice()),failed}
}
function reset(){
 $('dailyCharts').open=false
 keep();day=0;turn=0;history=[start()];runs=[history];answers=[[],[],[]]
 freshPicks();close();draw()
}
function advance(){
 if(day>=2||!status().won)return
 const tomorrow=dawn(current(),day)
 day++;turn=0;history=[tomorrow];runs.push(history)
 freshPicks();close();draw()
 $('announce').textContent=`${titleDay(day)}清晨，沙鼠剩 ${tomorrow[0].e} 點，蜥蜴剩 ${tomorrow[1].e} 點。`
}
function rewind(index){
 if(!Number.isInteger(index)||index<0||index>=now())return
 keep()
 day=Math.floor(index/6);turn=index%6
 history=runs[day].slice(0,turn+1);runs=[...runs.slice(0,day),history]
 freshPicks();close();draw()
 message(`已回到${titleDay(day)} ${time(turn)}，可重新選路。`)
}

function activate(i){
 if(status().over)return
 who=i;draw()
}
function message(str,warning=false){
 $('cue').className='cue'+(warning?' danger':'')
 $('cue').innerHTML=icon(warning?'warn':'paw')+`<span>${str}</span>`
}
function pick(p){
 if(status().over)return
 const a=current()[who],opt=preview(a,who,p,turn,day),d=opt.dist,n=reach(who,a.temp)
 if(opt.shade){message('蜥蜴超過 41°C，這回合只能去陰影處。',true);return}
 if(d>n){message(`${species[who]}還差 ${d-n} 段才能到${nodes[p].name}。`,true);return}
 choice[who]=p
 if(!choice[1-who])who=1-who
 draw()
}
function go(){
 if(status().over){result();return}
 if(needsShade()){activate(1);return}
 const pair=current().map((a,i)=>step(a,i,destination(i),turn,day))
 history.push(pair);turn++;freshPicks()
 draw()
 $('announce').textContent=pair.map((a,i)=>`${species[i]}到${nodes[a.p].name}，體溫${a.temp}度，取得${a.gain}點、消耗${a.cost}點，剩下${a.e}點。`).join('')
 if(status().over)result()
}
const curves={
 HA:[18,38],HC:[16,77],AB:[49,30],AC:[37,54],BD:[60,52],BF:[81,34],CD:[49,84],DF:[82,77]
}
function lines(){
 const pt=k=>`${10*nodes[k].x} ${6.6*nodes[k].y}`
 const strokes=Object.entries(curves).map(([k,control])=>{
  const d=`M${pt(k[0])} Q${control[0]*10} ${control[1]*6.6} ${pt(k[1])}`
  const stroke=(color,w,dash='',off=0)=>`<path class="rail" d="${d}" stroke="${color}" stroke-width="${w}" stroke-dasharray="${dash||'none'}" stroke-dashoffset="${off}"/>`
  const plans=choice.map((p,i)=>{
   if(!p)return false
   const r=trail(current()[i].p,p).join('')
   return r.includes(k)||r.includes(k[1]+k[0])
  })
  if(plans.every(Boolean))return stroke('#fff3c8',12)+stroke('#bc571c',7)+stroke('#1b7659',7,'8 18')
  if(plans.some(Boolean))return stroke('#fff3c8',12)+stroke(plans[0]?'#bc571c':'#1b7659',7)
  return stroke('#ffe1a6c4',7,'4 12')+stroke('#995525da',4.8,'4 12')
 })
 $('tracks').innerHTML=strokes.join('')
}
for(const p of places){
 const obj=nodes[p],btn=document.createElement('button')
 btn.id='spot'+p;btn.style.left=obj.x+'%';btn.style.top=obj.y+'%'
 btn.onclick=()=>pick(p);$('places').append(btn)
}


function drawMap(){
 const {over,night}=status()
 const cloud=day===1&&(turn<2||turn===4||turn===5)
 $('map').dataset.stage=turn;$('map').dataset.weather=day;$('map').dataset.who=who;$('map').classList.toggle('cloud',cloud)
 $('clock').innerHTML=icon(turn===6?'moon':cloud?'cloud':'sun')+`<b>${time(turn)}${turn<6?' – '+time(turn+1):''}</b> ${cloud?'多雲':stages[turn]}`
 $('turn').innerHTML=over?(night?'夜間結算':'行動結束'):`第 ${turn+1} / 6 回合`
 lines()
 const food=over?null:mealsAt(day,turn)
 for(const p of places){
  const el=$('spot'+p),obj=nodes[p]
  const opt=over?null:preview(current()[who],who,p,turn,day)
  const locked=opt&&(opt.far||opt.shade)
  const selected=choice.includes(p)
  const mark=over?'':locked?'lock':selected?'check':'paw'
  const cls=selected?' picked '+(choice.every(k=>k===p)?'together':choice[0]===p?'gpick':'lpick'):locked?' far':''
  const visitors=current().map((s,i)=>s.p===p?`<span class="token ${i?'l':'g'}">${face(i)}</span>`:'').join('')
  const info=[obj.name],finds=[]
  let env='',fee=''
  if(opt){
   const {air,hot,light,dist,cost}=opt
   info.push(`${light}，氣溫 ${air} 度`,dist?`距離 ${dist} 段`:'原地停留',locked?(opt.shade?'需要陰影':'超出範圍'):`${species[who]}消耗 ${cost} 點`)
   env=`<span class="env ${hot?'blaze':opt.sun===0?'cool':''}">${light} ${air}°C</span>`
   if(!locked)fee=`<span class="fee">${icon('bolt')}−${cost}</span>`
   food.forEach((list,i)=>{
    if(list[p]){
     finds.push(`<span class="food ${foodIcons[i]}">${icon(foodIcons[i])}+${list[p]}</span>`)
     info.push((i?'昆蟲':'種子')+list[p]+'點')
    }
   })
  }
  el.className='stop'+cls;el.disabled=over
  el.setAttribute('aria-label',info.join('，'))
  el.setAttribute('aria-pressed',choice[who]===p)
  el.innerHTML=`<span class="items">${visitors}${finds.join('')}</span><span class="label">
  <span class="placeName">${mark?icon(mark):''}${obj.name}${fee}</span>${env}</span>`
 }
 const next=turn+1
 const upcoming=next<6?mealsAt(day,next).map((m,i)=>{
  const items=Object.entries(m)
  return items.length?`<span>${icon(foodIcons[i])}${items.map(([p,v])=>nodes[p].name+' +'+v).join('、')}</span>`:''
 }).join(''):''

 const weather=days[day]
 const hint=next<=5?weather.summary[next]:`洞內 ${weather.night}°C，沙鼠 −${weather.loss[0]}、蜥蜴 −1 點`
 $('next').innerHTML=over?`<b>${titleDay(day)}的行動已結束</b>`:`<span><b>${next===6?'入夜':'下回合'} ${time(next)}</b></span><span>${hint}</span>`
 $('night').innerHTML=over?'查看行動紀錄可比較路線':upcoming||`<span>${icon('moon')}回洞至少要有</span><span>${rule(day)}</span>`
 $('mission').innerHTML=`18:00 回洞時至少要有<br><b>${rule(day)}</b>`
 $('dayTitle').innerHTML=`${icon(weather.symbol)}<b>${titleDay(day)}　${weather.name}</b>`
 $('tomorrow').innerHTML=`<strong>${day===2?'最後一晚':'明日預報'}</strong><span>${weather.next}</span>`
 $('forecast').innerHTML=over?`${icon('book')}查看結果`:`${icon('temp')}${turn===5?'夜間預報':'下回合預報'} ${icon('arrow')}`
}
function forecast(){
 if(status().over){result();return}
 const w=days[day],t=turn+1
 if(t===6){
  openPage('今夜的洞內環境',`<p>洞內氣溫 ${w.night}°C。從 18 時到隔天 6 時，沙鼠需要 ${w.loss[0]} 點，蜥蜴需要 1 點。</p><p>隔天清晨，兩隻都要至少剩 1 點。</p><div class="bar">${cmd('close','回到地圖',true)}</div>`)
  return
 }
 const [seeds,insects]=mealsAt(day,t)
 openPage(`${titleDay(day)}　${time(t)}～${time(t+1)}`,`<p>${w.summary[t]}。地圖上的食物只在當回合有效。</p>
 <table><caption>表 1　下一回合的天氣與食物能量（教學模擬）</caption>
 <thead><tr><th>地點</th><th>氣溫（°C）</th><th>日照</th><th>種子（點）</th><th>昆蟲（點）</th></tr></thead>
 <tbody>${places.map(p=>{const c=climate(p,t,day);return `<tr><td>${nodes[p].name}</td><td>${c.air}</td><td class="${c.hot?'error':''}">${c.light}</td><td>${seeds[p]||0}</td><td>${insects[p]||0}</td></tr>`}).join('')}</tbody></table>
 <p class="fine">地點的氣溫與動物的體溫不同。沙鼠吃種子，蜥蜴吃昆蟲。</p><div class="bar">${cmd('close','回到地圖',true)}</div>`)
}
function drawAnimal(i){
 const a=current()[i],el=$(i?'l':'g'),over=status().over
 const p=destination(i),active=!over&&who===i,n=reach(i,a.temp)
 const o=over?null:preview(a,i,p,turn,day)
 const cold=i&&a.temp<27,hot=a.hot||i&&a.temp>38
 const mood=hot?'hot':cold?'cold':''
 const desc=i&&a.temp>41?'危險':hot?'過熱警示':cold?(a.temp<20?'寒冷':'偏冷'):'穩定'
 const tage=over?'行動結束':active?'選擇中':p!==a.p?'已選地點':'點我選路'
 const target=over?'已結算':o.shade?'需選陰影處':p===a.p?'留在原地':nodes[p].name
 const stat=over?'':o.shade?'體溫過高':`食物 +${o.gain}　消耗 ${o.cost}`
 el.disabled=over;el.setAttribute('aria-pressed',active)
 el.innerHTML=`<span class="row"><span class="face-badge">${face(i)}</span>
 <span class="who"><span class="name"><strong>${species[i]}</strong>${icon(foodIcons[i])}<span class="tag">${tage}</span></span>
 <span class="stat">${icon('bolt')}能量 <b>${a.e}</b><span class="gap"></span>${icon('paw')}可走 <b>${n}</b> 段</span>
 </span></span>
 <span class="gauge ${mood}"><span class="meter-title">${icon('temp')}體溫 <strong>${a.temp}°C</strong><em>${icon(hot?'warn':cold?'cold':'check')}${desc}</em></span>
 <span class="scale" role="meter" aria-label="${species[i]}體溫" aria-valuemin="10" aria-valuemax="50" aria-valuenow="${a.temp}" aria-valuetext="${a.temp}°C，${desc}"><span class="needle" style="--value:${(a.temp-10)/40*100}%"></span></span>
 <span class="ticks" aria-hidden="true">${[10,20,30,40,50].map(v=>`<span>${v}</span>`).join('')}</span></span>
 <span class="route ${o&&o.hot?'alert':''}"><span class="dir">${icon('pin')}${nodes[a.p].name}${p===a.p?'・':icon('arrow')}<span class="destination">${target}</span></span>
 <span class="charge">${stat}</span></span>`
}
function guide(){
 const pair=current()
 if(status().over){message(status().won?'兩隻都平安過夜了！':'可以回到先前的時段改路。',!status().won);return}
 if(needsShade()){message('蜥蜴體溫超過 41°C，請幫牠選一處陰影。',true);return}
 if(choice.every(Boolean)){message('確認兩隻動物的安排，或點動物改選地點。');return}
 const s=`<b>${species[who]}</b>`
 if(who===1&&pair[1].temp>41){message('蜥蜴超過 41°C，只能走一段到陰影處。',true);return}
 if(who===1&&pair[1].temp>38){message('蜥蜴過熱，這回合只能走一段。',true);return}
 if(!turn&&day&&!choice.some(Boolean)){message('清晨的能量是昨晚扣除消耗後的餘額。');return}
 if(!turn&&!choice.some(Boolean)&&!who){message('點腳印選地點，沒選的動物會留在原地。');return}
 if(!turn&&who===1){message('可幫蜥蜴選地點，或直接確認讓牠留在原地。');return}
 if(turn===5){message(`日落前，帶${s}回洞口。`);return}
 if(turn===4){message(`替${s}留夠回洞和過夜的能量。`);return}
 if(places.some(p=>climate(p,turn,day).hot)){message(`為${s}選路，連續兩回合曝曬會過熱。`);return}
 message(`為${s}選路，地圖標示氣溫與行動消耗。`)
}
function drawAction(over){
 const button=$('go'),blocked=needsShade()
 button.setAttribute('aria-disabled',blocked)
 if(over){button.innerHTML='查看結果'+icon('arrow');return}
 const plans=current().map((a,i)=>{
  const p=destination(i)
  const move=i===1&&blocked?'需選陰影處':p===a.p?'留在原地':'移往'+nodes[p].name
  return `<span>${face(i)}${species[i]}${move}</span>`
 })
 button.innerHTML=`<span class="plans">${plans.join('')}</span><strong>${blocked?'請先幫蜥蜴選陰影處':'確認行動 '+icon('arrow')+' '+time(turn+1)}</strong>`
}
function draw(){
 const {over}=status()
 drawMap();drawAnimal(0);drawAnimal(1);guide()
 drawAction(over)
 $('series').style.setProperty('--done',turn/6*92+'%')
 $('series').innerHTML=Array.from({length:7},(_,t)=>`<button class="time ${turn===t?'active':turn>t?'past':''}" ${turn<=t?'disabled':''} data-undo="${day*6+t}" ${turn===t?'aria-current="step"':''} aria-label="${turn>t?'回到':''}${time(t)}">${t<turn?icon('undo'):t===6?icon('moon'):''}${time(t)}</button>`).join('')
 $('tip').textContent=now()?'回到先前時段':'起點 06:00'
 $('tip').disabled=!now()
 updateToday()
}

function inside(e,el){
 const box=el.getBoundingClientRect()
 return e.clientX>=box.left&&e.clientX<=box.right&&e.clientY>=box.top&&e.clientY<=box.bottom
}
let chartObserver,todayObserver,lastReading
$('dialog').addEventListener('close',()=>{chartObserver?.disconnect()})
function openPage(title,body,report=false){
 chartObserver?.disconnect()
 $('dialog').classList.toggle('report',!!report)
 $('dialog').classList.toggle('obs-summary',report==='summary')
 $('dialogtitle').textContent=title
 $('content').innerHTML=body
 if(!$('dialog').open)$('dialog').showModal()
 $('content').scrollTop=0
 $('close').focus({preventScroll:true})
}
function close(){$('dialog').close()}
const cmd=(page,label,primary=false)=>`<button class="${primary?'action':'soft'}" data-page="${page}">${label}</button>`
const back=(t,txt)=>`<button class="soft" data-undo="${t}">${icon('undo')}${txt}</button>`

function helpPage(){
 openPage('怎麼度過三天？',`
 <p class="box">06:00 從洞口出發，18:00 兩隻都要回洞。每天六回合，三晚結束後兩隻都要還有能量。</p>
 <p>每晚只扣一次能量。今晚沙鼠要用 ${days[day].loss[0]} 點，蜥蜴要用 1 點。清晨兩隻各自保留剩餘能量，不能囤食物。你能看下一回合各地的詳細天氣和明天的概況。</p>
 <h3>這回合誰要移動？</h3>
 <p>兩隻動物預設留在原地。點動物，再點地圖上的腳印選目的地。要取消移動，先點該動物，再點牠目前的位置。每條虛線算一段，途中不取食。</p>
 <p>確認鍵上會列出兩隻動物的安排。按「確認行動」後，時間前進兩小時。留在原地仍會消耗能量、吃到當地的食物，體溫也可能改變。</p>
 <p>${icon('bolt')} 旁的負數是目前選中角色這回合的總消耗。食物旁的正數是停留在那裡可取得的能量。地圖標的是<b>當地氣溫</b>，動物體溫在儀表板上。</p>
 <table><caption>表 1　兩隻動物每回合消耗的能量（點，教學模擬）</caption><thead><tr><th>動物與食物</th><th>原地</th><th>走一段</th><th>走兩段</th></tr></thead>
 <tbody><tr><td>沙鼠 ${icon('seed')} 種子</td><td>1</td><td>2</td><td>3</td></tr><tr><td>蜥蜴 ${icon('bug')} 昆蟲</td><td>1</td><td>1</td><td>2</td></tr></tbody></table>
 <p class="fine">沙鼠停留處的氣溫低於 20°C 時，為了維持體溫再用 1 點，地圖已計入。</p>
 <p>展開時間軸下的「今日圖表」，可比較每隻動物的體溫和當地氣溫。點圖上的時刻，可一起查看剩餘能量。</p>
 <h3>下一回合走得動嗎？</h3>
 <p>沙鼠每回合最多走兩段。蜥蜴的體溫會受前一回合體溫、當地氣溫與日照影響。</p>
 <table><caption>表 2　蜥蜴出發時的體溫與可走距離（教學模擬）</caption><thead><tr><th>體溫（°C）</th><th>狀態</th><th>最多可走</th></tr></thead>
 <tbody><tr><td>低於 20</td><td>寒冷</td><td>一段</td></tr><tr><td>20～26</td><td>偏冷</td><td>一段</td></tr><tr><td>27～38</td><td>活動良好</td><td>兩段</td></tr><tr><td>39～41</td><td>過熱</td><td>一段</td></tr><tr><td>超過 41</td><td>危險</td><td>一段，限陰影處</td></tr></tbody></table>
 <p>任一隻連續兩回合在烈日下、剩餘能量降到 0 或錯過回洞時間，這次嘗試就會結束。點時間軸可回到先前的時段改路。</p>
 <p class="fine">本遊戲簡化了兩小時內的活動和熱交換。數值與警示線只適用於這兩隻模擬角色。</p>
 <div class="bar">${cmd('close','回到地圖',true)}</div>`)
}


function newDay(){
 openPage('重新挑戰三天？',`<p>重新挑戰會回到第一天的清晨。想試另一條路，也可以只重走先前的時段。</p>
 <div class="bar">${cmd('close','繼續這一局')}${cmd('reset','從第一天開始',true)}</div>`)
}
function entries(list,scope=-1){
 const rows=[]
 list.forEach((h,d)=>{
  if(scope!==-1&&scope!==d)return
  h.forEach((pair,t)=>{
   if(!t&&d&&scope===-1)return
   rows.push({h:d*24+t*2,d,t,label:`${titleDay(d)} ${time(t)}`,pair})
  })
  if(settle(h.at(-1),h.length-1,d).night){
   rows.push({h:24*(d+1),d,t:7,label:`${titleDay(d+1)} 06:00`,pair:dawn(h.at(-1),d)})
  }
 })
 return rows
}
function balanceTable(list,number=2){
 const blocks=list.map((h,d)=>{
  const end=h.at(-1)
  const night=settle(end,h.length-1,d).night
  const after=night?dawn(end,d):null
  return end.map((a,i)=>{
   const sum=key=>h.slice(1).reduce((s,p)=>s+p[i][key],0)
   const cells=[h[0][i].e,sum('gain'),sum('cost'),night?days[d].loss[i]:'—',night?after[i].e:'—']
   return `<tr class="balance${i}"><td>${i?species[i]:`第 ${d+1} 天<br>${species[i]}`}</td>${cells.map(n=>`<td>${n}</td>`).join('')}</tr>`
  }).join('')
 }).join('')
 return `<table class="balances"><caption>表 ${number}　兩隻動物每日能量收支（點，教學模擬）</caption>
 <thead><tr><th>日期<br>動物</th><th>清晨<br>起始</th><th>食物<br>取得</th><th>白天<br>消耗</th><th>夜間<br>需用</th><th>隔晨<br>剩餘</th></tr></thead><tbody>${blocks}</tbody></table>
 <p class="fine">白天只計算走過的時段。「—」表示尚未過夜。隔晨剩餘＝清晨起始＋食物取得－白天消耗－夜間需用。能量耗盡時顯示 0。</p>`
}
function logTable(list,old=false){
 const rows=list.map((h,d)=>h.map((pair,t)=>{
  const can=!old&&t<6&&d*6+t<now()
  const label=can?`<button class="rew" data-undo="${d*6+t}">${time(t)}</button>`:time(t)
  return `<tr><td>${t===0?`<b>${titleDay(d)}</b><br>`:''}${label}</td>${pair.map(a=>`<td>${nodes[a.p].name}<br>${a.temp}</td><td>${t?`${a.gain} − ${a.cost}<br>`:''}<b>餘 ${a.e}</b></td>`).join('')}</tr>`
 }).join('')).join('')
 return `<table><caption>表 ${old?4:3}　${old?'先前':'本次'}的每日路線（教學模擬）</caption>
 <thead><tr><th>時間</th><th>沙鼠位置<br>體溫（°C）</th><th>能量<br>（點）</th><th>蜥蜴位置<br>體溫（°C）</th><th>能量<br>（點）</th></tr></thead><tbody>${rows}</tbody></table>`
}
function chooseTurn(){
 openPage('選擇要重走的時段',`<p>兩隻動物都會回到你選的時間。後面的行動重新安排。</p>
 ${runs.map((h,d)=>`<h3>${titleDay(d)} · ${days[d].name}</h3><div class="rewindGrid">${h.slice(0,6).map((_,t)=>`<button class="soft" data-undo="${d*6+t}" ${d*6+t>=now()?'disabled':''}>${time(t)}</button>`).join('')}</div>`).join('')}
 <div class="bar">${cmd('close','回到地圖')}</div>`)
}
function result(){
 const {won,night,issues}=status(),done=won&&day===2
 const causes={
  heat:'連續兩回合在烈日下。回看地圖，哪一處當時有陰影？',
  empty:'能量耗盡。回看哪一段路的消耗比取得的食物能量還多。',
  late:'日落時還在洞外。再看上一回合的體溫和回洞的距離。',
  night:'過夜能量不足。可以回到白天改路，也可以重走前一天。'
 }
 const after=night?dawn(current(),day):null
 const info=current().map((a,i)=>{
  const why=issues[i],cost=days[day].loss[i]
  const numbers=night?`入夜 ${a.e} 點，夜裡需用 ${cost} 點，隔晨剩 <b>${after[i].e} 點</b>。`:`${nodes[a.p].name} · 體溫 ${a.temp}°C · 剩 ${a.e} 點`
  return `<div class="box"><div class="row">${face(i)}<div><b>${species[i]}</b><p class="${why?'error':'ok'}">${numbers}</p></div></div>${why?`<p class="error">${causes[why]}</p>`:''}</div>`
 }).join('')
 const title=done?'兩隻動物都度過了三天！':won?`${titleDay(day)} · 平安過夜`:night?'夜間能量不足':issues.includes('heat')?'連續曝曬，過熱了':issues.includes('late')?'錯過回洞時間':'能量耗盡'
 const advisory=won&&!done&&(after[0].e<[4,1][day]||after[1].e<2)
 const note=advisory?`<p class="error">依照這局的食物與天氣，${after[0].e<[4,1][day]?'沙鼠':'蜥蜴'}的能量不足以撐過明天。可回到先前的時段改路。</p>`:''
 const summary=done||!won
 openPage(title,`<div class="${summary?'obs-end':''}">${info}</div>
 ${summary?`<section id="outcome" class="observations obs-total" aria-label="本次遊戲的體溫、當地氣溫和剩餘能量">${chartSet(-1,'outcome')}</section>`:''}
 ${won&&!done?`<h3>明日預報</h3><p>${days[day].next}。兩隻動物將帶著隔晨剩餘的能量出發。</p>${note}`:''}
 <div class="${summary?'obs-tools':'bar'}">${cmd('journal','行動紀錄')}${won&&!done?cmd('advance',`進入${titleDay(day+1)}`,true):done?cmd('learn','比較體溫與能量',true):cmd('chooseTurn','回到先前時段',true)}
 ${summary?'':'</div><div class="bar">'}${won?cmd('chooseTurn','重走先前時段'):back(Math.max(0,now()-1),'重走上一回合')}${cmd('newDay','重新挑戰三天')}</div>
 ${done?`<h3>哪一天沙鼠消耗的能量最多？</h3>${balanceTable(runs,1)}<p>比較三天的氣溫和移動距離。蜥蜴哪一回合因體溫改變，下一步走不遠？</p>`:''}`,summary?'summary':false)
 if(summary)chartObserver=plotCharts($('outcome'),entries(runs),-1,'outcome')
}

function journal(scope=-1){
 const rows=entries(runs,scope)
 openPage('行動紀錄',`
 <div class="tabs">${[-1,...runs.map((_,d)=>d)].map(d=>`<button data-view="${d}" aria-pressed="${scope===d}">${d===-1?'三天總覽':titleDay(d)}</button>`).join('')}</div>
 <div id="plots" class="observations">${chartSet(scope,'journal')}</div>
 <div class="scrub"><button id="prevSample" aria-label="前一筆">‹</button><b id="when"></b><button id="nextSample" aria-label="下一筆">›</button><small>點圖對照同一時刻</small></div>
 <div id="sample" aria-live="polite"></div>
 ${status().issues.includes('night')?'<p class="fine">夜間能量不足的動物沒有隔晨體溫紀錄。</p>':''}
 ${balanceTable(runs)}
 <details><summary>每回合收支與改路${oldRun?'・比較先前的路線':''}</summary>
 ${logTable(runs)}
 <p class="fine">每個能量欄上排是該回合取得 − 消耗，下排是剩餘點數。點本次先前的時間可回去改路。</p>
 ${oldRun?logTable(oldRun.runs,true):''}
 </details>
 <div class="bar">${status().over?cmd('result','回看結果'):''}${cmd('close','回到地圖',true)}</div>`,true)

 chartObserver=plotCharts($('plots'),rows,scope,'journal')
}

function chartSet(scope,view){
 const journal=view==='journal',total=view==='outcome',all=scope===-1
 const night=total?(day>0||status().night):journal
 const plot=(n,name,extra='')=>`<div class="obs-plot">
  <div class="obs-plothead">
   <b>${n<3?face(n-1):icon('bolt')}圖 ${n}　${name}</b>${extra}
   <span class="reading"></span>
  </div>
  <svg ${journal?`id="${['temps','lizardTemps','energy'][n-1]}"`:''} class="obs-graph" tabindex="0" role="slider" aria-label="${name}，左右鍵選時間" aria-valuemin="0"></svg>
 </div>`
 const heading=total?`<strong>${status().won?'三天的變化':'本次變化'}</strong>`:view==='today'?`<strong>${titleDay(day)}・${days[day].name}</strong>`:''
 const keys=species.map((name,i)=>`<span class="obs-item"><svg aria-hidden="true" viewBox="0 0 32 14" fill="currentColor"><path d="M1 7H31" stroke="currentColor" stroke-width="2.5" ${i?'stroke-dasharray="5 4"':''}/>${i?'<rect x="12" y="3" width="8" height="8"/>':'<circle cx="16" cy="7" r="4"/>'}</svg>${name}</span>`).join('')
 return `<div class="obs-title">${heading}<div class="obs-key">${keys}<span class="air-key">當地氣溫</span>${night?'<span class="obs-night">夜間</span>':''}</div>
 <span class="obs-point" aria-live="polite"></span></div>
 <div class="obs-charts">
 ${plot(1,'沙鼠體溫與當地氣溫（°C）')}
 ${plot(2,'蜥蜴體溫與當地氣溫（°C）','<small class="obs-band">27～38°C 可走兩段</small>')}
 ${plot(3,'兩隻動物的剩餘能量（點）',all?'':`<small>回洞至少需${rule(scope)}</small>`)}
 </div>
 <div class="obs-caption">教學模擬。藍灰色橫線表示該時段所在地的氣溫。${night?'夜間使用洞內氣溫，體溫只記錄入夜和隔晨。':'每回合兩小時，確認行動後才新增紀錄。'}${total&&status().issues.includes('night')?'能量耗盡的動物沒有隔晨體溫。':''}</div>`
}

function updateToday(){
 if(!$('dailyCharts').open||lastReading===current())return
 lastReading=current()
 todayObserver?.disconnect()
 const root=$('today')
 root.innerHTML=chartSet(day,'today')
 const rows=entries(runs,day).filter(row=>row.t<=6)
 todayObserver=plotCharts(root,rows,day,'today')
}
$('dailyCharts').addEventListener('toggle',()=>{
 if(!$('dailyCharts').open)return
 updateToday()
 $('dailyCharts').scrollIntoView({block:'nearest'})
})

// 共用行動紀錄的離散讀值。白天每兩小時一筆，入夜至隔晨相隔十二小時。
function plotCharts(root,rows,scope,view){
 const today=view==='today',log=view==='journal',all=scope===-1
 const span=today?12:!all?24:log?72:Math.ceil(rows.at(-1).h/12)*12
 const colors=['#aa4814','#136952']
 const charts=Array.from(root.querySelectorAll('svg[role="slider"]'))
 let xs=[],w,h,selected=rows.length-1
 function display(){
  const point=rows[selected],prev=rows[selected-1]
  const a=point.pair[0]
  const when=prev?(a.night?`第 ${point.d+1} 夜 18:00–隔晨 06:00`:`${all?titleDay(point.d)+' ':''}${time(point.t-1)}–${time(point.t)}`):point.label
  root.querySelector('.obs-point').textContent=when
  charts.forEach((svg,k)=>{
   const item=point.pair[k]
   const value=item?.temp==null?'未記錄':item.temp+'°C'
   const site=prev&&item?`${item.night?'洞內':nodes[item.p].name+'・'+item.light}　氣溫 ${item.air}°C`:''
   const body=prev&&item&&item.temp!=null?`${prev.pair[k].temp} → ${value}`:value
   const text=k===2?point.pair.map((b,i)=>`<span>${species[i]} ${b.e} 點</span>`).join(''):
    `${site?`<span>${site}</span>`:''}<span>體溫 ${body}</span>`
   const reading=svg.parentElement.querySelector('.reading')
   reading.innerHTML=text
   svg.setAttribute('aria-valuenow',selected)
   svg.setAttribute('aria-valuetext',when+'，'+Array.from(reading.children,n=>n.textContent).join('，'))
   svg.querySelector('.cursor').setAttribute('transform','translate('+xs[selected]+' 0)')
   const highlight=svg.querySelector('.period')
   highlight.setAttribute('x',xs[prev?selected-1:0])
   highlight.setAttribute('width',prev?xs[selected]-xs[selected-1]:0)
   svg.querySelectorAll('[data-sample]').forEach(r=>r.setAttribute('opacity',+r.dataset.sample===selected?'1':'0'))
  })
  if(!log)return
  $('prevSample').disabled=selected===0
  $('nextSample').disabled=selected===rows.length-1
  $('when').textContent=point.label
  $('sample').innerHTML=`<table aria-label="表 1　選取時間的體溫與能量收支"><thead><tr><th>動物</th><th>位置</th><th>體溫<br>（°C）</th><th>取得<br>（點）</th><th>消耗<br>（點）</th><th>剩餘<br>（點）</th></tr></thead>
   <tbody>${point.pair.map((a,i)=>`<tr><td>${species[i]}</td><td>${point.t===7?'洞內':nodes[a.p].name}</td><td>${a.temp??'—'}</td><td>${a.gain??'—'}</td><td>${a.cost??'—'}</td><td><b>${a.e}</b></td></tr>`).join('')}</tbody></table>
   <p class="hintline">${point.pair[0].night?`洞內 ${point.pair[0].air}°C，從 18 時休息到隔天清晨。消耗欄列出整晚所需點數。`:!prev?'兩隻動物在洞口準備出發。':point.pair.map((a,i)=>`${species[i]}走 ${a.dist} 段，${a.light} ${a.air}°C${a.cold?'，禦寒多用 1 點':''}`).join('。')+'。'}</p>`
 }
 function renderCharts(){
  const container=today?$('dailyCharts'):$('dialog')
  if(!root.isConnected||!container.open)return
  const width=Math.floor(charts[0].clientWidth)
  const compact=width<440,wide=today&&width>=700,height=charts[0].clientHeight
  if(!width||!height||(w===width&&h===height))return
  w=width;h=height
  const l=compact?26:34,r=w-(compact?17:24),top=today?16:23,bottom=h-(wide?49:today?27:41)
  const x=hour=>l+(hour-(all?0:24*scope))/span*(r-l)
  xs=rows.map(d=>x(d.h))
  charts.forEach((svg,k)=>{
   const energy=k===2,key=energy?'e':'temp',max=energy?15:50
   const y=v=>bottom-(bottom-top)*(v-(energy?0:10))/(max-(energy?0:10))
   const line=(x1,y1,x2,y2,color,dash='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" ${dash?'stroke-dasharray="'+dash+'"':''}/>`
   const num=(x,y,str,anchor='middle',fill='#574b3c')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}">${str}</text>`
   svg.setAttribute('viewBox',`0 0 ${w} ${h}`)
   svg.setAttribute('aria-valuemax',rows.length-1)
   const tempBand=`<rect x="${l}" width="${r-l}" y="${y(38)}" height="${y(27)-y(38)}" fill="#dfefd6"/>`
   const marks=energy?Array.from({length:max/5+1},(_,j)=>j*5):[10,20,30,40,50]
   const grid=marks.map(v=>line(l,y(v),r,y(v),'#ded7c8')+num(l-6,y(v)+4,v,'end')).join('')

   const guides=energy&&log&&!all?days[scope].loss.map((v,i)=>line(l,y(v+1),x(scope*24+12),y(v+1),colors[i],'2 4')).join(''):''
   const plotted=all?days.map((_,d)=>d).filter(d=>d*24<span):[scope]
   const dark=today?'':plotted.map(d=>{
    const left=x(d*24),mid=x(d*24+12),right=Math.min(r,x(d*24+24))
    const caption=titleDay(d)+(runs[d]?' · '+days[d].name:'')
    return `<rect x="${mid}" y="${top}" width="${Math.max(0,right-mid)}" height="${bottom-top}" fill="#d9e0ef" opacity=".67"/>`+num((left+right)/2,14,right-left<83?caption.replace(/ /g,''):caption,'middle','#505e6b')
   }).join('')
   const step=span===12?2:12
   const ticks=all?Array.from({length:span/step+1},(_,j)=>num(x(step*j),bottom+18,step*j)).join(''):
    [0,2,4,6,8,10,12,24].filter(t=>t<=span).map(t=>{
     const px=x(24*scope+t),label=t===24?'翌06':String(t+6).padStart(2,'0')
     return (today?line(px,top,px,bottom,'#ece5d6'):'')+num(px,bottom+18,label+(today?(compact?'時':':00'):''))
    }).join('')
   const axis=today?'':num((l+r)/2,bottom+36,all?'從第一天 06 時起經過的時間（小時）':'時間（時）')
   const initial=rows[0].pair
   const showStart=today&&rows.length===1&&(!energy||Math.abs(y(initial[0].e)-y(initial[1].e))>=15)
   // 每一筆氣溫屬於剛結束的時段。清晨起點沒有先前時段，不補上氣溫。
   const air=energy?'':rows.map((row,j)=>{
    if(!j)return ''
    const a=row.pair[k],mid=(xs[j-1]+xs[j])/2,cy=y(a.air)
    const gap=Math.min(3,(xs[j]-xs[j-1])*.14)
    const label=wide?num(mid,cy+(a.air<15?-9:16),a.air,'middle','#445f79')+
     num(mid,bottom+39,nodes[a.p].name+'・'+a.light):''
    const thickness=compact?2.4:3
    return `<g data-period="${j}"><rect class="air-line" x="${xs[j-1]+gap}" y="${cy-thickness/2}" width="${xs[j]-xs[j-1]-2*gap}" height="${thickness}" fill="#516d88" rx="1.2" stroke="transparent" stroke-width="${Math.min(16,xs[j]-xs[j-1])}"/>${label}</g>`
   }).join('')
   const lines=species.map((_,i)=>{
    if(!energy&&i!==k)return ''
    const pts=rows.map((s,j)=>({x:xs[j],v:s.pair[i][key],j})).filter(a=>a.v!==null)
    const curve=pts.map(({x,v},j)=>(j?'L':'M')+x+' '+y(v)).join('')
    return `<path d="${curve}" fill="none" stroke="${colors[i]}" stroke-width="2.6" stroke-linejoin="round" ${i?'stroke-dasharray="6 4"':''}/>`+pts.map(({x,v,j})=>{
      const cy=y(v),size=all&&compact&&span>36?2.2:3.5
      const value=showStart?num(x+15,cy+4,v+(energy?' 點':'°C'),'start',colors[i]):
       wide&&!energy?`<g class="point-label">${num(x+(j?0:9),cy-12,v,'middle',colors[i])}</g>`:''
      return value+`<circle data-sample="${j}" cx="${x}" cy="${cy}" r="6.5" stroke="${colors[i]}" stroke-width="1.5" fill="none"/>`+(i?`<rect x="${x-size}" y="${cy-size}" width="${size*2}" height="${size*2}" fill="${colors[i]}"/>`:`<circle cx="${x}" cy="${cy}" r="${size}" fill="${colors[i]}"/>`)
    }).join('')
   }).join('')
   svg.innerHTML=`<g font-size="${compact?11.5:13}" font-family="Arial,Microsoft JhengHei,sans-serif">${k===1?tempBand:''}${dark}
   <rect class="period" y="${top-3}" height="${bottom-top+6}" fill="#f8c75b" opacity=".22"/>
   ${ticks}${grid}${guides}${axis}${air}
   <g class="cursor">${line(0,top-3,0,bottom+3,'#322a20','4 3')}</g>${lines}</g>`
  })
  display()
 }
 function select(j){
  const ix=Math.min(rows.length-1,Math.max(0,j))
  if(ix!==selected){selected=ix;display()}
 }
 function jump(e){
  const box=e.currentTarget.getBoundingClientRect()
  const x=(e.clientX-box.left)*w/box.width
  const period=e.target.closest('[data-period]')?.dataset.period
  select(period?Number(period):xs.reduce((ix,v,j)=>Math.abs(v-x)<Math.abs(xs[ix]-x)?j:ix,0))
 }
 charts.forEach(svg=>{
  svg.onclick=jump
  svg.onpointermove=e=>{if(e.buttons===1&&e.pointerType==='mouse')jump(e)}
  svg.onkeydown=e=>{
   if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
    e.preventDefault();select(e.key==='Home'?0:e.key==='End'?rows.length-1:selected+(e.key==='ArrowLeft'?-1:1))
   }
  }
 })
 if(log){
  $('prevSample').onclick=()=>select(selected-1)
  $('nextSample').onclick=()=>select(selected+1)
 }
 renderCharts()
 const observer=new ResizeObserver(renderCharts)
 observer.observe(charts[0])
 return observer
}

function learn(){
 openPage('誰的體溫比較高？',`
 <p>把中午的蜥蜴從向陽岩移進洞裡，牠與沙鼠的體溫高低順序還一樣嗎？</p>
 <table><caption>表 1　中午在不同地點的體溫（教學模擬）</caption>
 <thead><tr><th>動物與位置</th><th>12 時體溫（°C）</th></tr></thead>
 <tbody><tr><td>蜥蜴 · 向陽岩</td><td>39</td></tr><tr><td>蜥蜴 · 洞裡</td><td>25</td></tr><tr><td>沙鼠 · 陰涼處</td><td>37</td></tr></tbody></table>
 <p class="fine">這是體溫 4A 的晴天對照資料，蜥蜴分別在兩處停留。遊戲內的體溫還會受先前行動影響。</p>
 <h3>如果氣溫從 30°C 降到 15°C 呢？</h3>
 <p>誰會比原來需要更多食物能量？</p>
 <div class="bar"><button class="soft" data-pred="0">沙鼠</button><button class="soft" data-pred="1">蜥蜴</button><button class="soft" data-pred="2">兩隻都會</button></div>
 <div class="responses" id="evidence" hidden>
 <table><caption>表 2　室溫降低前後的體溫與食物能量（教學模擬）</caption>
 <thead><tr><th>動物</th><th>室溫<br>（°C）</th><th>體溫<br>（°C）</th><th>每週食物能量<br>（相對值）</th></tr></thead>
 <tbody><tr><td>沙鼠</td><td>30</td><td>37.1</td><td>18</td></tr><tr><td>沙鼠</td><td>15</td><td>37.2</td><td>42</td></tr>
 <tr><td>蜥蜴</td><td>30</td><td>31</td><td>6</td></tr><tr><td>蜥蜴</td><td>15</td><td>17</td><td>3.5</td></tr></tbody></table>
 <p class="fine">兩者都維持 30 公克，無陽光直射。以蜥蜴在 30°C 時每週需要的能量為 6，與遊戲點數無換算關係。兩表沿用體溫單元 4A、4B。</p>
 <p id="match"></p><details id="why"><summary>比較兩種動物的主要熱源</summary><h3>維持體溫的熱主要從哪裡來？</h3>
 <p>天冷時，沙鼠更容易散失熱量。細胞消耗更多養分和氧氣，產生熱量來補回損失。沙鼠維持體溫主要靠身體自己產生的熱量，屬於<b>內溫動物</b>。</p>
 <p>蜥蜴也會產生熱量，主要靠外界供熱，屬於<b>外溫動物</b>。牠能藉曬太陽或躲進洞裡調節體溫，體溫有時比沙鼠更高。</p></details>
 <div class="bar">${cmd('questions','換個情境試試',true)}</div></div>
 <div class="bar">${cmd('result','回到結果')}</div>`)
 document.querySelectorAll('[data-pred]').forEach(btn=>btn.onclick=()=>{
  document.querySelectorAll('[data-pred]').forEach(b=>b.classList.toggle('chosen',b===btn))
  answers[0].push(btn.innerText)
  $('evidence').hidden=false
  $('why').open=btn.dataset.pred==='0'
  $('match').textContent=($('why').open?'沙鼠的體溫幾乎沒有改變，每週需要的食物能量卻增加了。':'比較最後一欄，降溫後哪一種動物需要的能量增加了？')+'　作答紀錄　'+answers[0].join(' → ')
  $('evidence').scrollIntoView({block:'nearest'})
 })
}
function questions(){
 openPage('換個情境試試',`
 <h3>1　烏雲遮住了原本向陽的甲石</h3><p>一隻小動物要追 3 公尺外的飛蟲。飛蟲 2 秒後就會離開。今天牠應該從哪裡出發？</p>
 <table><caption>表 1　停留後的體溫和移動距離（教學模擬）</caption><thead><tr><th>起點</th><th>體溫（°C）</th><th>2 秒內最遠距離（公尺）</th></tr></thead><tbody><tr><td>甲石</td><td>23</td><td>2</td></tr><tr><td>乙石</td><td>31</td><td>4</td></tr></tbody></table>
 <p class="fine">同一隻動物，停留時間與路面條件相同。</p>
 <div class="bar"><button class="soft" data-q="1" data-a="0">甲石</button><button class="soft" data-q="1" data-a="1">乙石</button></div>
 <p id="reply1" role="status"></p>
 <h3>2　中午兩隻動物的體溫都是 36°C</h3><p>單看中午的體溫就能知道熱主要從哪裡來嗎？再看室內降溫的資料，哪一隻較靠自己產生熱量來維持體溫？</p>
 <table><caption>表 2　室溫從 30°C 降到 15°C 前後（教學模擬）</caption><thead><tr><th>動物</th><th>體溫（°C）</th><th>每小時產生的熱量（相對值）</th></tr></thead><tbody><tr><td>甲</td><td>36 → 36</td><td>8 → 17</td></tr><tr><td>乙</td><td>31 → 17</td><td>2 → 1</td></tr></tbody></table>
 <p class="fine">箭頭由降溫前指向降溫後。兩隻等重、靜止、無陽光直射，待體溫穩定後量測。熱量共用同一尺度，以乙在 15°C 時每小時產生的熱量為 1。</p>
 <div class="bar"><button class="soft" data-q="2" data-a="1">甲</button><button class="soft" data-q="2" data-a="0">乙</button></div><p id="reply2" role="status"></p>
 <div class="bar">${cmd('result','查看結果')}${cmd('newDay','再玩一次',true)}</div>`)
 const tips=[[],['哪一條路能在 2 秒內跑完 3 公尺？','乙石。2 秒內，2 公尺 < 3 公尺 < 4 公尺。這兩筆資料不能證明越熱就跑得越快。'],['看看降溫後，誰自己產生的熱量增加了？','甲的體溫維持 36°C，每小時產生的熱量從 8 增至 17。中午一次的體溫讀值看不出主要熱源。']]
 document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{
  const q=b.dataset.q,a=Number(b.dataset.a)
  document.querySelectorAll('[data-q="'+q+'"]').forEach(option=>option.className='soft')
  b.classList.add(a?'chosen':'wrong')
  answers[q].push(b.innerText)
  $('reply'+q).innerHTML=(a?'':tips[q][0])+'<details '+(a?'open':'')+'><summary>查看推論</summary>'+tips[q][1]+'</details><small>作答紀錄　'+answers[q].join(' → ')+'</small>'
  $('reply'+q).className=a?'ok responses':'error responses'
 })
}

$('g').onclick=()=>activate(0);$('l').onclick=()=>activate(1)
$('go').onclick=go
$('close').onclick=()=>close()
$('dialog').addEventListener('click',e=>{if(e.target===$('dialog')&&!inside(e,$('dialog')))close()})
$('forecast').onclick=forecast
$('tip').onclick=chooseTurn
$('reset').onclick=()=>newDay()
$('help').onclick=()=>helpPage()
$('journal').onclick=()=>journal()
document.addEventListener('click',e=>{
 const btn=e.target.closest('button')
 if(!btn||btn.disabled)return
 const {undo,page,view}=btn.dataset
 if(undo!==undefined)rewind(+undo)
 if(view!==undefined)journal(Number(view))
 if(page)({result,journal,learn,questions,newDay,close,advance,chooseTurn,reset})[page]()
})
draw()

})()
