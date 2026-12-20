import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js'
import {getAuth,GoogleAuthProvider,onAuthStateChanged,signInWithPopup,signOut} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js'
import {getFirestore,doc,collection,getDocFromServer,getDocsFromServer,query,where,
  serverTimestamp,setDoc,deleteDoc,writeBatch,runTransaction} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js'

const app=initializeApp({
  apiKey: "AIzaSyB1DAYUJYIAd8YgtSVa4mZeCD9lDyuo6wo",
  authDomain: "biology-textbook-7c0b9.firebaseapp.com",
  projectId: "biology-textbook-7c0b9",
  storageBucket: "biology-textbook-7c0b9.firebasestorage.app",
  messagingSenderId: "79462700121",
  appId: "1:79462700121:web:8473113da374d030bd0d48"
    })
const db=getFirestore(app), auth=getAuth(app)
export const watch=fn=>onAuthStateChanged(auth,fn)
export const login=()=>signInWithPopup(auth,new GoogleAuthProvider().setCustomParameters({prompt:'select_account'}))
export const logout=()=>signOut(auth)
export const ref=path=>doc(db,path), now=serverTimestamp
export const batch=()=>writeBatch(db), write=(path,data)=>setDoc(ref(path),data)
export const remove=path=>deleteDoc(ref(path))
export const read=async path=>(await getDocFromServer(ref(path))).data()
export async function rows(path,filter=[]){
  const q=query(collection(db,path),...filter.map(([k,v])=>where(k,'==',v)))
  return (await getDocsFromServer(q)).docs.map(d=>({...d.data(),id:d.id}))
}
export const year=()=>{
  const d=new Date(Date.now()+8*3600000)
  return String(d.getUTCFullYear()-1911-(d.getUTCMonth()<7?1:0))
}
export const randomKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(20)),x=>x.toString(16).padStart(2,'0')).join('')
export const schoolPath=s=>'bioSchools/'+s
export const roomPath=(s,c)=>schoolPath(s)+'/classes/'+c
export const memberPath=(y,u)=>'bioYears/'+y+'/members/'+u
export const seatPath=(s,c,n)=>roomPath(s,c)+'/seats/'+n
export const invitePath=t=>'bioInvites/'+t
export const answers=(s,c,unit)=>roomPath(s,c)+'/units/'+unit+'/answers'
export const selfPath=(uid,unit)=>'artifacts/bio-textbook-v1/users/'+uid+'/unit_records/'+unit
async function allowed(key){
  try {await read('bioGate/'+key);return true}
  catch(e){if(e.code==='permission-denied')return false; throw e}
}
// 規則未發布或仍全開時，班級模式維持關閉。真正的授權由 Firestore 判斷。
export async function ready(){return await allowed('classV1') && !await allowed('closed')}
export async function access(user){
  if(await allowed('owner'))return {admin:true}
  if(!user.email || user.email.includes('/'))return null
  return await read('bioStaff/'+user.email)
}
export async function enroll(uid,token,invite,n){
  const {school,group,year,number,label}=invite
  if(!invite.seats.includes(n))throw Error('請選擇有效座號。')
  const b=batch()
  // 只能成對建立，不可更新既有綁定，也不開放學生查詢其他人的座號。
  b.set(ref(memberPath(year,uid)),{school,group,year,number,label,seat:n,token})
  b.set(ref(seatPath(school,group,n)),{year,owner:uid})
  return b.commit()
}
export async function release(school,group,n,expected){
  return runTransaction(db,async tx=>{
    const key=ref(seatPath(school,group,n)), current=(await tx.get(key)).data()
    if(!current || current.owner!==expected)throw Error('綁定已變更，請重新整理。')
    tx.delete(key)
    tx.delete(ref(memberPath(current.year,current.owner)))
  })
}
export function explain(e){
  if(e.code==='auth/popup-closed-by-user')return '已取消登入。'
  if(e.code==='auth/popup-blocked')return '請用瀏覽器開啟網頁，允許 Google 登入彈出視窗。'
  if(e.code==='permission-denied')return '沒有此操作權限，請重新整理或聯絡授課老師。'
  if(e.code)return '連線或操作未完成，請確認網路後重試。'
  return e.message || '操作未完成。'
}
