import {watch,login,logout,read,write,now,year,ready,memberPath,invitePath,answers,selfPath,enroll,explain} from '../shared/cloud.js'

const $=id=>document.getElementById(id)
const unit='7a-blood-sugar'
const token=new URLSearchParams(location.hash.slice(1)).get('join')
const session=s=>$('session').textContent=s
let current=null, target=null, roster=null, invitation=null, saveAfterLogin=false
let requested=false
const notice=s=>{$('saveResultBox').classList.remove('hidden');$('saveResultBox').textContent=s}
function cleanURL(){history.replaceState(null,'',location.pathname)}
function controls(on){$('cloudSaveBtn').disabled=!on;$('headerLoginBtn').disabled=!on}
function retry(msg){
  session(msg+' ');const btn=document.createElement('button')
  btn.className='underline';btn.textContent='重試';btn.onclick=()=>start(current);$('session').append(btn)
}
async function start(user){
  controls(false);target=null;roster=null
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
    if(work)window.applyLoadedRecord(work)
    session(label+(roster?'　已鎖定，若有誤請通知老師。':'　紀錄僅供自己查看。'))
    $('cloudStatusBadge').textContent=label
    $('cloudSaveBtnText').textContent=roster?'儲存本次班級作答':'儲存個人學習紀錄'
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
    const work={...window.collectLearningRecord(),savedAt:now()}
    if(roster && (!work.verification_answers.q1.answered || !work.verification_answers.q2.answered)){
      notice('請先各按一次「提交題組 1」與「提交題組 2」，再儲存班級作答。');return
    }
    await write(target,roster?{seat:roster.seat,work}:work)
    const message=(roster?'已儲存班級作答':'已儲存個人紀錄')+'　'+new Date().toLocaleTimeString('zh-TW')
    notice(message);window.showToast(message)
  }catch(e){notice('儲存未完成。'+explain(e)+' 可先複製本次學習紀錄。')}
  finally{requested=false;controls(true)}
}
window.editedFeedback=new Set()
$('sec6').addEventListener('input',e=>window.editedFeedback.add(e.target.name||e.target.id))
document.querySelectorAll('.curiosity-chip').forEach(b=>b.addEventListener('click',()=>window.editedFeedback.add('curiosityInput')))
$('headerLoginBtn').onclick=()=>signin(false)
$('headerLogoutBtn').onclick=async()=>{try{await logout()}catch(e){session(explain(e))}}
$('cloudSaveBtn').onclick=save
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
window.addEventListener('hashchange',()=>location.reload())
watch(start)
