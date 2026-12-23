// ai-coach.js — round-trip with any chatbot: copy a prompt (my data + an exact JSON format),
// paste the AI reply back, preview, then create programs / replace the meal plan.
const AI_PROG_SCHEMA=`{
  "type": "weightgram.programs",
  "version": 1,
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
function aiParse(txt){const j=aiExtractJSON(txt);
  if(j.type==="weightgram.programs"||Array.isArray(j.programs)){const ps=(j.programs||[]).filter(p=>p&&p.name&&Array.isArray(p.exercises)&&p.exercises.length);if(!ps.length)throw new Error(t("ไม่มีโปรแกรมในข้อมูล"));
    return{kind:"prog",items:ps.map(p=>({name:String(p.name).slice(0,40),place:locById(p.place)?p.place:(LOCS[0]||{}).id||"gym",days:(p.days||[]).map(Number).filter(d=>d>=0&&d<=6),ex:p.exercises.filter(e=>e&&e.name).map(e=>{const f=aiFindEx(e.name),my=readMyo(e);return{name:String(e.name),match:f,s:my?1:Math.max(1,Math.min(10,+e.sets||3)),r:my?my.r:String(e.reps||"8-12").slice(0,16),rest:my?0:+e.rest_sec||0,...(my?{method:"myo_reps",myo:my.myo}:{})}})}))}}
  if(j.type==="weightgram.mealplan"||Array.isArray(j.meals)){const ms=(j.meals||[]).filter(m=>m&&m.name);if(!ms.length)throw new Error(t("ไม่มีมื้อในข้อมูล"));
    const sum=k=>ms.reduce((a,m)=>a+(+m[k]||0),0);return{kind:"meal",name:j.name?String(j.name).slice(0,40):"",c:Math.round(+j.daily_carbs_g||sum("carbs_g")),f:Math.round(+j.daily_fat_g||sum("fat_g")),k:Math.round(+j.daily_kcal||ms.reduce((a,m)=>a+(+m.kcal||0),0)),p:Math.round(+j.daily_protein_g||ms.reduce((a,m)=>a+(+m.protein_g||0),0)),meals:ms.map((m,i)=>({id:"m"+(i+1),time:/^\d{1,2}:\d{2}$/.test(m.time)?m.time.padStart(5,"0"):"",name:String(m.name).slice(0,40),k:Math.round(+m.kcal||0),p:Math.round(+m.protein_g||0),c:Math.round(+m.carbs_g||0),f:Math.round(+m.fat_g||0),items:(m.items||[]).map(String).slice(0,12)})).sort((a,b)=>a.time.localeCompare(b.time))}}
  throw new Error(t("รูปแบบไม่ตรง — ต้องเป็น weightgram.programs หรือ weightgram.mealplan"))}
// the program an imported one replaces: same place and same name ("BKS-Mon-MYO" also replaces "BKS-Mon")
function aiSame(p,used){const n=s=>String(s||"").trim().toLowerCase(),b=n(p.name).replace(/[\s-]*myo$/,""),ks=Object.keys(PROGS).filter(k=>!(used&&used.has(k))&&PROGS[k]&&locOf(PROGS[k])===p.place&&!isCardio(PROGS[k]));
  return ks.find(k=>n(PROGS[k].name)===n(p.name))||(b!==n(p.name)&&ks.find(k=>n(PROGS[k].name)===b))||null}
function aiApply(d,update){
  if(d.kind==="prog"){const made=[],used=new Set();d.items.forEach(p=>{const same=update?aiSame(p,used):null;let k=same||"ai-"+aiSlug(p.name)+"-"+p.place;if(!same)while(PROGS[k])k+="-2";used.add(k);
      const ex=p.ex.map(e=>{let x=e.match?adoptCat(e.match):null;if(!x){x={id:"ai-"+aiSlug(e.name),n:e.name,z:"🔩"};if(!EXLIB.some(q=>q.id===x.id)){EXLIB.push(x);save("exlib",EXLIB)}}const o={...libPick(x),...planOf(e)};if(e.rest>=15)restCfg[x.id]=Math.min(600,e.rest);return o});
      if(same){const o0=PROGS[k].name;if(o0!==p.name&&SCHED&&Array.isArray(SCHED.plans)){SCHED={...SCHED,plans:SCHED.plans.map(q=>({...q,slots:Array.isArray(q.slots)?q.slots.map(x=>x===o0?p.name:x):q.slots}))};save("sched",SCHED)}}   // plans hold program names
      PROGS[k]={...(same?PROGS[k]:{sub:"AI"}),name:p.name,loc:p.place,ex,...(p.days.length?{days:p.days}:{})};made.push(p.name)});saveProgs();save("restcfg",restCfg);renderAll();toast("✓ "+(update?(lang==="th"?"อัปเดตโปรแกรมแล้ว":"Programs updated"):t("สร้างโปรแกรมแล้ว"))+": "+made.join(", "))}
  else{mpAdd({k:d.k,p:d.p,c:d.c,f:d.f,meals:d.meals},d.name||"AI "+new Date().toLocaleDateString(LOC(),{day:"numeric",month:"short"}));renderAll();toast("✓ "+t("ใช้แผนกินใหม่แล้ว"))}}
function aiPreview(d){if(d.kind==="prog")return d.items.map(p=>`<div class="card ai-pv"><b>${esc(p.name)}</b><small>${esc(t((locById(p.place)||{}).name||p.place))}${p.days.length?" · "+p.days.map(x=>new Date(2026,10,22+x).toLocaleDateString(LOC(),{weekday:"short"})).join(" "):""}</small><ol>${p.ex.map(e=>`<li>${esc(e.name)} ${isMyo(e)?`<i class="myo-tag">MYO</i> `:""}<small>${isMyo(e)?`${esc(repsTxt(e))} · ${lang==="th"?"พัก":"rest"} ${e.myo.first}/${e.myo.rest} s`:`${e.s}×${esc(e.r)}`}${e.match?"":` · <i class="ai-new">${t("ท่าใหม่")}</i>`}</small></li>`).join("")}</ol></div>`).join("");
  return `<div class="card ai-pv"><b>${d.k} kcal · P ${d.p} g · C ${d.c} g · F ${d.f} g</b><ol>${d.meals.map(m=>`<li>${esc(m.time)} ${esc(m.name)} <small>${m.k} kcal · P ${m.p} · C ${m.c} · F ${m.f} g</small><br><small>${esc(m.items.join(", "))}</small></li>`).join("")}</ol><small class="note">${t("บันทึกเป็นแผนใหม่ แผนเดิมยังอยู่ใน Manage plan")}</small></div>`}
async function aiCopy(txt){try{await navigator.clipboard.writeText(txt);return true}catch(e){return false}}
// analyse: the stats report + a task + BOTH reply formats, so the AI's advice can come back as a plan to import
function aiAnalysePrompt(){return [aiReport(),"","---","","## Task: review my training and eating","Look at my data above: what is going well, what to change for my goal, and why.","",
  "### Reply format (required)","Explain briefly. If you recommend a new or changed workout plan or meal plan, also put it in ONE ```json code block that matches exactly one of these formats (no comments, valid JSON):",
  "Workout programs:","```json",AI_PROG_SCHEMA.replace("one of: PLACES","one of: "+aiPlaces()).replace(/\s*\/\/.*$/gm,""),"```","Meal plan:","```json",AI_MEAL_SCHEMA.replace(/\s*\/\/.*$/gm,""),"```"].join("\n")}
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
    const ta=b.querySelector(".aj-in"),out=b.querySelector(".aj-out"),ok=b.querySelector("[data-ajok]");let d=null;
    let upd=true;const same=()=>{const u=new Set();return d&&d.kind==="prog"?d.items.map(p=>{const k=aiSame(p,u);if(k)u.add(k);return k}).filter(Boolean).length:0};
    const okT=()=>{ok.textContent="✓ "+(d.kind!=="prog"?L("ใช้แผนกินนี้","Use this meal plan"):upd&&same()?L("อัปเดตโปรแกรม","Update programs"):L("สร้างโปรแกรมนี้","Create these programs"))};
    const check=()=>{d=null;ok.disabled=true;if(!ta.value.trim()){out.innerHTML="";return}
      try{d=aiParse(ta.value);out.innerHTML=`<div class="aj-ok">✓ ${d.kind==="prog"?L(`พบ ${d.items.length} โปรแกรม`,`${d.items.length} program${d.items.length>1?"s":""} found`):L("พบแผนกิน","Meal plan found")}</div>`+(same()?`<div class="myo-seg" role="group" aria-label="${L("โปรแกรมเดิม","Existing programs")}"><button type="button" data-upd="1" aria-pressed="${upd}">${L(`แทนของเดิม ${same()} อัน`,`Replace ${same()} existing`)}</button><button type="button" data-upd="0" aria-pressed="${!upd}">${L("เพิ่มเป็นอันใหม่","Add as new")}</button></div>`:"")+aiPreview(d);ok.disabled=false;
        out.querySelectorAll("[data-upd]").forEach(x=>x.addEventListener("click",()=>{upd=x.dataset.upd==="1";out.querySelectorAll("[data-upd]").forEach(y=>y.setAttribute("aria-pressed",String((y.dataset.upd==="1")===upd)));okT()}));
        okT()}
      catch(e){out.innerHTML=`<p class="aj-err">${esc(e.message||String(e))}</p>`}};
    b.querySelector("[data-ajcopy]").addEventListener("click",async()=>{const done=await aiCopy(req);if(!done){const r=b.querySelector(".aj-req");r.hidden=false;r.focus();r.select()}
      toast(done?"✓ "+L("คัดลอกแล้ว — ไปวางใน AI ของคุณ","Copied — paste it into your AI"):L("กดค้าง เลือกทั้งหมด แล้วคัดลอก","Press and hold, Select All, then Copy"))});
    b.querySelector("[data-ajshow]").addEventListener("click",()=>{const r=b.querySelector(".aj-req");r.hidden=!r.hidden});
    b.querySelector("[data-ajpaste]").addEventListener("click",async()=>{try{const v=await navigator.clipboard.readText();if(v){ta.value=v;check()}}catch(e){ta.focus();toast(L("กดค้างในช่องแล้วเลือกวาง","Press and hold in the box, then Paste"))}});
    ta.addEventListener("input",check);
    ok.addEventListener("click",()=>{if(!d)return;aiApply(d,upd&&same()>0);closeGen()});
  })}
Object.assign(EN,{"ถาม AI ของคุณ แล้ววาง JSON ที่ได้กลับมา":"Ask your AI, then paste its JSON reply here"});
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-aikind]");if(b){e.stopPropagation();openAICoach(b.dataset.aikind)}});
Object.assign(EN,{"ให้ AI จัด":"Ask AI"});

Object.assign(EN,{"กดเพื่อคัดลอก แล้วไปวางในแชท ChatGPT / Claude / Gemini":"Tap to copy, then paste into ChatGPT / Claude / Gemini"});
