import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing'
import { doc,serverTimestamp as stamp, setDoc,getDoc,getDocs,deleteDoc,collection,writeBatch,updateDoc,setLogLevel } from 'firebase/firestore'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
setLogLevel('silent')
const host='127.0.0.1', port=8080
const rules=readFileSync(new URL('../firestore.rules',import.meta.url),'utf8').replace('__OWNER_UID__','principal')
const env=await initializeTestEnvironment({projectId:'demo-bio',firestore:{rules,host,port}})
await env.clearFirestore()
const client=(uid,verified=true)=>env.authenticatedContext(uid,{email:uid+'@example.org',email_verified:verified,firebase:{sign_in_provider:'google.com'}}).firestore()
const [root,t,h,other,p,q]=['principal','teacher','colleague','outsider','first','second'].map(i=>client(i))
const anon=env.unauthenticatedContext().firestore()
const write=(db,k,d)=>setDoc(doc(db,k),d), read=(db,k)=>getDoc(doc(db,k)), list=(db,k)=>getDocs(collection(db,k))
const date=new Date(Date.now()+8*3600000), year=String(date.getUTCFullYear()-1911-(date.getUTCMonth()<7?1:0))
const school='dc', group=year+'-701', base='bioSchools/dc', room=base+'/classes/'+group, seats=room+'/seats/', answers=room+'/units/7a-blood-sugar/answers/', members='bioYears/'+year+'/members/', priv='artifacts/bio-textbook-v1/users/first/unit_records/7a-blood-sugar'
const token='a'.repeat(40), joinPath='bioInvites/'+token
const label='示範學校', data={year,number:'701',seats:['01','02','04']}, invitation={...data,school,group,label}
let checks=0
const ok=async x=>{await assertSucceeds(x);checks++}, no=async x=>{await assertFails(x);checks++}
const work={version:'0.4',updated_at:'2026-12-20',unit_id:'7a-blood-sugar',verification_answers:{q1:{answered:true,value:'B'},q2:{answered:true,q2a:'release',q2b:['glucagon']}},reflection_shifts:[],prediction:null,curiosity_question:'提問',ux_feedback:{suggestion:'',stuck_sections:[]},savedAt:stamp()}
function join(db,uid,n='01',secret=token){
 const b=writeBatch(db)
 b.set(doc(db,members+uid),{school,group,year,number:'701',label,token:secret,seat:n})
 b.set(doc(db,seats+n),{owner:uid,year})
 return b.commit()
}
try{
 await no(read(anon,'bioGate/classV1'));await no(read(client('fake',false),'bioGate/classV1'))
 await ok(read(root,'bioGate/owner'));await no(read(p,'bioGate/owner'));await no(read(root,'bioGate/closed'))
 await ok(write(root,base,{label}));await ok(write(root,'bioSchools/tt',{label:'乙校'}))
 for(const who of ['teacher','colleague','outsider'])await ok(write(root,'bioStaff/'+who+'@example.org',{school:who==='outsider'?'tt':school}))
 await no(write(p,'bioStaff/first@example.org',{school}))
 await no(write(other,room,{...data,teacher:'outsider',token}))
 const batch=writeBatch(t)
 batch.set(doc(t,room),{...data,teacher:'teacher',token})
 batch.set(doc(t,joinPath),invitation)
 await ok(batch.commit())
 await no(read(h,room));await no(list(p,'bioInvites'));await ok(read(p,joinPath));await no(read(anon,joinPath))
 await no(join(p,'first','03'));await no(join(p,'first','01','b'.repeat(40)))
 await no(write(p,seats+'01',{owner:'first',year}))
 const race=await Promise.allSettled([join(p,'first'),join(q,'second')])
 assert.equal(race.filter(x=>x.status==='fulfilled').length,1);checks++
 const [win,id,lose,lid]=race[0].status==='fulfilled'?[p,'first',q,'second']:[q,'second',p,'first']
 await no(join(win,id,'02'));await no(read(lose,members+id));await no(read(lose,seats+'01'))
 await ok(write(win,answers+id,{seat:'01',work}));await no(write(win,answers+id,{seat:'02',work}))
 await no(write(lose,answers+id,{seat:'01',work}))
 await no(write(win,answers+id,{seat:'01',work:{...work,name:'姓名'}}))
 await no(write(lose,answers+lid,{seat:'01',work}))
 await no(write(win,members+id,{school:'tt'}))
 await no(read(p,'bioGate/owner'))
 await no(list(h,seats))
 await no(read(anon,'bioGate/owner'))
 await no(write(p,'bioGate/owner',{allowed:true}))
 await no(write(p,room,{...data,teacher:'first',token}))
 await ok(list(t,answers));await no(list(h,answers));await no(read(other,answers+id));await no(read(lose,answers+id))
 await ok(write(p,priv,work));await no(read(t,priv));await no(read(root,priv));await no(write(p,priv,{...work,email:'test'}))
 // 體溫個人與班級作答皆驗證版次，避免舊分頁蓋掉新版本。
 const temp=priv.replace('7a-blood-sugar','7a-temperature')
 const tempAnswers=answers.replace('7a-blood-sugar','7a-temperature')
 const lesson={unit_id:'7a-temperature',version:'0.1',revision:1,savedAt:stamp(),section:2,
   attempts:{pBlanket:[1],cEqual:[0,3,3]},budget:{heat:3,loss:3,observed:['大致穩定']},
   curve:{first:null,last:null,current:[37,37.2,38,37,36],compared:false},
   rules:{effect:0,first:null,last:null,current:'000000',tested:false},
   quiz:{first:['','','',''],last:['','','',''],current:['','','',''],submitted:[]},
   feedback:{shifts:'',stuck:'',curiosity:'',suggestion:''},extension:{phases:[],active:0}}
 await no(write(anon,temp,lesson));await no(write(client('first',false),temp,lesson))
 await no(write(q,temp,lesson));await no(write(p,priv,lesson));await no(write(p,temp,work))
 await ok(write(p,temp,lesson));await ok(read(p,temp));await no(read(q,temp));await no(read(t,temp))
 await no(read(root,temp));await no(read(anon,temp));await no(read(client('first',false),temp))
 const updated={...lesson,revision:2,section:3}
 await no(write(p,temp,{...updated,email:'test'}));await no(write(p,temp,{...updated,section:7}))
 await no(write(p,temp,{...updated,curve:{...lesson.curve,current:[37,42,38,37,36]}}))
 await no(write(p,temp,lesson));await ok(write(p,temp,updated));await no(write(p,temp,updated))
 await no(deleteDoc(doc(p,temp)))
 // 體溫班級作答與權限隔離。
 await no(write(win,tempAnswers+id,{seat:'02',work:lesson}))
 await no(write(win,tempAnswers+id,{seat:'01',work}))
 await no(write(win,tempAnswers+id,{seat:'01',work:updated}))
 await no(write(lose,tempAnswers+id,{seat:'01',work:lesson}))
 await ok(write(win,tempAnswers+id,{seat:'01',work:lesson}))
 await no(write(win,tempAnswers+id,{seat:'01',work:lesson}))
 await no(write(win,tempAnswers+id,{seat:'01',work:{...updated,email:'test'}}))
 await ok(write(win,tempAnswers+id,{seat:'01',work:updated}))
 await ok(list(t,tempAnswers));await no(list(h,tempAnswers));await no(read(other,tempAnswers+id));await no(read(lose,tempAnswers+id))
 const summary={year,group,unit:'7a-blood-sugar',total:3,saved:1,q1:1,a:1,b:0,both:1,updated:stamp()}, key=base+'/stats/7a-blood-sugar_'+group
 await ok(write(t,key,summary));await no(write(t,key,{...summary,raw:'private'}));await no(write(h,key,summary))
 await ok(read(h,key));await no(read(other,key));await no(read(q,key))
 const tempSummary={year,group,unit:'7a-temperature',total:3,saved:1,q1a:1,q1b:1,q2a:1,q2b:0,both:1,updated:stamp()}, tempKey=base+'/stats/7a-temperature_'+group
 await ok(write(t,tempKey,tempSummary));await no(write(t,tempKey,{...tempSummary,raw:'private'}));await no(write(h,tempKey,tempSummary))
 await ok(read(h,tempKey));await no(read(other,tempKey));await no(read(q,tempKey))
 await ok(updateDoc(doc(t,room),{token:''}));await no(join(lose,lid,'02'))
 await no(deleteDoc(doc(win,members+id)));await no(deleteDoc(doc(t,seats+'01')))
 const rm=writeBatch(t);rm.delete(doc(t,seats+'01'));rm.delete(doc(t,members+id));await ok(rm.commit())
 await no(write(win,answers+id,{seat:'01',work}))
 await ok(deleteDoc(doc(root,'bioStaff/teacher@example.org')));await no(read(t,answers+id))
 // 僅在模擬器放入改版前的自學格式，驗證後續沿用時不會轉送帳號資料。
 await env.withSecurityRulesDisabled(async ctx=>{
   await write(ctx.firestore(),priv.replace('/first/','/legacy/'),{
     unit_id:'7a-blood-sugar',uid:'legacy',email:'legacy@example.org',name:'測試資料',
     updated_at:'2026-12-19T05:00:00Z',verification_answers:work.verification_answers,
     reflection_shifts:[],curiosity_question:'舊紀錄的提問',ux_feedback:{stuck_sections:[],suggestion:'舊建議'}
   })
 })
 console.log(checks,'checks passed')
}finally{await env.cleanup()}
