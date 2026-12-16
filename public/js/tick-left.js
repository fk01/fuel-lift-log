// tick-left.js — the set number on the left is the ONLY way to finish a set, and it opens Rest-pause (rest-pause.js).
// A set can be started only when the sets before it are done; tapping a done set edits its rounds (or clears it).
// Classic script: shares globals with the other files in /js (load order is set in index.html).
Object.assign(EN,{"ทำเซ็ต":"Do set","ก่อน":"first","ยกเลิกเซ็ตนี้":"Clear this set","เซ็ตถัดไปแบบ Rest-pause":"Next set as rest-pause"});
// WG_SETTAP: "a" = tap opens the set sheet (reps + optional rest-pause rounds); "b" = tap saves the row as it is, ⚡ in the bar opens rest-pause
const setTap=()=>window.WG_SETTAP==="b"?"b":"a";
(()=>{
const box=document.getElementById("exs");if(!box)return;
const cards=()=>[...box.querySelectorAll(":scope>.ex")];
const rowsFor=n=>{const card=n.closest("#exs>.ex"),e=card&&sessEx()[cards().indexOf(card)];return e?{card,e,rows:(draft.ex||{})[e.id]||[]}:null};
function press(n){const c=rowsFor(n);if(!c)return;const i=+n.dataset.i,r=c.rows[i];if(!r||typeof window.openRestPause!=="function")return;
  const first=c.rows.findIndex(x=>!x.ok);
  if(r.ok){window.openRestPause(c.card,c.e,i,Array.isArray(r.mini)&&r.mini.length>1?r.mini:+r.reps>0?[+r.reps]:[]);return}
  if(i!==first){toast(`${t("ทำเซ็ต")} ${first+1} ${t("ก่อน")}`);return}
  if(setTap()==="b"&&typeof window.quickSet==="function"){window.quickSet(c.card,c.e,i);return}
  window.openRestPause(c.card,c.e,i)}
const bolt='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6z" fill="currentColor"/></svg>';
// option B: ⚡ in the set bar = log the next open set as rest-pause
function rpBtn(){box.querySelectorAll(":scope>.ex").forEach(card=>{const bar=card.querySelector(".ls-bar");if(!bar)return;let b=bar.querySelector(".ls-rpx");
  if(setTap()!=="b"){if(b)b.remove();return}
  if(!b){b=document.createElement("button");b.type="button";b.className="ls-rpx";b.innerHTML=`${bolt}<span>Rest-pause</span>`;b.setAttribute("aria-label",t("เซ็ตถัดไปแบบ Rest-pause"));
    b.addEventListener("click",()=>{const n=[...card.querySelectorAll(".sets.st-d .st-num")].find(x=>!x.classList.contains("done"));const c=n&&rowsFor(n);if(!c)return;const i=c.rows.findIndex(x=>!x.ok);if(i>=0)window.openRestPause(c.card,c.e,i,null,{rp:true})});
    const add=bar.querySelector(".ls-add");add?add.after(b):bar.appendChild(b)}})}
function sync(){box.querySelectorAll(".sets.st-d .st-num").forEach(n=>{const c=rowsFor(n);if(!c)return;const i=+n.dataset.i,r=c.rows[i];if(!r)return;
  const first=c.rows.findIndex(x=>!x.ok);n.classList.toggle("done",!!r.ok);n.classList.toggle("locked",!r.ok&&i!==first);
  n.setAttribute("aria-checked",r.ok?"true":"false");n.setAttribute("aria-disabled",!r.ok&&i!==first?"true":"false")})}
function wire(){box.querySelectorAll(".sets.st-d").forEach(sets=>sets.querySelectorAll(".st-num").forEach((n,i)=>{
  if(n.dataset.tl)return;n.dataset.tl=1;n.dataset.i=i;n.setAttribute("role","checkbox");n.tabIndex=0;n.setAttribute("aria-label",`${t("เซ็ต")} ${i+1}`);
  n.addEventListener("click",()=>press(n));n.addEventListener("keydown",e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();press(n)}})}));sync();rpBtn()}
const mo=new MutationObserver(()=>{mo.disconnect();try{wire()}finally{mo.observe(box,{childList:true,subtree:true})}});
mo.observe(box,{childList:true,subtree:true});wire();
document.addEventListener("change",e=>{if(e.target&&e.target.closest&&e.target.closest(".ls-n"))sync()});   // after the app's own tick handler
})();
