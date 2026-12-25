// ai-coach.js — round-trip with any chatbot: copy a prompt (my data + an exact JSON format),
// paste the AI reply back, preview, then create programs / replace the meal plan.
const AI_PROG_SCHEMA=`{
  "type": "weightgram.programs",
  "version": 1,
  "plan_name": "Hybrid 7 days",         // optional: name of the weekly plan these programs make
  "programs": [
    {
      "name": "Push A",                 // short program name
      "place": "gym",                   // one of: PLACES
      "days": [1, 4],                   // weekdays to train: 0=Sun 1=Mon … 6=Sat (optional)
      "exercises": [
        { "name": "Barbell Bench Press", "sets": 4, "reps": "6-8", "rest_sec": 120 },
        { "name": "Cable Lateral Raise", "method": "myo_reps", "sets": 1, "reps": "9-12", "rest_sec": 40,     // optional: Myo-Reps; leave "method" out for straight sets
          "myo_config": { "mini_set_reps": 3, "max_mini_sets": 5, "mini_rest_sec": 20 } }
      ]
    }
  ]
}`;
const AI_MEAL_SCHEMA=`{
  "type": "weightgram.mealplan",
  "version": 1,
  "daily_kcal": 2200,
  "daily_protein_g": 160,
  "daily_carbs_g": 230,
  "daily_fat_g": 65,
  "meals": [
    { "time": "08:00", "name": "Breakfast", "kcal": 550, "protein_g": 40, "carbs_g": 70, "fat_g": 12, "items": ["Oats 80 g", "Whey 1 scoop", "Banana 1"] }
  ]
}`;
function aiPlaces(){return (LOCS||[]).filter(l=>hasType(l,"gym")).map(l=>`"${l.id}" (${EN[l.name]||l.name}: ${(l.eq||[]).join(", ")||"bodyweight"})`).join(", ")}
function aiPrompt(kind){const prog=kind==="prog",cur=prog?Object.values(PROGS).filter(p=>p.ex&&p.ex.length&&!isCardio(p)).map(p=>`- ${p.name} (${locOf(p)}): ${p.ex.map(e=>`${e.n} ${planTxt(e)}`).join(", ")}`).join("\n")
    :(MEALS||[]).map(m=>`- ${m.time} ${EN[m.name]||m.name}: ${m.k} kcal, P ${m.p} g, C ${+m.c||0} g, F ${+m.f||0} g — ${(m.items||[]).join(", ")}`).join("\n");
  return [aiReport(),"","---","",prog?"## Task: design my weekly workout programs":"## Task: design my daily meal plan","",
    prog?"Based on my data above, build a weekly training plan that fits my goal, recovery and available places/equipment. Use common exercise names (e.g. from ExerciseDB) so they match my library.":"Based on my data above, build one daily meal plan that hits my calorie and protein targets for my goal. Use simple, easy-to-buy foods with grams, and give protein, carbs and fat for every meal.",
    "",`### My current ${prog?"programs":"meal plan"}`,cur||"- none","",
    prog?`### Places I can train\n${aiPlaces()}`:"",
    "","### Reply format (required)","Explain briefly, then put the plan in ONE ```json code block that matches exactly this format (no comments, valid JSON):","```json",(prog?AI_PROG_SCHEMA.replace("one of: PLACES","one of the place ids above"):AI_MEAL_SCHEMA).replace(/\s*\/\/.*$/gm,""),"```"].filter(x=>x!==undefined).join("\n")}
function aiExtractJSON(txt){const m=txt.match(/```(?:json)?\s*([\s\S]*?)```/i);let s=(m?m[1]:txt).trim();const a=s.indexOf("{"),b=s.lastIndexOf("}");if(a<0||b<a)throw new Error(t("ไม่เจอ JSON ในข้อความ"));s=s.slice(a,b+1).replace(/\/\/[^\n"]*$/gm,"").replace(/,\s*([}\]])/g,"$1");return JSON.parse(s)}
const aiSlug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40)||"x";
function aiFindEx(name){const n=String(name).trim().toLowerCase(),pool=EXLIB.concat(CAT||[]);return pool.find(x=>x.n.toLowerCase()===n)||pool.find(x=>x.n.toLowerCase().replace(/[^a-z]/g,"")===n.replace(/[^a-z]/g,""))}
// an exercise can be in a program once (its sets are kept by exercise): the first one stays, the others are named in the preview
function aiOnce(list){const seen=new Set(),dup=[],ex=list.filter(e=>{const f=aiFindEx(e.name),k=f?f.id:String(e.name).trim().toLowerCase();if(seen.has(k)){dup.push(String(e.name));return false}seen.add(k);return true});return{ex,dup}}
function aiParse(txt){const j=aiExtractJSON(txt);
  if(j.type==="weightgram.programs"||Array.isArray(j.programs)){const ps=(j.programs||[]).filter(p=>p&&p.name&&Array.isArray(p.exercises)&&p.exercises.some(e=>e&&e.name)).map(p=>{const o=aiOnce(p.exercises.filter(e=>e&&e.name));return{...p,exercises:o.ex,dup:o.dup}});if(!ps.length)throw new Error(t("ไม่มีโปรแกรมในข้อมูล"));
    const place=v=>{const w=String(v||"").trim().toLowerCase(),l=locById(v)||(w&&(LOCS||[]).find(q=>[q.id,q.name,EN[q.name]].some(x=>String(x||"").trim().toLowerCase()===w)));return l?{place:l.id}:{place:(LOCS[0]||{}).id||"gym",...(w?{badPlace:String(v).slice(0,40)}:{})}};
    return{kind:"prog",plan:String(j.plan_name||j.name||"").trim().slice(0,30),items:ps.map(p=>({name:String(p.name).slice(0,40),...place(p.place),days:(Array.isArray(p.days)?p.days:[]).map(Number).filter(d=>d>=0&&d<=6),dup:p.dup,ex:p.exercises.map(e=>{const f=aiFindEx(e.name),my=readMyo(e);return{name:String(e.name),match:f,s:my?1:Math.max(1,Math.min(10,+e.sets||3)),r:my?my.r:String(e.reps||"8-12").slice(0,16),rest:my?0:+e.rest_sec||0,...(my?{method:"myo_reps",myo:my.myo}:{})}})}))}}
  if(j.type==="weightgram.mealplan"||Array.isArray(j.meals)){const ms=(j.meals||[]).filter(m=>m&&m.name);if(!ms.length)throw new Error(t("ไม่มีมื้อในข้อมูล"));
    const sum=k=>ms.reduce((a,m)=>a+(+m[k]||0),0);return{kind:"meal",name:j.name?String(j.name).slice(0,40):"",c:Math.round(+j.daily_carbs_g||sum("carbs_g")),f:Math.round(+j.daily_fat_g||sum("fat_g")),k:Math.round(+j.daily_kcal||ms.reduce((a,m)=>a+(+m.kcal||0),0)),p:Math.round(+j.daily_protein_g||ms.reduce((a,m)=>a+(+m.protein_g||0),0)),meals:ms.map((m,i)=>({id:"m"+(i+1),time:/^\d{1,2}:\d{2}$/.test(m.time)?m.time.padStart(5,"0"):"",name:String(m.name).slice(0,40),k:Math.round(+m.kcal||0),p:Math.round(+m.protein_g||0),c:Math.round(+m.carbs_g||0),f:Math.round(+m.fat_g||0),items:(m.items||[]).map(String).slice(0,12)})).sort((a,b)=>a.time.localeCompare(b.time))}}
  throw new Error(t("รูปแบบไม่ตรง — ต้องเป็น weightgram.programs หรือ weightgram.mealplan"))}
// which programs the imported ones replace, one key (or null) per item: same place + same name first, then "BKS-Mon-MYO" also replaces "BKS-Mon"
function aiMatches(items){const n=s=>String(s||"").trim().toLowerCase(),used=new Set(),out=items.map(()=>null);
  [p=>n(p.name),p=>{const b=n(p.name).replace(/[\s-]*myo$/,"");return b!==n(p.name)?b:""}].forEach(nm=>items.forEach((p,i)=>{const w=nm(p);if(out[i]||!w||p.badPlace)return;
    const k=Object.keys(PROGS).find(q=>!used.has(q)&&PROGS[q]&&!isCardio(PROGS[q])&&locOf(PROGS[q])===p.place&&n(PROGS[q].name)===w);if(k){used.add(k);out[i]=k}}));
  return out}
// the plan the programs make: one day slot per program in weekday order (Mon first; no weekday = after them). The queue finds its place by program name, so a name fits once.
function aiPlan(items){const ord=p=>p.days.length?Math.min(...p.days.map(x=>(x+6)%7)):9,seen=new Set(),slots=[],out=[];
  items.map((p,i)=>[ord(p),i,p]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).forEach(([,,p])=>{const w=ROT.norm(p.name);if(seen.has(w)||slots.length>=7){if(!(seen.has(w)&&items.some(q=>q!==p&&q.place!==p.place&&ROT.norm(q.name)===w)))out.push(p.name);return}seen.add(w);slots.push(p.name)});
  return{slots,out}}
// a workout with sets already done on this program (running now, or put aside for another day)
const aiBusy=k=>[draft,...Object.values(typeof dayStash!=="undefined"?dayStash:{}).map(s=>s&&s.draft)].some(q=>q&&!q.fromHist&&q.prog===k&&draftWork(q));
// update = replace the programs aiMatches() finds; plan = also make these programs the active plan. Returns false when nothing was changed.
function aiApply(d,update,plan){
  if(d.kind==="prog"){const same=update?aiMatches(d.items):d.items.map(()=>null),busy=same.find(k=>k&&aiBusy(k));
      if(busy){toast(lang==="th"?`จบหรือทิ้งเวท ${PROGS[busy].name} ที่เล่นค้างก่อน แล้วค่อยนำเข้า`:`Finish or discard the ${PROGS[busy].name} workout first, then import`);return false}
      undoMs=8000;   // a whole week of programs changes at once: leave time to reach Undo
      const ren=new Map(),lc=s=>String(s).trim().toLowerCase();
      const items=d.items.map((p,i)=>{let k=same[i],name=p.name;
        if(!k){k="ai-"+aiSlug(p.name)+"-"+p.place;while(PROGS[k])k+="-2";
          for(let c=2;Object.values(PROGS).some(q=>q&&locOf(q)===p.place&&lc(q.name)===lc(name));c++)name=`${p.name.slice(0,37)} ${c}`}   // two programs with one name at one place would both show up on that day
        const ids=new Set(),ex=[];p.ex.forEach(e=>{const m=e.match||aiFindEx(e.name);let x=m?adoptCat(m):EXLIB.find(q=>lc(q.n)===lc(e.name));   // the catalog may have arrived after the paste
          if(!x){let id="ai-"+aiSlug(e.name);const b=id;for(let c=2;EXLIB.some(q=>q.id===id);c++)id=b+"-"+c;x={id,n:e.name,z:"🔩"};EXLIB.push(x);save("exlib",EXLIB)}
          if(ids.has(x.id))return;ids.add(x.id);if(e.rest>=15)restCfg[x.id]=Math.min(600,e.rest);ex.push({...libPick(x),...planOf(e)})});
        if(same[i]){if(PROGS[k].name!==name)ren.set(PROGS[k].name,name);if(draft.prog===k&&!draft.fromHist){draft.ex={};delete draft.swap;save("gymdraft",draft)}}
        PROGS[k]={...(same[i]?PROGS[k]:{sub:"AI"}),name,loc:p.place,ex,...(p.days.length?{days:p.days}:{})};return{...p,name}});
      if(ren.size&&SCHED&&Array.isArray(SCHED.plans)){   // plans hold program names: follow the new name, unless another program (e.g. the copy at the other place) still has the old one
        const to=x=>ren.has(x)&&!Object.values(PROGS).some(q=>q&&ROT.norm(q.name)===ROT.norm(x))?ren.get(x):x;
        SCHED={...SCHED,plans:SCHED.plans.map(q=>({...q,slots:Array.isArray(q.slots)?q.slots.map(to):q.slots}))};save("sched",SCHED)}
      saveProgs();save("restcfg",restCfg);const P=plan?aiPlan(items):null,nm=P&&P.slots.length?wgPlanFrom(d.plan,P.slots):"";renderAll();
      toast("✓ "+(nm?(lang==="th"?`ใช้แผน ${nm} แล้ว`:`Now using ${nm}`):(update?(lang==="th"?"อัปเดตโปรแกรมแล้ว":"Programs updated"):t("สร้างโปรแกรมแล้ว"))+": "+items.map(p=>p.name).join(", ")));return true}
  else{const k=clampKcal(d.k,PROFILE);mpAdd({k,p:d.p,c:d.c,f:d.f,meals:d.meals},d.name||"AI "+new Date().toLocaleDateString(LOC(),{day:"numeric",month:"short"}));renderAll();toast("✓ "+t("ใช้แผนกินใหม่แล้ว")+(k>d.k?` · ${t("แผนนี้ต่ำกว่าขั้นต่ำ ตั้งเป้าเป็น")} ${k.toLocaleString()} kcal`:""));return true}}
function aiPreview(d){if(d.kind==="prog")return d.items.map(p=>`<div class="card ai-pv"><b>${esc(p.name)}</b><small${p.badPlace?` class="aj-err"`:""}>${p.badPlace?esc(lang==="th"?`ไม่มีสถานที่ "${p.badPlace}" → ใส่ที่ `:`No place "${p.badPlace}" → goes to `):""}${esc(t((locById(p.place)||{}).name||p.place))}${p.days.length?" · "+p.days.map(x=>new Date(2026,10,22+x).toLocaleDateString(LOC(),{weekday:"short"})).join(" "):""}</small><ol>${p.ex.map(e=>`<li>${esc(e.name)} ${isMyo(e)?`<i class="myo-tag">MYO</i> `:""}<small>${isMyo(e)?`${esc(repsTxt(e))} · ${lang==="th"?"พัก":"rest"} ${e.myo.first}/${e.myo.rest} s`:`${e.s}×${esc(e.r)}`}${e.match?"":` · <i class="ai-new">${t("ท่าใหม่")}</i>`}</small></li>`).join("")}</ol>${p.dup.length?`<small class="aj-err">${lang==="th"?"ท่าซ้ำในโปรแกรมเดียวกัน ใช้อันแรก":"Same exercise twice, only the first is used"}: ${esc(p.dup.join(", "))}</small>`:""}</div>`).join("");
  return `<div class="card ai-pv">${teen()?"":`<b>${d.k} kcal · P ${d.p} g · C ${d.c} g · F ${d.f} g</b>`}<ol>${d.meals.map(m=>`<li>${esc(m.time)} ${esc(m.name)} ${teen()?"":`<small>${m.k} kcal · P ${m.p} · C ${m.c} · F ${m.f} g</small>`}<br><small>${esc(m.items.join(", "))}</small></li>`).join("")}</ol><small class="note">${t("บันทึกเป็นแผนใหม่ แผนเดิมยังอยู่ใน Manage plan")}</small></div>`}
async function aiCopy(txt){try{await navigator.clipboard.writeText(txt);return true}catch(e){return false}}
// analyse: the stats report + a task + BOTH reply formats, so the AI's advice can come back as a plan to import
function aiAnalysePrompt(){return [aiReport(),"","---","","## Task: review my training and eating","Look at my data above: what is going well, what to change for my goal, and why.","",
  "### Reply format (required)","Explain briefly. If you recommend a new or changed workout plan or meal plan, also put it in ONE ```json code block that matches exactly one of these formats (no comments, valid JSON):",
  "Workout programs:","```json",AI_PROG_SCHEMA.replace("one of: PLACES","one of: "+aiPlaces()).replace(/\s*\/\/.*$/gm,""),"```",...(teen()?[]:["Meal plan:","```json",AI_MEAL_SCHEMA.replace(/\s*\/\/.*$/gm,""),"```"])].join("\n")}
/* Ask your AI (user flow, every tab): ① copy the request → paste it into your own AI (ChatGPT / Claude / Gemini)
   → it answers with a JSON block → ② paste that reply here → preview → Import. Any page accepts programs or a meal plan. */
function openAICoach(only){only=only||"prog";
  const TT={prog:["AI จัดโปรแกรมท่า","AI workout programs"],meal:["AI จัดตารางอาหาร","AI meal plan"],analyse:["AI วิเคราะห์ข้อมูล","AI check-up"]}[only]||["ถาม AI","Ask your AI"];
  const L=(th,en)=>lang==="th"?th:en,req=only==="analyse"?aiAnalysePrompt():aiPrompt(only);
  try{loadCat()}catch(e){}
  openGen("✦ "+L(...TT),`<div class="aj">
    <div class="aj-st"><span class="aj-n">1</span><div><b>${L("คัดลอกคำขอ","Copy the request")}</b><small>${L("ไปวางใน AI ที่คุณใช้ (ChatGPT, Claude, Gemini …) — มันจะตอบกลับเป็น JSON","Paste it into your own AI (ChatGPT, Claude, Gemini …) — it answers with a JSON block")}</small></div></div>
    <div class="aj-row"><button type="button" class="aj-btn" data-ajcopy>⧉ ${L("คัดลอกคำขอ","Copy request")}</button><button type="button" class="aj-lnk" data-ajshow>${L("ดูข้อความ","Show text")}</button></div>
    <textarea class="aj-req" readonly hidden>${esc(req)}</textarea>
    <div class="aj-st"><span class="aj-n">2</span><div><b>${L("วางคำตอบ JSON","Paste the JSON reply")}</b><small>${L("คัดลอกคำตอบทั้งหมดจาก AI มาวาง — มีข้อความอื่นปนได้","Copy the AI's whole reply and paste it — other text around it is fine")}</small></div></div>
    <textarea class="aj-in" placeholder='${L("วางตรงนี้ เช่น ```json { \"type\": \"weightgram.programs\" … } ```","Paste here, e.g. ```json { \"type\": \"weightgram.programs\" … } ```")}'></textarea>
    <div class="aj-row"><button type="button" class="aj-lnk" data-ajpaste>⎘ ${L("วางจากคลิปบอร์ด","Paste from clipboard")}</button></div>
    <div class="aj-out"></div>
    <div class="actions sheet-act"><button type="button" class="btn" data-gen-close>${L("ปิด","Close")}</button><button type="button" class="btn primary" data-ajok disabled>✓ ${L("นำเข้า","Import")}</button></div></div>`,b=>{
    const ta=b.querySelector(".aj-in"),out=b.querySelector(".aj-out"),ok=b.querySelector("[data-ajok]");let d=null,mkSet=false;   // mkSet: the user picked plan / programs only, so a new paste keeps that choice
    let upd=true,mk=true;const same=()=>d&&d.kind==="prog"?aiMatches(d.items).filter(Boolean).length:0;
    // two choices when they apply: replace the programs that exist already, and make the imported ones the plan in use
    const seg=(at,on,yes,no,lab)=>`<div class="myo-seg" role="group" aria-label="${lab}"><button type="button" data-${at}="1" aria-pressed="${on}">${yes}</button><button type="button" data-${at}="0" aria-pressed="${!on}">${no}</button></div>`;
    const planHtml=()=>{const P=aiPlan(d.items),act=ROT.activePlan(SCHED);return seg("mk",mk,L(`จัดเป็นแผน ${P.slots.length} วัน`,`Make a ${P.slots.length}-day plan`),L("เอาแค่โปรแกรม","Programs only"),L("แผน","Plan"))
      +`<p class="note aj-plan"${mk?"":" hidden"}>${P.slots.map((x,i)=>`${i+1} ${esc(x)}`).join(" → ")}. ${L("เริ่มใช้เลย เล่นเรียงตามคิว ไม่ผูกวันในปฏิทิน","Used right away, in this order, not tied to calendar days")}${act?`. ${L("แผนเดิมยังอยู่","Your old plan stays")}: ${esc(act.name)}`:""}${P.out.length?`. ${L("ไม่อยู่ในแผน (ชื่อซ้ำหรือเกิน 7 วัน)","Not in the plan (same name or over 7 days)")}: ${esc(P.out.join(", "))}`:""}</p>`};
    const canPlan=()=>d.kind==="prog"&&aiPlan(d.items).slots.length>1;
    const okT=()=>{ok.textContent="✓ "+(d.kind!=="prog"?L("ใช้แผนกินนี้","Use this meal plan"):upd&&same()?L("อัปเดตโปรแกรม","Update programs"):L("สร้างโปรแกรมนี้","Create these programs"))};
    const check=()=>{d=null;ok.disabled=true;if(!ta.value.trim()){out.innerHTML="";return}
      try{d=aiParse(ta.value);if(d.kind==="prog"&&!mkSet)mk=d.items.some(p=>p.days.length);out.innerHTML=`<div class="aj-ok">✓ ${d.kind==="prog"?L(`พบ ${d.items.length} โปรแกรม`,`${d.items.length} program${d.items.length>1?"s":""} found`):L("พบแผนกิน","Meal plan found")}</div>`+(same()?seg("upd",upd,L(`แทนของเดิม ${same()} อัน`,`Replace ${same()} existing`),L("เพิ่มเป็นอันใหม่","Add as new"),L("โปรแกรมเดิม","Existing programs")):"")+(canPlan()?planHtml():"")+aiPreview(d);ok.disabled=false;
        out.querySelectorAll("[data-upd]").forEach(x=>x.addEventListener("click",()=>{upd=x.dataset.upd==="1";out.querySelectorAll("[data-upd]").forEach(y=>y.setAttribute("aria-pressed",String((y.dataset.upd==="1")===upd)));okT()}));
        out.querySelectorAll("[data-mk]").forEach(x=>x.addEventListener("click",()=>{mk=x.dataset.mk==="1";mkSet=true;out.querySelectorAll("[data-mk]").forEach(y=>y.setAttribute("aria-pressed",String((y.dataset.mk==="1")===mk)));out.querySelector(".aj-plan").hidden=!mk}));
        okT()}
      catch(e){out.innerHTML=`<p class="aj-err">${esc(e.message||String(e))}</p>`}};
    b.querySelector("[data-ajcopy]").addEventListener("click",async()=>{const done=await aiCopy(req);if(!done){const r=b.querySelector(".aj-req");r.hidden=false;r.focus();r.select()}
      toast(done?"✓ "+L("คัดลอกแล้ว — ไปวางใน AI ของคุณ","Copied — paste it into your AI"):L("กดค้าง เลือกทั้งหมด แล้วคัดลอก","Press and hold, Select All, then Copy"))});
    b.querySelector("[data-ajshow]").addEventListener("click",()=>{const r=b.querySelector(".aj-req");r.hidden=!r.hidden});
    b.querySelector("[data-ajpaste]").addEventListener("click",async()=>{try{const v=await navigator.clipboard.readText();if(v){ta.value=v;check()}}catch(e){ta.focus();toast(L("กดค้างในช่องแล้วเลือกวาง","Press and hold in the box, then Paste"))}});
    ta.addEventListener("input",check);
    ok.addEventListener("click",()=>{if(!d)return;if(aiApply(d,upd&&same()>0,mk&&canPlan()))closeGen()});
    if(!CAT){let n=0;const w=setInterval(()=>{if(!ta.isConnected||++n>60){clearInterval(w);return}if(CAT){clearInterval(w);check()}},250)}
  })}
Object.assign(EN,{"ถาม AI ของคุณ แล้ววาง JSON ที่ได้กลับมา":"Ask your AI, then paste its JSON reply here"});
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-aikind]");if(b){e.stopPropagation();openAICoach(b.dataset.aikind)}});
Object.assign(EN,{"ให้ AI จัด":"Ask AI"});

Object.assign(EN,{"กดเพื่อคัดลอก แล้วไปวางในแชท ChatGPT / Claude / Gemini":"Tap to copy, then paste into ChatGPT / Claude / Gemini"});
