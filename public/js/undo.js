// undo.js — every save the user makes can be undone: save() reports the previous value of each key it writes;
// writes from one tap are grouped, and an "Undo" bar restores them all (memory + storage, then syncs).
// Classic script: shares globals with the other files in /js (load order is set in index.html).
const UNDO_SET={gymlog:v=>logs=v,mealcheck:v=>food=v,progs:v=>PROGS=v,locs:v=>LOCS=v,exlib:v=>EXLIB=v,body:v=>BODY=v,dayplan:v=>dayPlan=v,
  daykind:v=>dayKind=v,locday:v=>locDay=v,daymode:v=>dayModeS=v,gymdraft:v=>draft=v,mealplan:v=>{MP=v;mpApply()},rech:v=>REC_USER=v||{},profile:v=>PROFILE=v,sched:v=>SCHED=v,restcfg:v=>restCfg=v,unit:v=>unit=v==="lb"?"lb":"kg"};
// keys that alone are routine (ticking a set / a meal is undone by tapping again) — no Undo bar for them
const UNDO_QUIET=new Set(["gymdraft","mealcheck","daymode","locday","daykind","restcfg","unit"]);
const UNDO_VIEW=new Set(["daymode","locday","daykind"]);   // screen state, not data — never rolled back
let undoGrp=null,undoLast=null,undoBusy=false,userAt=0,undoMsg="",undoMs=2500;   // undoMs: how long the next Undo bar stays
// make the current tap's group show the Undo bar even if it only touched quiet keys (e.g. discarding a workout)
function undoLoud(msg){undoMsg=msg||"";if(undoGrp)undoGrp.loud=true}
["pointerdown","keydown","change"].forEach(e=>document.addEventListener(e,()=>{userAt=Date.now()},true));
function undoNote(k,prev){if(undoBusy||!(k in UNDO_SET)||UNDO_VIEW.has(k)||Date.now()-userAt>2500)return;
  if(!undoGrp){undoGrp=new Map();setTimeout(undoShow,0)}if(!undoGrp.has(k))undoGrp.set(k,prev)}
function undoShow(){const g=undoGrp;undoGrp=null;if(!g||!g.loud&&![...g.keys()].some(k=>!UNDO_QUIET.has(k)||(k==="mealcheck"&&foodLogChanged(g.get(k)))))return;
  undoLast=g;g.after={};[...g.keys()].forEach(k=>{try{g.after[k]=localStorage.getItem(k)}catch(e){}});let b=document.getElementById("undo-bar");
  if(!b){b=document.createElement("div");b.id="undo-bar";b.className="undo-bar";b.innerHTML=`<span></span><button class="btn sm" data-undo></button>`;document.body.appendChild(b);
    b.querySelector("[data-undo]").addEventListener("click",undoRun)}
  b.querySelector("span").textContent=undoMsg||"✓ "+t("บันทึกแล้ว");undoMsg="";b.querySelector("[data-undo]").textContent="↺ "+t("เลิกทำ");b.classList.toggle("with-undo",undoMs>2500);b.hidden=false;   // the button itself shows only for big changes
  clearTimeout(b._t);b._t=setTimeout(()=>{b.hidden=true;undoLast=null},undoMs);undoMs=2500}
// a food-log entry added / edited / removed (not just a tick) is worth an Undo bar
function foodLogChanged(prevRaw){try{const a=JSON.parse(prevRaw||"{}")[DAY]||{},b=food[DAY]||{};return JSON.stringify([a.log||[],a.tags||{}])!==JSON.stringify([b.log||[],b.tags||{}])}catch(e){return false}}
// what came in from another phone since the tap stays: only what this tap changed goes back
function undoOnly(k,was,afterRaw){let aft=null;try{aft=JSON.parse(afterRaw)}catch(e){}if(!aft)return was;
  if(k==="mealcheck"){const o={...food};new Set([...Object.keys(was),...Object.keys(aft)]).forEach(d=>{if(SM.same(was[d],aft[d]))return;const id="f-"+d,{date,...r}=SM.doc(id,{date:d,...aft[d]},{date:d,...was[d]},{date:d,...food[d]}).v;o[d]={done:{},tags:{},...r}});return o}
  if(k==="body")return SM.doc("body",{list:aft},{list:was||[]},{list:BODY}).v.list;
  if(k!=="gymlog"&&TAB_KEYS[k]){const p=TAB_KEYS[k],now=p==="draft"?draft:localSettings()[p];if(SM.same(now,aft))return was;if(was==null)return now;   // same program changed on the other phone since: theirs stays
    return SM.doc("settings",{[p]:aft},{[p]:was,progsRev:0},{[p]:now,progsRev:1}).v[p]}
  if(k!=="gymlog")return was;
  const m=x=>Object.fromEntries(x.map(l=>[logId(l),l])),W=m(was),A=m(aft),out=m(logs);
  new Set([...Object.keys(W),...Object.keys(A)]).forEach(id=>{if(SM.same(W[id],A[id]))return;if(W[id])out[id]=W[id];else{delete out[id];logGone(id)}});
  return Object.values(out).sort((a,b)=>a.date.localeCompare(b.date))}
function undoRun(){const g=undoLast;undoLast=null;document.getElementById("undo-bar").hidden=true;if(!g)return;undoBusy=true;
  try{g.forEach((raw,k)=>{let v=null;try{v=JSON.parse(raw)}catch(e){}if(v==null)v=k==="gymlog"||k==="body"||k==="exlib"?[]:k==="mealplan"||k==="locs"||k==="sched"||k==="profile"?null:k==="unit"?"kg":{};if(k==="gymdraft"&&(v.fromHist||v.day&&draft.day&&v.day!==draft.day))stashDraft();   // a workout of another day (or the one that came back after a history edit) is put aside, never written over; a second one of the same day is what Undo takes back
    v=undoOnly(k,v,g.after&&g.after[k]);
    UNDO_SET[k](v);save(k,v)});
    if(g.has("mealcheck"))food[TODAY]=food[TODAY]||{done:{},tags:{}};
    if(g.has("gymdraft")){if(!draft.fromHist&&draft.day){const s=dayStash[draft.day];if(s&&s.draft.prog===draft.prog){delete dayStash[draft.day];stashKeep()}}   // the same workout is open again: no second copy
      if(draft.prog&&PROGS[draft.prog]&&draftWork(draft)){cur=draft.prog;picked=true;chosen=true;setDayMode("train")}else if(!PROGS[cur])cur=nextProg()}
    renderAll()}catch(e){}undoBusy=false;toast("↺ "+t("เลิกทำแล้ว"))}
Object.assign(EN,{"ทิ้งแล้ว":"Discarded","เลิกทำ":"Undo","เลิกทำแล้ว":"Undone"});
// re-rendering Today empties and refills the list; keep the reader where they were unless code asked for the top
{const rg=renderGym;renderGym=function(){const w=appScroll(),y=w?w.scrollTop:0;rg.apply(this,arguments);if(curView==="home")try{renderHome()}catch(e){}if(w&&!scrollReset&&y&&Math.abs(w.scrollTop-y)>2)w.scrollTop=y}}
