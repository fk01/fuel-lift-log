// tick-left.js — the set number on the left is the ONLY way to finish a set, and it opens the set sheet (rest-pause.js: reps, optional rest-pause rounds).
// A set can be started only when the sets before it are done; tapping a done set edits its rounds (or clears it).
// Classic script: shares globals with the other files in /js (load order is set in index.html).
// Mock tab 75: the card shows each set as one plain line "77.5 kg × 6" (no − / + pills); tapping the line = tapping the number. Weight changes live in the set sheet and on the rest screen (rest-adjust.js).
Object.assign(EN,{"ทำเซ็ต":"Do set","ก่อน":"first","ยกเลิกเซ็ตนี้":"Clear this set"});
(()=>{
const box=document.getElementById("exs");if(!box)return;
const cards=()=>[...box.querySelectorAll(":scope>.ex")];
const rowsFor=n=>{const card=n.closest("#exs>.ex"),e=card&&sessEx()[cards().indexOf(card)];return e?{card,e,rows:(draft.ex||{})[e.id]||[]}:null};
function press(n){const c=rowsFor(n);if(!c)return;const i=+n.dataset.i,r=c.rows[i];if(!r||typeof window.openRestPause!=="function")return;
  const first=c.rows.findIndex(x=>!x.ok),myo=(isMyo(c.e)||r.myo)&&typeof window.openMyo==="function";
  if(myo&&(r.ok||i===first)){window.openMyo(c.card,c.e,i);return}
  if(r.ok){window.openRestPause(c.card,c.e,i,Array.isArray(r.mini)&&r.mini.length>1?r.mini:+r.reps>0?[+r.reps]:[]);return}
  if(i!==first){toast(`${t("ทำเซ็ต")} ${first+1} ${t("ก่อน")}`);return}
  window.openRestPause(c.card,c.e,i)}
// the set's line: the row's own kg / reps boxes (value, else their greyed suggestion)
function valOf(n,c,i){const id=CSS.escape(c.e.id),kb=c.card.querySelector(`#kg-${id}-${i}`),rb=c.card.querySelector(`#rp-${id}-${i}`),u=unitOf(c.e);
  // a blank weight shows what the sheet will start from (rest-pause.js ensureKg): the set before it, else the greyed suggestion
  const prev=kb&&kb.value===""?c.rows.slice(0,i).reverse().find(q=>+q.kg>0):null;
  const kg=kb?(kb.value!==""?kb.value:prev?String(toDisp(prev.kg,u)):/\d/.test(kb.placeholder||"")?kb.placeholder:""):"",rp=rb?(rb.value!==""?(c.rows[i].myo?repTxt(c.rows[i]):rb.value):isMyo(c.e)?repsTxt(c.e):rb.placeholder||""):"";
  return {kg,rp,u,typed:!!(rb&&rb.value!==""),kgTyped:!!(kb&&kb.value!=="")}}
function sync(){box.querySelectorAll(".sets.st-d .st-num").forEach(n=>{const c=rowsFor(n);if(!c)return;const i=+n.dataset.i,r=c.rows[i];if(!r)return;
  const first=c.rows.findIndex(x=>!x.ok);n.classList.toggle("done",!!r.ok);n.classList.toggle("locked",!r.ok&&i!==first);
  n.setAttribute("aria-checked",r.ok?"true":"false");n.setAttribute("aria-disabled",!r.ok&&i!==first?"true":"false");
  const v=n.nextElementSibling&&n.nextElementSibling.classList.contains("st-val")?n.nextElementSibling:null;if(!v)return;
  const {kg,rp,u,typed,kgTyped}=valOf(n,c,i),reps=t("ครั้ง_pm").replace(/_pm$/,"");
  v.classList.toggle("done",!!r.ok);v.classList.toggle("locked",!r.ok&&i!==first);v.classList.toggle("now",!r.ok&&i===first);
  const h=`<span class="sv-kg${kgTyped||r.ok?"":" sv-ph"}"><b>${kg!==""?esc(kg):"–"}</b> ${esc(u)}</span><span class="sv-x">×</span><span class="sv-rp${typed||r.ok?"":" sv-ph"}"><b>${rp!==""?esc(rp):"–"}</b> ${esc(reps)}</span>`;if(v.innerHTML!==h)v.innerHTML=h;   // only on change: rest-pause.js observes the same box (no observer ping-pong)
  v.setAttribute("aria-label",`${t("เซ็ต")} ${i+1} · ${kg!==""?kg:"–"} ${u} × ${rp!==""?rp:"–"} ${reps}`)})}
function wire(){box.querySelectorAll(".sets.st-d").forEach(sets=>sets.querySelectorAll(".st-num").forEach((n,i)=>{
  if(n.dataset.tl)return;n.dataset.tl=1;n.dataset.i=i;n.setAttribute("role","checkbox");n.tabIndex=0;n.setAttribute("aria-label",`${t("เซ็ต")} ${i+1}`);
  n.addEventListener("click",()=>press(n));n.addEventListener("keydown",e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();press(n)}});
  const v=document.createElement("button");v.type="button";v.className="st-val";v.addEventListener("click",()=>press(n));n.after(v)}));sync()}
const mo=new MutationObserver(()=>{mo.disconnect();try{wire()}finally{mo.observe(box,{childList:true,subtree:true})}});
mo.observe(box,{childList:true,subtree:true});wire();
document.addEventListener("change",e=>{if(e.target&&e.target.closest&&e.target.closest(".ls-n"))sync()});   // after the app's own tick handler
box.addEventListener("input",()=>sync());   // weight / reps written from the sheet or the rest screen
})();
