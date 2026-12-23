import {watch,login,logout,ready,access,read,write,remove,rows,year,ref,batch,now,
 randomKey,schoolPath,roomPath,invitePath,answers,release,explain} from '../shared/cloud.js'
import {analyse,render,sharedSummary} from './views.js'

const $=id=>document.getElementById(id)
const unit='7a-temperature'
let user,rights,school,rooms=[],active=null,editing=null,view='summary',seats=[],work=[],slotSet=new Set(),lock=false
const schoolId=()=>$('school').value
const report=(s,error=false)=>{$('msg').textContent=s;$('msg').classList.toggle('error',error)}
const statsPath=()=>schoolPath(schoolId())+'/stats'
const n2=i=>String(i).padStart(2,'0')
function action(fn){
  return async event=>{
    event?.preventDefault()
    if(lock)return
    lock=true;$('workspace').inert=true
    try {await fn(event)}
    catch(e){
      report(explain(e),true)
      if($('invite').open)$('qrError').textContent=explain(e)
      else $('msg').scrollIntoView({block:'nearest'})
    }finally{lock=false;$('workspace').inert=false}
  }
}
function bind(id,fn,event='onclick'){$(id)[event]=action(fn)}
function setOptions(id,list,selected){
  $(id).replaceChildren(...list.map(([k,v])=>new Option(v,k)))
  if(list.some(([k])=>k===selected))$(id).value=selected
}
function linkButton(text,fn){
  const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=action(fn);return b
}
async function copy(id,out){
  try{await navigator.clipboard.writeText($(id).value);out.textContent='已複製'}
  catch{$(id).select();out.textContent='已選取，請手動複製'}
}
bind('login',login);$('signout').onclick=async()=>{await logout();location.reload()}
$('recheck').onclick=()=>location.reload()
$('copyRules').onclick=e=>copy('rules',e.target)
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
watch(async u=>{
  if(user && user.uid!==u?.uid){location.reload();return}
  user=u
  $('login').disabled=false;$('login').hidden=!!u;$('signout').hidden=!u
  if(!u){report('請使用授權的教師帳號登入。');return}
  try{
    if(!await ready()){
      report('班級功能尚未啟用。請由專案擁有者完成首次設定。')
      const file=await fetch('../firestore.rules',{cache:'no-store'})
      const template=await file.text()
      if(!file.ok || !template.includes('__OWNER_UID__') || !/^[A-Za-z0-9_-]+$/.test(u.uid))throw Error('請確認規則檔與管理者身分。')
      $('rules').value=template.replace('__OWNER_UID__',u.uid)
      $('setup').hidden=false;return
    }
    rights=await access(u)
    if(!rights){report('此帳號尚未獲得教師權限，請洽管理者。',true);return}
    $('welcome').hidden=true;$('workspace').hidden=false;$('adminPanel').hidden=!rights.admin
    $('role').textContent=rights.admin?'管理者兼教師':'授課教師'
    setOptions('year',[1,0,-1,-2,-3,-4,-5].map(k=>[String(Number(year())+k),String(Number(year())+k)]),year())
    await action(()=>schools())()
  }catch(e){report(explain(e),true)}
})
async function schools(selected){
  const choices=rights.admin?await rows('bioSchools'):[{id:rights.school,...await read(schoolPath(rights.school))}]
  setOptions('school',choices.map(s=>[s.id,s.label]),selected)
  await reloadSchool()
}
async function reloadSchool(){
  const s=schoolId()
  $('content').replaceChildren();$('panel').open=false;$('staff').replaceChildren()
  if(!s){
    report('首次使用，請新增學校。')
    $('panel').open=true;$('classForm').hidden=$('staffForm').hidden=$('nav').hidden=true
    return
  }
  $('classForm').hidden=$('staffForm').hidden=false
  school=await read(schoolPath(s))
  if(rights.admin){
    const staff=await rows('bioStaff',[['school',s]])
    for(const entry of staff){
      const row=document.createElement('p')
      row.append(entry.id+'　',linkButton('移除授權',async()=>{
        if(confirm('確認撤銷此教師在本校的權限？')){await remove('bioStaff/'+entry.id);await reloadSchool()}
      }));$('staff').append(row)
    }
  }
  await loadClasses()
}
bind('school',reloadSchool,'onchange')
bind('year',()=>loadClasses(),'onchange')
bind('schoolForm',async()=>{
  const label=$('label').value.trim()
  if(!label)return
  if(Array.from($('school').options).some(o=>o.text===label))throw Error('已有同名學校。')
  const s='s'+randomKey().slice(0,15)
  await write(schoolPath(s),{label});$('label').value='';await schools(s)
},'onsubmit')
bind('staffForm',async()=>{
  const email=$('email').value.trim().toLowerCase()
  if(email.includes('/') || email===user.email?.toLowerCase())throw Error('請使用合作教師的 Google 信箱。')
  const path='bioStaff/'+email
  const existing=await read(path)
  if(existing && existing.school!==schoolId() && !confirm('此帳號已指派至另一校。改派後將失去舊校存取權，確定繼續？'))return
  await write(path,{school:schoolId()});$('email').value=''
  await reloadSchool();$('panel').open=true;report('已更新合作教師的權限。')
},'onsubmit')
async function loadClasses(id){
  $('panel').open=false
  const list=await rows(schoolPath(schoolId())+'/classes',rights.admin?[]:[['teacher',user.uid]])
  rooms=list.filter(x=>x.year===$('year').value).sort((a,b)=>Number(a.number)-Number(b.number))
  setOptions('room',[['','全校統計'],...rooms.map(x=>[x.id,x.number+' 班'])],id)
  await loadView()
}
function edit(cls){
  editing=cls
  $('scope').textContent=school.label+'　'+$('year').value+' 學年度　'+(cls?'調整班級':'新增班級')
  $('number').disabled=!!cls;$('number').value=cls?.number||''
  $('max').value=cls?Math.max(...cls.seats.map(Number)):30
  slotSet=new Set(cls?.seats||Array.from({length:30},(_,i)=>n2(i+1)))
  $('newClass').hidden=!cls
  drawSeats()
}
function drawSeats(){
  const max=+$('max').value
  if(!Number.isInteger(max)||max<1||max>99)throw Error('請輸入 1 到 99 的座號上限。')
  $('slots').replaceChildren()
  for(let i=1;i<=max;i++){
    const n=n2(i)
    const b=linkButton(n,()=>{
      if(slotSet.has(n))slotSet.delete(n);else slotSet.add(n)
      drawSeats()
    })
    b.setAttribute('aria-pressed',String(slotSet.has(n)));$('slots').append(b)
  }
  $('slotCount').textContent='有效座號共 '+slotSet.size+' 人'
}
bind('fill',()=>{
  const n=+$('max').value
  if(!Number.isInteger(n)||n<1||n>99)throw Error('請輸入 1 到 99 的座號上限。')
  const previous=$('slots').children.length
  for(let i=previous+1;i<=n;i++)slotSet.add(n2(i))
  slotSet=new Set([...slotSet].filter(x=>+x<=n))
  drawSeats()
})
bind('newClass',()=>edit(null))
bind('settings',()=>{$('panel').open=!$('panel').open})
async function putClass(cls,old){
  const {year,number,seats,token,teacher}=cls
  const schoolKey=schoolId(),group=year+'-'+number
  const b=batch()
  b.set(ref(roomPath(schoolKey,group)),{year,number,seats,token,teacher})
  if(old && old!==token)b.delete(ref(invitePath(old)))
  if(token)b.set(ref(invitePath(token)),{school:schoolKey,group,label:school.label,year,number,seats})
  await b.commit();await loadClasses(group)
}
bind('classForm',async()=>{
  const number=$('number').value, y=$('year').value
  if(!editing && rooms.some(x=>x.number===number))throw Error('已有相同班級，請從上方切換班級。')
  if(!slotSet.size)throw Error('請至少開放一個座號。')
  if(+$('max').value!==$('slots').children.length)throw Error('請先按「產生座號」，確認有效座號。')
  if(editing && seats.some(s=>!slotSet.has(s.id)))throw Error('請先在個別作答解除被停用座號的綁定。')
  await putClass({year:y,number,seats:[...slotSet].sort(),token:editing?.token??randomKey(),teacher:editing?.teacher||user.uid},editing?.token)
  report('已儲存班級，可開啟課堂 QR Code。')
},'onsubmit')
function showInvite(){
  const token=active.token, current=active.year===year()
  $('qrTitle').textContent=school.label+'　'+active.year+' 學年度　'+active.number+' 班'
  $('qrError').textContent=''
  $('copyLink').textContent='複製連結'
  const valid=!!token&&current
  for(const k of ['link','qr','copyLink','download'])$(k).hidden=!valid
  $('disable').hidden=!token;$('rotate').hidden=!current
  $('qrNote').textContent=!current?'只開放當學年度加入。':!token?'連結已停用。重新產生後才能加入。':'僅在班上分享。停用後不影響已綁定學生。'
  if(valid){
    const url=new URL('./',location.href);url.hash='join='+token;$('link').value=url.href
    const qr=window.qrcode(0,'M')
    qr.addData(url.href);qr.make()
    const size=qr.getModuleCount(),scale=10,canvas=$('qr')
    canvas.width=canvas.height=(size+8)*scale
    const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.fillStyle='#0d2a3d'
    for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(qr.isDark(y,x))ctx.fillRect((4+x)*scale,(4+y)*scale,scale,scale)
    $('download').href=canvas.toDataURL();$('download').download=active.id+'_temperature.png'
  }
  if(!$('invite').open)$('invite').showModal()
}
bind('share',showInvite)
$('closeQR').onclick=()=>$('invite').close()
$('copyLink').onclick=e=>copy('link',e.target)
for(const k of ['rotate','disable'])bind(k,async()=>{
  if(!confirm('原連結將立即失效，已綁定的學生不受影響。確定繼續？'))return
  await putClass({...active,token:k==='rotate'?randomKey():''},active.token);showInvite()
})
async function loadView(){
  $('content').replaceChildren();$('nav').hidden=true;$('hint').textContent=''
  active=rooms.find(x=>x.id===$('room').value)
  $('share').hidden=!active
  seats=[];work=[];view='summary';edit(active)
  if(!active){
    const sums=(await rows(statsPath(),[['year',$('year').value]])).filter(x=>x.unit===unit)
    sharedSummary(sums)
    $('hint').textContent='各班授課教師開啟或更新該班頁面時，同步不含座號與原文的摘要。'
    if(!rooms.length && !sums.length)$('panel').open=true
    report(rooms.length?'切換檢視範圍可看授課班級的作答。':'可在「班級設定」新增自己的班級。');return
  }
  const path=roomPath(schoolId(),active.id)
  const result=await Promise.all([rows(path+'/seats'),rows(answers(schoolId(),active.id,unit))])
  seats=result[0]
  work=seats.filter(s=>active.seats.includes(s.id)).map(s=>{
    const record=result[1].find(r=>r.id===s.owner && r.seat===s.id)
    return {n:s.id,work:record?.work}
  })
  const summary=analyse(active,work)
  await write(statsPath()+'/'+unit+'_'+active.id,{...summary,unit,updated:now()})
  $('hint').textContent='只有已儲存的作答會列入統計。個別作答、提問和回饋僅供教師私下查看。'
  report('已更新班級和校內統計　'+new Date().toLocaleTimeString('zh-TW'))
  $('nav').hidden=false;display()
}
function display(){
  $('nav').querySelectorAll('button').forEach(btn=>btn.classList.toggle('chosen',btn.dataset.view===view))
  render(active,work,view,async n=>{
    if(!confirm('解除 '+active.number+' 班 '+n+' 號？原作答會保留並移出統計，學生須重新掃碼。'))return
    await action(async()=>{
      const owner=seats.find(s=>s.id===n).owner
      await release(schoolId(),active.id,n,owner);await loadView()
    })()
  })
}
bind('room',()=>{$('panel').open=false;return loadView()},'onchange')
bind('refresh',()=>schoolId()?loadClasses($('room').value):schools())
$('nav').onclick=e=>{if(e.target.dataset.view){view=e.target.dataset.view;display()}}
$('stop').onclick=()=>$('projection').close()
$('projection').onclose=()=>$('projected').replaceChildren()
