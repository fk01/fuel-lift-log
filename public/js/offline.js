// offline.js — opening the app without a connection (switch "offline"): tells the service worker (sw.js) when to keep the app on this phone, and says it when a picture is not here.
// Classic script: shares globals with the other files in /js (load order is set in index.html; loads right before account.js).
Object.assign(EN,{"ยังไม่มีภาพท่านี้ในเครื่อง":"This picture is not on your phone yet","ต่อเน็ตแล้วเปิดดูครั้งหนึ่ง ครั้งต่อไปดูได้เลย":"Open it once with a connection, then it is here next time"});
const swSend=m=>{try{const c="serviceWorker" in navigator&&navigator.serviceWorker.controller;if(c)c.postMessage(m)}catch(e){}};
// the clips of the person's own programs. The catalog says which clip an exercise has, so it must be here first
const myClips=()=>{const s=navigator.connection;if(s&&s.saveData)return[];return[...new Set(Object.values(PROGS).flatMap(p=>p&&p.ex||[]).map(e=>{try{return gifOf(EXLIB.find(q=>q.id===e.id)||e)}catch(x){return""}}).filter(g=>g&&g.startsWith("/ex/")))]};
let keepOn=false;
// asked once per opening, when the server said who is signed in: after the page itself is done
function offlineKeep(){if(!("serviceWorker" in navigator))return;const on=feat("offline");keepOn=on&&!!ME;
  if(!on)navigator.serviceWorker.ready.then(()=>swSend({offline:"off"})).catch(()=>{});
  else if(ME)setTimeout(()=>{loadCat();let n=0;const w=setInterval(()=>{if(!CAT&&++n<20)return;clearInterval(w);swSend({offline:"on",clips:myClips()})},500)},4000)}
// a program made just now is there tonight too
document.addEventListener("visibilitychange",()=>{if(document.hidden&&keepOn&&CAT&&!leaving&&navigator.onLine!==false)swSend({offline:"on",clips:myClips()})});
// opened without a connection and nobody signed in on this phone: the sign-in screen, not an empty app. Back online → ask again who it is
function offlineOut(){if(!feat("offline")||localUid())return false;showLogin();window.addEventListener("online",()=>location.reload(),{once:true});return true}
/* ---------- a clip that is not on this phone ---------- */
document.addEventListener("error",ev=>{const i=ev.target;if(!i||i.tagName!=="IMG"||!/^\/ex\//.test(i.getAttribute("src")||""))return;
  if(i.classList.contains("how-gif")){const d=document.createElement("div");d.className="no-clip";d.innerHTML=`<span>${t("ยังไม่มีภาพท่านี้ในเครื่อง")}</span><small>${t("ต่อเน็ตแล้วเปิดดูครั้งหนึ่ง ครั้งต่อไปดูได้เลย")}</small>`;i.replaceWith(d)}
  else if(i.closest("#rest-gif")){i.hidden=true;i.removeAttribute("src");const R=document.getElementById("rest").classList;R.add("photo","rv-a");R.remove("rv-b")}   // resting: as for an exercise that has no clip (rest-ui.js)
  else i.style.visibility="hidden"},true);   // small pictures: the empty tile, not a broken-image sign
