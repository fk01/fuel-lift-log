// programs.js — workout programs, weekly schedule, program picker
// Classic script: shares globals with the other files in /js (load order is set in index.html).
/* ---------- GYM ---------- */
const DEFAULT_PROGS={
 push:{name:"Push A",sub:"อ. · อก ไหล่ + ต้นขาหน้า ขาหลัง",ex:[
  {id:"chest-press",n:"Chest Press Machine",z:"🔩",s:5,r:"5",alt:"pec-fly"},
  {id:"incline-db",n:"Incline Dumbbell Press",z:"🏋️",s:5,r:"5",main:1},
  {id:"db-shoulder-press",n:"Dumbbell Shoulder Press",z:"🏋️",s:5,r:"5",main:1},
  {id:"cable-lat-raise",n:"Cable Side Lateral Raise",z:"🔗",s:5,r:"5",main:1},
  {id:"cable-oh-tri",n:"Cable Overhead Triceps Extension",z:"🔗",s:5,r:"5",main:1},
  {id:"leg-ext",n:"Leg Extension",z:"🔩",s:3,r:"5"},
  {id:"leg-curl",n:"Leg Curl",z:"🔩",s:3,r:"5"}]},
 pull:{name:"Pull A",sub:"พ. · หลัง แขน + Squat แกนกลาง",ex:[
  {id:"lat-pulldown",n:"Lat Pulldown",z:"🔩",s:5,r:"5",main:1},
  {id:"wide-cable-row",n:"Lat Row",z:"🔗",s:5,r:"5",main:1},
  {id:"seated-cable-row",n:"Seated Cable Row",z:"🔗",s:5,r:"5",main:1},
  {id:"squat",n:"Squat",z:"🏋️",s:3,r:"5"},
  {id:"reverse-fly",n:"Reverse Peck Deck Fly",z:"🔩",s:5,r:"5"},
  {id:"machine-curl",n:"Machine Biceps Curl",z:"🔩",s:5,r:"5"},
  {id:"abdominal",n:"Crunch Machine (Abdominal Machine)",z:"🔩",s:5,r:"5"}]},
 push2:{name:"Push B",sub:"ส. · อก ไหล่ + น่อง ขาใน ขานอก",ex:[
  {id:"pec-fly",n:"Peck Deck Fly",z:"🔩",s:5,r:"5",alt:"chest-press"},
  {id:"incline-db",n:"Incline Dumbbell Press",z:"🏋️",s:5,r:"5",main:1},
  {id:"db-shoulder-press",n:"Dumbbell Shoulder Press",z:"🏋️",s:5,r:"5",main:1},
  {id:"cable-lat-raise",n:"Cable Side Lateral Raise",z:"🔗",s:5,r:"5",main:1},
  {id:"cable-oh-tri",n:"Cable Overhead Triceps Extension",z:"🔗",s:5,r:"5",main:1},
  {id:"seated-calf",n:"Seated Calf Raise",z:"🔩",s:3,r:"5"},
  {id:"hip-add",n:"Hip Adduction (Inner Thigh)",z:"🔩",s:3,r:"5"},
  {id:"hip-abd",n:"Hip Abduction (Outer Thigh)",z:"🔩",s:3,r:"5"}]},
 pull2:{name:"Pull B",sub:"อา. · หลัง แขน + Deadlift แกนกลาง",ex:[
  {id:"lat-pulldown",n:"Lat Pulldown",z:"🔩",s:5,r:"5",main:1},
  {id:"wide-cable-row",n:"Lat Row",z:"🔗",s:5,r:"5",main:1},
  {id:"seated-cable-row",n:"Seated Cable Row",z:"🔗",s:5,r:"5",main:1},
  {id:"deadlift",n:"Deadlift",z:"🏋️",g:"legs",s:3,r:"5"},
  {id:"reverse-fly",n:"Reverse Peck Deck Fly",z:"🔩",s:5,r:"5"},
  {id:"machine-curl",n:"Machine Biceps Curl",z:"🔩",s:5,r:"5"},
  {id:"woodchop",n:"Cable Wood Chop",z:"🔗",s:5,r:"5"}]},
};
/* ตารางสัปดาห์: จ.=วิ่ง 10K · อ.=Push A · พ.=Pull A · พฤ.=แบด · ศ.=พัก · ส.=Push B · อา.=Pull B (ขากระจายทุกวันเวท) */
const WEEK={1:"run",2:"push",3:"pull",4:"bad",6:"push2",0:"pull2"};
const SCHEME=4;
/* program name survives deleting the program: live program → name saved in a log → built-in default → readable key */
const progName=k=>{if(k==="free")return t("ออกแบบอิสระ");if(PROGS[k])return PROGS[k].name;const l=(typeof logs!=="undefined"?logs:[]).find(x=>x.prog===k&&x.pn);if(l)return l.pn;if(typeof DEFAULT_PROGS!=="undefined"&&DEFAULT_PROGS[k])return DEFAULT_PROGS[k].name;return k==="legs"?"Legs":String(k).replace(/^ai-/,"").replace(/-/g," ")};
// a saved workout's name: an easy or light session (easy-start.js) stands on the empty workout and carries its own
const logName=l=>(l.easy||l.light)&&l.pn||progName(l.prog);
// the running workout's name, the same way
const runName=()=>(draft.easy||draft.light||draft.fromHist&&cur==="free")&&draft.prog===cur&&draft.pn||(PROGS[cur]||{}).name||"";
let PROGS=load("progs",null)||JSON.parse(JSON.stringify(DEFAULT_PROGS));
function to5x5(){const keep={};Object.values(PROGS).forEach(p=>p.ex.forEach(e=>keep[e.id]=e));PROGS=JSON.parse(JSON.stringify(DEFAULT_PROGS));Object.values(PROGS).forEach(p=>p.ex.forEach(e=>{const o=keep[e.id];if(o){if(o.u)e.u=o.u;if(o.link)e.link=o.link}}))}
if(load("scheme",1)<SCHEME){to5x5();try{localStorage.setItem("progs",JSON.stringify(PROGS));localStorage.setItem("scheme",String(SCHEME))}catch(e){};var _clearDraft=true}
let unit=load("unit","kg");let editing=false;let editId=null;let picked=false;let chosen=false;   // chosen = a program card is selected; picked = workout started (steps 3 & 4 shown)
const LB=2.20462;
const toDisp=(kg,u)=>kg===""||kg==null?"":u!=="lb"?Math.round(kg*100)/100:Math.round(kg*LB*2)/2;
const fromDisp=(v,u)=>v===""?"":u!=="lb"?+v:Math.round(v/LB*1000)/1000;
function uOf(id){for(const p of Object.values(PROGS)){const e=p.ex.find(x=>x.id===id);if(e)return unitOf(e)}return "kg"}
function exName(id,l){if(l&&l.names&&l.names[id])return l.names[id];for(const p of Object.values(PROGS)){const e=(p.ex||[]).find(x=>x.id===id);if(e)return e.n}const x=(typeof EXLIB!=="undefined"&&EXLIB.find(q=>q.id===id))||(typeof logs!=="undefined"&&(logs.find(q=>q.names&&q.names[id])||{}).names||{})[id];return typeof x==="string"?x:x&&x.n?x.n:id}
let restCfg=load("restcfg",{});
// rest by movement, not by "main": heavy compounds 2:30, small isolation 1:00, everything else 1:30
const HEAVY=["chest-press","incline-db","db-shoulder-press","squat","deadlift","lat-pulldown","wide-cable-row","seated-cable-row"];
function restDefault(e){return HEAVY.includes(e.id)?150:["cable-lat-raise","seated-calf","woodchop","hip-abd","hip-add","abdominal"].includes(e.id)?60:90}
function restFor(e){return restCfg[e.id]??restDefault(e)}
function fmt(s){s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")}
let logs=load("gymlog",[]);           // [{date,prog,ex:{id:[{kg,reps}]}}]
let draft=load("gymdraft",{});
if(typeof _clearDraft!=="undefined"){draft={prog:draft.prog}}        // {prog, ex:{id:[{kg,reps,ok}]}}
// the program scheduled on ds: one at the current place first, else any place's
function planFor(ds){const ks=planKeys(ds);return ks.find(k=>locOf(PROGS[k])===curLoc)||ks[0]||null}
function nextProg(){if(DAY===TODAY&&typeof schedNext==="function"){const k=schedNext();if(k&&PROGS[k])return k}const wd=new Date(DAY+"T12:00:00").getDay();
  const ws=typeof weightsHere==="function"&&LOCS?weightsHere():Object.keys(PROGS);
  for(let i=0;i<7;i++){const k=ws.find(q=>daysOf(q).includes((wd+i)%7));if(k&&!(i===0&&logs.some(l=>l.date===DAY&&l.prog===k)))return k}
  return ws[0]||Object.keys(PROGS)[0]}
let cur=draft.prog&&PROGS[draft.prog]?draft.prog:nextProg();
const workoutLoc=()=>draft.fromHist?(draft.loc||locOf(PROGS[draft.prog])):curLoc;
function lastFor(id){for(let i=logs.length-1;i>=0;i--){if(logs[i].date>DAY||logs[i].light||logLoc(logs[i])!==workoutLoc())continue;/* a light day (about 10% less) is not what the next real one starts from */const s=logs[i].ex[id];if(s&&s.length)return{date:logs[i].date,sets:s}}return null}
function best(sets){return sets.reduce((m,s)=>Math.max(m,+s.kg||0),0)}
function renderProgs(){
  const pl=planFor(DAY);const box=document.getElementById("progs");box.innerHTML="";
  const hd=s=>{const d=document.createElement("div");d.className="pick-h";d.textContent=t(s);box.appendChild(d)};
  const L=hereLoc();
  (hasType(L,"gym")?weightsHere():[]).map(k=>[k,PROGS[k]]).forEach(([k,p])=>{
    const last=[...logs].reverse().find(l=>l.prog===k);
    const b=document.createElement("button");b.className="prog";b.id="p-"+k;b.setAttribute("aria-pressed",(picked||chosen)&&k===cur);
    const groups=[...new Set(p.ex.map(e=>groupName(groupOf(e))))].join(", "),open=false;
    b.classList.toggle("open",open);
    b.classList.add("row-card");b.innerHTML=`<span class="row-ic">${licon("dumbbell")}</span><span class="row-tx"><span class="pc-top"><b>${esc(p.name)}</b>${k===selProg()?`<span class="pill p-cyan">${t("วันนี้")}</span>`:""}</span>
      <small>${nU(p.ex.length,"ท่า")} · ${esc(groups)}</small>
      <small class="pc-when">${t("เล่นล่าสุด:")} ${last?thDate(last.date,{day:"numeric",month:"short"}):t("ยังไม่เคย")}</small></span><span class="pc-act"><span class="btn pc-go" role="button" tabindex="0" data-go>▶ ${t("เริ่ม")}</span><span class="pc-more" role="button" tabindex="0" aria-label="${t("แก้โปรแกรม")} ${esc(p.name)}">•••</span></span>
      <ul class="prog-ex"${open?"":" hidden"}>${p.ex.map((e,n)=>`<li><b class="no">${n+1}</b><em class="nm">${esc(e.z||"")} ${esc(e.n)}</em><span class="ss">${esc(planTxt(e))}</span><i class="mg">${groupName(groupOf(e))}</i></li>`).join("")}</ul>`;
    b.addEventListener("click",ev=>{if(ev.target.closest("[data-go]")){if(picked)return;try{chooseProg(k)}catch(e){}if(cur!==k)draft.ex={};cur=k;draft.prog=k;chosen=true;document.getElementById("start-w").click();return}if(ev.target.closest(".pc-more")){pmOnly=k;pmFromList=false;renderPM();document.getElementById("pm-modal").hidden=false;return}
      if(!picked){openSheet(k);return}
      if(!picked){if(chosen&&cur===k){chosen=false;renderGym();return}if(cur!==k){draft.ex={}}cur=k;draft.prog=k;chosen=true;save("gymdraft",draft);renderGym();setTimeout(()=>document.getElementById("start-row").scrollIntoView({behavior:smoothB(),block:"center"}),50);return}
      if(cur===k){cancelProg();return}draft.ex={};cur=k;draft.prog=k;save("gymdraft",draft);renderGym();setTimeout(()=>document.getElementById("step3").scrollIntoView({behavior:smoothB(),block:"start"}),50)});box.appendChild(b)});
  if(hasType(L,"cardio")){if(hasType(L,"gym"))hd("คาร์ดิโอ");
    cardioHere().forEach(k=>{const p=PROGS[k],v=cxGet(k);const b=document.createElement("button");b.className="prog cardio";b.setAttribute("aria-pressed",!!v);
      b.classList.add("row-card");b.innerHTML=`<span class="row-ic g">${esc(p.icon||"🏃")}</span><span class="row-tx"><span class="pc-top"><b>${esc(p.name)}</b>${k===pl&&!v?`<span class="pill p-cyan">${t("วันนี้")}</span>`:""}</span><small>${v?esc(cxTxt(k,v)):(+p.goal?`${t("เป้า")} ${+p.goal} km · `:"")+t(p.track==="dist"?"ใส่ระยะ / เวลา":"แตะเพื่อบันทึก")}</small></span><span class="pc-act">${v?"":`<span class="btn pc-go" role="button" tabindex="0" data-go>▶ ${t("เริ่ม")}</span>`}<span class="pc-more" role="button" tabindex="0" aria-label="${t("แก้โปรแกรม")} ${esc(p.name)}">•••</span></span>`;
      b.addEventListener("click",ev=>{if(ev.target.closest(".pc-more")&&!ev.target.closest("[data-go]")){openCardioEdit(k);return}openCardio(k)});box.appendChild(b)})}
  const ew=document.getElementById("empty-w");if(ew)ew.hidden=!hasType(L,"gym");
  const add=document.createElement("button");add.className="btn ghost sm prog-add";add.textContent="+ "+t("เพิ่มโปรแกรม");add.addEventListener("click",openAddProg);box.appendChild(add);
}

/* ---------- program sheet: tap a card → slide-up sheet with its exercises, Start and Edit (cards never move) ---------- */
let sheetK=null;
// sets per muscle group (biggest first) and a duration estimate
function groupSets(p){const m={};p.ex.forEach(e=>{const g=groupOf(e);m[g]=(m[g]||0)+(+e.s||3)});return Object.entries(m).sort((a,b)=>b[1]-a[1])}
// duration: per exercise, each set ≈ 40 s of work, the rest between sets (none after the last), ~1 min to set up / move on; nearest 5 min
function estMin(p){const sec=((p&&p.ex)||[]).reduce((a,e)=>{if(isMyo(e)){const c=myoCfg(e);return a+40+c.first+c.max*(c.reps*3+c.rest)+60}const s=Math.max(1,+e.s||3);let r=90;try{r=+restFor(e)||0}catch(_){}return a+s*40+(s-1)*r+60},0);return sec?Math.max(5,Math.round(sec/60/5)*5):0}
function openSheet(k){const p=PROGS[k];if(!p)return;sheetK=k;const last=[...logs].reverse().find(l=>l.prog===k);
  document.getElementById("sheet-body").innerHTML=`<div class="sheet-h"><b>${esc(p.name)}</b><small>${esc(t(p.sub||""))}</small>
    <small>${nU(p.ex.length,"ท่า")} · ~${estMin(p)} ${t("นาที")} · ${last?t("ล่าสุด")+" "+thDate(last.date,{day:"numeric",month:"short"}):t("ยังไม่เคยเล่น")}</small></div>
    <div class="sheet-body-fig">${bodySVG(...musUnion(p.ex),180)}</div>
    <div class="mgsum">${groupSets(p).map(([g,n])=>`<span><b>${n}</b> ${t("เซ็ต")}<small>${groupName(g)}</small></span>`).join("")}</div>
    <div class="sx">${p.ex.map(e=>{const gif=gifOf(e);return `<div class="sx-row"><span class="sx-mini">${bodySVG(...musOf(e),44)}</span><span style="flex:1;min-width:0"><b>${esc(e.n)}</b>${e.swap?` <i class="swap-tag">${t("แปลงแล้ว")}</i>`:""}<small>${isMyo(e)?esc(planTxt(e)):`${nU(+e.s||3,"เซ็ต")} × ${esc(e.r)}`} · ${groupName(groupOf(e))}</small></span>${howBtn(e)}</div>`}).join("")}</div>`;
  const m=document.getElementById("prog-sheet");m.hidden=false;m.querySelector(".sheet-in").style.transform="";m.querySelector(".sheet-in").scrollTop=0}
function closeSheet(){document.getElementById("prog-sheet").hidden=true;sheetK=null}
document.getElementById("prog-sheet").addEventListener("click",ev=>{if(ev.target.id==="prog-sheet")closeSheet()});
document.getElementById("sheet-start").addEventListener("click",()=>{const k=sheetK;if(!k)return;closeSheet();if(cur!==k)draft.ex={};cur=k;draft.prog=k;chosen=true;document.getElementById("start-w").click()});
document.getElementById("sheet-edit").addEventListener("click",()=>{const k=sheetK;if(!k)return;closeSheet();pmOnly=k;pmFromList=false;renderPM();document.getElementById("pm-modal").hidden=false});
// drag the handle / top of the sheet down to close
(()=>{const inn=document.querySelector("#prog-sheet .sheet-in");let y0=null,dy=0;
  inn.addEventListener("touchstart",e=>{if(inn.scrollTop>0)return;y0=e.touches[0].clientY;dy=0;inn.style.transition="none"},{passive:true});
  inn.addEventListener("touchmove",e=>{if(y0===null)return;dy=Math.max(0,e.touches[0].clientY-y0);inn.style.transform=`translateY(${dy}px)`},{passive:true});
  inn.addEventListener("touchend",()=>{if(y0===null)return;inn.style.transition="";if(dy>90)closeSheet();else inn.style.transform="";y0=null})})();

/* ---------- badminton: confirm before logging (or removing) ---------- */
let badK=null;
function openBad(k){badK=k||cardioHere().find(q=>PROGS[q].tag==="bad")||Object.keys(PROGS).find(q=>PROGS[q].tag==="bad");if(!badK)return;const p=PROGS[badK],on=!!cxGet(badK),day=thDate(DAY,{weekday:"short",day:"numeric",month:"short"});
  document.getElementById("bad-msg").textContent=on?`${t("ลบบันทึก")} ${p.icon||""} ${p.name} · ${day}?`:`${t("บันทึก")} ${p.icon||""} ${p.name} · ${day}${p.tag==="bad"?" · +50 XP":""}`;
  const ok=document.getElementById("bad-ok");ok.textContent=on?t("ลบ"):"✓ "+t("บันทึก");ok.classList.toggle("warn",on);document.getElementById("bad-modal").hidden=false}
const closeBad=()=>{document.getElementById("bad-modal").hidden=true};
document.getElementById("bad-cancel").addEventListener("click",closeBad);
document.getElementById("bad-modal").addEventListener("click",ev=>{if(ev.target.id==="bad-modal")closeBad()});
document.getElementById("bad-ok").addEventListener("click",()=>{if(!badK)return;const on=!cxGet(badK);cxSet(badK,on?{}:null);closeBad();try{renderFood()}catch(e){}renderGym();toast(on?PROGS[badK].name+" ✓"+(PROGS[badK].tag==="bad"?" +50 XP":""):t("ยกเลิกแล้ว"))});
// open the right logger for a cardio program
// lock: opened from today's plan, where the place was already chosen — log it there, no "Where" chips
function openCardio(k,lock){const p=PROGS[k];if(!p)return;if(lock)curLoc=locOf(p)==="*"?(locById(p.lastLoc)?p.lastLoc:curLoc):locOf(p);
  const host=p.track==="dist"?document.querySelector("#run-modal .run-in"):document.querySelector("#bad-modal .sheet-in");
  if(p.track==="dist"){runK=k;openRun()}else openBad(k);cardioWhere(host,k);const w=host&&host.querySelector(".cw");if(w)w.hidden=!!lock}

/* ---------- "Today" card: what the weekly plan says for the selected day, with one action ---------- */
Object.assign(EN,{"เล่นล่าสุด:":"Last trained:","วันนี้":"Today","วันพัก":"Rest day","พักให้กล้ามฟื้น":"Let your muscles recover","ออกนอกตาราง":"Train anyway","กลับไปเล่นต่อ":"Resume workout","เริ่ม":"Start","บันทึกตีแบด":"Log badminton","บันทึกวิ่ง":"Log run","เสร็จแล้ววันนี้":"Done today","ทำแล้ว":"Done","กำลังเล่น":"in progress"});
function renderToday(){const box=document.getElementById("today");if(!box)return;
  const pl=planFor(DAY),tg=fs().tags||{},done=logs.filter(l=>l.date===DAY),isT=DAY===TODAY,lbl=isT?t("วันนี้"):thDate(DAY,{weekday:"long"});
  let title,sub="",btn="",act="",warn="";
  if(picked&&PROGS[cur]){title=runName();sub=t("กำลังเล่น");btn=`▶ ${t("กลับไปเล่นต่อ")}`;act="resume"}
  else if(done.length){title=done.map(logName).join(" + ");const n=done.reduce((a,l)=>a+Object.values(l.ex).reduce((b,s)=>b+s.length,0),0),v=Math.round(done.reduce((a,l)=>a+volOf(l),0));
    sub=`✓ ${t("ทำแล้ว")} · ${nU(n,"เซ็ต")} · ${v.toLocaleString()} kg`;btn="";}
  else{const here=DAY===TODAY?selProg():(pl&&locOf(PROGS[pl])===curLoc?pl:null),p=here&&PROGS[here];
    if(p&&isCardio(p)){const v=cxGet(here);title=`${p.icon||"🏃"} ${p.name}`;sub=v?"✓ "+cxTxt(here,v):"";btn=v?"":`${p.icon||"🏃"} ${t("บันทึก")} ${p.name}`;act="cx:"+here}
    else if(p){title=p.name;sub=`${nU(p.ex.length,"ท่า")} · ${[...new Set(p.ex.map(e=>groupName(groupOf(e))))].join(", ")}`;btn=`▶ ${t("เริ่ม")} ${p.name}`;act="start:"+here;
      try{const R=recPct(),ms=[...new Set(p.ex.flatMap(e=>musOf(e)[0]))].filter(m=>R[m]&&R[m].pct<70&&R[m].days<=NEGLECT).sort((a,b)=>R[a].pct-R[b].pct).slice(0,3);
        if(ms.length)warn=`⚠ ${ms.map(m=>t(MUS_NAME[m])+" "+R[m].pct+"%").join(" · ")} ${t("ยังไม่ฟื้นเต็ม")}`}catch(e){}}
    else if(pl||dayMode()==="train"){title=t("เลือกโปรแกรม");sub=t(pl?"ไม่มีโปรแกรมในตารางวันนี้ที่นี่":"นอกตาราง — เลือกเองได้");if(DAY===TODAY){btn=t("เลือกโปรแกรม");act="pick"}}
    else{title="😴 "+t("วันพัก");sub=t("พักให้กล้ามฟื้น")}}
  if(resting()){title="😴 "+t("พักวันนี้");sub=t("ให้กล้ามได้ฟื้น — กลับมาพรุ่งนี้");btn="";act="";warn=""}
  // nothing chosen yet today: the program chip in the breadcrumb is the call to action, so no card
  box.hidden=act==="pick"||act==="resume";
  const useRowPrimary=(box.hidden||!btn)&&document.getElementById("start-row").hidden;
  document.querySelector("#progs .pc-go")?.classList.toggle("primary",useRowPrimary);
  if(box.hidden)return;
  box.className="today"+(done.length||(pl&&isCardio(PROGS[pl])&&cxGet(pl))?" is-done":"")+(btn?" live":"");
  box.innerHTML=`<small class="td-l">${lbl}</small><b class="td-t">${esc(title)}</b>${sub?`<span class="td-s">${esc(sub)}</span>`:""}${warn?`<span class="td-w">${esc(warn)}</span>`:""}
    ${btn?`<button class="btn primary td-b" data-today="${esc(act)}">${esc(btn)}</button>`:""}${resting()?`<div class="td-rec">${weakest(3).map(([m,v])=>`<div class="row-head"><span>${t(MUS_NAME[m])}</span><small>${v}%</small></div><i class="rec-bar"><i style="width:${v}%;background:${REC_C[v<40?1:2]}"></i></i>`).join("")}</div><button class="btn text sm td-x" data-today="train">${t("เปลี่ยนใจ ออกกำลังกาย")}</button>`
      :!btn&&!picked&&!done.length?`<button class="btn ghost sm td-x" data-today="any">${t(pl||dayMode()==="train"?"ดูโปรแกรม":"ออกนอกตาราง")} ↓</button>`:""}${!resting()&&!picked&&!done.length&&DAY===TODAY?`<button class="btn text sm td-rest" data-today="rest">${t("พักแทน")}</button>`:""}`;
  box.querySelectorAll("[data-today]").forEach(b=>b.addEventListener("click",()=>{const a=b.dataset.today;
    if(a.startsWith("cx:")){openCardio(a.slice(3));return}
    if(a==="pick"){openProgPick();return}
    if(a==="rest"){chooseDay("rest");return}if(a==="train"){chooseDay("train");return}
    if(a==="resume")document.getElementById("step3").scrollIntoView({behavior:smoothB(),block:"start"});
    else if(a==="any"){if(!pl&&locDay.date!==TODAY){openLocChange();return}document.getElementById("step2").scrollIntoView({behavior:smoothB(),block:"start"})}
    else if(a.startsWith("start:")){const k=a.slice(6);if(cur!==k)draft.ex={};cur=k;draft.prog=k;chosen=true;document.getElementById("start-w").click()}}))}
