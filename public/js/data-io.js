// data-io.js — backup to a file and back (backup.js reads, cleans and combines; this file is its screens)
// Classic script: shares globals with the other files in /js (load order is set in index.html).
// Everything happens on this phone and then goes out like any other change (sync.js): an import never writes to the server by itself.
const bkNow=()=>({food,logs,body:BODY,progs:PROGS,lib:EXLIB,locs:LOCS,restCfg,unit,profile:PROFILE,mealplan:MP,sched:SCHED,rech:REC_USER});
const BK_SET={food:["mealcheck",v=>food=v],logs:["gymlog",v=>logs=v],body:["body",v=>BODY=v],locs:["locs",v=>LOCS=v],lib:["exlib",v=>EXLIB=v],progs:["progs",v=>PROGS=v],restCfg:["restcfg",v=>restCfg=v],unit:["unit",v=>unit=v],
  profile:["profile",v=>PROFILE=v],mealplan:["mealplan",v=>{MP=v;mpApply()}],sched:["sched",v=>SCHED=v],rech:["rech",v=>REC_USER=v]};
const bkOpen=()=>!!draft.fromHist||draftWork(openDraft());   // a workout is running, or an old one is being edited
const bkN=(n,k)=>lang==="th"?`${n} ${k}`:`${n} ${({"ครั้ง":"time","วัน":"day","โปรแกรม":"program","ที่":"place","แผน":"plan","ท่า":"exercise","รายการ":"item"})[k]}${n===1?"":"s"}`;
// the programs a new account starts with, as the app sets them up
const bkDefaults=()=>Object.fromEntries(Object.entries(DEFAULT_PROGS).map(([k,p])=>[k,{...p,days:p.days||daysOf(k,p)}]));
/* ---------- the row in More ---------- */
function bkRow(){const e=document.getElementById("bk-at"),d=load("bkat","");if(!e)return;e.textContent=d?`${t("บันทึกไฟล์ล่าสุด")}${d===TODAY?t("วันนี้"):" "+thDate(d,{day:"numeric",month:"short"})}`:t("เก็บเป็นไฟล์ หรือย้ายบัญชี")}
/* ---------- the sheet ---------- */
function openBackup(){const n=BK.count(bkNow()),li=(a,b)=>`<li><span>${t(a)}</span><b>${b}</b></li>`;
  openGen(t("สำรองข้อมูล"),`<p class="pick-note">${t("ไฟล์เดียวมีทุกอย่างที่คุณจด ไม่มีรหัสผ่าน")}</p>
    <ul class="bk-list">${li("workout",bkN(n.logs,"ครั้ง"))}${li("จดอาหาร",bkN(n.food,"วัน"))}${li("ร่างกาย",bkN(n.body,"ครั้ง"))}${li("โปรแกรม",bkN(n.progs,"โปรแกรม"))}${li("โปรไฟล์ แผนกิน สถานที่ ตารางฝึก","✓")}</ul>
    ${bkOpen()?`<p class="pick-note">${t("workout ที่ยังไม่จบจะไม่อยู่ในไฟล์")}</p>`:""}<div class="bk-act"><button class="btn primary" data-bk-save>${t("บันทึกไฟล์")}</button><button class="btn" data-bk-in>${t("นำเข้าจากไฟล์")}</button></div>`,g=>{
    g.querySelector("[data-bk-save]").addEventListener("click",()=>{downloadBlob(new Blob([BK.make(bkNow())],{type:"application/json"}),`weightgram-${TODAY}.json`);lsPut("bkat",JSON.stringify(TODAY));bkRow();toast(t("บันทึกไฟล์แล้ว")+" ✓")});
    g.querySelector("[data-bk-in]").addEventListener("click",()=>{const i=document.getElementById("import-file");i.value="";i.click()})})}
document.getElementById("import-file").addEventListener("change",async ev=>{const f=ev.target.files[0];if(!f)return;let F=null;
  try{if(f.size<3e7)F=BK.read(await f.text())}catch(e){}
  if(!F){toast(t("ไฟล์นี้ไม่ใช่ไฟล์สำรองของ WeightGram ไม่ได้เปลี่ยนอะไร"),4000);return}
  Object.entries(F.progs||{}).forEach(([k,p])=>{if(!Array.isArray(p.days))p.days=daysOf(k,p)});   // from before programs had days: given here, or the app would set the places up anew (ensureV3)
  closeGen();toast(t("กำลังอ่านไฟล์"),8000);   // first what other phones did meanwhile (needs the sheet closed), so that the numbers below are true
  let on=true;const fresh=await Promise.race([cloudLoad(),new Promise(r=>setTimeout(()=>{on=false;r(false)},8000))]).catch(()=>false);toastOff();bkPick(F,on&&fresh===true)});
function toastOff(){const e=document.getElementById("toast");if(e)e.hidden=true}
/* ---------- which way ---------- */
// "same" throws things away, so only when this phone knows all the server has, and nothing is half done
const bkBlock=fresh=>bkOpen()?t("จบหรือยกเลิก workout ที่ค้างอยู่ก่อน"):!fresh||asks.size||syncPending().length?t("ต้องต่อเน็ตและส่งข้อมูลให้ครบก่อน"):"";
const bkLost=l=>[l.logs?`workout ${bkN(l.logs,"ครั้ง")}`:"",l.food?`${t("อาหาร")} ${bkN(l.food,"วัน")}`:"",l.body?`${t("ร่างกาย")} ${bkN(l.body,"ครั้ง")}`:"",l.progs?`${t("โปรแกรม")} ${bkN(l.progs,"โปรแกรม")}`:"",l.locs?`${t("สถานที่")} ${bkN(l.locs,"ที่")}`:"",l.plans?`${t("ตารางฝึก")} ${bkN(l.plans,"แผน")}`:"",l.lib?`${t("คลังท่า")} ${bkN(l.lib,"ท่า")}`:""].filter(Boolean);
const bkAnd=a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+" "+t("และ")+" "+a[a.length-1];
function bkPick(F,fresh){const add=BK.fill(bkNow(),F,bkDefaults()),same=BK.same(bkNow(),F),n=add.n,lost=bkLost(same.lose),no=bkBlock(fresh);
  const plus=bkLost(n),KEPT={body:"ร่างกาย",profile:"โปรไฟล์",mealplan:"แผนกิน",locs:"สถานที่",sched:"ตารางฝึก"};
  const back=[F.progs&&"โปรแกรม",F.profile&&"โปรไฟล์",F.mealplan&&"แผนกิน"].filter(Boolean).map(x=>t(x));
  const opt=(v,ti,s,on,off)=>`<button type="button" role="radio" data-v="${v}" aria-checked="${on}"${off?" disabled":""}><span>${ti}${s}</span></button>`,at=/^\d{4}-\d\d-\d\d/.test(F.at)?F.at.slice(0,10):"",c=BK.count(F);
  openGen(t("นำเข้าจากไฟล์"),`<p class="pick-note">${at?`${t("ไฟล์วันที่")} ${esc(thDate(at,{day:"numeric",month:"short"}))} · `:""}workout ${bkN(c.logs,"ครั้ง")} · ${t("จดอาหาร")} ${bkN(c.food,"วัน")}${F.skipped?` · ${t("อ่านไม่ได้")} ${bkN(F.skipped,"รายการ")}`:""}</p>
    <div class="pick-sets bk" role="radiogroup" aria-label="${t("นำเข้าแบบไหน")}">${opt("fill",t("เติมของที่ขาด"),`<small>${add.any?`${plus.length?`${t("เพิ่ม")} ${bkAnd(plus)} `:""}${t("ของที่มีอยู่ไม่เปลี่ยน")}`:t("มีครบแล้ว ไม่มีอะไรต้องเพิ่ม")}</small>`,true)}
    ${opt("same",t("ทำให้เหมือนในไฟล์"),no?`<small>${no}</small>`:`${back.length?`<small>${bkAnd(back)} ${t("กลับเป็นตามไฟล์")}</small>`:""}${same.kept.length?`<small>${t("ไฟล์นี้ไม่มี")} ${bkAnd(same.kept.map(k=>t(KEPT[k])))} ${t("ของเดิมอยู่ต่อ")}</small>`:""}${lost.length?`<small class="w">${bkAnd(lost)} ${t("ที่ไม่มีในไฟล์จะหาย")}</small>`:""}${same.changed?`<small class="w">${t("ที่แก้หลังบันทึกไฟล์")} ${bkN(same.changed,"รายการ")} ${t("กลับเป็นตามไฟล์")}</small>`:""}`,false,!!no)}</div>
    <div class="bk-act"><button class="btn primary" data-bk-go>${t("นำเข้า")}</button></div>`,g=>{let v="fill";
    g.querySelectorAll("[data-v]").forEach(b=>b.addEventListener("click",()=>{v=b.dataset.v;g.querySelectorAll("[data-v]").forEach(y=>y.setAttribute("aria-checked",String(y===b)))}));
    g.querySelector("[data-bk-go]").addEventListener("click",async()=>{
      if(v==="fill"){const r=BK.fill(bkNow(),F,bkDefaults());if(!r.any){closeGen();toast(t("มีครบแล้ว"));return}if(bkPut(r.out,[]))bkSay(plus.length?`${t("เพิ่มแล้ว")} ${bkAnd(plus)} ✓`:t("เพิ่มแล้ว")+" ✓");return}
      if((lost.length||same.changed)&&!await askDrop(t("แทนที่ด้วยไฟล์นี้?"),`${bkAnd([...lost,...(same.changed?[`${t("ที่แก้หลังบันทึกไฟล์")} ${bkN(same.changed,"รายการ")}`]:[])])} ${t("จะหาย เอากลับไม่ได้ บันทึกไฟล์ของตอนนี้ไว้ก่อนจะปลอดภัยกว่า")}`,t("ยังไม่แทนที่"),t("แทนที่")))return;
      const w=bkBlock(fresh);if(w){toast(w,4000);return}const r=BK.same(bkNow(),F);if(bkPut(r.out,r.gone))bkSay(t("เหมือนในไฟล์แล้ว")+" ✓")})})}
/* ---------- into the app ---------- */
// is there room for it, and for the copy sync.js keeps of each? Tried before anything changes: half an import is worse than none
function bkRoom(out){const now=bkNow(),size=o=>Object.keys(out).reduce((a,k)=>a+JSON.stringify(o[k]??null).length,0),need=Math.max(0,size(out)-size(now))*2.6+4000;
  try{localStorage.setItem("bktry","x".repeat(need));return true}catch(e){return false}finally{lsDel("bktry")}}
function bkPut(out,gone){if(!bkRoom(out)){toast(t("เครื่องเต็ม ไม่พอเก็บไฟล์นี้ ไม่ได้เปลี่ยนอะไร"),4000);return false}
  if(out.food&&!out.food[TODAY])out.food[TODAY]={done:{},tags:{}};
  gone.forEach(l=>logGone(l));   // before the save: a workout that is merely missing is never read as deleted
  Object.keys(BK_SET).forEach(k=>{if(!(k in out))return;const [key,set]=BK_SET[k];set(out[k]);save(key,out[k])});tidyIn();return true}
function bkSay(m){undoMs=15000;const bar=!!undoGrp;undoLoud(m);if(!bar){undoMs=2500;undoMsg="";toast(m,4000)}closeGen();syncRender(true);show("more")}
Object.assign(EN,{"เก็บเป็นไฟล์ หรือย้ายบัญชี":"Keep it as a file, or move to another account","บันทึกไฟล์ล่าสุด":"Last file saved ","สำรองข้อมูล":"Back up","ไฟล์เดียวมีทุกอย่างที่คุณจด ไม่มีรหัสผ่าน":"One file with everything you logged. No passwords in it","จดอาหาร":"Food days","โปรไฟล์ แผนกิน สถานที่ ตารางฝึก":"Profile, meal plan, places, schedule","workout ที่ยังไม่จบจะไม่อยู่ในไฟล์":"The workout you have not finished is not in the file","บันทึกไฟล์":"Save file","นำเข้าจากไฟล์":"Import from a file","บันทึกไฟล์แล้ว":"File saved",
  "ไฟล์นี้ไม่ใช่ไฟล์สำรองของ WeightGram ไม่ได้เปลี่ยนอะไร":"This is not a WeightGram backup file. Nothing was changed","กำลังอ่านไฟล์":"Reading the file","จบหรือยกเลิก workout ที่ค้างอยู่ก่อน":"Finish or cancel the open workout first","ต้องต่อเน็ตและส่งข้อมูลให้ครบก่อน":"Needs a connection, and everything sent first","ไฟล์วันที่":"File from","อ่านไม่ได้":"Not readable:","นำเข้าแบบไหน":"How to import",
  "เติมของที่ขาด":"Add what is missing","คลังท่า":"Exercise library","ที่แก้หลังบันทึกไฟล์":"Changed since the file:","เพิ่ม":"Adds","ของที่มีอยู่ไม่เปลี่ยน":"What you have stays as it is","มีครบแล้ว ไม่มีอะไรต้องเพิ่ม":"You have it all, nothing to add","ทำให้เหมือนในไฟล์":"Make it the same as the file","กลับเป็นตามไฟล์":"go back to what the file has","ไฟล์นี้ไม่มี":"Not in this file:","ของเดิมอยู่ต่อ":"(yours stay)","ที่ไม่มีในไฟล์จะหาย":"not in the file will be lost","นำเข้า":"Import","มีครบแล้ว":"You have it all already","เพิ่มแล้ว":"Added",
  "แทนที่ด้วยไฟล์นี้?":"Replace with this file?","จะหาย เอากลับไม่ได้ บันทึกไฟล์ของตอนนี้ไว้ก่อนจะปลอดภัยกว่า":"will be lost for good. Saving a file of what you have now first is safer","ยังไม่แทนที่":"Not yet","แทนที่":"Replace","เหมือนในไฟล์แล้ว":"Same as the file now","เครื่องเต็ม ไม่พอเก็บไฟล์นี้ ไม่ได้เปลี่ยนอะไร":"No room on this phone for this file. Nothing was changed"});
bkRow();

/* UI theme extras */
(() => {
  const files = [
    ["/css/comic-page-bg.css?v=7", "data-comic-page-bg"],
    ["/css/modal-theme.css?v=8", "data-modal-theme"],
    ["/css/clean-controls.css?v=10", "data-clean-controls"],
    ["/css/glass-cards.css?v=160", "data-glass-cards"],
    ["/css/ux-fixes.css?v=4", "data-ux-fixes"],
    ["/css/apple-flat.css?v=2", "data-apple-flat"],
    ["/css/spotify-dark.css?v=2", "data-spotify-dark"],
    ["/css/ux-round3.css?v=4", "data-ux-round3"],
    ["/css/ux-round4.css?v=2", "data-ux-round4"],
    ["/css/ux-round5.css?v=1", "data-ux-round5"],
    ["/css/ux-round6.css?v=1", "data-ux-round6"],
    ["/css/ux-round7.css?v=3", "data-ux-round7"],
    ["/css/rest-pause.css?v=6", "data-rest-pause"],
    ["/css/tick-left.css?v=2", "data-tick-left"],
    ["/css/plan-pick.css?v=1", "data-plan-pick"],
    ["/css/review1.css?v=3", "data-review1"],
    ["/css/review2.css?v=2", "data-review2"],
    ["/css/review3.css?v=1", "data-review3"],
    ["/css/review4.css?v=1", "data-review4"],
    ["/css/review5.css?v=1", "data-review5"],
    ["/css/rest-adjust.css?v=1", "data-rest-adjust"],
    ["/css/pm-sheet.css?v=2", "data-pm-sheet"],
    ["/css/number-keys.css?v=1", "data-number-keys"],
    ["/css/telegram.css?v=2", "data-telegram"],
    ["/css/review6.css?v=1", "data-review6"],
    ["/css/myo.css?v=1", "data-myo"],
    ["/css/swap-ui.css?v=1", "data-swap-ui"],
    ["/css/net-line.css?v=2", "data-net-line"],
    ["/css/backup.css?v=1", "data-backup"],
    ["/css/account.css?v=1", "data-account"],
    ["/css/food-log.css?v=3", "data-food-log"]
  ];
  files.forEach(([href, attr]) => {
    if (document.querySelector(`link[${attr}]`)) return;
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = href;
    l.setAttribute(attr, "1");
    document.head.appendChild(l);
  });
})();
