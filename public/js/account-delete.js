// account-delete.js — More › account: delete my account for good, and clean up a phone whose account is gone.
// Classic script: shares globals with the other files in /js; loads after account.js and before app.js (index.html).
Object.assign(EN,{"ลบบัญชี":"Delete account","ลบข้อมูลทั้งหมดถาวร":"Deletes all your data for good","ยังปิดอยู่ ติดต่อผู้ดูแลแอป":"Not open yet. Ask the person who runs the app","บัญชีดูแลแอป ลบในแอปไม่ได้":"This account runs the app and can't be deleted here",
  "ข้อมูลนี้จะหายจากทุกเครื่อง และเอากลับไม่ได้":"This goes from every device and can't be brought back","ประวัติเทรน":"Workouts","บันทึกการกิน":"Food log","โปรแกรมและแผนอาหาร":"Programs and meal plan","ทั้งหมด":"All","ไม่ลบ":"Keep","ลบถาวร":"Delete for good",
  "ลบบัญชีแล้ว":"Account deleted","ข้อมูลทั้งหมดถูกลบออกแล้ว":"All your data is gone","ยังลบไม่ได้ เช็กเน็ตแล้วลองใหม่":"Not deleted yet. Check your internet and try again","ตอนนี้ลบบัญชีไม่ได้ ติดต่อผู้ดูแลแอป":"Accounts can't be deleted right now. Ask the person who runs the app"});
/* ---- the row in the account menu: ME.del comes from the server, which also checks it again ---- */
function delRow(){if(!ME||!ME.del)return"";const ic=`<span class="mi">${licon("trash")}</span>`,txt=s=>`<span class="mt"><b>${t("ลบบัญชี")}</b><small>${t(s)}</small></span>`;
  return ME.del==="on"?`<button class="menu-row warn" data-acct-del>${ic}${txt("ลบข้อมูลทั้งหมดถาวร")}<span class="mc">›</span></button>`
    :`<div class="menu-row warn" data-acct-nodel style="cursor:default">${ic}${txt(ME.del==="owner"?"บัญชีดูแลแอป ลบในแอปไม่ได้":"ยังปิดอยู่ ติดต่อผู้ดูแลแอป")}</div>`}
/* ---- the sheet: what goes, a word to type, then one request ---- */
function openDelAcct(){const word=lang==="th"?"ลบบัญชี":"DELETE",w=logs.length,d=Object.keys(food).filter(k=>SM.canon(food[k],true)).length;
  openGen(t("ลบบัญชี"),`<div class="da"><p>${t("ข้อมูลนี้จะหายจากทุกเครื่อง และเอากลับไม่ได้")}</p>
    <ul><li><span>${t("ประวัติเทรน")}</span><b>${lang==="th"?w+" ครั้ง":w}</b></li><li><span>${t("บันทึกการกิน")}</span><b>${lang==="th"?d+" วัน":d+(d===1?" day":" days")}</b></li><li><span>${t("โปรแกรมและแผนอาหาร")}</span><b>${t("ทั้งหมด")}</b></li></ul>
    <label for="da-in">${lang==="th"?`พิมพ์ ${word} เพื่อยืนยัน`:`Type ${word} to confirm`}</label><input id="da-in" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-describedby="da-err">
    <p class="da-err" id="da-err" role="alert" hidden></p>
    <div class="da-bt"><button type="button" data-keep>${t("ไม่ลบ")}</button><button type="button" data-go disabled>${t("ลบถาวร")}</button></div></div>`,b=>{
    const i=b.querySelector("#da-in"),go=b.querySelector("[data-go]"),keep=b.querySelector("[data-keep]"),err=b.querySelector("#da-err");let busy=false;
    const ready=()=>{go.disabled=busy||i.value.trim().toUpperCase()!==word};
    i.addEventListener("input",()=>{err.hidden=true;ready()});keep.addEventListener("click",closeGen);
    go.addEventListener("click",async()=>{if(busy)return;busy=true;ready();keep.disabled=i.disabled=true;go.setAttribute("aria-busy","true");err.hidden=true;
      const r=await deleteAcct();if(r==="gone")return;
      busy=false;keep.disabled=i.disabled=false;go.removeAttribute("aria-busy");ready();
      if(r==="signin"){closeGen();needLogin=true;showLogin();return}
      const m=t(r==="refused"?"ตอนนี้ลบบัญชีไม่ได้ ติดต่อผู้ดูแลแอป":r==="often"?"ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่":"ยังลบไม่ได้ เช็กเน็ตแล้วลองใหม่");
      err.textContent=m;err.hidden=false;if(!err.getClientRects().length)toast(m)})})}   // the sheet was closed meanwhile
// → "gone" (the page starts over), "refused", "often", "signin" (signed out elsewhere, the account is still there), "failed". In the sync lane: no save is on its way while the account goes
const deleteAcct=()=>inLane(async()=>{const uid=ME&&ME.id;let r;
  try{r=await API.call("/api/me/delete",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({uid})})}catch(e){r={status:0}}
  if(r.status===200){await acctGone();return"gone"}
  if(await acctLost())return"gone";   // it did happen, only the answer got lost
  if(r.status===403&&r.j&&r.j.error==="other account"){leaving=true;location.reload();return"gone"}   // another tab signed in as somebody else
  return{401:"signin",403:"refused",429:"often"}[r.status]||"failed"});
/* ---- this phone's copy of a deleted account ---- */
// ask the server whether the account this phone holds was deleted (here or on another phone). Only a clear yes removes anything
async function acctLost(){if(leaving||!localUid())return false;let st;try{st=await acctStatus()}catch(e){return false}
  if(!st.gone||leaving)return false;ME=st.me;await acctGone();return true}
// everything of that person leaves this browser: saved data, own background photo, reminders. Then the page starts again
async function acctGone(){leaving=true;
  const soon=p=>Promise.race([p.catch(()=>{}),new Promise(r=>setTimeout(r,3000))]);   // never stuck on a browser that does not answer
  await Promise.all([soon((async()=>{const g=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration(),s=g&&g.pushManager&&await g.pushManager.getSubscription();if(s)await s.unsubscribe()})()),
    soon(new Promise((ok,no)=>{const q=indexedDB.open("wg-bg",1);q.onupgradeneeded=()=>q.result.createObjectStore("f");q.onerror=no;   // the photo of bg-picker.js
      q.onsuccess=()=>{const x=q.result.transaction("f","readwrite");x.objectStore("f").clear();x.oncomplete=ok;x.onerror=no}}))]);
  const other=ME&&ME.id!==localUid()?ME.id:null;wipeLocal(other);
  try{if(!other)localStorage.removeItem("uid");Object.keys(sessionStorage).forEach(k=>{if(k!=="tgwa"&&k!=="tginit")sessionStorage.removeItem(k)});   // those two only say "opened inside Telegram"
    if(!other)sessionStorage.setItem("acctgone","1")}catch(e){}
  location.reload()}
