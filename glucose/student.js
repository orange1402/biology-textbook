import {watch,login,logout,read,write,now,year,ready,memberPath,invitePath,answers,selfPath,enroll,createClassWork,explain} from '../shared/cloud.js?v=0.4.1'

const $=id=>document.getElementById(id)
const unit='7a-blood-sugar'
const token=new URLSearchParams(location.hash.slice(1)).get('join')
let freshStart=!token && new URLSearchParams(location.search).has('start')
let confirmReplace=false
const session=s=>$('session').textContent=s
let current=null, target=null, roster=null, invitation=null, saveAfterLogin=false
let requested=false
let personal=null, classSaved=false, lastSavedSnapshot=''
const notice=s=>{$('saveResultBox').classList.remove('hidden');$('saveResultBox').textContent=s}
function workKey(w){
  if(!w)return ''
  const {updated_at,savedAt,...rest}=w
  return JSON.stringify(rest)
}
function syncClassHint(){
  const box=$('s5ClassSubmitNotice')
  if(!box)return
  if(!roster){box.hidden=true;return}
  const work=window.collectLearningRecord()
  const done=complete(work)
  if(classSaved && lastSavedSnapshot && workKey(work)!==lastSavedSnapshot){
    box.hidden=false
    box.textContent='有新修改，尚未重新繳交。請到第 6 區按「繳交班級作答」。'
  }else if(done && !classSaved){
    box.hidden=false
    box.textContent='兩組都已檢查，尚未繳交。前往第 6 區繳交。'
  }else{
    box.hidden=true
  }
}
window.syncGlucoseClassHint=syncClassHint
function cleanURL(){history.replaceState(null,'',location.pathname)}
function controls(on){
  for(const id of ['cloudSaveBtn','headerLoginBtn','reuse','fresh','includeText','showReuse'])$(id).disabled=!on
}
function status(message,error=false){
  $('reuseStatus').textContent=message
  $('reuseStatus').dataset.error=String(error)
}
function closeOffer(){
  $('reusePanel').hidden=$('showReuse').hidden=true
  $('reusePreview').textContent=''
  $('reuseDetails').open=false
  personal=null
}
function complete(work){
  const {q1,q2}=work.verification_answers
  return q1.answered && q2.answered
}
// 依本單元的選項重建紀錄，舊版自學文件的姓名、信箱和其他欄位都不複製。
function lessonFields(source){
  const selected=(name,values)=>Array.isArray(values)
    ? Array.from(document.getElementsByName(name),el=>el.value).filter(v=>values.includes(v)) : []
  const text=v=>typeof v==='string'?v:''
  const {q1,q2}=source.verification_answers||{}
  const value=q1?.answered===true && ['A','B','C','D'].includes(q1.value)?q1.value:null
  const flags=selected('q2b',q2?.q2b)
  const direction=q2?.answered===true && ['store','release'].includes(q2.q2a) && flags.length?q2.q2a:null
  const prediction=source.prediction
  return {
    unit_id:unit, version:'0.4',
    prediction:Array.isArray(prediction)&&prediction.length===5&&prediction.every(n=>Number.isFinite(n)&&n>=0&&n<=200)?prediction:null,
    verification_answers:{
      q1:{answered:!!value,value,correct:value==='B'},
      q2:{answered:!!direction,q2a:direction,q2b:direction?flags:[],
        correct:direction==='release' && flags.length===2 && flags.includes('glucagon') && flags.includes('adrenaline')}
    },
    reflection_shifts:selected('fbShift',source.reflection_shifts),
    curiosity_question:text(source.curiosity_question),
    ux_feedback:{stuck_sections:selected('fbStuck',source.ux_feedback?.stuck_sections),suggestion:text(source.ux_feedback?.suggestion)}
  }
}
function offer(source,label){
  if(!source || (source.unit_id && source.unit_id!==unit))return
  const work=lessonFields(source)
  const {q1,q2}=work.verification_answers
  const feedback=work.ux_feedback
  const hasText=!!(work.curiosity_question || feedback.suggestion)
  const count=Number(q1.answered)+Number(q2.answered)
  if(!count && !work.prediction && !work.reflection_shifts.length && !feedback.stuck_sections.length && !hasText)return
  personal=work
  const dt=source.savedAt?.toDate?.() || new Date(source.updated_at)
  const when=Number.isFinite(dt.getTime())?dt.toLocaleString('zh-TW',{dateStyle:'short',timeStyle:'short'})+'　':''
  $('reuseMeta').textContent=when+'已完成 '+count+' / 2 組題目'
  $('reuseInfo').textContent=complete(work)
    ? '要將這份血糖作答、預測與勾選的回饋繳交到 '+label+' 嗎？'
    : '可以從上次的進度繼續。檢查完兩組題目後，請到第 6 區按「繳交班級作答」。'
  const names={insulin:'胰島素',glucagon:'升糖素',adrenaline:'腎上腺素'}
  $('reusePreview').textContent=[
    '題組 1　'+(q1.value||'未完成'),
    '題組 2　'+(q2.answered?(q2.q2a==='release'?'肝醣 → 血糖':'血糖 → 肝醣')+'，'+q2.q2b.map(k=>names[k]).join('、'):'未完成'),
    work.prediction && '預測曲線　'+work.prediction.join('、'),
    work.reflection_shifts.length>0 && '想法修正　'+work.reflection_shifts.join('、'),
    feedback.stuck_sections.length>0 && '教材回饋　'+feedback.stuck_sections.join('、'),
    work.curiosity_question && '提問　'+work.curiosity_question,
    feedback.suggestion && '建議　'+feedback.suggestion
  ].filter(Boolean).join('\n')
  $('textOption').hidden=!hasText
  $('includeText').checked=hasText
  $('reuse').textContent=complete(work)?'沿用先前紀錄並繳交':'載入先前紀錄，繼續作答'
  $('reusePanel').hidden=false
}
async function storeWork(work){
  const payload={...work,updated_at:new Date().toISOString(),savedAt:now()}
  if(!roster)return write(target,payload)
  if(!classSaved)await createClassWork(current.uid,roster,unit,payload)
  else await write(target,{seat:roster.seat,work:payload})
  classSaved=true
  lastSavedSnapshot=workKey(work)
  closeOffer()
  syncClassHint()
}
$('fresh').onclick=()=>{
  $('reusePanel').hidden=true
  $('showReuse').hidden=false
  status('可以直接作答，原本的自學紀錄仍會保留。')
}
$('showReuse').onclick=()=>{
  $('showReuse').hidden=true
  $('reusePanel').hidden=false
  status('')
}
$('reuse').onclick=async()=>{
  if(!personal || !current || !roster || classSaved || requested)return
  const draft=window.collectLearningRecord()
  if((draft.prediction || window.editedFeedback.size || document.querySelector('#sec5 input:checked')) &&
    !confirm('沿用會取代這個頁面尚未儲存的內容。確定要繼續嗎？'))return
  const work=structuredClone(personal)
  if(!$('includeText').checked){
    work.curiosity_question=''
    work.ux_feedback.suggestion=''
  }
  const done=complete(work)
  requested=true;controls(false)
  try{
    if(done){
      status('正在提交班級作答…')
      await storeWork(work)
    }
    window.applyLoadedRecord(work,true)
    if(done){
      const label=roster.number+' 班 '+roster.seat+' 號'
      const message='已繳交至 '+label+'，自學紀錄已保留。'
      status(message);notice(message);window.showToast(message)
    }else{
      closeOffer()
      const message='已載入自學進度，尚未繳交。檢查完兩組題目後，請到第 6 區按「繳交班級作答」。'
      status(message);notice(message);window.showToast(message)
      $('sec5').scrollIntoView({block:'start'})
    }
  }catch(e){
    status('未能沿用紀錄。'+explain(e),true)
  }finally{requested=false;controls(true)}
}
function retry(msg){
  session(msg+' ');const btn=document.createElement('button')
  btn.className='underline';btn.textContent='重試';btn.onclick=()=>start(current);$('session').append(btn)
}
async function start(user){
  controls(false);target=null;roster=null;classSaved=false;closeOffer();status('')
  if(current && current.uid!==user?.uid){location.reload();return}
  current=user
  $('headerLoginBtn').classList.toggle('hidden',!!user)
  $('headerUserInfo').classList.toggle('hidden',!user)
  $('headerUserName').textContent='已登入'
  if(!user){
    session(token?'已收到班級連結，請先使用 Google 登入，再選擇座號。':'自由閱讀中，登入後可儲存個人學習紀錄。')
    $('cloudSaveBtnText').textContent='使用 Google 登入並儲存'
    controls(true);return
  }
  session('正在確認學習身分…')
  try{
    const available=await ready()
    if(available)roster=await read(memberPath(year(),user.uid))
    if(token && !roster){
      if(!available){retry('本校課程尚未啟用，請通知老師。');return}
      invitation=/^[a-f0-9]{40}$/.test(token)?await read(invitePath(token)):null
      if(!invitation || invitation.year!==year()){
        session('連結已停用或不在本學年度，請向老師索取新連結。')
        const a=document.createElement('a');a.href='./';a.className='underline';a.textContent='回到個人學習'
        $('session').append(a);return
      }
      $('course').textContent=invitation.label+'　'+invitation.year+' 學年度　'+invitation.number+' 班'
      $('seat').replaceChildren(new Option('請選擇',''),...invitation.seats.map(n=>new Option(n+' 號',n)))
      $('enroll').hidden=false;session('請先確認班級，並選擇自己的座號。')
      return
    }
    if(token && roster && roster.token!==token)window.showToast('本學年度已綁定，請先確認原班級與座號。')
    if(token)cleanURL()
    const label=roster?roster.label+'　'+roster.year+' 學年度　'+roster.number+' 班 '+roster.seat+' 號':'自主學習'
    target=roster?answers(roster.school,roster.group,unit)+'/'+user.uid:selfPath(user.uid,unit)
    const snapshot=await read(target)
    const work=roster?snapshot?.work:snapshot
    if(user!==current)return
    classSaved=!!(roster && snapshot)
    confirmReplace=!!work && freshStart
    if(work && !freshStart)window.applyLoadedRecord(work)
    lastSavedSnapshot=(classSaved && work && !freshStart)?workKey(window.collectLearningRecord()):''
    session(label+(confirmReplace?'　從頭學習中，原紀錄仍保留。':roster?'　已鎖定，若有誤請通知老師。':'　紀錄僅供自己查看。'))
    $('cloudStatusBadge').textContent=label
    $('cloudSaveBtnText').textContent=roster?'繳交班級作答':'儲存個人進度'
    syncClassHint()
    if(roster && !classSaved){
      try{
        const previous=await read(selfPath(user.uid,unit))
        if(user!==current)return
        offer(previous,label)
        if(!personal)status('此帳號尚無可沿用的血糖自學存檔。可直接開始作答。')
        else if(saveAfterLogin)$('reusePanel').scrollIntoView({block:'start'})
      }catch(e){
        status('暫時無法檢查自學紀錄，請重新整理後再試。仍可直接作答。',true)
      }
    }
    controls(true)
    if(saveAfterLogin){
      saveAfterLogin=false
      if(roster)notice('請確認目前班級後，再按一次儲存。')
      else await save()
    }
  }catch(e){
    target=null;retry('無法確認或載入紀錄，已暫停儲存。')
    notice(explain(e)+' 可先複製本次學習紀錄。')
  }
}
$('join').onclick=async()=>{
  const n=$('seat').value
  if(!n){$('joinNotice').textContent='請先選擇座號。';return}
  if(!confirm('確認綁定 '+invitation.number+' 班 '+n+' 號？綁定後需由老師解除。'))return
  $('join').disabled=$('dismiss').disabled=true
  try{
    await enroll(current.uid,token,invitation,n)
    $('enroll').hidden=true;cleanURL()
    await start(current)
  }catch(e){
    $('joinNotice').textContent=e.code==='permission-denied'?'座號已被使用、帳號已綁定或連結已更新。請向老師確認，勿改選他人的座號。':explain(e)
  }finally{$('join').disabled=$('dismiss').disabled=false}
}
$('dismiss').onclick=()=>{cleanURL();location.reload()}
async function signin(saveOnLogin){
  saveAfterLogin=saveOnLogin;controls(false)
  try{await login()}catch(e){saveAfterLogin=false;session(explain(e));controls(true)}
}
async function save(){
  if(!current)return signin(true)
  if(!target || requested)return
  requested=true;controls(false)
  try{
    const work=window.collectLearningRecord()
    if(roster && !complete(work)){
      notice('請先各按一次「檢查題組 1」與「檢查題組 2」，再按「繳交班級作答」。');return
    }
    if(confirmReplace && !confirm('要用本頁作答取代原有的血糖紀錄嗎？'))return
    await storeWork(work)
    if(freshStart){
      freshStart=confirmReplace=false
      cleanURL()
      session($('cloudStatusBadge').textContent+'　已更新本次作答。')
    }
    const when=new Date().toLocaleTimeString('zh-TW')
    const message=roster?`已繳交至 ${roster.number} 班 ${roster.seat} 號　${when}`:`已儲存個人進度　${when}`
    if(roster)status(message)
    notice(message);window.showToast(message)
  }catch(e){notice('儲存未完成。'+explain(e)+' 可先複製本次學習紀錄。')}
  finally{requested=false;controls(true)}
}
window.editedFeedback=new Set()
$('sec5').addEventListener('change',syncClassHint)
$('sec6').addEventListener('input',e=>{window.editedFeedback.add(e.target.name||e.target.id);syncClassHint()})
document.querySelectorAll('.curiosity-chip').forEach(b=>b.addEventListener('click',()=>{window.editedFeedback.add('curiosityInput');syncClassHint()}))
$('headerLoginBtn').onclick=()=>signin(false)
$('headerLogoutBtn').onclick=async()=>{try{await logout()}catch(e){session(explain(e))}}
$('cloudSaveBtn').onclick=save
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
window.addEventListener('hashchange',()=>location.reload())
watch(start)
