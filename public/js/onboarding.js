// onboarding.js — a new account builds its OWN profile, meal plan, places and workout plan (4 steps, every step skippable).
// Also: More › Profile (edit + recalculate targets). Classic script: shares globals with the other files in /js.
let PROFILE=load("profile",null);
// --- targets: Mifflin-St Jeor × activity, ± goal; protein g/kg by goal ---
// limits.js decides what is too low: no "lose fat" target for somebody who should not lose, never under the minimum
function calcTargets(p){const w=+p.w||70,g=goalOf(p),k=Math.round(tdeeOf(p)*({cut:.85,bulk:1.1,keep:1}[g]||1)/10)*10;
  return{k:clampKcal(k,p),p:Math.round(w*({cut:2,bulk:1.8,keep:1.6}[g]||1.6))}}
Object.assign(EN,{"อายุยังไม่ถึง 18":"Under 18","แอปไม่ตั้งเป้าลดน้ำหนักหรือแคลอรี่ให้ อยากปรับน้ำหนัก คุยกับผู้ปกครองและหมอก่อน ระหว่างนี้ใช้ติ๊กมื้อที่กินได้":"The app doesn't set weight-loss or calorie targets for you. Want to change your weight? Talk to a parent and a doctor first. You can still tick the meals you eat.","ไม่ตั้งเป้าลดน้ำหนักให้":"No weight-loss target","น้ำหนักต่ำกว่าเกณฑ์อยู่แล้ว":"Your weight is already under the healthy range.","เป้าเลยเป็นรักษาหุ่น อยากลด คุยกับหมอก่อน":"So the goal is to maintain. Want to lose? Talk to a doctor first.","แก้ข้อมูลตัวเอง ›":"Edit my details ›","อายุกับส่วนสูงสลับช่องกันไหม":"Are age and height swapped?","สลับให้":"Swap them"});
// what the app does not recommend for this person, and why: "" = nothing to say
function limitNote(p){if(isTeen(p))return`<b>${t("อายุยังไม่ถึง 18")}</b>${t("แอปไม่ตั้งเป้าลดน้ำหนักหรือแคลอรี่ให้ อยากปรับน้ำหนัก คุยกับผู้ปกครองและหมอก่อน ระหว่างนี้ใช้ติ๊กมื้อที่กินได้")}`;
  const no=noCut(p);if(!no)return"";const n=v=>v.toLocaleString(),use=n(to10(tdeeOf(p))),min=n(kcalMin(p));
  return`<b>${t("ไม่ตั้งเป้าลดน้ำหนักให้")}</b>${no==="bmi"?t("น้ำหนักต่ำกว่าเกณฑ์อยู่แล้ว"):lang==="th"?`ร่างกายใช้ราว ${use} kcal ต่อวัน กินน้อยกว่า ${min} เสี่ยงขาดสารอาหาร`:`Your body uses about ${use} kcal a day. Under ${min} you risk missing nutrients.`} ${t("เป้าเลยเป็นรักษาหุ่น อยากลด คุยกับหมอก่อน")}`}
const swapNote=p=>`<b>${t("อายุกับส่วนสูงสลับช่องกันไหม")}</b>${lang==="th"?`ตอนนี้คืออายุ ${+p.age} ปี สูง ${+p.h} cm`:`Right now: age ${+p.age}, height ${+p.h} cm`}<br><button type="button" class="go" data-swapit>${t("สลับให้")}</button>`;
const MEAL_SETS={3:[["08:00","เช้า",.3],["12:30","กลางวัน",.4],["19:00","เย็น",.3]],4:[["08:00","เช้า",.25],["12:30","กลางวัน",.3],["16:00","ว่างบ่าย",.15],["19:30","เย็น",.3]],
  5:[["08:00","เช้า",.22],["10:30","ว่างเช้า",.1],["12:30","กลางวัน",.28],["16:00","ว่างบ่าย",.12],["19:30","เย็น",.28]],6:[["08:00","เช้า",.2],["10:30","ว่างเช้า",.1],["12:30","กลางวัน",.25],["16:00","ว่างบ่าย",.12],["19:30","เย็น",.23],["21:30","ก่อนนอน",.1]]};
function buildMeals(n,k,p){const ms=(MEAL_SETS[n]||MEAL_SETS[4]).map(([time,name,r],i)=>({id:"m"+(i+1),time,name,k:Math.round(k*r/10)*10,p:Math.round(p*r),items:[]}));
  const big=ms.reduce((a,m)=>m.k>a.k?m:a);["k","p"].forEach(f=>{big[f]+=({k,p})[f]-ms.reduce((a,m)=>a+m[f],0)});return ms}   // the biggest meal takes the rounding, so the meals add up to the target
// --- workout templates: each movement has a gym / dumbbell / bodyweight version ---
const MOVES={
  squat:{gym:["squat","Squat","🏋️",["quad","glute"],["ham"]],db:["goblet-squat","Goblet Squat","🏋️",["quad","glute"],[]],body:["bw-squat","Bodyweight Squat","🤸",["quad","glute"],[]]},
  hinge:{gym:["deadlift","Deadlift","🏋️",["ham","glute"],["lats"]],db:["db-rdl","Dumbbell Romanian Deadlift","🏋️",["ham"],["glute"]],body:["glute-bridge","Glute Bridge","🤸",["glute"],["ham"]]},
  lunge:{gym:["leg-press","Leg Press","🔩",["quad"],["glute"]],db:["db-split-squat","Dumbbell Bulgarian Split Squat","🏋️",["quad"],["glute"]],body:["lunge","Walking Lunge","🤸",["quad"],["glute"]]},
  legcurl:{gym:["leg-curl","Leg Curl","🔩",["ham"],[]],db:["db-rdl","Dumbbell Romanian Deadlift","🏋️",["ham"],["glute"]],body:["sl-bridge","Single-Leg Glute Bridge","🤸",["ham","glute"],[]]},
  calf:{gym:["seated-calf","Seated Calf Raise","🔩",["calf"],[]],db:["db-calf","Dumbbell Calf Raise","🏋️",["calf"],[]],body:["bw-calf","Calf Raise","🤸",["calf"],[]]},
  press:{gym:["chest-press","Chest Press Machine","🔩",["chest"],["tri","delt"]],db:["db-bench","Dumbbell Bench Press","🏋️",["chest"],["tri","delt"]],body:["pushup","Push-up","🤸",["chest"],["tri","delt"]]},
  incline:{gym:["incline-db","Incline Dumbbell Press","🏋️",["chest"],["delt"]],db:["incline-db","Incline Dumbbell Press","🏋️",["chest"],["delt"]],body:["decline-pushup","Decline Push-up","🤸",["chest"],["delt"]]},
  ohp:{gym:["db-shoulder-press","Dumbbell Shoulder Press","🏋️",["delt"],["tri"]],db:["db-shoulder-press","Dumbbell Shoulder Press","🏋️",["delt"],["tri"]],body:["pike-pushup","Pike Push-up","🤸",["delt"],["tri"]]},
  lateral:{gym:["cable-lat-raise","Cable Side Lateral Raise","🔗",["delt"],[]],db:["db-lat-raise","Dumbbell Lateral Raise","🏋️",["delt"],[]],body:["pike-pushup","Pike Push-up","🤸",["delt"],["tri"]]},
  tri:{gym:["cable-oh-tri","Cable Overhead Triceps Extension","🔗",["tri"],[]],db:["db-oh-tri","Dumbbell Overhead Triceps Extension","🏋️",["tri"],[]],body:["bench-dip","Bench Dip","🤸",["tri"],["chest"]]},
  vpull:{gym:["lat-pulldown","Lat Pulldown","🔩",["lats"],["bi"]],db:["db-pullover","Dumbbell Pullover","🏋️",["lats"],["chest"]],body:["pullup","Pull-up / Australian Row","🤸",["lats"],["bi"]]},
  row:{gym:["seated-cable-row","Seated Cable Row","🔗",["lats","traps"],["bi"]],db:["db-row","One-Arm Dumbbell Row","🏋️",["lats"],["bi","rear"]],body:["inv-row","Inverted Row","🤸",["lats","traps"],["bi"]]},
  rear:{gym:["reverse-fly","Reverse Peck Deck Fly","🔩",["rear"],["traps"]],db:["db-rev-fly","Bent-Over Dumbbell Reverse Fly","🏋️",["rear"],["traps"]],body:["prone-y","Prone Y Raise","🤸",["rear"],["traps"]]},
  curl:{gym:["machine-curl","Machine Biceps Curl","🔩",["bi"],[]],db:["db-curl","Dumbbell Curl","🏋️",["bi"],["fore"]],body:["chin-up","Chin-up (negatives)","🤸",["bi"],["lats"]]},
  core:{gym:["abdominal","Crunch Machine (Abdominal Machine)","🔩",["abs"],[]],db:["db-woodchop","Dumbbell Wood Chop","🏋️",["obl"],["abs"]],body:["plank","Plank","🤸",["abs"],["obl"]]}};
const TEMPLATES={
  3:{name:"Full body",days:[[1,"Full body A",["squat","press","row","ohp","legcurl","core"]],[3,"Full body B",["hinge","incline","vpull","lateral","lunge","core"]],[5,"Full body C",["squat","press","row","curl","tri","calf"]]]},
  4:{name:"Upper / Lower",days:[[1,"Upper A",["press","row","ohp","vpull","curl","tri"]],[2,"Lower A",["squat","legcurl","lunge","calf","core"]],[4,"Upper B",["incline","vpull","lateral","row","rear","tri"]],[5,"Lower B",["hinge","lunge","legcurl","calf","core"]]]},
  6:{name:"Push / Pull / Legs",days:[[1,"Push A",["press","incline","ohp","lateral","tri"]],[2,"Pull A",["vpull","row","rear","curl","core"]],[3,"Legs A",["squat","hinge","lunge","legcurl","calf"]],[4,"Push B",["incline","press","ohp","lateral","tri"]],[5,"Pull B",["row","vpull","rear","curl","core"]],[6,"Legs B",["hinge","squat","lunge","calf","core"]]]}};
const ONB_PLACES={gym:{name:"ฟิตเนส",icon:"🏢",eq:EQ_ALL.slice(),kind:"gym",sub:"เครื่อง · บาร์ · ดัมเบล · เคเบิล"},home:{name:"บ้าน / คอนโด",icon:"🏠",eq:["db","bench","body"],kind:"db",sub:"ดัมเบล · ม้านั่ง"},
  bw:{name:"ตัวเปล่า",icon:"🤸",eq:["body"],kind:"body",sub:"ไม่ต้องใช้อุปกรณ์"},cardio:{name:"นอกบ้าน",icon:"🌳",eq:[],kind:null,sub:"วิ่ง · ว่ายน้ำ · กีฬา"}};
function buildPlan(o){const locs=[],progs={free:{name:t("ออกแบบอิสระ"),sub:"",ex:[]}},lib=[];let first=null;
  o.places.forEach(pk=>{const P=ONB_PLACES[pk];const id="l"+pk+Date.now().toString(36).slice(-4);locs.push({id,name:P.name,icon:P.icon,map:"",eq:P.eq,types:P.kind?["gym","cardio"]:["cardio"]});
    if(!P.kind||o.plan==="blank"||!TEMPLATES[o.days])return;const T=TEMPLATES[o.days];
    T.days.forEach(([wd,name,mv],i)=>{const ex=mv.map((m,j)=>{const [eid,n,z,mp,ms]=MOVES[m][P.kind];if(!lib.some(x=>x.id===eid))lib.push({id:eid,n,z,mp,ms});return{id:eid,n,z,mp,ms,s:j<2?4:3,r:j<2?"6-8":"10-12",...(j===0?{main:1}:{})}});
      progs["p"+pk+i+Date.now().toString(36).slice(-3)]={name,sub:T.name,ex,loc:id,days:first&&first!==id?[]:[wd]}});
    if(!first)first=id});
  if(o.places.includes("cardio"))progs["xrun"+Date.now().toString(36).slice(-3)]={name:t("วิ่ง"),kind:"cardio",icon:"🏃",tag:"run",track:"dist",goal:5,ex:[],loc:"*",days:[],lastLoc:(locs.find(l=>l.types.length===1)||locs[0]||{}).id};
  if(!locs.length)locs.push({id:"lhome",name:t("ที่ออกกำลังกาย"),icon:"📍",map:"",eq:["body"],types:["gym","cardio"]});
  return{locs,progs,lib}}
// --- new-user setup (user-approved flow): 3 short steps in the app's language, each says why it asks,
//     then a "YOUR PLAN IS READY" cover with one button: start the first workout (or look around) ---
function openOnboarding(){const pr=PROFILE||{name:(ME&&ME.name)||"",sex:"m",age:"",h:"",w:"",goal:"keep",act:"mid"};   // age/height/weight start empty: a prefilled 30/170/70 looked like real values and gave wrong kcal
  const o={step:0,meals:4,places:["gym"],days:4,plan:"tpl"},m=document.getElementById("onb");m.hidden=false;let tg=calcTargets(pr);
  let guess=[];const bodyOk=()=>+pr.age>0&&+pr.h>0&&+pr.w>0;
  const L=(th,en)=>lang==="th"?th:en;
  const opts=(f,list,cur,multi)=>`<div class="onb-opts">${list.map(([v,l])=>`<button type="button" data-f="${f}" data-v="${v}" aria-pressed="${multi?cur.includes(v):String(v)===String(cur)}">${t(l)}</button>`).join("")}</div>`;
  const why=txt=>`<p class="onb-why">${txt}</p>`;
  const rot=()=>o.plan==="blank"||!TEMPLATES[o.days]?[]:TEMPLATES[o.days].days.map(d=>d[1]);
  // minutes from the plan itself (same estimate as Today), not a fixed number: "~45–50"
  const mins=()=>{const m=Object.values(buildPlan(o).progs).filter(p=>(p.ex||[]).length).map(p=>estMin(p)),a=Math.min(...m),b=Math.max(...m);return m.length?a===b?`~${a}`:`~${a}–${b}`:""};
  const mealRows=()=>buildMeals(o.meals,tg.k,tg.p).map(x=>`<div><span>${x.time}</span><b>${t(x.name)}</b>${isTeen(pr)?"":`<small>${x.k} kcal · P${x.p}</small>`}</div>`).join("");
  const draw=()=>{const s=o.step;let body="";
    if(s<3){const bar=[0,1,2,3].map(i=>`<i class="${i<=s?"on":""}"></i>`).join("");body=`<div class="onb-bar">${bar}</div><small class="onb-n">${s+1} / 4</small>`}
    if(s===0)body+=`<h1>${L("เกี่ยวกับคุณ","About you")}</h1>${why(L("ใช้คำนวณ kcal และโปรตีนต่อวันให้ — แก้ทีหลังได้ใน More › Profile","We use this to work out your daily kcal and protein — change it later in More › Profile"))}
      <input class="le-in" data-p="name" placeholder="${t("ชื่อ")}" value="${esc(pr.name||"")}">
      ${opts("sex",[["m","ชาย"],["f","หญิง"]],pr.sex)}
      <div class="onb-3"><label>${t("อายุ")}<input class="le-in" inputmode="numeric" data-p="age" value="${esc(String(pr.age||""))}" placeholder="${L("เช่น 30","e.g. 30")}"></label><label>${t("ส่วนสูง")} cm<input class="le-in" inputmode="numeric" data-p="h" value="${esc(String(pr.h||""))}" placeholder="${L("เช่น 165","e.g. 165")}"></label><label>${t("น้ำหนัก")} kg<input class="le-in" inputmode="decimal" data-p="w" value="${esc(String(pr.w||""))}" placeholder="${L("เช่น 60","e.g. 60")}"></label></div>
      <div class="ez-warn" id="onb-swap" role="alert" hidden></div>
      <p class="onb-need" id="onb-need"${bodyOk()?" hidden":""}>${L("ใส่อายุ ส่วนสูง น้ำหนัก เพื่อให้ kcal ถูกกับตัวคุณ","Fill in age, height and weight so the kcal fit you")}</p>
      <div class="onb-lab">${t("เป้าหมาย")}</div>${opts("goal",[["cut","ลดไขมัน"],["bulk","เพิ่มกล้าม"],["keep","รักษาหุ่น"]],pr.goal)}
      <div class="onb-lab">${t("กิจกรรมต่อวัน")}</div>${opts("act",[["low","นั่งทำงาน"],["mid","ปานกลาง"],["high","ออกหนัก"]],pr.act)}`;
    if(s===1){const nt=limitNote(pr);body+=`<h1>${L("การกิน","Food")}</h1>${why(L("แอปจะบอกทุกวันว่ามื้อต่อไปคืออะไร คุณแค่ติ๊กตอนกินแล้ว","Every day the app shows your next meal — you just tick it when you've eaten"))}
      ${nt?`<div class="ez-warn">${nt}<br><button type="button" class="lk" data-fixme>${t("แก้ข้อมูลตัวเอง ›")}</button></div>`:""}
      ${isTeen(pr)?"":`<div class="onb-3" style="grid-template-columns:1fr 1fr"><label>kcal / ${t("วัน")}<input class="le-in" inputmode="numeric" data-t="k" value="${tg.k}"></label><label>${t("โปรตีน")} g<input class="le-in" inputmode="numeric" data-t="p" value="${tg.p}"></label></div>${feat("safe")?`<p class="ez-min" id="onb-min">${kMinTxt(0,pr)}</p>`:""}`}
      <div class="onb-lab">${t("กินกี่มื้อ")}</div>${opts("meals",[[3,"3"],[4,"4"],[5,"5"],[6,"6"]],o.meals)}
      <div class="onb-list">${mealRows()}</div>`}
    if(s===2){const r=rot();body+=`<h1>${L("เล่นยังไง","How do you train?")}</h1>${why(L("เราจัดคิวโปรแกรมให้ — เล่นตามลำดับ หยุดไปก็ต่อจากเดิม เปลี่ยนได้ตลอด","We build your rotation from this — you train it in order, a break never makes you repeat one, change it anytime"))}
      <div class="onb-lab">${L("ที่ไหน (เลือกได้หลายที่)","Where (pick any)")}</div>${opts("places",Object.entries(ONB_PLACES).map(([k,P])=>[k,P.name]),o.places,true)}
      <div class="onb-lab">${L("กี่วันต่อสัปดาห์","Days per week")}</div>${opts("days",[[3,"3"],[4,"4"],[6,"6"]],o.days)}
      <div class="onb-lab">${L("คิวของคุณ","Your rotation")}</div>
      ${o.plan==="blank"?`<p class="onb-rot mut">${L("เริ่มว่าง — สร้างโปรแกรมเองทีหลัง","Start empty — build your own later")}</p>`:`<p class="onb-rot">${r.map(esc).join(" → ")}<small>${[`${o.days} ${L("วัน/สัปดาห์","days / week")}`,mins()&&`${mins()} ${L("นาที","min")}`,L("วนตามลำดับ","repeats in order")].filter(Boolean).join(" · ")}</small></p>`}
      <button type="button" class="onb-link" data-plan="${o.plan==="blank"?"tpl":"blank"}">${o.plan==="blank"?L("ใช้คิวที่แนะนำ","Use the suggested rotation"):L("เริ่มว่างแทน","Start empty instead")}</button>`}
    if(s===3){const r=rot();body=`<div class="onb-ready"><small class="onb-n">4 / 4</small><small class="onb-ch">CHAPTER 1</small><h1>${L("แผนของคุณ<br>พร้อมแล้ว","YOUR PLAN<br>IS READY")}</h1>
      ${r.length?`<div class="onb-lab">${L("เล่น","Train")} · ${o.days} ${L("วัน/สัปดาห์","days / week")}</div><div class="onb-q">${r.map((n,i)=>`<span class="${i===0?"nx":""}"><b>${esc(n)}</b><small>${i===0?L("แรก","first"):i===1?L("ถัดไป","next"):"&nbsp;"}</small></span>`).join("")}</div>`:""}
      <div class="onb-lab">${L("กิน","Eat")} · ${L("ทุกวัน","every day")}</div>
      <div class="onb-nums">${isTeen(pr)?"":`<span><b>${tg.k.toLocaleString()}</b><small>kcal</small></span><span><b>${tg.p} g</b><small>${t("โปรตีน")}</small></span>`}<span><b>${o.meals}</b><small>${L("มื้อ","meals")}</small></span></div>
      ${why(L("เล่น → จบเซ็ตแล้วแตะเลขเซ็ต · กิน → ติ๊กทีละมื้อ แค่นั้นพอ","Train → tap the set number when a set is done · Eat → tick each meal. That's all you need to do."))}</div>`}
    const nav=s<3?`<div class="onb-nav2"><button type="button" class="onb-back" data-onb="${s?"back":"skip"}">${t(s?"‹ ย้อน":"ข้าม")}</button><button type="button" class="onb-next" data-onb="next">${t("ถัดไป ›")}</button></div>`
      :`<div class="onb-nav3">${rot().length?`<button type="button" class="onb-next" data-onb="go">▶ ${L("เริ่ม workout แรก","Start my first workout")}</button>`:""}<button type="button" class="onb-back" data-onb="look">${L("ดูรอบ ๆ ก่อน","Look around first")} ›</button></div>`;
    m.querySelector(".onb-in").innerHTML=body+nav;m.querySelector(".onb-in").classList.toggle("onb-cover",s===3);
    const keepInputs=()=>{m.querySelectorAll("[data-p]").forEach(x=>{const f=x.dataset.p;pr[f]=f==="name"?x.value.trim():+x.value>0?+x.value:""});m.querySelectorAll("[data-t]").forEach(x=>{tg[x.dataset.t]=+x.value||tg[x.dataset.t]})};
    // a kcal goal typed under the minimum goes up to it when the box is left (never while typing), said in the line below
    const floorK=()=>{const x=m.querySelector('[data-t="k"]');if(!x)return;const v=clampKcal(tg.k,pr);if(v===tg.k)return;tg.k=v;x.value=v;const n=m.querySelector("#onb-min");if(n)n.innerHTML=kMinTxt(1,pr)};
    const listNow=()=>{const l=m.querySelector(".onb-list");if(l&&s===1)l.innerHTML=mealRows()};
    m.querySelectorAll("[data-f]").forEach(x=>x.addEventListener("click",()=>{keepInputs();floorK();const f=x.dataset.f,v=x.dataset.v;
      if(f==="places")o.places=o.places.includes(v)?o.places.filter(q=>q!==v):[...o.places,v];else if(f in pr)pr[f]=v;else o[f]=+v;if(s===0)tg=calcTargets(pr);draw()}));
    m.querySelector("[data-plan]")?.addEventListener("click",e=>{o.plan=e.currentTarget.dataset.plan;draw()});
    const nx=m.querySelector('[data-onb="next"]'),gate=()=>{if(s!==0||!nx)return;const sw=swappedBody(pr),ok=bodyOk()&&!sw,box=m.querySelector("#onb-swap");
      if(box){const tx=sw?swapNote(pr):"";if(box.dataset.k!==(sw?`${pr.age}/${pr.h}`:"")){box.dataset.k=sw?`${pr.age}/${pr.h}`:"";box.innerHTML=tx;box.hidden=!sw;box.querySelector("[data-swapit]")?.addEventListener("click",()=>{const a=pr.age;pr.age=pr.h;pr.h=a;tg=calcTargets(pr);draw()})}}
      nx.disabled=!ok;nx.setAttribute("aria-disabled",String(!ok));const n=m.querySelector("#onb-need");if(n)n.hidden=bodyOk()};
    nx?.addEventListener("click",()=>{keepInputs();floorK();if(s===0){if(!bodyOk()||swappedBody(pr)){gate();return}delete pr.est;tg=calcTargets(pr)}o.step++;draw();m.scrollTop=0});
    const back=()=>{keepInputs();o.step--;if(o.step===0&&pr.est){guess.forEach(f=>{pr[f]=""});delete pr.est}draw()};m.querySelector('[data-onb="back"]')?.addEventListener("click",back);m.querySelector("[data-fixme]")?.addEventListener("click",back);   // the skipped numbers were guesses: empty again, not shown as typed
    m.querySelector('[data-onb="skip"]')?.addEventListener("click",()=>{keepInputs();if(swappedBody(pr)){pr.age="";pr.h=""}if(!bodyOk()){guess=["age","h","w"].filter(f=>!pr[f]);pr.age=pr.age||30;pr.h=pr.h||170;pr.w=pr.w||70;pr.est=1}tg=calcTargets(pr);o.step++;draw()});   // skipped: typical values, marked as an estimate (More › Profile fixes it)
    m.querySelector('[data-onb="go"]')?.addEventListener("click",()=>finishOnboarding(pr,tg,o,true));
    m.querySelector('[data-onb="look"]')?.addEventListener("click",()=>finishOnboarding(pr,tg,o,false));
    m.querySelectorAll("input").forEach(x=>{x.addEventListener("change",()=>{keepInputs();if(s===0)tg=calcTargets(pr);if(x.dataset.t){floorK();listNow()}});x.addEventListener("input",()=>{keepInputs();gate()})});gate()};
  draw()}
function finishOnboarding(pr,tg,o,go){PROFILE={...pr,at:Date.now()};save("profile",PROFILE);
  tg={...tg,k:clampKcal(tg.k,pr)};
  MP={meals:buildMeals(o.meals,tg.k,tg.p),run:EXTRAS_DEF.run,bad:EXTRAS_DEF.bad,k:tg.k,p:tg.p};mpApply();save("mealplan",MP);
  if(signupKg()&&!BODY.some(x=>x.kg>0))setBodyKg(signupKg());   // the weight typed here is the first weigh-in
  const b=buildPlan(o);LOCS=b.locs;saveLocs();PROGS=b.progs;b.lib.forEach(x=>{if(!EXLIB.some(q=>q.id===x.id))EXLIB.push(x)});save("exlib",EXLIB);saveProgs();
  curLoc=LOCS[0].id;cur=nextProg();draft={};save("gymdraft",draft);document.getElementById("onb").hidden=true;
  // the day plan was worked out before these programs existed: start it over so today gets the first one in line
  try{dayPlan={date:TODAY,add:[],del:[]};save("dayplan",dayPlan);if(typeof applyRotation==="function")applyRotation()}catch(e){}
  location.hash=go?"gym":"home";renderAll();try{renderHome()}catch(e){}setTimeout(()=>{undoLast=null;const u=document.getElementById("undo-bar");if(u)u.hidden=true},50);
  if(go&&easyPlan()){easyStart();return}   // somebody who never lifted starts with the easy one (easy-start.js)
  if(go){const k=(()=>{try{return planList().find(q=>PROGS[q]&&!isCardio(PROGS[q]))}catch(e){return null}})();if(k)setTimeout(()=>{try{startPlanItem(k,true)}catch(e){console.error(e)}},120)}}
// --- More › Profile ---
function openProfile(){const pr={...(PROFILE||{sex:"m",age:30,h:170,w:70,goal:"keep",act:"mid",est:1})};try{const bw=BODY.filter(x=>x.kg>0).sort((a,b)=>a.d.localeCompare(b.d)).pop();if(bw){pr.w=bw.kg;delete pr.est}}catch(e){}const w0=pr.est?0:+pr.w;   // est: the weight is a guess, so the field stays empty until one is typed
  pr.bio=pr.bio||(ME&&ME.bio)||"";const goalTxt=(q=pr)=>{if(isTeen(q))return "–";const tg=calcTargets(q);return `${tg.k.toLocaleString()} kcal · ${t("โปรตีน")} ${tg.p} g`};
  const draw=b=>{const ch=(f,opts)=>`<div class="chips">${opts.map(([v,l])=>`<button class="chip${pr[f]===v?" on":""}" data-pf="${f}" data-v="${v}">${t(l)}</button>`).join("")}</div>`;
    b.querySelector(".pf").innerHTML=`<input class="le-in" data-p="name" placeholder="${t("ชื่อ")}" value="${esc(pr.name||"")}"><input class="le-in" data-p="bio" maxlength="160" placeholder="${t("แนะนำตัวสั้นๆ")}" value="${esc(pr.bio||"")}">${ch("sex",[["m","ชาย"],["f","หญิง"]])}
      <div class="onb-3"><label>${t("อายุ")}<input class="le-in" inputmode="numeric" data-p="age" value="${pr.age}"></label><label>${t("ส่วนสูง")} cm<input class="le-in" inputmode="numeric" data-p="h" value="${pr.h}"></label><label>${t("น้ำหนัก")} kg<input class="le-in" inputmode="decimal" data-p="w" value="${pr.est?"":pr.w}" placeholder="${t("ใส่ค่า")}"></label></div>
      <div class="pa-step">${t("เป้าหมาย")}</div>${ch("goal",[["cut","ลดไขมัน"],["bulk","เพิ่มกล้าม"],["keep","รักษาหุ่น"]])}<div class="pa-step">${t("กิจกรรมต่อวัน")}</div>${ch("act",[["low","นั่งทำงาน"],["mid","ปานกลาง"],["high","ออกหนัก"]])}
      <div class="ez-warn" data-pfnote role="status" hidden></div>
      <div class="card" data-pftg><small class="note">${t("เป้าที่แนะนำ")}: <b data-pfgoal>${goalTxt()}</b> ${isTeen(pr)?"":`(${t("ตอนนี้")} ${K_GOAL.toLocaleString()} · ${P_TARGET} g)`}</small><label class="mp-vit" style="display:flex;gap:8px;margin-top:8px"><input type="checkbox" id="pf-apply"> ${t("ใช้เป้านี้กับแผนกิน (ปรับสัดส่วนทุกมื้อ)")}</label></div>
      <div class="actions sheet-act"><button class="btn" data-gen-close>${t("ยกเลิก")}</button><button class="btn primary" data-pfs style="flex:1">✓ ${t("บันทึก")}</button></div>`;
    // what the app does not recommend for this person; the target card goes away under 18
    let was="";const notes=(q=pr)=>{const n=b.querySelector("[data-pfnote]"),sw=swappedBody(q),h=sw?swapNote(q):limitNote(q);b.querySelector("[data-pftg]").hidden=isTeen(q);if(h===was)return;was=h;n.innerHTML=h;n.hidden=!h;   // same words = same button: a tap on it is not lost
      n.querySelector("[data-swapit]")?.addEventListener("click",()=>{keep();const a=pr.age;pr.age=pr.h;pr.h=a;draw(b)})};
    const keep=()=>b.querySelectorAll("[data-p]").forEach(x=>{const f=x.dataset.p;if(f==="w"&&+x.value>0)delete pr.est;pr[f]=f==="name"||f==="bio"?x.value.trim():+x.value||pr[f]});
    b.querySelectorAll("[data-pf]").forEach(x=>x.addEventListener("click",()=>{keep();pr[x.dataset.pf]=x.dataset.v;draw(b)}));
    // the advice follows while typing: old numbers go away at once, and nothing is left to move under the finger that taps Save. A look only: keep() is what stores a value
    const least={age:10,h:100,w:20},peek=()=>{const q={...pr};b.querySelectorAll("[data-p]").forEach(x=>{const f=x.dataset.p;if(+x.value>=least[f]||f==="h"&&q.age>100&&+x.value>=10)q[f]=+x.value});return q};
    if(feat("safe"))b.querySelectorAll('[data-p="age"],[data-p="h"],[data-p="w"]').forEach(x=>x.addEventListener("input",()=>{const q=peek();b.querySelector("[data-pfgoal]").textContent=goalTxt(q);notes(q)}));
    // "change" fires while the next tap is still down: redrawing here would remove the button under the finger and lose that tap
    b.querySelectorAll("[data-p]").forEach(x=>x.addEventListener("change",()=>{keep();const f=x.dataset.p;x.value=f==="w"&&pr.est?"":pr[f]||"";b.querySelector("[data-pfgoal]").textContent=goalTxt();notes()}));
    notes();
    b.querySelector("[data-pfs]").addEventListener("click",()=>{keep();if(swappedBody(pr)){notes();b.querySelector("[data-pfnote]").scrollIntoView({block:"center"});return}PROFILE={...pr,at:Date.now()};save("profile",PROFILE);if(!pr.est&&+pr.w!==w0)setBodyKg(pr.w);   // a new weight here is a weigh-in too, else the older one comes back
      if(pr.name)fetch("/api/me/profile",{method:"PUT",credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify({name:pr.name,bio:pr.bio||""})}).then(r=>{if(r.ok&&ME){ME.name=pr.name;ME.bio=pr.bio;renderAcct()}}).catch(()=>{});
      if(b.querySelector("#pf-apply").checked&&!isTeen(pr)){const tg2=calcTargets(pr),sk=K_GOAL||1,sp=P_TARGET||1;MP=MP||{meals:MEALS.map(x=>({...x})),run:EXTRAS.run,bad:EXTRAS.bad};
        MP.meals=(MP.meals||MEALS).map(x=>({...x,k:Math.round((+x.k||0)*tg2.k/sk),p:Math.round((+x.p||0)*tg2.p/sp)}));MP.k=tg2.k;MP.p=tg2.p;mpApply();save("mealplan",MP)}
      closeGen();renderAll();toast("✓ "+t("บันทึกแล้ว"))})};
  openGen(t("โปรไฟล์"),`<div class="pf stack" style="gap:10px"></div>`,draw)}
Object.assign(EN,{"แนะนำตัวสั้นๆ":"Short bio","แชร์แผนกิน":"Share meal plan","แผนการกิน":"Meal plan","ข้าม":"Skip","เกี่ยวกับคุณ":"About you","ชาย":"Male","หญิง":"Female","อายุ":"Age","ส่วนสูง":"Height","เป้าหมาย":"Goal","ลดไขมัน":"Lose fat","เพิ่มกล้าม":"Build muscle","รักษาหุ่น":"Maintain","กิจกรรมต่อวัน":"Daily activity","นั่งทำงาน":"Desk job","ปานกลาง":"Moderate","ออกหนัก":"Very active","คำนวณจากโปรไฟล์ — แก้ได้":"From your profile — edit if you like","กินกี่มื้อ":"Meals per day","เมนูในแต่ละมื้อ เติมเองทีหลังที่ จัดการแผน":"Add foods to each meal later in Manage plan","ออกกำลังกายที่ไหน":"Where do you train?","เลือกได้หลายที่":"Pick any","ฟิตเนส":"Gym","บ้าน / คอนโด":"Home","นอกบ้าน":"Outdoors","เครื่อง · บาร์ · ดัมเบล · เคเบิล":"Machines · barbell · dumbbells · cables","ดัมเบล · ม้านั่ง":"Dumbbells · bench","ไม่ต้องใช้อุปกรณ์":"No equipment","วิ่ง · ว่ายน้ำ · กีฬา":"Running · swimming · sports","แผนออกกำลังกาย":"Workout plan","ว่างกี่วันต่อสัปดาห์":"Days per week","3 วัน":"3 days","4 วัน":"4 days","6 วัน":"6 days","เริ่มว่าง":"Start empty","สร้างโปรแกรมเอง":"Build your own","มีลิงก์จากเพื่อน? เปิดลิงก์หลังเริ่มใช้แอปได้เลย":"Got a link from a friend? Open it after you start","‹ ย้อน":"‹ Back","ถัดไป ›":"Next ›","✓ เริ่มใช้แอป":"✓ Start","พร้อมแล้ว — นี่คือแผนของคุณ":"Ready — this is your plan","ที่ออกกำลังกาย":"Workout place","วิ่ง":"Run","เช้า":"Breakfast","กลางวัน":"Lunch","เย็น":"Dinner","ว่างบ่าย":"Afternoon snack","ว่างเช้า":"Morning snack","ก่อนนอน":"Before bed","โปรไฟล์":"Profile","เป้าที่แนะนำ":"Suggested","ตอนนี้":"now","ใช้เป้านี้กับแผนกิน (ปรับสัดส่วนทุกมื้อ)":"Apply to my meal plan (scales every meal)","อา.":"Sun","จ.":"Mon","อ.":"Tue","พ.":"Wed","พฤ.":"Thu","ศ.":"Fri","ส.":"Sat"});
