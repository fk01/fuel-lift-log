// meal-plan.js — edit the daily meal plan (targets, meals, run/badminton extras). Works on a draft via edit-tx.js.
// Classic script: shares globals with the other files in /js (load order is set in index.html).
const mpClone=()=>JSON.parse(JSON.stringify({meals:MEALS,run:EXTRAS.run,bad:EXTRAS.bad,p:P_TARGET,k:K_GOAL}));
const mpFld="min-width:0;box-sizing:border-box;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:var(--r-sm);padding:8px;font:inherit";
/* several meal plans: MP holds the active one + MP.saved=[{id,name,k,p,c,f,meals,run,bad}] (synced with MP) */
const MP_F=["k","p","c","f","meals","run","bad"];
function mpSnap(name){const o={id:MP.cur||("mp"+Date.now().toString(36)+"a"),name:name||MP.name||t("แผนหลัก")};MP_F.forEach(k=>{if(MP[k]!==undefined)o[k]=JSON.parse(JSON.stringify(MP[k]))});return o}
function mpEnsure(){MP=MP||mpClone();if(!MP.meals)Object.assign(MP,mpClone());MP.saved=MP.saved||[];if(!MP.cur||!MP.saved.some(x=>x.id===MP.cur)){const o=mpSnap();MP.cur=o.id;MP.name=o.name;MP.saved.push(o)}}
function mpSync(){if(!MP||!MP.saved)return;const i=MP.saved.findIndex(x=>x.id===MP.cur);if(i>=0)MP.saved[i]={...mpSnap(MP.name||MP.saved[i].name),id:MP.cur}}
function mpUse(id){mpSync();const o=MP.saved.find(x=>x.id===id);if(!o)return;MP_F.forEach(k=>{MP[k]=JSON.parse(JSON.stringify(o[k]!==undefined?o[k]:null))});if(!MP.c)delete MP.c;if(!MP.f)delete MP.f;MP.cur=id;MP.name=o.name;mpApply();save("mealplan",MP)}
function mpAdd(plan,name){mpEnsure();mpSync();const id="mp"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),o={...JSON.parse(JSON.stringify(plan)),id,name};if(!o.run)o.run=MP.run;if(!o.bad)o.bad=MP.bad;MP.saved.push(o);mpUse(id);return id}
function mpTouch(){mpSync();mpApply();save("mealplan",MP)}
// the line under a kcal box: the lowest it can be, and (raised) that it was just put there
Object.assign(EN,{"ต่ำสุดที่ตั้งได้":"Lowest you can set:","ปรับเป็น":"Raised to","ให้_k":"","ต่ำกว่านี้ต้องมีหมอดูแล":"Going lower needs a doctor","แผนนี้ต่ำกว่าขั้นต่ำ ตั้งเป้าเป็น":"This plan is under the minimum. Goal set to"});
function kMinTxt(raised,p){const v=kcalMin(p||PROFILE).toLocaleString()+" kcal";return raised?`<b>${t("ปรับเป็น")} ${v}${lang==="th"?" ให้":""}</b> ${t("ต่ำกว่านี้ต้องมีหมอดูแล")}`:`${t("ต่ำสุดที่ตั้งได้")} ${v}`}
function mpMealRow(m,i,kind){const list=MP.meals,fixed=kind!=="meal";
  return `<div class="mp-row" data-i="${i}" data-kind="${kind}">
    <div class="mp-top">${fixed?`<span class="mp-ic">${licon(kind==="run"?"run":"racket")}</span>`:`<input type="time" data-f="time" aria-label="${t("เวลา")}" value="${esc(/^\d\d:\d\d$/.test(m.time)?m.time:"")}" style="${mpFld};width:6.6em">`}
      <input data-f="name" aria-label="${t("ชื่อมื้อ")}" value="${esc(m.name||"")}" placeholder="${t("ชื่อมื้อ")}" style="${mpFld};flex:1">
      ${fixed?"":`<button class="btn sm" data-mv="-1" ${i===0?"disabled":""} aria-label="${t("เลื่อนขึ้น")}">↑</button><button class="btn sm" data-mv="1" ${i===list.length-1?"disabled":""} aria-label="${t("เลื่อนลง")}">↓</button><button class="btn sm ghost" data-del aria-label="${t("ลบมื้อ")}">✕</button>`}</div>
    <div class="mp-num">${teen()?"":`<label>kcal<input inputmode="numeric" data-f="k" value="${+m.k||0}" style="${mpFld}"></label><label>${t("โปรตีน")} g<input inputmode="numeric" data-f="p" value="${+m.p||0}" style="${mpFld}"></label><label>${t("คาร์บ")} g<input inputmode="numeric" data-f="c" value="${+m.c||0}" style="${mpFld}"></label><label>${t("ไขมัน")} g<input inputmode="numeric" data-f="f" value="${+m.f||0}" style="${mpFld}"></label>`}${fixed?"":`<label class="mp-vit"><input type="checkbox" data-f="vit" aria-label="${t("วิตามิน")}" ${m.vit?"checked":""}> ${t("วิตามิน")}</label>`}</div>
    <textarea data-f="items" rows="2" aria-label="${t("รายการอาหาร (บรรทัดละ 1 อย่าง)")}" placeholder="${t("รายการอาหาร (บรรทัดละ 1 อย่าง)")}" style="${mpFld};width:100%;resize:vertical">${esc((m.items||[]).join("\n"))}</textarea></div>`}
function openMealPlan(){mpEnsure();
  const draw=b=>{const body=b.querySelector(".mp-body");
    body.innerHTML=`<div class="card mp-card"><b>${t("แผนกินของฉัน")}</b><small class="note">${t("แตะ ใช้แผนนี้ เพื่อสลับ")}</small>
      <div class="mp-list">${MP.saved.map(x=>{const on=x.id===MP.cur,ms=(x.meals||[]).filter(m=>+m.k>0).length;return `<div class="mp-li${on?" on":""}"><span class="mp-li-t"><b>${esc(x.name)}</b><small>${teen()?"":`${(+x.k||0).toLocaleString()} kcal · `}${ms} ${t("มื้อ_n").replace(/_n$/,"")}</small></span>${on?`<span class="mp-badge">✓ ${t("ใช้อยู่")}</span>`:`<button class="btn sm primary" data-mpuse="${esc(x.id)}">${t("ใช้แผนนี้")}</button><button class="btn sm mp-del" data-mpdel="${esc(x.id)}" aria-label="${t("ลบแผน")} ${esc(x.name)}">🗑 ${t("ลบ_mp").replace(/_mp$/,"")}</button>`}</div>`}).join("")}</div>
      <label class="mp-nm"><small>${t("ชื่อแผนที่ใช้อยู่")}</small><input data-mpname value="${esc(MP.name||"")}" style="${mpFld}"></label>
      <div class="mp-acts"><button class="btn sm" data-mpdup>⧉ ${t("ทำสำเนาแผนนี้")}</button><button class="btn sm" data-mpnew>+ ${t("แผนใหม่")}</button><button class="btn sm mp-copy" data-mpcopy>⧉ ${t("คัดลอกแผนส่งเพื่อน")}<small>${t("JSON วางในช่อง Ask AI ได้")}</small></button></div></div>
      <div class="card mp-card mp-goal"><b>${t("เป้าต่อวัน")}</b><div class="mp-num"><label>kcal<input inputmode="numeric" data-g="k" value="${K_GOAL}" style="${mpFld}"></label><label>${t("โปรตีน")} g<input inputmode="numeric" data-g="p" value="${P_TARGET}" style="${mpFld}"></label><label>${t("คาร์บ")} g<input inputmode="numeric" data-g="c" value="${+MP.c||0}" style="${mpFld}"></label><label>${t("ไขมัน")} g<input inputmode="numeric" data-g="f" value="${+MP.f||0}" style="${mpFld}"></label></div>${feat("safe")?`<p class="note ez-min" data-kmin>${kMinTxt()}</p>`:""}</div>
      <div class="card mp-card"><b>${t("มื้อประจำวัน")}</b>${MP.meals.map((m,i)=>mpMealRow(m,i,"meal")).join("")}<button class="pl-add" data-addm>+ ${t("เพิ่มมื้อ")}</button></div>`;
    body.querySelectorAll("[data-mpuse]").forEach(x=>x.addEventListener("click",()=>{mpUse(x.dataset.mpuse);draw(b)}));
    body.querySelectorAll("[data-mpdel]").forEach(x=>x.addEventListener("click",async()=>{const o=MP.saved.find(q=>q.id===x.dataset.mpdel);if(o&&await cfm(`${t("ลบแผน")}?<br>${esc(o.name)}`,"",t("ลบแผน"),1)){MP.saved=MP.saved.filter(q=>q!==o);mpTouch();draw(b)}}));
    body.querySelector("[data-mpname]").addEventListener("change",ev=>{MP.name=ev.target.value.trim()||t("แผนหลัก");mpTouch();ev.target.value=MP.name;const n=body.querySelector(".mp-li.on b");if(n)n.textContent=MP.name});   // no redraw here: it would remove the button under the finger and lose that tap
    body.querySelector("[data-mpdup]").addEventListener("click",()=>{mpSync();const o=mpSnap();delete o.id;mpAdd(o,(MP.name||t("แผนหลัก"))+" (2)");draw(b)});
    body.querySelector("[data-mpcopy]").addEventListener("click",async()=>{mpSync();const j={type:"weightgram.mealplan",version:1,name:MP.name||t("แผนหลัก"),daily_kcal:+MP.k||K_GOAL,daily_protein_g:+MP.p||P_TARGET,daily_carbs_g:+MP.c||0,daily_fat_g:+MP.f||0,
      meals:(MP.meals||[]).map(m=>({time:m.time||"",name:t(m.name||""),kcal:+m.k||0,protein_g:+m.p||0,carbs_g:+m.c||0,fat_g:+m.f||0,items:(m.items||[]).map(x=>t(x))}))},txt="```json\n"+JSON.stringify(j,null,2)+"\n```";
      let ok=false;try{await navigator.clipboard.writeText(txt);ok=true}catch(e){}if(ok)toast("✓ "+t("คัดลอกแผนแล้ว — ส่งให้เพื่อนวางในช่อง Ask AI"));else{const ta=document.createElement("textarea");ta.className="ai-md";ta.value=txt;body.querySelector(".mp-acts").after(ta);ta.focus();ta.select()}});
    body.querySelector("[data-mpnew]").addEventListener("click",()=>{mpAdd({k:clampKcal(K_GOAL,PROFILE),p:P_TARGET,meals:[{id:"m1",time:"08:00",name:"",k:0,p:0,c:0,f:0,items:[]}]},t("แผนใหม่"));draw(b)});
    body.querySelectorAll("[data-g]").forEach(x=>x.addEventListener("change",()=>{const g=x.dataset.g,v=Math.max(0,+x.value||0);MP[g]=g==="k"?clampKcal(v,PROFILE):v;
      if(g==="k"&&MP.k!==v){x.value=MP.k;const n=body.querySelector("[data-kmin]");if(n)n.innerHTML=kMinTxt(1)}   // written into the line that is already there: a redraw here would take the button from under the finger
      mpTouch()}));
    body.querySelectorAll(".mp-row").forEach(r=>{const kind=r.dataset.kind,i=+r.dataset.i,m=kind==="meal"?MP.meals[i]:MP[kind];
      r.querySelectorAll("[data-f]").forEach(x=>x.addEventListener("change",()=>{const f=x.dataset.f;
        if(f==="k"||f==="p"||f==="c"||f==="f")m[f]=Math.max(0,+x.value||0);else if(f==="vit")m.vit=x.checked?1:0;else if(f==="items")m.items=x.value.split("\n").map(s=>s.trim()).filter(Boolean);else m[f]=x.value.trim();mpTouch()}));
      r.querySelectorAll("[data-mv]").forEach(x=>x.addEventListener("click",()=>{const j=i+ +x.dataset.mv;MP.meals.splice(j,0,MP.meals.splice(i,1)[0]);mpTouch();draw(b)}));
      r.querySelector("[data-del]")?.addEventListener("click",ev=>{const x=ev.currentTarget;if(!x.dataset.sure){x.dataset.sure=1;x.textContent=t("ลบ?");return}MP.meals.splice(i,1);mpTouch();draw(b)})});
    body.querySelector("[data-addm]").addEventListener("click",()=>{MP.meals.push({id:"m"+Date.now().toString(36),time:"",name:"",k:0,p:0,items:[]});mpTouch();draw(b);const r=b.querySelectorAll('.mp-row[data-kind="meal"]');r[r.length-1]?.querySelector('[data-f="name"]').focus()})};
  openGen("✎ "+t("แผนกิน"),`<div class="mp-body stack" style="gap:10px"></div>`,b=>{setTimeout(()=>b.querySelector("input,button")?.focus(),50);txBegin("gen",{onEnd:()=>{genBack();try{renderFood();renderGym()}catch(e){}}});draw(b);
    b.querySelector(".mp-body").addEventListener("input",()=>txTouch("mealplan"))})}   // Save turns on while typing: a tap on a button that is still off can be lost
Object.assign(EN,{"แผนกิน":"Meal plan","เป้าต่อวัน":"Daily targets","มื้อประจำวัน":"Daily meals","มื้อเสริมตามกิจกรรม":"Activity extras","เพิ่มมื้อ":"Add meal","ชื่อมื้อ":"Meal name","ลบมื้อ":"Delete meal","รายการอาหาร (บรรทัดละ 1 อย่าง)":"Items (one per line)","วิตามิน":"Vitamins","เวลา":"Time","จัดการแผน":"Manage plan","แผนกินวันนี้":"Today's meals","กินแล้ว":"Eaten"});
document.getElementById("mp-open")?.addEventListener("click",openMealPlan);
// "What to eat?" on the Today screen: the whole food view is moved under the plan (and back before each re-render)
const FOOD_HOME=document.createComment("food-home");document.getElementById("v-food").before(FOOD_HOME);
function foodHomeBack(){const fv=document.getElementById("v-food");if(fv&&fv.parentNode!==FOOD_HOME.parentNode)FOOD_HOME.after(fv)}
document.getElementById("day-type")?.appendChild(document.getElementById("reset"));
function todayMeals(box){return;if(!box||box.querySelector(".eat-h"))return;const h=document.createElement("h2");h.className="dp-sub eat-h";h.textContent=t("วันนี้กินอะไร?");
  const slot=document.createElement("div");slot.className="eat-slot";const fv=document.getElementById("v-food");fv.hidden=curView!=="gym";slot.appendChild(fv);box.append(h,slot);try{renderFood()}catch(e){}}
Object.assign(EN,{"วันนี้กินอะไร?":"What to eat?","สำรอง / นำเข้า":"Backup / import","มื้อ เวลา เป้า kcal และโปรตีน":"Meals, times, kcal & protein targets","ท่า เซ็ต วันในตาราง":"Exercises, sets, schedule","โปรแกรม":"Programs","การกิน":"Eating","ตั้งค่า":"Settings","เปิด":"Turn on"});
// Eat calendar: one week, each day = kcal eaten and whether it reached the kcal goal; tap a day to view it
let eatWk=0;
function dayKcal(ds){const d=food[ds];if(!d)return 0;const tg=d.tags||{},x=logSum(ds);return x.k+[...dayMeals(ds),EXTRAS.run,EXTRAS.bad].filter(m=>(d.done||{})[m.id]).reduce((a,m)=>a+m.k,0)}
function renderEatCal(){const box=document.getElementById("eat-cal");if(!box)return;
  calCard(box,{key:"eat",sel:DAY,redraw:renderEatCal,
    cell:ds=>{const k=dayKcal(ds);return !k?{sub:"–",cls:"none"}:kHit(k,ds)?{sub:k.toLocaleString(),mark:"✓",cls:"ok"}:{sub:k.toLocaleString(),mark:"✕",cls:"low"}},
    extra:days=>{const past=days.filter(ds=>ds<TODAY||ds===TODAY&&dayKcal(ds)>0),hit=past.filter(dayHit).length;return `<small>${t("ถึงเป้า")} ${hit}/${past.length}</small>`},
    foot:`<small class="note ec-goal">${t("เป้า")} ${K_GOAL.toLocaleString()} kcal ${t("ต่อวัน")}</small>`,
    pick:ds=>{DAY=ds;food[DAY]=food[DAY]||{done:{},tags:{}};renderAll()}})}
Object.assign(EN,{"ถึงเป้า":"Hit goal","ต่อวัน":"per day","เป้า":"Goal"});
{const rf=renderFood;renderFood=function(){rf.apply(this,arguments);try{renderEatCal()}catch(e){console.error(e)}}}

Object.assign(EN,{"คาร์บ":"Carbs","ไขมัน":"Fat","แคลอรี่":"Calories"});
Object.assign(EN,{"ให้ AI จัด":"Ask AI"});
Object.assign(EN,{"ให้ AI จัดตารางอาหาร":"Ask AI for a meal plan","ตามเป้า kcal · P · C · F ของคุณ":"Built around your kcal · P · C · F targets","ให้ AI จัดโปรแกรมท่า":"Ask AI for workout programs","ตามเป้าหมาย การฟื้นตัว และอุปกรณ์ที่มี":"Built around your goal, recovery and equipment"});
Object.assign(EN,{"แผนกินของฉัน":"My meal plans","แผนหลัก":"Main plan","ลบแผน":"Delete plan","ชื่อแผน":"Plan name","ทำสำเนา":"Duplicate","แผนใหม่":"New plan"});
Object.assign(EN,{"แตะ ใช้แผนนี้ เพื่อสลับ":"Tap Use to switch plans","ใช้อยู่":"In use","ใช้แผนนี้":"Use","ลบ_mp":"Delete","ชื่อแผนที่ใช้อยู่":"Name of the plan in use","ทำสำเนาแผนนี้":"Duplicate this plan","มื้อ_n":"meals"});
Object.assign(EN,{"คัดลอกแผนส่งเพื่อน":"Copy plan to share","JSON วางในช่อง Ask AI ได้":"JSON — paste into Ask AI to import","คัดลอกแผนแล้ว — ส่งให้เพื่อนวางในช่อง Ask AI":"Plan copied — a friend can paste it into Ask AI"});
