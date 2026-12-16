// tick-left.js — the set number on the left is the ONLY way to finish a set, and it opens the set sheet (rest-pause.js: reps, optional rest-pause rounds).
// A set can be started only when the sets before it are done; tapping a done set edits its rounds (or clears it).
// Classic script: shares globals with the other files in /js (load order is set in index.html).
Object.assign(EN,{"ทำเซ็ต":"Do set","ก่อน":"first","ยกเลิกเซ็ตนี้":"Clear this set"});
(()=>{
const box=document.getElementById("exs");if(!box)return;
const cards=()=>[...box.querySelectorAll(":scope>.ex")];
const rowsFor=n=>{const card=n.closest("#exs>.ex"),e=card&&sessEx()[cards().indexOf(card)];return e?{card,e,rows:(draft.ex||{})[e.id]||[]}:null};
function press(n){const c=rowsFor(n);if(!c)return;const i=+n.dataset.i,r=c.rows[i];if(!r||typeof window.openRestPause!=="function")return;
  const first=c.rows.findIndex(x=>!x.ok);
  if(r.ok){window.openRestPause(c.card,c.e,i,Array.isArray(r.mini)&&r.mini.length>1?r.mini:+r.reps>0?[+r.reps]:[]);return}
  if(i!==first){toast(`${t("ทำเซ็ต")} ${first+1} ${t("ก่อน")}`);return}
  window.openRestPause(c.card,c.e,i)}
function sync(){box.querySelectorAll(".sets.st-d .st-num").forEach(n=>{const c=rowsFor(n);if(!c)return;const i=+n.dataset.i,r=c.rows[i];if(!r)return;
  const first=c.rows.findIndex(x=>!x.ok);n.classList.toggle("done",!!r.ok);n.classList.toggle("locked",!r.ok&&i!==first);
  n.setAttribute("aria-checked",r.ok?"true":"false");n.setAttribute("aria-disabled",!r.ok&&i!==first?"true":"false")})}
function wire(){box.querySelectorAll(".sets.st-d").forEach(sets=>sets.querySelectorAll(".st-num").forEach((n,i)=>{
  if(n.dataset.tl)return;n.dataset.tl=1;n.dataset.i=i;n.setAttribute("role","checkbox");n.tabIndex=0;n.setAttribute("aria-label",`${t("เซ็ต")} ${i+1}`);
  n.addEventListener("click",()=>press(n));n.addEventListener("keydown",e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();press(n)}})}));sync()}
const mo=new MutationObserver(()=>{mo.disconnect();try{wire()}finally{mo.observe(box,{childList:true,subtree:true})}});
mo.observe(box,{childList:true,subtree:true});wire();
document.addEventListener("change",e=>{if(e.target&&e.target.closest&&e.target.closest(".ls-n"))sync()});   // after the app's own tick handler
})();
