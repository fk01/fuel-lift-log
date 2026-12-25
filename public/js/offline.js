// offline.js — opening the app without a connection (switch "offline"): tells the service worker (sw.js) when to keep the app on this phone, and says it when a picture is not here.
// Classic script: shares globals with the other files in /js (load order is set in index.html; loads right before account.js).
Object.assign(EN,{"ยังไม่มีภาพท่านี้ในเครื่อง":"This picture is not on your phone yet","ต่อเน็ตแล้วเปิดดูครั้งหนึ่ง ครั้งต่อไปดูได้เลย":"Open it once with a connection, then it is here next time"});
const SW="serviceWorker" in navigator&&navigator.serviceWorker;
// the worker of this page; none yet (first visit, forced reload) → as soon as there is one
const swSend=m=>{if(!SW)return;try{if(SW.controller)SW.controller.postMessage(m);else SW.ready.then(r=>r.active&&r.active.postMessage(m)).catch(()=>{})}catch(e){}};
if(SW)window.addEventListener("load",()=>{if(SW.controller)swSend({offline:"up"})});
// the clips of the person's own programs. The catalog says which clip an exercise has, so it must be here first
const myClips=()=>{const s=navigator.connection;if(s&&s.saveData)return[];return[...new Set(Object.values(PROGS).flatMap(p=>p&&p.ex||[]).map(e=>{try{return gifOf(EXLIB.find(q=>q.id===e.id)||e)}catch(x){return""}}).filter(g=>g&&g.startsWith("/ex/")))]};
let keepOn=null,keepT=0;   // keepOn = whose app is kept
const keepNow=()=>{if(keepOn&&ME&&ME.id===keepOn&&!leaving&&CAT&&CAT.length)swSend({offline:"on",clips:myClips()})};
// asked once per opening, when the server said who is signed in: after the page itself is done
function offlineKeep(){if(!SW)return;const on=feat("offline");keepOn=on&&ME?ME.id:null;clearInterval(keepT);
  if(!on)swSend({offline:"off"});
  else if(ME)setTimeout(()=>{loadCat();let n=0;keepT=setInterval(()=>{if(!(CAT&&CAT.length)&&++n<20)return;clearInterval(keepT);keepNow()},500)},4000)}
// signed out, another account, or the account deleted: the clips say what somebody trains
function offlineWipe(){clearInterval(keepT);swSend({offline:"out"});try{caches.delete("clips-1").catch(()=>{})}catch(e){}}
// a program made just now is there tonight too
document.addEventListener("visibilitychange",()=>{if(document.hidden&&navigator.onLine!==false)keepNow()});
// the worker that was here before is replaced by a new one: that one has not been told yet
if(SW)SW.addEventListener("controllerchange",()=>{if(keepOn)setTimeout(keepNow,1000)});
// opened without a connection and nobody signed in on this phone: the sign-in screen, not an empty app. Asked again later who it is
function offlineOut(){if(!feat("offline")||localUid())return false;showLogin();
  const again=async()=>{try{const st=await acctStatus();if(st.me&&!leaving)location.reload();else clearInterval(w)}catch(e){}},w=setInterval(again,15000);window.addEventListener("online",again);return true}
/* ---------- a clip that is not on this phone ---------- */
document.addEventListener("error",ev=>{const i=ev.target;if(!feat("offline")||!i||i.tagName!=="IMG"||!/^\/ex\//.test(i.getAttribute("src")||""))return;
  if(i.classList.contains("how-gif")){const d=document.createElement("div");d.className="no-clip";d.innerHTML=`<span>${t("ยังไม่มีภาพท่านี้ในเครื่อง")}</span><small>${t("ต่อเน็ตแล้วเปิดดูครั้งหนึ่ง ครั้งต่อไปดูได้เลย")}</small>`;i.replaceWith(d)}
  else if(i.closest("#rest-gif")){i.hidden=true;i.removeAttribute("src");const R=document.getElementById("rest").classList;R.add("photo","rv-a");R.remove("rv-b")}   // resting: as for an exercise that has no clip (rest-ui.js)
  else i.style.visibility="hidden"},true);   // small pictures: the empty tile, not a broken-image sign
